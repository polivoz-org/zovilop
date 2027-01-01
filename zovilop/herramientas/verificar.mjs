#!/usr/bin/env node
// El verificador de los documentos de un comicio, sin la aplicación.
//
// Lee los cinco documentos que se descargan de Transparencia (el censo,
// Contribuciones, el libro de Comparaciones, Referentes y el registro
// administrativo) y, si se le dan, la lista congelada y los comprobantes que
// alguien se llevó de su dispositivo. Los comprueba con lo que fija el README
// («El sorteo, paso a paso» y «Formato de los documentos»): el formato y la
// huella de cada uno, las cadenas del registro y del libro, la semilla, las
// numeraciones, las reglas de la Votación, el reparto y la clasificación. Qué
// mira de cada uno, por grupos, y cómo se usa, lo cuenta la guía de
// auditoría (`auditoria.md`).
//
// Pide Node 16.9 o posterior (`NODE_MINIMO`), y nada más: quien audita usa el
// Node que tenga. La CI pasa su unitaria también con esa versión.
//
// Lo que el informe copia de un documento sale con sus caracteres de control e
// invisibles a la vista (`aLaVista`): un documento no dicta lo que se lee.
//
// No importa nada de la aplicación, a propósito: con sus funciones, la
// aplicación solo se compararía consigo misma. Al verificador lo pone a prueba
// `pruebas/tests/verificar.test.mjs`, con los documentos de la DEMO, también
// tocados.
//
// Uso:
//   node herramientas/verificar.mjs <carpeta o ficheros…> [--huella HEX]… [--testigo FILAS:ESLABÓN]…
//     [--testigo-del-registro ACTAS:ESLABÓN]… [--comprobantes FICHERO]… [--estricto] [--json]
//
// Cada documento se reconoce por sus columnas, no por su nombre. Con qué sale
// la orden, y por qué, lo cuenta su ayuda (`AYUDA`).
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';

// El Node más antiguo con que se prueba. Con uno anterior que llegue a cargarlo,
// lo dice antes de empezar, en vez de fallar a medias.
const NODE_MINIMO = [16, 9];
const [mayor, menor] = process.versions.node.split('.').map(Number);
if (mayor < NODE_MINIMO[0] || (mayor === NODE_MINIMO[0] && menor < NODE_MINIMO[1])) {
  console.error(`El verificador pide Node ${NODE_MINIMO.join('.')} o posterior, y este es el ${process.versions.node}.`);
  process.exit(2);
}

// ---------------------------------------------------------------------------
// Lo básico: SHA-256, el CSV de los documentos y las fechas en UTC.

const sha256 = (texto) => createHash('sha256').update(texto, 'utf8').digest('hex');
const esHuella = (x) => /^[0-9a-f]{64}$/.test(x);

// Cada trozo de una celda (los separa el punto y coma) que empieza por uno de
// estos signos, tras sus comillas si las lleva, va con un apóstrofo delante, que
// se quita al leerla.
const desarmada = (texto) => texto.replace(/(^|;)(?="*[=+\-@\t\r'])/g, "$1'");
const leida = (celda) => celda.replace(/(^|;)'/g, '$1');
// Y como va escrita en el documento: entre comillas, con las de dentro dobladas.
const escrita = (celda) => `"${celda.replace(/"/g, '""')}"`;
// Un texto, como lo escribe la aplicación en su celda, desarmado.
const celdaDe = (texto) => escrita(desarmada(texto));
// La hoja de una contribución: el SHA-256 de su sal, dos puntos y dos celdas, el
// nombre de quien la firma y su texto.
const hojaDe = (sal, firma, texto) => sha256(`${sal}:${celdaDe(firma)},${celdaDe(texto)}`);

// Un documento: sus frases de cabecera, sus columnas y sus filas, cada celda
// como va escrita (con su apóstrofo), y lo que no sigue el formato. Cada
// renglón lleva sus celdas entre comillas, con las de dentro dobladas, y
// separadas por comas; el que no, se lee como se puede, para que el informe diga
// qué documento es y qué renglón falla, y no solo que falta. Se leen, y se
// dicen, la marca de orden de bytes (BOM) y los saltos CRLF, que dejan algunos
// programas al guardar, y la cabecera como la guarda una hoja de cálculo: su
// almohadilla entre comillas, o celdas vacías tras la frase. La fila de las
// columnas de Referentes también empieza por una almohadilla, la de su puesto.
const ENTRE_COMILLAS = '"[^"]*(?:""[^"]*)*"', RENGLON = new RegExp(`^(?:#,)?${ENTRE_COMILLAS}(?:,${ENTRE_COMILLAS})*$`);
const CELDA = new RegExp(`(?:^|,)(?:(${ENTRE_COMILLAS})|([^,]*))`, 'g');
function leerCSV(texto) {
  const renglones = texto.replace(/^\uFEFF/, '').replace(/\n$/, '').split('\n'), crlf = renglones.filter((r) => r.endsWith('\r')).length;
  const problemas = [texto.startsWith('\uFEFF') && 'empieza con una marca de orden de bytes (BOM)', texto.endsWith('\n') && 'acaba con un salto de línea',
    crlf && `${veces(crlf, 'renglón acaba', 'renglones acaban')} en CRLF, y no en LF`].filter(Boolean);
  const cabecera = [], filas = [];
  let columnas = null;
  for (const [i, conSalto] of renglones.entries()) {
    const renglon = conSalto.replace(/\r$/, ''), problema = (que) => problemas.push(`el renglón ${i + 1} ${que}`);
    const deCabecera = /^(?:#|"#",)(?!,?"?Pts"?,)/.test(renglon);
    if (!RENGLON.test(renglon)) problema('no lleva cada celda entre comillas y separada por una coma');
    const celdas = [...renglon.replace(deCabecera ? /^"?#"?,?/ : '', '').matchAll(CELDA)].map(([, conComillas, sinEllas]) => conComillas?.slice(1, -1).replace(/""/g, '"') ?? sinEllas);
    for (const celda of celdas) {
      const debida = desarmada(leida(celda));
      if (debida !== celda) problema(debida.length < celda.length ? 'lleva un apóstrofo que no protege nada' : 'lleva una celda sin el apóstrofo que la desarma');
    }
    if (deCabecera) {
      if (columnas) problemas.push('lleva una línea de cabecera tras las columnas');
      if (renglon.startsWith('"')) problema('lleva entre comillas la almohadilla de su cabecera');
      if (celdas.length !== 1) problema('parte su frase de cabecera en varias celdas');
      while (celdas.length > 1 && !celdas[celdas.length - 1]) celdas.pop();
      cabecera.push(leida(celdas.join(',')));
    } else if (!columnas) columnas = celdas;
    else {
      if (celdas.length !== columnas.length) problema(`lleva ${veces(celdas.length, 'celda', 'celdas')}, y las columnas son ${columnas.length}`);
      filas.push(celdas);
    }
  }
  return { cabecera, columnas: columnas ?? [], filas, problemas: [...new Set(problemas)].slice(0, 5) };
}

// «DD/MM/AAAA» y «HH:MM:SS», en UTC, a un instante; o NaN. Un día, una hora, un
// minuto o un segundo que no existen («31/02/2026», «20:78:27») no se leen
// como otro: sin esto, el día y las 24:00 pasarían al siguiente. Ni un año que
// empieza por cero, que las zonas horarias (`mediodia`) escriben más corto.
function instante(fecha, hora) {
  if (!/^\d{2}\/\d{2}\/[1-9]\d{3}$/.test(fecha) || !/^\d{2}:\d{2}:\d{2}$/.test(hora)) return NaN;
  const [d, m, a] = fecha.split('/'), t = Date.parse(`${a}-${m}-${d}T${hora}Z`);
  return enUTC(t) === `${fecha} ${hora} UTC` ? t : NaN;
}
// Un instante en UTC, para citarlo como lo escriben los documentos
// («03/12/2026 11:00:00 UTC»): quien lo busque en el libro lo encuentra así. El
// de una fecha que no existe (NaN, de un documento tocado) se dice así, en vez
// de tumbar el informe.
function enUTC(t) {
  if (!Number.isFinite(t)) return '(una fecha que no existe)';
  const iso = new Date(t).toISOString();
  return `${deDocumento(iso.slice(0, 10))} ${iso.slice(11, 19)} UTC`;
}
// Una fecha («AAAA-MM-DD»), como la escriben los documentos, y la que cae
// `dias` días después.
const deDocumento = (fecha) => fecha.split('-').reverse().join('/');
const fechaMasDias = (fecha, dias) => new Date(Date.parse(`${fecha}T12:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);

// Las 12:00 de una fecha en una zona IANA, a un instante: la hora a que cambia
// de fase un comicio.
function mediodia(huso, fecha) {
  const local = Date.parse(`${fecha}T12:00:00Z`), formato = new Intl.DateTimeFormat('en-US', { timeZone: huso, hourCycle: 'h23', year: 'numeric',
    month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const localDe = (t) => {
    const p = Object.fromEntries(formato.formatToParts(t).map((x) => [x.type, x.value]));
    return Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`);
  };
  let t = local;
  for (let k = 0; k < 3; k++) t = local - (localDe(t) - t);
  return t;
}

// Las cuatro semanas que fija el acta del calendario: desde las 12:00 del día
// de inicio en su zona, cada frontera a las 12:00, siete días naturales después
// de la anterior, con su cambio de hora si lo hay. La Votación se abre en la
// cuarta frontera (21 días) y se cierra en la quinta (28), el instante que
// el acta escribe en UTC (`cierraEnUTC`). Lo que no cuadra, en `descuadre`. Y
// en `duda`, lo que este Node no puede decidir: una zona que no conoce, o que
// ese día lleva una hora más o menos que en el acta, como la de un país que ha
// cambiado su horario desde que se hizo este Node.
function semanasDelCalendario(accion) {
  const [, inicio, huso, cierre, enUTCSegunElActa] = ACTA_DEL_CALENDARIO.exec(accion), desde = inicio.split('/').reverse().join('-');
  const semanas = { huso, inicio, cierre, cierraEnUTC: Date.parse(enUTCSegunElActa), fronteras: [NaN, NaN, NaN, NaN, NaN], descuadre: null, duda: null };
  if ([inicio, cierre].some((fecha) => Number.isNaN(instante(fecha, '12:00:00')))) return { ...semanas, descuadre: 'una de sus fechas no existe' };
  const alMes = deDocumento(fechaMasDias(desde, 28));
  if (alMes !== cierre) return { ...semanas, descuadre: `cierra el ${cierre}, y cuatro semanas desde el ${inicio} acaban el ${alMes}` };
  try { semanas.fronteras = [0, 7, 14, 21, 28].map((dias) => mediodia(huso, fechaMasDias(desde, dias))); } catch {
    return { ...semanas, duda: `es de la zona «${huso}», que este Node no conoce: sus fechas las comprueba uno más nuevo` };
  }
  const enPunto = new Date(semanas.fronteras[4]).toISOString(), porque = `dice que cierra en UTC el ${enUTCSegunElActa}, y las 12:00 del ${cierre} en ${huso} son, `
    + `según las zonas horarias de este Node, el ${enPunto}`;
  if (enPunto === enUTCSegunElActa) return semanas;
  const diferencia = Math.abs(semanas.cierraEnUTC - semanas.fronteras[4]);
  return diferencia > 0 && diferencia <= 3_600_000 ? { ...semanas, duda: `${porque}: o esa zona ha cambiado su horario desde que se hizo este Node, `
    + 'o se tocó el acta. Lo dice uno más nuevo' }
    : { ...semanas, descuadre: porque };
}

// Una cifra como la escriben los documentos: sin ceros delante y con punto de
// millares desde las cinco cifras («1234», «12.345»). La que va escrita de otro
// modo («1.234», «8.54», «012») no es ninguna: NaN, que no cuadra con nada.
const conMillares = (n) => (n < 10_000 ? String(n) : String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'));
const cifra = (x) => {
  const n = Number(String(x).replace(/\./g, ''));
  return Number.isSafeInteger(n) && conMillares(n) === String(x) ? n : NaN;
};
// Un número sin millares, como el ordinal de un acta, el techo o un porcentaje.
const entero = (x) => (/^(?:0|[1-9]\d*)$/.test(String(x)) ? Number(x) : NaN);
const veces = (n, uno, varios) => `${conMillares(n)} ${n === 1 ? uno : varios}`;
// Una enumeración dicha, como la escribe la aplicación: «a», «a y b», «a, b y
// c».
const enumeracion = (partes) => (partes.length < 2 ? partes.join('') : `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`);
// Los ocho primeros de una lista, con «…» si hay más.
const primeros = (lista) => lista.slice(0, 8).join(', ') + (lista.length > 8 ? '…' : '');
// Unas filas, por su ID, y una cuenta de votos o de duelos con las suyas: el
// informe dice dónde mirar, y no solo cuántos son.
const filasCon = (ids) => `${ids.length === 1 ? 'la fila' : 'las filas'} ${primeros(ids)}`;
const conSusFilas = (ids, una, varias) => `${veces(ids.length, una, varias)}: ${filasCon(ids)}`;
// Una línea copiada en el informe, sin pasar de ochenta caracteres.
const recorte = (texto) => (texto.length > 80 ? `${texto.slice(0, 79)}…` : texto);
// Una sal: 32 cifras hexadecimales en minúscula, 128 bits al azar.
const esSal = (x) => /^[0-9a-f]{32}$/.test(x);

// ---------------------------------------------------------------------------
// Las frases que escribe la aplicación en sus documentos, escritas aquí otra
// vez desde lo que publica.

const FECHA = '(\\d{2}/\\d{2}/\\d{4})', HORA = '(\\d{2}:\\d{2}:\\d{2})', HUELLA = '([0-9a-f]{64})';
// Una cuenta con su nombre, que la aplicación escribe en singular si es una y,
// si no, en plural: con la cifra cambiada, el nombre delata que se tocó.
const cuantas = (una, varias) => `(1(?= ${una}\\b)|(?!1 )[\\d.]+(?= ${varias}\\b)) (?:${varias}|${una})`;
const VIGENTES = cuantas('contribución vigente', 'contribuciones vigentes'), VISTAS = cuantas('visualización', 'visualizaciones');
const SELLO = `el registro administrativo llevaba ${cuantas('acta', 'actas')} al`;
const frase = (texto) => new RegExp(`^${texto}$`);
// La cabecera del libro, en el orden en que la escribe la aplicación: cada
// frase, por su clave, con lo que dice y cómo se lee. Las primeras van siempre,
// salvo las bajas del techo y los emparejamientos sin votar, que van si los
// hay. Y tras ellas, el libro cuya huella ya no es la que se publicó al cierre
// dice cuál era, con la fecha del cierre; que la de este archivo ya no puede
// coincidir, y lo que ha cambiado, o que nada de lo que consta lo explica.
const FRASES_DEL_LIBRO = [
  ['primera', 'de qué comicio y casa es', 'comparaciones · .*'],
  ['acciones', 'cuántas acciones ordena', `${cuantas('acción ordenada', 'acciones ordenadas')} cronológicamente: `
    + `${cuantas('emparejamiento propuesto', 'emparejamientos propuestos')}(?: y(?!.* y )|,(?=.* y )) ${cuantas('voto emitido', 'votos emitidos')}`
    + `(?: y ${cuantas('fila anulada', 'filas anuladas')} por derecho al olvido)?`],
  ['votacion', 'la Votación', `la Votación se abrió el ${FECHA} ${HORA} UTC y se cerró el ${FECHA} ${HORA} UTC`],
  ['semilla', 'la semilla', `semilla del sorteo: ${HUELLA}`],
  ['compromiso', 'el acta que la comprometió', 'su huella SHA-256(?: no se comprometió en el registro administrativo'
    + `|, comprometida al convocarse el comicio en el acta (\\d+) del registro administrativo \\(${FECHA} ${HORA} UTC\\): ${HUELLA})`],
  ['lista', 'la huella de la lista', `huella de la lista congelada, que entra en cada extracción: ${HUELLA}`],
  ['censo', 'la huella del censo', `huella del censo congelado al abrirse la Votación, que da su número a cada votante: ${HUELLA}`],
  ['cadencia', 'la cadencia', `los pesos del sorteo se rehacen cada ${cuantas('voto', 'votos')} \\(§9\\.1 del diseño\\)`],
  ['encuentros', 'de qué cifras sale la cadencia', `la cadencia sale de ${VIGENTES} y ${cuantas('encuentro previsto', 'encuentros previstos')}: `
    + `${cuantas('persona', 'personas')} del censo por un techo de (\\d+)`],
  ['techo', 'el techo', `techo de votos por votante, común a todo el censo: (\\d+), con la ratio de (\\S+) fijada al abrirse la Votación y ${VIGENTES}`],
  ['baja', 'una baja del techo', `desde el acta (\\d+) del registro administrativo \\(${FECHA} ${HORA} UTC\\), con ${VIGENTES}, el techo baja a (\\d+)`],
  ['sinVotar', 'los emparejamientos sin votar', 'nadie llegó a votar ([\\d.]+) de esos emparejamientos'],
  ['apertura', 'el sello de la apertura', `${SELLO} abrirse la Votación(?:; el eslabón de la última era ${HUELLA})?`],
  ['cierre', 'el sello del cierre', `${SELLO} cerrarse la votación(?:; el eslabón de la última era ${HUELLA})?`],
  ['cadena', 'cómo se rehace cada eslabón', 'cada fila lleva una sal al azar, una hoja y un eslabón: la hoja es el SHA-256 de la sal, dos puntos y sus celdas de acción y par, '
    + 'como se publican, y el eslabón, el del eslabón de la anterior, dos puntos y sus celdas de fecha, hora, votante y hoja; '
    + 'la primera encadena con la huella de la lista congelada, y una fila anulada pierde su sal y conserva su hoja'],
  ['publicada', 'la huella publicada al cierre', `huella SHA-256 publicada al cierre: ${HUELLA} \\(${FECHA}\\)`],
  ['yaNo', 'que ya no la da', 'la huella de ESTE archivo ya no coincide con aquella, ni puede volver a coincidir, porque la lleva dentro'],
  ['cambios', 'lo que ha cambiado desde entonces', 'lo que ha cambiado desde entonces:'],
  ['anuladas', 'cuántas filas se anularon', '– (?:una fila se anuló|((?![01] )[\\d.]+) filas se anularon) por derecho al olvido, y su contenido ya no está'],
  ['tachado', 'que un olvido tachó un nombre', '– un derecho al olvido tachó un nombre en el de la casa o en el del comicio, y sin él no se rehace el libro que se publicó'],
  // Que acabe en su comilla se mira antes: a una línea larga que repitiera la
  // frase sin acabar en ella se le probarían todos los cortes.
  ['casa', 'cómo se llamaba la casa', '– la casa se llamaba «(?=.*»$)(.*)» y hoy se llama «(.*)»'],
  ['comicio', 'cómo se llamaba el comicio', '– el comicio se llamaba «(?=.*»$)(.*)» y hoy se llama «(.*)»'],
  ['sinExplicacion', 'que nada de lo que consta lo explica', 'y nada de lo que consta lo explica: ni filas anuladas por un derecho al olvido ni un cambio de nombre']
].map(([clave, que, texto]) => ({ clave, que, lee: frase(texto) }));
const VAN_SIEMPRE = 'primera acciones votacion semilla compromiso lista censo cadencia encuentros techo apertura cierre cadena';
const ORDEN_DEL_LIBRO = new RegExp(`^${VAN_SIEMPRE.replace('techo', 'techo(?: baja)*(?: sinVotar)?')}`
  + '(?: publicada yaNo (?:cambios(?=.)(?: anuladas)?(?: tachado)?(?: casa)?(?: comicio)?|sinExplicacion))?$');
const EN_REFERENTES = {
  participacion: frase(`participación: ([\\d.]+) de ${cuantas('cuenta con voto', 'cuentas con voto')}, el (\\d+) %, truncado`),
  umbral: frase('umbral de participación, fijado al abrirse la Votación: (0|[1-9]\\d*) %, (que la participación alcanza|que la participación no alcanza)'),
  conVoto: frase('cuentas con voto, por su número del censo: (ninguna|\\d+(?:, \\d+)*)'),
  visibilidad: frase(`índice de libertad de expresión, sobre ${VIGENTES}: el 95 % ha recibido al menos ${VISTAS}, con ${cuantas('apartada', 'apartadas')}, `
    + `y la menos vista, ${VISTAS}`)
};
// Una frase de cabecera, como la escribe la aplicación: la almohadilla sola en
// su celda, y la frase, desarmada como cualquier otra, en la siguiente.
const lineaDeCabecera = (texto) => `#,${celdaDe(texto)}`;

// Lo que la aplicación no deja en un texto de una línea, que guarda como se lee
// (README, «Formato de los documentos»). De lo que no se ve, admite las uniones
// y los selectores que cambian cómo se pinta lo que llevan delante: un emoji, un
// ideograma, una letra o una marca de otra escritura, o la cifra de una tecla
// («8️⃣»). Si alguno sobra donde va, no se comprueba aquí: lo que falla, la
// aplicación no lo escribe nunca.
const FUERA_DE_FORMA = [
  [/[\u0000-\u001F\u007F-\u009F\uFFF9-\uFFFB]/u, 'lleva un carácter de control'],
  [/(?! )[\s\u2800]/u, 'lleva un blanco que no es un espacio'],
  [/^ | $/, 'empieza o acaba con un espacio'],
  [/ {2}/, 'lleva dos espacios seguidos'],
  [/(?![\u200C\u200D\uFE00-\uFE0F\u{E0100}-\u{E01EF}\u{E0020}-\u{E007F}])\p{Default_Ignorable_Code_Point}/u, 'lleva algo que no se ve'],
  [/(?<!(?!\p{Script=Latin}|[\d#*](?!\uFE0F\u20E3))[\p{L}\p{M}\p{Emoji}\p{Ideographic}\p{Cn}\p{Default_Ignorable_Code_Point}])\p{Default_Ignorable_Code_Point}/u, 'lleva algo que no se ve']
];
const fueraDeForma = (texto) => FUERA_DE_FORMA.find(([veta]) => veta.test(texto))?.[1] ?? (texto === texto.normalize('NFC') ? null : 'no va en forma compuesta (NFC)');
// La extensión de un texto en caracteres (puntos de código), como la mide la
// aplicación, y la más corta que admite en una contribución.
const caracteres = (texto) => [...texto].length;
const MINIMO_DE_UNA_CONTRIBUCION = 11;

// Las tres casillas de la configuración de un comicio, en el orden de su
// pantalla: los votos por participante (la ratio), el máximo de caracteres de
// cada contribución, con sus millares, y el umbral de participación, un entero
// hasta el 100 %. Cómo se nombran en el informe, y cómo dice un acta que una
// cambia y adónde la lleva.
const CASILLAS = {
  ratio: { nombre: 'la ratio de votos por participante', corto: 'la ratio', lo: 'la',
    cambia: /^votos por participante de ([\d.]+) a ([\d.]+)$/, lee: cifra, hasta: (a) => `a ${conMillares(a)}` },
  maximo: { nombre: 'el máximo de caracteres', corto: 'el máximo de caracteres', lo: 'lo',
    cambia: /^máximo de caracteres de ([\d.]+) a ([\d.]+)$/, lee: cifra, hasta: (a) => `a ${conMillares(a)}` },
  umbral: { nombre: 'el umbral de participación', corto: 'el umbral', lo: 'lo',
    cambia: /^umbral de participación del (\d+) % al (\d+) %$/, lee: (x) => (entero(x) <= 100 ? entero(x) : NaN), hasta: (a) => `al ${a} %` }
};
const ACTA_DE_LA_CONFIGURACION = 'Actualiza la configuración del comicio';
const ACTA_DE_LA_CONFIGURACION_AL_NACER = 'Declara la configuración del comicio';
// Las cifras con que nace un comicio ({ ratio, maximo, umbral }), de las que
// parte cada cambio, o null si su acta no las escribe como la aplicación.
function cifrasAlNacer(accion) {
  const leidas = /: ([\d.]+) votos por participante, un máximo de ([\d.]+) caracteres y un umbral de participación del (\d+) %$/.exec(accion);
  const cifras = Object.entries(CASILLAS).map(([clave, { lee }], k) => [clave, lee(leidas?.[k + 1])]);
  return leidas?.index !== ACTA_DE_LA_CONFIGURACION_AL_NACER.length || cifras.some(([, x]) => Number.isNaN(x)) ? null : Object.fromEntries(cifras);
}
// Lo que cambia un acta de la configuración, casilla a casilla ({ ratio: [de,
// a], … }), en su orden y ninguna sin cambio, y lo que no se lee como lo escribe
// la aplicación (`mal`); o null si el acta no es de la configuración.
function cambiosDeLaConfiguracion(accion) {
  if (accion !== ACTA_DE_LA_CONFIGURACION && !accion.startsWith(`${ACTA_DE_LA_CONFIGURACION}: `)) return null;
  const cambios = {}, partes = accion.slice(ACTA_DE_LA_CONFIGURACION.length + 2).split('; ');
  let mal = partes[0] ? null : 'no dice qué cifra cambia';
  for (const [clave, { nombre, cambia, lee }] of Object.entries(CASILLAS)) {
    const [de, a] = cambia.exec(partes[0])?.slice(1).map(lee) ?? [NaN, NaN];
    if (Number.isNaN(de) || Number.isNaN(a)) continue;
    if (de === a) mal ??= `dice que ${nombre} pasa de ${de} a ${a}, y sin cambio no hay acta`;
    cambios[clave] = [de, a];
    partes.shift();
  }
  if (partes.length) mal ??= `no escribe «${recorte(partes[0])}» como la aplicación: la ratio, el máximo de caracteres y el umbral, por ese orden, cada uno de una cifra a otra`;
  return { cambios, mal };
}

const EMPAREJAMIENTO = /^(\S+) vs\. (\S+)$/, VOTO = /^Gana (\S+)$/;
const ANULADA = 'Anulado por derecho al olvido', IDENTIDAD_OLVIDADA = 'Identidad olvidada', TEXTO_RETIRADO = '[Retirada por su autor]';
// El nombre del servicio, que firma el compromiso de cada semilla: un acta sin
// persona, que ningún olvido toca. Y el de la Dirección, que firma con él y no
// con el suyo.
const FIRMA_DEL_SERVICIO = 'Servicio Zovilop', FIRMA_DE_LA_DIRECCION = 'Dirección de Zovilop';
// La espera entre el emparejamiento y su voto.
const ESPERA_DEL_VOTO_MS = 30_000;
// Los roles de una casa: un Gestor o el Anfitrión cotejan las altas, y el
// Anfitrión la gobierna. Los demás son del servicio.
const DE_LA_CASA = ['Participante', 'Gestor', 'Anfitrión'], COTEJAN = ['Gestor', 'Anfitrión'];

// Las actas de las cuentas: la que abre su titular, la que activa con su código
// (y ya no se desactiva) o el código que agota.
const ACTA_DEL_ALTA = 'Crea su cuenta de Participante';
const ACTA_DE_LA_ACTIVACION = 'Activa su cuenta con su código personal';
const ACTA_DEL_CODIGO_AGOTADO = 'Agota los intentos de su código personal, que queda anulado: el alta vuelve a la cola';
// Las que dicen algo de una persona tras su nombre y dos puntos: el cotejo de
// su vínculo, su corrección (del vínculo anterior al nuevo, con una flecha), el
// alta declinada y el relevo del Anfitrión, con su motivo. Y las que acaban en
// el nombre: el código emitido, la vuelta a la cola y el rol que se da.
const ACTA_DEL_COTEJO = 'Coteja el vínculo de ', ACTA_DE_LA_CORRECCION = 'Corrige el vínculo de ';
const ACTA_DE_LA_DECLINACION = 'Declina el alta de ', ACTA_DEL_RELEVO = 'Releva de la anfitrionía a ';
const ACTA_DEL_CODIGO = /^Emite código personal para (.+)$/, ACTA_DE_LA_VUELTA_A_LA_COLA = /^Devuelve a la cola el alta de (.+)$/;
const ACTA_DEL_ROL = /^Asigna el rol (\S+) a (.+)$/;
// El acta del olvido: con el censo publicado, el número de quien se fue y la
// última fila del libro; y lo que cambió, cada cosa con la huella de cómo
// queda, que es la hoja que da con su sal nueva.
const LO_QUE_CAMBIA = '(?:el acta|la contribución) \\d+ \\(queda con la huella [0-9a-f]{64}\\)';
const ACTA_DEL_OLVIDO = new RegExp('^Ejerce el derecho al olvido'
  + '(?: \\(número (\\d+) del censo, (?:tras la fila (\\d+) del libro|antes de la primera fila del libro)\\))?'
  + `(?:; cambia (${LO_QUE_CAMBIA}(?:(?:, | y )${LO_QUE_CAMBIA})*))?$`);
const CADA_COSA = /(el acta|la contribución) (\d+) \(queda con la huella ([0-9a-f]{64})\)/g;
// Las de la casa y sus comicios. La casa nace con su despliegue, que es la
// primera acta de su registro y del de cada uno de sus comicios, y el primero de
// ellos con ella, como «Primer comicio»; los demás nacen convocados, con su
// nombre y su ámbito. Y cada cambio de nombre, de cuál a cuál.
//
// Un nombre es texto libre, y puede llevar las palabras con que su acta separa
// lo que dice (`» como «`, `» y asigna el rol Anfitrión a `, `»: `). Por eso
// esas actas no se parten por ellas: se leen con lo que el registro ya ha dicho
// (`leerRegistro`). Aquí van enteras, con `…` en el sitio de cada nombre, y se
// guardan los trozos que quedan entre ellos.
const [ACTA_DEL_DESPLIEGUE, ASIGNA_AL_FUNDADOR] = 'Despliega la casa «…» y asigna el rol Anfitrión a …'.split('…');
const [ACTA_DEL_NOMBRE_DE_LA_CASA, COMO] = 'Renombra la organización «…» como «…»'.split('…');
const [ACTA_DEL_NOMBRE] = 'Renombra el comicio «…» como «…»'.split('…'), NOMBRE_DEL_PRIMER_COMICIO = 'Primer comicio';
const ACTA_DE_LA_CONVOCATORIA = /^Convoca el comicio «(.*)»$/;
const ACTA_DEL_AMBITO_AL_NACER = 'Declara su ámbito: ', [ACTA_DEL_AMBITO] = 'Declara el ámbito de «…»: …'.split('…');
// El ámbito sin una lista de vínculos, y las marcas de las excepciones, que van
// detrás.
const TODA_LA_ORGANIZACION = 'Toda la organización';
const EXCEPCION_DENTRO = ' · dentro pese al ámbito: ', EXCEPCION_FUERA = ' · fuera pese al ámbito: ';
const ACTA_DEL_CALENDARIO = frase(`Fija el calendario: cuatro semanas desde el ${FECHA} a las 12:00 \\(([^()]+)\\); la votación cierra el ${FECHA} a las 12:00, `
  + 'en UTC (\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z)');
const ACTA_DE_LA_SEMILLA = /^Compromete la semilla del sorteo: su huella SHA-256 es ([0-9a-f]{64})$/;
const ACTA_DEL_ENUNCIADO = /^(?:Fija el enunciado: «.+»|Retira el enunciado)$/;
// Y las demás: la clave con que se crean las altas, la visita de un Técnico a
// la casa, que la nombra, y el marco dentro del que cada comicio elige sus
// cifras.
const ACTA_DE_LA_CLAVE = 'Renueva la clave de alta', ACTA_DEL_MARCO = 'Actualiza el marco del servicio';
const ACTA_DE_LA_VISITA = 'Inicia la visita a «', ACTA_DEL_FIN_DE_LA_VISITA = 'Finaliza la visita';

// ---------------------------------------------------------------------------
// Los documentos, por sus columnas, en el orden de las pestañas de
// Transparencia y de la guía: el censo, Contribuciones, Comparaciones,
// Referentes y el registro administrativo.

const COLUMNAS = {
  censo: ['ID', 'Nombre y apellidos', 'Vínculo'],
  lista: ['ID', 'Contribución', 'Firma', 'Sal', 'Hoja'],
  libro: ['ID', 'Fecha (UTC)', 'Hora (UTC)', 'Acción', 'Votante', 'Par', 'Sal', 'Hoja', 'Eslabón'],
  referentes: ['#', 'Pts', 'Vis', 'ID', 'Contribución', 'Firma'],
  registro: ['ID', 'Fecha (UTC)', 'Hora (UTC)', 'Actor', 'Acción', 'Sal', 'Hoja', 'Eslabón'],
  // La que se descarga mientras se vota, solo con las hojas: no es uno de los
  // cinco, y sin ella no falta nada (`CINCO`).
  congelada: ['ID', 'Hoja']
};
const NOMBRES = { censo: 'el censo', lista: 'Contribuciones', libro: 'el libro de Comparaciones', referentes: 'Referentes',
  registro: 'el registro administrativo', congelada: 'la lista congelada' };
const CINCO = ['censo', 'lista', 'libro', 'referentes', 'registro'];

// Las opciones de la orden, cada una con su valor en el argumento siguiente o
// tras su «=». Lo que no encaja (una opción que no conoce, una huella que no lo
// es) la detiene con 2 antes de empezar: si se ignorara, se verificaría otra
// cosa que la pedida.
function argumentos(lista) {
  const pedido = { ficheros: [], huellas: [], comprobantes: [], testigos: [], json: false, estricto: false };
  const parar = (porque) => {
    console.error(porque);
    process.exit(2);
  };
  for (let k = 0; k < lista.length; k++) {
    const [, opcion, trasElIgual] = /^(--[a-z-]+)=([^]*)$/.exec(lista[k]) ?? [null, lista[k]];
    const valor = () => trasElIgual ?? lista[++k] ?? '';
    if (opcion === '--huella') {
      const huella = valor();
      if (!esHuella(huella.toLowerCase())) parar(`--huella quiere 64 cifras hexadecimales, y ha recibido «${huella}».`);
      pedido.huellas.push(huella.toLowerCase());
    } else if (opcion === '--testigo' || opcion === '--testigo-del-registro') {
      const delLibro = opcion === '--testigo', dado = valor(), [, n, eslabon] = /^([1-9]\d*):([0-9a-f]{64})$/.exec(dado.toLowerCase()) ?? [];
      if (!Number.isSafeInteger(Number(n))) {
        parar(`${opcion} quiere ${delLibro ? 'cuántas filas tenía el libro' : 'cuántas actas tenía el registro'}, dos puntos y el eslabón de la última `
          + `(64 cifras hexadecimales), y ha recibido «${dado}».`);
      }
      pedido.testigos.push({ de: delLibro ? 'libro' : 'registro', n: Number(n), eslabon });
    } else if (opcion === '--comprobantes') {
      const fichero = valor();
      if (!fichero) parar('--comprobantes quiere el fichero que se descargó con «Descargar mis comprobantes».');
      pedido.comprobantes.push(fichero);
    } else if (['--ayuda', '--help', '-h'].includes(lista[k])) return { ayuda: true };
    else if (lista[k] === '--json' || lista[k] === '--estricto') pedido[lista[k].slice(2)] = true;
    else if (lista[k].startsWith('-')) {
      parar(`No conozco la opción «${lista[k]}». Se puede: --huella HEX, --testigo FILAS:ESLABÓN, --testigo-del-registro ACTAS:ESLABÓN, `
        + '--comprobantes FICHERO, --estricto, --json, --ayuda.');
    } else pedido.ficheros.push(lista[k]);
  }
  return pedido;
}

// Los documentos de las rutas: cada fichero suelto, y los .csv de cada
// carpeta. La huella, la de sus bytes, la que da `sha256sum`. Dos del mismo
// tipo (una carpeta de descargas con los de dos comicios) no se eligen al
// azar: se dicen en `repetidos`, y la orden para.
function leerDocumentos(rutas) {
  const documentos = {}, avisos = [], repetidos = [];
  const ficheros = rutas.flatMap((r) => {
    try {
      return statSync(r).isDirectory() ? readdirSync(r).filter((f) => f.toLowerCase().endsWith('.csv')).sort().map((f) => join(r, f)) : [r];
    } catch {
      avisos.push(`no se puede leer «${r}»`);
      return [];
    }
  });
  for (const fichero of ficheros) {
    let bytes;
    try { bytes = readFileSync(fichero); } catch { avisos.push(`no se puede leer «${fichero}»`); continue; }
    let texto, utf8 = true;
    try { texto = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes); } catch {
      utf8 = false;
      texto = new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes);
    }
    const csv = leerCSV(texto);
    if (!utf8) csv.problemas.unshift('no es UTF-8 válido');
    const tipo = Object.keys(COLUMNAS).find((t) => COLUMNAS[t].join('|') === csv.columnas.join('|'));
    // Otra codificación rompe las tildes de las columnas («Vínculo»): se dice
    // por qué no se reconoce.
    if (!tipo) { avisos.push(`«${basename(fichero)}» no tiene las columnas de ningún documento del comicio${utf8 ? '' : ': no es UTF-8 válido'}`); continue; }
    if (documentos[tipo]) { repetidos.push(`${NOMBRES[tipo]}: «${documentos[tipo].ruta}» y «${fichero}»`); continue; }
    // Solo el libro y Referentes llevan cabecera: en otro, una frase colada se
    // leería como suya.
    if (csv.cabecera.length && tipo !== 'libro' && tipo !== 'referentes') csv.problemas.push('lleva una cabecera, y la aplicación no le escribe ninguna');
    documentos[tipo] = { tipo, ruta: fichero, fichero: basename(fichero), texto, huella: createHash('sha256').update(bytes).digest('hex'), ...csv };
  }
  // En el orden de `COLUMNAS`, no en el de las rutas: el informe los recorre
  // siempre igual.
  const ordenados = Object.fromEntries(Object.keys(COLUMNAS).filter((t) => documentos[t]).map((t) => [t, documentos[t]]));
  return { documentos: ordenados, avisos, repetidos };
}

// ---------------------------------------------------------------------------
// El registro administrativo, leído una vez y en su orden.

// Sus actas, cada una con su ordinal y su instante, y con la hoja que da: el
// SHA-256 de su sal, dos puntos y su fila.
const actasDe = (registro) => (registro?.filas ?? []).map((f, i) => ({
  ordinal: i + 1, id: f[0], fecha: f[1] ?? '', hora: f[2] ?? '', actor: leida(f[3] ?? ''), accion: leida(f[4] ?? ''), sal: f[5] ?? '',
  hoja: f[6] ?? '', eslabon: f[7] ?? '', instante: instante(f[1], f[2]), da: sha256(`${f[5] ?? ''}:${f.slice(1, 5).map(escrita).join(',')}`)
}));
// Dos actas que firma a la vez la misma persona, como las de un nacimiento.
const juntas = (a, b) => !!a && !!b && a.fecha === b.fecha && a.hora === b.hora && a.actor === b.actor;

// Las del olvido: las firma la identidad olvidada, y dicen el número del censo
// de quien se fue, la última fila del libro cuando se fue (sin ninguna, 0) y lo
// que cambió, cada cosa con su huella: las actas, por su ordinal, y las
// contribuciones, por su número.
const olvidosDe = (actas) => actas.flatMap((a) => {
  const o = a.actor === IDENTIDAD_OLVIDADA ? ACTA_DEL_OLVIDO.exec(a.accion) : null;
  if (!o) return [];
  const cosas = [...(o[3] ?? '').matchAll(CADA_COSA)].map(([, que, n, huella]) => ({ acta: que === 'el acta', n, huella }));
  const huellasDe = (suyas) => new Map(suyas.map((c) => [c.n, c.huella]));
  return [{ ordinal: a.ordinal, instante: a.instante, numero: o[1] ?? '', fila: o[1] ? (o[2] ?? '0') : '', cosas,
    actas: huellasDe(cosas.filter((c) => c.acta)), contribuciones: huellasDe(cosas.filter((c) => !c.acta)) }];
});

// Un nombre como lo publican el libro y el censo, ante el del registro: el
// mismo o, si un olvido lo tachó y chocaba con otro, con su número detrás
// («… (2)»), y otro más si vuelve a chocar. Las actas de antes no lo llevan.
const literal = (texto) => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const comoEnElRegistro = (nombre) => literal(nombre) + (nombre.includes(IDENTIDAD_OLVIDADA) ? '(?: \\(\\d+\\))*' : '');
const mismoNombre = (publicado, delRegistro) => new RegExp(`^${comoEnElRegistro(delRegistro)}$`).test(publicado);

// Una cuenta de la que el registro no ha dicho nada, y si está cotejada: lo está
// desde que tiene su código, la haya activado o no.
const NUEVA = { estado: 'sin alta en el registro', rol: 'Participante', vinculo: null, dudosa: false };
const NO_LA_ESCRIBE = 'la aplicación no escribe ninguna acta así';
const cotejada = (cuenta) => cuenta?.estado === 'con su código' || cuenta?.estado === 'activada';

// El registro, leído acta a acta. Da:
//   - `tras`, lo que lleva dicho tras cada una, por su ordinal (en el 0, antes
//     de la primera): cómo se llaman la casa y el comicio, qué acta lo dijo y
//     cuál cambió un nombre que no era el que había (`roto`); con cuál nació el
//     comicio, su ámbito y la que lo declaró; las cifras de su configuración,
//     cada una con el acta que la fijó; y quién es el Anfitrión, quién visita
//     la casa y entre qué horas admite altas, si se sabe;
//   - `cuentas`, cada una como la fue dejando cada acta que habla de ella;
//   - `imposible`, la primera acta que no pudo firmarse, con su porqué, según
//     las reglas del servicio, escritas aquí otra vez desde el README;
//   - `sinDecidir`, las actas que no se sabe de quién hablan.
//
// Cada acta se lee con lo que dijeron las de antes. Un nombre es texto libre, y
// puede llevar los signos que lo separan del resto (`» como «`, «: », una
// flecha): no se parte por ellos, sino que se busca el que ya se conoce.
function leerRegistro(registro) {
  const actas = actasDe(registro), olvidos = olvidosDe(actas), sinDecidir = [];
  let cuentas = new Map(), imposible = null;
  const cuenta = (quien, hasta = Infinity) => (cuentas.get(quien) ?? []).filter((c) => c.desde <= hasta).at(-1);
  const citan = (acta) => olvidos.filter((o) => o.actas.has(String(acta.ordinal))).map((o) => o.ordinal);
  const tras = [{ casa: null, casaEn: 0, comicio: null, comicioEn: 0, roto: 0, nacio: 0, ambito: TODA_LA_ORGANIZACION, ambitoEn: 0, cifras: {},
    anfitrion: null, visita: null, altas: null }];
  for (const a of actas) {
    const [laDeAntes, previa, siguiente] = [actas[a.ordinal - 3], actas[a.ordinal - 2], actas[a.ordinal]], alFundar = a.ordinal <= 6 && juntas(a, actas[0]);
    let ahora, tachados, seSabe;
    // De quién habla un nombre: de la cuenta que lo lleva o, si un olvido lo
    // tachó, de quien se fue con él, por el ordinal de ese olvido, que cita el
    // acta (`tachados`, en el orden en que se leen); si no la cita ninguno, de
    // nadie (0).
    const quien = (nombre) => {
      const cual = nombre === IDENTIDAD_OLVIDADA ? tachados.shift() ?? 0 : nombre;
      if (cuenta(cual)?.dudosa) seSabe = false;
      return cual;
    };
    // Cómo deja el acta una cuenta, y qué cifras de la configuración fija.
    const deja = (persona, cambios) => {
      if (persona) cuentas.set(persona, [...(cuentas.get(persona) ?? []), { ...NUEVA, ...cuenta(persona), ...cambios, desde: a.ordinal }]);
    };
    const fija = (cifras) => {
      ahora.cifras = { ...ahora.cifras };
      for (const [clave, valor] of Object.entries(cifras)) ahora.cifras[clave] = { valor, acta: a.ordinal };
    };
    // Lo que un acta dice de una persona tras su nombre y dos puntos. El nombre
    // también puede llevarlos: se toma el más largo de los que ya se conocen.
    const deQuien = (arranque) => {
      const resto = a.accion.slice(arranque.length), nombres = [...resto.matchAll(/: /g)].map((m) => resto.slice(0, m.index));
      if (!a.accion.startsWith(arranque) || !nombres.length) return null;
      const nombre = nombres.filter((n) => cuentas.has(n)).at(-1) ?? nombres[0];
      return { persona: quien(nombre), dice: resto.slice(nombre.length + 2) };
    };

    // Lee el acta: anota lo que cambia y devuelve por qué no pudo firmarse, si
    // no pudo.
    const leer = () => {
      let m;
      if (olvidos.some((o) => o.ordinal === a.ordinal)) {
        const suya = cuenta(a.ordinal);
        deja(a.ordinal, { estado: 'olvidada' });
        return (!suya && 'no cita el alta de quien se fue') || (!suya.dudosa && suya.rol !== 'Participante' && `quien se fue era ${suya.rol}, y antes se le releva de su cargo`);
      }
      // Quien firma. Un Gestor o el Anfitrión cotejan, y el Anfitrión gobierna la
      // casa, con su cuenta activada. La Dirección y los Técnicos son del
      // servicio, y de quien no es miembro de esta casa no se sabe si es Técnico
      // en otra: no se da por malo.
      const firma = quien(a.actor), suya = cuenta(firma), rol = suya?.rol, activa = suya?.estado === 'activada';
      const gobierna = activa && rol === 'Anfitrión', coteja = activa && COTEJAN.includes(rol), direccion = a.actor === FIRMA_DE_LA_DIRECCION;
      const esMiembro = cotejada(suya) || (suya && rol !== 'Participante'), tecnico = !direccion && a.actor !== FIRMA_DEL_SERVICIO && (!esMiembro || rol === 'Técnico');
      const deVisita = tecnico && ahora.visita === firma, NO_GOBIERNA = !gobierna && 'la firma solo el Anfitrión, con su cuenta activada';
      const SIN_NACER = !ahora.nacio && 'el comicio no había nacido';

      // La casa nace con su despliegue, que se firma a la vez que el cotejo y
      // el código de quien la funda: su nombre es el del acta de su código, la
      // tercera, y el de la casa, lo que queda entre las comillas.
      if (a.ordinal === 1 || a.accion.startsWith(ACTA_DEL_DESPLIEGUE)) {
        const aLaVez = a.ordinal === 1 && juntas(a, actas[1]) && juntas(a, actas[2]);
        const fundador = aLaVez ? ACTA_DEL_CODIGO.exec(actas[2].accion)?.[1] : undefined, cola = `${ASIGNA_AL_FUNDADOR}${fundador}`;
        if (fundador === undefined || !a.accion.startsWith(ACTA_DEL_DESPLIEGUE) || !a.accion.slice(ACTA_DEL_DESPLIEGUE.length).endsWith(cola)) {
          return 'el registro empieza con el despliegue de la casa, que se firma a la vez que el cotejo y el código de quien la funda, y una vez';
        }
        ahora.anfitrion = quien(fundador);
        [ahora.casa, ahora.casaEn] = [a.accion.slice(ACTA_DEL_DESPLIEGUE.length, -cola.length), 1];
        deja(ahora.anfitrion, { estado: 'en la cola', rol: 'Anfitrión' });
        return (ahora.anfitrion === firma && 'nadie funda una casa a su nombre')
          || ((separaUnAmbito(fundador) || [FIRMA_DEL_SERVICIO, FIRMA_DE_LA_DIRECCION].includes(fundador)) && 'el nombre de quien la funda se leería como un ámbito o como el servicio');
      }

      // De la cuenta propia: su alta y su código.
      if (a.accion === ACTA_DEL_ALTA) {
        deja(firma, { estado: 'en la cola' });
        return (suya && 'quien la firma ya tenía su cuenta') || ((direccion || a.actor === FIRMA_DEL_SERVICIO) && 'el servicio no tiene cuenta en ninguna casa')
          || (ahora.altas && !(a.instante >= ahora.altas[0] && a.instante < ahora.altas[1]) && 'la casa no tenía ningún comicio en su Registro');
      }
      if (a.accion === ACTA_DE_LA_ACTIVACION || a.accion === ACTA_DEL_CODIGO_AGOTADO) {
        deja(firma, { estado: a.accion === ACTA_DE_LA_ACTIVACION ? 'activada' : 'en la cola' });
        return suya?.estado !== 'con su código' && 'su cuenta no tenía un código sin usar';
      }

      // De la cuenta de otra persona: su cotejo, su código, y su alta declinada o
      // devuelta a la cola. Los dos primeros, al Anfitrión, mientras nadie coteje
      // en su casa, se los firma el servicio, como quien la despliega.
      const nadieCoteja = () => ![...cuentas.values()].map((suyas) => suyas.at(-1)).some((c) => !c.dudosa && c.estado === 'activada' && COTEJAN.includes(c.rol));
      const loFirmaElServicio = (de) => (direccion || tecnico) && de?.rol === 'Anfitrión' && nadieCoteja();
      const noCoteja = (persona, delServicio) => (!coteja && !delServicio && 'la firma solo un Gestor o el Anfitrión, con su cuenta activada')
        || (persona === firma && 'nadie la firma sobre su propia cuenta') || (!cuenta(persona, a.ordinal - 1) && 'esa cuenta no existía');
      if ((m = deQuien(ACTA_DEL_COTEJO))) {
        const de = cuenta(m.persona);
        deja(m.persona, { vinculo: m.dice });
        return noCoteja(m.persona, loFirmaElServicio(de)) || (de.vinculo !== null && 'esa cuenta ya tenía un vínculo cotejado') || malVinculo(m.dice);
      }
      // La corrección dice el vínculo anterior, que ya dio el registro, y el
      // nuevo tras una flecha. Sin un anterior que la explique, el nuevo es lo
      // que sigue a la última.
      if ((m = deQuien(ACTA_DE_LA_CORRECCION))) {
        const de = cuenta(m.persona), antes = de?.vinculo == null ? null : new RegExp(`^${comoEnElRegistro(de.vinculo)} → `).exec(m.dice), flecha = m.dice.lastIndexOf(' → ');
        const nuevo = m.dice.slice(antes ? antes[0].length : flecha + 3);
        if (flecha >= 0) deja(m.persona, { vinculo: nuevo });
        return noCoteja(m.persona) || (!antes && 'esa cuenta no tenía el vínculo que corrige') || malVinculo(nuevo);
      }
      if ((m = ACTA_DEL_CODIGO.exec(a.accion))) {
        const persona = quien(m[1]), de = cuenta(persona), delServicio = loFirmaElServicio(de);
        deja(persona, { estado: 'con su código' });
        return noCoteja(persona, delServicio)
          || ((de.estado === 'activada' || de.estado === 'declinada') && `esa cuenta estaba ${de.estado}`)
          || (de.vinculo === null && 'el vínculo de esa cuenta no estaba cotejado');
      }
      if ((m = deQuien(ACTA_DE_LA_DECLINACION))) {
        const de = cuenta(m.persona);
        deja(m.persona, { estado: 'declinada' });
        return noCoteja(m.persona) || (de.estado !== 'en la cola' && 'esa alta no estaba en la cola')
          || (de.rol !== 'Participante' && `esa persona era ${de.rol}, y antes se le releva de su cargo`);
      }
      if ((m = ACTA_DE_LA_VUELTA_A_LA_COLA.exec(a.accion))) {
        const persona = quien(m[1]), de = cuenta(persona);
        deja(persona, { estado: 'en la cola' });
        return noCoteja(persona) || (de.estado !== 'declinada' && 'esa alta no estaba declinada');
      }

      // Los roles. La Dirección da cualquiera; el Anfitrión, el de Gestor, y lo
      // quita; y un Técnico de visita nombra otro Anfitrión, no a otro Técnico. Al
      // Anfitrión se le releva, y en el acta siguiente se nombra a otra persona.
      if ((m = deQuien(ACTA_DEL_RELEVO))) {
        const era = ahora.anfitrion, nombra = siguiente?.actor === a.actor ? ACTA_DEL_ROL.exec(siguiente.accion) : null;
        const laMisma = nombra?.[2] === IDENTIDAD_OLVIDADA ? String(citan(siguiente)) === String(m.persona) : nombra?.[2] === m.persona;
        deja(m.persona, { rol: 'Participante' });
        ahora.anfitrion = null;
        return (!direccion && !deVisita && 'la firma solo la Dirección, o un Técnico de visita') || (m.persona !== era && 'esa persona no era el Anfitrión')
          || ((nombra?.[1] !== 'Anfitrión' || laMisma) && 'en el acta siguiente ha de nombrar Anfitrión a otra persona');
      }
      if ((m = ACTA_DEL_ROL.exec(a.accion))) {
        const [, nuevo, nombre] = m, persona = quien(nombre), de = cuenta(persona), habia = ahora.anfitrion, daYQuita = ['Participante', 'Gestor'];
        deja(persona, { rol: nuevo });
        if (nuevo === 'Anfitrión') ahora.anfitrion = persona;
        return (![...DE_LA_CASA, 'Técnico'].includes(nuevo) && 'ese rol no lo da nadie')
          || (persona === firma && 'nadie se da un rol a sí mismo')
          || (!de && 'esa cuenta no existía')
          || (!direccion && !(gobierna && daYQuita.includes(nuevo) && daYQuita.includes(de.rol)) && !(deVisita && nuevo === 'Anfitrión' && de.rol !== 'Técnico')
            && 'no le correspondía dar ese rol')
          || (de.rol === nuevo && 'esa persona ya tenía ese rol')
          || ((de.rol === 'Anfitrión' || (nuevo === 'Anfitrión' && habia !== null)) && 'al Anfitrión se le releva antes, con su acta')
          || (nuevo === 'Gestor' && !cotejada(de) && 'su cuenta no estaba cotejada')
          || ((nuevo === 'Anfitrión' || nuevo === 'Técnico') && de.estado !== 'activada' && 'su cuenta no estaba activada');
      }

      // La casa y sus comicios, que gobierna el Anfitrión. Cada cambio de nombre
      // parte del que había, y el nuevo es lo que sigue a `» como «` hasta la
      // comilla final.
      for (const [arranque, que] of [[ACTA_DEL_NOMBRE_DE_LA_CASA, 'casa'], [ACTA_DEL_NOMBRE, 'comicio']]) {
        if (!a.accion.startsWith(arranque) || !a.accion.endsWith('»') || !a.accion.includes(COMO)) continue;
        m = ahora[que] === null ? null : new RegExp(`^${arranque}${comoEnElRegistro(ahora[que])}${COMO}`).exec(a.accion);
        if (m) [ahora[que], ahora[`${que}En`]] = [a.accion.slice(m[0].length, -1), a.ordinal];
        else ahora.roto ||= a.ordinal;
        return NO_GOBIERNA || (!m && `${que === 'casa' ? 'la casa' : 'el comicio'} no se llamaba así`);
      }
      if (ACTA_DE_LA_CONVOCATORIA.test(a.accion)) {
        // De otro comicio, este registro no dice el calendario, ni cuándo admite
        // altas.
        ahora.altas = null;
        return NO_GOBIERNA;
      }
      if (a.accion.startsWith(ACTA_DEL_AMBITO_AL_NACER)) {
        [ahora.ambito, ahora.ambitoEn] = [a.accion.slice(ACTA_DEL_AMBITO_AL_NACER.length), a.ordinal];
        return ((ahora.nacio || !juntas(a, previa) || !ACTA_DE_LA_CONVOCATORIA.test(previa.accion)) && 'el ámbito con que nace un comicio va con su convocatoria') || malAmbito(ahora.ambito);
      }
      // El ámbito que se declara después va tras el nombre que el comicio tenía
      // entonces: un vínculo también puede llevar `»: `. Si no lo nombra así, tras
      // las últimas comillas que lo cierran.
      if (a.accion.startsWith(ACTA_DEL_AMBITO)) {
        const loNombra = new RegExp(`^${ACTA_DEL_AMBITO}${comoEnElRegistro(ahora.comicio ?? '')}»: `).exec(a.accion);
        m = loNombra ?? /^.*»: /.exec(a.accion);
        if (m) [ahora.ambito, ahora.ambitoEn] = [a.accion.slice(m[0].length), a.ordinal];
        return NO_GOBIERNA || (!loNombra && 'el comicio no se llamaba así') || malAmbito(ahora.ambito);
      }
      // El comicio nace con su calendario, antes de que empiece: convocado, con su
      // nombre y su ámbito en las dos actas de antes, o con la casa, como «Primer
      // comicio». El acta siguiente compromete su semilla. Mientras la casa no
      // convoque otro, solo admite altas en el Registro de este.
      if (ACTA_DEL_CALENDARIO.test(a.accion)) {
        if (ahora.nacio) return 'el comicio ya tenía su calendario';
        const { fronteras, descuadre, duda } = semanasDelCalendario(a.accion);
        ahora.nacio = a.ordinal;
        m = juntas(a, previa) && juntas(a, laDeAntes) && previa.accion.startsWith(ACTA_DEL_AMBITO_AL_NACER) ? ACTA_DE_LA_CONVOCATORIA.exec(laDeAntes.accion) : null;
        if (m) [ahora.comicio, ahora.comicioEn] = [m[1], laDeAntes.ordinal];
        else if (a.ordinal === 4 && alFundar && ahora.casa !== null) {
          ahora.comicio = NOMBRE_DEL_PRIMER_COMICIO;
          if (!descuadre && !duda) ahora.altas = fronteras.slice(0, 2);
        }
        return (!alFundar && NO_GOBIERNA) || (!duda && fronteras[0] <= a.instante && 'el comicio ya había empezado')
          || (!ACTA_DE_LA_SEMILLA.test(siguiente?.accion) && 'en el acta siguiente el servicio ha de comprometer la semilla');
      }
      if (ACTA_DE_LA_SEMILLA.test(a.accion)) return (a.actor !== FIRMA_DEL_SERVICIO || ahora.nacio !== a.ordinal - 1) && 'la firma el servicio, tras el calendario del comicio';
      // La configuración con que nace el comicio va con su calendario, tras el
      // acta de la semilla, y de ella parte cada cambio.
      if (a.accion.startsWith(ACTA_DE_LA_CONFIGURACION_AL_NACER)) {
        if (juntas(a, laDeAntes) && ahora.nacio === laDeAntes.ordinal) fija(cifrasAlNacer(a.accion) ?? {});
        return !alFundar && NO_GOBIERNA;
      }
      if ((m = cambiosDeLaConfiguracion(a.accion))) {
        fija(Object.fromEntries(Object.entries(m.cambios).map(([clave, [, queda]]) => [clave, queda])));
        return NO_GOBIERNA || SIN_NACER;
      }
      if (ACTA_DEL_ENUNCIADO.test(a.accion)) return NO_GOBIERNA || SIN_NACER;
      if (a.accion === ACTA_DE_LA_CLAVE) return NO_GOBIERNA;

      // Y las del servicio: el marco y la visita de un Técnico, que nombra la
      // casa.
      if (a.accion.startsWith(`${ACTA_DEL_MARCO}: `)) return (!direccion && 'la firma solo la Dirección') || SIN_NACER;
      if (a.accion.startsWith(ACTA_DE_LA_VISITA)) {
        const abierta = ahora.visita !== null, laNombra = new RegExp(`^${ACTA_DE_LA_VISITA}${comoEnElRegistro(ahora.casa ?? '')}»: `).test(a.accion);
        ahora.visita = firma;
        return (!tecnico && 'la firma solo un Técnico') || (abierta && 'otra visita seguía abierta') || (!laNombra && 'la casa no se llamaba así');
      }
      if (a.accion === ACTA_DEL_FIN_DE_LA_VISITA) {
        const abierta = ahora.visita;
        ahora.visita = null;
        return abierta !== firma && 'quien la firma no estaba de visita';
      }
      return NO_LA_ESCRIBE;
    };
    // El acta que citan varios olvidos no dice de cuál es cada nombre tachado:
    // se lee con cada reparto, y vale el que la deja firmarse. Si valen varios,
    // y no dejan igual las cuentas, no se sabe quién es cada cual, y de esas
    // personas ya solo se delata el acta que la aplicación no escribe.
    const citas = citan(a), previas = cuentas, repartos = citas.length < 2 ? [citas] : citas.flatMap((x) => citas.flatMap((y) => (x === y ? [] : [[x, y]])));
    const lecturas = repartos.map((reparto) => {
      [ahora, tachados, seSabe] = [{ ...tras[a.ordinal - 1] }, [...reparto], true];
      if (repartos.length > 1) cuentas = new Map(previas);
      const porque = leer();
      return { ahora, cuentas, porque: seSabe || porque === NO_LA_ESCRIBE ? porque : null, queda: repartos.length > 1 && JSON.stringify([ahora, citas.map((o) => cuenta(o))]) };
    });
    const valen = lecturas.filter((l) => !l.porque), lectura = valen[0] ?? lecturas[0];
    cuentas = lectura.cuentas;
    tras.push(lectura.ahora);
    const nuevas = new Set(valen.map((l) => l.queda)).size > 1 ? citas.filter((o) => !cuenta(o)?.dudosa) : [];
    if (nuevas.length) sinDecidir.push(a.ordinal);
    for (const persona of nuevas) deja(persona, { dudosa: true });
    // Y quien la firma y lo que dice, con la forma con que la aplicación guarda
    // sus textos: un nombre con algo que no se ve se leería como otro.
    const porque = fueraDeForma(a.actor) ?? fueraDeForma(a.accion) ?? lectura.porque;
    if (porque) imposible ??= { acta: a, porque };
  }
  return { actas, olvidos, cuentas, cuenta, tras, imposible, sinDecidir };
}

// Cada par de nombres que tuvieron el comicio y su casa desde que nació, según
// su registro: el del nacimiento, con su calendario, y el que deja cada cambio
// de nombre después, acta a acta (dos de un mismo segundo dejan cada una el
// suyo), con el acta del siguiente (`hasta`; null, el de hoy). Si el registro
// no dice cómo nació, o un cambio no parte del nombre que había, ninguno.
function nombresQueTuvo({ tras }) {
  const { casa, comicio, roto, nacio } = tras.at(-1);
  if (casa === null || comicio === null || roto) return [];
  const pares = tras.flatMap((t, n) => (n >= nacio && [nacio, t.casaEn, t.comicioEn].includes(n) ? [{ casa: t.casa, comicio: t.comicio, desde: n }] : []));
  return pares.map((p, k) => ({ ...p, hasta: pares[k + 1]?.desde ?? null }));
}

// Los comprobantes que alguien se llevó de su dispositivo, con la forma que
// fija la guía de auditoría (`auditoria.md`, «Tus comprobantes»): su acuse,
// sus justificantes, su testigo, la hoja de lo que firmó y el testigo del
// registro, cada uno o null, con el comicio, la casa y su nombre. Los que no la
// tienen, o no son de estos documentos (su comicio y su casa los dicen la
// primera línea del libro y el registro), no se comprueban: se dice, y la orden
// sale con 2. Una hoja que no sale de su sal, su nombre y su texto no acredita
// nada.
function leerComprobantes(rutas, libro, registro) {
  const leidos = [], avisos = [], nombres = nombresQueTuvo(registro);
  const objeto = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);
  const ordinal = (x) => Number.isSafeInteger(x) && x >= 1, cuenta = (x) => Number.isSafeInteger(x) && x >= 0;
  const accion = (x) => typeof x === 'string' && (EMPAREJAMIENTO.test(x) || VOTO.test(x));
  const FORMA = {
    acuse: (a) => ordinal(a.fila) && esHuella(a.eslabon),
    justificantes: (j) => cuenta(j.previas) && Array.isArray(j.filas) && j.filas.length > 0
      && j.filas.every((f) => objeto(f) && ordinal(f.fila) && accion(f.accion) && esHuella(f.eslabon)) && new Set(j.filas.map((f) => f.fila)).size === j.filas.length,
    testigo: (t) => cuenta(t.filas) && (t.filas === 0 ? t.eslabon === '' : esHuella(t.eslabon)),
    hoja: (h, persona) => esHuella(h.hoja) && esSal(h.sal) && typeof h.texto === 'string' && h.texto !== '' && hojaDe(h.sal, persona, h.texto) === h.hoja,
    registro: (r) => ordinal(r.actas) && esHuella(r.eslabon)
  };
  for (const ruta of rutas) {
    let c;
    try { c = JSON.parse(readFileSync(ruta, 'utf8')); } catch (e) {
      avisos.push(e instanceof SyntaxError ? `no se pueden leer como JSON los comprobantes «${ruta}»` : `no se puede leer «${ruta}»`);
      continue;
    }
    const bien = objeto(c) && c.documento === 'comprobantes' && c.version === 1 && ['comicio', 'casa', 'persona'].every((k) => typeof c[k] === 'string')
      && Object.keys(FORMA).every((k) => c[k] === null || (objeto(c[k]) && FORMA[k](c[k], c.persona)));
    if (!bien) { avisos.push(`«${ruta}» no son unos comprobantes de la versión 1, enteros: no se comprueban`); continue; }
    if (!libro && !nombres.length) {
      avisos.push(`sin el libro ni un registro que lo diga, no se sabe si los comprobantes «${ruta}» son de este comicio: no se comprueban`);
      continue;
    }
    // De este comicio, si los nombra como el libro, o como los llamó el
    // registro: se descargaron antes de que cambiara un nombre o de que un
    // olvido tachara otro en él, o aún no hay libro.
    const comoElLibro = libro?.cabecera[0] === `comparaciones · ${c.comicio} · ${c.casa}`;
    const losLlamo = (igual) => nombres.find((n) => igual(c.comicio, n.comicio) && igual(c.casa, n.casa)), suyos = losLlamo(mismoNombre);
    const antes = suyos ?? losLlamo((suyo, n) => mismoNombre(suyo, n) || tachadoDe(suyo, n));
    if (comoElLibro || antes) leidos.push({ ...c, ruta, fichero: basename(ruta), antes: comoElLibro ? null : { ...antes, tachado: !suyos } });
    else {
      avisos.push(`los comprobantes «${ruta}» son de «${c.comicio}», de «${c.casa}», y ${enumeracion([libro && `el libro dice «${libro.cabecera[0] ?? ''}»`,
        registro.actas.length && 'el registro nunca los llamó así'].filter(Boolean))}: no se comprueban`);
    }
  }
  return { comprobantes: leidos, avisos };
}

// Si un texto publicado es el firmado con al menos un trozo cambiado por la
// identidad olvidada, y nada más: lo que deja un olvido en el texto de otra
// persona. Un trozo cambiado era un nombre, que no es vacío. Cada trozo que
// queda se busca lo antes posible y sin volver atrás: con una expresión
// regular, unos pocos nombres tachados darían demasiados repartos que probar.
function tachadoDe(firmado, publicado) {
  const [primero, ...trozos] = publicado.split(IDENTIDAD_OLVIDADA), ultimo = trozos.pop();
  if (ultimo === undefined || !firmado.startsWith(primero)) return false;
  let desde = primero.length;
  for (const trozo of trozos) {
    const donde = firmado.indexOf(trozo, desde + 1);
    if (donde < 0) return false;
    desde = donde + trozo.length;
  }
  return firmado.length - ultimo.length > desde && firmado.endsWith(ultimo);
}

// El ámbito, como lo escribe su acta: «Toda la organización» o los vínculos
// separados por comas, y quizá quién entra o sale por excepción, tras sus
// marcas. Ningún vínculo se llama así ni lleva una marca o la coma con su
// espacio (README, «Formato de los documentos»), pero sí una coma suelta o un
// punto entre espacios.
function leerAmbito(ambito) {
  const [, base, dentro, fuera] = new RegExp(`^(.*?)(?:${EXCEPCION_DENTRO}(.*?))?(?:${EXCEPCION_FUERA}(.*))?$`, 's').exec(ambito);
  const lista = (texto) => (texto === undefined ? [] : texto.split(', '));
  return { toda: base === TODA_LA_ORGANIZACION, vinculos: lista(base), dentro: lista(dentro), fuera: lista(fuera) };
}
// Lo que la aplicación no admite, para que esa acta se lea sin dudas: un
// vínculo que se leería como un ámbito, o un ámbito que repite algo o nombra a
// quien ya está dentro. Lo que tachan varios olvidos sí puede repetirse.
const sinTildes = (texto) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const separaUnAmbito = (texto) => [', ', EXCEPCION_DENTRO.trim(), EXCEPCION_FUERA.trim()].some((x) => sinTildes(texto).includes(sinTildes(x)));
const malVinculo = (vinculo) => (separaUnAmbito(vinculo) || sinTildes(vinculo) === sinTildes(TODA_LA_ORGANIZACION)) && 'ese vínculo se leería como un ámbito';
function malAmbito(ambito) {
  const { toda, vinculos, dentro, fuera } = leerAmbito(ambito), repite = (lista) => lista.some((x, i) => !x.includes(IDENTIDAD_OLVIDADA) && lista.indexOf(x) < i);
  return (repite(vinculos) || repite([...dentro, ...fuera]) || (toda && dentro.length > 0)) && 'ese ámbito repite algo, o nombra a quien ya está dentro';
}

// ---------------------------------------------------------------------------
// Las comprobaciones. Cada regla vuelve con lo primero que la rompe, dicho donde
// se mira, o, si nada, con lo que se vio.

const cumple = (detalle) => ({ estado: 'cumple', detalle });
const falla = (detalle) => ({ estado: 'falla', detalle });
const avisa = (detalle) => ({ estado: 'aviso', detalle });
const sinComprobar = (detalle) => ({ estado: 'sin comprobar', detalle });

// La primera fila que no lleva el número de su sitio, o null. Lo dice el propio
// documento, y por eso falla aunque falten los demás.
const malNumerada = (filas, que) => {
  const k = filas.findIndex((f, i) => f[0] !== String(i + 1));
  return k < 0 ? null : falla(`la fila ${k + 1} no lleva ${que}, sino «${recorte(filas[k][0])}»`);
};
// Las sales que se repiten en un documento, dichas por su ID, o null: cada una
// son 128 bits al azar.
const salRepetida = (saladas) => {
  const vistas = new Set(), repetidas = saladas.filter((x) => vistas.has(x.sal) || !vistas.add(x.sal)).map((x) => x.id);
  return repetidas.length ? `${veces(repetidas.length, 'sal se repite', 'sales se repiten')}: ${primeros(repetidas)} (cada una sale al azar, de 128 bits)` : null;
};
// Lo que cambió tras el cierre, dicho en el informe: las filas que se anularon,
// si un olvido tachó un nombre, y el de la casa y el del comicio, de cuál a
// cuál. Sin nada, vacío.
const describir = ({ anuladas, tachado, casa, comicio }) => [anuladas && veces(anuladas, 'fila anulada', 'filas anuladas'),
  tachado && 'un nombre tachado en el de la casa o en el del comicio', casa && `el nombre de la casa, de «${casa[0]}» a «${casa[1]}»`,
  comicio && `el nombre del comicio, de «${comicio[0]}» a «${comicio[1]}»`].filter(Boolean).join(', ');
// Cuántas actas llevaba el registro cuando daba una huella, o 0. Crece acta a
// acta: el de un día son los primeros renglones del de hoy.
function actasConLaHuella(registro, huella) {
  const suma = createHash('sha256');
  return Math.max(0, (registro?.texto ?? '').split('\n').findIndex((renglon, k) => suma.update(`${k ? '\n' : ''}${renglon}`, 'utf8').copy().digest('hex') === huella));
}
// La huella que cita la cabecera del libro, dicha en el informe.
const queCita = (huella) => (huella ? `el libro cita ${huella}` : 'el libro no cita ninguna');

function verificar(documentos, { actas, olvidos, cuentas, cuenta, tras, imposible, sinDecidir }, huellasAnotadas, comprobantes, testigos) {
  const informe = [];
  const { libro, lista, censo, registro, referentes, congelada } = documentos;
  // Los que faltan de los que pide una comprobación, por su nombre.
  const loQueFalta = (...tipos) => {
    const faltan = tipos.filter((t) => !documentos[t]).map((t) => NOMBRES[t]);
    return `${faltan.length === 1 ? 'falta' : 'faltan'} ${enumeracion(faltan)}`;
  };
  // Las reglas de un grupo del informe.
  const grupo = (nombre) => (regla, mira) => informe.push({ grupo: nombre, regla, ...mira() });

  // — Los documentos y sus huellas.
  for (const d of Object.values(documentos)) {
    grupo('Documentos')(`${NOMBRES[d.tipo]}, en su formato`, () => (d.problemas.length ? falla(`«${d.fichero}»: ${d.problemas.join('; ')}`)
      : cumple(`«${d.fichero}»: SHA-256 ${d.huella}`)));
  }

  // — El registro administrativo.
  const delRegistro = grupo('Registro administrativo');
  // El calendario del comicio, de su única acta.
  const actasDelCalendario = actas.filter((a) => ACTA_DEL_CALENDARIO.test(a.accion));
  const semanas = actasDelCalendario.length === 1 ? semanasDelCalendario(actasDelCalendario[0].accion) : null;
  const cuadraElCalendario = !!semanas && !semanas.descuadre && !semanas.duda;
  // La hoja de cada acta: 'sale' de su sal y su fila; 'tachada', si un olvido
  // la cambió (guarda la de antes, lleva la identidad olvidada, y la que da es
  // la huella que le pone el último olvido que la cita), o 'rota'.
  const tachada = (a) => a.actor === IDENTIDAD_OLVIDADA || a.accion.includes(IDENTIDAD_OLVIDADA);
  const hojas = actas.map((a) => {
    const cita = olvidos.filter((o) => o.ordinal > a.ordinal && o.actas.has(String(a.ordinal))).at(-1);
    return a.da === a.hoja ? 'sale' : esHuella(a.hoja) && cita?.actas.get(String(a.ordinal)) === a.da && tachada(a) ? 'tachada' : 'rota';
  });
  if (registro) {
    // Cada acta con su ordinal, una fecha y una hora que existen y nunca antes
    // que la anterior: el registro se lee por su ordinal, y no retrocede. Y su
    // sal, 32 cifras hexadecimales que no se repiten.
    delRegistro('Cada acta, en su orden y con su sal', () => {
      const fueraDeSitio = actas.find((a) => a.id !== String(a.ordinal));
      if (fueraDeSitio) return falla(`el acta ${fueraDeSitio.ordinal} no lleva su ordinal en «ID», sino «${fueraDeSitio.id}»`);
      const sinHora = actas.find((a) => Number.isNaN(a.instante));
      if (sinHora) return falla(`el acta ${sinHora.ordinal} no lleva una fecha y una hora que existan: «${sinHora.fecha} ${sinHora.hora}»`);
      const atras = actas.find((a, i) => i > 0 && a.instante < actas[i - 1].instante);
      if (atras) return falla(`el acta ${atras.ordinal} lleva una hora anterior a la de la ${atras.ordinal - 1}: el registro no retrocede`);
      const malSalada = actas.find((a) => !esSal(a.sal));
      if (malSalada) return falla(`la sal del acta ${malSalada.ordinal} no son 32 cifras hexadecimales en minúscula`);
      if (salRepetida(actas)) return falla(salRepetida(actas));
      return cumple(`${veces(actas.length, 'acta', 'actas')}, del 1 al ${actas.length}, sin retroceder en el tiempo y cada sal distinta`);
    });
    // El acta que cambió un olvido ya no da su hoja, pero sí la huella que le
    // puso él: quien la cambiara después no la daría.
    delRegistro('Ninguna acta cambió', () => {
      const rotas = actas.filter((_, i) => hojas[i] === 'rota').map((a) => a.ordinal), tachadas = hojas.filter((h) => h === 'tachada').length;
      if (rotas.length) {
        return falla(`${veces(rotas.length, 'acta no da su hoja', 'actas no dan su hoja')}: ${primeros(rotas)}`
          + (olvidos.length ? ' (la que cambió un olvido ha de dar la huella que le pone el último que la cita)' : ''));
      }
      return cumple(veces(actas.length, 'acta', 'actas') + (tachadas ? `, ${conMillares(tachadas)} que cambió un olvido, cada una con la huella que le pone su acta` : ''));
    });
    delRegistro('Cadena sin romper', () => {
      const rotos = actas.filter((a, i) => sha256(`${actas[i - 1]?.eslabon ?? ''}:${a.hoja}`) !== a.eslabon);
      if (rotos.length) return falla(`${veces(rotos.length, 'eslabón roto', 'eslabones rotos')}, el primero en el acta ${rotos[0].ordinal}`);
      return cumple(actas.length ? `el último eslabón es ${actas.at(-1).eslabon}` : 'sin actas');
    });
    // El calendario, que fija una sola acta: cuatro semanas desde su inicio, a las
    // 12:00 de su zona, y el cierre escrito también en UTC.
    delRegistro('El calendario, de cuatro semanas', () => {
      if (!actasDelCalendario.length) return falla('ninguna acta lo fija');
      if (!semanas) return falla(`lo fijan ${actasDelCalendario.length} actas (${primeros(actasDelCalendario.map((a) => a.ordinal))}), y un comicio nace una vez`);
      const { ordinal } = actasDelCalendario[0], { inicio, huso, cierre, cierraEnUTC, descuadre, duda } = semanas;
      if (descuadre) return falla(`el acta ${ordinal} no cuadra: ${descuadre}`);
      if (duda) return avisa(`el acta ${ordinal} ${duda}`);
      return cumple(`el acta ${ordinal}: del ${inicio} al ${cierre}, a las 12:00 (${huso}); la votación cierra el ${enUTC(cierraEnUTC)}`);
    });
    // La configuración con que nace el comicio: la declara una sola acta,
    // firmada con la del calendario y tras la de la semilla, que va entre las
    // dos. Sin ella, nada diría las cifras que rigen mientras nadie las cambia,
    // y Referentes publicaría el umbral que quisiera.
    delRegistro('La configuración, declarada al nacer', () => {
      const declaradas = actas.filter((a) => a.accion.startsWith(ACTA_DE_LA_CONFIGURACION_AL_NACER)), [acta] = declaradas;
      if (!acta) return falla('ninguna acta declara la configuración con que nace el comicio');
      if (declaradas.length > 1) return falla(`la declaran ${declaradas.length} actas (${primeros(declaradas.map((a) => a.ordinal))}), y un comicio nace una vez`);
      if (!cifrasAlNacer(acta.accion)) return falla(`el acta ${acta.ordinal} no la escribe como la aplicación: «${recorte(acta.accion)}»`);
      if (tras[acta.ordinal].cifras.ratio?.acta !== acta.ordinal) return falla(`el acta ${acta.ordinal} no la declara al nacer el comicio: `
        + 'firmada con la de su calendario, tras la de su semilla');
      return cumple(`el acta ${acta.ordinal}, firmada con la del calendario: ${acta.accion.slice(ACTA_DE_LA_CONFIGURACION_AL_NACER.length + 2)}`);
    });
    // Cada cambio de la configuración, como lo escribe la aplicación, desde la
    // cifra que tenía cada casilla y a su tiempo: lo que ya está comprometido no
    // se cambia. El máximo de caracteres, desde que se abre la sala de
    // publicación, en la que se firma cada contribución (la tercera semana del
    // calendario); la ratio y el umbral, desde que se abre la Votación (la
    // cuarta), que los fija.
    delRegistro('Cada cambio de la configuración, a su tiempo', () => {
      const suyas = actas.flatMap((acta) => (cambiosDeLaConfiguracion(acta.accion) ? [{ acta, ...cambiosDeLaConfiguracion(acta.accion) }] : []));
      const malEscrita = suyas.find((c) => c.mal);
      if (malEscrita) return falla(`el acta ${malEscrita.acta.ordinal} ${malEscrita.mal}`);
      const cambios = suyas.flatMap(({ acta, cambios }) => Object.entries(cambios)
        .map(([clave, [de, a]]) => ({ acta, clave, de, a, antes: tras[acta.ordinal - 1].cifras[clave] })));
      const suelto = cambios.find((c) => c.antes && c.antes.valor !== c.de);
      if (suelto) {
        const { nombre, lo } = CASILLAS[suelto.clave];
        return falla(`el acta ${suelto.acta.ordinal} cambia ${nombre} de ${suelto.de}, y el acta ${suelto.antes.acta} ${lo} dejó en ${suelto.antes.valor}`);
      }
      if (!suyas.length) return cumple('ninguna acta cambia la configuración del comicio: rige la que declaró al nacer');
      // Lo que cambia cada acta, con la cifra en que deja cada casilla, y el
      // plazo de cada casilla que cambia alguna: el informe dice qué cambió, y
      // no da por cambiada una cifra que ninguna toca.
      const dichos = `${veces(suyas.length, 'acta la cambia', 'actas la cambian')}: ` + suyas.map(({ acta }) => `el acta ${acta.ordinal}, `
        + enumeracion(cambios.filter((c) => c.acta === acta).map(({ clave, a }) => `${CASILLAS[clave].nombre} ${CASILLAS[clave].hasta(a)}`))).join('; ');
      if (!cuadraElCalendario) return sinComprobar(`${dichos}. Cada cifra, desde la que tenía; sin las fechas del calendario, no se ve si a su tiempo`);
      const [, , abreLaFirma, abreLaVotacion] = semanas.fronteras, plazoDe = (clave) => (clave === 'maximo' ? abreLaFirma : abreLaVotacion);
      const tarde = cambios.find((c) => !(c.acta.instante < plazoDe(c.clave)));
      if (tarde) {
        return falla(`el acta ${tarde.acta.ordinal} cambia ${CASILLAS[tarde.clave].nombre} el ${tarde.acta.fecha} a las ${tarde.acta.hora} UTC, `
          + `con ${tarde.clave === 'maximo' ? 'la sala de publicación abierta' : 'la Votación abierta'} desde el ${enUTC(plazoDe(tarde.clave))}`);
      }
      const cambia = (clave) => cambios.some((c) => c.clave === clave), deLaVotacion = ['ratio', 'umbral'].filter(cambia).map((clave) => CASILLAS[clave].corto);
      const plazos = [cambia('maximo') && `el máximo de caracteres, antes de abrirse la sala de publicación (${enUTC(abreLaFirma)})`,
        deLaVotacion.length && `${deLaVotacion.join(' y ')}, antes de abrirse la Votación (${enUTC(abreLaVotacion)})`].filter(Boolean).join(', y ');
      return cumple(`${dichos}. Cada cifra, desde la que tenía y a su tiempo: ${plazos}`);
    });
    // El ámbito y el enunciado, antes de abrirse la sala de publicación: desde
    // entonces, el censo va camino de sellarse y ya se responde al enunciado.
    delRegistro('El ámbito y el enunciado, a su tiempo', () => {
      const suyas = actas.filter((a) => a.accion.startsWith(ACTA_DEL_AMBITO) || ACTA_DEL_ENUNCIADO.test(a.accion));
      const cambia = (a) => `el acta ${a.ordinal} cambia ${a.accion.startsWith(ACTA_DEL_AMBITO) ? 'el ámbito' : 'el enunciado'}`, dichas = enumeracion(suyas.map(cambia));
      if (!suyas.length) return cumple('ninguna acta los cambia: rige el ámbito con que nació el comicio, sin enunciado');
      if (!cuadraElCalendario) return sinComprobar(`${dichas}; sin las fechas del calendario, no se ve si a su tiempo`);
      const abreLaFirma = semanas.fronteras[2], tarde = suyas.find((a) => !(a.instante < abreLaFirma));
      if (tarde) return falla(`${cambia(tarde)} el ${tarde.fecha} a las ${tarde.hora} UTC, con la sala de publicación abierta desde el ${enUTC(abreLaFirma)}`);
      return cumple(`${dichas}, antes de abrirse la sala de publicación (${enUTC(abreLaFirma)})`);
    });
    // Cada olvido, como lo escribe la aplicación: lo firma la identidad
    // olvidada, con el número del censo de quien se fue, si lo tenía, que no
    // repite ningún otro, y la última fila del libro. Y dice lo que cambió:
    //   - las actas, de menor a mayor, sin repetir y anteriores a él: ninguna
    //     da ya su hoja ni es la de otro olvido, y cada una lleva la identidad
    //     olvidada al menos tantas veces como olvidos la citan;
    //   - después, las contribuciones, de menor a mayor y sin repetir.
    // La identidad olvidada no firma ningún otro acto: si firma un acta que no
    // es de un olvido, la cambió uno, que la cita.
    delRegistro('Cada olvido, con las actas que cambió', () => {
      const ajeno = actas.find((a) => a.accion.startsWith('Ejerce el derecho al olvido') && !olvidos.some((o) => o.ordinal === a.ordinal));
      if (ajeno) {
        return falla(ajeno.actor !== IDENTIDAD_OLVIDADA ? `el acta ${ajeno.ordinal} ejerce un olvido y la firma «${recorte(ajeno.actor)}», y no la identidad olvidada`
          : `el acta ${ajeno.ordinal} no escribe su olvido como la aplicación: «${recorte(ajeno.accion)}»`);
      }
      const enOrden = (cosas, hasta = Infinity) => cosas.every((c, k) => entero(c.n) >= 1 && entero(c.n) < hasta && (!k || entero(c.n) > entero(cosas[k - 1].n)));
      const malPuesto = olvidos.find((o) => (o.numero && !(entero(o.numero) >= 1)) || (o.fila && !(entero(o.fila) >= 0)));
      if (malPuesto) return falla(`el olvido del acta ${malPuesto.ordinal} no escribe como la aplicación su número del censo o su fila: sin ceros delante`);
      const repetido = olvidos.find((o, k) => o.numero && olvidos.slice(0, k).some((x) => x.numero === o.numero));
      if (repetido) return falla(`el olvido del acta ${repetido.ordinal} dice el número ${repetido.numero} del censo, que ya dijo otro: cada persona se va una vez`);
      const desordenado = olvidos.find((o) => {
        const deActas = o.cosas.filter((c) => c.acta);
        return o.cosas.slice(0, deActas.length).some((c) => !c.acta) || !enOrden(deActas, o.ordinal) || !enOrden(o.cosas.filter((c) => !c.acta));
      });
      if (desordenado) {
        return falla(`el olvido del acta ${desordenado.ordinal} no escribe lo que cambió como la aplicación: `
          + 'cada número, sin ceros delante; las actas, anteriores a él, y después las contribuciones, cada lista de menor a mayor y una vez');
      }
      const citadas = olvidos.flatMap((o) => [...o.actas.keys()].map((n) => ({ o, acta: actas[Number(n) - 1] })));
      const noCambio = ({ acta }) => (hojas[acta.ordinal - 1] === 'sale' ? 'sigue dando su hoja' : !tachada(acta) ? 'no lleva la identidad olvidada'
        : olvidos.some((o) => o.ordinal === acta.ordinal) ? 'es la de otro olvido, que ninguno cambia' : null);
      const intacta = citadas.find(noCambio);
      if (intacta) return falla(`el olvido del acta ${intacta.o.ordinal} dice que cambió el acta ${intacta.acta.ordinal}, y esa acta ${noCambio(intacta)}`);
      const marcas = (a) => `${a.actor}: ${a.accion}`.split(IDENTIDAD_OLVIDADA).length - 1, cuantosLaCitan = (a) => olvidos.filter((o) => o.actas.has(String(a.ordinal))).length;
      const deMas = actas.find((a) => cuantosLaCitan(a) > marcas(a));
      if (deMas) return falla(`el acta ${deMas.ordinal} la citan ${cuantosLaCitan(deMas)} olvidos, y ${marcas(deMas) === 1 ? 'solo lleva una identidad olvidada' : `lleva ${marcas(deMas)} identidades olvidadas`}`);
      const sinCita = actas.find((a) => a.actor === IDENTIDAD_OLVIDADA && !olvidos.some((o) => o.ordinal === a.ordinal || o.actas.has(String(a.ordinal))));
      if (sinCita) return falla(`el acta ${sinCita.ordinal} la firma la identidad olvidada, y ningún olvido la cita: lo que cambia un olvido lo cita su acta`);
      if (!olvidos.length) return cumple('ningún olvido');
      const cambiadas = new Set(citadas.map(({ acta }) => acta)).size;
      const [citan, van] = [olvidos.length === 1 ? 'cita' : 'citan', cambiadas === 1 ? 'cambiada va antes y lleva' : 'cambiadas van antes y llevan'];
      return cumple(`${veces(olvidos.length, 'olvido, firmado', 'olvidos, firmados')} por la identidad olvidada; ` + (!cambiadas ? `no ${citan} ningún acta cambiada`
        : `${cambiadas === 1 ? 'el acta' : `las ${veces(cambiadas, 'acta', 'actas')}`} que ${citan} como ${van} la identidad olvidada`));
    });
    // Cada acto de la casa, de quien podía firmarlo, con lo que decía el
    // registro de su cuenta y de la que nombra (`leerRegistro`).
    delRegistro('Cada acto de la casa, de quien podía firmarlo', () => {
      if (imposible) return falla(`el acta ${imposible.acta.ordinal} («${recorte(imposible.acta.accion)}»), de «${recorte(imposible.acta.actor)}», no pudo firmarse: ${imposible.porque}`);
      const visto = `${veces(actas.length, 'acta', 'actas')}, cada una de quien podía firmarla con lo que llevaba dicho el registro`;
      return !sinDecidir.length ? cumple(visto) : avisa(`${visto}; pero ${sinDecidir.length === 1 ? `el acta ${sinDecidir[0]} nombra` : `las actas ${primeros(sinDecidir)} nombran`} `
        + 'a varias personas que se fueron con un olvido, no se sabe quién es cada cual, y lo que hicieron después no se juzga');
    });
  }

  // — El libro: su cabecera. Cada línea, por la clave de su frase, y lo que dice
  // cada una (sus huecos; null, si no está).
  const cabecera = (libro?.cabecera ?? []).map((linea) => {
    const una = FRASES_DEL_LIBRO.find(({ lee }) => lee.test(linea));
    return { clave: una?.clave, dice: una?.lee.exec(linea).slice(1) };
  });
  const dice = (clave) => cabecera.find((l) => l.clave === clave)?.dice ?? null;
  const [semilla, huellaDeLaLista, huellaDelCenso] = ['semilla', 'lista', 'censo'].map((clave) => dice(clave)?.[0] ?? '');
  const techo = dice('techo'), votacion = dice('votacion'), bajas = cabecera.filter((l) => l.clave === 'baja').map((l) => l.dice);
  // Los dos hitos de la Votación, su apertura y su cierre: el instante, del
  // libro o, sin él, del calendario (si este Node no puede rehacerlo, una semana
  // antes del cierre que escribe el acta); el sello del registro que cita el
  // libro, y hasta qué acta llega: la última que cuenta el sello, si lleva su
  // eslabón, o la última fechada antes. Lo que guardó la aplicación al abrirse y
  // al concluir lo guardó con esas actas.
  const [abre, cierra] = votacion ? [instante(votacion[0], votacion[1]), instante(votacion[2], votacion[3])]
    : semanas && !semanas.descuadre ? [semanas.duda ? semanas.cierraEnUTC - 7 * 86_400_000 : semanas.fronteras[3], semanas.cierraEnUTC] : [NaN, NaN];
  const sellos = Object.fromEntries(['apertura', 'cierre'].map((clave) => [clave, dice(clave) && { actas: cifra(dice(clave)[0]), eslabon: dice(clave)[1] ?? '' }]));
  const pasaPor = (sello) => !!sello && sello.actas >= 1 && actas[sello.actas - 1]?.eslabon === sello.eslabon;
  const hastaElInstante = (t) => [...actas, { instante: Infinity }].findIndex((a) => !(a.instante < t));
  const hastaElSello = (sello, t) => (pasaPor(sello) ? sello.actas : hastaElInstante(t));
  const hasta = { apertura: hastaElSello(sellos.apertura, abre), cierre: hastaElSello(sellos.cierre, cierra) };
  // Una cifra fijada al abrirse la Votación, la ratio o el umbral, es la de la
  // configuración con las actas de entonces.
  const conLaConfiguracion = (clave, dicha, quien) => {
    const fijada = tras[hasta.apertura].cifras[clave], { nombre, lo } = CASILLAS[clave];
    if (!fijada) return sinComprobar(`${dicha}: el registro no dice ${nombre} con que nace el comicio, y ninguna acta ${lo} cambia antes de abrirse la Votación`);
    const cuando = fijada.acta === tras.at(-1).nacio + 2 ? `el acta ${fijada.acta} ${lo} declara en ${fijada.valor} al nacer el comicio, `
      + `y ninguna ${lo} cambia antes de abrirse la Votación`
      : `el acta ${fijada.acta}, de las ${conMillares(hasta.apertura)} que llevaba el registro al abrirse la Votación, ${lo} dejó en ${fijada.valor}`;
    if (fijada.valor !== dicha) return falla(`${quien} dice ${dicha}, y ${cuando}`);
    // La que cambió un olvido conserva su hoja, y con ella su eslabón: que
    // antes dijera otra cifra no lo notan ni la cadena, ni los sellos ni los
    // testigos.
    return hojas[fijada.acta - 1] !== 'tachada' ? cumple(`${dicha}: ${cuando}`)
      : avisa(`${dicha}: ${cuando}; pero un olvido cambió esa acta, y si solo tachó un nombre lo sabe quien guardó el registro de antes`);
  };
  const delLibro = grupo('Libro de Comparaciones');
  if (libro) {
    // Cada frase, una vez, en el orden en que la escribe la aplicación, y
    // ninguna que no escriba: la que se colara entre las suyas se leería
    // como si fuera de ella.
    delLibro('La cabecera trae todas sus frases, en orden y sin añadidos', () => {
      const claves = cabecera.map((l) => l.clave), ajena = claves.indexOf(undefined);
      const dicen = (cuales) => cuales.map((clave) => FRASES_DEL_LIBRO.find((f) => f.clave === clave).que).join(', ');
      if (ajena >= 0) return falla(`la línea ${ajena + 1} no es ninguna de las frases que escribe la aplicación: «${recorte(libro.cabecera[ajena])}»`);
      const repetida = claves.find((clave, i) => clave !== 'baja' && claves.indexOf(clave) !== i), faltan = VAN_SIEMPRE.split(' ').filter((clave) => !claves.includes(clave));
      if (repetida) return falla(`dice dos veces ${dicen([repetida])}`);
      if (faltan.length) return falla(`no dice ${dicen(faltan)}`);
      if (!ORDEN_DEL_LIBRO.test(claves.join(' '))) return falla('sus frases no van en el orden en que las escribe la aplicación');
      return cumple(`${veces(claves.length, 'frase', 'frases')}, cada una en su sitio: ${libro.cabecera[0]}`);
    });
  }

  // — El libro: sus filas, cada una con la hoja que da (el SHA-256 de su sal,
  // dos puntos, su acción y su par) y con lo que entra en su eslabón.
  const filas = (libro?.filas ?? []).map((f, i) => {
    const accion = leida(f[3] ?? ''), vs = EMPAREJAMIENTO.exec(accion), gana = VOTO.exec(accion);
    const tipo = vs ? 'emparejamiento' : gana ? 'voto' : accion === ANULADA && (f[6] ?? '') === '' ? 'anulada' : 'ilegible';
    return { orden: i + 1, id: f[0], fecha: f[1], hora: f[2], accion, votante: f[4] ?? '', par: f[5] ?? '', sal: f[6] ?? '', hoja: f[7] ?? '', eslabon: f[8] ?? '',
      instante: instante(f[1], f[2]), tipo, contendientes: vs ? [vs[1], vs[2]] : null, gana: gana?.[1] ?? null,
      da: sha256(`${f[6] ?? ''}:${[f[3], f[5]].map((c) => escrita(c ?? '')).join(',')}`), escritas: [f[1], f[2], f[4], f[7]].map((c) => escrita(c ?? '')).join(',') };
  });
  // Las filas de cada duelo: la primera fue su emparejamiento, y la segunda, su
  // voto.
  const porPar = new Map();
  for (const f of filas) porPar.has(f.par) ? porPar.get(f.par).push(f) : porPar.set(f.par, [f]);
  const esPrimera = (f) => porPar.get(f.par)[0] === f;
  // El olvido de cada número del censo que lo ejerció.
  const conNumero = olvidos.filter((o) => o.numero), olvidoDe = new Map(conNumero.map((o) => [o.numero, o]));
  if (libro) {
    // Cada fila que no se anuló lleva su sal, 32 cifras hexadecimales al azar
    // que no se repiten: es lo que impide rehacer una fila anulada desde su
    // hoja, probando sus pocos valores posibles.
    delLibro('Cada fila, en su orden y legible', () => {
      const ilegibles = filas.filter((f) => f.tipo === 'ilegible');
      if (ilegibles.length) return falla(`${veces(ilegibles.length, 'fila no dice', 'filas no dicen')} un emparejamiento, un voto ni una anulación: la ${ilegibles[0].id}`);
      const desordenadas = filas.filter((f, i) => f.id !== String(i + 1) || Number.isNaN(f.instante) || (i > 0 && f.instante < filas[i - 1].instante));
      if (desordenadas.length) return falla(`${veces(desordenadas.length, 'fila', 'filas')} fuera de su ordinal o de su hora: la ${desordenadas[0].id}`);
      const saladas = filas.filter((f) => f.tipo !== 'anulada'), malSaladas = saladas.filter((f) => !esSal(f.sal));
      if (malSaladas.length) return falla(`${veces(malSaladas.length, 'fila lleva', 'filas llevan')} una sal que no son 32 cifras hexadecimales en minúscula: `
        + `la ${malSaladas[0].id}`);
      if (salRepetida(saladas)) return falla(salRepetida(saladas));
      const anuladas = filas.length > saladas.length;
      return cumple(!filas.length ? 'sin filas' : filas.length === 1 ? `una fila, la 1, ${anuladas ? 'anulada' : 'con su sal'}`
        : `${veces(filas.length, 'fila', 'filas')}, del 1 al ${filas.length}, en orden cronológico y cada una con su sal${anuladas ? ', salvo las anuladas' : ''}`);
    });
    // Lo que cuenta la cabecera.
    const acciones = dice('acciones'), sinVotar = dice('sinVotar');
    if (acciones) {
      delLibro('Cuenta sus filas', () => {
        const de = (tipo) => filas.filter((f) => f.tipo === tipo).length, [e, v, a] = [de('emparejamiento'), de('voto'), de('anulada')];
        const dicho = [...acciones, sinVotar?.[0]].map((x) => x ?? '0');
        const visto = filas.length ? `${veces(filas.length, 'fila', 'filas')}: ${veces(e, 'emparejamiento', 'emparejamientos')}, ${veces(v, 'voto', 'votos')} `
          + `y ${veces(a, 'anulada', 'anuladas')}, ${conMillares(e - v)} sin votar` : 'sin filas';
        if ([filas.length, e, v, a, e - v].every((n, k) => n === cifra(dicho[k]))) return cumple(visto);
        return falla(`${visto}; la cabecera dice ${dicho[0]}, ${dicho[1]}, ${dicho[2]} y ${dicho[3]}, ${dicho[4]} sin votar`);
      });
    }
    // La cadena, desde la huella de la lista congelada: la hoja de cada fila y
    // su eslabón. La hoja de una anulada no se rehace, porque perdió su sal; su
    // eslabón, sí, o un olvido taparía lo que se tocara antes de sus filas.
    delLibro('Cadena sin romper', () => {
      if (!huellaDeLaLista) return falla('la cabecera no dice la huella de la lista, de la que parte');
      const rotos = filas.filter((f, i) => (f.tipo === 'anulada' ? !esHuella(f.hoja) : f.hoja !== f.da)
        || f.eslabon !== sha256(`${filas[i - 1]?.eslabon ?? huellaDeLaLista}:${f.escritas}`));
      if (rotos.length) return falla(`${veces(rotos.length, 'eslabón roto', 'eslabones rotos')}, el primero en la fila ${rotos[0].id}`);
      return cumple(filas.length ? `desde la huella de la lista; el último eslabón es ${filas.at(-1).eslabon}` : 'sin filas');
    });
    // El par de cada duelo, de su primera fila, y el voto lo hereda.
    delLibro('Cada duelo con su par', () => {
      const parDe = (f) => sha256([f.votante, f.accion, `${f.fecha} ${f.hora}`].map((t) => `${t.length}:${t}`).join('|')).slice(0, 15);
      const segundaDe = { emparejamiento: 'voto', anulada: 'anulada' };
      const malos = [...porPar.values()].filter(([primera, segunda, ...mas]) => primera.par !== parDe(primera) || !segundaDe[primera.tipo] || mas.length
        || (segunda && (segunda.votante !== primera.votante || segunda.tipo !== segundaDe[primera.tipo]))).map(([primera]) => primera.id);
      if (malos.length) return falla(conSusFilas(malos, 'par no sale de la primera fila de su duelo, o une otras', 'pares no salen de la primera fila de su duelo, o unen otras'));
      return cumple(!porPar.size ? 'sin duelos' : veces(porPar.size, 'par, de la primera fila de su duelo', 'pares, de la primera fila de cada duelo'));
    });
    // Las anuladas, con el acta de su olvido, que dice tras qué fila se
    // ejerció: cada anulada va hasta esa fila, y su hora no pasa de la del acta.
    delLibro('Cada anulada, con su olvido', () => {
      if (!registro) return sinComprobar('falta el registro, que anota los olvidos');
      const anuladas = filas.filter((f) => f.tipo === 'anulada');
      const sinOlvido = anuladas.filter((f) => !conNumero.some((o) => o.numero === f.votante && o.instante >= f.instante && entero(f.id) <= entero(o.fila))).map((f) => f.id);
      if (sinOlvido.length) return falla(`${veces(sinOlvido.length, 'fila anulada', 'filas anuladas')} sin un acta del olvido de su número, a su hora o después y tras su fila: ${primeros(sinOlvido)}`);
      // Si los olvidos son de después del cierre, el libro puede ser de antes:
      // se dice, sin cambiar el veredicto.
      const sinAnular = filas.filter((f) => f.tipo !== 'anulada' && olvidoDe.has(f.votante));
      if (sinAnular.length) {
        return falla(`${veces(sinAnular.length, 'fila sigue', 'filas siguen')} a nombre de un número que ejerció el olvido: ${primeros(sinAnular.map((f) => f.id))}`
          + (sinAnular.every((f) => olvidoDe.get(f.votante).ordinal > hasta.cierre) ? ' (un libro descargado antes de ese olvido aún no las lleva anuladas)' : ''));
      }
      return cumple(anuladas.length ? veces(anuladas.length, 'anulada, con el acta de su olvido', 'anuladas, cada una con el acta de su olvido') : 'ninguna anulada');
    });
    // Y cada olvido, en su sitio del libro: la fila que dice existe, y las de
    // antes llevan una hora no posterior a la de su acta, y las de después, no
    // anterior. Por el número de esa fila, quien rehace el sorteo sabe dónde
    // cayó el olvido, aunque comparta su segundo con alguna.
    delLibro('Cada olvido, en su sitio del libro', () => {
      if (!registro) return sinComprobar('falta el registro, que anota los olvidos');
      const fueraDeSitio = conNumero.find((o) => {
        const ultima = entero(o.fila);
        return !(ultima >= 0 && ultima <= filas.length) || filas.some((f) => (entero(f.id) <= ultima ? f.instante > o.instante : f.instante < o.instante));
      });
      if (fueraDeSitio) return falla(`el olvido del acta ${fueraDeSitio.ordinal} dice que se ejerció tras la fila ${fueraDeSitio.fila}, `
        + 'y su hora no cae entre esa fila y la siguiente');
      return cumple(!conNumero.length ? 'ningún olvido de alguien de este censo'
        : veces(conNumero.length, 'olvido, tras la fila que dice su acta', 'olvidos, cada uno tras la fila que dice su acta'));
    });
  }

  // — Contribuciones: quién firmó cada una y cuándo se retiró.
  const contribuciones = (lista?.filas ?? []).map((f) => ({ id: f[0], escrito: f[1] ?? '', texto: leida(f[1] ?? ''), firma: f[2] ?? '',
    sal: f[3] ?? '', hoja: f[4] ?? '' }));
  const vivas = contribuciones.filter((c) => c.texto !== TEXTO_RETIRADO);
  const autoria = new Map(contribuciones.map((c) => [c.id, c.firma]));
  // Tras qué fila del libro se retiró cada una: la que dice el acta del olvido
  // de quien la firmó.
  const retiradaTras = new Map(contribuciones.flatMap((c) => c.texto === TEXTO_RETIRADO && olvidoDe.has(c.firma) ? [[c.id, entero(olvidoDe.get(c.firma).fila)]] : []));
  // Qué nombre da el censo a cada número, y de quién es en el registro: de esa
  // cuenta o, si su fila está tachada, de quien se fue con el olvido de ese
  // número (el ordinal de su acta).
  const nombreDe = censo ? new Map(censo.filas.map((f) => [f[0], leida(f[1] ?? '')])) : null;
  const personaDe = (numero) => (nombreDe.get(numero) === IDENTIDAD_OLVIDADA ? olvidoDe.get(numero)?.ordinal : nombreDe.get(numero));
  // El ordinal del acta que activó una cuenta: activada, ya no deja de estarlo.
  const activadaEn = (quien) => (cuentas.get(quien) ?? []).find((c) => c.estado === 'activada')?.desde ?? Infinity;
  // Si alguien tuvo un rol del servicio desde un momento hasta el cierre de la
  // votación: en vigor entonces (lo dice la última acta de `antes`) o después.
  // No cuentan las actas que van tras el sello del cierre: se firmaron después,
  // aunque el día de la DEMO, movido atrás, les ponga una hora anterior.
  const fueDelServicio = (persona, antes) => {
    const suyas = (cuentas.get(persona) ?? []).filter((c) => c.desde <= hasta.cierre);
    return suyas.slice(Math.max(0, suyas.filter((c) => antes(c.desde)).length - 1)).some((c) => !DE_LA_CASA.includes(c.rol));
  };

  // — Las reglas de la Votación, sobre las filas del libro.
  if (libro) {
    const deLaVotacion = grupo('Reglas de la Votación');
    // Los tramos del techo: el de la apertura y, desde cada baja, el suyo.
    const tramos = techo ? [{ desde: -Infinity, tope: entero(techo[0]) }, ...bajas.map(([, fecha, hora, , tope]) => ({ desde: instante(fecha, hora), tope: entero(tope) }))] : [];
    const techoEn = (t) => tramos.filter((tramo) => tramo.desde < t).at(-1)?.tope ?? Infinity;
    // Un duelo que un olvido dejó sin una de sus dos contribuciones antes de
    // una fila: ni sigue abierto ni admite ya su voto.
    const sinEfecto = (par, f) => par.some((c) => retiradaTras.get(c) < f.orden);
    const juzgados = new Map(), votos = new Map(), abiertos = new Map(), sinCerrar = new Map();
    // De cada regla, las filas que la incumplen, por su ID.
    const r = { repetidos: [], propias: [], techo: [], agotados: [], abiertos: [], sinDuelo: [], sinEspera: [], fuera: [], tarde: [], ajenas: [] };
    for (const f of filas) {
      if (votacion && !(f.instante >= abre && f.instante < cierra)) r.fuera.push(f.id);
      // Ni un duelo servido sin tiempo para su espera antes del cierre: con la
      // hora truncada al segundo, el que se sirvió a tiempo sigue cabiendo.
      else if (votacion && f.tipo === 'emparejamiento' && f.instante + ESPERA_DEL_VOTO_MS >= cierra) r.tarde.push(f.id);
      if (f.tipo === 'anulada' || f.tipo === 'ilegible') continue;
      if (nombreDe && !nombreDe.has(f.votante)) r.ajenas.push(f.id);
      if (f.tipo === 'emparejamiento') {
        const [a, b] = f.contendientes;
        if (autoria.get(a) === f.votante || autoria.get(b) === f.votante) r.propias.push(f.id);
        // Con el techo agotado no se sirve ningún duelo: no se podría votar.
        if ((votos.get(f.votante) ?? 0) >= techoEn(f.instante)) r.agotados.push(f.id);
        const suyos = juzgados.get(f.votante) ?? new Set(), clave = [a, b].sort().join('|');
        if (suyos.has(clave)) r.repetidos.push(f.id);
        juzgados.set(f.votante, suyos.add(clave));
        const abiertosDe = abiertos.get(f.votante) ?? new Map();
        if ([...abiertosDe.values()].some((par) => !sinEfecto(par, f))) r.abiertos.push(f.id);
        abiertosDe.set(f.par, f.contendientes);
        abiertos.set(f.votante, abiertosDe);
        sinCerrar.set(f.par, f);
      } else {
        const antes = votos.get(f.votante) ?? 0;
        if (antes >= techoEn(f.instante)) r.techo.push(f.id);
        votos.set(f.votante, antes + 1);
        abiertos.get(f.votante)?.delete(f.par);
        const duelo = sinCerrar.get(f.par);
        if (!duelo || duelo.votante !== f.votante || !duelo.contendientes.includes(f.gana) || sinEfecto(duelo.contendientes, f)) r.sinDuelo.push(f.id);
        else {
          if (f.instante - duelo.instante < ESPERA_DEL_VOTO_MS) r.sinEspera.push(f.id);
          sinCerrar.delete(f.par);
        }
      }
    }
    deLaVotacion('Ningún duelo repetido', () => (r.repetidos.length ? falla(conSusFilas(r.repetidos, 'duelo repetido', 'duelos repetidos'))
      : cumple('nadie juzgó dos veces la misma pareja')));
    deLaVotacion('Nadie juzgó la suya', () => (!lista ? sinComprobar('falta Contribuciones, que dice quién firmó cada una')
      : r.propias.length ? falla(conSusFilas(r.propias, 'duelo en causa propia', 'duelos en causa propia')) : cumple('ningún duelo con una contribución de quien lo juzgó')));
    deLaVotacion('Nadie pasó del techo', () => {
      if (!tramos.length) return falla('el libro no dice su techo');
      if (tramos.some((t) => Number.isNaN(t.tope) || Number.isNaN(t.desde))) return falla('el libro no escribe su techo, o una de sus bajas, con una cifra y una hora que existan');
      if (r.techo.length) return falla(conSusFilas(r.techo, 'voto por encima del techo', 'votos por encima del techo'));
      if (r.agotados.length) return falla(conSusFilas(r.agotados, 'emparejamiento servido a quien ya había agotado su techo', 'emparejamientos servidos a quien ya había agotado su techo'));
      return cumple(`con el techo de ${tramos[0].tope}` + (tramos.length > 1 ? `, que bajó ${veces(tramos.length - 1, 'vez', 'veces')}` : ''));
    });
    // Y ese techo no lo elige la cabecera. Es la ratio fijada al abrirse la
    // Votación, salvo que quien firma no la alcance (su contribución no entra
    // en su sorteo): mín(ratio, (V − 1)(V − 2) / 2), con V las vigentes de la
    // lista congelada, que son las filas de Contribuciones. Solo lo baja un
    // olvido anterior al cierre que retira una de ellas, desde su acta y si
    // cambia; cada baja lo dice, y ninguna más.
    deLaVotacion('El techo sale de la ratio', () => {
      if (!techo) return falla('el libro no dice su techo');
      const [dicho, ratio, vigentes] = [entero(techo[0]), entero(techo[1]), cifra(techo[2])];
      if ([dicho, ratio, vigentes].some(Number.isNaN)) return falla(`el libro no escribe como la aplicación su techo («${techo[0]}»), `
        + `su ratio («${techo[1]}») o sus vigentes («${techo[2]}»)`);
      const reparto = (v) => (v < 3 ? 0 : ((v - 1) * (v - 2)) / 2), techoCon = (v) => Math.min(ratio, reparto(v));
      const lasVigentes = (v) => veces(v, 'vigente', 'vigentes'), posibles = veces(reparto(vigentes), 'duelo posible', 'duelos posibles');
      if (lista && vigentes !== contribuciones.length) {
        return falla(`dice ${veces(vigentes, 'contribución vigente', 'contribuciones vigentes')} al abrirse la Votación, `
          + `y la lista congelada (Contribuciones) lleva ${conMillares(contribuciones.length)}`);
      }
      if (dicho !== techoCon(vigentes)) {
        return falla(`dice ${dicho}, y con la ratio de ${ratio} y ${lasVigentes(vigentes)} (${posibles} para quien firma) es ${techoCon(vigentes)}`);
      }
      if (!lista || !registro) return sinComprobar(`falta ${!lista ? 'Contribuciones, con las vigentes de la lista' : 'el registro, con los olvidos que lo bajan'}`);
      const retiradas = new Set(contribuciones.filter((c) => c.texto === TEXTO_RETIRADO).map((c) => c.firma)), contadas = new Set(), esperadas = [];
      for (const o of conNumero) {
        if (o.ordinal > hasta.cierre || !retiradas.has(o.numero) || contadas.has(o.numero)) continue;
        contadas.add(o.numero);
        const quedan = vigentes - contadas.size, { fecha, hora } = actas[o.ordinal - 1];
        if (techoCon(quedan) !== techoCon(quedan + 1)) esperadas.push([o.ordinal, fecha, hora, conMillares(quedan), techoCon(quedan)].map(String));
      }
      const distinta = Array.from({ length: Math.max(bajas.length, esperadas.length) }).findIndex((_, i) => String(bajas[i]) !== String(esperadas[i]));
      if (distinta >= 0) {
        const [baja, esperada] = [bajas[distinta], esperadas[distinta]];
        return falla(!baja ? `el olvido del acta ${esperada[0]} retiró una contribución antes del cierre y deja el techo en ${esperada[4]}, y el libro no lo dice`
          : `el libro lo baja desde el acta ${baja[0]}` + (!esperada ? ', y ningún olvido anterior al cierre que retirara una contribución lo explica'
            : ` a ${baja[4]}, y el registro lo baja desde la ${esperada[0]} (${esperada[1]} ${esperada[2]} UTC), con ${lasVigentes(cifra(esperada[3]))}, a ${esperada[4]}`));
      }
      return cumple((ratio <= reparto(vigentes) ? `${dicho}, la ratio: quien firma, con ${lasVigentes(vigentes)}, tiene ${posibles}`
        : `${dicho}, por debajo de la ratio de ${ratio}: quien firma, con ${lasVigentes(vigentes)}, solo tiene ${posibles}`)
        + (bajas.length ? `; y con los olvidos anteriores al cierre que retiraron una contribución, `
        + `baja ${bajas.map((b) => `a ${b[4]} desde el acta ${b[0]}, con ${lasVigentes(cifra(b[3]))}`).join(', y ')}`
          : contadas.size ? `; ${veces(contadas.size, 'olvido anterior al cierre retiró', 'olvidos anteriores al cierre retiraron')} una contribución sin moverlo` : ''));
    });
    // Y la ratio es la de su configuración al abrirse la Votación, la de las
    // actas que contaba su sello.
    deLaVotacion('La ratio, la de su configuración', () => {
      if (!registro) return sinComprobar('falta el registro, que lleva la configuración y cada cambio suyo');
      if (!techo || Number.isNaN(entero(techo[1]))) return falla('el libro no dice su ratio con una cifra');
      return conLaConfiguracion('ratio', entero(techo[1]), 'el libro');
    });
    // El que perdió una de sus dos contribuciones por un olvido ya no cuenta: lo
    // dicen Contribuciones, con su firma, y el registro, con su fila.
    deLaVotacion('Un duelo abierto a la vez', () => {
      if (!r.abiertos.length) return cumple('ningún duelo servido con otro abierto');
      const abiertos = conSusFilas(r.abiertos, 'duelo servido con otro abierto', 'duelos servidos con otro abierto');
      return lista && registro ? falla(abiertos) : sinComprobar(`${abiertos}; falta ${lista ? 'el registro' : 'Contribuciones'} para ver si lo explica un olvido`);
    });
    deLaVotacion('Cada voto cierra su duelo', () => {
      if (r.sinDuelo.length) return falla(conSusFilas(r.sinDuelo, 'voto sin su duelo', 'votos sin su duelo'));
      if (r.sinEspera.length) return falla(conSusFilas(r.sinEspera, 'voto antes de treinta segundos', 'votos antes de treinta segundos'));
      return cumple(`cada voto, de quien recibió su emparejamiento, por una de las dos${lista && registro ? ', ninguna ya retirada,' : ''} y pasados treinta segundos`);
    });
    deLaVotacion('Todo dentro de la Votación', () => {
      if (!votacion) return falla('el libro no dice su Votación');
      if (Number.isNaN(abre) || Number.isNaN(cierra)) return falla('el libro dice su Votación con una fecha que no existe');
      if (r.fuera.length) return falla(`${veces(r.fuera.length, 'fila', 'filas')} fuera de la Votación: ${primeros(r.fuera)}`);
      if (r.tarde.length) return falla(conSusFilas(r.tarde, 'duelo servido a treinta segundos o menos del cierre', 'duelos servidos a treinta segundos o menos del cierre'));
      return cumple(`del ${enUTC(abre)} al ${enUTC(cierra)}, y ningún duelo servido a treinta segundos o menos del cierre`);
    });
    // Y esa Votación es la que fijó el calendario al convocarse: la cabecera
    // no la elige.
    deLaVotacion('La Votación, la del calendario', () => {
      if (!registro) return sinComprobar('falta el registro, que lleva el acta del calendario');
      if (!votacion) return falla('el libro no dice su Votación');
      if (!semanas || semanas.descuadre) return sinComprobar('sin un acta del calendario que cuadre');
      // Si este Node no puede rehacer las fechas, el cierre es el que escribe el
      // acta, y la apertura, una semana antes, con su cambio de hora si lo hay.
      const cierre = semanas.cierraEnUTC, apertura = !semanas.duda ? semanas.fronteras[3] : Math.abs(cierre - abre - 7 * 86_400_000) <= 3_600_000 ? abre : cierre - 7 * 86_400_000;
      if (abre !== apertura || cierra !== cierre) return falla(`el libro dice del ${enUTC(abre)} al ${enUTC(cierra)}, `
        + `y el calendario fija del ${enUTC(apertura)} al ${enUTC(cierre)}`);
      return cumple(`del ${enUTC(apertura)} al ${enUTC(cierre)}: a las 12:00 (${semanas.huso}), tres y cuatro semanas después del ${semanas.inicio}`);
    });
    deLaVotacion('Cada votante, en el censo', () => {
      if (!nombreDe) return sinComprobar('falta el censo');
      return r.ajenas.length ? falla(`${veces(r.ajenas.length, 'fila firmada', 'filas firmadas')} fuera del censo: ${primeros(r.ajenas)}`) : cumple('cada fila la firma un número del censo publicado');
    });
    // Y cada votante, también el de una fila anulada, con su cuenta activada
    // desde antes de su primera fila (se activa con su código, y ya no se
    // desactiva) y, desde ella, con un rol de la casa: el personal del servicio
    // no vota, y quien ha votado no pasa a serlo hasta que concluye el comicio.
    deLaVotacion('Cada votante, con su cuenta activada', () => {
      if (!nombreDe || !registro) return sinComprobar(`falta ${!nombreDe ? 'el censo' : 'el registro'}`);
      const primeras = new Map();
      for (const f of filas) if (f.tipo !== 'ilegible' && !primeras.has(f.votante)) primeras.set(f.votante, f.instante);
      const votantes = [...primeras].filter(([n]) => nombreDe.has(n)).map(([n, desde]) => ({ n, desde, persona: personaDe(n) }));
      const sinActivar = votantes.filter((v) => !(actas[activadaEn(v.persona) - 1]?.instante <= v.desde)).map((v) => v.n);
      if (sinActivar.length) return falla(`${veces(sinActivar.length, 'número vota', 'números votan')} sin un acta que active su cuenta antes de su primera fila: `
        + `${primeros(sinActivar)}`);
      const delServicio = votantes.filter((v) => fueDelServicio(v.persona, (n) => actas[n - 1].instante <= v.desde)).map((v) => v.n);
      if (delServicio.length) return falla(`${veces(delServicio.length, 'número vota', 'números votan')} con un rol del servicio, que no es de la casa: ${primeros(delServicio)}`);
      // De quien no está en el censo no se sabe qué cuenta es.
      const cuales = votantes.length < primeras.size ? ' del censo' : '';
      return cumple(!primeras.size ? 'nadie votó' : !votantes.length ? 'ningún votante está en el censo'
        : votantes.length === 1 ? `el único votante${cuales}, con el acta que activó su cuenta antes de su primera fila, y sin un rol del servicio`
          : `${veces(votantes.length, 'votante', 'votantes')}${cuales}, cada cual con el acta que activó su cuenta antes de su primera fila, y ninguno con un rol del servicio`);
    });
    // La cadencia: m = máx(1, V) / ln(máx(2, N·T)), redondeado y al menos uno.
    deLaVotacion('Los pesos se rehicieron cuando tocaba', () => {
      const encuentros = dice('encuentros'), cadencia = dice('cadencia');
      if (!encuentros || !cadencia) return falla(`la cabecera no dice ${encuentros ? 'cada cuántos votos se rehacen' : 'de qué cifras sale'}`);
      const [V, previstos, N, T, dicha] = [...encuentros, ...cadencia].map(cifra);
      if ([V, previstos, N, T, dicha].some(Number.isNaN)) return falla('la cabecera no escribe esas cifras como la aplicación');
      if (!techo || cifra(techo[2]) !== V || entero(techo[0]) !== T) return falla('sus vigentes o su techo no son los de la línea del techo');
      if (censo && censo.filas.length !== N) return falla(`dice ${veces(N, 'persona', 'personas')}, y el censo publicado tiene ${conMillares(censo.filas.length)}`);
      if (previstos !== N * T) return falla(`dice ${veces(previstos, 'encuentro previsto', 'encuentros previstos')}, y ${conMillares(N)} por ${T} son ${conMillares(N * T)}`);
      const [arriba, abajo] = [Math.max(1, V), Math.max(2, previstos)], cociente = arriba / Math.log(abajo), m = Math.max(1, Math.floor(cociente + 0.5));
      const cuenta = `${conMillares(arriba)} / ln(${conMillares(abajo)}) = ${cociente.toFixed(2).replace('.', ',')}, que da ${conMillares(m)}`;
      if (dicha !== m) return falla(`${cuenta}, y la cabecera dice ${conMillares(dicha)}`);
      return censo ? cumple(cuenta) : sinComprobar(`${cuenta}; falta el censo, que dice cuántas personas son`);
    });
  }

  // — Los sellos del registro que cita la cabecera del libro: cuántas actas
  // llevaba al abrirse la Votación y al concluir, y el eslabón de la última.
  // Cuentan las fechadas antes de ese instante, y ni una más: la última va
  // antes, y la siguiente, no. El registro nace con el comicio, así que antes
  // de la apertura ya lleva alguna, y al cierre no lleva menos.
  if (libro && registro) {
    for (const [clave, nombre, antes, instanteDelLibro] of [['apertura', 'Igual desde la Votación', 'antes de la apertura', abre],
      ['cierre', 'Igual desde el cierre', 'antes del cierre', cierra]]) {
      delRegistro(nombre, () => {
        // La hora, del libro: sin ella, el sello no dice de qué instante es.
        const s = sellos[clave], hito = votacion ? instanteDelLibro : NaN;
        if (!s) return falla('el libro no lo dice');
        if (Number.isNaN(s.actas)) return falla(`cuenta sus actas con «${dice(clave)[0]}», que no es una cifra de las que escribe la aplicación`);
        if (s.actas < 1) return falla('no cuenta ninguna acta, y el registro nace con el comicio');
        if (s.actas > actas.length) return falla(`cuenta ${veces(s.actas, 'acta', 'actas')}, y el registro tiene ${conMillares(actas.length)}: `
          + `uno descargado ${antes} no lleva las que se firmaron después`);
        if (!pasaPor(s)) return falla(`el acta ${s.actas} del registro no lleva el eslabón ${s.eslabon.slice(0, 16)}…`);
        if (Number.isNaN(hito)) return falla('el libro no dice cuándo fue');
        if (!(actas[s.actas - 1].instante < hito)) return falla(`el acta ${s.actas}, la última que cuenta, no va ${antes} (${enUTC(hito)})`);
        if (clave === 'cierre' && sellos.apertura && s.actas < sellos.apertura.actas) {
          return falla(`cuenta ${veces(s.actas, 'acta', 'actas')}, y al abrirse la Votación ya eran ${conMillares(sellos.apertura.actas)}`);
        }
        if (actas[s.actas]?.instante < hito) {
          return avisa(`el acta ${s.actas + 1} también va ${antes} (${enUTC(hito)}), y el sello no la cuenta: se firmó después, con el día de la DEMO movido atrás, `
            + 'o se coló en el registro');
        }
        return cumple(`${veces(s.actas, 'acta', 'actas')} ${antes}, la última con el eslabón ${s.eslabon.slice(0, 16)}…`);
      });
    }
  }

  // — La semilla, ante el acta que la comprometió. A esa acta no la toca ningún
  // olvido; a la del calendario, que dice cuándo empieza el comicio, sí, y la
  // ata su acta del olvido.
  if (libro) {
    grupo('Semilla')('La semilla se fijó al convocar', () => {
      const [n, fecha, hora, huella] = dice('compromiso') ?? [], acta = actas[entero(n) - 1], calendario = actas[entero(n) - 2];
      if (!semilla || !huella) return falla('el libro no dice la semilla o el acta que la comprometió');
      if (sha256(semilla) !== huella) return falla('la semilla publicada no da la huella que cita la cabecera');
      if (!registro) return sinComprobar('da la huella que cita la cabecera; falta el registro, que la comprometió');
      const semillas = actas.filter((a) => ACTA_DE_LA_SEMILLA.test(a.accion));
      if (!acta || semillas.length !== 1 || semillas[0] !== acta || ACTA_DE_LA_SEMILLA.exec(acta.accion)[1] !== huella || acta.fecha !== fecha || acta.hora !== hora
        || acta.actor !== FIRMA_DEL_SERVICIO || actasDelCalendario.length !== 1 || actasDelCalendario[0] !== calendario
        || calendario.fecha !== fecha || calendario.hora !== hora || acta.instante >= semanas.fronteras[0]) {
        return falla(`el acta ${n} del registro no es la única que la compromete, firmada por el servicio con el calendario al convocarse y antes de su inicio`);
      }
      const salen = hojas[calendario.ordinal - 1] !== 'rota' && hojas[acta.ordinal - 1] === 'sale';
      if (!salen) return falla(`el acta ${n} o la del calendario no salen de su sal ni de la huella de su olvido`);
      return cumple(`da la huella que comprometió el acta ${n} del registro, firmada por el servicio con el calendario el ${fecha} a las ${hora} UTC`);
    });
  }

  // — De qué comicio y casa es el libro, como los llama hoy el registro; y lo
  // que cambió tras el cierre, si su huella ya no es la que se publicó.
  if (libro && cabecera[0]?.clave === 'primera') {
    const primera = libro.cabecera[0], contadas = hasta.cierre, hoy = tras.at(-1), alCierre = tras[contadas];
    const suNombre = hoy.casa === null || hoy.comicio === null ? null : new RegExp(`^comparaciones · (${comoEnElRegistro(hoy.comicio)}) · `
      + `(${comoEnElRegistro(hoy.casa)})$`).exec(primera);
    delLibro('De qué comicio y casa es', () => {
      // Los dos nombres, como los guarda la aplicación (`fueraDeForma`): uno
      // con algo que no se ve se leería como otro.
      if (fueraDeForma(primera)) return falla(`su primera línea ${fueraDeForma(primera)}`);
      if (!registro) return sinComprobar('falta el registro, que dice cómo se llaman');
      if (hoy.casa === null) return falla('el registro no empieza con el despliegue de la casa, que le da su nombre');
      if (hoy.comicio === null) return falla('el registro no dice cómo nació el comicio: su calendario no va con su convocatoria ni con el despliegue de la casa');
      if (hoy.roto) return falla(`el acta ${hoy.roto} del registro cambia un nombre que no era el que había`);
      if (!suNombre) return falla(`la primera línea dice «${recorte(primera)}», y el registro, que hoy se llaman «${hoy.comicio}» y «${hoy.casa}»`);
      return cumple(`«${hoy.comicio}», de «${hoy.casa}», como los llama hoy el registro`);
    });
    // Tras el cierre, el libro solo cambia por un olvido que anula filas o por
    // un nombre nuevo, y entonces lo dice: la huella que se publicó, la fecha
    // del cierre y cada cambio. Con solo nombres nuevos, aquella huella se
    // rehace con los de entonces; con filas anuladas, ya no. Lo de después del
    // cierre son las actas que no cuenta su sello, si está en el registro: con
    // el día de la DEMO movido atrás, la posterior lleva una hora anterior.
    const seSabe = registro && !hoy.roto && [hoy, alCierre].every((t) => t.casa !== null && t.comicio !== null) && votacion && !Number.isNaN(cierra);
    const cambio = (que) => (seSabe && alCierre[que] !== hoy[que] ? [alCierre[que], hoy[que]] : null);
    const anota = { anuladas: filas.filter((f) => f.tipo === 'anulada' && conNumero.some((o) => o.numero === f.votante && o.ordinal > contadas)).length,
      casa: cambio('casa'), comicio: cambio('comicio') };
    if (seSabe && (dice('publicada') || anota.anuladas || anota.casa || anota.comicio)) {
      delLibro('Lo que cambió tras el cierre', () => {
        if (!dice('publicada')) return falla(`el registro anota tras el cierre ${describir(anota)}, y el libro no dice que ya no da la huella que se publicó al cierre (uno descargado antes no lo dice)`);
        if (dice('sinExplicacion')) return falla('dice que ya no da la huella que se publicó al cierre, y que nada de lo que consta lo explica');
        // Un nombre también puede llevar `» y hoy se llama «`: cada cambio de
        // nombre se lee con los que da el registro y, solo si no son esos, por
        // donde se parte la frase.
        const [publicada, fecha] = dice('publicada');
        const conLosDelRegistro = (que, [antes, ahora]) => new RegExp(`^– (?:la casa|el comicio) se llamaba «(${comoEnElRegistro(antes)})» y hoy se llama `
          + `«(${comoEnElRegistro(ahora)})»$`)
          .exec(libro.cabecera[cabecera.findIndex((l) => l.clave === que)])?.slice(1);
        const dicho = { anuladas: dice('anuladas') ? cifra(dice('anuladas')[0] ?? 1) : 0, tachado: !!dice('tachado'),
          ...Object.fromEntries(['casa', 'comicio'].map((que) => [que, dice(que) && ((anota[que] && conLosDelRegistro(que, anota[que])) || dice(que))])) };
        if (dicho.anuladas !== anota.anuladas || ['casa', 'comicio'].some((que) => !!dicho[que] !== !!anota[que] || (dicho[que] && !conLosDelRegistro(que, anota[que])))) {
          return falla(`${describir(dicho) ? `anota ${describir(dicho)}` : 'no dice que cambiara nada'}, y el registro `
            + (describir(anota) ? `anota tras el cierre ${describir(anota)}` : 'no anota nada tras el cierre'));
        }
        // Un olvido posterior al cierre que cambió el acta que daba su nombre a
        // la casa o al comicio pudo tachar en él el de quien se fue: solo vale si
        // ese nombre lleva la marca del olvido y el registro anota ese olvido, y
        // el libro de entonces ya no se rehace.
        if (dicho.tachado && !['casa', 'comicio'].some((que) => alCierre[que].includes(IDENTIDAD_OLVIDADA)
          && olvidos.some((o) => o.ordinal > contadas && o.actas.has(String(alCierre[`${que}En`]))))) {
          return falla('dice que un olvido tachó un nombre en el de la casa o en el del comicio, y ningún olvido posterior al cierre cambió el acta que se lo daba');
        }
        const fechaDelCierre = enUTC(cierra).slice(0, 10);
        if (fecha !== fechaDelCierre) return falla(`fecha el cierre el ${fecha}, y la votación se cerró el ${fechaDelCierre}`);
        if (dicho.anuladas || dicho.tachado) {
          return avisa(`${describir(dicho)}, como anota el registro; sin `
            + `${[dicho.anuladas && 'el contenido de esas filas', dicho.tachado && 'el nombre tachado'].filter(Boolean).join(' ni ')}, la huella `
            + `que se publicó al cierre, ${publicada.slice(0, 16)}…, no se rehace: la confirma quien la anotó entonces`);
        }
        // El libro de entonces: con los nombres de entonces, y sin lo que se
        // añadió tras el cierre.
        const escritas = libro.cabecera.map(lineaDeCabecera).join('\n'), [, comicio, casa] = suNombre ?? [null, hoy.comicio, hoy.casa];
        const deEntonces = [`comparaciones · ${dicho.comicio?.[0] ?? comicio} · ${dicho.casa?.[0] ?? casa}`,
          ...libro.cabecera.slice(1, cabecera.findIndex((l) => l.clave === 'publicada'))];
        const daba = libro.texto.startsWith(`${escritas}\n`) ? sha256(deEntonces.map(lineaDeCabecera).join('\n') + libro.texto.slice(escritas.length)) : 'otra huella';
        return daba === publicada ? cumple(`${describir(anota)}, como anota el registro; con los nombres de entonces, da la huella que se publicó al cierre: ${publicada}`)
          : falla(`con los nombres de entonces, el libro da ${daba}, y no la que dice que se publicó al cierre`);
      });
    }
  }

  // — Contribuciones: hojas, la lista congelada y el número de cada una. La
  // hoja sale de la sal, el nombre que da el censo a la firma y el texto. Una
  // contribución tachada lleva la identidad olvidada, guarda la hoja de lo que
  // se firmó y da la huella que le pone el último olvido que la cita (`cita`).
  if (lista) {
    const deLaLista = grupo('Contribuciones');
    // Un olvido de antes de la apertura no la cita: ninguna tenía número.
    const cita = (c) => olvidos.filter((o) => o.contribuciones.has(c.id) && (!pasaPor(sellos.apertura) || o.ordinal > hasta.apertura)).at(-1);
    deLaLista('Cada texto, con su firma', () => {
      // Sin el censo no se sabe qué nombre lleva cada número, y no se rehace.
      // Sin el registro, no se sabe qué olvido cita la que lleva la identidad
      // olvidada.
      const saladas = contribuciones.filter((c) => c.sal), sinSal = contribuciones.filter((c) => !c.sal), marcada = (c) => c.texto.includes(IDENTIDAD_OLVIDADA);
      const noDan = saladas.filter((c) => nombreDe && (hojaDe(c.sal, nombreDe.get(c.firma) ?? '', c.texto) !== (cita(c)?.contribuciones.get(c.id) ?? c.hoja) || (cita(c) && !marcada(c))));
      const rotas = contribuciones.filter((c) => !esHuella(c.hoja) || (noDan.includes(c) && (registro || !marcada(c))));
      if (rotas.length) {
        return falla(`${veces(rotas.length, 'hoja no sale', 'hojas no salen')} de su firma y su texto: ${primeros(rotas.map((c) => c.id))}`
          + (rotas.some(cita) ? ' (la que tachó un olvido ha de llevar la identidad olvidada y dar la huella que le pone el último que la cita)' : ''));
      }
      // Con su sal, ninguna va retirada: ese texto no lo firma nadie.
      const fingida = saladas.find((c) => c.texto === TEXTO_RETIRADO);
      if (fingida) return falla(`la contribución ${fingida.id} va retirada y conserva su sal: la que retira un olvido la pierde, y nadie firma ese texto`);
      // Sin sal solo vale la retirada, que no dice nada, con el olvido de quien
      // la firmó, posterior al último que la citó; y la que se tachó antes de
      // tener número que citar, con uno posterior al nacimiento del comicio, que
      // es el acta de su calendario, y anterior a la apertura de la Votación.
      const nacimiento = actasDelCalendario.length === 1 ? actasDelCalendario[0].ordinal : 0;
      const explicada = (c) => (c.texto === TEXTO_RETIRADO ? conNumero.some((o) => o.numero === c.firma && o.ordinal > (cita(c)?.ordinal ?? 0))
        : marcada(c) && !cita(c) && olvidos.some((o) => o.ordinal > nacimiento && o.ordinal <= hasta.apertura));
      const sinOlvido = registro ? sinSal.filter((c) => !explicada(c)) : [];
      if (sinOlvido.length) {
        return falla(`${veces(sinOlvido.length, 'contribución perdió su sal', 'contribuciones perdieron su sal')} sin un olvido que lo explique: `
          + `${primeros(sinOlvido.map((c) => c.id))} (la retirada, el de quien la firmó; la tachada, uno de antes de abrirse la Votación, cuando aún no tenía número: `
          + 'desde entonces, el olvido que la tacha le da otra sal y la cita)');
      }
      const ausente = olvidos.flatMap((o) => [...o.contribuciones.keys()]).find((id) => !autoria.has(id));
      if (ausente) return falla(`un olvido dice haber tachado la contribución ${ausente}, y no está`);
      // Y cada sal, 32 cifras hexadecimales al azar que no se repiten: con una
      // corta o repetida, la hoja de la lista congelada dejaría probar si un
      // texto es el firmado.
      const malSaladas = saladas.filter((c) => !esSal(c.sal));
      if (malSaladas.length) {
        return falla(`la sal de ${veces(malSaladas.length, 'contribución no son', 'contribuciones no son')} 32 cifras hexadecimales en minúscula: `
          + `${primeros(malSaladas.map((c) => c.id))}`);
      }
      if (salRepetida(saladas)) return falla(salRepetida(saladas));
      const falta = [!censo && 'el censo, que da el nombre de cada firma', !registro && (sinSal.length || noDan.length) && 'el registro, que anota los olvidos'].filter(Boolean);
      if (falta.length) return sinComprobar(`${falta.length === 1 ? 'falta' : 'faltan'} ${falta.join('; ')}`);
      const cambiadas = contribuciones.filter((c) => !c.sal || cita(c)).length;
      const visto = veces(contribuciones.length, 'contribución', 'contribuciones') + (cambiadas ? `, ${conMillares(cambiadas)} que cambió un olvido` : '');
      // El texto que se tachó antes de tener número no lo cita ningún olvido:
      // que solo cambió el nombre, y de quién es, lo sabe quien lo firmó, que
      // guarda su sal y su texto. Se avisa, con su número.
      const tachadas = sinSal.filter((c) => c.texto !== TEXTO_RETIRADO).map((c) => c.id);
      return !tachadas.length ? cumple(visto) : avisa(`${visto}; ${tachadas.length === 1 ? `la ${tachadas[0]} lleva` : `${primeros(tachadas)} llevan`} `
        + 'un nombre tachado antes de tener número, y sin su sal su hoja ya no se rehace: quien la firmó confirma, con sus comprobantes, '
        + 'que solo cambió el nombre y que la firma es la suya');
    });
    // Cada firma, una por persona (firmar otra vez sustituye la anterior), de
    // un número del censo con su cuenta activada antes de abrirse la Votación,
    // cuando la lista se congeló; y la de quien se olvidó después, retirada.
    deLaLista('Cada firma, de quien podía firmar', () => {
      const firmas = contribuciones.map((c) => c.firma), repetida = firmas.find((x, i) => firmas.indexOf(x) !== i);
      if (repetida !== undefined) return falla(`el número ${repetida} firma dos contribuciones, y firmar otra vez sustituye la anterior`);
      if (!nombreDe) return sinComprobar('falta el censo, que da el número de cada firma');
      const olvidada = vivas.find((c) => olvidoDe.has(c.firma));
      if (olvidada) return falla(`la contribución ${olvidada.id} sigue firmada por el número ${olvidada.firma}, que ejerció el olvido: se retira con él`);
      const ajena = vivas.find((c) => !nombreDe.has(c.firma));
      if (ajena) return falla(`la contribución ${ajena.id} la firma «${recorte(ajena.firma)}», que no es el número de nadie en el censo`);
      const deLaTachada = vivas.find((c) => nombreDe.get(c.firma) === IDENTIDAD_OLVIDADA);
      if (deLaTachada) return falla(`la contribución ${deLaTachada.id} la firma el número ${deLaTachada.firma}, y su fila del censo lleva la identidad olvidada`);
      if (!registro || !libro) return sinComprobar(`${veces(firmas.length, 'firma', 'firmas')}, una por número del censo; `
        + `falta ${!registro ? 'el registro' : 'el libro'} para ver cada cuenta activada`);
      const sinActivar = contribuciones.find((c) => !(activadaEn(personaDe(c.firma)) <= hasta.apertura));
      if (sinActivar) return falla(`la contribución ${sinActivar.id} la firma el número ${sinActivar.firma}, sin un acta que active su cuenta antes de abrirse la Votación`);
      const delServicio = contribuciones.find((c) => fueDelServicio(personaDe(c.firma), (n) => n <= hasta.apertura));
      if (delServicio) return falla(`la contribución ${delServicio.id} la firma el número ${delServicio.firma}, `
        + 'que tenía un rol del servicio con la Votación abierta: el servicio no firma');
      return cumple(veces(vivas.length, 'firma, con su cuenta activada antes de abrirse la Votación',
        'firmas, una por número del censo, cada cual con su cuenta activada antes de abrirse la Votación')
        + (firmas.length > vivas.length ? `, y ${veces(firmas.length - vivas.length, 'retirada', 'retiradas')} por un olvido` : ''));
    });
    // Cada texto, en una línea, sin caracteres invisibles y dentro de su largo
    // (`fueraDeForma`): de once caracteres al menos y no más del tope que tenía
    // el comicio al abrirse su sala de publicación, que desde entonces no
    // cambia. El que tachó un olvido no se mide: la marca puede ser más larga
    // que el nombre que sustituye.
    deLaLista('Cada texto, en una línea, sin caracteres invisibles y dentro de su largo', () => {
      const deforme = vivas.find((c) => fueraDeForma(c.texto));
      if (deforme) return falla(`el texto de la contribución ${deforme.id} ${fueraDeForma(deforme.texto)}`);
      const firmados = vivas.filter((c) => c.sal && !cita(c)), corta = firmados.find((c) => caracteres(c.texto) < MINIMO_DE_UNA_CONTRIBUCION);
      if (corta) return falla(`el texto de la contribución ${corta.id} tiene ${veces(caracteres(corta.texto), 'carácter', 'caracteres')}, `
        + `y no se firma uno de menos de ${MINIMO_DE_UNA_CONTRIBUCION}`);
      const abreLaFirma = cuadraElCalendario ? semanas.fronteras[2] : votacion ? abre : Infinity;
      const maximo = tras[hastaElInstante(abreLaFirma)].cifras.maximo?.valor, visto = veces(vivas.length, 'texto', 'textos'), sinMedir = vivas.length - firmados.length;
      if (maximo === undefined) return sinComprobar(`${visto}, de ${MINIMO_DE_UNA_CONTRIBUCION} caracteres al menos `
        + `(${registro ? 'el registro no dice el máximo con que nació el comicio' : 'falta el registro, que dice su máximo'})`);
      const larga = firmados.find((c) => !(caracteres(c.texto) <= maximo));
      if (larga) return falla(`el texto de la contribución ${larga.id} tiene ${conMillares(caracteres(larga.texto))} caracteres, y el comicio admitía ${conMillares(maximo)}`);
      return cumple(`${visto}, de ${MINIMO_DE_UNA_CONTRIBUCION} a ${conMillares(maximo)} caracteres, el máximo de su configuración`
        + (sinMedir ? `; sin medir, ${conMillares(sinMedir)} que tachó un olvido` : ''));
    });
    const ordenadas = contribuciones.map((c) => c.hoja).sort();
    const huella = sha256(['"ID","Hoja"', ...ordenadas.map((h, k) => `"${k + 1}","${h}"`)].join('\n'));
    deLaLista('La lista da su huella', () => {
      if (!libro) return sinComprobar(`su huella es ${huella}; falta el libro, que dice la de la congelación`);
      return huella === huellaDeLaLista ? cumple(`la de la congelación, que cita el libro: ${huella}`) : falla(`da ${huella}, y ${queCita(huellaDeLaLista)}`);
    });
    // Los números: la lista 1…n barajada con el flujo «numeracion».
    deLaLista('Cada contribución, con su número', () => {
      if (!semilla || huella !== huellaDeLaLista) {
        return malNumerada(lista.filas, 'su número en «ID»') ?? sinComprobar(semilla && huellaDeLaLista ? 'la lista no da la huella que cita el libro, de la que sale cada número'
          : 'sin la semilla y la huella de la lista que da el libro');
      }
      let k = 0;
      const puestos = barajado(ordenadas.length, () => extraccion(`numeracion:${semilla}:${huellaDeLaLista}:${++k}`));
      const numeroDe = new Map(puestos.map((p, numero) => [ordenadas[p - 1], String(numero + 1)]));
      const mal = contribuciones.filter((c, k2) => numeroDe.get(c.hoja) !== c.id || c.id !== String(k2 + 1));
      if (mal.length) return falla(`${veces(mal.length, 'número no sale', 'números no salen')} del barajado: ${primeros(mal.map((c) => c.id))}`);
      return cumple(`${contribuciones.length === 1 ? 'el único sale' : `los ${conMillares(contribuciones.length)} salen`} del barajado de la lista con la semilla`);
    });
  }

  // — El censo: su huella y el número de cada persona. Desde que se congela,
  // solo lo cambia un olvido, que deja la fila de quien se va en su sitio, con
  // la identidad olvidada, anota su número en el acta y tacha su nombre en los
  // vínculos de los demás. Cada fila tachada ha de tener el acta del olvido de
  // su número, y cada acta con número, su fila tachada. Una huella distinta de
  // la del censo congelado solo la explica un olvido anotado desde la apertura
  // que deje ese rastro sin mover ningún número: sin el censo de entonces no se
  // sabe qué más cambió.
  if (censo) {
    const delCenso = grupo('Censo');
    const personas = censo.filas.map((f) => ({ id: f[0], escritas: f, nombre: leida(f[1] ?? ''), vinculo: leida(f[2] ?? '') }));
    const inscritas = personas.filter((p) => p.nombre !== IDENTIDAD_OLVIDADA);
    // Cada nombre y cada vínculo, como los guarda la aplicación: en una línea
    // y a la vista (`fueraDeForma`). Dos que se leen igual serían dos personas.
    delCenso('Cada nombre y cada vínculo, en una línea y sin caracteres invisibles', () => {
      for (const { id, nombre, vinculo } of personas) {
        if (fueraDeForma(nombre)) return falla(`el nombre del número ${id} ${fueraDeForma(nombre)}`);
        if (fueraDeForma(vinculo)) return falla(`el vínculo del número ${id} ${fueraDeForma(vinculo)}`);
      }
      return cumple(veces(personas.length, 'fila', 'filas'));
    });
    // Y el censo es el que da el registro, en los dos sentidos. Al abrirse la
    // Votación entran las cuentas de la casa que su ámbito alcanza y están
    // cotejadas, con su código emitido (activadas o no), una vez cada una y con
    // el vínculo de su último cotejo o corrección, y no falta ninguna. Se lee el
    // registro que selló la apertura: sus primeras actas, todas anteriores a
    // ella. Sin el libro, que dice cuándo se abrió, lo dice el acta del
    // calendario: así se comprueba también mientras se vota, cuando aún se puede
    // reclamar. La fila que tacha un olvido, que era la de una de esas cuentas,
    // lleva la identidad olvidada y una raya por vínculo.
    delCenso('El censo, el del registro', () => {
      const nombres = inscritas.map((p) => p.nombre), repetido = nombres.find((n, i) => nombres.indexOf(n) !== i);
      if (repetido !== undefined) return falla(`«${recorte(repetido)}» va en dos filas, y cada persona tiene una`);
      const malTachada = personas.find((p) => p.nombre === IDENTIDAD_OLVIDADA && p.vinculo !== '—');
      if (malTachada) return falla(`la fila ${malTachada.id} lleva la identidad olvidada con el vínculo «${recorte(malTachada.vinculo)}», y una fila tachada lleva una raya`);
      if (!registro) return sinComprobar('falta el registro, que anota cada cotejo');
      if (Number.isNaN(abre)) return sinComprobar(libro ? 'el libro no dice cuándo se abrió la Votación' : 'falta el libro, y el registro no lleva un acta del calendario que cuadre: ninguno de los dos dice cuándo se abrió la Votación');
      // De quién es cada fila, por el nombre que lleva: su número podría ir en
      // dos. La tachada, de quien se fue con el olvido de ese número.
      const filasDe = personas.map((p) => ({ ...p, quien: p.nombre === IDENTIDAD_OLVIDADA ? olvidoDe.get(p.id)?.ordinal : p.nombre })).filter((p) => p.quien !== undefined);
      const inscritos = new Set(filasDe.map((p) => p.quien));
      // A quien ya figura en un censo publicado no se le declina el alta, aunque
      // agote su código. Qué actas van después lo dice el sello, que da el libro.
      const declinada = libro && filasDe.find(({ quien }) => (cuentas.get(quien) ?? []).some((c) => c.estado === 'declinada' && c.desde > hasta.apertura));
      if (declinada) return falla(`«${recorte(declinada.nombre)}» (número ${declinada.id}) figura en el censo, y su alta se declinó después de publicarse: ya no se podía`);
      // Lo que no cuadra entre el censo y el registro hasta un acta, con la que
      // lo dejó así, o null; y de cuántas cuentas que no están en el censo no
      // se sabe si debían (`sinSaber`).
      let sinSaber = 0;
      const descuadre = (ultima) => {
        const { ambito, ambitoEn } = tras[ultima], { toda, vinculos, dentro, fuera } = leerAmbito(ambito), delAmbito = `el ámbito que declaró el comicio: «${recorte(ambito)}»`;
        const enVinculos = (vinculo) => vinculos.some((v) => mismoNombre(vinculo, v));
        const no = (quien, porque, alMenos = 0) => ({ porque, desde: Math.max(cuenta(quien, ultima)?.desde ?? 0, alMenos) });
        for (const { id, nombre, quien } of filasDe) {
          const c = cuenta(quien, ultima);
          if (!cotejada(c) && !c?.dudosa) return no(quien, `«${recorte(nombre)}» (número ${id}) no tenía su cuenta cotejada, con su código, al abrirse la Votación: `
            + `estaba ${(c ?? NUEVA).estado}`);
        }
        for (const { id, nombre, vinculo } of inscritas) {
          const suyo = cuenta(nombre, ultima).vinculo;
          if (suyo === null || !mismoNombre(vinculo, suyo)) {
            return no(nombre, `el número ${id} lleva el vínculo «${recorte(vinculo)}», y su último cotejo al abrirse la Votación, `
              + `${suyo === null ? 'ninguno' : `«${recorte(suyo)}»`}`);
          }
        }
        for (const { id, nombre, vinculo } of inscritas) {
          if (fuera.includes(nombre)) return no(nombre, `el número ${id} es «${recorte(nombre)}», a quien deja fuera por su nombre ${delAmbito}`, ambitoEn);
          if (!toda && !dentro.includes(nombre) && !enVinculos(vinculo)) return no(nombre, `el número ${id}, con el vínculo «${recorte(vinculo)}», `
            + `no entra en ${delAmbito}`, ambitoEn);
        }
        // Quién falta. A quien ejerció el olvido, una lista del ámbito lo
        // nombra, ya tachado, si su olvido cita esa acta y la lista lleva una
        // marca por cada olvido que la cita; con menos, no se sabe a quién
        // (null). Y dos vínculos con un nombre tachado que se leen igual eran
        // el mismo si solo hubo un olvido.
        const citan = olvidos.filter((o) => o.actas.has(String(ambitoEn))).map((o) => o.ordinal), conMarca = (x) => x.includes(IDENTIDAD_OLVIDADA);
        sinSaber = 0;
        for (const quien of cuentas.keys()) {
          const c = cuenta(quien, ultima), seFue = typeof quien !== 'string';
          if (!cotejada(c) || c.dudosa || inscritos.has(quien)) continue;
          const nombra = (lista) => {
            const marcas = citan.includes(quien) ? lista.filter(conMarca).length : 0;
            return !seFue ? lista.includes(quien) : marcas === 0 ? false : marcas === citan.length ? true : null;
          };
          const alcanza = toda || (enVinculos(c.vinculo ?? '') && (olvidos.length > 1 && conMarca(c.vinculo) ? null : true));
          const excluida = nombra(fuera), incluida = nombra(dentro) || alcanza || (nombra(dentro) === null ? null : alcanza);
          if (excluida || incluida === false) continue;
          if (excluida === null || incluida === null) { sinSaber++; continue; }
          return no(quien, `${seFue ? `quien se fue con el olvido del acta ${quien}` : `«${recorte(quien)}»`} tenía su cuenta cotejada al abrirse la Votación`
            + `${ambito === TODA_LA_ORGANIZACION ? ' de un comicio de toda la organización' : `, y entra en ${delAmbito}`}, y no está en el censo`, ambitoEn);
        }
        return null;
      };
      const mal = descuadre(hasta.apertura), { ambito } = tras[hasta.apertura];
      if (!mal) {
        const tachadas = personas.length - inscritas.length;
        return (sinSaber ? avisa : cumple)(veces(inscritas.length, 'cuenta cotejada al abrirse la Votación, con el vínculo de su último cotejo',
          'cuentas cotejadas al abrirse la Votación, cada una con el vínculo de su último cotejo y una vez')
          + (ambito === TODA_LA_ORGANIZACION ? ', y no falta ninguna: el ámbito es toda la organización'
            : `, y no falta ninguna de las que alcanza el ámbito que declaró el comicio («${recorte(ambito)}»)`)
          + (tachadas ? `; y ${veces(tachadas, 'fila tachada', 'filas tachadas')} por un olvido, con su raya` : '')
          + (sinSaber ? `; pero de ${veces(sinSaber, 'cuenta cotejada que no está en el censo no se sabe si la', 'cuentas cotejadas que no están en el censo no se sabe si las')} `
            + 'alcanzaba: varios olvidos tacharon un nombre en el ámbito o en su vínculo' : ''));
      }
      // Sin el sello, que publica el libro, la hora no basta: con el día de la
      // DEMO movido atrás, un acta firmada con el censo ya congelado va fechada
      // antes de la apertura. Si el censo es el que daban las actas hasta una
      // anterior, eso lo explica, o que alguien no las recogiera: se avisa.
      let ultima = hasta.apertura, otro = mal;
      while (!libro && otro && otro.desde > actasDelCalendario[0].ordinal) otro = descuadre(ultima = otro.desde - 1);
      if (otro) return falla(mal.porque);
      const siguientes = hasta.apertura - ultima;
      return avisa(`${mal.porque}. El censo es el que daba el registro hasta el acta ${ultima}: `
        + `${siguientes === 1 ? 'la siguiente' : `las ${conMillares(siguientes)} siguientes`}, `
        + `también de antes de la apertura (${enUTC(abre)}), ${siguientes === 1 ? 'se firmó' : 'se firmaron'} después, con el día de la DEMO movido atrás, `
        + `o el censo no ${siguientes === 1 ? 'la recoge' : 'las recoge'}`);
    });
    const tachadas = personas.filter((p) => p.nombre === IDENTIDAD_OLVIDADA).map((p) => p.id), conActa = [...olvidoDe.keys()];
    const sinActa = tachadas.filter((n) => !conActa.includes(n)), sinTachar = conActa.filter((n) => !tachadas.includes(n));
    delCenso('Cada fila tachada, con su olvido', () => {
      if (!registro) return sinComprobar('falta el registro, que anota los olvidos');
      if (sinActa.length) return falla(`${filasCon(sinActa)} ${sinActa.length === 1 ? 'lleva' : 'llevan'} la identidad olvidada sin un acta del olvido de su número`);
      if (sinTachar.length) {
        return falla(`el registro anota el olvido ${sinTachar.length === 1 ? 'del número' : 'de los números'} ${sinTachar.join(', ')}, y ${filasCon(sinTachar)} `
          + `${sinTachar.length === 1 ? 'conserva' : 'conservan'} un nombre`);
      }
      return cumple(tachadas.length ? `${filasCon(tachadas)}, con el acta del olvido de su número` : 'ninguna fila tachada, ni ningún olvido con un número de este censo');
    });
    delCenso('El censo da su huella', () => {
      if (!libro) return sinComprobar(`su huella es ${censo.huella}; falta el libro, que cita la del congelado`);
      if (censo.huella === huellaDelCenso) return cumple(`la del censo congelado, que cita el libro: ${censo.huella}`);
      if (!registro) return sinComprobar(`da ${censo.huella}, y no la del congelado; falta el registro, que anota los olvidos`);
      const enVinculos = inscritas.filter((p) => p.vinculo.includes(IDENTIDAD_OLVIDADA)).length;
      const rastro = [tachadas.length && filasCon(tachadas), enVinculos && `un nombre en ${veces(enVinculos, 'vínculo', 'vínculos')}`].filter(Boolean).join(' y ');
      const porque = !olvidos.some((o) => o.ordinal > hasta.apertura) ? 'sin ningún olvido desde la apertura que lo explique'
        : !rastro ? 'y no lleva el rastro de ningún olvido: ninguna identidad olvidada, ni en una fila ni en un vínculo'
          : sinActa.length || sinTachar.length ? 'y sus filas tachadas no son las de las actas del olvido'
            : personas.some((p, k) => p.id !== String(k + 1)) ? 'y sus números no van de uno en uno: un olvido no mueve ninguno' : null;
      return porque ? falla(`da ${censo.huella}, y ${queCita(huellaDelCenso)}, ${porque}`)
        : avisa(`ya no da la del congelado: lleva lo que tacha un olvido (${rastro}), y su numeración ya no se rehace`);
    });
    // El número de cada cual sale del censo congelado, que es el que cita el
    // libro o, sin él, el que no lleva ningún nombre tachado.
    delCenso('Cada persona, con su número', () => {
      if (huellaDelCenso ? censo.huella !== huellaDelCenso : personas.some((p) => p.escritas.join().includes(IDENTIDAD_OLVIDADA))) {
        return malNumerada(censo.filas, 'su número en «ID»') ?? sinComprobar('ya no es el censo congelado, de cuyos nombres sale cada número');
      }
      const porNombre = [...personas].sort((a, b) => ordenPorCodigo(a.nombre, b.nombre));
      const alfabetico = ['"ID","Nombre y apellidos","Vínculo"', ...porNombre.map((p, k) => [String(k + 1), ...p.escritas.slice(1)].map(escrita).join(','))].join('\n');
      let a = parseInt(sha256(alfabetico).slice(0, 8), 16);
      const puestos = barajado(porNombre.length, () => { a = (a * 1664525 + 1013904223) % 4294967296; return a / 4294967296; });
      const mal = personas.filter((p, k) => p.id !== String(k + 1) || porNombre[puestos[k] - 1] !== p);
      if (mal.length) return falla(`${veces(mal.length, 'número no sale', 'números no salen')} del barajado del censo alfabético: ${primeros(mal.map((p) => p.id))}`);
      return cumple(`${personas.length === 1 ? 'el único sale' : `los ${conMillares(personas.length)} salen`} del barajado del censo alfabético`);
    });
  }

  // — El reparto, rehecho.
  grupo('Sorteo')('Cada emparejamiento sale del sorteo', () => (!libro || !lista || !registro ? sinComprobar(loQueFalta('libro', 'lista', 'registro'))
    : rehacerElReparto(filas, contribuciones, conNumero, { semilla, huellaDeLaLista, m: cifra(dice('cadencia')?.[0] ?? 0) }, esPrimera)));

  // — Referentes: la clasificación, la participación y la visibilidad.
  if (referentes) {
    const deReferentes = grupo('Referentes');
    // Los votos y las visualizaciones de cada contribución, del libro.
    const recuento = new Map(contribuciones.map((c) => [c.id, { f: 0, c: 0, vis: 0 }])), parDelDuelo = new Map();
    for (const f of filas) {
      if (f.tipo === 'emparejamiento') {
        parDelDuelo.set(f.par, f.contendientes);
        for (const c of f.contendientes) if (recuento.has(c)) recuento.get(c).vis++;
      } else if (f.tipo === 'voto') {
        const par = parDelDuelo.get(f.par), pierde = par?.find((c) => c !== f.gana);
        if (par?.includes(f.gana) && pierde && recuento.has(f.gana) && recuento.has(pierde)) { recuento.get(f.gana).f++; recuento.get(pierde).c++; }
      }
    }
    deReferentes('La clasificación sale del libro', () => {
      if (!libro || !lista) return malNumerada(referentes.filas, 'su puesto en «#»') ?? sinComprobar(loQueFalta('libro', 'lista'));
      const clasificadas = vivas.map((c) => ({ ...c, ...recuento.get(c.id), f: recuento.get(c.id).f + 1, c: recuento.get(c.id).c + 1 }))
        .sort((x, y) => y.f * x.c - x.f * y.c || Number(x.id) - Number(y.id));
      const cuarto = clasificadas.length ? Math.max(1, Math.floor(clasificadas.length / 4)) : 0;
      const esperadas = clasificadas.slice(0, cuarto).map((c, k) => [String(k + 1), dosDecimales(c.f / c.c), conMillares(c.vis), c.id, c.escrito, c.firma]), publicadas = referentes.filas;
      if (publicadas.length !== cuarto) return falla(`publica ${conMillares(publicadas.length)}, y del libro ${cuarto === 1 ? 'sale' : 'salen'} ${conMillares(cuarto)}`);
      // Del puesto que no cuadra, la primera columna que difiere, con lo que
      // publica y lo que sale del libro: si es la firma o el texto, el puesto,
      // «Pts» y «Vis» serían los mismos en los dos, y no dirían qué falla.
      // Dos textos largos que difieren al final se recortarían iguales: los dos
      // se citan desde poco antes del primer carácter en que difieren.
      for (const [k, esperada] of esperadas.entries()) {
        const j = esperada.findIndex((e, i) => e !== publicadas[k][i]);
        if (j < 0) continue;
        const [publica, sale] = [[...(publicadas[k][j] ?? '')], [...esperada[j]]], iguales = publica.findIndex((x, i) => x !== sale[i]);
        const desde = Math.max(0, (iguales < 0 ? publica.length : iguales) - 20), celda = (t) => `«${desde > 0 ? '…' : ''}${recorte(t.slice(desde).join(''))}»`;
        return falla(`el puesto ${k + 1} no es el que sale del libro: su «${COLUMNAS.referentes[j]}» es ${celda(publica)}, y del libro sale ${celda(sale)}`);
      }
      return cumple(`el primer cuarto de la clasificación: ${veces(cuarto, 'referente', 'referentes')} de ${clasificadas.length}, con su «Pts» y su «Vis»`);
    });
    // Su cabecera son sus cuatro frases, en su orden, y ninguna más.
    const [p, u, cv, vi] = ['participacion', 'umbral', 'conVoto', 'visibilidad'].map((k, i) => EN_REFERENTES[k].exec(referentes.cabecera[i] ?? ''));
    const conVoto = !cv ? null : cv[1] === 'ninguna' ? [] : cv[1].split(', ');
    deReferentes('La participación sale del libro', () => {
      if (!p || !u || !cv || !vi || referentes.cabecera.length !== 4) return falla('la cabecera no son sus cuatro frases, en su orden y sin más: su participación, '
        + 'su umbral, quiénes tenían voto y su visibilidad');
      const votaron = new Set(filas.filter((f) => f.tipo === 'voto').map((f) => f.votante));
      // Sin el libro, los votantes son los que dice la cabecera, y de ellos han
      // de salir igual su porcentaje y su veredicto.
      const votantes = libro ? conVoto.filter((n) => votaron.has(n)).length : Number(p[1].replace(/\./g, '')), verificados = conVoto.length, umbral = entero(u[1]);
      const pct = verificados > 0 ? Math.floor(votantes * 100 / verificados) : 0, alcanza = verificados > 0 ? votantes * 100 >= umbral * verificados : umbral <= 0;
      const visto = `${conMillares(votantes)} de ${veces(verificados, 'cuenta', 'cuentas')} con voto ${votantes === 1 ? 'votó' : 'votaron'}, el ${pct} %: `
        + `${alcanza ? 'alcanza' : 'no alcanza'} el umbral del ${umbral} %`;
      const cuadra = cifra(p[1]) === votantes && cifra(p[2]) === verificados && entero(p[3]) === pct && (u[2] === 'que la participación alcanza') === alcanza;
      if (!cuadra) return falla(`${visto}; la cabecera dice ${p[1]} de ${p[2]}, el ${p[3]} %, ${u[2]}`);
      return libro ? cumple(visto) : sinComprobar(`${visto}; falta el libro, que dice quién votó`);
    });
    // El umbral es el de su configuración al abrirse la Votación, que lo fija.
    deReferentes('El umbral, el de su configuración', () => {
      if (!u) return falla('la cabecera no dice su umbral');
      if (!registro) return sinComprobar('falta el registro, que lleva la configuración y cada cambio suyo');
      return conLaConfiguracion('umbral', entero(u[1]), 'Referentes');
    });
    // Y las cuentas con voto, por su número del censo, de menor a mayor y una
    // vez, son las que lo tenían al cerrarse la votación, cuando se guarda la
    // participación. Son las del censo con la cuenta activada y un rol de la
    // casa en las actas que contaba el sello del cierre, salvo la identidad
    // olvidada, y entre ellas está cada votante del libro. Si falta una,
    // también falla: el personal del servicio no tiene voto, pero nadie es
    // Técnico en otra casa con la cuenta activada en esta, como explica
    // `funcionamiento.md`.
    deReferentes('Las cuentas con voto, las del registro', () => {
      if (!conVoto) return falla('la cabecera no dice quiénes tenían voto');
      if (conVoto.some((n, k) => !(entero(n) > (k ? entero(conVoto[k - 1]) : 0)))) return falla(`«${recorte(cv[1])}» no va de menor a mayor, `
        + 'cada número una vez y escrito como el del censo');
      if (nombreDe) {
        const ajeno = conVoto.find((n) => !nombreDe.has(n));
        if (ajeno !== undefined) return falla(`el número ${ajeno} no es de nadie en el censo`);
        const tachado = conVoto.find((n) => nombreDe.get(n) === IDENTIDAD_OLVIDADA);
        if (tachado !== undefined) return falla(`el número ${tachado} es una fila tachada por un olvido, que se lleva su voto`);
      }
      const figuran = new Set(conVoto), sinVoto = filas.find((f) => f.tipo === 'voto' && !figuran.has(f.votante));
      if (sinVoto) return falla(`el número ${sinVoto.votante} votó y no figura entre ellas`);
      const activada = (n) => activadaEn(personaDe(n)) <= hasta.cierre;
      const delServicio = (n) => !DE_LA_CASA.includes((cuenta(personaDe(n), hasta.cierre) ?? NUEVA).rol);
      if (nombreDe && registro) {
        const sinActivar = conVoto.find((n) => !activada(n));
        if (sinActivar !== undefined) {
          return falla(`el número ${sinActivar} no tenía su cuenta activada en las ${veces(hasta.cierre, 'acta', 'actas')} que llevaba el registro al cerrarse la votación`);
        }
        // Sin el libro, que da el sello, no se sabe qué actas van tras el cierre: un
        // cargo de después, con el día de la DEMO movido atrás, lleva una hora anterior.
        const tecnico = libro && conVoto.find(delServicio);
        if (tecnico !== undefined) return falla(`el número ${tecnico} tenía un rol del servicio al cerrarse la votación, y el servicio no vota`);
      }
      const falta = [!censo && 'el censo, que dice de quién es cada número', !registro && 'el registro, que dice qué cuenta estaba activada',
        !libro && 'el libro, que dice quién votó'].filter(Boolean);
      if (falta.length) return sinComprobar(`${veces(conVoto.length, 'cuenta', 'cuentas')}, de menor a mayor; ${falta.length === 1 ? 'falta' : 'faltan'} ${falta.join('; ')}`);
      const fuera = censo.filas.map((f) => f[0]).filter((n) => nombreDe.get(n) !== IDENTIDAD_OLVIDADA && !figuran.has(n) && activada(n) && !delServicio(n));
      if (fuera.length) {
        return falla(`${veces(fuera.length, 'número del censo tenía', 'números del censo tenían')} su cuenta activada y un rol de la casa al cerrarse la votación, `
          + `y no ${fuera.length === 1 ? 'figura' : 'figuran'}: ${primeros(fuera)}`);
      }
      return cumple(`${veces(conVoto.length, 'cuenta', 'cuentas')}: las del censo con su cuenta activada y un rol de la casa en las ${veces(hasta.cierre, 'acta', 'actas')} `
        + 'que llevaba el registro al cerrarse la votación, y entre ellas cada votante');
    });
    // Y el índice de libertad de expresión (§9.3.4), de las visualizaciones de
    // todas las vigentes: el suelo del 95 %, que aparta una de cada veinte, las
    // menos vistas; cuántas aparta, y el mínimo.
    deReferentes('La visibilidad sale del libro', () => {
      if (!vi) return falla('la cabecera no dice su visibilidad');
      if (!libro || !lista) return sinComprobar(loQueFalta('libro', 'lista'));
      const vistas = vivas.map((c) => recuento.get(c.id).vis).sort((a, b) => a - b), apartadas = Math.floor(vistas.length / 20);
      const sale = [vistas.length, vistas[apartadas] ?? 0, apartadas, vistas[0] ?? 0];
      const visto = `el 95 % de ${veces(sale[0], 'vigente ha', 'vigentes han')} recibido al menos ${veces(sale[1], 'visualización', 'visualizaciones')}, `
        + `con ${veces(apartadas, 'apartada', 'apartadas')}, y la menos vista, ${veces(sale[3], 'visualización', 'visualizaciones')}`;
      return sale.every((x, k) => cifra(vi[k + 1]) === x) ? cumple(visto) : falla(`${visto}; la cabecera dice ${vi[1]}, ${vi[2]}, ${vi[3]} y ${vi[4]}`);
    });
  }

  // — La lista congelada que se descarga mientras se vota: sus hojas, de menor
  // a mayor y cada una con su puesto, sin repetirse; su huella, la de la
  // congelación, que cita el libro; y las mismas hojas que Contribuciones.
  if (congelada) {
    const deLaCongelada = grupo('Lista congelada'), suyas = congelada.filas.map((f) => f[1] ?? ''), ordenadas = [...suyas].sort();
    deLaCongelada('Sus hojas, en su orden', () => {
      const mala = congelada.filas.findIndex((f, k) => f[0] !== String(k + 1) || !esHuella(suyas[k]) || (k > 0 && suyas[k] <= suyas[k - 1]));
      if (mala >= 0) return falla(`no es una lista de hojas distintas, de menor a mayor y cada una con su puesto: falla en la fila ${mala + 1}`);
      return cumple(veces(suyas.length, 'hoja, con su puesto', 'hojas, de menor a mayor y cada una con su puesto'));
    });
    deLaCongelada('Da la huella de la congelación', () => {
      if (!libro) return sinComprobar(`su huella es ${congelada.huella}; falta el libro, que la cita`);
      return congelada.huella === huellaDeLaLista ? cumple(`la que cita el libro: ${congelada.huella}`) : falla(`da ${congelada.huella}, y ${queCita(huellaDeLaLista)}`);
    });
    deLaCongelada('Las hojas de Contribuciones', () => {
      if (!lista) return sinComprobar('falta Contribuciones');
      const lasOtras = contribuciones.map((c) => c.hoja).sort();
      if (lasOtras.join() === ordenadas.join()) return cumple(['ninguna', 'la única, y ninguna más'][ordenadas.length] ?? `las ${conMillares(ordenadas.length)}, ni una más ni una menos`);
      // Las que lleva uno y no el otro, por su fila: la que cambió, la que
      // sobra o la que falta.
      const sueltas = [['Contribuciones', contribuciones.filter((c) => !suyas.includes(c.hoja)).map((c) => c.id)],
        ['la lista congelada', congelada.filas.filter((f) => !lasOtras.includes(f[1])).map((f) => f[0])]]
        .filter(([, ids]) => ids.length).map(([donde, ids]) => `solo en ${donde}, ${filasCon(ids)}`).join('; ');
      return falla(`Contribuciones da ${veces(lasOtras.length, 'hoja', 'hojas')}, y no son las mismas${sueltas && `: ${sueltas}`}`);
    });
  }

  // — Los comprobantes de cada cual, ante lo publicado: el libro le atribuye
  // lo que vio y nada más, acaba como lo anotó al cierre, la lista lleva lo
  // que firmó, a su nombre, y el registro sigue como lo vio. Su número es
  // el que firma las filas que guardó (su acuse y sus justificantes): lo dan
  // sus eslabones, sin preguntar por su nombre; si no guardó ninguna, es el de
  // su nombre en el censo. Que el censo le dé otro, o ninguno, falla aparte: lo
  // demás se comprueba igual, con el de sus filas. Quien solo guardó testigos
  // no lo necesita, y puede no estar en el censo: convocó o cotejó en un
  // comicio cuyo ámbito no lo alcanza.
  for (const c of comprobantes) {
    const suyos = grupo(`Comprobantes de ${c.persona}`), { acuse, justificantes, testigo, hoja, registro: anotado } = c;
    if (c.antes) {
      suyos('De qué comicio son', () => cumple(`«${c.fichero}»: de «${c.comicio}», de «${c.casa}», `
        + (c.antes.tachado ? 'como se llamaban antes de que un olvido tachara un nombre'
          : c.antes.hasta ? `como los llamaba el registro hasta su acta ${c.antes.hasta}` : `como los llama hoy el registro${libro ? ', aunque el libro diga otra cosa' : ''}`)));
    }
    const deUnDuelo = filas.filter((f) => f.tipo === 'emparejamiento' || f.tipo === 'voto');
    const laFila = (g) => deUnDuelo.find((f) => Number(f.id) === g.fila && f.eslabon === g.eslabon);
    const guardadas = [...(acuse ? [acuse] : []), ...(justificantes?.filas ?? [])];
    const porEslabones = [...new Set(guardadas.map(laFila).filter(Boolean).map((f) => f.votante))];
    const suyo = porEslabones.length === 1 ? porEslabones[0] : null, porNombre = censo?.filas.find((f) => leida(f[1] ?? '') === c.persona)?.[0] ?? null;
    const numero = suyo ?? porNombre, suyas = deUnDuelo.filter((f) => f.votante === numero);
    if (!censo || porNombre || guardadas.length || hoja) {
      suyos('Su número del censo', () => {
        if (!censo) return sinComprobar(`falta el censo, que lo da${suyo ? `; las filas que guardó las firma el ${suyo}` : ''}`);
        if (!porNombre) {
          return falla(`«${c.persona}» no está en el censo publicado`
            + (suyo ? `; las filas que guardó las firma el ${suyo}, ${nombreDe.has(suyo) ? `que el censo da a «${nombreDe.get(suyo)}»` : 'que tampoco está'}` : ''));
        }
        if (porEslabones.length && suyo !== porNombre) {
          return falla(`el censo da a ${c.persona} el ${porNombre}, y las filas que guardó las firma ${suyo ? `el ${suyo}` : `más de un número: ${porEslabones.join(', ')}`}`);
        }
        return cumple(`«${c.fichero}»: ${c.persona} es el ${porNombre} del censo${suyo ? ', el que firma las filas que guardó' : ''}`);
      });
    }
    const sinNumero = !numero && sinComprobar(censo ? 'sin su número del censo' : 'falta el censo, que da su número');
    const sinSusFilas = libro ? sinNumero : sinComprobar('falta el libro de Comparaciones');
    if (acuse) {
      suyos('Su acuse, en su fila', () => sinSusFilas || (suyas.includes(laFila(acuse)) && laFila(acuse).tipo === 'voto'
        ? cumple(`la ${acuse.fila}, un voto suyo, lleva el eslabón que guardó al votar`)
        : falla(`la fila ${acuse.fila} no es un voto suyo con el eslabón ${acuse.eslabon.slice(0, 16)}…`)));
    }
    if (justificantes) {
      suyos('Sus filas, como las vio', () => {
        if (sinSusFilas) return sinSusFilas;
        const { previas } = justificantes, vistas = new Set(justificantes.filas.map((x) => x.fila)), primera = Math.min(...vistas), ultima = Math.max(...vistas);
        const antes = suyas.filter((f) => Number(f.id) < primera).length, sinVer = suyas.filter((f) => Number(f.id) > primera && !vistas.has(Number(f.id)));
        const cambiadas = justificantes.filas.filter((x) => !suyas.includes(laFila(x)) || laFila(x).accion !== x.accion).length;
        const deMas = Math.max(0, antes - previas) + sinVer.length, tocadas = cambiadas + Math.max(0, previas - antes);
        if (!deMas && !tocadas) {
          return cumple(`el libro le atribuye ${justificantes.filas.length === 1 ? 'la única' : `las ${conMillares(justificantes.filas.length)}`} que vio`
            + `${previas ? `, más ${conMillares(previas)} de antes,` : ''} con lo que vio en ${justificantes.filas.length === 1 ? 'ella' : 'cada una'}, y ninguna más`);
        }
        // Si todas van tras la última que guardó, puede que se descargaran antes
        // de sus últimos votos: se dice, sin cambiar el veredicto.
        const despues = deMas === sinVer.length && sinVer.every((f) => Number(f.id) > ultima), una = deMas === 1;
        return falla([deMas && `le atribuye ${veces(deMas, 'fila', 'filas')} que no vio` + (despues ? `, ${una ? 'posterior' : 'todas posteriores'} a la última que guardó `
          + `(unos comprobantes descargados antes no ${una ? 'la llevan' : 'las llevan'})` : ''),
        tocadas && `${veces(tocadas, 'fila ya no está como la vio', 'filas ya no están como las vio')}`].filter(Boolean).join('; '));
      });
    }
    if (testigo) {
      suyos('El libro acaba en su testigo', () => {
        if (!libro) return sinSusFilas;
        const alConcluir = veces(testigo.filas, 'fila', 'filas');
        if (filas.length !== testigo.filas) return falla(`al concluir tenía ${alConcluir}, y el libro tiene ${conMillares(filas.length)}`);
        return (filas.at(-1)?.eslabon ?? '') === testigo.eslabon ? cumple(`${alConcluir} al cerrarse la votación, como ahora`)
          : falla(`al concluir acababa en el eslabón ${testigo.eslabon.slice(0, 16)}…, y el libro acaba en otro`);
      });
    }
    if (hoja) {
      // Firmar otra vez cambia la hoja, y retirar la contribución la quita:
      // unos comprobantes sin nada de la Votación pueden llevar una de antes.
      // Se dice, sin cambiar el veredicto.
      const deAntes = guardadas.length || testigo ? '' : ' (unos comprobantes descargados antes de volver a firmarla, o de retirarla, llevan otra)';
      suyos('Su hoja, como la firmó', () => {
        if (!lista) return sinComprobar('falta Contribuciones');
        if (sinNumero) return sinNumero;
        // Con la sal que guardó, tal como lo firmó; con otra o sin ninguna, con
        // un nombre tachado y nada más.
        const suya = vivas.find((x) => x.hoja === hoja.hoja && x.firma === numero && (x.sal === hoja.sal ? x.texto === hoja.texto : tachadoDe(hoja.texto, x.texto)));
        return suya ? cumple(`la ${suya.id}, a su nombre, ${suya.sal === hoja.sal ? 'con su sal y su texto' : 'con su texto tachado por un olvido'}`)
          : falla(`la lista no lleva su hoja a su nombre con lo que firmó${deAntes}`);
      });
      // Y en la lista congelada, si se le da: la que buscó en la Votación.
      if (congelada) {
        suyos('Su hoja, en la lista congelada', () => (congelada.filas.some((f) => f[1] === hoja.hoja) ? cumple('la lleva, sin su texto ni su firma')
          : falla(`la lista congelada no lleva su hoja${deAntes}`)));
      }
    }
    // Su testigo del registro: el acta de su número lleva el eslabón que
    // anotó. Lo de después, el registro lo sigue añadiendo.
    if (anotado) {
      suyos('El registro, igual que lo anotó su dispositivo', () => {
        if (!registro) return sinComprobar('falta el registro administrativo');
        if (actas.length < anotado.actas) return falla(`anotó ${veces(anotado.actas, 'acta', 'actas')}, y el registro tiene ${conMillares(actas.length)}`);
        if (!pasaPor(anotado)) return falla(`el acta ${anotado.actas} ya no lleva el eslabón que anotó: se cambió algo de antes`);
        return cumple(`el acta ${anotado.actas} lleva el eslabón que anotó su dispositivo`
          + (actas.length > anotado.actas ? `, y tras ella hay ${veces(actas.length - anotado.actas, 'acta', 'actas')}` : ''));
      });
    }
  }

  // — Lo anotado aparte. Cada huella, la de un documento leído, la del registro
  // con menos actas o una que citan: la de la lista y la del censo congelados,
  // que lleva el libro; el compromiso de la semilla, en el registro, y la del
  // libro publicada al cierre. De esas, lo que dice la regla que las rehace. La
  // que no es ninguna falla solo con los cinco: puede ser la del que falta.
  const anotado = grupo('Documentos'), deLaSemilla = actas.find((a) => ACTA_DE_LA_SEMILLA.test(a.accion));
  const citadas = [
    [huellaDeLaLista, 'la huella de la lista congelada, que cita el libro', 'Contribuciones', 'La lista da su huella'],
    [huellaDelCenso, 'la huella del censo congelado, que cita el libro', 'Censo', 'El censo da su huella'],
    [dice('compromiso')?.[3] ?? ACTA_DE_LA_SEMILLA.exec(deLaSemilla?.accion)?.[1],
      `el compromiso de la semilla, que firmó el acta ${dice('compromiso')?.[0] ?? deLaSemilla?.ordinal} del registro`, 'Semilla', 'La semilla se fijó al convocar'],
    [dice('publicada')?.[0], 'la huella del libro publicada al cierre', 'Libro de Comparaciones', 'Lo que cambió tras el cierre']
  ];
  for (const h of huellasAnotadas) {
    anotado(`La huella anotada ${h.slice(0, 16)}…`, () => {
      const de = Object.values(documentos).find((d) => d.huella === h), [, que, suGrupo, suRegla] = citadas.find(([x]) => x === h) ?? [];
      // La de un documento leído basta; si además la citan, se dice.
      if (de) return cumple(`es la ${`de ${NOMBRES[de.tipo]}`.replace(/^de el /, 'del ')}, «${de.fichero}»${que ? `, y ${que}` : ''}`);
      const actasDeEntonces = que ? 0 : actasConLaHuella(registro, h);
      if (actasDeEntonces) return cumple(`es la del registro administrativo cuando llevaba ${veces(actasDeEntonces, 'acta', 'actas')}; las demás se añadieron después`);
      if (!que && !CINCO.every((t) => documentos[t])) return sinComprobar(`no es la de ningún documento leído, y ${loQueFalta(...CINCO)}`);
      if (!que) return falla('no es la de ningún documento leído, ni ninguna de las que citan');
      const estado = informe.find((c) => c.grupo === suGrupo && c.regla === suRegla)?.estado ?? 'sin comprobar';
      return { estado, detalle: `es ${que}: ${{ cumple: 'la dan los documentos', falla: 'los documentos no la dan',
        aviso: 'los documentos ya no la rehacen' }[estado] ?? 'falta con qué rehacerla'} («${suGrupo}: ${suRegla}»)` };
    });
  }
  // Y cada testigo: el libro o el registro pasan por él, si la fila o el acta
  // de su número lleva su eslabón. Lo de después se añadió luego.
  for (const { de, n, eslabon } of testigos) {
    const delLibro = de === 'libro', cadena = delLibro ? filas : actas, [una, varias, la] = delLibro ? ['fila', 'filas', 'la fila'] : ['acta', 'actas', 'el acta'];
    anotado(`El testigo ${delLibro ? 'del libro' : 'del registro'} ${n}:${eslabon.slice(0, 16)}…`, () => {
      if (!documentos[de]) return sinComprobar(`falta ${NOMBRES[de]}`);
      if (cadena.length < n) return falla(`anotó ${veces(n, una, varias)}, y ${delLibro ? 'el libro' : 'el registro'} tiene ${conMillares(cadena.length)}`);
      if (cadena[n - 1].eslabon !== eslabon) return falla(`${la} ${n} ya no lleva ese eslabón: se cambió algo de antes`);
      return cumple(`${la} ${n} lleva ese eslabón, y ${cadena.length > n ? `tras ella hay ${veces(cadena.length - n, una, varias)}` : 'es la última'}`);
    });
  }
  // Cada grupo, entero, donde aparece por primera vez: algunas comprobaciones
  // se anotan después de otras de su grupo, como los sellos del registro o las
  // huellas anotadas, y el informe las reúne. Dentro de cada grupo, en el orden
  // en que se anotaron.
  const grupos = [...new Set(informe.map((c) => c.grupo))];
  return grupos.flatMap((g) => informe.filter((c) => c.grupo === g));
}

// La lista de 1 a n, barajada: cada puesto, desde el último, se cambia por uno
// al azar de los que van hasta él.
function barajado(n, azar) {
  const puestos = Array.from({ length: n }, (_, k) => k + 1);
  for (let p = n - 1; p >= 1; p--) {
    const j = Math.floor(azar() * (p + 1));
    [puestos[p], puestos[j]] = [puestos[j], puestos[p]];
  }
  return puestos;
}

// El orden del censo alfabético: carácter a carácter, por su punto de código.
function ordenPorCodigo(a, b) {
  const [x, y] = [a, b].map((texto) => [...texto].map((c) => c.codePointAt(0))), k = x.findIndex((c, i) => c !== y[i]);
  return k < 0 ? x.length - y.length : x[k] - (y[k] ?? -1);
}

// «Pts»: el decimal más corto del número, a dos decimales con las mitades
// hacia arriba, con coma y con punto de millares desde las cinco cifras.
function dosDecimales(x) {
  const [ent, dec = ''] = String(x).split('.');
  const tres = (dec + '000').slice(0, 3);
  const n = BigInt(ent + tres.slice(0, 2)) + (Number(tres[2]) >= 5 ? 1n : 0n);
  const t = n.toString().padStart(3, '0'), e = t.slice(0, -2);
  return `${e.length >= 5 ? e.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : e},${t.slice(-2)}`;
}

// Una extracción: los trece primeros dígitos del SHA-256, divididos por 2^52.
const extraccion = (texto) => parseInt(sha256(texto).slice(0, 13), 16) / 2 ** 52;

// ---------------------------------------------------------------------------
// El reparto, rehecho fila a fila («El sorteo, paso a paso»).
//
// Cada emparejamiento se sortea con el flujo de su votante, el bombo de ese
// instante (las vigentes, sin las suyas) y los pesos de los primeros ⌊v/m⌋·m
// votos que cuentan, y ha de dar la fila del libro. Un olvido anuló filas cuyo
// contenido ya no está: hasta su acta cuentan como lo que eran, y de cada voto
// anulado se prueban los dos sentidos cuando entra en unos pesos. Cada olvido
// se ejerce tras la fila del libro que cita su acta. Es una búsqueda en
// profundidad: cada rama sigue hasta la primera fila que no sale, y basta una
// que llegue al final.
const LIMITE_DE_SORTEOS = 3_000_000;

function sortearPar(pesos, yaJuzgado, azar) {
  if (pesos.length < 2) return null;
  const total = pesos.reduce((s, w) => s + w, 0);
  const extraer = (excluido = -1) => {
    const disponible = excluido < 0 ? total : total - pesos[excluido];
    if (!(disponible > 0)) return -1;
    let r = azar() * disponible;
    for (let i = 0; i < pesos.length; i++) {
      if (i === excluido) continue;
      r -= pesos[i];
      if (r <= 0) return i;
    }
    for (let i = pesos.length - 1; i >= 0; i--) if (i !== excluido) return i;
    return -1;
  };
  const lado = (i, j) => (azar() < 0.5 ? [i, j] : [j, i]);
  for (let intento = 0; intento < 100; intento++) {
    const i = extraer();
    if (i < 0) continue;
    const j = extraer(i);
    if (j < 0) continue;
    if (!yaJuzgado(i, j)) return lado(i, j);
  }
  const libres = [];
  let pesoLibre = 0;
  for (let i = 0; i < pesos.length; i++) {
    for (let j = i + 1; j < pesos.length; j++) {
      if (yaJuzgado(i, j)) continue;
      const w = pesos[i] * pesos[j] * (1 / (total - pesos[i]) + 1 / (total - pesos[j]));
      pesoLibre += w;
      libres.push([i, j, w]);
    }
  }
  if (!libres.length) return null;
  let restante = azar() * pesoLibre;
  for (const [i, j, w] of libres) {
    restante -= w;
    if (restante <= 0) return lado(i, j);
  }
  const [i, j] = libres[libres.length - 1];
  return lado(i, j);
}

function rehacerElReparto(filas, contribuciones, olvidos, { semilla, huellaDeLaLista, m }, esPrimera) {
  if (!semilla || !huellaDeLaLista || !(m >= 1)) return falla('el libro no dice su semilla, la huella de su lista o su cadencia');
  // Las contribuciones, por su número público: el orden del bombo.
  const lista = [...contribuciones].sort((a, b) => Number(a.id) - Number(b.id));
  const ids = lista.map((c) => c.id), n = ids.length, indice = new Map(ids.map((id, i) => [id, i]));
  const autor = lista.map((c) => c.firma);
  // La que retiró cada olvido: la que firma su número.
  const retiradaPor = lista.map((c) => (c.texto === TEXTO_RETIRADO ? c.firma : null));
  const olvidados = olvidos.map((o) => ({ numero: o.numero, fila: entero(o.fila) }));
  const clave = (i, j) => (i < j ? i * n + j : j * n + i);
  // Las extracciones de cada flujo, una vez: son las mismas en cada rama.
  const flujos = new Map();
  const extraer = (votante, k) => {
    let flujo = flujos.get(votante);
    if (!flujo) flujos.set(votante, (flujo = []));
    return (flujo[k] ??= extraccion(`sorteo:${semilla}:${huellaDeLaLista}:${votante}:${k}`));
  };

  // El estado de una rama: los olvidos ya ejercidos, lo gastado de cada flujo,
  // los pares servidos a cada cual, el de cada duelo sin votar, los votos (el de
  // un voto anulado, sin sentido hasta que entra en unos pesos) y los pesos del
  // corte, contados hasta `hasta`. Una rama no toca los pares ni los votos que
  // recibe, sino que los sustituye: copiarla no los copia, y tras varios olvidos
  // se abren miles.
  const clonar = (e) => ({ ...e, ejercidos: new Set(e.ejercidos), gastadas: new Map(e.gastadas), servidos: new Map(e.servidos),
    parDe: new Map(e.parDe), votos: e.votos.slice(), f: e.f.slice(), c: e.c.slice() });
  const ejercer = (e, numero) => {
    e.ejercidos.add(numero);
    e.cuentan = e.votos.filter((v) => !e.ejercidos.has(v.votante)).length;
    e.corte = 0;
    e.hasta = 0;
    e.f.fill(0);
    e.c.fill(0);
  };
  let sorteos = 0, agotado = false, masLejos = null;
  const noSale = (r, e, sale) => {
    if (!masLejos || r > masLejos.r) masLejos = { r, sale, rehechos: e.rehechos };
    return false;
  };
  // Cada rama, sobre su copia; la última, sobre el estado de quien decide.
  const ramas = (e, r, cambios) => cambios.some((cambio, k) => {
    if (agotado) return false;
    const rama = k === cambios.length - 1 ? e : clonar(e);
    cambio(rama);
    return seguir(rama, r);
  });

  function seguir(e, r) {
    for (; r < filas.length; r++) {
      const fila = filas[r];
      if (fila.tipo === 'ilegible') continue;
      // Los olvidos que su acta pone antes de esta fila, ya ejercidos: cada uno
      // dice tras qué fila del libro se ejerció.
      if (e.decididos < r) {
        for (const o of olvidados) if (o.fila < fila.orden && !e.ejercidos.has(o.numero)) ejercer(e, o.numero);
        e.decididos = r;
      }
      if (fila.tipo === 'emparejamiento' || (fila.tipo === 'anulada' && esPrimera(fila))) {
        // Quien ya se fue no recibe duelos.
        if (e.ejercidos.has(fila.votante)) return noSale(r, e, 'un duelo para quien ya se había ido');
        // Los pesos: los primeros ⌊v/m⌋·m votos que cuentan.
        const corte = Math.floor(e.cuentan / m) * m;
        while (e.corte < corte) {
          const v = e.votos[e.hasta];
          if (e.ejercidos.has(v.votante)) { e.hasta++; continue; }
          if (v.gana < 0) {
            const i = e.hasta;
            return ramas(e, r, [0, 1].map((gana) => (x) => { x.votos[i] = { ...v, gana }; }));
          }
          e.f[v.gana === 0 ? v.a : v.b]++;
          e.c[v.gana === 0 ? v.b : v.a]++;
          e.corte++;
          e.hasta++;
        }
        const bombo = [];
        for (let i = 0; i < n; i++) if (autor[i] !== fila.votante && !(retiradaPor[i] !== null && e.ejercidos.has(retiradaPor[i]))) bombo.push(i);
        const pesos = bombo.map((i) => (e.f[i] + 1) / (e.c[i] + 1));
        const servidos = e.servidos.get(fila.votante);
        let k = e.gastadas.get(fila.votante) ?? 0;
        if (++sorteos > LIMITE_DE_SORTEOS) { agotado = true; return false; }
        const par = sortearPar(pesos, (i, j) => !!servidos && servidos.has(clave(bombo[i], bombo[j])), () => extraer(fila.votante, ++k));
        if (!par) return noSale(r, e, 'ninguno');
        const a = bombo[par[0]], b = bombo[par[1]];
        if (fila.tipo === 'emparejamiento' && (ids[a] !== fila.contendientes[0] || ids[b] !== fila.contendientes[1])) return noSale(r, e, `${ids[a]} vs. ${ids[b]}`);
        e.gastadas.set(fila.votante, k);
        e.servidos.set(fila.votante, new Set(servidos).add(clave(a, b)));
        e.parDe.set(fila.par, [a, b]);
        if (fila.tipo === 'emparejamiento') e.rehechos++;
      } else {
        // Un voto, o la segunda fila anulada de un duelo, que lo fue.
        const par = e.parDe.get(fila.par);
        if (!par) return noSale(r, e, 'un voto sin su emparejamiento');
        e.parDe.delete(fila.par);
        let gana = -1;
        if (fila.tipo === 'voto') {
          const g = indice.get(fila.gana);
          gana = g === par[0] ? 0 : g === par[1] ? 1 : -2;
          if (gana === -2) return noSale(r, e, 'un voto por otra');
        }
        e.votos.push({ votante: fila.votante, a: par[0], b: par[1], gana });
        if (!e.ejercidos.has(fila.votante)) e.cuentan++;
      }
    }
    return true;
  }

  const inicial = { ejercidos: new Set(), decididos: -1, gastadas: new Map(), servidos: new Map(), parDe: new Map(), votos: [], cuentan: 0,
    corte: 0, hasta: 0, f: new Int32Array(n), c: new Int32Array(n), rehechos: 0 };
  const cuadra = seguir(inicial, 0);
  const emparejamientos = filas.filter((f) => f.tipo === 'emparejamiento').length;
  const anuladas = filas.filter((f) => f.tipo === 'anulada').length;
  if (cuadra) {
    const lasAnuladas = anuladas === 1 ? 'la fila anulada' : `las ${conMillares(anuladas)} filas anuladas`, probando = 'probando el sentido de cada voto anulado';
    if (!emparejamientos && !anuladas) return cumple('sin emparejamientos que rehacer');
    if (!emparejamientos) return cumple(`sin emparejamientos vigentes; ${lasAnuladas} ${anuladas === 1 ? 'sale' : 'salen'} del sorteo, ${probando}`);
    return cumple(`${emparejamientos === 1 ? 'el único emparejamiento sale, con su lado,' : `los ${conMillares(emparejamientos)} emparejamientos salen, uno a uno y con su lado,`} `
      + `de la semilla y de los pesos de cada bloque de ${veces(m, 'voto', 'votos')}` + (anuladas ? `, también con ${lasAnuladas}, ${probando}` : ''));
  }
  if (agotado) {
    return avisa(`tras ${conMillares(LIMITE_DE_SORTEOS)} sorteos, los sentidos posibles de los votos anulados no dejan decidir`
      + (masLejos ? `; la rama que más llegó, hasta la fila ${filas[masLejos.r].id}: desde ella, el sorteo no delata un voto cambiado` : ''));
  }
  const f = filas[masLejos.r];
  return falla(`la fila ${f.id} («${f.tipo === 'anulada' ? 'una anulada' : f.accion}») no sale del sorteo: sale ${masLejos.sale}; `
    + `hasta ella ${masLejos.rehechos === 1 ? 'sale' : 'salen'} ${conMillares(masLejos.rehechos)} de ${conMillares(emparejamientos)}`);
}

// ---------------------------------------------------------------------------
// El informe.

// La consola de siempre de Windows no tiene «✓» ni «✗» en su letra, y pintaría
// los dos con el mismo recuadro: allí van «√» y «×», que sí tiene. La de ahora,
// que los pinta, se da a conocer en `WT_SESSION`.
const [VISTO, ASPA] = process.platform === 'win32' && !process.env.WT_SESSION ? ['√', '×'] : ['✓', '✗'];
const MARCA = { cumple: VISTO, falla: ASPA, aviso: '!', 'sin comprobar': '·' };

// Lo que el informe copia de los documentos, a la vista: un carácter de
// control (el escape de una terminal, que borraría una línea o escribiría otra
// encima), uno que invierte el sentido del texto, uno que no se ve o un salto
// de línea se escribe con su código, «\u{202E}». Sin esto, un documento podría
// dictar lo que se lee en el informe. En el JSON, `JSON.stringify` ya escapa
// los de control más corrientes; los demás van con su escape, que se lee igual.
const OCULTOS = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, OCULTOS_EN_JSON = /[\u007F-\u009F\p{Cf}\p{Zl}\p{Zp}]/gu;
const aLaVista = (texto) => texto.replace(OCULTOS, (c) => `\\u{${c.codePointAt(0).toString(16).toUpperCase()}}`);
const enJSON = (valor) => JSON.stringify(valor, null, 2)
  .replace(OCULTOS_EN_JSON, (c) => c.split('').map((u) => `\\u${u.charCodeAt(0).toString(16).padStart(4, '0')}`).join(''));

// El resumen cuenta también como avisos los de la lectura, los que el informe
// da arriba con su «!» (un fichero que no se lee, unos comprobantes que no son
// de este comicio), y dice cuántos de los cinco faltan, que arriba van con
// «(falta)».
function resumen(informe, avisos, faltan) {
  const cuenta = (estado) => informe.filter((c) => c.estado === estado).length;
  return { cumplen: cuenta('cumple'), fallan: cuenta('falla'), avisos: cuenta('aviso') + avisos.length, sinComprobar: cuenta('sin comprobar'),
    faltan: faltan.length };
}

function enTexto(documentos, avisos, informe, r) {
  const lineas = [];
  const comicio = documentos.libro?.cabecera[0];
  lineas.push(comicio ? `Documentos de ${comicio.replace(/^comparaciones · /, '')}` : 'Documentos del comicio');
  for (const tipo of Object.keys(COLUMNAS)) {
    const d = documentos[tipo];
    if (d || CINCO.includes(tipo)) lineas.push(`  ${NOMBRES[tipo].padEnd(30)} ${d ? `${d.fichero}  ${d.huella}` : '(falta)'}`);
  }
  for (const a of avisos) lineas.push(`  ! ${a}`);
  let grupo = '';
  for (const c of informe) {
    if (c.grupo !== grupo) { grupo = c.grupo; lineas.push('', grupo); }
    lineas.push(`  ${MARCA[c.estado]} ${c.regla}: ${c.detalle}`);
  }
  lineas.push('', `${r.cumplen} en verde, ${r.fallan} ${r.fallan === 1 ? 'falla' : 'fallan'}, ${veces(r.avisos, 'aviso', 'avisos')}`
    + (r.sinComprobar ? ` y ${r.sinComprobar} sin comprobar` : '')
    + (r.faltan === 5 ? '; faltan los cinco documentos'
      : r.faltan ? `; ${r.faltan === 1 ? 'falta' : 'faltan'} ${['uno', 'dos', 'tres', 'cuatro'][r.faltan - 1]} de los cinco documentos` : '')
    + '.');
  return lineas.map(aLaVista).join('\n');
}

// Dónde se explican las reglas que aplica: el guion se copia suelto, y quien lo
// lee así no tiene el repositorio al lado. Es la guía de auditoría, que remite
// al formato de cada documento. `pruebas/tests/verificar.test.mjs` exige que
// sea la dirección de `src/components/ui/direcciones.ts` y que la guía exista.
const GUIA = 'https://github.com/polivoz-org/zovilop/blob/main/zovilop/auditoria.md';

const AYUDA = `Uso: node verificar.mjs <carpeta o ficheros…> [opciones]

Comprueba los documentos descargados de un comicio (el censo, Contribuciones,
el libro de Comparaciones, Referentes y el registro administrativo) sin la
aplicación: sus huellas, sus cadenas, la semilla, las numeraciones, las reglas
de la Votación, el reparto y la clasificación. Cada documento se reconoce por
sus columnas, no por su nombre.

  --huella HEX                 comprueba una huella anotada: la de un documento o
                               una de las que citan (la de la lista congelada,
                               la del censo congelado, el compromiso de la
                               semilla o la del libro publicada al cierre)
  --testigo FILAS:ESLABÓN      comprueba un testigo anotado del libro: cuántas
                               filas tenía y el eslabón de la última
  --testigo-del-registro ACTAS:ESLABÓN
                               lo mismo, del registro administrativo
  --comprobantes FICHERO       comprueba los comprobantes que alguien se llevó de
                               su dispositivo
  --estricto                   no da por bueno lo que avisa o queda sin
                               comprobar: sale con 2
  --json                       escribe el informe para otro programa

Las anotaciones y los comprobantes se pueden repetir.

Sale con 1 si algo no cuadra. Si nada falla, sale con 2 en estos casos y, en los
demás, con 0, aunque avise de lo que no puede comprobar:
  - la orden no se entiende, o el Node es anterior al que pide;
  - falta alguno de los cinco, o hay dos del mismo tipo;
  - un fichero no se lee, o no es ningún documento del comicio;
  - no consta que unos comprobantes sean de este comicio;
  - con --estricto, algo avisa o queda sin comprobar.

Qué mira cada comprobación, y cómo se lee cada documento:
  ${GUIA}`;

// Se usa siempre como orden: nadie lo importa, y su unitaria lo ejecuta.
const pedido = argumentos(process.argv.slice(2));
if (pedido.ayuda || !pedido.ficheros.length) {
  console.log(AYUDA);
  process.exit(pedido.ayuda ? 0 : 2);
}
const { documentos, avisos, repetidos } = leerDocumentos(pedido.ficheros);
if (repetidos.length) {
  console.error(aLaVista(`Hay más de un documento del mismo tipo: ${repetidos.join('; ')}.`)
    + '\nSi son de dos comicios, pon los cinco de uno en una carpeta nueva y dale esa carpeta: node verificar.mjs carpeta'
    + '\nSi son dos descargas del mismo, deja en la carpeta solo la última: el navegador no sobrescribe la anterior,'
    + ' sino que guarda la nueva con otro nombre, como «… (1).csv».');
  process.exit(2);
}
const registro = leerRegistro(documentos.registro);
const { comprobantes, avisos: sinCotejar } = leerComprobantes(pedido.comprobantes, documentos.libro, registro);
avisos.push(...sinCotejar);
const informe = Object.keys(documentos).length ? verificar(documentos, registro, pedido.huellas, comprobantes, pedido.testigos) : [];
const faltan = CINCO.filter((t) => !documentos[t]).map((t) => NOMBRES[t]);
// Con --estricto, solo sale con 0 lo comprobado entero: un aviso o una
// comprobación que no se pudo hacer dan 2, como un documento que falta.
const r = resumen(informe, avisos, faltan), pendientes = pedido.estricto && (r.avisos > 0 || r.sinComprobar > 0);
const salida = r.fallan ? 1 : faltan.length || avisos.length || pendientes ? 2 : 0;
if (pedido.json) {
  console.log(enJSON({
    documentos: Object.values(documentos).map((d) => ({ documento: d.tipo, fichero: d.fichero, huella: d.huella })),
    comprobantes: comprobantes.map((c) => ({ fichero: c.fichero, persona: c.persona })),
    avisos, faltan, comprobaciones: informe, resumen: r, estricto: pedido.estricto, salida
  }));
} else {
  console.log(enTexto(documentos, avisos, informe, r)
    + (pendientes && !r.fallan ? '\nCon --estricto, lo que avisa o queda sin comprobar no se da por bueno: sale con 2.' : ''));
}
// Sin `process.exit`, que no espera a la tubería: el informe que pasara de lo
// que cabe en ella se cortaría.
process.exitCode = salida;
