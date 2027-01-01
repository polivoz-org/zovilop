// Las reglas del comicio se cumplen preguntadas directamente: sin navegador,
// sin servidor y sin sesión abierta.
//
// Las reglas están fuera de la clase del servicio, en los módulos sin Angular
// de `src/services/` (la cabecera del servicio dice qué decide cada uno). Así
// se preguntan en segundos en cada subida.
//
// No se copia ninguna fórmula: se afirman propiedades. Un oráculo que repita el
// cuerpo de la función no comprueba nada.
import { readFileSync } from 'node:fs';
import { banco, exacta, cuadraAMano, llamadasConActa } from './comun.mjs';
import { barajarConSemilla, barajadoDeLaLista, ordenReproducible, azarSembrado, sha256, listaCongeladaDe, semillaDeHuella, numerarPorBarajado, esSal, hojaDeLaFila, eslabonDeLaHoja, fechaDelDocumento, horaDelDocumento } from '../src/services/nucleo.ts';
import {
  fraseDelActa, MATERIA_DEL_ACTA, MATERIAS_DE_ACTA, ACTA_DEL_OLVIDO, actaDelOlvido, leerActaDelOlvido, actasDelComicio,
  numeroDelOlvido, conActa, esperaEnLaCola, actasQueConciernen, elMarcoQueLaDejaFuera, laVisitaQueCierra, laFirmaElPersonal, cargoQueDeja, selloDelRegistro
} from '../src/services/actas.ts';
import { perteneceAlAmbito, describeAmbito, describeExcepciones, contarVotos, votosDe, SIN_VOTOS, contarApariciones, marcoCoherente, motivoSinMarco, motivoSinConfigurar, fallosDelMarco, SUELO_DE_VOTOS, SUELO_DE_CARACTERES, configAdmisible, cifrasFueraDelMarco, configPosible, configPropuesta, NINGUNA_COMPROMETIDA, comprometidasEn, marcoPropuesto, mismasCasillas, cambiosDeConfig, cifrasDeConfig, cambiosDelMarco, motivosFueraDelMarco, mueveSuMargen, textoDelActo, ACTA_ANULADA, textoDelOlvido, parejasDistintas, comparacionesDeQuienFirma, techoDeVotos, encuentrosEsperados, motivoTextoInadmisible, LARGO_DE_UN_MOTIVO, MINIMO_DE_UNA_CONTRIBUCION, textoAlFirmar, esSuFirma, cambiosEnElLibro, NOMBRE_TACHADO_EN_EL_LIBRO, participacionDe, umbralAlcanzado, contribucionesParaRatio, apartadasDelSuelo, sueloDel95, minimoDeVisibilidad, ESPERA_VOTO_MS, ESPERA_FIRMA_MS, esperaCumplida, esperaRestanteMs, textoDeEspera, motivoDeEspera, MARCO_POR_DEFECTO, RANGOS_DEL_MARCO, PRECIO_MAXIMO_POR_USUARIO, configAlNacer, VOTOS_AL_NACER, CARACTERES_AL_NACER, UMBRAL_AL_NACER, FASES, conListaCongelada, publicaElCenso, publicaLosResultados, antesDe } from '../src/services/reglas.ts';
import { avisoDelActa } from '../src/components/ui/avisos.ts';
import { alguienQueCoteja } from '../src/components/ui/rotulos.ts';
import { enUnaLinea, enRenglones, caracteresDe, loQueSeVe, sinTildes, conGuiones, VIRAMA } from '../src/services/texto.ts';
import { MONEDAS, esMoneda, importeEn, importeExactoEn, decimalesDeLaMoneda, cifraEn } from '../src/services/moneda.ts';

import { esRolDeCasa, esDelServicio, rolesQueReparte, rolesQueDaA, cotejada, esMiembro, leeLaCasa, tieneActividadAbierta, motivoSinNombrar, motivoSinParticipar, salaDeLaFase, actoPendiente, tieneModoParticipacion, ofertaDelModo, motivoSinVisitar } from '../src/services/roles.ts';
import { cuentaDelComicio, cupoFacturable, liquidar, lineaDeFactura, conTarifa, totalesDeFactura, decimalesDeLaCuenta } from '../src/services/factura.ts';
import { diagnosticar, motivosDeIncidencia, parteDeGuardia } from '../src/services/vigilancia.ts';
import {
  DIRECCION_SERVICIO, LARGO_DE_UN_MENSAJE, correoDelServicio, correoDeCasa, buzonDe, buzonLeido, esDeEseBuzon, entreElPersonal,
  marcaDeLectura, esNuevo, nuevosDesde, motivoSinEnviar, motivoSinDestino, GRUPO_DEL_ROL, canalDeLaConversacion, comoParte, nombreDeLaParte, mensajeServido,
  motivoSinAvisar, quienLoLee
} from '../src/services/mensajeria.ts';
import {
  ALFABETO_CLAVE, LARGO_CLAVE, claveNueva, normalizaClave, claveCorrecta, veLaClave, puertaDelParticipante,
  ROLES_QUE_COTEJAN, coteja, quienCoteja, quienMeCoteja, yaCoteja, gestorQueCoteja, motivoSinAlcance, motivoSinCotejar, dejaUnaFirmaSinFila, LARGO_DEL_CODIGO, codigoPersonal, vinculoDelCodigo, motivoSinCodigo,
  motivoSinDeclinar, motivoSinDevolver, motivoSinProbarElCodigo, conCodigo, declinada, devueltaALaCola, codigoAcertado, activada, sinSecreto, cuentaServida, CUENTA_DE_FUERA, leeSuCuenta, rolesQueLee,
  INTENTOS_DEL_CODIGO, trasUnFallo, intentosQueQuedan,
  fundadorSinQuienLeCoteje, motivoSinReemitirAlFundador, motivoSinCrearCuenta, colaAlDevolverAlGestor
} from '../src/services/alta.ts';
import {
  esVoto, parSinOrden, duelosVotados, paresServidosA, dueloPendiente, emparejamientoAbierto, motivoSinVotar, dueloQueToca, votosDados, quedanPorJuzgar,
  inicioDeLaEspera, comoSeSirve, recuentoHasta, bomboDe, sortearDuelo
} from '../src/services/votacion.ts';
import {
  motivoSinFirmar, motivoSinPublicar, motivoSinRetirar, loSinFirmar, esperaDeFirmaRestanteMs, salasRearmadas, conEsperaCumplida, salasSin
} from '../src/services/firma.ts';
import {
  motivoSinOlvidarse, citasDelOlvido, contribucionesTrasElOlvido, libroTrasElOlvido, amparados, registroTrasElOlvido,
  correoTrasElOlvido, avisosTrasElOlvido, miembrosTrasElOlvido, ambitoSin, leidoSin,
  selloTrasElOlvido, correoDelPersonalTrasElOlvido, tachado, tachadosDistintos, comoQueda, anonimizarMenciones
} from '../src/services/olvido.ts';
import {
  comoNombre, yaSeLlamaAsi, comicioQueSeConfunde, nombreReservado, firmaDelServicioQueImita, motivoSinAdministrar, motivoSinRenombrar, motivoSinRenombrarCasa,
  motivoSinEnunciar, enunciadoFijable, LARGO_DE_UN_ENUNCIADO, vinculosLimpios, ambitoLimpio, comoLoEscribeLaCasa, vinculoDelAmbitoInadmisible,
  vinculoInadmisible, LARGO_DE_UN_VINCULO, delActaDelAmbito,
  ambitoSinNadie, ambitoDeclarable, motivoSinDeclararAmbito, motivoSinConvocar, motivoSinDesplegar, motivosSinConvocar, motivosSinDesplegar,
  LARGO_DE_UN_NOMBRE, LARGO_DE_UN_NOMBRE_COMPLETO,
  mismoAmbito, comicioEnFichero, ficheroDelDocumento, vinculoDelFundador, mismaPersona, calendarioConvocable, motivoDelCalendario, entraEnElComicio
} from '../src/services/comicios.ts';
import { DIA_MS, INICIOS_CONVOCABLES, actaDelCalendario, crearCalendario, limiteDe } from '../src/services/calendario.ts';
import { ficheroDelCalendario } from '../src/services/ics.ts';
import {
  censoVivo, tieneVoto, ocupaAsiento, participacionEnVivo, participacionAlCierre, motivoFueraDelCenso, vinculoAlCotejarse, entraAlCotejarse,
  fueraAlCotejarse, indiceDelCenso, enUnCensoPublicado
} from '../src/services/censo.ts';
import {
  congelar as congelarCon, congelacionTras, censoCongelado, censoNumerado, listaNumerada, listaDeHojas, congelacionTrasElOlvido, documentoDelCenso,
  tramosDelTecho, cifrasQueRigen
} from '../src/services/congelacion.ts';
import { estaInscrito, filasDeLaCasa, cuentasDeLaCasa } from '../src/services/miembros.ts';
import {
  presenteDeLaDemo, trasLoEscrito, enCurso, instanteEnElCalendario, horaDeNacimiento
} from '../src/services/reloj.ts';
import { FIRMA_DEL_SERVICIO, IDENTIDAD_OLVIDADA, ROLES, TEXTO_RETIRADO, textoDe, firmanteDe, firmaDeLaFila } from '../src/services/tipos.ts';

const { ok, ninguno, fin } = banco();

// El fuente del servicio, del que se mira que use estas piezas.
const SERVICIO = readFileSync(new URL('../src/services/polivoz.service.ts', import.meta.url), 'utf8');
const ambito = (vinculos, incluidos = [], excluidos = []) => ({ vinculos, incluidos, excluidos });
const cuenta = (rol, estado = 'VERIFICADA') => ({ rol, estado });
// Unos cambios, como se leen en un mensaje.
const enClaro = (cambios) => '{ ' + Object.entries(cambios).map(([k, v]) =>
  `${k}: ${typeof v === 'string' || (typeof v === 'object' && v !== null) ? JSON.stringify(v) : String(v)}`).join(', ') + ' }';
// La semilla del sorteo de un comicio.
const SEMILLA = '0123456789abcdef'.repeat(4);
// La congelación, con un sello del registro cualquiera: no entra en sus
// cuentas.
const congelar = (censo, contribuciones, cifras, semilla) => congelarCon(censo, contribuciones, cifras, semilla, { actas: 1, eslabon: SEMILLA });
// Una contribución vigente, con su sal y su hoja, como la firma la sala.
const vigente = (id, texto, firmante, firmada) => {
  const sal = sha256('sal ' + id).slice(0, 32);
  return { id, firmada, estado: 'vigente', firmante, texto, sal, hoja: hojaDeLaFila(sal, [firmante, texto]) };
};
// Las filas de un libro, como las escribe el servicio: el duelo de cada una es
// el ordinal de su emparejamiento, y el voto lo hereda.
let ordinal = 0;
const filaDelLibro = (votante, acto, duelo) => {
  ordinal++;
  return { n: ordinal, duelo: duelo ?? ordinal, votante, fechada: 1_000_000 + ordinal * 1000, ...acto };
};
const sirve = (votante, a, b) => filaDelLibro(votante, { tipo: 'emparejamiento', contendientes: [a, b] });
const vota = (servida, gana) => filaDelLibro(servida.votante, { tipo: 'voto', gana }, servida.duelo);

// De esta regla cuelgan el censo, quién publica, quién vota y quién sale en el
// documento firmado. El orden es la mitad de la regla: una exclusión que no
// gane a una inclusión cambia la lista sin cambiar ninguna pantalla.
console.log('\n— A quién concierne un comicio —');
{
  const quien = (vinculo, extra = {}) => ({ id: 1, nombre: 'Ana', vinculo, ...extra });
  for (const [persona, suAmbito, entra, dice] of [
    [quien('Coro'), ambito(null), true, 'con los vínculos a nulo, que es como se dice «toda la organización», el comicio concierne a cualquiera'],
    [quien('Coro'), ambito(['Coro', 'Junta']), true, 'el vínculo cotejado que está en la lista, entra'],
    [quien('Cocina'), ambito(['Coro', 'Junta']), false, 'y el que no está, no'],
    // Un vínculo vacío es el de quien nadie ha cotejado: el de una cuenta
    // recién creada, que no aparece en un comicio de equipo.
    [quien(''), ambito(['Coro']), false, 'un vínculo vacío no cabe en ningún ámbito restringido'],
    [quien(''), ambito(null), true, 'pero sí en el de toda la organización, que no mira el vínculo'],
    [quien('Coro'), ambito([]), false, 'y con la lista de vínculos VACÍA no cabe nadie'],
    // Lo declarado en el alta es una pretensión, no un hecho: si el ámbito lo
    // mirara, bastaría cambiarlo la víspera para colarse.
    [quien('', { vinculoDeclarado: 'Coro' }), ambito(['Coro']), false, 'el vínculo DECLARADO y sin cotejar no abre ninguna puerta'],
    [quien('Cocina'), ambito(['Coro'], ['Ana']), true, 'una inclusión firmada gana a la lista de vínculos'],
    [quien('Coro'), ambito(['Coro'], [], ['Ana']), false, 'y una exclusión firmada también'],
    [quien('Cocina'), ambito(['Coro'], ['Ana'], ['Ana']), false, 'y entre las dos manda la exclusión, que es la que quita']
  ]) ok(perteneceAlAmbito(persona, suAmbito) === entra, dice);
}

// Estas dos se escriben pegadas: `Declara el ámbito de «X»: ` + una + la otra.
// Queda firmado en el registro administrativo: no es solo un texto de pantalla.
console.log('\n— Y cómo queda dicho en el acta que lo declara —');
{
  ok(describeAmbito(ambito(null)) === 'Toda la organización', 'con los vínculos a nulo: «Toda la organización»');
  ok(describeAmbito(ambito(['Coro', 'Junta'])) === 'Coro, Junta', 'y una lista con vínculos se enumera');

  ok(describeExcepciones(ambito(null)) === '', 'sin excepciones no se dice nada: lo normal no se anuncia');
  const dos = describeExcepciones(ambito(null, ['Ana'], ['Luis']));
  ok(dos.includes('dentro pese al ámbito: Ana') && dos.includes('fuera pese al ámbito: Luis'),
     `las dos excepciones se nombran, y con quién queda dentro y quién fuera (${dos.trim()})`);
}

// De aquí sale la clasificación publicada, y el libro de Comparaciones es el
// único sitio donde consta lo que pasó: las dos cifras no pueden discrepar.
//
// Parear por votante supondría que nadie tiene dos duelos abiertos a la vez,
// pero el emparejamiento se anota al proponerse y quien no vota lo deja
// abierto: con dos abiertos solo contaría el último.
console.log('\n— El recuento sale del libro, y del libro entero —');
{
  const anula = (f) => ({ n: f.n, duelo: f.duelo, fechada: f.fechada, tipo: 'anulado' });
  const de = (log, id) => votosDe(contarVotos(log), id);

  const tresSiete = sirve('Ana', '3', '7');
  const uno = [tresSiete, vota(tresSiete, '3')];
  ok(de(uno, '3').aFavor === 1 && de(uno, '3').enContra === 0, 'quien gana un duelo se apunta una favorable');
  ok(de(uno, '7').enContra === 1 && de(uno, '7').aFavor === 0, 'y quien lo pierde, una contraria');
  ok(contarVotos(uno).size === 2, 'y no aparece nadie más');
  ok(de(uno, '9') === SIN_VOTOS && votosDe(null, '3') === SIN_VOTOS && SIN_VOTOS.aFavor === 0 && SIN_VOTOS.enContra === 0,
     'y quien no salió en ningún duelo votado, o un recuento que no hay, se lee con su cero');

  ok(contarVotos([vota(tresSiete, '3')]).size === 0,
     'un voto sin su emparejamiento no cuenta: el libro tiene que decir contra quién');
  ok(contarVotos([tresSiete]).size === 0,
     'y un emparejamiento que nadie cerró tampoco: se sirvió, no se votó');

  const ajeno = [tresSiete, vota(tresSiete, '9'), vota(tresSiete, '3')];
  ok(de(ajeno, '9').aFavor === 0, 'un ganador que no estaba en el duelo no se apunta nada');
  ok(de(ajeno, '3').aFavor === 1, 'y no deja el duelo cerrado: el voto que sí valía entra después');

  const dosVeces = [tresSiete, vota(tresSiete, '3'), vota(tresSiete, '7')];
  ok(de(dosVeces, '3').aFavor === 1 && de(dosVeces, '7').aFavor === 0,
     'un duelo no se cierra dos veces: el segundo voto sobre el mismo duelo no cuenta');

  ok(contarVotos([vota(tresSiete, '3'), tresSiete]).size === 0,
     'el libro tiene que llegar en orden: un voto que precede a su duelo no cuenta');

  // El voto se ata a su duelo por el ordinal, y a nada más: ni el votante ni
  // las contribuciones lo llevan a otro.
  const otro = sirve('Berta', '3', '7');
  ok(contarVotos([tresSiete, otro, vota(otro, '3')]).get('3').aFavor === 1,
     'dos personas con el mismo par delante tienen dos duelos: el voto de una cierra el suyo');
  ok(contarVotos([tresSiete, { ...vota(tresSiete, '3'), duelo: tresSiete.duelo + 1000 }]).size === 0,
     'y un voto que nombra un duelo que no está en el libro no se apunta a ninguno');

  const suVoto = vota(tresSiete, '3');
  ok(contarVotos([anula(tresSiete), anula(suVoto)]).size === 0 && contarApariciones([anula(tresSiete), anula(suVoto)]).size === 0,
     'las filas anuladas no cuentan, ni como voto ni como vistas: ya no dicen ni contra quién ni a favor de quién');
  ok(contarVotos([anula(tresSiete), suVoto]).size === 0 && contarVotos([tresSiete, anula(suVoto)]).size === 0,
     'ni vale media comparación: sin su emparejamiento o sin su voto, no hay duelo');
}

// Todos los duelos abiertos antes de cerrar ninguno y cerrados en orden
// barajado: la forma más hostil que el servicio puede escribir.
console.log('\n— Y sobre un libro entero, con todos los duelos abiertos a la vez —');
{
  // 120 duelos entre 16 contribuciones y cuatro votantes: treinta duelos abiertos
  // por votante.
  const DUELOS = 120, CANDIDATAS = 16;
  const duelos = [];
  for (let i = 0; i < DUELOS; i++) {
    const a = String(i % CANDIDATAS);
    const b = String((i * 7 + 3) % CANDIDATAS);
    if (a === b) continue;
    duelos.push({ duelo: duelos.length + 1, a, b, gana: i % 3 === 0 ? a : b, votante: `V${i % 4}` });
  }

  const log = duelos.map(d => ({ n: d.duelo, duelo: d.duelo, votante: d.votante, fechada: 0, tipo: 'emparejamiento', contendientes: [d.a, d.b] }));
  // `barajarConSemilla` reparte de 1 a m, como se numeran las contribuciones;
  // aquí se usa como permutación, y se le resta uno.
  for (const i of barajarConSemilla(duelos.length, 77)) {
    const d = duelos[i - 1];
    log.push({ n: log.length + 1, duelo: d.duelo, votante: d.votante, fechada: 0, tipo: 'voto', gana: d.gana });
  }

  const votos = contarVotos(log);
  const vistas = contarApariciones(log);

  let favorables = 0, contrarias = 0;
  votos.forEach(v => { favorables += v.aFavor; contrarias += v.enContra; });
  ok(favorables === duelos.length, `${favorables} favorables, una por duelo (${duelos.length})`);
  ok(contrarias === duelos.length, 'y otras tantas contrarias: todo duelo tiene un lado de cada');

  const salio = new Map();
  for (const d of duelos) for (const id of [d.a, d.b]) salio.set(id, (salio.get(id) ?? 0) + 1);
  const descuadran = [...salio].filter(([id, n]) => {
    const v = votosDe(votos, id);
    return v.aFavor + v.enContra !== n;
  });
  ninguno(descuadran.map(([id]) => id), `a las ${salio.size} contribuciones se les apunta exactamente un voto por duelo`, '; no a ');

  const difieren = [...salio].filter(([id, n]) => (vistas.get(id) ?? 0) !== n);
  ok(difieren.length === 0, 'y las apariciones coinciden, porque aquí todo duelo terminó en voto');

  // Cuando no termina, difieren, y por eso son dos funciones: el §9.3.4 mide lo
  // que se vio, no lo que se votó.
  const abandonado = [...log, { n: log.length + 1, duelo: log.length + 1, votante: 'V0', fechada: 0, tipo: 'emparejamiento', contendientes: ['0', '1'] }];
  const vistas2 = contarApariciones(abandonado), votos2 = contarVotos(abandonado);
  ok(vistas2.get('0') === vistas.get('0') + 1 && vistas2.get('1') === vistas.get('1') + 1,
     'un duelo servido y abandonado SÍ cuenta como visto para los dos');
  const antes0 = votos.get('0'), tras0 = votos2.get('0');
  ok(tras0.aFavor === antes0.aFavor && tras0.enContra === antes0.enContra,
     'y NO cuenta como voto para ninguno: se vio, no se decidió');

  ok(contarApariciones(log.filter(f => f.tipo === 'voto')).size === 0, 'las apariciones no se cuentan sobre los votos');
}

console.log('\n— Qué dice un acta, de qué trata y de quién es —');
{
  // Cada forma de acta: lo que guarda, la frase con que se publica y su
  // materia. La frase es exacta: va en el documento descargable, y cambiarla
  // cambia lo publicado.
  const COMPROMISO = 'Fija el calendario: cuatro semanas desde el 03/03/2030 a las 12:00 (Europe/Madrid); '
    + 'la votación cierra el 31/03/2030 a las 12:00, en UTC 2030-03-31T10:00:00.000Z';
  // Se leen desde el comicio `c1`; las actas de ese comicio lo llevan en su
  // campo `comicio`.
  const LECTOR = { comicio: 'c1', compromiso: COMPROMISO };
  const casos = [
    [{ tipo: 'cargo', sujeto: 'María González', rol: 'Gestor' }, 'Asigna el rol Gestor a María González', 'Roles'],
    [{ tipo: 'relevo', sujeto: 'Julián Bravo', motivo: 'lo pide la junta' }, 'Releva de la anfitrionía a Julián Bravo: lo pide la junta', 'Roles'],
    [{ tipo: 'visita', casa: 'Ateneo de Valdebruma', motivo: 'Sin Anfitrión' }, 'Inicia la visita a «Ateneo de Valdebruma»: Sin Anfitrión', 'Soporte'],
    [{ tipo: 'visita' }, 'Finaliza la visita', 'Soporte'],
    [{ tipo: 'marco', cambios: 'votos por participante, del margen de 10 a 30 al de 10 a 25' }, 'Actualiza el marco del servicio: votos por participante, del margen de 10 a 30 al de 10 a 25', 'Servicio'],
    [{ tipo: 'despliegue', casa: 'Coral de Torrecierzo', fundador: 'Rosa Iglesias' }, 'Despliega la casa «Coral de Torrecierzo» y asigna el rol Anfitrión a Rosa Iglesias', 'Comicio'],
    [{ tipo: 'convocatoria', nombre: 'Presupuesto' }, 'Convoca el comicio «Presupuesto»', 'Comicio'],
    [{ tipo: 'nombre-del-comicio', comicio: 'c1', antes: 'A', ahora: 'B' }, 'Renombra el comicio «A» como «B»', 'Comicio'],
    [{ tipo: 'enunciado', comicio: 'c1', texto: '¿Qué cambiamos?' }, 'Fija el enunciado: «¿Qué cambiamos?»', 'Comicio'],
    [{ tipo: 'enunciado', comicio: 'c1', texto: '' }, 'Retira el enunciado', 'Comicio'],
    [{ tipo: 'nombre-de-la-casa', antes: 'A', ahora: 'B' }, 'Renombra la organización «A» como «B»', 'Comicio'],
    [{ tipo: 'ambito', comicio: 'c1', nombre: 'Presupuesto', descripcion: 'Coro' }, 'Declara el ámbito de «Presupuesto»: Coro', 'Comicio'],
    [{ tipo: 'ambito', comicio: 'c1', descripcion: 'Toda la organización' }, 'Declara su ámbito: Toda la organización', 'Comicio'],
    [{ tipo: 'configuracion', comicio: 'c1', cambios: 'umbral de participación del 60 % al 50 %' }, 'Actualiza la configuración del comicio: umbral de participación del 60 % al 50 %', 'Comicio'],
    [{ tipo: 'configuracion-al-nacer', comicio: 'c1', cifras: '20 votos por participante, un máximo de 500 caracteres y un umbral de participación del 60 %' },
      'Declara la configuración del comicio: 20 votos por participante, un máximo de 500 caracteres y un umbral de participación del 60 %', 'Comicio'],
    [{ tipo: 'clave' }, 'Renueva la clave de alta', 'Comicio'],
    [{ tipo: 'calendario', comicio: 'c1' }, COMPROMISO, 'Comicio'],
    [{ tipo: 'semilla', comicio: 'c1', huella: 'a8ae6e6e'.repeat(8) }, `Compromete la semilla del sorteo: su huella SHA-256 es ${'a8ae6e6e'.repeat(8)}`, 'Comicio'],
    [{ tipo: 'codigo', sujeto: 'Ana' }, 'Emite código personal para Ana', 'Censo'],
    [{ tipo: 'activacion' }, 'Activa su cuenta con su código personal', 'Censo'],
    [{ tipo: 'codigo-agotado' }, 'Agota los intentos de su código personal, que queda anulado: el alta vuelve a la cola', 'Censo'],
    [{ tipo: 'alta' }, 'Crea su cuenta de Participante', 'Censo'],
    [{ tipo: 'cotejo', sujeto: 'Ana', vinculo: 'Coro' }, 'Coteja el vínculo de Ana: Coro', 'Censo'],
    [{ tipo: 'cotejo', sujeto: 'Ana', vinculo: 'Junta', anterior: 'Coro' }, 'Corrige el vínculo de Ana: Coro → Junta', 'Censo'],
    [{ tipo: 'declinacion', sujeto: 'Ana', motivo: 'sin vínculo' }, 'Declina el alta de Ana: sin vínculo', 'Censo'],
    [{ tipo: 'vuelta-a-la-cola', sujeto: 'Ana' }, 'Devuelve a la cola el alta de Ana', 'Censo'],
    [{ tipo: 'olvido', numeros: {}, filas: {} }, 'Ejerce el derecho al olvido', 'Censo'],
    [{ tipo: 'olvido', numeros: { c2: 3 }, filas: { c2: 5 } }, 'Ejerce el derecho al olvido', 'Censo'],
    [{ tipo: 'olvido', numeros: { c1: 7, c2: 3 }, filas: { c1: 85, c2: 5 } }, 'Ejerce el derecho al olvido (número 7 del censo, tras la fila 85 del libro)', 'Censo'],
    [{ tipo: 'olvido', numeros: { c1: 7 }, filas: { c1: 0 } }, 'Ejerce el derecho al olvido (número 7 del censo, antes de la primera fila del libro)', 'Censo']
  ];
  ninguno(casos.filter(([acta, frase]) => fraseDelActa(acta, LECTOR) !== frase).map(([a]) => `«${fraseDelActa(a, LECTOR)}»`),
          `las ${casos.length} formas de acta que el servicio escribe se leen con su frase, letra a letra`, ': no ', ' / ');
  ninguno(casos.filter(([acta, , materia]) => MATERIA_DEL_ACTA[acta.tipo] !== materia).map(([a]) => a.tipo),
          'y cada una tiene su materia, que sale de su tipo', ': no ');
  const TIPOS_DE_ACTA = Object.keys(MATERIA_DEL_ACTA), tipos = new Set(casos.map(([acta]) => acta.tipo));
  ok(TIPOS_DE_ACTA.length === 23 && TIPOS_DE_ACTA.every(tipo => tipos.has(tipo)) && tipos.size === TIPOS_DE_ACTA.length,
     `los ${TIPOS_DE_ACTA.length} tipos de acta están en esa tabla, y ninguno más`);
  ok(MATERIAS_DE_ACTA.join() === 'Censo,Roles,Comicio,Servicio,Soporte'
     && MATERIAS_DE_ACTA.every(m => TIPOS_DE_ACTA.some(tipo => MATERIA_DEL_ACTA[tipo] === m)),
     `y las materias son ${MATERIAS_DE_ACTA.length}, todas con algún acta: no hay cajón para lo que no encaje`);
  // El compromiso del calendario lo redacta su módulo, con las fechas del
  // comicio: el acta no las copia.
  ok(actaDelCalendario(crearCalendario({ fecha: '2030-03-03', huso: 'Europe/Madrid', diaDeCierre: 0 })) === COMPROMISO
     && fraseDelActa({ tipo: 'calendario', comicio: 'c1' }, { comicio: 'c1', compromiso: 'otro compromiso' }) === 'otro compromiso',
     `el acta del calendario dice el compromiso de su comicio: «${COMPROMISO}»`);

  const noHeredadas = TIPOS_DE_ACTA.filter(tipo => casos.some(([acta]) => acta.tipo === tipo && !actasDelComicio([acta], 'posterior').length));
  ok(noHeredadas.join() === 'ambito,nombre-del-comicio,enunciado,configuracion,configuracion-al-nacer,calendario,semilla,marco',
     `las ${noHeredadas.length - 1} que un comicio escribe para sí (ámbito, nombre, enunciado, configuración, la que declara al nacer, calendario y semilla) y el marco, que es del servicio, no se heredan; `
     + `las otras ${TIPOS_DE_ACTA.length - noHeredadas.length}, las de la casa, sí: el censo se comprueba con ellas`);

  // El acta del olvido: con el número de su censo donde se publica, para saber
  // de quién es, y la última fila de su libro, para partirlo por ella al
  // rehacer el sorteo. También el 1, el primero del censo, al lado de la
  // frontera del «sin número», y un libro aún sin filas. Es una, de la casa, y
  // guarda los números de todos sus comicios.
  const delOlvido = { n: 3, fechada: 5, firma: IDENTIDAD_OLVIDADA, tipo: 'olvido', numeros: { c1: 7, c2: 123, c4: 1 }, filas: { c1: 40, c2: 0, c4: 9 } };
  const leida = (comicio) => fraseDelActa(delOlvido, { comicio, compromiso: '' });
  ok(leida('c1') === actaDelOlvido(7, 40) && leida('c2') === actaDelOlvido(123, 0) && leida('c4') === actaDelOlvido(1, 9) && leida('c3') === ACTA_DEL_OLVIDO,
     'el acta del olvido se lee en cada comicio con el número de su censo y su fila, y sin ellos donde no lo publicaba o se convocó después');
  // Y el número se lee del acta, que es como el servicio sabe qué filas del
  // censo dejó quien se fue: solo de un acta del olvido.
  ok(numeroDelOlvido(delOlvido, 'c1') === 7 && numeroDelOlvido(delOlvido, 'c2') === 123 && numeroDelOlvido(delOlvido, 'c4') === 1,
     'del acta se lee el número de quien se fue en cada comicio, también de varias cifras y el 1');
  ok(numeroDelOlvido(delOlvido, 'c3') === 0 && numeroDelOlvido({ tipo: 'olvido', numeros: {}, filas: {} }, 'c1') === 0
     && numeroDelOlvido(delOlvido, 'toString') === 0 && numeroDelOlvido(delOlvido, '') === 0,
     '  y donde va sin número, cero: tampoco se toma por número nada que todo objeto traiga');
  ok(numeroDelOlvido({ tipo: 'declinacion', sujeto: 'Ana', motivo: `${ACTA_DEL_OLVIDO} (número 7 del censo)` }, 'c1') === 0
     && numeroDelOlvido({ tipo: 'cotejo', sujeto: 'Ana', vinculo: '(número 7 del censo)' }, 'c1') === 0,
     '  y la de otro acto, aunque cite la frase o el número dentro de su motivo, también: no se lee de ningún texto');

  // El registro de un comicio se lee del de su casa. Dos comicios: `c1`, que
  // nace con la casa, y `c2`, convocado después.
  const acta = (n, datos, firma = 'Ana') => ({ n, fechada: n * 10, firma, ...datos });
  const deLaCasa = [
    acta(1, { tipo: 'despliegue', casa: 'Coral', fundador: 'Ana' }, 'Dirección'),
    acta(2, { tipo: 'cotejo', sujeto: 'Ana', vinculo: 'Coro' }, 'Dirección'),
    acta(3, { tipo: 'calendario', comicio: 'c1' }, 'Dirección'),
    acta(4, { tipo: 'marco', cambios: 'antes de c2' }, 'Dirección'),
    acta(5, { tipo: 'configuracion', comicio: 'c1', cambios: '' }),
    acta(6, { tipo: 'olvido', numeros: { c1: 4 }, filas: { c1: 12 } }, IDENTIDAD_OLVIDADA),
    acta(7, { tipo: 'convocatoria', nombre: 'Presupuesto' }),
    acta(8, { tipo: 'ambito', comicio: 'c2', descripcion: 'Coro' }),
    acta(9, { tipo: 'calendario', comicio: 'c2' }),
    acta(10, { tipo: 'marco', cambios: 'después de c2' }, 'Dirección'),
    acta(11, { tipo: 'nombre-del-comicio', comicio: 'c1', antes: 'Primer comicio', ahora: 'Asamblea' }),
    acta(12, { tipo: 'alta' }, 'Berta')
  ];
  const ordinales = (comicio) => actasDelComicio(deLaCasa, comicio).map(a => a.n).join();
  ok(ordinales('c1') === '1,2,3,4,5,6,7,10,11,12',
     `el del primero lleva las actas de la casa, las suyas y todo lo que anotó el marco, en el orden en que se firmaron: ${ordinales('c1')}`);
  ok(ordinales('c2') === '1,2,6,7,8,9,10,12',
     `el del convocado después hereda las de la casa, olvido incluido, y no lo de otro comicio ni el marco de antes de existir: ${ordinales('c2')}`);
  ok(actasDelComicio(deLaCasa, 'c1').every(a => deLaCasa.includes(a)) && deLaCasa.length === 12 && deLaCasa[0].n === 1,
     'son las mismas actas, sin copia, y el registro de la casa no se toca');
  ok(ordinales('c9') === '1,2,6,7,12' && actasDelComicio([], 'c1').length === 0,
     'el de un comicio que la casa no tiene, solo las de la casa; y de un registro vacío, nada');

  // El olvido cita lo que cambió, cada cosa con la huella de cómo queda y de
  // menor a mayor. Primero, las actas, que guarda por su `n` en la casa, cada
  // una por su ordinal en el registro desde el que se lee (sin las que ese
  // registro no lee, y sin ninguna si no se le dan los ordinales); después, las
  // contribuciones con número de ese comicio.
  const h = (c) => c.repeat(64), citadas = (...numeros) => numeros.map(numero => ({ numero, huella: h(String(numero)) }));
  const citando = { ...deLaCasa[5], actas: citadas(5, 2, 3), contribuciones: { c1: citadas(9, 4) } };
  const conCitas = deLaCasa.map(a => a.n === 6 ? citando : a);
  const leidasConCitas = (comicio) => {
    const suyas = actasDelComicio(conCitas, comicio), ordinales = new Map(suyas.map((a, i) => [a.n, i + 1]));
    return suyas.map(a => fraseDelActa(a, { comicio, compromiso: '', ordinalDe: (n) => ordinales.get(n) ?? 0 }));
  };
  const cosa = (que, numero, huella) => `${que} ${numero} (queda con la huella ${huella})`;
  ok(leidasConCitas('c1')[5] === `${actaDelOlvido(4, 12)}; cambia ${cosa('el acta', 2, h('2'))}, ${cosa('el acta', 3, h('3'))}, ${cosa('el acta', 5, h('5'))}, `
       + `${cosa('la contribución', 4, h('4'))} y ${cosa('la contribución', 9, h('9'))}`
     && leidasConCitas('c2')[2] === `${ACTA_DEL_OLVIDO}; cambia ${cosa('el acta', 2, h('2'))}`
     && fraseDelActa(citando, { comicio: 'c1', compromiso: '' }) === `${actaDelOlvido(4, 12)}; cambia ${cosa('la contribución', 4, h('4'))} y ${cosa('la contribución', 9, h('9'))}`,
     `el olvido cita lo que cambió, cada cosa con su huella: las actas por su ordinal en cada registro, y las contribuciones de ese comicio por su número`);
  const casosDelOlvido = [[0, 0, []], [1, 0, []], [7, 85, [['acta', 5]]], [123, 2, [['acta', 3], ['acta', 5]]], [0, 0, [['acta', 1], ['acta', 40], ['contribucion', 2]]],
    [9, 6789, [['acta', 12], ['contribucion', 345], ['contribucion', 6789]]]];
  const leidoBien = ([numero, fila, cosas]) => {
    const leido = leerActaDelOlvido(actaDelOlvido(numero, fila, cosas.map(([que, n]) => ({ que, numero: n, huella: h(String(n % 10)) }))));
    const delTipo = (que) => cosas.filter(([q]) => q === que).map(([, n]) => [n, h(String(n % 10))]);
    return !!leido && leido.numero === numero && leido.fila === fila
      && JSON.stringify([...leido.actas]) === JSON.stringify(delTipo('acta')) && JSON.stringify([...leido.contribuciones]) === JSON.stringify(delTipo('contribucion'));
  };
  ok(casosDelOlvido.every(leidoBien), 'y se relee con la frase que la escribe: el número, la fila y lo que cita, con sus huellas');
  ok([`${ACTA_DEL_OLVIDO}s`, `${ACTA_DEL_OLVIDO}; cambia las actas 3 y 4`, `${ACTA_DEL_OLVIDO}; cambia el acta 3`,
    `${ACTA_DEL_OLVIDO} (número 7 del censo)`, `${ACTA_DEL_OLVIDO} (número del censo, tras la fila 3 del libro)`,
    `${ACTA_DEL_OLVIDO}; cambia el acta 3 (queda con la huella ${'a'.repeat(63)})`,
    `Declina el alta de Ana: ${ACTA_DEL_OLVIDO}`].every(f => leerActaDelOlvido(f) === null),
     '  y lo que no es esa frase entera no se lee como un olvido');

  const hora = (h) => Date.parse(`2026-01-01T${h}:00:00.000Z`);
  const registro = [
    { n: 1, fechada: hora('08'), firma: 'Ana', tipo: 'convocatoria', nombre: 'Presupuesto' },
    { n: 4, fechada: hora('09'), firma: 'Luis', tipo: 'cotejo', sujeto: 'Ana', vinculo: 'Coro' }
  ];
  const nueva = { fechada: hora('12'), firma: 'Eva', escrita: hora('11'), sal: 'ab'.repeat(16) };
  const conLaNueva = (previas) => conActa(previas, nueva.firma, { tipo: 'clave' }, nueva.fechada, nueva.escrita, nueva.sal), tras = conLaNueva(registro);
  ok(tras.length === 3 && registro.length === 2, 'un acta más en un registro, sin tocar el de partida');
  ok(JSON.stringify(tras[2]) === JSON.stringify({ tipo: 'clave', n: 5, ...nueva }),
     'con el ordinal que le toca (uno más que el mayor, no que la longitud), lo que dice, su firma, sus dos horas y su sal');
  ok(tras[0] === registro[0] && tras[1] === registro[1] && conLaNueva([])[0].n === 1,
     'las anteriores, las mismas filas; y la primera de un registro es la uno');
}

// A quién se le dice cada acta en su Inicio (`actasQueConciernen`): lo que la
// nombra y firmó otro; de cada comicio que la deja fuera por nombre, la última
// declaración de su ámbito; la clave renovada, al Gestor desde que lo es; y el
// último marco, al Anfitrión con algún comicio fuera. Y cómo se lo dice
// (`avisoDelActa`): con el verbo del registro, para encontrarla en él.
console.log('\n— Las actas que conciernen a cada cual, y cómo se le dicen —');
{
  const acta = (n, datos, firma = 'Rosa') => ({ n, fechada: n * 10, firma, ...datos });
  const ns = (registro, nombre, rol, opciones) => actasQueConciernen(registro, nombre, rol, opciones).map(a => a.n).join();

  const cotejos = [
    acta(1, { tipo: 'clave' }),
    acta(2, { tipo: 'cargo', sujeto: 'Nuria', rol: 'Gestor' }),
    acta(3, { tipo: 'clave' }),
    acta(4, { tipo: 'cotejo', sujeto: 'Nuria', vinculo: 'Sopranos' }, 'Tomás'),
    acta(5, { tipo: 'cotejo', sujeto: 'Nuria', vinculo: 'Altos', anterior: 'Sopranos' }, 'Tomás'),
    acta(6, { tipo: 'cotejo', sujeto: 'Ana', vinculo: 'Altos', anterior: 'Bajos' }, 'Tomás'),
    acta(7, { tipo: 'clave' }, 'Nuria')
  ];
  const copia = JSON.stringify(cotejos);
  ok(ns(cotejos, 'Nuria', 'Gestor') === '2,3,5',
     `a una Gestora, su nombramiento, la clave renovada desde entonces y la corrección de su vínculo, no su primer cotejo ni lo que firma ella: ${ns(cotejos, 'Nuria', 'Gestor')}`);
  ok(ns(cotejos, 'Tomás', 'Gestor') === '1,3,7' && ns(cotejos, 'Nuria', 'Participante') === '2,5' && ns(cotejos, 'Ana', 'Participante') === '6',
     '  a otro Gestor, cada clave que renovó otra persona; sin el cargo, ninguna; a cada cual, la corrección de su vínculo');
  ok(actasQueConciernen(cotejos, 'Nuria', 'Gestor').every(a => cotejos.includes(a)) && JSON.stringify(cotejos) === copia,
     '  las mismas actas, sin copia, y el registro no se toca');

  const cargos = [
    acta(1, { tipo: 'relevo', sujeto: 'Rosa', motivo: 'No contesta' }, 'Miguel'),
    acta(2, { tipo: 'cargo', sujeto: 'Nuria', rol: 'Anfitrión' }, 'Miguel'),
    acta(3, { tipo: 'cargo', sujeto: 'Ismael', rol: 'Técnico' }, 'Dirección'),
    acta(4, { tipo: 'cargo', sujeto: 'Ismael', rol: 'Participante' }, 'Dirección'),
    acta(5, { tipo: 'vuelta-a-la-cola', sujeto: 'Berta' }, 'Tomás'),
    acta(6, { tipo: 'declinacion', sujeto: 'Berta', motivo: 'No canta' }, 'Tomás')
  ];
  ok(ns(cargos, 'Rosa', 'Participante') === '1' && ns(cargos, 'Nuria', 'Anfitrión') === '2' && ns(cargos, 'Ismael', 'Participante') === '4'
     && ns(cargos, 'Berta', 'Participante') === '5',
     '  el relevo, el nombramiento (no el de Técnico, que saca de la casa) y la vuelta a la cola; la declinación la dice su tarjeta');
  ok(cargoQueDeja(cargos, cargos[3]) === 'Técnico' && cargoQueDeja(cargos, cargos[1]) === null && cargoQueDeja(cargos.slice(3), cargos[3]) === null,
     '  y de quien vuelve a Participante, el cargo que deja, si se lo dio el registro');

  const comicio = [
    acta(1, { tipo: 'ambito', comicio: 'c1', descripcion: 'Toda la organización · fuera pese al ámbito: Ismael', nombre: 'Junta' }),
    acta(2, { tipo: 'ambito', comicio: 'c1', descripcion: 'Sopranos · fuera pese al ámbito: Ismael', nombre: 'Junta' }),
    acta(3, { tipo: 'ambito', comicio: 'c2', descripcion: 'Toda la organización · fuera pese al ámbito: Ismael', nombre: 'Gala' }),
    acta(4, { tipo: 'marco', cambios: 'votos por participante, del margen de 10 a 30 al de 20 a 30' }, 'Dirección'),
    acta(5, { tipo: 'marco', cambios: 'votos por participante, del margen de 20 a 30 al de 25 a 30' }, 'Dirección'),
    acta(6, { tipo: 'marco', cambios: 'umbral mínimo de participación del 50 % al 55 %' }, 'Dirección'),
    acta(7, { tipo: 'marco', cambios: 'precio máximo por participante y comicio de 1,00 € a 1,00 US$' }, 'Dirección')
  ];
  const fueraDelMarco = ['20 votos por participante, fuera del margen de 25 a 30'];
  ok(ns(comicio, 'Ismael', 'Participante', { excluidaDe: ['c1'] }) === '2' && ns(comicio, 'Ismael', 'Participante', { excluidaDe: ['c1', 'c2'] }) === '2,3'
     && ns(comicio, 'Ismael', 'Participante') === '',
     '  de cada comicio que la deja fuera, la última declaración de su ámbito; si ninguno, ninguna');
  ok(ns(comicio, 'Lucía', 'Anfitrión', { fueraDelMarco }) === '5' && ns(comicio, 'Lucía', 'Anfitrión') === ''
     && ns(comicio, 'Lucía', 'Anfitrión', { fueraDelMarco: ['umbral del 50 %, por debajo del 55 % exigible'] }) === '6'
     && ns(comicio, 'Tomás', 'Gestor', { fueraDelMarco }) === '' && ns(comicio, 'Rosa', 'Participante', { excluidaDe: ['c1'] }) === '',
     '  al Anfitrión con algún comicio fuera, el último marco que movió ese margen, y no el que después cambió otro o la moneda; a nadie más; y lo que firmó ella, nunca');
  const dosCifras = [...fueraDelMarco, 'umbral del 50 %, por debajo del 55 % exigible'];
  ok(ns(comicio, 'Lucía', 'Anfitrión', { fueraDelMarco: dosCifras }) === '5,6' && dosCifras.map(m => elMarcoQueLaDejaFuera(comicio, m)?.n).join() === '5,6',
     '  y si dos cifras se salen por actas distintas, las dos: cada cifra, con la que la dejó fuera');

  const visitas = [
    acta(1, { tipo: 'visita', casa: 'Coral', motivo: 'Sin Anfitrión' }, 'Miguel'),
    acta(2, { tipo: 'relevo', sujeto: 'Rosa', motivo: 'No contesta' }, 'Miguel'),
    acta(3, { tipo: 'clave' }, 'Tomás'),
    acta(4, { tipo: 'cargo', sujeto: 'Nuria', rol: 'Anfitrión' }, 'Miguel'),
    acta(5, { tipo: 'visita' }, 'Miguel'),
    acta(6, { tipo: 'visita', casa: 'Coral', motivo: 'Censo corto' }, 'Ana'),
    acta(7, { tipo: 'visita' }, 'Ana')
  ];
  ok(ns(visitas, 'Berta', 'Participante', { lee: true }) === '5,7' && ns(visitas, 'Berta', 'Participante') === ''
     && ns(visitas, 'Rosa', 'Participante', { lee: true }) === '2,5,7',
     '  el fin de cada visita, a quien lee la casa, no su entrada, que la casa ve mientras dura; a quien no la lee, ninguno');
  const sellos = [10, 20, 35].map(hito => Object.values(selloDelRegistro(visitas.slice(0, 3).map(a => ({ ...a, eslabon: `e${a.n}` })), hito)).join(' '));
  ok(sellos.join() === '0 ,1 e1,3 e3', 'el sello de un registro cuenta sus actas de antes de un instante, y da el eslabón de la última');
  const cola = esperaEnLaCola([acta(1, { tipo: 'alta' }, 'Ana'), acta(2, { tipo: 'alta' }, 'Luis'), acta(3, { tipo: 'alta' }, 'Noa'),
    acta(4, { tipo: 'vuelta-a-la-cola', sujeto: 'Ana' }, 'Gil'), acta(5, { tipo: 'codigo-agotado' }, 'Luis')]);
  ok([...cola].join('; ') === 'Ana,40; Luis,50; Noa,30', 'cada alta espera desde su acta, o desde que volvió a la cola: devuelta, o con el código agotado');
  const cierra = laVisitaQueCierra(visitas, visitas[4]);
  ok(cierra?.entrada.n === 1 && cierra.firmadas.map(a => a.n).join() === '2,4' && laVisitaQueCierra(visitas, visitas[6])?.firmadas.length === 0
     && laVisitaQueCierra(visitas, visitas[1]) === null && laVisitaQueCierra(visitas.slice(4), visitas[4]) === null,
     '  cada salida, con su entrada y lo que el mismo Técnico firmó entre una y otra; sin entrada, o si no es una salida, nada');
  const delPersonal = [visitas, cargos, cotejos, comicio].map(registro => registro.filter(laFirmaElPersonal).map(a => a.n).join());
  ok(delPersonal.join(' | ') === '1,2,4,5,6,7 | 1,2 |  | 4,5,6,7',
     `  y solo firma el personal del servicio la visita, el relevo, el cargo de Anfitrión y el marco (${delPersonal.join(' | ')})`);
  const desde = new Date(2026, 11, 5, 10, 7).getTime();
  const fin = avisoDelActa({ acta: visitas[4], visita: { desde, motivo: 'Sin Anfitrión',
    firmadas: cierra.firmadas.map(a => fraseDelActa(a, { comicio: 'c1', compromiso: '' })) } });
  const enBlanco = avisoDelActa({ acta: visitas[6], visita: { desde, motivo: 'Censo corto', firmadas: [] } });
  ok(fin.frase === 'Finaliza la visita de soporte que empezó el 05/12/2026 a las 10:07 por este motivo: «Sin Anfitrión».'
     && fin.cambia === 'Mientras duraba, firmó 2 actas: «Releva de la anfitrionía a Rosa: No contesta» y «Asigna el rol Anfitrión a Nuria».'
     && /^No firmó ningún acta mientras duraba/.test(enBlanco.cambia),
     `  y se le dice desde cuándo, por qué y qué firmó: «${fin.frase} ${fin.cambia}»`);

  const verbo = (frase) => frase.replace(/^Te /, '').split(' ')[0].toLowerCase();
  const lector = { comicio: 'c1', compromiso: '' };
  const dichas = [...cotejos.slice(1, 3), cotejos[4], ...cargos.slice(0, 2), cargos[3], cargos[4], comicio[1], comicio[4], visitas[4]].map(a => ({
    acta: a, registro: fraseDelActa(a, lector),
    ...avisoDelActa({ acta: a, comicio: 'Junta', fuera: [{ comicio: 'Junta', motivos: ['40 votos por participante, fuera del margen de 1 a 30'] }] })
  }));
  ok(dichas.every(d => verbo(d.frase) === verbo(d.registro) && d.cambia.length > 0),
     `cada aviso lleva el verbo de su acta en el registro, y lo que cambia: ${dichas.map(d => verbo(d.frase)).join(', ')}`);
  const de = (tipo) => dichas.find(d => d.acta.tipo === tipo);
  ok(de('relevo').frase === 'Te releva de la anfitrionía por este motivo: «No contesta».'
     && de('cotejo').frase === 'Corrige tu vínculo de «Sopranos» a «Altos».'
     && de('ambito').frase === 'Declara el ámbito de «Junta» y te deja fuera por nombre.'
     && /^«Junta» queda fuera: 40 votos por participante, fuera del margen de 1 a 30\. Conserva su configuración/.test(de('marco').cambia),
     '  con el motivo del relevo, el vínculo de antes y el de ahora, el comicio que deja fuera y, del marco, en qué');
  // El aviso espera en el Inicio, y puede leerse con el alta ya cotejada, con
  // el censo ya fijado con el vínculo nuevo o con la cuenta de quien coteja sin
  // activar: cuenta el acta, y no cómo está hoy.
  const gestora = avisoDelActa({ acta: cotejos[1] });
  ok(gestora.cambia.startsWith('Con tu cuenta activada, cotejas las altas de la casa')
     && de('vuelta-a-la-cola').cambia === 'Con esta acta, dejó de constar como declinada y volvió a esperar su cotejo.'
     && de('ambito').cambia === 'En ese comicio, no firmas ni votas, y su registro administrativo guarda esta acta. En los demás de la casa, no cambia nada.'
     && de('cotejo').cambia === 'El nuevo cuenta en los comicios que aún no habían fijado su censo. Los censos fijados antes guardan el que tenías.',
     `  y sin afirmar lo que puede haber cambiado cuando se lee: «${gestora.cambia}», «${de('vuelta-a-la-cola').cambia}», «${de('ambito').cambia}», «${de('cotejo').cambia}»`);
  const vuelta = avisoDelActa({ acta: cargos[3], cargoQueDeja: 'Técnico' }), sinSaberlo = avisoDelActa({ acta: cargos[3] });
  ok(vuelta.cambia === 'Dejas de ser Técnico: firmas y votas como cualquiera, y lo que firmaste como Técnico sigue en el registro administrativo.'
     && /^Dejas el cargo que tenías/.test(sinSaberlo.cambia),
     `  y a quien vuelve a Participante, el cargo que deja: «${vuelta.cambia}»`);
}

// Las actas las escribe `polivoz.service.ts` en sus llamadas a las dos que
// anotan en un registro (`#actaEnComicio`, en el de un comicio, y
// `actaEnLaCasa`, en todos los de la casa), con su tipo escrito en la llamada.
// Que cada una vaya a la suya lo dicen sus tipos: la primera solo admite las
// actas que llevan comicio, y la segunda, las demás. Aquí se mira que no quede
// ningún tipo sin escribir.
console.log('\n— Y el servicio escribe cada tipo de acta —');
{
  const escritos = new Set(llamadasConActa(SERVICIO).flatMap(l => l.tipos));
  const sinEscribir = Object.keys(MATERIA_DEL_ACTA).filter(tipo => !escritos.has(tipo));
  const alNacer = 'despliegue,convocatoria,configuracion-al-nacer,calendario,semilla';
  ok(sinEscribir.join() === alNacer && alNacer.split(',').every(tipo => SERVICIO.includes(`{ tipo: '${tipo}', `)),
     `sus llamadas escriben los ${escritos.size} tipos que no nacen con el comicio; el despliegue, la convocatoria, el calendario, la semilla y la configuración que declara, al crearlo`
     + (sinEscribir.join() === alNacer ? '' : `: sin escribir, ${sinEscribir.join(', ')}`));
  ok(/actaDelCalendario\(calendario\)/.test(SERVICIO), 'y el compromiso lo redacta la función del calendario');
}

console.log('\n— Las monedas, y cómo se escribe un importe en cada una —');
{
  ok(MONEDAS.length === 19, `el servicio ofrece diecinueve monedas (${MONEDAS.length})`);
  ok(new Set(MONEDAS.map(m => m.codigo)).size === MONEDAS.length, 'sin códigos repetidos');
  ok(MONEDAS.every(m => /^[A-Z]{3}$/.test(m.codigo)), 'los códigos son ISO 4217, tres letras en mayúscula');
  ok(MONEDAS.every(m => m.nombre), 'y cada una trae su nombre');

  // Ni la libra ni el yen: la lista es la de los países donde se habla español.
  ok(!MONEDAS.some(m => ['GBP', 'JPY'].includes(m.codigo)),
     'y ninguna de fuera: ni la libra esterlina ni el yen');
  // Cuatro de las que la DEMO nombra en manuales y comprobaciones, para que
  // recortar la lista no rompa lo que se apoya en ellas.
  for (const c of ['EUR', 'USD', 'CLP', 'MXN']) ok(MONEDAS.some(m => m.codigo === c), `y está el ${c}`);

  // El euro abre la tabla: es la moneda de fábrica y el respaldo de `importeEn`
  // con un código que no existe. Si dejara de ser la primera, el respaldo
  // cambiaría sin que nadie lo decidiera. Las demás siguen por su nombre, para
  // que quien busca el peso chileno sepa dónde mirar.
  ok(MONEDAS[0].codigo === 'EUR' && MARCO_POR_DEFECTO.moneda === 'EUR',
     'el euro abre la tabla, que es de donde sale el respaldo, y es el de fábrica');
  const resto = MONEDAS.slice(1).map(m => m.nombre);
  const ordenado = [...resto].sort((a, b) => a.localeCompare(b, 'es'));
  ninguno(resto.flatMap((n, i) => n === ordenado[i] ? [] : [`«${n}», donde iría «${ordenado[i]}»`]),
          `y las otras ${resto.length} van en orden alfabético`, '; no: ');

  // Un código que el servicio no ofrece no es un marco: sus importes se
  // escribirían en euros.
  ok(MONEDAS.every(m => esMoneda(m.codigo)), 'las suyas se reconocen');
  ok(['XXX', 'eur', '', null, undefined, 3, {}].every(v => !esMoneda(v)),
     'y nada más: ni un código inventado, ni el suyo en minúsculas, ni un hueco');

  const cifras = MONEDAS.map(m => importeEn(1234.5, m.codigo).replace(/[^0-9]/g, ''));
  ok(new Set(cifras).size <= 2,
     `la cifra no se convierte al cambiar de moneda: ${MONEDAS.map((m, i) => m.codigo + ' ' + cifras[i]).join(', ')}`);

  ok(importeEn(1234.5, 'EUR') !== importeEn(1234.5, 'USD'), 'y un euro y un dólar no se escriben igual');

  // Los separadores son los del español, sea cual sea la moneda: un dólar es
  // «12.345,50 US$»; la moneda decide el símbolo y los decimales. El español no
  // agrupa millares por debajo de cinco dígitos: «1234,50 €» es correcto.
  ok(/12\.345,50/.test(importeEn(12345.5, 'EUR')),
     `el euro agrupa con punto y decimaliza con coma: ${importeEn(12345.5, 'EUR')}`);
  ok(/12\.345,50/.test(importeEn(12345.5, 'USD')),
     `y el dólar, exactamente igual: ${importeEn(12345.5, 'USD')}`);
  ok(cifraEn(12345.5, 2) === '12.345,50' && cifraEn(0.58075, 4) === '0,5808',
     `como una cifra sin moneda, con los decimales que se le piden: ${cifraEn(12345.5, 2)} y ${cifraEn(0.58075, 4)}`);

  ok(!/[.,]\d\d(\D|$)/.test(importeEn(1234.5, 'CLP')) && decimalesDeLaMoneda('CLP') === 0 && decimalesDeLaMoneda('EUR') === 2,
     `el peso chileno se escribe sin decimales: ${importeEn(1234.5, 'CLP')}`);

  // Un parámetro no es un cobro. Al dinero le pone los decimales la moneda (1,5
  // pesos se cobran como 2); al tope por persona, quien lo escribió, o la
  // cuenta pintada con el peso dejaría de multiplicar.
  ok(importeExactoEn(1, 'EUR') === importeEn(1, 'EUR'),
     `donde la moneda ya llega, no cambia nada: ${importeExactoEn(1, 'EUR')}`);
  ok(importeExactoEn(1, 'CLP') === importeEn(1, 'CLP'),
     `ni cuando el número puesto no tiene decimales: ${importeExactoEn(1, 'CLP')}`);
  ok(/1,5/.test(importeExactoEn(1.5, 'CLP')) && /2/.test(importeEn(1.5, 'CLP')),
     `pero un tope de 1,5 en pesos se escribe ${importeExactoEn(1.5, 'CLP')}, y cobrado sería ${importeEn(1.5, 'CLP')}`);
  ok(/0,5/.test(importeExactoEn(0.5, 'PYG')),
     `y el guaraní hace lo mismo: ${importeExactoEn(0.5, 'PYG')}`);
  // La coma flotante no se cuela: de 0,1 + 0,2 salen diecisiete decimales.
  ok((importeExactoEn(0.1 + 0.2, 'CLP').match(/\d/g) || []).length <= 5,
     `sin arrastrar la basura de la coma flotante: ${importeExactoEn(0.1 + 0.2, 'CLP')}`);

  ok(typeof importeEn(10, 'XXX') === 'string' && importeEn(10, 'XXX') === importeEn(10, 'EUR'),
     'y una moneda desconocida no da error: se usa el euro');
  ok(importeExactoEn(10, 'XXX') === importeExactoEn(10, 'EUR'),
     'y el tope, igual');
}

// Un marco incoherente bloquea el servicio entero: cada configuración se
// contrasta con él, y la casa solo ve que no puede guardar.
console.log('\n— Qué marco del servicio es admisible —');
{
  // El marco de la DEMO, importado del reglamento, que comparten el servicio y el
  // botón de restablecer del Propietario. Del fuente se lee el enlace: que el
  // servicio arranque de esta constante, o lo de abajo comprobaría una constante
  // sin uso.
  const marco = MARCO_POR_DEFECTO, vale = (cambio) => marcoCoherente({ ...marco, ...cambio });
  ok(/_marco = signal<Marco>\(\{\s*\.\.\.MARCO_POR_DEFECTO\s*\}\)/.test(SERVICIO),
     'el servicio arranca del marco de fábrica del reglamento, no de un literal suyo');

  // Los cinco campos que la pantalla ofrece devolver existen en el marco y son
  // los de esa tarjeta, no el marco entero: el precio y la moneda están en
  // otra, y el botón actuaría sobre lo que no se ve.
  ok(RANGOS_DEL_MARCO.length === 5, `los campos de los rangos del marco son cinco (${RANGOS_DEL_MARCO.length})`);
  ok(RANGOS_DEL_MARCO.every(c => Object.hasOwn(marco, c)), 'y los cinco existen en el marco de fábrica');
  ok(!RANGOS_DEL_MARCO.includes('precioMaxPorUsuario') && !RANGOS_DEL_MARCO.includes('moneda'),
     'y no arrastran ni el precio ni la moneda, que están en otra tarjeta');
  ok(new Set(RANGOS_DEL_MARCO).size === RANGOS_DEL_MARCO.length, 'sin repetidos');

  ok(Object.keys(marco).length === 7, `el marco con que arranca la DEMO tiene ${Object.keys(marco).length} campos`);
  ninguno(['plazoMinDias', 'plazoMaxDias', 'verificacionMinDias', 'verificacionMaxDias'].filter(k => k in marco),
          'y ninguna duración: las fija el calendario de cuatro semanas, no el marco');
  ok(!Object.values(marco).some(v => typeof v === 'boolean'),
     'y ni un solo booleano: el marco no concede ni retira nada, solo acota');

  for (const campo of Object.keys(marco).filter(k => typeof marco[k] === 'number')) {
    ok([Infinity, -Infinity, NaN, String(marco[campo])].every(valor => !vale({ [campo]: valor })),
       campo + ': rechaza cifras no finitas y texto numérico antes de guardar');
  }

  ok(!vale({ moneda: 'XYZ' }), 'una moneda que el servicio no ofrece no es un marco: al formatear tumbaría la pantalla del precio');
  // El techo de la tarifa, que no es de mercado: sin él, una enorme desborda la
  // liquidación a Infinity, que se guarda como null.
  ok(Number.isFinite(1e9 * PRECIO_MAXIMO_POR_USUARIO * 1e4),
     `mil millones de asientos a la tarifa máxima, ${PRECIO_MAXIMO_POR_USUARIO}, en diez mil comicios, siguen siendo una cifra`);

  // Cada condición, tumbada una a una y casilla a casilla, como lo enseña la
  // Dirección: cada marco roto lo acusa solo su casilla, con su motivo, y
  // ninguno pasa `marcoCoherente`. Una casilla muda dejaría el botón de guardar
  // apagado sin motivo visible.
  const casillas = [
    [{ umbralParticipacionMin: -1 }, 'umbral', true], [{ umbralParticipacionMin: 101 }, 'umbral', true],
    [{ umbralParticipacionMin: NaN }, 'umbral', true],
    [{ votosMin: null }, 'votos', 'faltan'], [{ votosMax: Infinity }, 'votos', 'faltan'],
    // Un mínimo y un máximo iguales no dejan margen.
    [{ votosMin: 0 }, 'votos', 'suelo'], [{ votosMin: 30, votosMax: 30 }, 'votos', 'orden'],
    [{ caracteresMin: '100' }, 'caracteres', 'faltan'], [{ caracteresMin: 49 }, 'caracteres', 'suelo'],
    [{ caracteresMin: 1000, caracteresMax: 1000 }, 'caracteres', 'orden'], [{ caracteresMin: 1000, caracteresMax: 999 }, 'caracteres', 'orden'],
    [{ precioMaxPorUsuario: '1' }, 'precio', 'cifra'], [{ precioMaxPorUsuario: NaN }, 'precio', 'cifra'],
    [{ precioMaxPorUsuario: -0.01 }, 'precio', 'negativo'],
    [{ precioMaxPorUsuario: PRECIO_MAXIMO_POR_USUARIO + 0.01 }, 'precio', 'techo'], [{ precioMaxPorUsuario: Infinity }, 'precio', 'techo'],
    // Votos, caracteres y porcentajes se cuentan de uno en uno.
    [{ votosMin: 10.5 }, 'votos', 'decimales'], [{ votosMax: 30.5 }, 'votos', 'decimales'],
    [{ caracteresMin: 99.9 }, 'caracteres', 'decimales'], [{ caracteresMax: 1000.1 }, 'caracteres', 'decimales'],
    [{ umbralParticipacionMin: 50.5 }, 'umbral', true]
  ];
  const malAcusados = casillas.filter(([cambio, casilla, motivo]) => {
    const fallos = fallosDelMarco({ ...marco, ...cambio });
    return fallos[casilla] !== motivo || vale(cambio) || Object.entries(fallos).some(([otra, fallo]) => otra !== casilla && fallo);
  });
  ninguno(malAcusados.map(([cambio]) => enClaro(cambio)),
          `los ${casillas.length} marcos rotos los acusa su casilla, con su motivo, y solo ella`, '; no: ');
  // Los bordes exactos, donde un `<` por un `<=` no se nota: el umbral admite
  // el 0 y el 100, y el precio, el cero, su techo y no declararse, que es
  // gratuito.
  const coherentes = [{}, { umbralParticipacionMin: 0 }, { umbralParticipacionMin: 100 }, { votosMin: 1 }, { caracteresMin: 50 },
    { precioMaxPorUsuario: 0 }, { precioMaxPorUsuario: undefined }, { precioMaxPorUsuario: PRECIO_MAXIMO_POR_USUARIO }];
  ninguno(coherentes.filter(cambio => !vale(cambio) || Object.values(fallosDelMarco({ ...marco, ...cambio })).some(Boolean)).map(enClaro),
          'y el marco con que arranca el servicio es admisible, también en los bordes, sin que lo acuse ninguna casilla', '; no con ');
}

// En qué fase cae un comicio no se pregunta aquí: sale del calendario
// comprometido, y lo vigila `pruebas/tests/calendario.test.mjs`.

console.log('\n— Con qué nace un comicio —');
{
  // Una sola regla para el servicio y la siembra.
  const fabrica = configAlNacer(MARCO_POR_DEFECTO);
  ok(fabrica.votosPorParticipante === VOTOS_AL_NACER && fabrica.maxCaracteres === CARACTERES_AL_NACER
     && fabrica.umbralParticipacion === UMBRAL_AL_NACER
     && Object.keys(fabrica).length === 3,
     `con el marco de fábrica, ${VOTOS_AL_NACER} votos, ${CARACTERES_AL_NACER} caracteres y un umbral del ${UMBRAL_AL_NACER} %, y nada más: el antifaz, la mensajería y el plazo del olvido son reglas, no configuración`);
  const estrecho = { ...MARCO_POR_DEFECTO, votosMin: 25, votosMax: 30, caracteresMin: 100, caracteresMax: 400, umbralParticipacionMin: 70 };
  const ancho = { ...MARCO_POR_DEFECTO, votosMin: 1, votosMax: 12 }, largo = { ...MARCO_POR_DEFECTO, caracteresMin: 600, caracteresMax: 1000 };
  const nace = configAlNacer(estrecho);
  ok(nace.votosPorParticipante === 25 && nace.maxCaracteres === 400 && nace.umbralParticipacion === 70
     && configAlNacer(ancho).votosPorParticipante === 12 && configAlNacer(largo).maxCaracteres === 600,
     'y cada cifra que cae fuera del marco que rige, llevada a su borde (también el de abajo de la extensión): nace dentro de él');
  ok([estrecho, ancho, largo, MARCO_POR_DEFECTO].every(m => configAdmisible(configAlNacer(m), m, NINGUNA_COMPROMETIDA)),
     '  y lo que nace se puede guardar tal cual');
}

// El marco y la configuración de ejemplo de lo que sigue: lo que se puede
// guardar y en qué se sale del marco un comicio guardado se miden con la misma
// vara. Congelados: una sección que los tocara cambiaría las demás.
const MARCO = Object.freeze({ precioMaxPorUsuario: 1.5, umbralParticipacionMin: 50, votosMin: 5, votosMax: 30, caracteresMin: 200, caracteresMax: 1000, moneda: 'EUR' });
const CFG = Object.freeze({ votosPorParticipante: 20, maxCaracteres: 500, umbralParticipacion: 60 });
const BORDES = [{ votosPorParticipante: 5 }, { votosPorParticipante: 30 }, { maxCaracteres: 200 }, { maxCaracteres: 1000 }, { umbralParticipacion: 50 }];
// Las cifras que se dan por comprometidas, con su nombre: las demás, no. El
// servicio compromete el umbral con la ratio, al abrirse la Votación, y la
// extensión antes, al abrirse la Publicación; la regla las admite por
// separado, y aquí se prueban así.
const comprometidas = (cuales) => ({ ...NINGUNA_COMPROMETIDA, ...cuales });

// La soberanía de la casa frente al marco del servicio, con una excepción:
// lo ya comprometido queda exento. Una ratio ejercida no se revalida con un
// marco posterior: nadie puede cambiarla y el comicio quedaría bloqueado.
//
// Si está comprometida lo dice el calendario, y aquí entra como argumento. Que
// el servicio lo pregunte bien y restaure en silencio lo comprometido lo
// comprueban, con navegador, `marco` (la extensión, en la Publicación) y `fase`
// (la ratio, que sigue fija en la Votación).
console.log('\n— Qué configuración puede guardar un Anfitrión —');
{
  const admite = (cambio, cuales) => configAdmisible({ ...CFG, ...cambio }, MARCO, comprometidas(cuales));

  ok(admite({}), 'una configuración dentro del marco se puede guardar');
  for (const [cuales, cuando] of [[{}, 'antes de la Votación'], [{ votos: true }, 'con la ratio ya comprometida']]) {
    for (const campo of ['votosPorParticipante', 'maxCaracteres', 'umbralParticipacion']) {
      ok([Infinity, -Infinity, NaN, String(CFG[campo]), null, undefined].every(valor => !admite({ [campo]: valor }, cuales)),
        `${campo}: rechaza tipos y cifras no serializables, también ${cuando}`);
    }
  }

  ok(admite({ umbralParticipacion: 100 }), 'un umbral del 100 % es exigente, no inadmisible');
  ok(BORDES.every(c => admite(c)), 'y los bordes de cada rango entran');

  // La exención de lo comprometido, cifra a cifra: cada una exime lo suyo.
  const ratio = { votos: true }, ratioYUmbral = { votos: true, umbral: true };
  ok(admite({ votosPorParticipante: 99 }, ratio), 'una ratio comprometida no se revalida: se ejerció con cada voto ya registrado');
  ok(!admite({ maxCaracteres: 10 }, ratio), 'la ratio comprometida no exime la extensión: diez caracteres siguen sin caber');
  ok(!admite({ umbralParticipacion: 10 }, ratio), 'ni el umbral, si no está comprometido con ella');
  ok(admite({ umbralParticipacion: 10 }, ratioYUmbral) && !admite({ umbralParticipacion: 55.5 }, ratioYUmbral),
     'comprometido, sí: ya no puede cambiar, y solo se le pide ser una cifra entera');

  // Con decimales, el techo truncaría la ratio en silencio, la sala contaría
  // medio carácter y el acta llevaría punto decimal: dentro del rango, tampoco.
  ok([{ votosPorParticipante: 12.5 }, { maxCaracteres: 333.3 }, { umbralParticipacion: 55.5 }].every(c => !admite(c)),
     'las tres cifras son enteras: 12,5 votos, 333,3 caracteres o un umbral del 55,5 % no se guardan');
  ok(!admite({ votosPorParticipante: 12.5 }, ratio) && admite({ votosPorParticipante: 12 }, ratio),
     'y la exención de la ratio comprometida es de rango, no de tipo: tampoco ella admite decimales');

  // Qué casillas se salen, como las enseña la pantalla del Anfitrión: por
  // debajo o por encima de su margen, o sin ser una cifra.
  const acusadas = (cambio, cuales) => Object.entries(cifrasFueraDelMarco({ ...CFG, ...cambio }, MARCO, comprometidas(cuales)))
    .filter(([, falla]) => falla).map(([casilla]) => casilla).join();
  const casillaDe = { votosPorParticipante: 'votos', maxCaracteres: 'caracteres', umbralParticipacion: 'umbral' };
  const salidas = [{ votosPorParticipante: 4 }, { votosPorParticipante: 31 }, { votosPorParticipante: NaN }, { maxCaracteres: 199 }, { maxCaracteres: 1001 },
    { maxCaracteres: '500' }, { maxCaracteres: null }, { umbralParticipacion: 49 }, { umbralParticipacion: 101 }, { umbralParticipacion: null }];
  ninguno(salidas.filter(c => admite(c) || acusadas(c) !== casillaDe[Object.keys(c)[0]]).map(enClaro),
          `las ${salidas.length} salidas del marco se rechazan, y las acusa su casilla, y solo ella`, '; no: ');
  ok(acusadas({}) === '' && acusadas({ votosPorParticipante: 99 }, ratio) === ''
     && acusadas({ votosPorParticipante: NaN }, ratio) === 'votos' && acusadas({ maxCaracteres: 10 }, ratio) === 'caracteres',
     'y dentro del marco no acusa ninguna; la ratio comprometida, solo si deja de ser una cifra');
  ok(acusadas({ umbralParticipacion: 10 }, ratioYUmbral) === '' && acusadas({ umbralParticipacion: null }, ratioYUmbral) === 'umbral',
     'y el umbral comprometido, lo mismo');
  const extension = { caracteres: true };
  ok(acusadas({ maxCaracteres: 10 }, extension) === '' && acusadas({ maxCaracteres: '500' }, extension) === 'caracteres'
     && acusadas({ votosPorParticipante: 99 }, extension) === 'votos',
     'y la extensión comprometida, también, sin eximir la ratio, que aún se ajusta');

  ok(configPosible(CFG), 'una configuración guardada dentro de lo posible vuelve');
  ok([{ votosPorParticipante: 12.5 }, { maxCaracteres: 150.5 }, { umbralParticipacion: 55.5 }]
       .every(c => !configPosible({ ...CFG, ...c })) && configPosible({ ...CFG, votosPorParticipante: 99 }),
     'ni cifras con decimales, con cualquier marco: un fichero editado a mano no trae medio carácter');
  // Un marco más ancho que el de fábrica deja guardar esas cifras, y la recarga
  // las tiene que admitir.
  ok(configPosible({ ...CFG, votosPorParticipante: SUELO_DE_VOTOS, maxCaracteres: SUELO_DE_CARACTERES, umbralParticipacion: 0 })
     && !configPosible({ ...CFG, maxCaracteres: SUELO_DE_CARACTERES - 1 }) && !configPosible({ ...CFG, votosPorParticipante: SUELO_DE_VOTOS - 1 }),
     `y con cualquier marco coherente, desde ${SUELO_DE_VOTOS} voto, ${SUELO_DE_CARACTERES} caracteres y un umbral del 0 %, aunque el de fábrica pida más; por debajo de los suelos, no`);
}

// Lo que una propuesta mueve de la configuración, y lo que repone en silencio.
// Que el servicio pregunte con lo comprometido y que lo repuesto llegue a
// guardarse lo comprueban, con navegador, `marco` (la extensión) y `fase` (la
// ratio); que un borrador no lo devuelva a la pantalla, `pendiente`.
console.log('\n— Lo que mueve una propuesta, y lo que no mueve nunca —');
{
  const PREVIA = CFG, ORDEN = Object.keys(PREVIA).join();
  const propone = (cambios, cuales) => configPropuesta(PREVIA, cambios, comprometidas(cuales));

  // Con cambios al azar: lo comprometido no se mueve, cada cifra por su lado, y
  // lo demás llega tal cual. También vacío: un campo borrado no se repone en
  // silencio, y así no se contesta «guardado» a lo que no se pidió. Y solo los
  // campos de una configuración, en el orden del tipo: pedir otro plazo de
  // olvido, o el antifaz o la mensajería apagados, no añade nada, porque son
  // reglas. El azar va sembrado, como en el resto de la batería, y el mensaje
  // dice el primer caso que falla: así se repite.
  const valores = [0, 1, 7, 20, 99, 500, -3, 1.5, NaN, Infinity, null, undefined, '20', true, false, {}];
  const tirada = azarSembrado(19);
  const azar = () => valores[Math.floor(tirada() * valores.length)];
  let raras = 0, primera = '';
  for (let i = 0; i < 400; i++) {
    const cambios = {};
    for (const k of [...Object.keys(PREVIA), 'diasOlvido', 'firmasDifuminadas', 'mensajeria']) if (tirada() < 0.5) cambios[k] = azar();
    const [comprometida, umbralComprometido, extensionComprometida] = [tirada() < 0.5, tirada() < 0.5, tirada() < 0.5];
    const r = configPropuesta(PREVIA, cambios, { votos: comprometida, caracteres: extensionComprometida, umbral: umbralComprometido });
    const esperado = (k) => Object.hasOwn(cambios, k) ? cambios[k] : PREVIA[k];
    const bien = Object.keys(r).join() === ORDEN
      && Object.is(r.votosPorParticipante, comprometida ? 20 : esperado('votosPorParticipante'))
      && Object.is(r.maxCaracteres, extensionComprometida ? PREVIA.maxCaracteres : esperado('maxCaracteres'))
      && Object.is(r.umbralParticipacion, umbralComprometido ? 60 : esperado('umbralParticipacion'));
    if (!bien && !raras++) {
      primera = `; la primera, con ${enClaro(cambios)}${comprometida ? ', la ratio comprometida' : ''}`
        + `${umbralComprometido ? ', el umbral comprometido' : ''}${extensionComprometida ? ', la extensión comprometida' : ''}, propone ${enClaro(r)}`;
    }
  }
  ok(raras === 0, `en 400 propuestas al azar, lo comprometido se queda, lo demás llega tal cual y nada más viaja (raras: ${raras}${primera})`);

  // Un «-0» es un cero, como en el marco: el campo numérico lo entrega así, y el
  // acta firmaría un cambio «del 0 % al 0 %» que no existe.
  const conCero = { ...PREVIA, umbralParticipacion: 0 };
  const conMenosCero = configPropuesta(conCero, { umbralParticipacion: -0, maxCaracteres: 300 }, NINGUNA_COMPROMETIDA);
  ok(Object.is(conMenosCero.umbralParticipacion, 0) && Object.is(propone({ votosPorParticipante: -0 }).votosPorParticipante, 0),
     'un «-0» se propone como cero, en el umbral y en cualquier cifra');
  ok(cambiosDeConfig(conCero, conMenosCero) === 'máximo de caracteres de 500 a 300',
     `  y con el umbral en 0, pedir «-0» y cambiar otra cifra no firma un umbral «del 0 % al 0 %»: «${cambiosDeConfig(conCero, conMenosCero)}»`);

  // Guardar sin cambios no deja acta: el servicio compara la propuesta con lo
  // guardado, casilla a casilla.
  ok(mismasCasillas(propone({}), PREVIA) && mismasCasillas(propone({ votosPorParticipante: 12 }, { votos: true }), PREVIA)
     && mismasCasillas(propone({ firmasDifuminadas: false, diasOlvido: 1 }), PREVIA),
     'proponer lo que había, o lo que no se mueve, deja la configuración igual casilla a casilla');
  ok(!mismasCasillas(propone({ maxCaracteres: 450 }), PREVIA) && !mismasCasillas(propone({ umbralParticipacion: '60' }), PREVIA)
     && !mismasCasillas(propone({ maxCaracteres: null }), PREVIA),
     'y una sola casilla distinta, aunque solo cambie el tipo o quede vacía, ya es un cambio');
  ok(!mismasCasillas({ ...PREVIA, colada: 1 }, PREVIA) && !mismasCasillas(PREVIA, { ...PREVIA, colada: 1 })
     && mismasCasillas({ precio: NaN }, { precio: NaN }),
     '  con las mismas casillas a cada lado, y sin que un NaN se distinga de sí mismo');

  ok(cambiosDeConfig(PREVIA, propone({})) === '', 'sin cambios, el acta no tiene nada que contar');
  ok(cambiosDeConfig(PREVIA, propone({ umbralParticipacion: 70, maxCaracteres: 300, votosPorParticipante: 12 }))
       === 'votos por participante de 20 a 12; máximo de caracteres de 500 a 300; umbral de participación del 60 % al 70 %',
     'y cada cifra que cambia se lee con la de antes y la de ahora, en el orden de la pantalla');

  const ACTUAL = Object.freeze({ ...MARCO_POR_DEFECTO, precioMaxPorUsuario: 2.5 });
  // El marco que daría lo pedido, y lo que su acta diría que cambia.
  const pide = (cambios) => marcoPropuesto(ACTUAL, cambios), firma = (cambios) => cambiosDelMarco(ACTUAL, pide(cambios));
  ok(Object.keys(pide({ colada: 1, votosMin: 3 })).join() === Object.keys(ACTUAL).join(),
     'del marco, sus casillas y solo ellas: una clave que no es suya no se guarda');
  ok(pide({ votosMin: 3 }).votosMin === 3 && pide({}).votosMax === ACTUAL.votosMax && pide({ moneda: 'USD' }).moneda === 'USD',
     'lo que se pide, se toma, y lo demás queda');
  ok(firma({}) === '', 'el marco sin cambios no tiene nada que contar');
  ok(firma({ votosMax: 25 }) === `votos por participante, del margen de ${ACTUAL.votosMin} a ${ACTUAL.votosMax} al de ${ACTUAL.votosMin} a 25`,
     'un extremo del margen se lee con el margen entero, antes y después, con palabras y sin raya');
  ok(firma({ umbralParticipacionMin: 55, caracteresMin: 200 })
       === `umbral mínimo de participación del ${ACTUAL.umbralParticipacionMin} % al 55 %; máximo de caracteres por contribución, del margen de ${ACTUAL.caracteresMin} a ${ACTUAL.caracteresMax} al de 200 a ${ACTUAL.caracteresMax}`,
     'y varias, con el umbral por delante');
  // El marco no tiene techo, y el acta firma lo que se lee.
  ok(firma({ caracteresMin: 1000, caracteresMax: 25000 })
       === `máximo de caracteres por contribución, del margen de ${ACTUAL.caracteresMin} a ${ACTUAL.caracteresMax} al de 1000 a 25.000`
     && cambiosDeConfig(PREVIA, propone({ maxCaracteres: 12500 })) === 'máximo de caracteres de 500 a 12.500'
     && cifrasDeConfig({ ...PREVIA, maxCaracteres: 12500 }) === `${PREVIA.votosPorParticipante} votos por participante, un máximo de 12.500 caracteres y un umbral de participación del ${PREVIA.umbralParticipacion} %`
     && motivosFueraDelMarco({ ...PREVIA, votosPorParticipante: 12345 }, ACTUAL)[0] === `12.345 votos por participante, fuera del margen de ${ACTUAL.votosMin} a ${ACTUAL.votosMax}`,
     '  las cifras de cinco o más dígitos llevan sus millares; las de cuatro, no');
  ok(firma({ precioMaxPorUsuario: 3 }) === 'precio máximo por participante y comicio de 2,50 € a 3,00 €'
     && firma({ moneda: 'USD' }) === 'precio máximo por participante y comicio de 2,50 € a 2,50 US$',
     '  el precio, en su moneda: cambiar solo la moneda también se lee en él');
  // Y sin `Intl`, como las demás cifras publicadas: con su escritura rota, el
  // acta dice lo mismo, y cada moneda lleva su símbolo y sus decimales, los de
  // la tabla de `moneda.ts`. También lo que se cobra: hay navegadores que dan
  // dos decimales al peso colombiano, y otros ninguno.
  const sinIntl = (f) => {
    const original = Intl.NumberFormat;
    Intl.NumberFormat = function () { throw new Error('el acta del marco ha pasado por Intl'); };
    try { return f(); } catch (e) { return e.message; } finally { Intl.NumberFormat = original; }
  };
  const enDolares = sinIntl(() => cambiosDelMarco(ACTUAL, { ...ACTUAL, moneda: 'USD', precioMaxPorUsuario: 12345.5 }));
  ok(enDolares === 'precio máximo por participante y comicio de 2,50 € a 12.345,50 US$',
     `  y sin \`Intl\`: con su escritura rota, el acta escribe el precio igual (${enDolares})`);
  ok(sinIntl(() => [importeExactoEn(1.5, 'CLP'), importeExactoEn(3, 'XAF'), importeExactoEn(0.1 + 0.2, 'PEN'), importeExactoEn(1234.125, 'EUR'), importeEn(1234.5, 'COP')].join(' | '))
       === '1,5\u00a0CLP | 3\u00a0XAF | 0,30\u00a0PEN | 1234,125\u00a0€ | 1235\u00a0COP'
     && MONEDAS.every((m) => /^1(,00)?\u00a0\S+$/.test(importeExactoEn(1, m.codigo))),
     '  con los decimales de su moneda como mínimo, los suyos hasta cuatro y el símbolo detrás, en las diecinueve monedas');
  ok([undefined, null].every(precioMaxPorUsuario => pide({ precioMaxPorUsuario }).precioMaxPorUsuario === 0),
     'un precio sin declarar es un servicio gratuito: guardado sin valor, la recarga no lo admitiría');
  ok(pide({}).precioMaxPorUsuario === 2.5 && pide({ precioMaxPorUsuario: 0 }).precioMaxPorUsuario === 0,
     'sin pedirlo, el precio que había; y pedido a cero, cero');
  const sinCifra = pide({ votosMax: undefined });
  ok(Object.hasOwn(sinCifra, 'votosMax') && sinCifra.votosMax === undefined && !marcoCoherente(sinCifra),
     'lo demás llega aunque llegue sin valor, y es `marcoCoherente` quien lo rechaza');

  // Lo guardado es lo firmado: ni un «-0» que el acta escribiría con su signo,
  // ni un precio con más decimales que los que escriben el acta y la fórmula.
  const sinSigno = pide({ precioMaxPorUsuario: -0, umbralParticipacionMin: -0 });
  ok(Object.is(sinSigno.precioMaxPorUsuario, 0) && Object.is(sinSigno.umbralParticipacionMin, 0) && marcoCoherente(sinSigno),
     'un «-0» es un cero, en el precio y en cualquier cifra del marco');
  ok(!cambiosDelMarco({ ...ACTUAL, precioMaxPorUsuario: 0 }, marcoPropuesto({ ...ACTUAL, precioMaxPorUsuario: 0 }, { precioMaxPorUsuario: -0 }))
     && mismasCasillas({ precio: 0 }, { precio: -0 }),
     '  y con 0 guardado, pedir «-0» no cambia nada: no hay acta «de 0,00 € a -0,00 €»');
  const falla = (precioMaxPorUsuario) => fallosDelMarco({ ...ACTUAL, precioMaxPorUsuario }).precio;
  ok([0.12345, 2.00001, 0.0000001].every(precio => falla(precio) === 'decimales' && !marcoCoherente(pide({ precioMaxPorUsuario: precio }))),
     'un precio con más de cuatro decimales no se guarda: el acta escribiría otro');
  ok(falla(0.1235) === null && pide({ precioMaxPorUsuario: 0.1 + 0.2 }).precioMaxPorUsuario === 0.3 && falla(0.1 + 0.2) === null,
     'con cuatro, sí; y el ruido de la coma flotante (0,1 + 0,2) se queda en su diezmilésima, sin acusarlo');
  ok(pide({ precioMaxPorUsuario: 0.01 + 0.2 }).precioMaxPorUsuario === 0.21, '  también el de 0,01 + 0,2, que por diez mil da un entero justo');
  // Un ruido negativo que redondea a cero tiene que dar un cero sin signo: si
  // no, el redondeo deja un «-0» y el acta firma «a -0,00 €».
  const ruidoNegativo = pide({ precioMaxPorUsuario: 0.3 - 0.1 - 0.2 });
  ok(Object.is(ruidoNegativo.precioMaxPorUsuario, 0)
     && cambiosDelMarco(ACTUAL, ruidoNegativo) === 'precio máximo por participante y comicio de 2,50 € a 0,00 €',
     '  y un ruido negativo (0,3 − 0,1 − 0,2) se queda en un cero sin signo: el acta no dice «a -0,00 €»');
}

// Misma vara, otra pregunta, y por eso dos funciones. Arriba se decide qué puede
// guardarse, con lo comprometido exento; aquí se cuenta un hecho, qué queda
// fuera del marco propuesto, para que quien lo estreche sepa a quién descoloca.
// Aquí no hay exención.
console.log('\n— En qué se sale del marco un comicio ya guardado —');
{
  const fuera = (cambio) => motivosFueraDelMarco({ ...CFG, ...cambio }, MARCO);

  ok(fuera({}).length === 0, 'un comicio dentro del marco no aparece en la lista');

  // Las tres dimensiones, una a una, cada una con su rango: «fuera de rango» a
  // secas no dice a qué ajustar.
  const dimensiones = [
    [{ votosPorParticipante: 40 }, '40 votos por participante, fuera del margen de 5 a 30'],
    [{ maxCaracteres: 100 }, '100 caracteres, fuera del margen de 200 a 1000'],
    [{ umbralParticipacion: 30 }, 'umbral del 30 %, por debajo del 50 % exigible']
  ];
  const mudas = dimensiones.filter(([cambio, texto]) => JSON.stringify(fuera(cambio)) !== JSON.stringify([texto]));
  ninguno(mudas.map(([cambio, texto]) => `se esperaba «${texto}» y salió ${JSON.stringify(fuera(cambio))}`),
          `las ${dimensiones.length} maneras de salirse dicen su rango, y cada una sale sola`, ': ', '; ');

  // El suelo de los votos es 1, y un marco estrechado después puede dejarlo
  // fuera.
  const uno = fuera({ votosPorParticipante: 1 });
  ok(JSON.stringify(uno) === JSON.stringify(['1 voto por participante, fuera del margen de 5 a 30']),
     `con un voto por participante, el motivo lo dice en singular: ${JSON.stringify(uno)}`);

  ok(fuera({ votosPorParticipante: 40, maxCaracteres: 100 }).length === 2,
     'un comicio puede salirse por más de un sitio, y se dicen todos');

  ninguno(BORDES.filter(c => fuera(c).length).map(enClaro), 'y un comicio justo en el borde de cada rango está dentro', '; no: ');
  ok([{ votosPorParticipante: 4 }, { votosPorParticipante: 31 }, { maxCaracteres: 199 }, { maxCaracteres: 1001 }, { umbralParticipacion: 49 }]
       .every(c => fuera(c).length === 1), 'y uno más allá, fuera');

  // Qué acta lo dejó fuera se sabe por el margen que nombran los dos textos, el
  // de lo que cambia y el de por qué se sale, también con un solo voto.
  const actas = [{ votosMax: 29 }, { caracteresMin: 201 }, { umbralParticipacionMin: 51 }, { moneda: 'USD' }, { precioMaxPorUsuario: 7 }]
    .map(cambio => cambiosDelMarco(MARCO, { ...MARCO, ...cambio }));
  const cuales = (cambio) => actas.flatMap((a, i) => mueveSuMargen(a, fuera(cambio)) ? [i] : []).join();
  const suyas = [{ votosPorParticipante: 1 }, { votosPorParticipante: 40 }, { maxCaracteres: 100 }, { umbralParticipacion: 30 }].map(cuales);
  ok(actas.every(a => a) && suyas.join(' ') === '0 0 1 2', `y el acta que lo dejó fuera es la que movió su margen, y no la del precio ni la de la moneda (${suyas.join(' ')})`);

  const conRatioVieja = { ...CFG, votosPorParticipante: 40 };
  ok(configAdmisible(conRatioVieja, MARCO, comprometidas({ votos: true })) && motivosFueraDelMarco(conRatioVieja, MARCO).length === 1,
     'una ratio ya ejercida puede guardarse tal cual y sigue estando fuera del marco: son dos preguntas, no una');
}

// Lo guardado lleva el acto con su forma (emparejamiento, voto o anulación) y
// nadie lo deduce de un texto: la prosa se escribe una vez, al publicar, y solo
// la escribe `textoDelActo`.
console.log('\n— Qué dice una fila del libro de Comparaciones —');
{
  // El texto exacto, porque se publica: va en el archivo descargable y bajo la
  // huella SHA-256 que se compromete al cierre. Cambiarlo cambia el documento
  // firmado.
  ok(textoDelActo({ tipo: 'emparejamiento', contendientes: ['2', '5'] }) === '2 vs. 5', 'un emparejamiento se escribe «2 vs. 5»');
  ok(textoDelActo({ tipo: 'emparejamiento', contendientes: ['5', '2'] }) === '5 vs. 2',
     'con sus dos contendientes EN EL ORDEN DE LA FILA, que es en el que se enseñaron');
  ok(textoDelActo({ tipo: 'voto', gana: '5' }) === 'Gana 5', 'un voto se escribe «Gana 5»');
  ok(textoDelActo({ tipo: 'anulado' }) === ACTA_ANULADA && ACTA_ANULADA === 'Anulado por derecho al olvido',
     `y una anulación, «${ACTA_ANULADA}»`);
  ok(textoDelActo({ n: 9, duelo: 8, votante: 'Ana', fechada: 0, tipo: 'voto', gana: '5' }) === 'Gana 5',
     'ni el ordinal, ni el duelo, ni quién vota entran en el texto del acto');
}

console.log('\n— Por qué un documento ya no está a la vista —');
{
  // Tres estados, no dos: vencido el olvido programado, no se anuncia como
  // futura la publicación de una votación ya cerrada.
  const a = textoDelOlvido(180, '13/04/2027 a las 12:00'), b = textoDelOlvido(30, '14/11/2026 a las 11:00, hora de Madrid');

  ok(/ya no se publica/i.test(a.titulo), `el título dice que ya no, y no que aún no: «${a.titulo}»`);
  ok(!/(se publicará|aún no|aún)/i.test(a.titulo + a.texto),
     'y en ninguna de las dos frases promete una publicación por venir');

  // Quien lea una sola frase, el título o el texto de debajo, sabe cuánto duró.
  ok(a.titulo.includes('180') && b.titulo.includes('30') && !b.titulo.includes('180'),
     'el título dice los días del comicio, y no una cifra escrita a mano');

  ok(/no se ha borrado nada/i.test(a.texto) && /decálogo/i.test(a.texto),
     'y el texto dice qué derecho es y que no se ha borrado nada');

  // Como todo cartel, desde cuándo en la primera frase, con fecha y hora: quien
  // llega meses después ha de saber desde cuándo falta el documento.
  const primera = (t) => t.slice(0, t.indexOf('. ') + 1);
  ok(primera(a.texto) === 'Dejó de publicarse el 13/04/2027 a las 12:00, a los 180 días naturales del cierre de la votación.',
     `la primera frase dice desde cuándo, con fecha y hora: «${primera(a.texto)}»`);
  ok(primera(b.texto) === 'Dejó de publicarse el 14/11/2026 a las 11:00, hora de Madrid, a los 30 días naturales del cierre de la votación.',
     `y con otro momento y otro plazo, los suyos: «${primera(b.texto)}»`);
}

// La espera va del emparejamiento a su voto, y de abrir la sala de publicación
// a firmar. Es fácil de degradar sin notarlo: mientras la cuenta baje en
// pantalla, nadie mira si la puerta sigue cerrada. Aquí se pregunta por la
// puerta y por la cuenta que la pinta, sin navegador y en cada subida. Y por
// las dos esperas, que comparten la cuenta: basta que el mínimo de cinco
// minutos se pierda para que la firma se admita a los treinta segundos sin que
// cambie nada a la vista.
console.log('\n— La espera obligatoria, la del voto y la de la firma —');
// Cada acto, su espera y el mínimo con que se pregunta por ella: sin decirlo,
// el del voto.
const ESPERAS = [['votar', ESPERA_VOTO_MS, undefined], ['firmar', ESPERA_FIRMA_MS, ESPERA_FIRMA_MS]];
{
  const t0 = new Date('2026-05-05T10:00:00Z').getTime();
  ok(ESPERA_VOTO_MS === 30_000, `la espera del voto son treinta segundos (${ESPERA_VOTO_MS} ms)`);
  ok(ESPERA_FIRMA_MS === 300_000, `y la de la firma, cinco minutos (${ESPERA_FIRMA_MS} ms)`);
  for (const [acto, T, minimo] of ESPERAS) {
    const cumplida = (ms) => esperaCumplida(t0, t0 + ms, minimo), resta = (ms) => esperaRestanteMs(t0, t0 + ms, minimo);
    ok(!cumplida(0), `${acto} en el mismo instante en que empieza la espera, no`);
    ok(!cumplida(T - 1), '  ni un milisegundo antes de tiempo');
    ok(cumplida(T), '  y justo al cumplirse, sí');
    ok([T + 1, 3_600_000, 86_400_000].every(cumplida), '  y después, también, hasta el día siguiente: es un mínimo, no una ventana');
    // Lo contrario admitiría el acto instantáneo que la regla impide.
    ok(!cumplida(-60_000), '  y un duelo o una sala con hora futura no la da por cumplida');
    ok(resta(0) === T, `  sin tiempo transcurrido falta entera (${T} ms)`);
    ok(resta(10_000) === T - 10_000, '  a los diez segundos faltan diez menos');
    ok(resta(999_999) === 0, '  y nunca baja de cero, por mucho que se tarde');
  }
}

// Que a la fase le quepa la espera (que acabe estrictamente antes del cierre,
// para el duelo y para la firma) lo vigila
// `pruebas/tests/calendario.test.mjs` sobre `cabeActoEnCalendario`.

// Y el renglón que la cuenta, la misma promesa en palabras: si dijera «espera 0
// segundos» con la puerta cerrada, o desapareciera antes de tiempo, prometería
// un acto que `esperaCumplida` aún niega.
console.log('\n— El renglón de la espera —');
{
  // Con lo que queda, en milisegundos, y el acto, que sin decirlo es el voto.
  for (const [cuando, dicho, ms, acto] of [
    ['al servirse el duelo', 'Espera 30 segundos para votar', ESPERA_VOTO_MS],
    ['con doce segundos por delante', 'Espera 12 segundos para votar', 12_000],
    ['un segundo exacto va en singular', 'Espera 1 segundo para votar', 1000],
    ['y por encima vuelve el plural', 'Espera 2 segundos para votar', 1001],
    // Se redondea hacia arriba: con cuatro décimas por delante no se puede
    // votar, y un renglón que dijera cero sobre una puerta cerrada confundiría.
    ['cuatro décimas se anuncian como un segundo, no como cero', 'Espera 1 segundo para votar', 400],
    ['y un milisegundo, también', 'Espera 1 segundo para votar', 1],
    ['cumplida la espera, el renglón desaparece', null, 0],
    ['y con la espera pasada de largo, también', null, -5000],
    // La firma cuenta minutos: «Espera 272 segundos para firmar» obliga a
    // dividir. Y dice firmar también con la contribución ya firmada: es el
    // verbo de su botón, «Firmar públicamente los cambios», y así la cuenta
    // cabe en un renglón.
    ['al abrirse la sala', 'Espera 5 minutos para firmar', ESPERA_FIRMA_MS, 'firmar'],
    ['con cuatro minutos y medio por delante', 'Espera 4 minutos y 32 segundos para firmar', 272_000, 'firmar'],
    ['el minuto exacto no arrastra segundos que no hay', 'Espera 1 minuto para firmar', 60_000, 'firmar'],
    ['y con un segundo de más, los dos en singular', 'Espera 1 minuto y 1 segundo para firmar', 61_000, 'firmar'],
    ['por debajo del minuto no asoman los minutos', 'Espera 59 segundos para firmar', 59_000, 'firmar'],
    ['y al cruzarlo redondeando, tampoco quedan segundos sueltos', 'Espera 1 minuto para firmar', 59_001, 'firmar'],
    ['los minutos, en plural', 'Espera 2 minutos para firmar', 120_000, 'firmar'],
    ['y sin acto sigue siendo el voto', 'Espera 2 minutos para votar', 120_000],
    ['cumplida la espera de la firma, el renglón desaparece', null, 0, 'firmar']
  ]) ok(textoDeEspera(ms, acto) === dicho, `${cuando}: ${textoDeEspera(ms, acto) ?? 'nada'}`);
  ok(motivoDeEspera('votar') === 'espera de treinta segundos para votar' && motivoDeEspera('firmar') === 'espera de cinco minutos para firmar',
     'el motivo fijo de la barra bloqueada, sin la cifra que corre, dice las mismas duraciones que las esperas');

  for (const [acto, T, minimo] of ESPERAS) {
    const desacuerdos = [], ceros = [];
    for (let ms = 0; ms <= T + 1000; ms += 25) {
      const renglon = textoDeEspera(esperaRestanteMs(0, ms, minimo), acto);
      if ((renglon === null) !== esperaCumplida(0, ms, minimo)) desacuerdos.push(ms);
      if (/\b0 (minutos?|segundos?)\b/.test(renglon ?? '')) ceros.push(renglon);
    }
    ninguno(desacuerdos.slice(0, 1), `al ${acto}, hay renglón exactamente mientras la puerta está cerrada`, '; no a los ms ');
    ninguno(ceros.slice(0, 1), '  y nunca se anuncia un cero');
  }
}

console.log('\n— El reparto de quien firma, del que cuelga el techo y la viabilidad —');
{
  // C(n−1, 2): la propia no entra en su sorteo, así que reparte sobre una menos.
  ok(comparacionesDeQuienFirma(7) === 15, 'con siete contribuciones, quince comparaciones');
  ok(comparacionesDeQuienFirma(21) === 190, 'con veintiuna, ciento noventa');
  ok(comparacionesDeQuienFirma(3) === 1, 'con tres, exactamente una');

  // La frontera: con dos contribuciones vigentes no hay comicio. Quien firma una
  // no tiene pareja ajena, el techo común vale cero y no vota nadie (tampoco quien
  // no firmó: el techo lo fija el reparto más pequeño).
  ok(comparacionesDeQuienFirma(2) === 0, 'con DOS no hay ninguna: el comicio no llega a votarse');
  ok(comparacionesDeQuienFirma(1) === 0 && comparacionesDeQuienFirma(0) === 0,
     'con una o con ninguna, tampoco');
  ok(comparacionesDeQuienFirma(-4) === 0 && comparacionesDeQuienFirma(3.9) === 1,
     'un número negativo da cero y uno con decimales se trunca');

  ok(parejasDistintas(0) === 0 && parejasDistintas(1) === 0 && parejasDistintas(2) === 1
     && parejasDistintas(3) === 3 && parejasDistintas(7) === 21,
     'de n contribuciones salen C(n, 2) parejas: ninguna con una, una con dos, veintiuna con siete');
  ok(parejasDistintas(-3) === 0 && parejasDistintas(4.7) === 6,
     'y tampoco se va a negativo ni admite fracciones');
  ok([0, 1, 2, 3, 4, 7, 21].every(n => comparacionesDeQuienFirma(n) === parejasDistintas(n - 1)),
     'el reparto de quien firma es el de una contribución menos, la suya');
}

console.log('\n— Y el techo de votos, del que cuelgan la sala de votación y la factura —');
{
  // Manda el menor de los dos: la ratio que se teclea y el reparto que existe.
  ok(techoDeVotos(20, 55) === 20, 'con cincuenta y cinco contribuciones la ratio manda: veinte');

  // Donde se nota el reparto: el término «juicio» de la factura no puede
  // dividir entre la ratio en bruto, un techo inalcanzable.
  ok(techoDeVotos(20, 3) === 1, 'con tres contribuciones y ratio veinte, el techo es uno');
  ok(techoDeVotos(20, 7) === 15, 'con siete y ratio veinte, quince para todo el mundo');

  // Nunca pasa del reparto, sea cual sea la ratio: así publicar no cuesta votos.
  const pasan = [];
  for (let vivas = 0; vivas <= 40; vivas++) {
    for (const ratio of [0, 1, 3, 15, 20, 200]) {
      const techo = techoDeVotos(ratio, vivas);
      if (techo > comparacionesDeQuienFirma(vivas) || techo > Math.max(0, Math.floor(ratio))) {
        pasan.push(`${ratio}/${vivas}`);
      }
    }
  }
  ninguno(pasan.slice(0, 3), `y en las ${41 * 6} combinaciones probadas no pasa ni del reparto ni de la ratio`, '; sí con ');

  ok(techoDeVotos(-4, 55) === 0 && techoDeVotos(0, 55) === 0, 'una ratio de cero o negativa da un techo de cero');
  ok(techoDeVotos(20.9, 55) === 20, 'y una con decimales se trunca, no se redondea hacia arriba');

  // Los encuentros previstos, de los que sale el bloque del sorteo, cuentan el
  // techo y no la ratio: la congelación y la siembra los sacan de aquí.
  ok(encuentrosEsperados(60, 20, 55) === 1200 && encuentrosEsperados(25, 15, 21) === 375,
     'los encuentros previstos son el censo por el techo: 60 × 20 y 25 × 15');
  ok(encuentrosEsperados(10, 20, 3) === 10,
     'y con tres contribuciones, cuyo techo es uno, diez personas esperan diez encuentros, no doscientos');

  // Lo que se anuncia al Anfitrión: cuántas contribuciones pide su ratio, la menor
  // cantidad con la que el techo deja de recortarla.
  ok(contribucionesParaRatio(15.9) === contribucionesParaRatio(15),
     'una ratio con decimales pide las contribuciones de su parte entera, que es lo que el techo deja votar');
  const anuncios = [];
  for (let ratio = 1; ratio <= 300; ratio++) {
    const n = contribucionesParaRatio(ratio);
    if (techoDeVotos(ratio, n) !== ratio || techoDeVotos(ratio, n - 1) === ratio) anuncios.push(ratio);
  }
  ninguno(anuncios.slice(0, 5), 'y con cualquier ratio hasta trescientos, con esas el techo la alcanza y con una menos, no', '; no con ');
  // Sin tope: el marco admite cualquier ratio entera, y quinientas
  // contribuciones dan a quien firma C(499, 2) = 124.251 parejas. Más allá, y
  // en cada ratio que llena justo un reparto (con la raíz exacta, donde un
  // error de redondeo daría una de más o de menos), la cifra es la menor.
  const alcanza = (ratio) => {
    const n = contribucionesParaRatio(ratio);
    return techoDeVotos(ratio, n) === ratio && (n === 2 || techoDeVotos(ratio, n - 1) < ratio);
  };
  const exactas = Array.from({ length: 3000 }, (_, i) => parejasDistintas(i + 2));
  // Con la última, la raíz, en coma flotante, se queda una contribución corta
  // (117.448.095) y hace falta la corrección hacia arriba.
  const lejanas = [124_251, 124_252, 1e6, 123_456_789, 4_999_950_000, 4_999_950_001, 1e12, 2 ** 40, 6_897_027_333_392_372];
  const fallan = [...exactas, ...exactas.map(x => x + 1), ...lejanas].filter(r => !alcanza(r));
  ok(contribucionesParaRatio(124_252) === 501 && contribucionesParaRatio(6_897_027_333_392_372) === 117_448_096 && fallan.length === 0,
     `y más allá de quinientas contribuciones, y en cada ratio que llena justo un reparto, también${fallan.length ? `: ${fallan.slice(0, 5)}` : ''}`);
  ok(contribucionesParaRatio(0) === 2 && contribucionesParaRatio(-5) === 2 && contribucionesParaRatio(NaN) === 2,
     'sin ratio, las dos que pide cualquier comparación');
}

console.log('\n— Y el techo por tramos, que escribe la cabecera del libro —');
{
  // Cinco personas en el censo congelado (números 1 a 5, filas 10 a 14) y siete
  // vigentes al abrirse la Votación. Las de los números 2, 3 y 4 retiraron la
  // suya con un olvido, la del 4 tras el cierre: su acta no está entre las que
  // llevaba entonces el registro. La del 5 no había firmado.
  const congelacion = (ratio, candidatos) => ({ censo: [1, 2, 3, 4, 5].map(n => ({ fila: 9 + n, vinculo: '', numero: n })),
    contribuciones: {}, huellas: {}, candidatos, encuentros: 0, ratio, umbral: 0 });
  const retiradas = [11, 12, 13].map(fila => ({ id: `r${fila}`, firmada: 0, hoja: '', estado: 'retirada', fila }));
  const olvido = (numeros, fechada) => ({ tipo: 'olvido', numeros, filas: {}, n: 0, fechada, firma: '' });
  const registro = [
    { tipo: 'semilla', huella: 'h', n: 0, fechada: 100, firma: '' },
    olvido({ c1: 2 }, 200),            // se lleva una: baja
    olvido({ c1: 5 }, 300),            // no firmaba: no baja nada
    olvido({ c2: 3 }, 350),            // de otro comicio
    olvido({ c1: 3 }, 400)             // se lleva otra: baja
  ];
  const tramos = tramosDelTecho(congelacion(20, 7), retiradas, registro, 'c1');
  ok(tramos.length === 3 && tramos[0].desde === null && tramos[0].vigentes === 7,
     'el primero es el de la apertura, con las siete vigentes; los olvidos que se llevaron una antes del cierre abren uno cada uno');
  ok(tramos[1].desde?.ordinal === 2 && tramos[1].desde?.fechada === 200 && tramos[2].desde?.ordinal === 5 && tramos[2].desde?.fechada === 400
     && tramos[1].vigentes === 6 && tramos[2].vigentes === 5,
     'cada uno, desde su acta, por su ordinal en el registro del comicio y su hora, con una vigente menos');
  ok(tramos.every(t => t.techo === techoDeVotos(20, t.vigentes)) && tramos[0].techo > tramos[1].techo && tramos[1].techo > tramos[2].techo,
     'y con el techo que dan la ratio y sus vigentes, cada vez más bajo');
  ok(tramosDelTecho(congelacion(20, 7), retiradas.slice(0, 1), registro, 'c1').length === 2,
     'un olvido sin contribución retirada no baja nada');

  // Con ratio tres, la primera retirada deja el techo en tres, y la segunda lo
  // baja a uno: no abre tramo la primera, pero cuenta.
  const conRatio = tramosDelTecho(congelacion(3, 5), retiradas, registro, 'c1');
  ok(conRatio.length === 2 && conRatio[1].desde?.ordinal === 5 && conRatio[1].vigentes === 3
     && conRatio.every(t => t.techo === techoDeVotos(3, t.vigentes)) && conRatio[0].techo !== conRatio[1].techo,
     'un olvido que no cambia el techo no abre tramo, pero el siguiente cuenta con él');
  ok(JSON.stringify(tramosDelTecho(congelacion(20, 7), [], [], 'c1')) === JSON.stringify([{ desde: null, vigentes: 7, techo: techoDeVotos(20, 7) }]),
     'y sin olvidos queda el de la apertura');
}

console.log('\n— Y si la participación alcanza el umbral —');
{
  // El caso que el redondeo daría por bueno: 50 de 84 es un 59,52 %.
  ok(participacionDe(84, 50).pct === 59, 'la cifra que se enseña va truncada: 50 votantes de 84 dicen 59 %, y no los 60 del umbral que no alcanzan');

  const discrepan = [], malos = [];
  for (let verificados = 0; verificados <= 120; verificados++) {
    for (let votantes = 0; votantes <= verificados; votantes++) {
      const p = participacionDe(verificados, votantes);
      for (let umbral = 0; umbral <= 100; umbral += 1) {
        const veredicto = umbralAlcanzado(p, umbral);
        if (veredicto !== (p.pct >= umbral)) discrepan.push(`${votantes}/${verificados} con ${umbral}`);
        // El oráculo, en coma flotante y con holgura: un empate alcanza.
        const diferencia = votantes / verificados - umbral / 100;
        if (verificados > 0 && veredicto !== (Math.abs(diferencia) < 1e-9 || diferencia > 0)) {
          malos.push(`${votantes}/${verificados} con ${umbral}`);
        }
      }
    }
  }
  ninguno(discrepan.slice(0, 3), 'en todo censo de hasta 120, la cifra truncada y el veredicto no se contradicen con ningún umbral entero', '; sí ');
  ninguno(malos.slice(0, 3), 'y el veredicto es el de la fracción exacta', '; no ');

  const nadie = participacionDe(0, 0);
  ok(nadie.pct === 0 && umbralAlcanzado(nadie, 0) && !umbralAlcanzado(nadie, 1),
     'sin nadie con derecho a voto, la participación es cero: alcanza un umbral de cero y ninguno más');
  ok(!umbralAlcanzado(participacionDe(84, 50), 59.6) && umbralAlcanzado(participacionDe(84, 50), 59.5),
     'y con un umbral con decimales manda la fracción, no la cifra');
}

console.log('\n— Y el suelo del 95 %, que es una frase y ha de ser cierta —');
{
  // Lo que dicen Referentes y `funcionamiento.md`: con menos de veinte no se
  // aparta ninguna, y la cifra es el mínimo.
  ok(sueloDel95([]) === 0 && apartadasDelSuelo(0) === 0, 'sin contribuciones, cero, y nada que apartar');
  ok(apartadasDelSuelo(19) === 0 && apartadasDelSuelo(20) === 1 && apartadasDelSuelo(39) === 1 && apartadasDelSuelo(40) === 2,
     'se aparta una de cada veinte: ninguna con diecinueve, una con veinte, dos con cuarenta');
  ok(minimoDeVisibilidad([]) === 0, 'sin contribuciones, el mínimo también es cero');

  // La frase, literalmente: al menos el 95 % apareció X veces o más, y X es el
  // mayor que lo cumple. Y a su lado, desde veinte, el mínimo, el índice como
  // lo define el diseño. Sobre listas al azar, con empates, de todos los
  // largos.
  let semilla = 7;
  const azar = (n) => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return semilla % n; };
  const falsas = [];
  for (let n = 1; n <= 120; n++) {
    for (let vuelta = 0; vuelta < 5; vuelta++) {
      const vistas = Array.from({ length: n }, () => azar(vuelta % 2 ? 6 : 60));
      const x = sueloDel95(vistas);
      const alcanzan = (v) => vistas.filter(c => c >= v).length * 100 >= 95 * n;
      if (!alcanzan(x) || alcanzan(x + 1)) falsas.push(`${n}:${vistas.join(',')}`);
      const minimo = minimoDeVisibilidad(vistas);
      if (minimo !== Math.min(...vistas) || minimo > x) falsas.push(`mínimo ${n}:${vistas.join(',')}`);
    }
  }
  ninguno(falsas.slice(0, 1), 'en seiscientas listas al azar, el 95 % alcanza el suelo y nadie podría decir uno mayor,'
    + ' y el mínimo es el de todas, nunca mayor que el suelo', '; no en ');
}

console.log('\n— Y cuándo entra el texto de una contribución, y cómo se mide —');
{
  ok(motivoTextoInadmisible('x'.repeat(500), 500) === null, 'el tope exacto entra');
  ok(motivoTextoInadmisible('x'.repeat(501), 500) === 'larga', 'uno más, no');

  // Vacía es tan inadmisible como larga: ocupa número público, entra en el sorteo
  // y sale en el CSV como una celda en blanco que nadie puede juzgar.
  ok(motivoTextoInadmisible('', 500) === 'vacia', 'la contribución vacía no es una contribución');
  ok(motivoTextoInadmisible('     ', 500) === 'vacia', 'ni la que solo trae espacios');
  ok(motivoTextoInadmisible(null, 500) === 'vacia' && motivoTextoInadmisible(undefined, 500) === 'vacia',
     'ni lo que ni siquiera es texto');

  // Ni la que no da nada que juzgar: el mínimo es del servicio, no un consejo
  // de la sala, y se cuenta como el tope, en caracteres y sobre lo que se firma.
  ok(motivoTextoInadmisible('De acuerdo', 500) === 'corta' && motivoTextoInadmisible('x'.repeat(MINIMO_DE_UNA_CONTRIBUCION - 1), 500) === 'corta',
     `por debajo de ${MINIMO_DE_UNA_CONTRIBUCION} caracteres, «corta»: «De acuerdo» no llega`);
  ok(motivoTextoInadmisible('x'.repeat(MINIMO_DE_UNA_CONTRIBUCION), 500) === null
     && motivoTextoInadmisible('😀'.repeat(MINIMO_DE_UNA_CONTRIBUCION), 500) === null,
     '  y el mínimo justo entra, también en emojis, que no cuentan por dos');
  ok(motivoTextoInadmisible(textoAlFirmar('Hola' + ' '.repeat(10) + 'amigo'), 500) === 'corta',
     '  y los blancos que la firma junta en uno no lo alargan');
  // Ni la que se leería como una retirada, con el texto que ocupa su sitio.
  ok(motivoTextoInadmisible(textoAlFirmar(` ${TEXTO_RETIRADO}  `), 500) === 'reservada' && motivoTextoInadmisible(TEXTO_RETIRADO.toLowerCase(), 500) === null,
     `  ni la que se firmaría «${TEXTO_RETIRADO}», como se escribe una retirada; otra grafía, sí`);
  ok(MINIMO_DE_UNA_CONTRIBUCION <= SUELO_DE_CARACTERES,
     `  y cabe en cualquier tope que admita el marco (${MINIMO_DE_UNA_CONTRIBUCION}, con el suelo en ${SUELO_DE_CARACTERES})`);

  ok(motivoTextoInadmisible('  ' + 'x'.repeat(500) + '  ', 500) === null,
     'los espacios de los bordes no gastan tope: se recortan antes de guardar');

  // Y en caracteres, los que cuenta quien mide el archivo, no en las unidades
  // de UTF-16 de JavaScript.
  ok(motivoTextoInadmisible('😀'.repeat(500), 500) === null && motivoTextoInadmisible('😀'.repeat(501), 500) === 'larga',
     'quinientos emojis caben en quinientos caracteres, y uno más no: no cuentan por dos');
  ok(caracteresDe('cancio\u0301n') === 7 && caracteresDe('canción') === 7,
     '«canción» con la tilde suelta cuenta siete, como se ve: se mide compuesta');
  ok(caracteresDe('👨‍👩‍👧') === 5 && caracteresDe('') === 0,
     'y un emoji hecho de varios cuenta sus piezas, como `len()` en Python');
  ok(textoAlFirmar('  cancio\u0301n\n\n de  cuna ') === 'canción de cuna',
     'lo que se firma va en una línea y compuesto: se guarda como se mide');
  ok(textoAlFirmar('cancio\u0301n') === textoAlFirmar('canción'),
     'y lo pegado con la tilde suelta se firma igual que lo tecleado');
}

console.log('\n— Y el texto libre que se publica en una celda cabe en una línea —');
{
  // Es la normalización que aplica el navegador al pintar
  // `white-space: normal`: lo guardado es lo que se lee, y de ahí salen el
  // documento y su huella.
  const comoLoPinta = (t) => t.replace(/[\t\n\r ]+/g, ' ').trim();
  const casos = [
    'Uno.\nDos.', '  bordes  ', 'a\tb', 'a\t\tb', 'a\r\nb', 'a\r\n\r\nb', 'una sola línea', 'a  b  c',
    '\n\n', 'a\n\n\nb', 'a\nb\nc\nd'
  ];
  ninguno(casos.filter(t => enUnaLinea(t) !== comoLoPinta(t)).map(t => JSON.stringify(t)),
          `los bordes se recortan, y los saltos, los tabuladores y las tiradas de espacios pasan a uno solo, como en el navegador, en los ${casos.length} casos probados`, '; no con ');

  ok(enUnaLinea(null) === '' && enUnaLinea(undefined) === '' && enUnaLinea(7) === '',
     'lo que ni siquiera es texto sale vacío, y lo vacío ya era inadmisible');

  const conSaltos = 'a'.repeat(300) + '\n'.repeat(100) + 'b'.repeat(150);
  ok(conSaltos.length === 550 && enUnaLinea(conSaltos).length === 451,
     `un texto de ${conSaltos.length} caracteres con cien saltos ocupa ${enUnaLinea(conSaltos).length} en una línea`);
  ok(motivoTextoInadmisible(conSaltos, 500) === 'larga'
     && motivoTextoInadmisible(enUnaLinea(conSaltos), 500) === null,
     'y el tope de 500 lo rechaza en bruto y lo admite normalizado: por eso se normaliza antes de medir');

  // Lo que no se ve no se guarda: ni hace pasar por lleno lo vacío, ni por
  // distinto lo que se lee igual, ni pinta un nombre al revés.
  const ZWSP = '\u200B', GUION_BLANDO = '\u00AD', UNION = '\u2060', LRM = '\u200E', RLO = '\u202E', ZWJ = '\u200D', VS16 = '\uFE0F';
  ok([ZWSP.repeat(11), GUION_BLANDO, UNION + ' ' + LRM, ZWJ, ZWJ + VS16].every(t => enUnaLinea(t) === ''),
     'una línea de espacios de anchura cero, guiones blandos, uniones de palabras o marcas de dirección está vacía');
  ok(enUnaLinea('Asam' + ZWSP + 'blea' + GUION_BLANDO + ' general' + LRM) === 'Asamblea general'
     && enUnaLinea(RLO + 'polivoZ ed nóicceriD') === 'polivoZ ed nóicceriD',
     'y dentro de un texto se quita: queda lo que se lee, sin el control que lo pintaría al revés');
  const programadora = '👩' + ZWJ + '💻', corazon = '❤' + VS16;
  ok(enUnaLinea(' ' + programadora + ' Ana ' + corazon + ' ') === programadora + ' Ana ' + corazon
     && enUnaLinea(ZWJ + 'Ana' + ZWJ) === 'Ana',
     'pero se queda lo que une o matiza lo que se ve, un emoji con su unión o su variante, salvo en los bordes');
  ok(loQueSeVe(programadora + corazon) === '👩💻❤' && motivoTextoInadmisible(textoAlFirmar(ZWSP.repeat(11)), 500) === 'vacia',
     'lo que se lee no lleva nada de eso, y una contribución de once espacios de anchura cero, firmada, no ocupa número');
  // Lo pegado de una web trae a la vez lo invisible y sus párrafos: el camino
  // del texto con algo invisible también lo deja en una línea.
  ok(enUnaLinea('Uno.' + ZWSP + '\nDos.') === 'Uno. Dos.'
     && enUnaLinea('Pega' + GUION_BLANDO + 'do de una web.\n\nSegundo\tpárrafo.') === 'Pegado de una web. Segundo párrafo.',
     'y con algo invisible dentro, los saltos, los tabuladores y las tiradas de blancos también pasan a un espacio');

  // Ni los controles que `\s` no recoge: DEL y las anclas de anotación no pintan
  // nada, como lo de arriba, y los demás se pintan como cajas y llegarían crudos
  // al CSV, al calendario y a la terminal donde se comprueba una huella. El
  // salto de línea de C1 (NEL) es un salto. Y el blanco del braille es un
  // blanco: once de ellos se leen vacíos.
  const DEL = '\u007F', ESC = '\u001B', NEL = '\u0085', ANCLAS = '\uFFF9\uFFFA\uFFFB', BRAILLE = '\u2800';
  ok([DEL.repeat(11), ANCLAS, '\u0000\u0001\u0008\u001F', BRAILLE.repeat(11), BRAILLE + ' ' + DEL].every(t => enUnaLinea(t) === '')
     && motivoTextoInadmisible(textoAlFirmar(DEL.repeat(11)), 500) === 'vacia'
     && motivoTextoInadmisible(textoAlFirmar(BRAILLE.repeat(MINIMO_DE_UNA_CONTRIBUCION)), 500) === 'vacia',
     'una línea de DEL, de anclas de anotación, de controles o de blancos del braille está vacía, y no se firma como contribución');
  ok(enUnaLinea('Miguel Serrano' + DEL) === 'Miguel Serrano'
     && enUnaLinea('Rojo' + ESC + '[31m y texto') === 'Rojo[31m y texto'
     && enUnaLinea('Asam' + ANCLAS[0] + 'blea' + ANCLAS[2]) === 'Asamblea',
     'y dentro de un texto se quitan: el escape no llega a la terminal, y queda lo que se lee');
  ok(enUnaLinea('Uno.' + NEL + 'Dos.') === 'Uno. Dos.' && enRenglones('Uno.' + NEL + 'Dos.') === 'Uno.\nDos.'
     && enUnaLinea(BRAILLE + 'a' + BRAILLE + BRAILLE + 'b' + BRAILLE) === 'a b'
     && enRenglones(BRAILLE + '\n' + DEL + ESC) === '' && enRenglones(BRAILLE + 'Hola' + BRAILLE) === 'Hola',
     '  el NEL es un salto, en una línea y en renglones; y el blanco del braille se junta y se recorta como los demás');

  ok(enUnaLinea('Equipo de Juan Pe\u0301rez') === 'Equipo de Juan Pérez'
     && enUnaLinea(' Comisio\u0301n ' + LRM) === enUnaLinea('Comisión'),
     'y en forma compuesta: lo pegado con la tilde suelta se guarda como lo tecleado, que se lee igual');

  ok(enRenglones('  Hola, Berta:\n\n  te escribo  por lo del local.\n') === 'Hola, Berta:\n\n  te escribo  por lo del local.',
     'un mensaje conserva sus saltos y sus blancos, y solo se recortan los bordes');
  ok(enRenglones('Uno.\r\nDos.\vTres.\fCuatro.\u2028Cinco,\u2003seis,\u202f\tsiete.') === 'Uno.\nDos.\nTres.\nCuatro.\nCinco, seis, \tsiete.',
     '  cada uno, como el corriente: ni el salto de página ni el espacio duro, que no se ven, se guardan como llegan');
  ok(enRenglones('Ju' + ZWSP + 'an' + GUION_BLANDO + '\n' + RLO + 'olvidada') === 'Juan\nolvidada'
     && enRenglones(ZWSP + '\n' + UNION + '\n' + LRM) === '' && enRenglones('   ') === '' && enRenglones(null) === '',
     '  pero no lo que no se ve, ni el control que pinta al revés, y si solo trae eso está vacío');
  ok(enRenglones(programadora + ' llega\n' + corazon) === programadora + ' llega\n' + corazon
     && enRenglones('Comisio\u0301n' + ZWSP) === 'Comisión',
     '  y se queda lo que une lo que se ve, en forma compuesta, como en una línea');

  // Un fichero de sesión puede traer un mensaje hecho para tardar: cien mil
  // blancos seguidos, o miles de uniones y viramas encadenados. El tiempo crece
  // con su largo, y no con el cuadrado; el plazo, holgado, solo caza lo
  // segundo.
  const preparados = ['Hola.' + ' '.repeat(100_000) + 'Adiós.', 'x\u0301' + (ZWJ + '\u094D').repeat(3000) + 'x'];
  const desde = performance.now(), limpios = preparados.map(enRenglones), ms = performance.now() - desde;
  ok(ms < 5000 && limpios.every(t => enRenglones(t) === t),
     `y dos mensajes hechos para tardar se limpian sin congelar la pestaña, y otra vez quedan igual (${Math.round(ms)} ms)`);
}

console.log('\n— Lo invisible que no cambia lo que se ve no se firma: un texto que se lee igual se guarda igual —');
{
  // El canal que cierra: quien guarda la semilla conoce el flujo que daría cada
  // lista, y un carácter invisible en un texto firmado cambia su huella sin
  // cambiar lo que se lee. Con los selectores y las etiquetas al final y las
  // uniones dentro, un texto tendría cientos de variantes, y alguna le daría a
  // esa contribución el número que se quisiera.
  const texto = 'Propongo abrir la biblioteca los domingos de 10 a 14: hay quien solo puede ir entonces.';
  const invisibles = ['\u{200C}', '\u{200D}', '\u{FE0E}', '\u{FE0F}',
    ...Array.from({ length: 14 }, (_, i) => String.fromCodePoint(0xFE00 + i)),
    ...Array.from({ length: 240 }, (_, i) => String.fromCodePoint(0xE0100 + i)),
    ...Array.from({ length: 96 }, (_, i) => String.fromCodePoint(0xE0020 + i))];
  const alFinal = new Set(invisibles.map(c => textoAlFirmar(texto + c)));
  const signos = [...texto];
  const dentro = new Set(['\u{200C}', '\u{200D}', '\u{FE0F}', '\u{FE00}', '\u{E0100}', '\u{E0061}'].flatMap(c =>
    signos.map((_, i) => textoAlFirmar(signos.slice(0, i).join('') + c + signos.slice(i).join('')))));
  ok(alFinal.size === 1 && dentro.size === 1 && alFinal.has(texto) && dentro.has(texto),
     `ninguno de los ${invisibles.length} invisibles al final de un texto, ni los que se prueban en cada uno de sus ${signos.length} huecos, deja otra variante: se firma una sola`);

  const ZWJ = '\u{200D}', ZWNJ = '\u{200C}', VS15 = '\u{FE0E}', VS16 = '\u{FE0F}', TECLA = '\u{20E3}';
  const nombres = (t) => [...t].map(c => 'U+' + c.codePointAt(0).toString(16).toUpperCase()).join(' ');
  const queda = (t, esperado, que) => {
    const firmado = enUnaLinea(t);
    ok(firmado === esperado, firmado === esperado ? que : `${que}: ${nombres(t)} da ${nombres(firmado)}`);
  };

  // Lo que no cambia nada se va.
  queda('Asam' + ZWJ + 'blea', 'Asamblea', 'la unión entre dos letras latinas no las une a la vista, y se quita');
  queda('Asam' + ZWNJ + 'blea', 'Asamblea', 'ni la no unión');
  queda('casa' + VS16, 'casa', 'el selector de emoji tras una letra no la cambia');
  queda('Tras la 1' + VS16 + ' sesión', 'Tras la 1 sesión', 'ni tras una cifra que no forma una tecla');
  queda('\u{1F600}' + VS16, '\u{1F600}', 'ni tras un emoji que ya se pinta como emoji');
  queda('\u{2764}' + VS16 + VS16, '\u{2764}' + VS16, 'y un segundo selector no matiza nada');
  queda('casa\u{E0100}', 'casa', 'el selector de un ideograma, tras una letra, tampoco');
  queda('casa\u{E0061}\u{E007F}', 'casa', 'ni unas etiquetas sueltas');
  queda('\u{1F3F4}\u{E0061}\u{E0062}\u{E007F}', '\u{1F3F4}', 'ni las que no forman una bandera de las que Unicode recomienda, que se pinta como la bandera negra');
  queda('\u{1F600}' + ZWJ + '\u{1F600}', '\u{1F600}\u{1F600}', 'ni la unión de dos emojis que no forman uno');
  queda('\u{915}' + ZWJ + '\u{937}', '\u{915}\u{937}', 'ni la unión entre dos letras devanagari sin virama');
  queda('\u{628}' + ZWJ + '\u{62A}', '\u{628}\u{62A}', 'ni la unión entre dos letras árabes, que ya se ligan');
  queda('\u{645}\u{6CC}' + ZWNJ, '\u{645}\u{6CC}', 'ni la no unión tras la última letra de una palabra persa, sin otra que separar');

  // Lo que cambia lo que se ve se queda.
  const programadora = '\u{1F469}' + ZWJ + '\u{1F4BB}', familia = '\u{1F469}' + ZWJ + '\u{1F469}' + ZWJ + '\u{1F467}' + ZWJ + '\u{1F466}';
  const escocia = '\u{1F3F4}\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F}';
  queda(programadora + ' y ' + familia, programadora + ' y ' + familia, 'las uniones de un emoji recomendado se quedan');
  queda('\u{2764}' + VS16 + ' y \u{2764}' + VS15, '\u{2764}' + VS16 + ' y \u{2764}' + VS15, 'y el selector que pinta un corazón como emoji o como signo');
  queda('1' + VS16 + TECLA, '1' + VS16 + TECLA, 'y el de una tecla');
  queda(escocia, escocia, 'y las etiquetas de la bandera de Escocia');
  queda('\u{1F3F3}' + ZWJ + '\u{1F308}', '\u{1F3F3}' + VS16 + ZWJ + '\u{1F308}',
        'los emojis unidos sin el selector que pide uno se guardan completos, como los pinta el navegador');
  queda('\u{915}\u{94D}' + ZWJ + '\u{937}', '\u{915}\u{94D}' + ZWJ + '\u{937}', 'la unión tras un virama escoge la forma de la conjunta, y se queda');
  queda('\u{915}\u{94D}' + ZWNJ + '\u{937}', '\u{915}\u{94D}' + ZWNJ + '\u{937}', 'y la no unión');
  queda('\u{645}\u{6CC}' + ZWNJ + '\u{62E}\u{648}\u{627}\u{647}\u{645}', '\u{645}\u{6CC}' + ZWNJ + '\u{62E}\u{648}\u{627}\u{647}\u{645}',
        'la no unión entre dos letras persas las separa, y se queda');

  // Las expresiones que reconocen un emoji traen miles de secuencias: se hacen
  // cuando un texto las pide, una vez, y no al cargar la página.
  const { RegExp } = globalThis;
  let hechas = 0;
  globalThis.RegExp = new Proxy(RegExp, {
    construct: (clase, args) => { hechas += String(args[0]).includes('RGI_Emoji'); return Reflect.construct(clase, args); }
  });
  try {
    const { enUnaLinea: recienCargada } = await import('../src/services/texto.ts?recien-cargada');
    recienCargada('Abrir la biblioteca los domingos \u{1F389}');
    const sinPedirlas = hechas;
    for (const emoji of [programadora, familia]) recienCargada(emoji);
    ok(sinPedirlas === 0 && hechas === 2, `y las expresiones de los emojis se hacen al pedirlas un texto, y una vez (${sinPedirlas} antes, ${hechas} después)`);
  } finally { globalThis.RegExp = RegExp; }
  queda('\u{628}\u{64E}' + ZWNJ + '\u{62A}', '\u{628}\u{64E}' + ZWNJ + '\u{62A}', 'también con una vocal escrita sobre la primera');
  queda('\u{8FBB}\u{E0100}\u{E0101}', '\u{8FBB}\u{E0100}', 'el selector de un ideograma se queda tras él, y solo uno');

  // Cada signo se mira con sus vecinos, y quitar uno puede cambiar los de otro:
  // repetir la firma sobre lo firmado no cambia nada.
  const piezas = ['a', ' ', '\n', '\u{200B}', ZWNJ, ZWJ, VS15, VS16, '\u{FE00}', '\u{E0100}', '\u{E0061}', '\u{E007F}', '\u{1F3F4}',
    '\u{1F469}', '\u{1F4BB}', '\u{2764}', '\u{1F600}', '1', TECLA, '\u{1F3FD}', '\u{1F3F3}', '\u{1F308}', '\u{915}', '\u{94D}',
    '\u{937}', '\u{628}', '\u{64E}', '\u{62A}', '\u{8FBB}', 'e', '\u{301}', '\u{E0067}', '\u{AD}', '\u{202E}',
    '\u{7F}', '\u{1B}', '\u{85}', '\u{FFF9}', '\u{2800}', '\t'];
  const azar = azarSembrado(19);
  let probados = 0;
  const torcidos = [];
  for (; probados < 20000; probados++) {
    let t = '';
    for (let n = 1 + Math.floor(azar() * 9); n > 0; n--) t += piezas[Math.floor(azar() * piezas.length)];
    for (const f of [enUnaLinea, enRenglones]) if (f(f(t)) !== f(t)) torcidos.push(nombres(t));
  }
  ninguno(torcidos.slice(0, 3), `en ${probados} textos al azar hechos de esas piezas, firmar lo firmado lo deja igual`, '; no en ', ' · ');

  // Los viramas son la clase combinatoria 9 de Unicode, que no cambia. Se
  // comprueba por el orden canónico: entre una marca de clase 7 (el nukta del
  // devanagari) y una de clase 9, la forma descompuesta pone delante la menor.
  const NUKTA = '\u{93C}', VIRAMA_DEVANAGARI = '\u{94D}';
  const reordena = (t) => t.normalize('NFD') !== t;
  const clase9 = (c) => reordena('a' + c + NUKTA) && !reordena('a' + c + VIRAMA_DEVANAGARI) && !reordena('a' + VIRAMA_DEVANAGARI + c);
  const listados = [];
  for (let cp = 0x900; cp <= 0x1FFFF; cp++) if (VIRAMA.test(String.fromCodePoint(cp))) listados.push(cp);
  ok(listados.length >= 60 && listados.every(cp => clase9(String.fromCodePoint(cp))),
     `los ${listados.length} viramas de la lista son de la clase combinatoria 9`);
  const principales = [0x94D, 0x9CD, 0xA4D, 0xACD, 0xB4D, 0xBCD, 0xC4D, 0xCCD, 0xD4D, 0xDCA, 0x1039, 0x17D2];
  ok(principales.every(cp => listados.includes(cp)),
     'entre ellos, los del devanagari, el bengalí, el gurmukhi, el guyaratí, el oriya, el tamil, el telugu, el canarés, el malayalam, el cingalés, el birmano y el jemer');
}

console.log('\n— Y tachar un nombre no puede llevarse por delante el de otra persona —');
{
  const MARCA = 'Identidad olvidada';
  const tacha = (texto, quien, censo) => anonimizarMenciones(texto, quien, censo, MARCA);

  // El censo donde el defecto se ve: un nombre contenido en otro. Nombre suelto y
  // compuesto conviven en cualquier lista; en la siembra de la DEMO no pasa.
  const censo = ['Ana', 'Ana María', 'Ana Belén', 'Bruno Lagares'];

  ok(tacha('Asigna el rol Gestor a Ana', 'Ana', censo) === `Asigna el rol Gestor a ${MARCA}`,
     'a quien se va se le tacha el nombre dentro de la frase');

  // El derecho de una persona no puede mutilar el registro de otra. Con
  // `split('Ana').join(…)` esto devolvería «… María».
  ok(tacha('Ana escribió a Ana María', 'Ana', censo) === `${MARCA} escribió a Ana María`,
     'y el nombre de OTRA que lo contiene queda entero');
  ok(tacha('Ana María releva a Ana Belén', 'Ana', censo) === 'Ana María releva a Ana Belén',
     'una frase que solo nombra a terceras personas no se toca');

  ok(tacha('Ana escribió a Ana María', 'Ana María', censo) === `Ana escribió a ${MARCA}`,
     'y quien se llama como el nombre largo también se tacha');
  ok(tacha('María saluda a Ana María', 'María', ['María', 'Ana María']) === `${MARCA} saluda a Ana María`,
     'también cuando el nombre de quien se va cierra el de otra persona');

  ok(tacha('Ana, Ana y Ana', 'Ana', censo) === `${MARCA}, ${MARCA} y ${MARCA}`,
     'se tachan todas sus apariciones, no la primera');

  // Ni el nombre que empieza o acaba otra palabra, aunque esa no esté en el
  // censo: olvidar a Ana Peña dejaría «Identidad olvidadalver» de Ana Peñalver.
  // La palabra sigue con una letra, una marca o una cifra, también fuera del
  // plano básico; no con un signo.
  ok(tacha('Ana Peñalver escribe a Ana Peña.', 'Ana Peña', ['Ana Peña']) === `Ana Peñalver escribe a ${MARCA}.`,
     'el nombre dentro de una palabra más larga no es el suyo, y queda entero');
  const pegados = ['xAna', 'Anax', 'Ana2', '2Ana', 'Ana\u0301', '\u{1D400}Ana', 'Ana\u{1D400}', 'Anabel'];
  ok(pegados.every(f => tacha(f, 'Ana', []) === f),
     `ni pegado a una letra, una cifra o una tilde suelta, por delante o por detrás (${pegados.length} casos)`);
  ok(tacha(enUnaLinea('Lo avala Juan Pe\u0301rez'), 'Juan Pérez', []) === `Lo avala ${MARCA}`,
     'y el nombre pegado con la tilde suelta, guardado compuesto, se tacha como el tecleado');
  ok(tacha('«Ana», (Ana), Ana. ¿Ana? Ana-María y @Ana', 'Ana', [])
       === `«${MARCA}», (${MARCA}), ${MARCA}. ¿${MARCA}? ${MARCA}-María y @${MARCA}`,
     'pero entre comillas, paréntesis, signos o un guion sí es una palabra entera, y se tacha');
  ok(tacha('Ana María y Ana, y otra vez Ana María', 'Ana', censo) === `Ana María y ${MARCA}, y otra vez Ana María`,
     'el nombre ajeno que contiene el olvidado queda entero todas las veces que sale, vaya delante o detrás');
  ok(tacha('Convoca el comicio', '', censo) === 'Convoca el comicio',
     'sin nombre que tachar no se tacha nada');

  // Sin choques en el censo y con los nombres en palabras enteras, hace letra
  // por letra lo que la sustitución literal (`split().join()`), para que no se
  // mueva ninguna huella publicada. El nombre repetido sin espacio también se
  // tacha entero.
  const sinChoques = ['Lucía Méndez', 'María González', 'Juan Bonito Bueno', 'Tomás Vela'];
  const frases = [
    'Emite código personal para María González',
    'Asigna el rol Gestor a María González',
    'Releva de la anfitrionía a Lucía Méndez: lo pide la asamblea',
    'Declina el alta de Juan Bonito Bueno: no consta como socio',
    'Despliega la casa «Ateneo de Valdebruma» y asigna el rol Anfitrión a Lucía Méndez',
    'Actualiza la configuración del comicio',
    'María GonzálezMaría González',
    ''
  ];
  const iguales = frases.every(f => sinChoques.every(quien =>
    tacha(f, quien, sinChoques) === f.split(quien).join(MARCA)));
  ok(iguales, `con un censo sin choques coincide con la sustitución literal en las ${frases.length} frases, nombre a nombre`);

  // Incluso el caso degenerado: «a a» dentro de «a a a» son dos apariciones que
  // se pisan, y `split` se queda con una. Se guardan nombres, pero la regla no
  // depende de ello.
  ok(tacha('a a a', 'a a', ['a a']) === 'a a a'.split('a a').join(MARCA),
     'y con apariciones que se solapan barre igual que `split`');
}

console.log('\n— Y qué fila del censo firma una fila del libro, cuando dos se llaman igual —');
{
  // Un censo con dos filas del mismo nombre, lo que produce el derecho al olvido
  // y rompe la búsqueda por nombre.
  const censo = [
    { id: 1, fila: 10, nombre: 'Identidad olvidada' },
    { id: 2, fila: 7, nombre: 'Ana Ruiz' },
    { id: 3, fila: 14, nombre: 'Identidad olvidada' },
    { id: 4, fila: 3, nombre: 'Bruno Lago' }
  ];

  // El censo se indexa una vez y se pregunta por cada fila del libro, como
  // hacen los documentos.
  const fila = indiceDelCenso(censo);

  // Sin sello, por el nombre: para quien sigue en la casa es exacto, porque el
  // alta no admite nombres repetidos. Con sello, la que dice el sello y no la
  // primera que se llame igual: si no, los documentos publican a dos personas
  // como una, y su aritmética no cierra.
  const firmas = censo.map(u => fila(u.nombre, u.nombre === 'Identidad olvidada' ? u.fila : undefined));
  ok(firmas.every((f, i) => f === censo[i].id), `cada fila del censo se contesta a sí misma y a ninguna otra: ${firmas.join(', ')}`);
  ok(fila('Quien no está', undefined) === 0,
     'y a quien no está en el censo no se le atribuye nada: 0');
  ok(fila('Identidad olvidada', undefined) === 1,
     'sin sello, a las olvidadas las junta en la primera, que es exactamente el fallo que el sello quita');

  // El sello es la fila estable, no el número público: dos numeraciones del mismo
  // censo (10 y 14 frente a 1 y 3). Confundirlas da otra persona: aquí el 3 es el
  // número público de una olvidada y el estable de Bruno Lago.
  ok(fila('Identidad olvidada', 3) === 4,
     'confundir el número público con el estable no da error: contesta la fila de otra persona');
  ok(fila('Identidad olvidada', 1) === 0 && fila('Ana Ruiz', 99) === 0,
     'y cuando no coincide con ningún estable, 0: tampoco avisa de nada');
  ok(indiceDelCenso([])('Ana Ruiz', undefined) === 0, 'con el censo vacío, 0');
}

console.log('\n— Y qué ha cambiado en el libro desde que se selló su huella —');
{
  const casa = 'Asociación Vecinal Puente Verde';
  const comicio = 'Prioridades del barrio';
  // El sello y el libro de hoy llevan siempre sus tres datos: el comicio, la
  // casa y las filas anuladas. El comicio es el de siempre si el caso no dice
  // otro.
  const cambios = (sello, hoy) => cambiosEnElLibro(sello && { comicio, ...sello }, { comicio, ...hoy });

  ok(cambios(null, { casa, anonimizadas: 0 }).length === 0
     && cambios(null, { casa, anonimizadas: 9 }).length === 0,
     'sin sello no hay nada que comparar, así que no se afirma nada');

  const sellado = { casa, anonimizadas: 0 };
  ok(cambios(sellado, { casa, anonimizadas: 0 }).length === 0,
     'con el mismo nombre y ninguna fila anulada, la lista queda vacía: nada sustantivo cambió');
  ok(cambios(sellado, { casa, anonimizadas: 1 })[0].startsWith('una fila se anuló'),
     'una sola fila anulada se dice en singular');
  ok(cambios(sellado, { casa: 'Otra', anonimizadas: 0 }).join('|')
     === `la casa se llamaba «${casa}» y hoy se llama «Otra»`,
     'el renombrado se nombra solo, y con los dos nombres: sin ellos no se puede comprobar');

  // Las que ya estaban anuladas al sellarse no son un cambio: así salieron en
  // el libro publicado.
  ok(cambios({ casa, anonimizadas: 8 }, { casa, anonimizadas: 26 }).join('|') === '18 filas se anularon por derecho al olvido, y su contenido ya no está',
     'las filas anuladas se cuentan solas, y solo las de después del sello');

  // El comicio, que la cabecera también nombra, igual que la casa.
  ok(cambios({ casa, comicio, anonimizadas: 0 }, { casa, comicio: 'Prioridades de otoño', anonimizadas: 0 }).join('|')
     === `el comicio se llamaba «${comicio}» y hoy se llama «Prioridades de otoño»`,
     'renombrar el comicio también se nombra, con los dos nombres');
  ok(cambios({ casa, comicio, anonimizadas: 0 }, { casa: 'Otra', comicio: 'Otro', anonimizadas: 2 }).length === 3,
     'y con la casa y las filas, salen las tres causas: una sola se leería como la razón entera');
  // Menos anuladas que al sellar no es un cambio que contar: el olvido solo
  // anula, y un fichero torcido no hace afirmar filas «desanuladas».
  ok(cambios({ casa, anonimizadas: 8 }, { casa, anonimizadas: 3 }).length === 0,
     'y con menos filas anuladas que al sellar, no se afirma ninguna');

  const sinAna = selloTrasElOlvido({ casa: 'Peña de Ana', comicio, anonimizadas: 0 }, 'Ana', []);
  ok(sinAna.casa === `Peña de ${IDENTIDAD_OLVIDADA}` && sinAna.nombreTachado === true && cambios(sinAna, { casa: sinAna.casa, anonimizadas: 2 })
    .join('|') === `2 filas se anularon por derecho al olvido, y su contenido ya no está|${NOMBRE_TACHADO_EN_EL_LIBRO}`
    && selloTrasElOlvido(sinAna, 'Ana', []) === sinAna,
     'un nombre tachado tras el cierre lo recuerda el sello y se dice tras las filas anuladas; sin nombre que tachar, el sello sigue igual');
}

// La regla está en `roles.ts`; el servicio le acerca los hechos. Se afirman sus
// propiedades (nadie reparte el rol de Propietario, nadie toca un rol por encima
// del suyo) y el orden de los motivos: se dice el primero por resolver.
console.log('\n— La cadena de confianza: quién nombra a quién —');
{
  ok(ROLES.every(r => !rolesQueReparte(r).includes('Propietario')), 'nadie reparte el rol de Propietario');
  ok(['Participante', 'Gestor'].every(r => rolesQueReparte(r).length === 0), 'Participantes y Gestores no reparten roles');
  ok(ROLES.every(r => rolesQueReparte(r).length === 0 || rolesQueReparte(r).includes('Participante')),
     'y quien reparte alguno puede siempre devolver a Participante');
  ok(ROLES.filter(esRolDeCasa).every(r => !rolesQueReparte(r).some(x => !esRolDeCasa(x))),
     'un rol de casa no reparte roles del servicio');
  ok(ROLES.every(r => esDelServicio(r) !== esRolDeCasa(r)) && ROLES.filter(esDelServicio).join() === 'Técnico,Propietario',
     'el personal del servicio son el Técnico y la Dirección, y nadie es de una casa y del servicio a la vez');
  ok(rolesQueReparte('Técnico').join() === 'Participante,Anfitrión',
     'el Técnico solo nombra Anfitriones: alcanza a quien entra y a quien sale');
  ok(ROLES.every(q => rolesQueReparte(q).every(a => rolesQueDaA(q, a).join() === rolesQueReparte(q).join())),
     'a quien tiene un rol de su alcance le da cualquiera de ellos');
  ok(rolesQueDaA('Técnico', 'Gestor').join() === 'Anfitrión',
     'el Técnico hace Anfitrión a un Gestor, el relevo natural, pero no lo devuelve a Participante');
  ok(rolesQueDaA('Anfitrión', 'Anfitrión').length === 0 && rolesQueDaA('Anfitrión', 'Técnico').length === 0
     && rolesQueDaA('Técnico', 'Técnico').length === 0 && rolesQueDaA('Propietario', 'Propietario').length === 0
     && ROLES.every(a => rolesQueDaA('Gestor', a).length === 0),
     'y a sí mismo o a quien está por encima nadie le da nada, como quien no reparte roles');
  ok(['CODIGO_EMITIDO', 'VERIFICADA'].every(estado => cotejada({ estado })) && !cotejada({ estado: 'PENDIENTE' }) && !cotejada({ estado: 'RECHAZADA' }) && !cotejada(undefined),
     'cotejada desde que se emite el código, aunque falte activarla');
  ok([cuenta('Participante', 'CODIGO_EMITIDO'), cuenta('Participante'), cuenta('Gestor', 'PENDIENTE'), cuenta('Anfitrión', 'PENDIENTE')].every(c => esMiembro(c)),
     'es miembro de una casa quien tiene en ella la cuenta cotejada, o un cargo aunque haya agotado su código');
  ok(![cuenta('Participante', 'PENDIENTE'), cuenta('Participante', 'RECHAZADA'), cuenta('Técnico'), undefined].some(c => esMiembro(c)),
     'no un alta sin cotejar ni cargo, que cualquiera abre con la clave; ni el Técnico, que es del servicio; ni quien no tiene cuenta');

  ok(leeLaCasa(true, 'Participante', cuenta('Participante')) && leeLaCasa(true, 'Técnico', undefined)
     && !leeLaCasa(true, 'Participante', cuenta('Participante', 'PENDIENTE')) && !leeLaCasa(false, 'Técnico', undefined),
     'la casa la leen por dentro sus miembros y el Técnico que la visita: ni un alta sin cotejar, ni el Técnico sin visita');
  const en = (fase, contribuciones, libro = []) => [{ fase, contribuciones, libro }];
  const firmada = [{ estado: 'vigente', firmante: 'Ana' }], servido = [{ tipo: 'emparejamiento', votante: 'Ana' }];
  ok(tieneActividadAbierta('Ana', en('Publicación', firmada)) && tieneActividadAbierta('Ana', en('Votación', [], servido)),
     'tiene actividad abierta quien firmó, o recibió un duelo aunque no lo votara, en un comicio sin concluir');
  ok(!tieneActividadAbierta('Ana', en('Clasificación', firmada, servido)) && !tieneActividadAbierta('Ana', en('Votación', [], [{ tipo: 'anulado', fila: 1 }]))
     && !tieneActividadAbierta('Berta', en('Votación', firmada, servido)),
     '  no en uno concluido, ni por una fila anulada, ni por lo de otra persona');
  const deBerta = [{ estado: 'vigente', firmante: 'Berta' }], suDuelo = [{ tipo: 'emparejamiento', votante: 'Berta' }];
  ok(tieneActividadAbierta('Ana', [...en('Clasificación', firmada), ...en('Publicación', [...deBerta, ...firmada])])
     && tieneActividadAbierta('Ana', [...en('Votación', deBerta, [...suDuelo, ...servido]), ...en('Clasificación', [])]),
     '  y basta una fila entre otras, en cualquiera de los comicios de la casa');

  // Un nombramiento que cabe, y cada motivo quitándole una sola cosa.
  const con = (cambio) => motivoSinNombrar({ quienNombra: 'Anfitrión', yo: 'Berta', cuentaActivada: true, existeLaCasa: true, enLaCasaDeLaSesion: true,
    nombre: 'Ana', enElCenso: true, cuenta: cuenta('Participante'), tecnicoEnOtraCasa: false, miembroDeOtraCasa: false, conActividadAbierta: false,
    rol: 'Gestor', ...cambio });
  ok(con({}) === null, 'la Anfitriona activada nombra Gestora a alguien cotejado de su casa');
  ok(con({ existeLaCasa: false }) === 'casa-inexistente', 'una casa que no existe');
  ok(con({ quienNombra: null }) === 'rol-fuera-de-alcance' && con({ quienNombra: null, enLaCasaDeLaSesion: false }) === 'rol-fuera-de-alcance',
     'sin sesión no hay puesto, y sin puesto no se reparte ningún rol');
  ok(con({ enLaCasaDeLaSesion: false }) === 'otra-casa', 'en otra casa, quien gobierna una no nombra');
  ok(con({ quienNombra: 'Propietario', enLaCasaDeLaSesion: false }) === null, 'la Dirección sí, desde fuera de todas');

  // El Técnico sin un soporte en curso no está en ninguna casa: la de su sesión
  // es la que visita.
  const tecnico = { quienNombra: 'Técnico', rol: 'Anfitrión' };
  ok(con(tecnico) === null, 'el Técnico de visita nombra otro Anfitrión en la casa que visita');
  ok(con({ ...tecnico, enLaCasaDeLaSesion: false }) === 'sin-visita', 'y sin visita no nombra, ni en otra casa que la que visita');
  const suGestor = { ...tecnico, cuenta: cuenta('Gestor') };
  ok(con(suGestor) === null, 'de visita, el Técnico nombra Anfitrión a un Gestor de la casa');
  ok(con({ ...suGestor, rol: 'Participante' }) === 'persona-fuera-de-alcance' && con({ ...tecnico, rol: 'Gestor' }) === 'rol-fuera-de-alcance',
     'pero no lo devuelve a Participante ni nombra Gestores: eso es del Anfitrión');
  ok(con({ ...tecnico, cuenta: cuenta('Gestor', 'CODIGO_EMITIDO') }) === 'anfitrion-sin-activar', 'y, como a cualquiera, solo con la cuenta activada');
  ok(con({ ...tecnico, yo: 'Ana' }) === 'propio',
     'pero no se nombra a sí mismo: de visita en una casa de la que es miembro, el alcance llegaría a su propia fila');
  ok(con({ ...tecnico, enLaCasaDeLaSesion: false, existeLaCasa: false }) === 'casa-inexistente'
     && con({ ...tecnico, enLaCasaDeLaSesion: false, rol: 'Gestor' }) === 'sin-visita',
     'y se dice tras la existencia de la casa y antes del alcance, como la casa ajena');
  ok(con({ cuentaActivada: false }) === 'sin-activar', 'la Anfitriona sin activar su cuenta no nombra');
  const direccion = { quienNombra: 'Propietario', enLaCasaDeLaSesion: false, rol: 'Anfitrión' };
  ok(con({ ...direccion, cuentaActivada: false, rol: 'Gestor' }) === null, 'la activación solo se le pide a quien gobierna la casa');
  ok(con({ rol: 'Técnico' }) === 'rol-fuera-de-alcance' && con({ rol: 'Rey' }) === 'rol-fuera-de-alcance',
     'un rol por encima del alcance, o que no existe');
  ok(con({ cuenta: cuenta('Anfitrión') }) === 'persona-fuera-de-alcance', 'ni sobre quien ya tiene un rol por encima de su alcance');
  ok(con({ yo: 'Ana', cuenta: cuenta('Anfitrión') }) === 'propio', 'y a sí misma, la Anfitriona no se toca: su rol lo asigna quien está por encima');
  ok(con({ ...direccion, cuenta: cuenta('Anfitrión'), rol: 'Participante' }) === 'sin-relevo', 'una casa no se queda sin Anfitrión: se le releva, no se le destituye');
  ok(con({ ...direccion, cuenta: cuenta('Anfitrión') }) === null, 'y nombrarlo otra vez no es destituirlo');
  ok(con({ enElCenso: false }) === 'fuera-del-censo', 'nadie sin fila en el censo de la casa');
  ok(con({ nombre: IDENTIDAD_OLVIDADA }) === 'fuera-del-censo', 'ni una identidad olvidada');
  const sinActivar = cuenta('Participante', 'CODIGO_EMITIDO'), sinCotejar = cuenta('Participante', 'PENDIENTE');
  ok(con({ cuenta: sinCotejar }) === 'sin-cotejar' && con({ cuenta: cuenta('Participante', 'RECHAZADA') }) === 'sin-cotejar',
     'un rol de confianza, solo a una cuenta cotejada');
  ok(con({ cuenta: cuenta('Gestor', 'RECHAZADA'), rol: 'Participante' }) === null, 'pero a Participante se devuelve siempre');
  ok(con({ cuenta: undefined }) === 'sin-cotejar',
     'ni a una fila sin cuenta escrita: nadie la cotejó, y tampoco cuenta en el censo de un comicio');
  ok(con({ ...direccion, cuenta: sinActivar }) === 'anfitrion-sin-activar' && con(direccion) === null,
     'la anfitrionía, solo a una cuenta ya activada: el relevo no deja la casa sin quien la gobierne');
  ok(con({ cuenta: sinActivar }) === null && con({ ...direccion, cuenta: sinCotejar }) === 'sin-cotejar',
     'un Gestor con el código por activar, sí (lo activa en su Inicio), y sin cotejar se dice eso primero');
  // El Técnico coteja a los fundadores: también él, con la cuenta activada. Y el
  // personal del servicio no tiene voto ni cargo en ninguna casa cliente.
  const aTecnico = { ...direccion, rol: 'Técnico' };
  ok(con(aTecnico) === null && con({ ...aTecnico, cuenta: sinActivar }) === 'tecnico-sin-activar' && con({ ...aTecnico, cuenta: sinCotejar }) === 'sin-cotejar',
     'la Dirección nombra Técnico solo a una cuenta activada, como a un Anfitrión, y sin cotejar se dice eso primero');
  ok(con({ ...aTecnico, miembroDeOtraCasa: true }) === 'miembro-de-otra-casa' && con({ ...aTecnico, tecnicoEnOtraCasa: true }) === null,
     'ni a quien es miembro de otra casa, donde quizá ya votó; a quien ya es Técnico en otra, sí');
  ok(con({ ...aTecnico, conActividadAbierta: true }) === 'con-actividad-abierta'
     && con({ ...aTecnico, conActividadAbierta: true, miembroDeOtraCasa: true }) === 'miembro-de-otra-casa',
     'ni, en su casa, a quien vota o firma en un comicio que no ha concluido; y si además es miembro de otra, se dice eso');
  const devuelveAlTecnico = { ...direccion, cuenta: cuenta('Técnico'), rol: 'Participante' };
  ok([{}, direccion, devuelveAlTecnico].every(acto => con({ ...acto, conActividadAbierta: true }) === null),
     'los demás roles sí, y devolver a Participante también: solo el personal deja de votar');
  ok([{}, direccion].every(acto => con({ ...acto, tecnicoEnOtraCasa: true }) === 'del-servicio') && con({ ...devuelveAlTecnico, tecnicoEnOtraCasa: true }) === null,
     'a quien es Técnico en otra casa no se le da un cargo de casa; devolverlo a Participante, sí');
  ok(con({ ...direccion, cuenta: cuenta('Técnico') }) === null && con({ ...aTecnico, cuenta: cuenta('Gestor') }) === null,
     'en la propia casa, el rol nuevo sustituye al que tenía: el Técnico pasa a Anfitrión, o el Gestor a Técnico');
  // Relevar a quien gobierna la casa pide un motivo, con la regla de declinar
  // un alta. Sin motivo que mirar (`undefined`), se pregunta si cabe.
  const relevo = { ...direccion, otroAnfitrion: true };
  ok(con(relevo) === null, 'sin motivo que mirar, el relevo cabe: es la pregunta de Permisos al proponerlo');
  ok(con({ ...relevo, motivo: '' }) === 'relevo-sin-motivo' && con({ ...relevo, motivo: ' \n\u200B ' }) === 'relevo-sin-motivo',
     'al firmarlo, sin motivo no se releva, ni con uno que no se ve');
  ok(con({ ...relevo, motivo: ` ${'m'.repeat(LARGO_DE_UN_MOTIVO)}\n` }) === null
     && con({ ...relevo, motivo: 'm'.repeat(LARGO_DE_UN_MOTIVO + 1) }) === 'motivo-largo'
     && con({ ...relevo, motivo: 'é'.normalize('NFD').repeat(LARGO_DE_UN_MOTIVO) }) === null,
     `con el tope del de declinar, ${LARGO_DE_UN_MOTIVO} caracteres en una línea, medidos igual`);
  ok(con({ ...relevo, otroAnfitrion: false, motivo: '' }) === null,
     'dar la anfitrionía de una casa que no la tiene no releva a nadie, y no lo pide');
  ok(con({ ...relevo, motivo: '', cuenta: sinActivar }) === 'anfitrion-sin-activar' && con({ ...relevo, motivo: '', rol: 'Gestor' }) === null,
     'se mira lo último, tras lo que impide el nombramiento, y solo al dar la anfitrionía');

  const orden = [];
  let h = { quienNombra: 'Anfitrión', yo: IDENTIDAD_OLVIDADA, cuentaActivada: false, existeLaCasa: false, enLaCasaDeLaSesion: false,
            nombre: IDENTIDAD_OLVIDADA, enElCenso: false, cuenta: cuenta('Técnico', 'PENDIENTE'), tecnicoEnOtraCasa: true, rol: 'Técnico' };
  for (const [motivo, arreglo] of [
    ['casa-inexistente', { existeLaCasa: true }], ['otra-casa', { enLaCasaDeLaSesion: true }],
    ['sin-activar', { cuentaActivada: true }], ['rol-fuera-de-alcance', { rol: 'Gestor' }], ['propio', { yo: 'Berta' }],
    ['persona-fuera-de-alcance', { cuenta: sinCotejar }], ['fuera-del-censo', { nombre: 'Ana', enElCenso: true }],
    ['sin-cotejar', { cuenta: cuenta('Participante') }], ['del-servicio', { tecnicoEnOtraCasa: false }]
  ]) {
    orden.push(motivoSinNombrar(h) === motivo);
    h = { ...h, ...arreglo };
  }
  ok(orden.every(Boolean) && motivoSinNombrar(h) === null,
     'con todo mal a la vez se dice primero lo que antes se ha de arreglar, y arreglado todo, cabe');
}

// Lo que la Dirección previsualiza es lo que se cobra. Se afirma lo que el
// README promete (sin actividad no hay coste, con la máxima llega al máximo
// acordado) y lo que nunca puede pasar: superar ese máximo, bajar con más
// actividad o escribir un NaN.
console.log('\n— Lo que cuesta un comicio: la cuenta del Apéndice G —');
{
  const lleno = { usuarios: 40, publicaciones: 40, votos: 40 * 6, limite: 6 };
  const casi = (dif) => Math.abs(dif) < 1e-9;

  ok(cuentaDelComicio({ ...lleno, publicaciones: 0 }, 2).precio === 0 && cuentaDelComicio({ ...lleno, votos: 0 }, 2).precio === 0,
     'sin actividad no hay coste: publicar sin votar, o votar sin publicar, cuesta cero');
  ok(casi(cuentaDelComicio(lleno, 2).precio - 40 * 2) && cuentaDelComicio(lleno, 2).media === 1,
     'con la actividad máxima, el precio llega al máximo acordado: asientos por tarifa');
  ok(casi(cuentaDelComicio({ ...lleno, publicaciones: 400, votos: 4000 }, 2).precio - 40 * 2),
     'y de ahí no pasa, aunque haya más contribuciones que personas o más votos de los que caben');
  ok([undefined, NaN, 0].every(t => cuentaDelComicio(lleno, t).precio === 0),
     'una tarifa sin declarar es un servicio gratuito, no un NaN');

  const vacios = [
    { usuarios: 0, publicaciones: 0, votos: 0, limite: 0 },
    { usuarios: 0, publicaciones: 0, votos: 0, limite: 4 },
    { usuarios: 0, publicaciones: 3, votos: 5, limite: 4 },
    { usuarios: 12, publicaciones: 3, votos: 5, limite: 0 }
  ].map(a => cuentaDelComicio(a, 1));
  ok(vacios.every(c => [c.expresion, c.juicio, c.media, c.precio].every(Number.isFinite) && c.precio === 0),
     'un comicio sin asientos, o con el techo en cero, cuesta cero y no NaN');
  ok(vacios.slice(0, 3).every(c => c.expresion === 0 && c.juicio === 0),
     'y sin asientos los dos términos valen cero, no lo que saldría de dividir entre nadie');

  const fuera = [], baja = [];
  for (const usuarios of [1, 7, 30]) {
    for (const limite of [1, 4, 15]) {
      for (let publicaciones = 0; publicaciones <= usuarios + 2; publicaciones++) {
        for (const votos of [0, 1, usuarios, usuarios * limite, usuarios * limite + 3]) {
          const c = cuentaDelComicio({ usuarios, publicaciones, votos, limite }, 1.5);
          if (!(c.precio >= 0 && c.precio <= usuarios * 1.5 + 1e-9)) fuera.push(`${usuarios}/${publicaciones}/${votos}/${limite}`);
          const mas = cuentaDelComicio({ usuarios, publicaciones: publicaciones + 1, votos: votos + 1, limite }, 1.5);
          if (mas.precio < c.precio - 1e-12) baja.push(`${usuarios}/${publicaciones}/${votos}/${limite}`);
        }
      }
    }
  }
  ninguno(fuera.slice(0, 3), 'en una rejilla de actividades, el precio queda entre cero y asientos por tarifa', '; no en ');
  ninguno(baja.slice(0, 3), 'y una contribución o un voto más nunca lo bajan', '; sí en ');
  // La rejilla admite un precio de cero en cualquier casilla: con un solo
  // asiento, se fija. Toda la actividad es el máximo; un cuarto de los votos,
  // su raíz.
  const solo = cuentaDelComicio({ usuarios: 1, publicaciones: 1, votos: 4, limite: 4 }, 2);
  const soloAMedias = cuentaDelComicio({ usuarios: 1, publicaciones: 1, votos: 1, limite: 4 }, 2);
  ok(solo.expresion === 1 && solo.juicio === 1 && solo.precio === 2 && casi(soloAMedias.precio - 2 * Math.sqrt(0.25)),
     `un comicio de un asiento con toda su actividad cuesta la tarifa (${solo.precio}), y con un cuarto de los votos, la mitad (${soloAMedias.precio})`);

  const media = { usuarios: 20, publicaciones: 9, votos: 37, limite: 5 };
  ok(casi(cuentaDelComicio(media, 3).precio - 3 * cuentaDelComicio(media, 1).precio),
     'el precio es proporcional a la tarifa');
  ok(casi(cuentaDelComicio({ usuarios: 40, publicaciones: 18, votos: 74, limite: 5 }, 1).precio - 2 * cuentaDelComicio(media, 1).precio),
     'y por asiento: el doble de comicio con la misma actividad por persona cuesta el doble');

  // El techo es el que impuso la sala al abrirse la Votación, y no la ratio: un
  // olvido posterior lo baja en la sala, no en la factura. Con la lista
  // congelada, mandan las contribuciones de entonces; antes, las de hoy.
  ok(cupoFacturable(20, 2, 3) === 1 && techoDeVotos(20, 2) === 0,
     'tres contribuciones al congelarse dan un techo de uno, aunque un olvido deje dos y la sala no deje votar');
  ok(cupoFacturable(20, 4, 5) === 6 && cupoFacturable(20, 55) === techoDeVotos(20, 55),
     'cinco dan seis, aunque queden cuatro; y sin sello, el techo es el de la sala');

  // La cuenta resuelta se escribe con los decimales que la hacen cuadrar a mano
  // (`decimalesDeLaCuenta`). Se rehace con las cifras que escribe el módulo
  // (`cifraEn`, `importeExactoEn`, `importeEn`), en dígitos exactos, y la juzga
  // el oráculo común: en coma flotante, 3 · 0,50 · 0,15 da 0,22499999…, que
  // redondea hacia abajo.
  const aMano = (c, tarifa, moneda, d) => cuadraAMano({
    E: exacta(cifraEn(c.expresion, d.terminos)), J: exacta(cifraEn(c.juicio, d.terminos)),
    M: exacta(cifraEn(c.media, d.media)), T: exacta(importeExactoEn(tarifa, moneda)),
    P: exacta(importeEn(c.precio, moneda)), U: { n: BigInt(c.usuarios), e: 0 }
  });
  const decimalesDe = (c, tarifa, decimales) => decimalesDeLaCuenta([{ ...c, precioMaxPorUsuario: tarifa }], decimales);
  const asamblea = cuentaDelComicio({ usuarios: 59, publicaciones: 55, votos: 427, limite: 20 }, 1);
  const suya = decimalesDe(asamblea, 1, 2);
  ok(!aMano(asamblea, 1, 'EUR', { terminos: 2, media: 2 }) && aMano(asamblea, 1, 'EUR', suya) && suya.cuadra
     && suya.media === 4 && suya.terminos === 4,
     `la de la DEMO no cuadra con dos decimales (59 · 0,58 no da ${importeEn(asamblea.precio, 'EUR')}), y con cuatro sí`);
  const empatada = cuentaDelComicio({ usuarios: 3, publicaciones: 1, votos: 2, limite: 10 }, 0.5);
  const suyaEmpatada = decimalesDe(empatada, 0.5, 2);
  ok(!aMano(empatada, 0.5, 'EUR', { terminos: 2, media: 2 }) && aMano(empatada, 0.5, 'EUR', suyaEmpatada) && suyaEmpatada.media === 3,
     `ni la que cae en medio céntimo: 3 · 0,50 € · 0,15 son 0,225 €, que a mano suben a 0,23, y el precio es ${importeEn(empatada.precio, 'EUR')}; con tres decimales, 0,149`);
  const llena = cuentaDelComicio({ usuarios: 40, publicaciones: 40, votos: 200, limite: 5 }, 2);
  const suyaLlena = decimalesDe(llena, 2, 2);
  ok(suyaLlena.cuadra && suyaLlena.terminos === 2 && suyaLlena.media === 2 && aMano(llena, 2, 'EUR', suyaLlena),
     `la que cuadra con dos decimales se escribe con dos: 40 · 2,00 € · 1,00 son ${importeEn(llena.precio, 'EUR')}`);

  // Y las raíces que caen justo en medio decimal, en los dos extremos de
  // `raizQueSeEscribe`: el de abajo entra y el de arriba no, porque una cifra se
  // escribe con la mitad hacia arriba. Ninguna cuenta de la rejilla cae ahí. La
  // raíz de 0,0875 y 0,196875 es 0,13125 exacta, que a mano sube a 0,1313: con
  // cuatro decimales no cuadra.
  for (const [cuenta, esperado, dicho] of [
    [{ usuarios: 80, publicaciones: 7, votos: 63, limite: 4 }, { terminos: 5, media: 5 }, 'la raíz justo en medio decimal no se da por la media de abajo'],
    [{ usuarios: 32, publicaciones: 15, votos: 3, limite: 5 }, { terminos: 5, media: 4 }, 'ni la media que la raíz alcanza por abajo pide un decimal de más']
  ]) {
    const c = cuentaDelComicio(cuenta, 1);
    const d = decimalesDe(c, 1, 2);
    ok(d.cuadra && d.terminos === esperado.terminos && d.media === esperado.media && aMano(c, 1, 'EUR', d),
       `${dicho}: ${cuenta.usuarios}/${cuenta.publicaciones}/${cuenta.votos}/${cuenta.limite} a 1 €, con ${d.terminos} y ${d.media} decimales (se esperan ${esperado.terminos} y ${esperado.media})`);
  }

  // Un precio en medio céntimo con una media que no se acaba no cuadra con
  // ningún número de decimales: esas llevan «≈» (`cuadra` falso). En la
  // rejilla, las demás cuadran a mano, y de las que no, se prueba que no cuadra
  // ninguna combinación de decimales.
  const tercio = cuentaDelComicio({ usuarios: 3, publicaciones: 1, votos: 1, limite: 1 }, 0.125);
  ok(tercio.precio === 0.125 && decimalesDe(tercio, 0.125, 2).cuadra === false,
     'la que no puede cuadrar lo dice, y la pantalla escribe «≈» antes del precio');
  const descuadran = [], sinSalida = [];
  let rehechas = 0;
  for (const moneda of ['EUR', 'CLP']) {
    const decimales = decimalesDeLaMoneda(moneda);
    for (const usuarios of [1, 3, 25, 59, 200, 2025]) {
      for (const tarifa of [0, 0.125, 0.5, 1, 1.005, 3, 100, 999999.9999]) {
        for (const limite of [1, 6, 20, 30]) {
          for (const publicaciones of [0, 1, Math.ceil(usuarios / 3), usuarios]) {
            for (const votos of [0, 1, 2, Math.floor(usuarios * limite / 3), usuarios * limite]) {
              const c = cuentaDelComicio({ usuarios, publicaciones, votos, limite }, tarifa);
              const d = decimalesDe(c, tarifa, decimales);
              const nombre = `${usuarios}/${publicaciones}/${votos}/${limite} a ${tarifa} ${moneda}`;
              rehechas++;
              if (d.cuadra) {
                if (!aMano(c, tarifa, moneda, d)) descuadran.push(nombre);
                continue;
              }
              sinSalida.push(nombre);
              for (let media = 2; media <= 12; media++) {
                for (let terminos = media; terminos <= 12; terminos++) {
                  if (aMano(c, tarifa, moneda, { terminos, media })) descuadran.push(`${nombre}, que cuadra con ${terminos} y ${media}`);
                }
              }
            }
          }
        }
      }
    }
  }
  ok(descuadran.length === 0 && sinSalida.length > 0,
     `y en la rejilla de ${rehechas}, en euros y en pesos, con tarifas de hasta cuatro decimales, cuadran a mano todas`
     + ` salvo ${sinSalida.length} en medio céntimo, que no cuadran con ningunos decimales`
     + (descuadran.length ? `; no: ${descuadran.slice(0, 3).join(', ')}` : ''));

  // Las filas de una tabla comparten columna. Con estas tres tarifas, el mayor
  // de los decimales que pide cada una de las dos descuadra la otra.
  const juntas = [0.58, 1.59, 9].map((tarifa) => {
    const filas = [{ usuarios: 59, publicaciones: 55, votos: 427, limite: 20 }, { usuarios: 25, publicaciones: 21, votos: 259, limite: 15 }]
      .map((a) => ({ ...cuentaDelComicio(a, tarifa), precioMaxPorUsuario: tarifa }));
    const d = decimalesDeLaCuenta(filas, 2), solas = filas.map((f) => decimalesDeLaCuenta([f], 2));
    const elMayor = { terminos: Math.max(...solas.map((s) => s.terminos)), media: Math.max(...solas.map((s) => s.media)) };
    return [d.cuadra && filas.every((f) => aMano(f, tarifa, 'EUR', d)), filas.every((f) => aMano(f, tarifa, 'EUR', elMayor))];
  });
  ok(juntas.every(([todas, conElMayor]) => todas && !conElMayor), 'y las filas de una tabla, con los mismos decimales en cada columna, cuadran todas a la vez');
}

console.log('\n— Y la cuenta que se cierra, y la factura del servicio —');
{
  const actividad = { usuarios: 25, publicaciones: 19, votos: 95, limite: 6 };
  const l = liquidar(actividad, 0.5);
  ok(l.precioMaxPorUsuario === 0.5 && l.precio === cuentaDelComicio(actividad, 0.5).precio && !('fecha' in l),
     'la cuenta cerrada lleva la tarifa con que se calculó, y no la fecha, que es la del calendario');
  ok(JSON.stringify(Object.keys(l)) === JSON.stringify(['precioMaxPorUsuario', 'usuarios', 'publicaciones',
     'votos', 'limite', 'expresion', 'juicio', 'media', 'precio']),
     'con las claves en el orden de siempre: en otro, dos sesiones iguales se guardarían distinto');
  const sinTarifa = liquidar(actividad, NaN);
  ok(sinTarifa.precioMaxPorUsuario === 0 && sinTarifa.precio === 0
     && Object.values(sinTarifa).every(Number.isFinite),
     'y sin tarifa se guarda gratis: un NaN volvería de la pestaña como null');

  let reunida = 0;
  const hoy = () => { reunida++; return { ...actividad, votos: 150 }; };
  const cobrada = lineaDeFactura(l, '2026-03-14', hoy, 9);
  ok(reunida === 0 && cobrada.liquidado && cobrada.precio === l.precio && cobrada.precioMaxPorUsuario === 0.5
     && cobrada.fechaLiquidacion === '2026-03-14',
     'una línea ya cobrada lleva su cuenta, su tarifa y la fecha de su cierre, y ni siquiera reúne la actividad de hoy');
  const abierta = lineaDeFactura(undefined, '2026-03-14', hoy, 2);
  ok(reunida === 1 && !abierta.liquidado && abierta.precioMaxPorUsuario === 2 && abierta.votos === 150
     && abierta.precio === cuentaDelComicio(hoy(), 2).precio && abierta.fechaLiquidacion === null,
     'una abierta se estima con la actividad y la tarifa de hoy');

  ok(conTarifa(cobrada, 7) === cobrada, 'previsualizar otra tarifa no toca una factura emitida');
  const otra = conTarifa(abierta, 4);
  ok(otra.precioMaxPorUsuario === 4 && Math.abs(otra.precio - 2 * abierta.precio) < 1e-9 && otra.media === abierta.media,
     'y a una abierta la recalcula con la tecleada, con la misma actividad');
  ok(conTarifa(abierta, undefined).precio === 0 && conTarifa(abierta, undefined).precioMaxPorUsuario === 0,
     'una tarifa borrada se previsualiza gratis, no NaN, y con la tarifa a cero');
  // Sin tarifa, la línea abierta lleva una tarifa de cero, como la cerrada: la
  // pantalla escribe con ella la cuenta («59 · 0,00 € · …»).
  const gratis = lineaDeFactura(undefined, '', hoy, undefined);
  ok(gratis.precio === 0 && gratis.precioMaxPorUsuario === 0 && lineaDeFactura(undefined, '', hoy, 0).precioMaxPorUsuario === 0,
     'y una abierta sin tarifa se estima gratis, con la tarifa a cero');

  const t = totalesDeFactura([cobrada, abierta, otra]);
  ok(t.liquidado === cobrada.precio && Math.abs(t.enCurso - abierta.precio - otra.precio) < 1e-9
     && t.comiciosLiquidados === 1 && t.comiciosEnCurso === 2 && t.votos === 95 + 150 + 150 && t.publicaciones === 3 * 19,
     'lo facturado y lo que va en curso, por separado, y las contribuciones y los votos, de todos');
  const nada = totalesDeFactura([]);
  ok(Object.values(nada).every(v => v === 0), 'y sin comicios, todo a cero');

  // El total es la suma de lo que se enseña: cada fila, en la unidad mínima de
  // la moneda.
  const fila = (precio) => ({ ...cobrada, precio });
  const dos = [fila(17.1337), fila(19.0421)];
  ok(Math.abs(totalesDeFactura(dos, 2).liquidado - 36.17) < 1e-9 && Math.abs(totalesDeFactura(dos).liquidado - 36.1758) < 1e-9,
     'con dos decimales, 17,13 y 19,04 suman 36,17, no los 36,18 de las cifras sin redondear');
  ok(totalesDeFactura(dos, 0).liquidado === 36 && decimalesDeLaMoneda('EUR') === 2 && decimalesDeLaMoneda('CLP') === 0,
     'y en una moneda sin decimales, en unidades: el euro lleva dos y el peso chileno, ninguno');
  // Redondeada como se escribe, desde sus cifras: con `Math.round`, 1,005 €
  // (1,00499… en coma flotante) se vería 1,01 € en su fila y sumaría 1,00.
  const seVe = (precio) => Number(importeEn(precio, 'EUR').replace(/[^\d,]/g, '').replace(',', '.'));
  const enMedio = [fila(1.005), fila(0.145)];
  ok(seVe(1.005) === 1.01 && seVe(0.145) === 0.15 && Math.abs(totalesDeFactura(enMedio, 2).liquidado - 1.16) < 1e-9,
     `y cada fila, como se ve: 1,005 € y 0,145 € se ven ${importeEn(1.005, 'EUR')} y ${importeEn(0.145, 'EUR')}, y suman ${importeEn(totalesDeFactura(enMedio, 2).liquidado, 'EUR')}`);
}

console.log('\n— Desde cuándo están congelados la lista y el censo —');
{
  ok(FASES.join() === 'Programado,Registro,Verificación,Publicación,Votación,Clasificación',
     'seis fases, en su orden: de la espera a la Clasificación');
  ok(FASES.filter(conListaCongelada).join() === 'Votación,Clasificación',
     'la lista y el censo se congelan al abrir la Votación y siguen así en la Clasificación; ninguna fase anterior los congela');
  const publican = (regla, caducado) => [null, ...FASES].filter(f => regla(f, caducado)).join();
  ok(publican(publicaElCenso, false) === 'Votación,Clasificación' && publican(publicaLosResultados, false) === 'Clasificación',
     'el censo se publica con ellos, y los resultados, solo al concluir');
  ok(publican(publicaElCenso, true) === '' && publican(publicaLosResultados, true) === '',
     '  y cumplido el olvido programado, ni lo uno ni lo otro');
  ok(FASES.every((f, i) => FASES.every((g, j) => antesDe(f, g) === (i < j))),
     'una fase va antes que otra si y solo si la precede en el calendario');
  const FIJADAS = { 'Publicación': 'caracteres', 'Votación': 'votos,caracteres,umbral', 'Clasificación': 'votos,caracteres,umbral' };
  ok([null, ...FASES].every((f) => Object.entries(comprometidasEn(f)).filter(([, fijada]) => fijada).map(([cifra]) => cifra).join() === (FIJADAS[f] ?? '')),
     'la extensión se fija al abrirse la sala de publicación, y la ratio y el umbral, al abrirse la Votación');
}

// Una participación dicha durante la Votación sería un resultado parcial, y un
// recuento de contribuciones antes de ella, un dato sellado. Se afirma fase a
// fase, con un comicio que lo tiene todo mal.
console.log('\n— Lo que vigila el Técnico, y cuándo puede decirlo —');
{
  const todoMal = { hayAnfitrion: false, anfitrionActivado: false, hayGestor: false, gestorQueCoteja: false, verificadas: 1, vigentes: 2, votos: 0, umbral: 60 };
  let preguntada = 0;
  const participacion = () => { preguntada++; return { pct: 12, alcanzaElUmbral: false }; };
  const por = {};
  for (const fase of FASES) {
    const d = diagnosticar({ ...todoMal, fase }, participacion);
    por[fase] = { d, motivos: motivosDeIncidencia(d).map(m => m.etiqueta) };
  }
  ok(['Programado', 'Registro', 'Verificación'].every(f => por[f].motivos.join() === 'Sin Anfitrión,Sin Gestor'),
     'mientras el censo se forma, solo se dice lo que falta en la casa: Anfitrión y Gestor');
  ok(por['Publicación'].motivos.join() === 'Sin Anfitrión,Sin Gestor,Censo corto',
     'cerrada la Verificación, también el censo corto');
  ok(por['Votación'].motivos.join() === 'Sin Anfitrión,Sin Gestor,Censo corto,Comicio inviable',
     'con la lista congelada, la inviabilidad, como aviso');
  ok(por['Clasificación'].motivos.join() === 'Sin Anfitrión,Sin Gestor,Censo corto,Comicio inviable' && por['Clasificación'].d.participacionPct === 12,
     'en Clasificación, la participación de un comicio inviable no se suma a su aviso, porque nadie pudo votar; su cifra sí se da');
  ok(preguntada === 1 && ['Programado', 'Registro', 'Verificación', 'Publicación', 'Votación'].every(f => por[f].d.participacionPct === null),
     'antes de Clasificación la participación ni se pregunta: su cifra es nula, no cero');
  const viable = motivosDeIncidencia(diagnosticar({ ...todoMal, vigentes: 3, fase: 'Clasificación' }, participacion)).map(m => m.etiqueta);
  ok(viable.join() === 'Sin Anfitrión,Sin Gestor,Censo corto,Participación del 12 %, umbral del 60 %',
     'y la de uno que pudo votarse, solo en Clasificación');
  ok(Object.values(por).every(({ d, motivos }) => d.incidencias === motivos.length),
     'y cada incidencia contada tiene su motivo dicho');
  ok(motivosDeIncidencia(por['Clasificación'].d).filter(m => m.grave).map(m => m.etiqueta).join() === 'Sin Anfitrión,Comicio inviable',
     'graves, las dos que dejan la casa sin poder funcionar: sin Anfitrión y el comicio inviable; las demás la estorban');

  // Con la casa completa: su Anfitrión y su Gestor, activados.
  const completa = { ...todoMal, hayAnfitrion: true, anfitrionActivado: true, hayGestor: true, gestorQueCoteja: true };
  const en = (fase, cambio) => diagnosticar({ ...completa, fase, ...cambio }, () => ({ pct: 80, alcanzaElUmbral: true }));
  ok(en('Votación', { verificadas: 9 }).comicioInviable && !en('Votación', { vigentes: 3, verificadas: 9 }).comicioInviable,
     'con dos contribuciones vigentes en la lista congelada el comicio es inviable (nadie vota), con tres ya no');
  // Un olvido que las deja en dos con votos ya dados no los deshace.
  const trasUnOlvido = { vigentes: 2, verificadas: 9 };
  ok(!en('Votación', { ...trasUnOlvido, votos: 4 }).comicioInviable, 'y si un olvido las deja en dos con votos ya dados, no');
  const alCierre = (votos) => motivosDeIncidencia(diagnosticar({ ...completa, ...trasUnOlvido, votos, fase: 'Clasificación' }, participacion))
    .map(m => m.etiqueta).join();
  ok(alCierre(0) === 'Comicio inviable' && alCierre(4) === 'Participación del 12 %, umbral del 60 %',
     `y al cierre lo dice como inviable, no como participación baja («${alCierre(0)}»): nadie pudo votar; con votos, su participación («${alCierre(4)}»)`);
  ok(en('Publicación', { verificadas: 2 }).censoInsuficiente && !en('Publicación', { verificadas: 3 }).censoInsuficiente,
     'dos cuentas con voto son censo corto, porque no firman las tres contribuciones que hacen falta para votar; tres, ya no');
  ok(['Votación', 'Clasificación'].every(f => en(f, { verificadas: 2, vigentes: 2, votos: 4 }).incidencias === 0),
     '  ni dos, si un olvido se llevó a la tercera con votos ya dados: su lista llegó a las tres');
  const corto = (fase) => motivosDeIncidencia(en(fase, { verificadas: 2 })).find(m => m.etiqueta === 'Censo corto')?.porque;
  const sinTres = 'sin tres firmantes, la lista no llega a las tres contribuciones que hacen falta para votar';
  ok(corto('Publicación') === `El censo se fija al abrirse la Votación, y hoy tiene menos de tres cuentas que puedan votar: ${sinTres}`
     && ['Votación', 'Clasificación'].every(f => corto(f) === `Su censo fijado tiene menos de tres cuentas con voto: ${sinTres}`),
     `en la Publicación, que se fijará: «${corto('Publicación')}»; después, lo que tiene el fijado, que un olvido puede acortar`);
  const sano = en('Clasificación', { verificadas: 9, vigentes: 9 });
  ok(sano.incidencias === 0 && sano.participacionPct === 80 && !sano.participacionBaja,
     'un comicio sano, ya clasificado y con el umbral alcanzado, no pide nada');

  const porque = (cambio, etiqueta) => motivosDeIncidencia(en('Registro', cambio)).find(m => m.etiqueta === etiqueta)?.porque;
  const sinGestor = { hayGestor: false, gestorQueCoteja: false };
  ok(porque(sinGestor, 'Sin Gestor') === 'Solo su Anfitrión coteja las altas',
     `sin Gestor, coteja su Anfitrión, solo: «${porque(sinGestor, 'Sin Gestor')}»`);
  ok(porque({ ...sinGestor, hayAnfitrion: false }, 'Sin Gestor') === 'Nadie puede cotejar las altas',
     `y sin Anfitrión tampoco, nadie: «${porque({ ...sinGestor, hayAnfitrion: false }, 'Sin Gestor')}»`);
  const sinActivar = en('Registro', { gestorQueCoteja: false });
  ok(sinActivar.sinGestor && sinActivar.gestorSinActivar && sinActivar.incidencias === 1
     && motivosDeIncidencia(sinActivar).map(m => m.etiqueta).join() === 'Gestor sin activar',
     'con su único Gestor sin activar, la casa no tiene quien coteje: «Gestor sin activar», una incidencia');
  ok(porque({ gestorQueCoteja: false }, 'Gestor sin activar') === 'Ningún Gestor ha activado aún su cuenta: solo su Anfitrión coteja las altas'
     && porque({ gestorQueCoteja: false, hayAnfitrion: false }, 'Gestor sin activar') === 'Ningún Gestor ha activado aún su cuenta: nadie puede cotejar las altas',
     `y dice quién coteja mientras: «${porque({ gestorQueCoteja: false }, 'Gestor sin activar')}»`);
  ok(!en('Registro', {}).gestorSinActivar && !en('Registro', sinGestor).gestorSinActivar,
     'ni con un Gestor que coteja ni sin ninguno se dice que no ha activado su cuenta');
  ok(porque({ hayAnfitrion: false }, 'Sin Anfitrión') === 'Nadie puede configurar el comicio',
     'sin Anfitrión, nadie configura el comicio, haya o no Gestor');

  // El fundador nace con su código por entregar: hay Anfitrión, pero no actúa.
  // La incidencia es del Técnico, que le entrega el código, y «Sin Gestor», que
  // es del Anfitrión, no la tapa.
  const sinCodigo = (fase, cambio = {}) => motivosDeIncidencia(en(fase, { anfitrionActivado: false, ...cambio }));
  ok(en('Registro', { anfitrionActivado: false }).anfitrionSinActivar && en('Registro', { anfitrionActivado: false }).incidencias === 1
     && sinCodigo('Registro').map(m => m.etiqueta).join() === 'Anfitrión sin activar',
     'con su Anfitrión sin activar, la casa lo dice aparte: «Anfitrión sin activar», una incidencia');
  ok(!en('Registro', { hayAnfitrion: false, anfitrionActivado: false }).anfitrionSinActivar && !en('Registro', {}).anfitrionSinActivar,
     'ni sin Anfitrión, que es otra incidencia, ni con el suyo activado');
  ok(sinCodigo('Programado')[0]?.grave === false && FASES.filter(f => f !== 'Programado').every(f => sinCodigo(f)[0]?.grave === true),
     'aviso mientras el comicio está Programado, y grave desde que abre el Registro, cuando ya llegan altas');
  ok(sinCodigo('Registro', sinGestor).find(m => m.etiqueta === 'Sin Gestor')?.porque === 'Nadie puede cotejar las altas'
     && sinCodigo('Registro', { gestorQueCoteja: false }).find(m => m.etiqueta === 'Gestor sin activar')?.porque
       === 'Ningún Gestor ha activado aún su cuenta: nadie puede cotejar las altas',
     'y sin Gestor que coteje no se dice que coteja su Anfitrión: tampoco puede');

  // Cumplido su olvido programado, el comicio ya no publica nada: lo suyo
  // (censo, lista y participación) deja de decirse; lo de la casa, no, porque
  // aún tiene remedio.
  const antesDelOlvido = preguntada;
  const olvidado = diagnosticar({ ...todoMal, fase: 'Clasificación', vigentes: 3, olvidoCumplido: true }, participacion);
  ok(motivosDeIncidencia(olvidado).map(m => m.etiqueta).join() === 'Sin Anfitrión,Sin Gestor' && olvidado.incidencias === 2
     && olvidado.participacionPct === null && preguntada === antesDelOlvido,
     'cumplido su olvido programado, del comicio no se dice nada, ni se pregunta su participación: solo lo que falta en la casa');
  ok(en('Clasificación', { verificadas: 1, olvidoCumplido: true }).incidencias === 0
     && motivosDeIncidencia(en('Clasificación', { verificadas: 1 })).map(m => m.etiqueta).join() === 'Censo corto,Comicio inviable',
     'y el censo corto y el comicio inviable se dicen hasta entonces, mientras sus documentos se publican');

  // El parte de guardia: solo quien pide algo, en el orden en que pide que el
  // Técnico actúe.
  const casa = (id, cambio, vence = null) => ({ id, vence, ...diagnosticar({ ...completa, verificadas: 9, vigentes: 9, fase: 'Votación', ...cambio },
    () => ({ pct: 0, alcanzaElUmbral: false })) });
  const parte = parteDeGuardia([
    casa('sana', {}),
    casa('sin-gestor', sinGestor),
    casa('dos-leves', { ...sinGestor, verificadas: 1 }),
    // El censo corto tiene remedio hasta que se fija.
    casa('corto-por-fijar', { verificadas: 2, fase: 'Publicación' }, 900),
    // Ya sin remedio: al final, aunque venzan antes que ninguna.
    casa('inviable', { vigentes: 2 }, 500),
    casa('corto-ya-fijado', { verificadas: 2 }, 400),
    // Inviable, pero sin Gestor: va con lo que aún tiene remedio, lo más
    // urgente que pide.
    casa('mixta', { ...sinGestor, vigentes: 2 }),
    casa('sin-gestor-que-vence-antes', sinGestor, 1000),
    casa('sin-anfitrion', { hayAnfitrion: false, anfitrionActivado: false }),
    casa('anfitrion-sin-activar', { anfitrionActivado: false })
  ]);
  ok(parte.map(c => c.id).join() === 'sin-anfitrion,anfitrion-sin-activar,corto-por-fijar,sin-gestor-que-vence-antes,dos-leves,mixta,sin-gestor,corto-ya-fijado,inviable',
     'primero la casa sin quien convoque ni coteje; después lo que tiene remedio, lo que vence antes delante y, a igual plazo, lo que más pide;'
     + ` y al final lo que ya no lo tiene, el censo corto ya fijado y el comicio inviable; la sana no sale (${parte.map(c => c.id).join(', ')})`);
  ok(parte.every(c => c.motivos.length === c.incidencias && typeof c.id === 'string'),
     'y cada casa sale con sus motivos y con lo que ya traía');
  const perdidas = parte.filter(c => c.sinRemedio).map(c => c.id).join();
  ok(perdidas === 'corto-ya-fijado,inviable', `y dice cuáles ya no tienen remedio, delante de las que van los mensajes sin leer: ${perdidas}`);
}

// El correo interno. Importa lo que no se ve: si se sirviera a cualquiera, una
// casa leería el de otra, canal de denuncia incluido, y el Técnico, lo que se
// dice dentro de una casa.
console.log('\n— Quién lee qué correo —');
{
  const m = (id, de, para, enviado) => ({ id, de, para, grupo: 'participantes', cuerpo: 'Hola', enviado, escrita: enviado });
  const correo = [
    m('a', 'Ana', 'Berta', 10), m('b', 'Berta', 'Ana', 30), m('c', 'Ana', DIRECCION_SERVICIO, 20),
    m('d', 'Tomás', 'Ana', 40), m('e', 'Carla', 'Dani', 50), m('f', 'Dani', 'Tomás', 5)
  ];
  let pedidas = 0;
  const filas = () => { pedidas++; return correo; };
  const ids = (lista) => lista.map(x => x.id).join('');

  ok(ids(correoDelServicio('Propietario', DIRECCION_SERVICIO, filas)) === 'c',
     'la Dirección lee, de todas las casas, lo que va o viene de su buzón: ni lo que se dicen dentro ni lo que escriben a un Técnico');
  ok(ids(correoDelServicio('Propietario', DIRECCION_SERVICIO, () => [...correo, m('g', DIRECCION_SERVICIO, 'Carla', 60)])) === 'gc',
     'también lo que escribe ella, lo más reciente primero');
  ok(ids(correoDelServicio('Técnico', 'Tomás', filas)) === 'df',
     'el Técnico, solo lo que va o viene de él: atender la infraestructura no abre lo que se dice dentro');
  pedidas = 0;
  ok(['Participante', 'Gestor', 'Anfitrión'].every(r => correoDelServicio(r, 'Ana', filas).length === 0) && pedidas === 0,
     'a un miembro de una casa, el del servicio ni se le reúne');
  ok(ids(correoDeCasa('Participante', 'Ana', filas)) === 'dbca',
     'un miembro lee lo que va o viene de él, en todos los comicios de su casa');
  ok(!correoDeCasa('Gestor', 'Berta', filas).some(x => x.id === 'e' || x.id === 'd'),
     'y ser de la misma casa no le abre lo que se dicen los demás');
  pedidas = 0;
  ok(['Propietario', 'Técnico'].every(r => correoDeCasa(r, 'Ana', filas).length === 0) && pedidas === 0,
     'al personal del servicio, el de una casa ni se le reúne: lo suyo es el del servicio');
  ok(correo.map(x => x.id).join('') === 'abcdef', 'y ordenar no desordena la lista de quien la presta');
  ok(quienLoLee('Berta') === 'Berta' && quienLoLee(DIRECCION_SERVICIO) === `la ${DIRECCION_SERVICIO}`,
     'el redactor dice quién lo leerá: una persona, por su nombre, y la Dirección, con su artículo');

  ok(ids(buzonDe(DIRECCION_SERVICIO, correo)) === 'c' && ids(buzonDe('Ana', correo)) === 'bd',
     'el buzón de cada cual, lo dirigido a su nombre: lo enviado no vuelve como recibido');
  ok(marcaDeLectura(correo) === 50 && marcaDeLectura([]) === 0,
     'leer marca la hora del mensaje más reciente, no la del reloj; un buzón vacío, cero');
  ok(esNuevo(m('x', 'Berta', 'Ana', 31), 30, 'Ana') && !esNuevo(m('x', 'Berta', 'Ana', 30), 30, 'Ana')
     && !esNuevo(m('x', 'Ana', 'Ana', 99), 30, 'Ana') && !esNuevo({ ...m('x', 'Berta', 'Ana', 31), escrita: undefined }, 30, 'Ana'),
     'nuevo es lo escrito en la DEMO DESPUÉS de lo leído, y por otra persona: lo sembrado llega leído');
  ok(nuevosDesde(buzonDe('Ana', correo), 30, 'Ana') === 1 && nuevosDesde(buzonDe('Ana', correo), 0, 'Ana') === 2,
     'y lo nuevo se cuenta en el buzón de quien mira');
  const mismo = (a, b) => esDeEseBuzon(buzonLeido(...a))(buzonLeido(...b));
  ok(mismo(['Tomás', 'Técnico', 'o1'], ['Tomás', 'Técnico', 'o2']) && mismo(['Pilar', 'Propietario', 'o1'], ['Pilar', 'Propietario', 'o2']),
     'lo leído del personal es del servicio entero, entre por la casa que entre');
  ok(!mismo(['Ana', 'Participante', 'o1'], ['Ana', 'Participante', 'o2']) && !mismo(['Ana', 'Participante', 'o1'], ['Berta', 'Participante', 'o1'])
     && !mismo(['Ana', 'Técnico', 'o1'], ['Ana', 'Participante', 'o1']),
     'y el de un miembro, de su casa: leer en una no da por leído lo de otra, ni lo del servicio');
  ok(['Participante', 'Gestor', 'Anfitrión'].every(rol => mismo(['Ana', 'Gestor', 'o1'], ['Ana', rol, 'o1'])),
     '  tenga en ella el cargo que tenga: quien cambia de cargo no vuelve a ver como nuevo lo que ya leyó');
  ok(JSON.stringify(buzonLeido('Ana', 'Gestor', 'o1')) === '{"de":"Ana","alcance":"o1"}'
     && esDeEseBuzon(buzonLeido('Ana', 'Gestor', 'o1'))({ de: 'Ana', alcance: 'o1', hasta: 5 }),
     'la marca lleva en sus campos de quién es, sin clave que componer');

  // Una conversación en regla, cambiándole los hechos.
  const comicio = (cambio = {}) => ({ deMiCasa: true, destinoEnLaCasa: true, destinoDelServicio: false,
    cotejado: true, destinoCoteja: false, destinoParticipa: false, leEscribio: false, ...cambio });
  const motivo = (cuerpo, { para = 'Berta', rol = 'Participante', c = comicio() } = {}) => motivoSinEnviar(para, cuerpo, 'Ana', rol, c);
  // «Hola», a Berta, con esos hechos; y lo mismo a los dos puestos del
  // servicio.
  const hola = (hechos, rol = 'Participante') => motivo('Hola', { rol, c: comicio(hechos) });
  const delServicio = (hechos, sale) => ['Propietario', 'Técnico'].every(rol => hola(hechos, rol) === sale);
  ok(motivo('   ') === 'vacio' && motivo('   ', { para: 'Ana', c: null }) === 'vacio',
     'lo escrito se mira primero: un mensaje en blanco es «vacío» aunque además vaya a quien lo escribe y a ninguna parte');
  ok(motivo('\u200B') === 'vacio' && motivo(' \u2060 ') === 'vacio' && motivo('\u00AD\u200E') === 'vacio',
     '  y uno hecho solo de lo que no se ve (un espacio de anchura cero, una unión, un guion blando), también');
  ok(motivo('x'.repeat(LARGO_DE_UN_MENSAJE)) === null && motivo(' ' + 'x'.repeat(LARGO_DE_UN_MENSAJE) + '\n') === null
     && motivo('x'.repeat(LARGO_DE_UN_MENSAJE + 1)) === 'largo',
     `caben ${LARGO_DE_UN_MENSAJE} caracteres, sin contar los blancos de los bordes, y ni uno más`);
  ok(motivo('🌻'.repeat(LARGO_DE_UN_MENSAJE)) === null && motivo('🌻'.repeat(LARGO_DE_UN_MENSAJE + 1)) === 'largo',
     'y en caracteres: un emoji cuenta uno, no las dos unidades de UTF-16 en que se guarda');
  ok(motivo('\u200B'.repeat(600) + 'a') === null && motivo('\u200B'.repeat(10) + 'x'.repeat(LARGO_DE_UN_MENSAJE)) === null,
     '  y lo que no se ve no cuenta: «a» con seiscientos espacios de anchura cero delante cabe, porque no se guardan');
  ok(motivo('Hola', { para: 'Ana' }) === 'a-uno-mismo', 'nadie se escribe a sí mismo');
  ok([{}, { c: null }].every(donde => motivo('Hola', { para: IDENTIDAD_OLVIDADA, ...donde }) === 'a-quien-ya-no-esta'),
     'ni a quien ya no está: una identidad olvidada ya no tiene buzón, y el a quién se mira antes que el dónde');
  ok(['Participante', 'Propietario', 'Técnico'].every(rol => motivo('Hola', { rol, c: null }) === 'casa-inexistente'),
     'ni a una conversación sin casa donde guardarse: una que no existe, o la de quien no está en ninguna y no dice cuál');
  ok(hola({ deMiCasa: false }) === 'otra-casa', 'un miembro escribe en su casa, y no fuera de ella');
  // Entre dos del personal no hay casa: el servicio guarda ese correo, y quien
  // lo reúne da la conversación por buena con solo ese destino.
  const delPersonal = { deMiCasa: false, destinoEnLaCasa: false, destinoDelServicio: true, cotejado: false };
  ok(delServicio(delPersonal, null), 'el personal se escribe entre sí sin casa de por medio');
  ok(delServicio({ deMiCasa: false }, null), 'el personal del servicio escribe a cualquier casa: ninguna cierra su canal, que es también el de denuncia');
  const nadie = { destinoEnLaCasa: false };
  ok(hola(nadie) === 'a-quien-no-lo-leeria' && delServicio(nadie, 'a-quien-no-lo-leeria'),
     'a un nombre que no tiene fila en el censo de esa casa ni es del servicio no le escribe nadie: no lo leería');
  ok(hola({ ...nadie, destinoDelServicio: true }) === null, 'al personal del servicio, sí, aunque no sea de la casa: lo lee en el correo de todas');
  ok(hola({ ...nadie, deMiCasa: false }) === 'otra-casa', 'y el dónde se mira antes: fuera de su casa, el motivo es la casa y no quien lo recibe');
  ok(hola({}) === null, 'y un mensaje en regla, a otra persona y en su casa, sale');

  const conClasificacion = { clasificado: true }, sinClasificacion = { clasificado: false };
  const avisar = (trata, enUno, cuerpo = 'Hola') => motivoSinAvisar(null, cuerpo, trata, enUno);
  ok(motivoSinAvisar('sin-alcance', 'Hola', 'casa', conClasificacion) === 'sin-alcance' && motivoSinAvisar('sin-activar', '', 'referentes', null) === 'sin-activar',
     'un aviso de la casa lo publica quien la administra, con la cuenta activada, diga lo que diga');
  ok(avisar('casa', null, ' \u200B ') === 'vacio' && avisar('casa', null, 'x'.repeat(LARGO_DE_UN_MENSAJE + 1)) === 'largo'
     && avisar('casa', null, '🌻'.repeat(LARGO_DE_UN_MENSAJE)) === null,
     `  con un cuerpo que se lee, de ${LARGO_DE_UN_MENSAJE} caracteres como mucho, contados como los de un mensaje`);
  ok(avisar('casa', null) === null && avisar('comicio', null) === 'sin-comicio' && avisar('comicio', sinClasificacion) === null,
     '  a toda la casa, siempre; sobre un comicio, si la sesión está en uno');
  ok(avisar('referentes', sinClasificacion) === 'sin-clasificacion' && avisar('referentes', null) === 'sin-comicio' && avisar('referentes', conClasificacion) === null,
     '  y la respuesta a sus Referentes, con la clasificación publicada: antes no hay a quién responder');
  const sinCotejo = { cotejado: false };
  ok(hola(sinCotejo) === 'sin-cotejar', 'sin cotejo, una cuenta no escribe al resto de la casa: la clave de alta no es secreta, y el alta puede ser inventada');
  ok(hola({ ...sinCotejo, destinoCoteja: true }) === null && hola({ ...sinCotejo, destinoEnLaCasa: false, destinoDelServicio: true }) === null,
     'pero sí a quien coteja en su casa y al personal del servicio, que resuelven su caso o reciben su denuncia');
  ok(hola({ ...sinCotejo, leEscribio: true }) === null, 'y contesta a quien le escribió');
  ok(delServicio(sinCotejo, null), 'el cotejo es de las cuentas de una casa: al personal del servicio no se le pide');
  const aUnParticipante = { deMiCasa: false, destinoParticipa: true };
  ok(delServicio(aUnParticipante, 'sin-iniciar'),
     'el personal del servicio no abre conversación con un Participante: quien gestiona el servicio no escribe por su cuenta a quien vota');
  ok(delServicio({ ...aUnParticipante, leEscribio: true }, null) && delServicio({ deMiCasa: false, destinoCoteja: true }, null),
     '  le contesta, si le escribió, y a los responsables de la casa, que la cotejan o la administran, les escribe sin más');
  ok(hola({ ...aUnParticipante, deMiCasa: true }) === null, '  entre miembros de la casa no cuenta: un Participante escribe a otro');
  ok(delServicio({ ...aUnParticipante, ...nadie }, 'a-quien-no-lo-leeria'), '  y se mira al final: un nombre que nadie leería se dice antes');
  ok(hola({ ...sinCotejo, ...nadie }) === 'a-quien-no-lo-leeria' && hola({ ...sinCotejo, deMiCasa: false }) === 'otra-casa',
     'y se mira al final: un nombre que nadie leería, o un comicio de otra casa, se dicen antes');
  ok(motivo('Hola', { rol: null }) === 'sin-sesion' && motivo('   ', { rol: null, para: 'Ana', c: null }) === 'sin-sesion',
     'pero sin sesión no sale ninguno, y es lo primero que se dice: no habría quién lo firmara');
  const casos = [{}, { para: 'Ana' }, { para: IDENTIDAD_OLVIDADA }, { c: null }, { c: comicio({ deMiCasa: false }) }, { c: comicio(nadie) },
    { rol: 'Técnico', c: comicio(delPersonal) }, { c: comicio(sinCotejo) }, { c: comicio({ ...sinCotejo, leEscribio: true }) }, { rol: null },
    { rol: 'Propietario', c: comicio(aUnParticipante) }];
  const destino = ({ para = 'Berta', rol = 'Participante', c = comicio() }) => motivoSinDestino(para, 'Ana', rol, c);
  ok(casos.every(o => destino(o) === motivo('Hola', o)) && new Set(casos.map(destino)).size === 9,
     'y sin lo escrito se dice lo mismo de a quién y dónde: le llega o no, y por qué, antes de escribir nada');

  ok(new Set(Object.values(GRUPO_DEL_ROL)).size === 5 && GRUPO_DEL_ROL.Gestor === 'gestores' && GRUPO_DEL_ROL.Propietario === 'propietario',
     'cada rol tiene su grupo del directorio, y ninguno se repite');
  ok(canalDeLaConversacion('anfitrion', ['Participante'], ['Anfitrión']) === 'anfitrion'
     && canalDeLaConversacion('gestores', ['Gestor'], ['Participante']) === 'gestores',
     'el que propone la pantalla vale si es el de quien recibe, o el de quien contesta por él');
  ok(canalDeLaConversacion('tecnicos', ['Participante'], ['Anfitrión']) === 'anfitrion'
     && canalDeLaConversacion('Participante', ['Gestor'], ['Participante']) === 'participantes',
     'un grupo que no es de ninguna de las dos partes, o un texto que no es un grupo, da paso al de quien recibe');
  ok(canalDeLaConversacion('propietario', ['Participante'], []) === 'participantes'
     && canalDeLaConversacion('participantes', ['Propietario'], ['Técnico', 'Participante']) === 'participantes',
     'sin puesto conocido de quien recibe, el de quien escribe; y con dos, vale cualquiera de ellos');
  ok(canalDeLaConversacion('anfitrion', ['Técnico'], ['Participante']) === 'tecnicos'
     && canalDeLaConversacion('anfitrion', ['Propietario'], ['Participante']) === 'propietario'
     && canalDeLaConversacion('tecnicos', ['Propietario'], ['Gestor']) === 'gestores',
     'el personal del servicio contesta desde el suyo a quien ya solo participa: el de los Participantes es entre miembros de la casa');
}

// Cómo se entra en una casa: clave de alta, cotejo, código personal y
// activación. No puede pasar que una cuenta nazca sin la clave, que alguien
// coteje la suya, que una declinada se active por detrás o que el código lo
// lea quien no debe.
console.log('\n— La clave de alta de una casa —');
{
  const alfabeto = [...ALFABETO_CLAVE];
  ok(new Set(alfabeto).size === alfabeto.length && alfabeto.every(c => /^[A-Z2-9]$/.test(c))
     && ![...'0O1IL'].some(c => ALFABETO_CLAVE.includes(c)),
     `${alfabeto.length} caracteres distintos, sin los que se confunden al dictarlos (0/O, 1/I/L)`);
  const claves = Array.from({ length: 2000 }, () => claveNueva(new Set()));
  ok(claves.every(c => c.length === LARGO_CLAVE && [...c].every(x => ALFABETO_CLAVE.includes(x))),
     `cada clave, ${LARGO_CLAVE} caracteres del alfabeto`);
  ok(alfabeto.every(x => claves.some(c => c.includes(x))),
     'y ninguno del alfabeto se queda sin salir: el azar los alcanza todos');
  // Con un azar guionizado: cada llamada, el siguiente índice de la lista.
  const guion = (...indices) => { const pedidos = []; let i = 0; const f = (n) => { pedidos.push(n); return indices[i++ % indices.length]; }; f.pedidos = pedidos; return f; };
  const sinUsar = guion(0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1);
  ok(claveNueva(new Set(), sinUsar) === 'AAAAAA' && sinUsar.pedidos.length === LARGO_CLAVE
     && sinUsar.pedidos.every(n => n === ALFABETO_CLAVE.length),
     'cada carácter se pide al azar entre los del alfabeto entero, y la primera clave libre se queda');
  ok(claveNueva(new Set(['AAAAAA']), guion(0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1)) === 'BBBBBB',
     'una clave que ya tiene otra casa no se repite: se saca otra');
  const atascado = guion(0);
  ok(claveNueva(new Set(['AAAAAA']), atascado).length === LARGO_CLAVE && atascado.pedidos.length <= 20 * LARGO_CLAVE,
     'y con un azar que no sale de ahí, se rinde a tiempo en vez de colgarse');

  ok(normalizaClave(' ab-c3 d\t4 ') === 'ABC3D4' && normalizaClave('') === '',
     'lo dictado se compara sin espacios, guiones ni minúsculas');
  ok(claveCorrecta('ABC234', 'abc-234') && !claveCorrecta('ABC234', 'ABC235') && !claveCorrecta('ABC234', 'ABC2345'),
     'la clave abre si coincide, escrita como se escriba, y solo entonces');
  ok(!claveCorrecta('', '') && !claveCorrecta('', ' - '),
     'una casa sin clave no admite ninguna, tampoco la vacía');
  ok(veLaClave(null, false, true) && veLaClave('Anfitrión', true, false) && !veLaClave('Anfitrión', false, false) && !veLaClave('Gestor', true, false),
     'la ve cualquiera mientras la casa admite altas, y siempre su Anfitrión');
}

console.log('\n— La puerta que una casa abre a un Participante —');
{
  // Lo que decide es la casa, no el comicio por el que se entra: si alguno de
  // sus comicios está en Registro.
  const casas = [true, false];
  ok(puertaDelParticipante(undefined, true) === 'crear' && puertaDelParticipante(undefined, false) === 'cerrado',
     'sin cuenta, solo una casa con algún comicio en Registro deja crearla; sin ninguno no se entra, que es más honesto que un alta a destiempo');
  ok(casas.every(r => puertaDelParticipante(cuenta('Participante'), r) === 'entrar'), 'con la cuenta activada se entra, admita o no altas la casa');
  ok(['PENDIENTE', 'CODIGO_EMITIDO', 'RECHAZADA'].every(estado => casas.every(r => puertaDelParticipante(cuenta('Participante', estado), r) === 'activar')),
     'y con una a medias se retoma, también con un Registro abierto: no se le ofrece crear otra ni se le pide otra vez la clave');
  const crear = (cambio) => motivoSinCrearCuenta({ delServicio: false, puerta: 'crear', claveCorrecta: true, vinculo: 'Coro', ...cambio });
  const largo = 'v'.repeat(LARGO_DE_UN_VINCULO + 1);
  ok(crear({}) === null && crear({ vinculo: '' }) === null,
     'con la clave de alta y un vínculo que cabe, o ninguno, que se declara «General», el alta se crea');
  ok([{ delServicio: true, puerta: null, claveCorrecta: false, vinculo: largo }, { puerta: null, claveCorrecta: false }, { puerta: 'cerrado', claveCorrecta: false },
      { claveCorrecta: false, vinculo: largo }, { vinculo: largo }, { vinculo: 'Toda la organización' }].map(crear).join()
       === 'del-servicio,sin-comicio,cerrada,clave,vinculo-largo,vinculo-reservado',
     'y no, por este orden: la cuenta de la DEMO del personal, un comicio que no existe, la puerta cerrada, otra clave y un vínculo largo o reservado');
  ok(['activar', 'entrar'].every((puerta) => crear({ puerta, claveCorrecta: false, vinculo: largo }) === null),
     'retomar una cuenta no pide la clave ni mira el vínculo, que ya se declaró');
}

console.log('\n— Quién coteja, y sobre quién —');
{
  ok(ROLES_QUE_COTEJAN.length === 2 && coteja('Gestor') && coteja('Anfitrión')
     && !['Participante', 'Técnico', 'Propietario'].some(coteja),
     'cotejan el Gestor y el Anfitrión de la casa; ni quien participa ni el personal del servicio');
  ok([true, false].every(hayGestor => coteja(quienCoteja(hayGestor).rol) && alguienQueCoteja(quienCoteja(hayGestor)).endsWith(quienCoteja(hayGestor).rol)),
     'a quien se acude para el cotejo coteja de verdad, y se le nombra por su puesto');
  ok(quienCoteja(true).rol === 'Gestor' && quienCoteja(false).rol === 'Anfitrión' && quienCoteja(false).grupo === 'anfitrion',
     'con Gestor en la casa, a sus Gestores, la vía ordinaria; sin ninguno, al Anfitrión, en su grupo del directorio');
  // Para el cotejo propio, solo cuenta un Gestor que podría hacerlo: otro, y con
  // la cuenta activada, como pide `motivoSinAlcance`.
  const censo = ['Ana', 'Berta', 'Ciro'].map(nombre => ({ nombre }));
  const casa = (estados) => ({ Ana: cuenta('Participante', 'PENDIENTE'), ...estados });
  const gestor = (estado) => cuenta('Gestor', estado), meCoteja = (cuentas) => quienMeCoteja('Ana', censo, cuentas);
  ok(alguienQueCoteja(meCoteja(casa({ Berta: gestor('VERIFICADA') }))) === 'un Gestor' && meCoteja(casa({ Berta: gestor('CODIGO_EMITIDO') })).rol === 'Anfitrión'
     && meCoteja(casa({ Berta: gestor('PENDIENTE'), Ciro: gestor('VERIFICADA') })).grupo === 'gestores',
     'quien espera su cotejo acude a un Gestor que ya lo puede hacer; si el único no ha activado su cuenta, al Anfitrión');
  const yoGestor = { Ana: gestor('PENDIENTE') };
  ok(meCoteja(yoGestor).rol === 'Anfitrión' && meCoteja({ Ana: gestor('VERIFICADA') }).rol === 'Anfitrión',
     'el único Gestor no acude a sí mismo, active o no su cuenta: acude al Anfitrión');
  const conOtro = meCoteja({ ...yoGestor, Ciro: gestor('VERIFICADA') });
  ok(conOtro.rol === 'Gestor' && conOtro.otro && !quienCoteja(true).otro
     && alguienQueCoteja(conOtro) === 'otro Gestor' && alguienQueCoteja(quienCoteja(true)) === 'un Gestor',
     'y con otro que coteje, a un Gestor se le dice «otro Gestor», que «un Gestor» parecería él; a la casa, «un Gestor»');
  ok(quienMeCoteja('Ana', censo.slice(0, 1), { Ana: yoGestor.Ana, Berta: gestor('VERIFICADA') }).rol === 'Anfitrión',
     'y no cuenta a quien no tiene fila en el censo de la casa');
  ok(gestorQueCoteja(gestor('VERIFICADA'))
     && !['PENDIENTE', 'CODIGO_EMITIDO', 'RECHAZADA'].some(e => gestorQueCoteja(gestor(e)))
     && yaCoteja(cuenta('Anfitrión')) && !gestorQueCoteja(cuenta('Anfitrión')) && !yaCoteja(cuenta('Participante')) && !gestorQueCoteja(undefined),
     'coteja como Gestor quien tiene el puesto y ya activó su cuenta: el puesto solo no basta');
  // Devolver a un Gestor a Participante: si la cola pasa a su Anfitrión, Permisos
  // lo avisa antes de confirmar.
  ok(colaAlDevolverAlGestor(gestor('VERIFICADA'), [cuenta('Participante'), cuenta('Anfitrión')]) === 'sin-gestor'
     && colaAlDevolverAlGestor(gestor('PENDIENTE'), []) === 'sin-gestor',
     'devolver al único Gestor deja la casa sin ninguno, active o no su cuenta');
  ok(colaAlDevolverAlGestor(gestor('VERIFICADA'), [gestor('CODIGO_EMITIDO'), undefined]) === 'sin-activar',
     '  devolver al único que coteja, con otros que aún no activan su cuenta, deja la cola a su Anfitrión');
  ok(colaAlDevolverAlGestor(gestor('VERIFICADA'), [gestor('VERIFICADA'), gestor('PENDIENTE')]) === null
     && colaAlDevolverAlGestor(gestor('CODIGO_EMITIDO'), [gestor('PENDIENTE')]) === null,
     '  y no cambia nada si queda otro que coteja, o si él aún no cotejaba y quedan otros');
  ok([cuenta('Participante'), cuenta('Anfitrión'), undefined].every(c => colaAlDevolverAlGestor(c, []) === null), '  ni si quien se devuelve no era Gestor');
  const suAnfitrion = cuenta('Anfitrión', 'PENDIENTE');
  const solo = meCoteja({ Ana: suAnfitrion, Berta: gestor('CODIGO_EMITIDO') });
  ok(solo.rol === 'Técnico' && solo.grupo === 'tecnicos' && alguienQueCoteja(solo) === 'el personal del servicio'
     && alguienQueCoteja(meCoteja({ Ana: suAnfitrion, Berta: gestor('VERIFICADA') })) === 'un Gestor',
     'el Anfitrión sin Gestor que lo coteje acude al personal del servicio, no a sí mismo; con uno que coteje, a un Gestor');
  const alcance = (cambio) => motivoSinAlcance({ rol: 'Gestor', activada: true, yo: 'Gabriela', nombre: 'Ana', enElCenso: true, ...cambio });
  ok(['Participante', 'Técnico', 'Propietario'].every(rol => alcance({ rol }) === 'sin-alcance' && alcance({ rol, nombre: 'Gabriela', enElCenso: false }) === 'sin-alcance'),
     'sin el puesto, «sin alcance», se mire a quien se mire');
  ok(['Gestor', 'Anfitrión'].every(rol => alcance({ rol, nombre: 'Gabriela', enElCenso: false }) === 'propio'),
     'nadie coteja lo suyo, y se le dice así aunque además le falte la fila');
  ok(alcance({ nombre: IDENTIDAD_OLVIDADA }) === 'sin-censo', 'sobre la identidad olvidada no se actúa, aunque conserve su fila');
  ok(alcance({ enElCenso: false }) === 'sin-censo' && alcance({}) === null, 'ni sobre quien no está en el censo de la casa; sobre el resto, sí');
  // Avala a otros solo quien ya consta, como administra la casa.
  ok(['Gestor', 'Anfitrión'].every(rol => alcance({ rol, activada: false }) === 'sin-activar'),
     'quien no ha activado su cuenta no coteja, no emite, no declina ni devuelve a la cola');
  ok(alcance({ rol: 'Participante', activada: false }) === 'sin-alcance' && alcance({ activada: false, nombre: 'Gabriela' }) === 'sin-activar',
     'y se dice tras el puesto y antes de sobre quién');

  ok(motivoSinCotejar('propio', '', false) === 'propio', 'el alcance se mira antes que lo escrito');
  ok(motivoSinCotejar(null, '  \n\t ', false, ['´']) === 'vacio' && motivoSinCotejar(null, ' Coro ', false) === null,
     'un vínculo en blanco no se coteja, aunque la casa escriba uno que solo es una tilde; uno que dice algo, sí');
  // El largo, contado como se guarda. Lo que el campo no deja escribir
  // (`zvLargo`) lo niega también el servicio a quien lo llame sin campo.
  const vinculoJusto = 'v'.repeat(LARGO_DE_UN_VINCULO);
  ok(motivoSinCotejar(null, `  ${vinculoJusto}\n`, false) === null && motivoSinCotejar(null, vinculoJusto + 'v', false) === 'largo',
     `y cabe hasta los ${LARGO_DE_UN_VINCULO} caracteres, sin contar los blancos que no se guardan: ni uno más`);
  ok(vinculoInadmisible(' ') === 'vacio' && vinculoInadmisible(vinculoJusto + 'v') === 'largo' && vinculoInadmisible(vinculoJusto) === null,
     'que es lo mismo que se le pide al vínculo que llega con la emisión del código');
  ok(vinculoInadmisible('🎻'.repeat(LARGO_DE_UN_VINCULO)) === null && vinculoInadmisible('🎻'.repeat(LARGO_DE_UN_VINCULO + 1)) === 'largo',
     'con la misma vara que las contribuciones: en caracteres');
  // Ni uno que el acta del ámbito leería como otra cosa: «Toda la
  // organización», medido como un nombre reservado, la coma que separa los
  // vínculos y las marcas de sus excepciones. Con el primero, el acta
  // anunciaría a toda la casa un comicio que solo alcanza a quien lo lleva.
  ok(['Toda la organización', ' toda la ORGANIZACION ', 'T\u043Eda la organización']
       .every(v => vinculoInadmisible(v) === 'reservado' && motivoSinCotejar(null, v, false) === 'reservado'),
     'un vínculo no se llama como el ámbito de toda la casa, con las mayúsculas, las tildes y el alfabeto que sean');
  ok(['Refugio y rutas, Secretaría', 'Refugio y rutas\uFF0C Secretaría', 'Coro · dentro pese al ámbito: Ana', 'Coro · FUERA pese al ambito:']
       .every(v => vinculoInadmisible(v) === 'reservado'),
     'ni lleva la coma que separa los vínculos en esa acta ni una de las marcas de sus excepciones');
  ok(['Coro,Bajos', 'Coro · Bajos', 'Toda la organización juvenil', 'Sin vínculos', 'Dentro pese al ámbito'].every(v => vinculoInadmisible(v) === null)
     && delActaDelAmbito('Refugio y rutas, Secretaría', true) === ', ' && delActaDelAmbito('toda la organizacion', true) === 'Toda la organización'
     && delActaDelAmbito('Coro · dentro pese al ámbito: Ana', true) === '· dentro pese al ámbito:',
     'lo demás sigue libre, y lo reservado se cita como lo escribe el acta');
  ok(motivoSinCotejar(null, 'Secretaría', true) === 'firma-en-la-lista'
     && motivoSinCotejar(null, ' ', true) === 'vacio',
     'ni uno que dejaría una firma de la lista sin su fila en el censo, que se mira lo último');

  // El vínculo nuevo, escrito como lo escribe la casa, deja una firma sin fila
  // si saca a quien firmó del ámbito de un comicio aún sin congelar.
  const ana = { id: 1, nombre: 'Ana', vinculo: 'Coro' };
  const suya = { id: 'a', firmada: 0, hoja: '', estado: 'vigente', firmante: 'Ana', texto: 'Una idea' };
  const delCoro = { congelacion: null, contribuciones: [suya], ambito: ambito(['Coro']) };
  ok(dejaUnaFirmaSinFila(ana, 'Secretaría', ['Coro', 'Secretaría'],
       [[suya, { ...suya, firmante: 'Luis' }], [{ ...suya, firmante: 'Luis' }]].map(contribuciones => ({ ...delCoro, contribuciones }))),
     'un vínculo que saca a quien firmó del ámbito de un comicio aún sin congelar deja su firma sin fila, aunque en él firmen otros y en otro no firmara');
  ok(!dejaUnaFirmaSinFila(ana, ' coro ', ['Coro'], [delCoro]),
     'el que ya tiene, tecleado de otro modo, no: se escribe como la casa');
  const laDeja = (cambio) => dejaUnaFirmaSinFila(ana, 'Secretaría', [], [{ ...delCoro, ...cambio }]);
  ok(![{ congelacion: {} }, { contribuciones: [{ ...suya, firmante: 'Luis' }] },
       { contribuciones: [{ id: 'a', firmada: 0, hoja: '', estado: 'retirada', fila: 1 }] }].some(laDeja),
     'ni con el censo ya congelado, ni sin una contribución vigente suya');
  ok(![ambito(null), ambito(['Coro'], ['Ana']), ambito(['Junta'])].some(suAmbito => laDeja({ ambito: suAmbito })),
     'ni con un ámbito del que no la saca: el de toda la organización, el que la incluye por su nombre o uno del que ya estaba fuera');
}

console.log('\n— El código personal, y cuándo se emite —');
{
  const codigos = Array.from({ length: 2000 }, () => codigoPersonal());
  ok(codigos.every(c => c.length === LARGO_DEL_CODIGO && /^[1-9]\d+$/.test(c)),
     `${LARGO_DEL_CODIGO} cifras, la primera nunca un cero`);
  ok([...'123456789'].every(d => codigos.some(c => c[0] === d))
     && Array.from({ length: LARGO_DEL_CODIGO - 1 }, (_, i) => i + 1).every(i => [...'0123456789'].every(d => codigos.some(c => c[i] === d))),
     'y cada posición alcanza todas sus cifras');
  const pedidos = [];
  const extremo = (valor) => (n) => { pedidos.push(n); return valor(n); };
  ok(codigoPersonal(extremo(() => 0)) === '100000' && codigoPersonal(extremo(n => n - 1)) === '999999',
     'del más bajo al más alto, sin salirse de seis cifras');
  ok(pedidos.length === 2 * LARGO_DEL_CODIGO && pedidos.every((n, i) => n === (i % LARGO_DEL_CODIGO === 0 ? 9 : 10)),
     'la primera cifra, entre nueve; las demás, entre diez');

  // Un código que cabe, y cada motivo cambiándole los hechos.
  const codigo = (hechos) => motivoSinCodigo({ alcance: null, estado: 'PENDIENTE', delServicio: false, cotejo: null, ...hechos });
  ok(vinculoDelCodigo({ vinculo: '', vinculoDeclarado: 'Coro' }) === 'Coro' && vinculoDelCodigo({ vinculo: '' }) === '' && vinculoDelCodigo({ vinculo: 'Junta' }) === undefined
     && vinculoDelCodigo({ vinculo: 'Junta' }, 'Coro') === 'Coro', 'un código coteja el vínculo que se escribe con él o el declarado, y ninguno a quien ya lo tiene');
  ok(codigo({ alcance: 'sin-censo' }) === 'sin-censo' && codigo({ alcance: 'propio', estado: 'VERIFICADA' }) === 'propio',
     'el alcance se mira primero');
  ok(codigo({ estado: 'VERIFICADA' }) === 'ya-verificada',
     'a una cuenta activada no se le reemite: volvería a esperar su activación a mitad de comicio');
  ok(codigo({ estado: 'RECHAZADA' }) === 'declinada',
     'ni a una declinada, que no se activa sin el acto que la devuelve a la cola');
  ok(codigo({}) === null && codigo({ estado: 'CODIGO_EMITIDO' }) === null,
     'a una pendiente sí, y quien pierde su código recibe otro');
  ok(codigo({ delServicio: true }) === 'del-servicio' && codigo({ estado: 'CODIGO_EMITIDO', delServicio: true }) === 'del-servicio'
     && codigo({ estado: 'RECHAZADA', delServicio: true }) === 'del-servicio',
     'pero no a quien es del personal del servicio: entraría en el censo de una casa cliente, también tras devolverla a la cola');
  ok(codigo({ alcance: 'sin-alcance', delServicio: true }) === 'sin-alcance' && codigo({ estado: 'VERIFICADA', delServicio: true }) === 'ya-verificada',
     '  y se dice tras el alcance y tras la cuenta ya activada, que no necesita código');
  ok(codigo({ cotejo: 'largo' }) === 'largo' && codigo({ estado: 'CODIGO_EMITIDO', cotejo: 'firma-en-la-lista' }) === 'firma-en-la-lista',
     'ni si no cabe el vínculo que declaró quien aún no tiene ninguno, que el código cotejaría: antes se le coteja otro');
  ok(codigo({ alcance: 'sin-censo', cotejo: 'largo' }) === 'sin-censo' && codigo({ estado: 'VERIFICADA', cotejo: 'largo' }) === 'ya-verificada'
     && codigo({ delServicio: true, cotejo: 'vacio' }) === 'del-servicio' && codigo({ estado: 'RECHAZADA', cotejo: 'largo' }) === 'declinada',
     '  y se dice lo último: otro vínculo no arregla lo demás');

  ok(motivoSinDevolver(null, 'RECHAZADA') === null && motivoSinDevolver('propio', 'RECHAZADA') === 'propio'
     && ['PENDIENTE', 'CODIGO_EMITIDO', 'VERIFICADA', undefined].every(estado => motivoSinDevolver(null, estado) === 'no-declinada'),
     'a la cola solo vuelve un alta declinada, y el alcance se mira primero');
  const declinar = (hechos) => motivoSinDeclinar({ alcance: null, motivo: 'No consta', estado: 'PENDIENTE',
    enUnCensoPublicado: false, conCargo: false, ...hechos });
  ok(declinar({ alcance: 'sin-alcance', motivo: '', estado: 'VERIFICADA' }) === 'sin-alcance' && declinar({ motivo: ' \n ', estado: 'VERIFICADA' }) === 'vacio',
     'declinar exige alcance y, antes de mirar la cuenta, un motivo: es una afirmación firmada sobre una persona');
  ok(['CODIGO_EMITIDO', 'VERIFICADA', 'RECHAZADA'].every(estado => declinar({ estado }) === 'no-pendiente')
     && declinar({}) === null,
     'y solo se declina lo que sigue en la cola');
  ok(declinar({ enUnCensoPublicado: true }) === 'censo-publicado'
     && declinar({ estado: 'CODIGO_EMITIDO', enUnCensoPublicado: true }) === 'no-pendiente'
     && declinar({ alcance: 'sin-alcance', enUnCensoPublicado: true }) === 'sin-alcance'
     && declinar({ motivo: ' ', enUnCensoPublicado: true }) === 'vacio',
     'ni quien vuelve a la cola figurando en un censo publicado, que es un compromiso; antes se miran el alcance, el motivo y la cola');
  const motivoJusto = 'm'.repeat(LARGO_DE_UN_MOTIVO);
  ok(declinar({ motivo: ` ${motivoJusto}\n` }) === null
     && declinar({ motivo: motivoJusto + 'm' }) === 'largo'
     && declinar({ motivo: motivoJusto + 'm', estado: 'VERIFICADA' }) === 'largo',
     `el motivo cabe hasta los ${LARGO_DE_UN_MOTIVO} caracteres, y su largo se mira, como el vacío, antes que la cuenta`);
  ok(declinar({ motivo: 'é'.normalize('NFD').repeat(LARGO_DE_UN_MOTIVO) }) === null,
     'y una tilde suelta no lo alarga: se mide compuesto');
  ok(declinar({ conCargo: true }) === 'con-cargo'
     && declinar({}) === null
     && declinar({ enUnCensoPublicado: true, conCargo: true }) === 'censo-publicado'
     && declinar({ estado: 'CODIGO_EMITIDO', conCargo: true }) === 'no-pendiente',
     'ni el alta de quien tiene un rol de confianza, que pide una cuenta cotejada: antes vuelve a Participante; lo demás se mira primero');
}

console.log('\n— Los pasos del alta, y quién ve el código —');
{
  const pendiente = Object.freeze({ estado: 'PENDIENTE' });
  // La hora del acta de cada paso, que es lo que guarda el alta.
  const EL_4 = Date.UTC(2026, 4, 4, 10), EL_5 = Date.UTC(2026, 4, 5, 10), EL_6 = Date.UTC(2026, 4, 6, 10);
  const emitida = conCodigo('482913', 'Gabriela', EL_4);
  ok(emitida.estado === 'CODIGO_EMITIDO' && emitida.codigo === '482913' && emitida.emitidoPor === 'Gabriela'
     && emitida.emitido === EL_4,
     'emitir deja firmado quién cotejó y cuándo');
  const rechazada = declinada(pendiente, 'Gabriela', EL_4, 'No consta en la casa');
  ok(rechazada.estado === 'RECHAZADA' && rechazada.declinadaPor === 'Gabriela' && rechazada.declinada === EL_4
     && rechazada.motivo === 'No consta en la casa',
     'declinar, quién, cuándo y por qué');
  const devuelta = devueltaALaCola(rechazada);
  ok(devuelta.estado === 'PENDIENTE'
     && !['declinadaPor', 'declinada', 'motivo'].some(k => k in devuelta) && rechazada.estado === 'RECHAZADA',
     'y devolverla a la cola se lleva el rechazo entero, sin tocar el original');

  ok(motivoSinProbarElCodigo(false, 'CODIGO_EMITIDO') === 'sin-sesion' && motivoSinProbarElCodigo(true, 'CODIGO_EMITIDO') === null
     && ['PENDIENTE', 'VERIFICADA', 'RECHAZADA', undefined].every(e => motivoSinProbarElCodigo(true, e) === 'sin-codigo'),
     'el código se prueba con sesión y con un código emitido: ni pendiente, ni activada, ni declinada, ni sin cuenta');
  ok(codigoAcertado(emitida, ' 482913\n') && !codigoAcertado(emitida, '482914') && !codigoAcertado(emitida, '48291'),
     'se activa con el código emitido, tal como llegó, y con ningún otro');
  ok(!codigoAcertado({ ...emitida, estado: 'PENDIENTE' }, '482913') && !codigoAcertado({ ...emitida, estado: 'RECHAZADA' }, '482913')
     && !codigoAcertado({ ...emitida, estado: 'VERIFICADA' }, '482913'),
     'ni una cuenta que no espera su activación, aunque guarde un código');
  const activa = activada(emitida, EL_6);
  ok(activa.estado === 'VERIFICADA' && activa.cotejadaPor === 'Gabriela' && activa.activada === EL_6
     && emitida.estado === 'CODIGO_EMITIDO',
     'activada, queda a cuenta de quien la cotejó');
  ok(!('codigo' in activa) && emitida.codigo === '482913',
     '  y sin el código, que ya no abre nada: no se guarda un secreto sin función, y el original no se toca');
  const claves = (alta) => Object.keys(alta).sort().join(' ');
  ok(claves(emitida) === 'codigo emitido emitidoPor estado' && claves(rechazada) === 'declinada declinadaPor estado motivo'
     && claves(devuelta) === 'estado' && claves(activa) === 'activada cotejadaPor estado',
     'cada paso deja en el alta su estado y lo que firma su acto, y nada de los demás: activada, tampoco quién emitió el código ni cuándo, que lo dice su acta');
  const deGestora = (alta) => ({ rol: 'Gestor', ...alta });
  ok([declinada(deGestora(pendiente), 'Gabriela', EL_4, 'No consta'), devueltaALaCola(deGestora(rechazada)),
      activada(deGestora(emitida), EL_6), trasUnFallo(deGestora(emitida), EL_5)].every(alta => !('rol' in alta)),
     '  ni el puesto de la cuenta, que no es del alta: lo conserva quien la escribe');

  ok(INTENTOS_DEL_CODIGO === 5 && intentosQueQuedan(emitida) === 5 && intentosQueQuedan(pendiente) === 0 && intentosQueQuedan(undefined) === 0,
     'un código recién emitido tiene sus cinco intentos; sin código, o sin cuenta, ninguno');
  let probada = emitida;
  for (let i = 1; i < INTENTOS_DEL_CODIGO; i++) probada = trasUnFallo(probada, EL_5);
  ok(probada.estado === 'CODIGO_EMITIDO' && probada.codigo === '482913' && probada.fallos === 4 && intentosQueQuedan(probada) === 1
     && emitida.fallos === undefined,
     'cuatro fallos se cuentan y el código sigue valiendo, sin tocar el original');
  const anulada = trasUnFallo(probada, EL_5);
  ok(anulada.estado === 'PENDIENTE' && anulada.codigoAnulado === EL_5
     && !['codigo', 'emitidoPor', 'emitido', 'fallos'].some(k => k in anulada),
     'el quinto lo anula: el alta vuelve a la cola, sin código ni quién lo emitió, y con la hora de la anulación');
  ok(!codigoAcertado(anulada, '482913'), 'y el código anulado ya no activa nada');
  const declinadaTrasAgotar = declinada(anulada, 'Gabriela', EL_6, 'No consta en la casa');
  ok(claves(anulada) === 'codigoAnulado estado' && declinadaTrasAgotar.codigoAnulado === EL_5
     && claves(devueltaALaCola(declinadaTrasAgotar)) === 'codigoAnulado estado'
     && devueltaALaCola(declinadaTrasAgotar).codigoAnulado === EL_5,
     'la hora de la anulación sigue en la cuenta mientras no se le emita otro código, también si entretanto se declina y vuelve a la cola');
  const otra = conCodigo('901234', 'Gabriela', EL_6);
  ok(otra.estado === 'CODIGO_EMITIDO' && !('codigoAnulado' in otra) && !('fallos' in otra) && intentosQueQuedan(otra) === 5,
     'un código nuevo llega con sus intentos enteros y sin el rastro del anulado: del alta que lo recibe no toma nada');
  ok(!('fallos' in activada(probada, EL_6)),
     'y activarse a tiempo se lleva la cuenta de fallos');
  ok(trasUnFallo(pendiente, EL_5) === pendiente && trasUnFallo(activa, EL_5) === activa,
     'sin código vigente no hay intento que contar');

  const fundador = { ...anulada, rol: 'Anfitrión' };
  // Una reemisión que cabe, cambiándole los hechos.
  const reemision = (hechos) => motivoSinReemitirAlFundador({ rol: 'Técnico', yo: 'Tomás', fundador: 'Ana', cuenta: fundador,
    hayQuienCoteje: false, fundadorDelServicio: false, ...hechos });
  ok(fundadorSinQuienLeCoteje(fundador, false) && !fundadorSinQuienLeCoteje(fundador, true),
     'el fundador que agotó sus intentos no tiene en su casa a quien pedir otro código, salvo que ya coteje alguien con la cuenta activada');
  // Su código lo ven él y quien lo emitió: si no le llegó, nadie de su casa
  // podría remediarlo.
  const conElSuyo = { rol: 'Anfitrión', ...conCodigo('482913', 'Miguel Serrano', EL_6) };
  ok(fundadorSinQuienLeCoteje(conElSuyo, false) && !fundadorSinQuienLeCoteje(conElSuyo, true)
     && reemision({ cuenta: conElSuyo }) === null,
     'ni el que tiene su código sin usar: si no le llegó, otro del servicio le emite uno nuevo, mientras en su casa no coteje nadie');
  const reemitido = conCodigo('901234', 'Tomás', EL_6);
  ok(reemitido.codigo === '901234' && reemitido.emitidoPor === 'Tomás' && !codigoAcertado(reemitido, '482913') && codigoAcertado(reemitido, '901234'),
     'y el nuevo anula el anterior, como en una casa');
  ok(!fundadorSinQuienLeCoteje({ ...anulada, rol: 'Gestor' }, false)
     && !fundadorSinQuienLeCoteje({ ...fundador, estado: 'VERIFICADA' }, false) && !fundadorSinQuienLeCoteje(undefined, false),
     'ni es ese caso un Gestor sin código, un fundador ya activado o una cuenta que no existe');
  ok(reemision({}) === null && reemision({ rol: 'Propietario', yo: 'Dirección de Zovilop' }) === null,
     'el código nuevo se lo emite el personal del servicio, que es quien despliega');
  ok(['Participante', 'Gestor', 'Anfitrión'].every(rol => reemision({ rol }) === 'sin-alcance')
     && reemision({ yo: 'Ana' }) === 'propio' && reemision({ hayQuienCoteje: true }) === 'con-quien-coteje',
     'y no nadie de una casa, ni el propio fundador, ni nadie si la casa ya tiene quien coteje');
  ok(reemision({ fundadorDelServicio: true }) === 'del-servicio'
     && reemision({ hayQuienCoteje: true, fundadorDelServicio: true }) === 'con-quien-coteje',
     'ni a un fundador que sea del personal del servicio, como ningún otro código');

  const mira = (yo, rol, mismaCasa = true, activada = true) => ({ yo, rol, activada, mismaCasa });
  ok(sinSecreto('Ana', pendiente, mira('Tomás', 'Técnico')) === pendiente, 'una cuenta sin código sale tal cual');
  const codigoQueVe = (...quien) => sinSecreto('Ana', emitida, mira(...quien)).codigo;
  ok(ROLES.every(rol => codigoQueVe('Ana', rol, false) === '482913'), 'su titular lo ve, en cualquier puesto');
  ok(['Gestor', 'Anfitrión'].every(rol => codigoQueVe('Gabriela', rol) === '482913' && codigoQueVe('Gabriela', rol, false) === undefined),
     'quien coteja, en su casa, que es donde se emite; en otra, no');
  ok(['Gestor', 'Anfitrión'].every(rol => codigoQueVe('Gabriela', rol, true, false) === undefined && codigoQueVe('Ana', rol, true, false) === '482913'),
     'ni quien coteja con su cuenta aún por activar, que no emite códigos: tampoco los ve, salvo el suyo');
  const oculta = sinSecreto('Ana', emitida, mira('Tomás', 'Técnico'));
  ok(['Participante', 'Técnico', 'Propietario'].every(rol => codigoQueVe('Berta', rol) === undefined)
     && oculta.emitidoPor === 'Gabriela' && oculta.estado === 'CODIGO_EMITIDO' && emitida.codigo === '482913',
     'nadie más, ni el personal del servicio; lo demás de la cuenta se ve, y el original no se toca');
  const fundadora = { rol: 'Anfitrión', ...conCodigo('583920', 'Tomás', EL_4) };
  const suCodigo = (yo, rol) => sinSecreto('Lidia', fundadora, mira(yo, rol, false)).codigo;
  ok(['Técnico', 'Propietario'].every(rol => suCodigo('Tomás', rol) === '583920'),
     'salvo quien lo emitió desde el servicio: quien despliega una casa coteja a su fundadora y tiene que entregárselo');
  ok(suCodigo('Toño', 'Técnico') === undefined && ['Participante', 'Gestor', 'Anfitrión'].every(rol => suCodigo('Tomás', rol) === undefined),
     'otro Técnico no lo ve, ni alguien de otra casa que se llame como quien lo emitió');

  const probadaUnaVez = { rol: 'Gestor', ...trasUnFallo(emitida, EL_5) };
  // Lo que se sirve de ella a quien lee la casa, y a quien no.
  const laLee = (...quien) => cuentaServida('Ana', probadaUnaVez, mira(...quien), true);
  const deFuera = (alta, ...quien) => cuentaServida('Ana', alta, mira(...quien), false);
  ok(['Participante', 'Técnico'].every(rol => JSON.stringify(laLee('Berta', rol)) === JSON.stringify({ rol: 'Gestor', estado: 'CODIGO_EMITIDO' })),
     'a quien lee la casa sin cotejar en ella, de la cuenta de otra persona, el rol y el estado: ni quién la cotejó ni cuándo, ni sus intentos');
  const sinActivar = laLee('Gabriela', 'Gestor', true, false);
  ok([laLee('Gabriela', 'Gestor'), laLee('Gabriela', 'Anfitrión')].every(c => c.emitidoPor === 'Gabriela' && c.fallos === 1 && c.codigo === '482913')
     && sinActivar.codigo === undefined && sinActivar.fallos === 1,
     'a quien la coteja en su casa, entera; sin el código mientras no active la suya');
  ok(laLee('Gabriela', 'Gestor', false).fallos === undefined, 'no a quien coteja en otra casa');
  ok(ROLES.every(rol => deFuera(probadaUnaVez, 'Ana', rol, false).fallos === 1), 'a su titular, entera, en cualquier puesto y esté donde esté');
  ok(ROLES.every(rol => [probadaUnaVez, rechazada].every(alta => deFuera(alta, 'Berta', rol) === CUENTA_DE_FUERA))
     && CUENTA_DE_FUERA.estado === 'VERIFICADA' && Object.keys(CUENTA_DE_FUERA).length === 2,
     'y a quien no lee la casa, de cualquier nombre, la de quien no tiene ficha en ella: no distingue a nadie');
  ok(probadaUnaVez.fallos === 1 && probadaUnaVez.emitidoPor === 'Gabriela', 'sin tocar el original');
  const deLaCasa = (puesto) => ROLES.filter(rol => leeSuCuenta(puesto, false, rol)).join();
  ok(deLaCasa('Técnico') === ROLES.join() && deLaCasa('Participante') === 'Gestor,Anfitrión' && leeSuCuenta('Participante', true, 'Participante'),
     'en la casa que visita, el Técnico lee a todos; quien participa, su fila y las de quienes cotejan');
  ok(rolesQueLee('Propietario').join() === ROLES.join() && rolesQueLee('Técnico').join() === 'Técnico,Gestor,Anfitrión' && rolesQueLee(null).length === 0
     && ['Participante', 'Gestor', 'Anfitrión'].every(rol => rolesQueLee(rol).join() === 'Técnico'),
     'y del servicio, la Dirección, a todos; el Técnico, a los suyos y a los responsables de cada casa; los demás, a los Técnicos, y sin sesión, a nadie');
}

// El duelo: qué pares se le han servido ya a cada cual, cuál se le debe al
// volver a la sala y qué voto vale. Va entre el sorteo y el recuento, probados
// aparte, e impide votar dos veces el mismo par, elegir duelo saliendo y
// entrando o votar lo que nadie repartió.
console.log('\n— Qué pares se le han servido ya a cada cual —');
{
  ok(esVoto({ tipo: 'voto', gana: '3' }) && !esVoto({ tipo: 'emparejamiento', contendientes: ['3', '4'] }) && !esVoto({ tipo: 'anulado' }),
     'un voto es la fila que dice quién gana, y nada más: ni el emparejamiento ni la anulada');
  ok(parSinOrden('12', '3') === parSinOrden('3', '12') && parSinOrden('12', '3') !== parSinOrden('1', '23'),
     'un par no tiene orden, y dos pares distintos no se confunden al escribirse');

  const anaUnoDos = sirve('Ana', '1', '2'), bertaUnoDos = sirve('Berta', '1', '2');
  const libro = [anaUnoDos, bertaUnoDos, vota(bertaUnoDos, '2'), vota(anaUnoDos, '1'), sirve('Ana', '3', '1'), sirve('Ana', '2', '4')];

  ok([...duelosVotados(libro)].sort().join() === [anaUnoDos.duelo, bertaUnoDos.duelo].sort().join(),
     'los duelos cerrados son los que lleva un voto, por el ordinal de su emparejamiento');
  const bombo = new Set(['1', '2', '3']);
  ok([...paresServidosA('Ana', libro, bombo)].sort().join() === ['1|2', '1|3'].sort().join(),
     'a Ana se le sirvieron el 1-2, votado, y el 3-1, abierto: los dos cuentan, y el 2-4 no, que el 4 ya no está en el bombo');
  ok(paresServidosA('Carla', libro, bombo).size === 0, 'lo servido a los demás no es suyo');

  ok(paresServidosA(undefined, [{ n: 99, duelo: 99, fechada: 2_000_000, tipo: 'anulado' }], bombo).size === 0
     && paresServidosA(IDENTIDAD_OLVIDADA, libroTrasElOlvido(libro, 'Ana', 7), bombo).size === 0,
     'ni le sirve un par a nadie: no tiene firma, y la identidad olvidada no hereda los de quien se fue');
}

console.log('\n— El duelo que se sortea, el mismo en la sala y en la siembra —');
{
  const suyas = [{ id: '1', firmante: 'Ana' }, { id: '2', firmante: 'Berta' }, { id: '3', firmante: '', retirada: true }];
  ok(bomboDe('Ana', suyas).map(c => c.id).join() === '2' && bomboDe('Carlos', suyas).map(c => c.id).join() === '1,2',
     'compiten las vigentes que no son de quien vota: ni la suya ni una retirada');
  const unoDos = sirve('Ana', '1', '2'), tresUno = sirve('Berta', '3', '1'), dosTres = sirve('Ana', '2', '3');
  const libro = [unoDos, vota(unoDos, '1'), tresUno, dosTres, vota(tresUno, '3'), vota(dosTres, '3')];
  const cifras = (recuento) => ['1', '2', '3'].map(id => `${votosDe(recuento, id).aFavor}-${votosDe(recuento, id).enContra}`).join(' ');
  ok(cifras(recuentoHasta(libro, 0)) === '0-0 0-0 0-0' && cifras(recuentoHasta(libro, 1)) === '1-0 0-1 0-0'
     && cifras(recuentoHasta(libro, 2)) === '1-1 0-1 1-0' && cifras(recuentoHasta(libro, 3)) === cifras(contarVotos(libro)),
     'el recuento que pesa cuenta los primeros votos del libro, los de los bloques cerrados, y aún no los que vienen detrás');

  const tirada = azarSembrado(19);
  let gastadas = 0;
  const contada = () => { gastadas++; return tirada(); };
  ok(sortearDuelo('Ana', [unoDos], ['1', '2'], new Map(), contada) === null
     && sortearDuelo('Ana', [], ['1'], new Map(), contada) === null && gastadas === 0,
     'a quien ya se le sirvió el único par de su bombo, o tiene una sola contribución, no se le sortea nada, sin gastar azar');

  const vistos = new Set();
  for (let k = 0; k < 300; k++) {
    const bombo = ['1', '2', '3'];
    const [i, j] = sortearDuelo('Ana', [unoDos, sirve('Berta', '2', '3')], bombo, new Map(), tirada);
    vistos.add(parSinOrden(bombo[i], bombo[j]));
  }
  ok([...vistos].sort().join() === '1|3,2|3',
     'a Ana no vuelve a salirle el 1-2 que ya se le sirvió, y sí el 2-3, que se le sirvió a Berta');

  const conLaUna = (recuento) => {
    const azar = azarSembrado(23);
    let sale = 0;
    for (let k = 0; k < 400; k++) if (sortearDuelo('Ana', [], ['1', '2', '3', '4'], recuento, azar).includes(0)) sale++;
    return sale / 400;
  };
  const invicta = conLaUna(new Map([['1', { aFavor: 9, enContra: 0 }]])), pareja = conLaUna(new Map());
  ok(invicta > 0.9 && Math.abs(pareja - 0.5) < 0.1,
     `con el recuento dado: la invicta sale en el ${Math.round(invicta * 100)} % de los duelos, y sin votos en el ${Math.round(pareja * 100)} %`);
}

console.log('\n— El duelo que se le debe a quien vuelve —');
{
  const bombo = new Map([['1', 'uno'], ['2', 'dos'], ['3', 'tres']]);

  const tresUno = sirve('Ana', '3', '1');
  const dosCuatro = sirve('Ana', '2', '4');
  ok(JSON.stringify(dueloPendiente('Ana', [tresUno, sirve('Berta', '1', '2'), dosCuatro], bombo)) === JSON.stringify(['tres', 'uno']),
     'vuelve el abierto más reciente que siga en el bombo, en el orden en que se le enseñó; el que perdió una contribución se salta');
  const unoDos = sirve('Ana', '1', '2');
  ok(dueloPendiente('Ana', [tresUno, unoDos, vota(unoDos, '2')], bombo)?.join() === 'tres,uno',
     'uno ya votado no vuelve: vuelve el anterior');
  ok(dueloPendiente('Ana', [tresUno, vota(tresUno, '3')], bombo) === null
     && dueloPendiente('Ana', [sirve('Ana', '1', '1')], bombo) === null
     && dueloPendiente('Carla', [tresUno], bombo) === null,
     'sin abiertos no se le debe nada; un «1 vs. 1» no es un duelo, y lo de otra persona no es suyo');

  const anaUnoDos = sirve('Ana', '1', '2');
  const bertaUnoDos = sirve('Berta', '1', '2');
  const enMedio = [anaUnoDos, bertaUnoDos, vota(bertaUnoDos, '1')];
  ok(emparejamientoAbierto('Ana', enMedio, '2', '1') === anaUnoDos,
     'el emparejamiento abierto se encuentra en cualquier orden, aunque otra persona haya votado el mismo par entre medias');
  ok(emparejamientoAbierto('Ana', [...enMedio, vota(anaUnoDos, '2')], '1', '2') === null
     && emparejamientoAbierto('Berta', enMedio, '1', '2') === null
     && emparejamientoAbierto('Ana', enMedio, '1', '3') === null,
     'votado, se cierra; y un par que no se le sirvió no tiene ninguno abierto');

  // Y se sirve con el número público y el texto, y nada más: sin las firmas,
  // que tapa el antifaz, ni el número estable o la hora, que dirían el orden
  // de llegada. Campo a campo, para que uno nuevo no salga sin decidirlo.
  const firmada = (id, texto) => Object.freeze({ id, texto, firmante: 'Ana', estable: '9', firmada: 1_700_000_000_000, vistas: 3, propia: true });
  const par = Object.freeze([firmada('3', 'Más bancos'), firmada('1', 'Menos ruido')]);
  const servido = comoSeSirve(par);
  ok(JSON.stringify(servido) === JSON.stringify([{ id: '3', texto: 'Más bancos' }, { id: '1', texto: 'Menos ruido' }]),
     `el duelo se sirve con el número y el texto de cada una, en su orden, y nada más: ${JSON.stringify(servido)}`);
  ok(servido[0] !== par[0] && servido[1] !== par[1] && par[0].firmante === 'Ana',
     '  en copias: lo que se entrega no es la contribución guardada, que no se toca');
}

console.log('\n— Lo que le queda por juzgar a cada cual —');
{
  ok(quedanPorJuzgar(15, 4) === 11 && quedanPorJuzgar(15, 0) === 15 && quedanPorJuzgar(15, 15) === 0,
     'lo que le falta para el techo: once a quien lleva cuatro de quince, y nada a quien llegó');
  ok(quedanPorJuzgar(10, 12) === 0, 'y nunca menos de nada: una retirada baja el techo, pero no devuelve votos');
  const primero = sirve('Ana', '1', '2'), ajeno = sirve('Berta', '1', '3');
  ok(votosDados('Ana', [primero, vota(primero, '2'), sirve('Ana', '2', '3'), ajeno, vota(ajeno, '1')]) === 1,
     'y los que lleva son sus votos: ni un duelo que abandonó ni los de otra persona');
}

console.log('\n— Qué duelo se sirve al entrar en la sala —');
{
  const entra = (cambio = {}) => dueloQueToca({
    enVotacion: true, participa: true, porJuzgar: 3, pendiente: false, cabeLaEspera: true, numero: 7, ...cambio
  });
  ok(entra() === 'nuevo', 'en la Votación, a quien participa y tiene votos por dar, número y tiempo para la espera, se le sortea uno');
  ok(entra({ enVotacion: false, participa: false, porJuzgar: 0 }) === 'fuera-de-plazo'
     && entra({ participa: false, porJuzgar: 0 }) === 'sin-participar' && entra({ porJuzgar: 0, pendiente: true }) === 'sin-cupo',
     '  en el orden de un voto: momento, persona y techo');
  ok(entra({ pendiente: true, cabeLaEspera: false, numero: 0 }) === 'pendiente',
     '  el pendiente se le devuelve sin sortear otro, aunque ya no quepa la espera antes del cierre');
  ok(entra({ cabeLaEspera: false }) === 'sin-tiempo' && entra({ numero: 0 }) === 'sin-numero' && entra({ numero: 1 }) === 'nuevo',
     '  y no se sortea uno nuevo que no se podría votar, ni sin el número del censo del que sale su flujo');
}

console.log('\n— Qué voto vale —');
{
  const ahora = 10_000_000;
  const servida = { n: 9, duelo: 9, fechada: ahora - 30_000, votante: 'Ana', tipo: 'emparejamiento', contendientes: ['1', '2'] };
  const voto = (cambio = {}) => motivoSinVotar({
    enVotacion: true, participa: true, votados: 4, techo: 5, gana: '1', pierde: '2',
    juzgables: new Set(['1', '2', '3']), abierto: servida, ahora, ...cambio
  });
  ok(voto() === null, 'un voto en plazo, de alguien del censo a quien le quedan votos, sobre el par que se le sirvió hace treinta segundos, vale');
  ok(voto({ enVotacion: false, participa: false, votados: 9, gana: '', abierto: null }) === 'fuera-de-plazo',
     'fuera de la Votación no vale, y es lo primero que se dice');
  ok(voto({ participa: false, votados: 9 }) === 'sin-participar', 'después, quién vota: el censo antes que el techo');
  ok(voto({ votados: 5 }) === 'sin-cupo' && voto({ techo: 0, votados: 0 }) === 'sin-cupo',
     'con el techo alcanzado no se vota, y con un techo de cero no vota nadie');
  ok(voto({ gana: '' }) === 'par-invalido' && voto({ pierde: '' }) === 'par-invalido' && voto({ gana: '2' }) === 'par-invalido',
     'ni con un identificador vacío ni con una contribución contra sí misma');
  ok(voto({ gana: '4' }) === 'no-juzgable' && voto({ pierde: '4', abierto: null }) === 'no-juzgable',
     'ni sobre una que no está en su bombo (la suya, una retirada o una que no existe), aunque además no se le sirviera');
  ok(voto({ abierto: null }) === 'sin-proponer', 'ni sobre un par que ningún sorteo le sirvió, o que ya votó');
  ok(voto({ abierto: { ...servida, fechada: ahora - 29_999 } }) === 'espera'
     && voto({ abierto: { ...servida, fechada: ahora - 30_000 } }) === null,
     'y se vota a los treinta segundos de servido el duelo, contados desde su fila del libro, ni uno antes');
  // Con el día de la DEMO movido, la fila lleva la hora de la DEMO y la espera
  // corre desde que se sirvió, con el reloj real: el viaje ni la cumple ni la
  // alarga.
  const deViaje = { ...servida, fechada: ahora + 3 * 86_400_000, escrita: ahora - 29_999 };
  ok(voto({ abierto: deViaje }) === 'espera' && voto({ abierto: { ...deViaje, escrita: ahora - 30_000 } }) === null
     && inicioDeLaEspera(deViaje) === ahora - 29_999 && inicioDeLaEspera(servida) === ahora - 30_000,
     'y con el día movido, desde que se sirvió con el reloj real, no desde la hora de la DEMO que lleva la fila');
  ok(voto({ abierto: { ...servida, fechada: ahora - 3 * 86_400_000, escrita: ahora - 10_000 } }) === 'espera',
     'así que adelantar el día no la cumple');
}

// La sala de publicación: quién firma, cuándo se guarda una contribución y cómo
// corre su reloj. La espera (cinco minutos y su renglón) ya está arriba; esto
// es la puerta que la usa.
console.log('\n— Quién puede firmar, y cuándo se guarda una contribución —');
{
  ok(motivoSinRetirar(true, true, 'Publicación') === 'ajena' && motivoSinRetirar(false, false, 'Publicación') === 'sin-contribucion'
     && FASES.filter(f => f !== 'Publicación').every(f => motivoSinRetirar(false, true, f) === 'fuera-de-plazo')
     && motivoSinRetirar(false, true, 'Publicación') === null && motivoSinRetirar(true, false, 'Votación') === 'ajena',
     'se retira solo la propia, sin nombrarla, y mientras la Publicación sigue abierta: en ese orden');
  ok(motivoSinFirmar('Berta', 'Ana', 'sin-verificar', 'Votación') === 'ajeno'
     && motivoSinFirmar(' Ana ', 'Ana', null, 'Publicación') === null && motivoSinFirmar(undefined, 'Ana', null, 'Publicación') === null,
     'la firma es la de la sesión: declarar otra es lo primero que se niega, y la propia se reconoce con blancos o sin declararla');
  ok(motivoSinFirmar('Luci\u0301a Me\u0301ndez', 'Lucía Méndez', null, 'Publicación') === null
     && motivoSinFirmar(' Lucía Méndez ', 'Luci\u0301a Me\u0301ndez', null, 'Publicación') === null
     && esSuFirma('Luci\u0301a', 'Lucía') && !esSuFirma('Lucia', 'Lucía') && !esSuFirma('lucía', 'Lucía'),
     '  también escrita con la tilde suelta, como llega lo pegado: se ve igual y es la misma; sin tilde o en minúscula, no');
  ok(['sin-sesion', 'sin-alcance', 'sin-verificar', 'fuera-del-censo'].every(m => motivoSinFirmar(undefined, 'Ana', m, 'Votación') === m),
     'después, lo que la sesión necesita para participar, antes que el plazo');
  ok(FASES.every(f => motivoSinFirmar(undefined, 'Ana', null, f) === (f === 'Publicación' ? null : 'fuera-de-plazo')),
     'y solo se firma en la Publicación: con la lista congelada ya no');

  const ahora = 50_000_000;
  const guardar = (cambio = {}) => {
    const h = { quien: null, texto: null, abierta: ahora - ESPERA_FIRMA_MS, cabe: true, ...cambio };
    return motivoSinPublicar(h.quien, h.texto, h.abierta, h.cabe, ahora);
  };
  ok(guardar() === null, 'con la sala abierta hace cinco minutos, una contribución admisible se guarda');
  ok(guardar({ quien: 'fuera-de-plazo', texto: 'vacia', abierta: undefined, cabe: false }) === 'fuera-de-plazo'
     && guardar({ texto: 'larga', abierta: undefined, cabe: false }) === 'larga',
     'primero quién, después el texto, y solo entonces la espera');
  ok(guardar({ abierta: undefined }) === 'espera' && guardar({ abierta: undefined, cabe: false }) === 'sin-tiempo',
     'sin sala abierta se espera, si a la Publicación le caben los cinco minutos; si no, ya no hay espera que valga');
  ok(guardar({ abierta: ahora - ESPERA_FIRMA_MS + 1 }) === 'espera' && guardar({ abierta: ahora - ESPERA_FIRMA_MS, cabe: false }) === null,
     'un milisegundo antes de los cinco minutos, no; cumplidos, sí, aunque ya no quepa otra espera');

  const quedan = [[null, null], ['  \n', 'Que abra.'], ['Que abra.', null], ['Que abra más.', 'Que abra.'], [' Que  abra. ', 'Que abra.']]
    .map(([escrito, firmado]) => loSinFirmar(escrito, firmado)).join(', ');
  ok(quedan === 'nada, nada, borrador, cambios, nada',
     `sin nada escrito no queda nada por firmar; sin firmar ninguna, un borrador; con otra firmada, cambios; y repetir lo firmado, con blancos de más, nada: «${quedan}»`);

  ok(esperaDeFirmaRestanteMs(ahora - 60_000, ahora, true, true) === ESPERA_FIRMA_MS - 60_000
     && esperaDeFirmaRestanteMs(ahora - 2 * ESPERA_FIRMA_MS, ahora, false, false) === 0,
     'con la sala abierta, falta lo que le quede al reloj, y nunca menos de nada');
  ok(esperaDeFirmaRestanteMs(undefined, ahora, true, true) === ESPERA_FIRMA_MS
     && esperaDeFirmaRestanteMs(undefined, ahora, false, true) === 0 && esperaDeFirmaRestanteMs(undefined, ahora, true, false) === 0,
     'sin sala, quien podría firmar tiene la espera entera por delante; quien no puede, o ya no tiene sitio, ninguna');
}

console.log('\n— El reloj de la sala —');
{
  // Las salas son de un comicio, y cada cual tiene la suya por su nombre: las
  // de otro comicio son otro diccionario.
  const ahora = 50_000_000;
  const salas = Object.freeze({ Ana: ahora - 10_000, Berta: ahora - 20_000 });
  const rearmadas = salasRearmadas(salas, 'Ana', ahora, true);
  ok(rearmadas.Ana === ahora && rearmadas.Berta === ahora - 20_000 && salas.Ana === ahora - 10_000,
     'entrar, firmar o retirar pone el reloj de quien lo hace a cero, sin tocar el de nadie más');
  const gastadas = salasRearmadas(salas, 'Ana', ahora, false);
  ok(!('Ana' in gastadas) && 'Berta' in gastadas,
     'sin sitio para otra espera, el reloj que había se gasta: no queda una firma colgada de una espera ya cumplida');
  ok(salasRearmadas(salas, 'Carla', ahora, false) === salas,
     'y si no había reloj, no se cambia nada');

  const saltadas = conEsperaCumplida(salas, 'Ana', ahora);
  ok(saltadas !== null && saltadas.Ana === ahora - ESPERA_FIRMA_MS && salas.Ana === ahora - 10_000,
     'el atajo de la DEMO mueve hacia atrás la hora a la que se abrió la sala: la espera se cumple de verdad');
  ok(conEsperaCumplida(salas, 'Carla', ahora) === null
     && conEsperaCumplida({ Ana: ahora - ESPERA_FIRMA_MS }, 'Ana', ahora) === null,
     'y solo con la sala abierta y la espera corriendo');
  ok(conEsperaCumplida(salas, 'constructor', ahora) === null && salasRearmadas(salas, 'constructor', ahora, false) === salas,
     'ni a nombre de lo que todo objeto hereda: una sala es la que alguien abrió');

  // Quien ejerce el olvido se lleva la suya de cada comicio de su casa, uno a
  // uno; la de otra casa es de otra cuenta, y de otro comicio.
  const repartidas = { Ana: 1, Berta: 3, 'B|Ana': 4, 'Ana María': 5 };
  ok(Object.keys(salasSin(repartidas, 'Ana')).sort().join() === ['Ana María', 'B|Ana', 'Berta'].sort().join(),
     'quien ejerce el olvido se lleva su sala, y no la de nadie más, aunque su nombre acabe en el de otra persona o empiece por él');
  // El nombre de quien funda una casa admite la barra, y tras un relevo esa
  // persona puede ejercer el olvido: su sala se va con ella.
  ok(Object.keys(salasSin(repartidas, 'B|Ana')).sort().join() === ['Ana', 'Ana María', 'Berta'].sort().join(),
     'y quien lleva la barra en el nombre se lleva la suya, sin tocar la de Ana');
  ok(salasSin(repartidas, 'Carla') === repartidas && salasSin(repartidas, 'toString') === repartidas,
     'y de quien no tenía ninguna no se cambia nada');
}

// El derecho al olvido. La influencia sigue a la identidad: quien se va se
// lleva su voz y su voto, y lo que se conserva (filas, números, huellas) se
// conserva sin su nombre. Es de su cuenta, que es de una casa: la misma persona
// puede seguir en otra.
console.log('\n— Quién puede ejercer el olvido —');
{
  ok(motivoSinOlvidarse('Participante', true, null) === null, 'lo ejerce la cuenta de un Participante');
  ok(['Gestor', 'Anfitrión', 'Técnico'].every(rol => motivoSinOlvidarse('Participante', true, rol) === 'sin-alcance'),
     'no quien entra como Participante con un rol de confianza, en esa casa o de Técnico en otra, hasta que lo relevan');
  ok(['Gestor', 'Anfitrión', 'Técnico', 'Propietario'].every(puesto => motivoSinOlvidarse(puesto, true, null) === 'sin-alcance'),
     'ni quien ocupa otro puesto');
  ok(motivoSinOlvidarse('Participante', false, null) === 'sin-alcance' && motivoSinOlvidarse(null, false, null) === 'sin-sesion',
     'ni nadie sin cuenta en la casa, ni una pestaña sin sesión, que lo dice');
}

console.log('\n— Qué queda de su contribución y de su voto —');
{
  const lista = [vigente('a', 'La mía', 'Ana', 1), vigente('b', 'La de Berta', 'Berta', 2), vigente('c', 'Otra mía', 'Ana', 3)];
  const censoDeLaCasa = ['Ana', 'Ana María', 'Berta'];
  const abierta = contribucionesTrasElOlvido(lista, 'Ana', false, 7, censoDeLaCasa);
  ok(abierta.length === 1 && abierta[0] === lista[1],
     'con la lista abierta, lo suyo sale sin dejar rastro, y lo ajeno queda tal cual');
  const congelada = contribucionesTrasElOlvido(lista, 'Ana', true, 7, censoDeLaCasa);
  ok(congelada.length === 3 && congelada.map(p => p.id).join() === 'a,b,c' && congelada[1] === lista[1],
     'con la lista congelada no sale ninguna fila: los identificadores ya son públicos');
  ok(JSON.stringify([congelada[0], congelada[2]])
       === JSON.stringify([{ id: 'a', firmada: 1, hoja: lista[0].hoja, estado: 'retirada', fila: 7 },
         { id: 'c', firmada: 3, hoja: lista[2].hoja, estado: 'retirada', fila: 7 }]),
     'lo suyo queda retirado: su identificador, su hora, su hoja y su fila estable del censo, y ni un campo donde quepan el texto, la firma o la sal');
  ok([congelada[0], congelada[2]].every(p => textoDe(p) === TEXTO_RETIRADO && firmanteDe(p) === IDENTIDAD_OLVIDADA)
     && textoDe(congelada[1]) === 'La de Berta' && firmanteDe(congelada[1]) === 'Berta',
     'y se lee con el texto de las retiradas y la firma de la identidad olvidada; la vigente, con los suyos');
  ok(JSON.stringify(contribucionesTrasElOlvido(lista, 'Ana', true, undefined, censoDeLaCasa)[0])
       === JSON.stringify({ id: 'a', firmada: 1, hoja: lista[0].hoja, estado: 'retirada' }),
     'sin fila en el censo, la retirada no anota ninguna');
  ok(contribucionesTrasElOlvido(congelada, 'Ana', true, 9, censoDeLaCasa).every((p, i) => p === congelada[i])
     && contribucionesTrasElOlvido(congelada, IDENTIDAD_OLVIDADA, false, 9, censoDeLaCasa).length === 3,
     'y una retirada ya no es de nadie: ni otro olvido la vuelve a tocar, ni la identidad olvidada se la lleva');
  const numeros = (l, c) => listaNumerada(l, c).map(x => `${x.contribucion.id}:${x.numero}`).join();
  const escrita = congelar([], lista, { ratio: 20, umbral: 50 }, SEMILLA);
  ok(numeros(congelada, escrita) === numeros(lista, escrita) && sha256(listaDeHojas(congelada)) === escrita.huellas.lista,
     'y con el número que tenía, para que no se muevan los de los demás, y la hoja que tenía: la lista sigue dando su huella');
  ok(lista[0].firmante === 'Ana' && lista[0].texto === 'La mía', 'sin tocar la lista que recibe');

  const mencionada = [vigente('a', 'La mía', 'Pepa', 1), vigente('b', 'La de Berta', 'Berta', 2), vigente('d', 'Pepa coordina, con Pepa Luz.', 'Berta', 4)];
  const escritaM = congelar([], mencionada, { ratio: 20, umbral: 50 }, SEMILLA);
  const censoM = ['Pepa', 'Pepa Luz', 'Berta'];
  const tachadaAbierta = contribucionesTrasElOlvido(mencionada, 'Pepa', false, 7, censoM);
  ok(tachadaAbierta.map(p => p.id).join() === 'b,d' && tachadaAbierta[0] === mencionada[1]
     && tachadaAbierta[1].texto === `${IDENTIDAD_OLVIDADA} coordina, con Pepa Luz.` && tachadaAbierta[1].firmante === 'Berta',
     'en las de los demás su nombre se tacha, como en el correo, y el ajeno que lo contiene se queda; la firma, también');
  ok(tachadaAbierta[1].hoja === mencionada[2].hoja && !('sal' in tachadaAbierta[1]) && 'sal' in tachadaAbierta[0],
     'y la tachada conserva su hoja, la que guardó quien la firmó, sin su sal: nadie confirma con ella el nombre tachado');
  const tachadaCongelada = contribucionesTrasElOlvido(mencionada, 'Pepa', true, 7, censoM);
  ok(numeros(tachadaCongelada, escritaM) === numeros(mencionada, escritaM) && tachadaCongelada[2].estado === 'vigente'
     && sha256(listaDeHojas(tachadaCongelada)) === escritaM.huellas.lista,
     'con la lista congelada, la tachada sigue con su número, y la lista de hojas, con su huella');
  // Y como ya tiene número, recibe otra sal, con la que la cita el olvido. Otro
  // que la cambie después le da otra.
  const deNuevo = contribucionesTrasElOlvido(tachadaCongelada, 'Pepa Luz', true, 8, censoM), sales = [mencionada, tachadaCongelada, deNuevo].map(l => l[2].sal);
  ok(sales.every(esSal) && new Set(sales).size === 3 && deNuevo[2].hoja === mencionada[2].hoja
     && JSON.stringify(citasDelOlvido(mencionada, tachadaCongelada, p => escritaM.contribuciones[p.id], p => [firmanteDe(p), textoDe(p)]))
       === JSON.stringify([{ numero: escritaM.contribuciones.d, huella: hojaDeLaFila(sales[1], ['Berta', tachadaCongelada[2].texto]) }]),
     '  y en cada olvido que la tacha recibe otra sal, con la que la cita por su número: la hoja que da con ella');
  ok(JSON.stringify(congelar([], tachadaCongelada, { ratio: 20, umbral: 50 }, SEMILLA).contribuciones) === JSON.stringify(escritaM.contribuciones),
     'y congelada de nuevo, ninguna se movería: las hojas no cambian con lo que se tacha');

  const hora = s => Date.UTC(2026, 0, 1, 10, 0, s);
  const fila = (n, votante, acto, duelo = n) => ({ n, duelo, votante, fechada: hora(n), ...acto });
  const libroDe = (quien) => [
    fila(1, quien, { tipo: 'emparejamiento', contendientes: ['1', '2'] }),
    fila(2, 'Berta', { tipo: 'emparejamiento', contendientes: ['1', '3'] }),
    fila(3, quien, { tipo: 'voto', gana: '1' }, 1),
    fila(4, 'Berta', { tipo: 'voto', gana: '3' }, 2),
    { ...fila(5, quien, { tipo: 'emparejamiento', contendientes: ['2', '3'] }), escrita: hora(50) }
  ];
  const libro = libroDe('Ana');
  const anulado = libroTrasElOlvido(libro, 'Ana', 7);
  ok(anulado.length === libro.length && anulado.every((f, i) => f.n === libro[i].n && f.fechada === libro[i].fechada),
     'el libro conserva todas sus filas, con su ordinal y su fecha');
  ok(anulado[1] === libro[1] && anulado[3] === libro[3], 'las filas de los demás no se tocan');
  const suyas = [anulado[0], anulado[2], anulado[4]];
  ok(suyas.every(f => f.tipo === 'anulado' && f.fila === 7),
     'las suyas, anuladas y con su fila estable del censo');
  ok(JSON.stringify(suyas.map(f => Object.keys(f).sort().join())) === JSON.stringify([
       'duelo,fechada,fila,n,tipo', 'duelo,fechada,fila,n,tipo', 'duelo,escrita,fechada,fila,n,tipo']),
     'y sin un campo donde quepan la firma, los contendientes o quién ganó: lo anulado no se guarda tachado, no se guarda');
  ok(suyas.every(f => JSON.stringify(firmaDeLaFila(f)) === JSON.stringify({ nombre: IDENTIDAD_OLVIDADA, filaOlvidada: 7 }))
     && JSON.stringify(firmaDeLaFila(anulado[1])) === JSON.stringify({ nombre: 'Berta' }),
     'se leen firmadas por la identidad olvidada, con esa fila; las de los demás, por su nombre');
  ok(libroTrasElOlvido(anulado, 'Ana', 9).every((f, i) => f === anulado[i]) && libroTrasElOlvido(anulado, IDENTIDAD_OLVIDADA, 9).every((f, i) => f === anulado[i]),
     'y una anulada ya no es de nadie: ni otro olvido la vuelve a tocar, ni la identidad olvidada se la lleva');
  ok(anulado[0].duelo === anulado[2].duelo && anulado[0].duelo !== anulado[4].duelo && anulado[4].escrita === hora(50),
     'cada una sigue en su duelo: las dos filas de uno siguen atadas, dos duelos no se confunden, y la hora real de la servida se conserva');
  const deOtra = libroTrasElOlvido(libroDe('Carla').map(f => f.tipo === 'voto' && f.votante === 'Carla' ? { ...f, gana: '2' } : f), 'Carla', 7);
  ok(JSON.stringify(deOtra) === JSON.stringify(anulado),
     'lo que queda no dice nada de lo tachado: otra persona, con otros votos a las mismas horas, deja las mismas filas');
  ok(JSON.stringify(libroTrasElOlvido(libro, 'Ana', undefined)[0]) === JSON.stringify({ n: 1, duelo: 1, fechada: hora(1), tipo: 'anulado' }),
     'sin fila en el censo, la anulada no anota ninguna');
  ok(libro[0].votante === 'Ana' && libro[0].tipo === 'emparejamiento' && libro[0].contendientes.join() === '1,2', 'sin tocar el libro que recibe');
}

console.log('\n— Qué queda de su nombre en lo que se conserva —');
{
  const ajenos = amparados([{ nombre: 'Ana' }, { nombre: 'Ana María' }, { nombre: 'Berta' }]);
  ok(ajenos.includes('Ana María') && ajenos.includes(DIRECCION_SERVICIO),
     'quedan amparados los nombres del censo de la casa y la firma del servicio');
  const t = s => Date.UTC(2026, 0, 1, 10, 0, s);
  const registro = [
    { n: 1, fechada: t(0), firma: 'Ana', tipo: 'alta' },
    { n: 2, fechada: t(1), firma: 'Berta', tipo: 'cotejo', sujeto: 'Ana', vinculo: 'Coro' },
    { n: 3, fechada: t(2), firma: 'Berta', tipo: 'cotejo', sujeto: 'Ana María', vinculo: 'Coro' },
    { n: 4, fechada: t(3), firma: 'Berta', tipo: 'cargo', sujeto: 'Ana', rol: 'Gestor' },
    { n: 5, fechada: t(4), firma: 'Berta', tipo: 'relevo', sujeto: 'Carla', motivo: 'Lo pide Ana, y Ana María lo secunda', escrita: t(9) },
    { n: 6, fechada: t(5), firma: 'Berta', tipo: 'ambito', comicio: 'c1', nombre: 'Equipo de Ana', descripcion: 'Coro de Ana, Cuerda' },
    { n: 7, fechada: t(6), firma: 'Berta', tipo: 'nombre-de-la-casa', antes: 'Casa', ahora: 'Casa de Ana' }
  ];
  const frase = (acta) => fraseDelActa(acta, { comicio: 'c1', compromiso: '' });
  const filaDe = (acta) => [fechaDelDocumento(acta.fechada), horaDelDocumento(acta.fechada), acta.firma, frase(acta)];
  const r = registroTrasElOlvido(registro, 'Ana', ajenos, filaDe);
  ok(r.length === registro.length && r[0].firma === IDENTIDAD_OLVIDADA && r[1].firma === 'Berta'
     && r.every((e, i) => e.n === registro[i].n && e.tipo === registro[i].tipo && e.fechada === registro[i].fechada) && r[4].escrita === t(9),
     'el registro conserva todos sus actos, con su ordinal, su tipo y sus horas; los suyos, firmados por la identidad olvidada');
  ok(frase(r[1]) === `Coteja el vínculo de ${IDENTIDAD_OLVIDADA}: Coro` && r[2] !== registro[2] && JSON.stringify(r[2]) === JSON.stringify(registro[2]),
     'y su nombre sale de aquellos en que se actuó sobre ella, sin llevarse el de Ana María');
  ok(r[3].sujeto === IDENTIDAD_OLVIDADA && r[3].rol === 'Gestor' && frase(r[3]) === `Asigna el rol Gestor a ${IDENTIDAD_OLVIDADA}`,
     'también del nombramiento, que conserva su rol');
  ok(r[4].motivo === `Lo pide ${IDENTIDAD_OLVIDADA}, y Ana María lo secunda` && r[4].sujeto === 'Carla'
     && r[5].nombre === `Equipo de ${IDENTIDAD_OLVIDADA}` && r[5].descripcion === `Coro de ${IDENTIDAD_OLVIDADA}, Cuerda`
     && r[6].ahora === `Casa de ${IDENTIDAD_OLVIDADA}` && r[6].antes === 'Casa',
     'y de lo que cada acta guarda escrito como era al firmarse: un motivo, el nombre de un comicio, de un vínculo o de la casa');
  ok(r.every((acta, i) => frase(acta) === anonimizarMenciones(frase(registro[i]), 'Ana', ajenos, IDENTIDAD_OLVIDADA)),
     'tachar cada dato da la misma frase que tachar la frase entera: el documento no cambia de letra');
  const conNombreDeRol = registroTrasElOlvido([{ n: 1, fechada: t(0), firma: 'Berta', tipo: 'cargo', sujeto: 'Carla', rol: 'Gestor' },
    { n: 2, fechada: t(1), firma: 'clave', tipo: 'clave' }], 'Gestor', ajenos, filaDe);
  ok(conNombreDeRol[0].rol === 'Gestor' && registroTrasElOlvido([{ n: 2, fechada: t(1), firma: 'clave', tipo: 'clave' }], 'clave', ajenos, filaDe)[0].tipo === 'clave'
     && registroTrasElOlvido([{ n: 3, fechada: t(2), firma: 'Berta', tipo: 'calendario', comicio: '7' }], '7', ajenos, filaDe)[0].comicio === '7',
     'y ni el rol de un cargo, ni el tipo de un acta, ni el comicio del que es se tachan, se llame como se llame quien se va');
  const otroOlvido = registroTrasElOlvido([{ n: 4, fechada: t(3), firma: IDENTIDAD_OLVIDADA, tipo: 'olvido', numeros: { c1: 3 }, filas: { c1: 0 } }], 'Ana', ajenos, filaDe)[0];
  ok(JSON.stringify(otroOlvido.numeros) === '{"c1":3}' && otroOlvido.firma === IDENTIDAD_OLVIDADA, 'ni los números de un olvido anterior');
  ok(registro[0].firma === 'Ana' && registro[1].sujeto === 'Ana', 'sin tocar el registro que recibe');

  // Y lo que encadena el registro: el acta cuya fila publicada cambia guarda la
  // hoja que tenía y recibe otra sal; las demás conservan la suya, también la
  // que cambia en lo que no se publica. Con esas hojas, la cadena da los mismos
  // eslabones, y otro olvido después no la mueve.
  const sal = (i) => sha256(`sal ${i}`).slice(0, 32);
  const conSal = [...registro, { n: 8, fechada: t(7), firma: 'Berta', tipo: 'alta', nota: 'Lo dijo Ana' }]
    .map((acta, i) => ({ ...acta, sal: sal(i) }));
  const hojaDeActa = (acta) => acta.hoja ?? hojaDeLaFila(acta.sal, filaDe(acta));
  const cadena = (actas) => actas.reduce((eslabones, acta) => [...eslabones, eslabonDeLaHoja(eslabones.at(-1) ?? '', hojaDeActa(acta))], []);
  const trasOlvido = registroTrasElOlvido(conSal, 'Ana', ajenos, filaDe);
  const cambian = conSal.map((acta, i) => JSON.stringify(filaDe(acta)) !== JSON.stringify(filaDe(trasOlvido[i])));
  ok(cambian.filter(Boolean).length === 6 && trasOlvido.every((acta, i) => cambian[i]
       ? esSal(acta.sal) && acta.sal !== conSal[i].sal && acta.hoja === hojaDeActa(conSal[i]) : acta.sal === conSal[i].sal && acta.hoja === undefined),
     'el acta cuya fila publicada cambia guarda su hoja y recibe otra sal; la que no cambia sigue con la suya');
  ok(trasOlvido[7].nota === `Lo dijo ${IDENTIDAD_OLVIDADA}` && trasOlvido[7].sal === conSal[7].sal,
     'también la que cambia solo en lo que no se publica: su fila es la misma');
  ok(JSON.stringify(cadena(trasOlvido)) === JSON.stringify(cadena(conSal)), 'y la cadena da los mismos eslabones');
  const otroMas = registroTrasElOlvido(trasOlvido, 'Ana María', amparados([{ nombre: 'Ana María' }, { nombre: 'Berta' }]), filaDe);
  ok(otroMas[4].sal !== trasOlvido[4].sal && otroMas[4].hoja === trasOlvido[4].hoja && JSON.stringify(cadena(otroMas)) === JSON.stringify(cadena(conSal)),
     'y otro olvido después tampoco: el acta que vuelve a cambiar guarda la hoja de la primera vez, y cambia otra vez de sal');
  // El olvido cita cada una con la hoja que da con su sal nueva, y nada más.
  ok(JSON.stringify(citasDelOlvido(trasOlvido, otroMas, a => a.n, filaDe)) === JSON.stringify([otroMas[2], otroMas[4]]
       .map(a => ({ numero: a.n, huella: hojaDeLaFila(a.sal, filaDe(a)) }))),
     '  y el segundo cita las dos que cambió, cada una con la hoja que da con ella');

  // Cada parte de un mensaje, como se guarda: miembro de la casa de la
  // conversación o personal del servicio.
  const socia = (nombre) => ({ miembro: nombre }), personal = (nombre) => ({ personal: nombre });
  const correo = [
    { id: 'm1', de: socia('Ana'), para: socia('Berta'), grupo: 'gestores', cuerpo: 'Hola', enviado: 1 },
    { id: 'm2', de: socia('Berta'), para: socia('Ana'), grupo: 'participantes', cuerpo: 'Hola, Ana', enviado: 2 },
    { id: 'm3', de: socia('Berta'), para: socia('Carla'), grupo: 'participantes', cuerpo: 'Ana y Ana María no vienen', enviado: 3 }
  ];
  const c = correoTrasElOlvido(correo, 'Ana', ajenos);
  ok(c.map(m => m.id).join() === 'm1,m2,m3' && c[0].de.miembro === IDENTIDAD_OLVIDADA && c[0].para.miembro === 'Berta'
     && c[1].de.miembro === 'Berta' && c[1].para.miembro === IDENTIDAD_OLVIDADA,
     'su correo se queda en los buzones de los demás: lo que mandó, firmado por la identidad olvidada, y lo que recibió, entre lo enviado');
  ok(c[1].cuerpo === `Hola, ${IDENTIDAD_OLVIDADA}` && c[0].cuerpo === 'Hola' && c[0].grupo === 'gestores' && c[0].enviado === 1,
     '  con su nombre tachado también dentro, y lo demás de cada mensaje como estaba');
  ok(c[2].cuerpo === `${IDENTIDAD_OLVIDADA} y Ana María no vienen` && c[2].de.miembro === 'Berta' && c[2].para.miembro === 'Carla',
     'y en la de los demás su nombre se tacha, sin llevarse el de Ana María');
  // Un carácter invisible dentro de un nombre, o un espacio duro, no lo salva
  // del olvido: el mensaje se guarda sin él (`enRenglones`, en `enviar`).
  const conInvisible = correoTrasElOlvido([{ id: 'm4', de: socia('Berta'), para: socia('Carla'), grupo: 'participantes',
    cuerpo: enRenglones('Saludos de A\u200Bna,\ncomo cada martes.'), enviado: 4 }], 'Ana', ajenos);
  ok(conInvisible[0]?.cuerpo === `Saludos de ${IDENTIDAD_OLVIDADA},\ncomo cada martes.`,
     '  también si al escribirlo se le coló un espacio de anchura cero dentro, que no se guarda');
  ok(tachado(enRenglones('Avisa a Ana\u00a0María\ny a  Juan\u202fPérez.'), 'Juan Pérez', ['Ana', 'Ana María', 'Juan Pérez']) === `Avisa a Ana María\ny a  ${IDENTIDAD_OLVIDADA}.`,
     '  o si llegó pegado con un espacio duro, ancho o estrecho, que se guarda como uno corriente; los blancos y los saltos se quedan');
  // Con otras mayúsculas, tildes o espacios es la misma mención, salvo dentro
  // del nombre de otra persona del censo. El de pila, letra a letra.
  const sinZoe = (texto) => tachado(texto, 'Zoe Martín Gil', ['Zoe Martín Gil', 'Zoe Martín Gil Pérez']);
  const escritas = ['zoe martín gil', 'ZOE MARTÍN GIL', 'Zoe Martin Gil', 'Zoe  Martín Gil'].filter(g => sinZoe(`Lo avala ${g}.`) !== `Lo avala ${IDENTIDAD_OLVIDADA}.`);
  ok(escritas.length === 0 && sinZoe('zoe martin gil perez avisa a zoe martin gil') === `zoe martin gil perez avisa a ${IDENTIDAD_OLVIDADA}`
     && sinZoe('Zoe Martín Gilabert, y Zoe') === 'Zoe Martín Gilabert, y Zoe' && tachado('ana, Aná y Ana', 'Ana', []) === `ana, Aná y ${IDENTIDAD_OLVIDADA}`,
     `  y con apellido, también con otras mayúsculas, tildes o espacios, sin llevarse el de otra persona ni el nombre de pila suelto${escritas.length ? ` (se queda «${escritas.join('», «')}»)` : ''}`);

  // Sus avisos se quedan, como sus actas: la casa entera los leyó.
  const avisos = avisosTrasElOlvido([
    { id: 'a1', firma: 'Ana', enviado: 1, cuerpo: 'Ana coteja el martes; Ana María, el jueves.', comicio: null, referentes: false },
    { id: 'a2', firma: 'Berta', enviado: 2, cuerpo: 'Gracias, Ana.', comicio: 'c1', referentes: true, escrita: 2 }
  ], 'Ana', ajenos);
  ok(avisos.length === 2 && avisos[0].firma === IDENTIDAD_OLVIDADA && avisos[1].firma === 'Berta'
     && avisos[0].cuerpo === `${IDENTIDAD_OLVIDADA} coteja el martes; Ana María, el jueves.` && avisos[1].cuerpo === `Gracias, ${IDENTIDAD_OLVIDADA}.`,
     'sus avisos a la casa se quedan, firmados por la identidad olvidada, y su nombre se tacha en los de todos');
  ok(avisos[1].comicio === 'c1' && avisos[1].referentes && avisos[1].escrita === 2,
     '  sin tocar de qué tratan ni cuándo se escribieron');

  // El correo entre el personal del servicio no es de ninguna casa; el que el
  // personal cruza con una casa lo guarda esa casa, que puede no ser la de
  // quien ejerce el olvido. Allí se queda, sin su nombre, lo que esa persona
  // escribió o recibió como personal, aunque ya no lo sea, y su nombre se tacha
  // también del correo entre el personal. Quién es personal lo dice cada
  // mensaje, en sus dos partes, y no los roles de hoy.
  const correoDelServicio = correoDelPersonalTrasElOlvido([
    { id: 'm1', de: personal(DIRECCION_SERVICIO), para: personal('Miguel'), grupo: 'tecnicos', cuerpo: 'Revisa la queja de Ana y Ana María', enviado: 1 },
    { id: 'm2', de: socia('Berta'), para: personal('Miguel'), grupo: 'tecnicos', cuerpo: 'Ana no está', enviado: 2 },
    { id: 'm3', de: personal('Ana'), para: personal(DIRECCION_SERVICIO), grupo: 'propietario', cuerpo: 'Hecho', enviado: 3 },
    { id: 'm4', de: socia('Berta'), para: personal('Ana'), grupo: 'tecnicos', cuerpo: 'Gracias por la visita', enviado: 4 },
    { id: 'm5', de: socia('Ana'), para: socia('Berta'), grupo: 'participantes', cuerpo: 'Hola desde mi cuenta de aquí', enviado: 5 }
  ], 'Ana', ajenos);
  ok(correoDelServicio.map(m => m.id).join() === 'm1,m2,m3,m4,m5'
     && JSON.stringify([correoDelServicio[2].de, correoDelServicio[3].para]) === JSON.stringify([personal(IDENTIDAD_OLVIDADA), personal(IDENTIDAD_OLVIDADA)])
     && correoDelServicio[2].para.personal === DIRECCION_SERVICIO && correoDelServicio[3].de.miembro === 'Berta',
     'en otra casa se queda lo que escribió o recibió como personal del servicio, firmado o dirigido a la identidad olvidada');
  ok(correoDelServicio[0].cuerpo === `Revisa la queja de ${IDENTIDAD_OLVIDADA} y Ana María` && correoDelServicio[1].cuerpo === 'Ana no está'
     && correoDelServicio[4].cuerpo === 'Hola desde mi cuenta de aquí' && correoDelServicio[4].de.miembro === 'Ana',
     'su nombre sale del correo entre el personal, y el que la casa escribe al servicio y lo de su cuenta allí no se tocan');
  ok(entreElPersonal({ de: personal('Ana'), para: personal('Miguel') }) && !entreElPersonal({ de: socia('Berta'), para: personal('Miguel') })
     && !entreElPersonal({ de: personal('Miguel'), para: socia('Berta') }) && !entreElPersonal({ de: socia('Ana'), para: socia('Berta') }),
     'entre el personal va lo que alguien del servicio escribió a alguien del servicio');

  const queja = { id: 'm9', de: comoParte('Ana', false), para: comoParte(DIRECCION_SERVICIO, true), grupo: 'propietario',
    cuerpo: 'Una queja', enviado: 9, respondeA: 'm8' };
  ok(JSON.stringify([queja.de, queja.para]) === JSON.stringify([socia('Ana'), personal(DIRECCION_SERVICIO)])
     && nombreDeLaParte(queja.de) === 'Ana' && nombreDeLaParte(queja.para) === DIRECCION_SERVICIO,
     'cada parte de un mensaje se guarda como lo que es al escribirse: miembro de la casa o personal del servicio');
  ok(JSON.stringify(mensajeServido(queja))
       === JSON.stringify({ id: 'm9', de: 'Ana', para: DIRECCION_SERVICIO, grupo: 'propietario', cuerpo: 'Una queja', enviado: 9, respondeA: 'm8' })
     && !('respondeA' in mensajeServido({ ...queja, respondeA: undefined })),
     'y se sirve con cada parte por su nombre; la cita, solo si contesta a otro');

  const ambito = ambitoSin({ vinculos: ['Coro', 'Equipo de Ana', 'Equipo de Ana María'], incluidos: ['Ana', 'Berta'],
    excluidos: ['Carla', 'Ana'] }, 'Ana', ajenos);
  ok(ambito.incluidos.join() === 'Berta' && ambito.excluidos.join() === 'Carla',
     'su nombre sale de las excepciones del ámbito, y las de los demás se quedan');
  ok(ambito.vinculos.join() === `Coro,Equipo de ${IDENTIDAD_OLVIDADA},Equipo de Ana María`,
     'y de dentro de sus vínculos, sin llevarse el de Ana María');
  const escritaAntes = { censo: [{ fila: 1, vinculo: 'Coro', numero: 2 }, { fila: 3, vinculo: 'Equipo de Ana', numero: 3 },
    { fila: 5, vinculo: 'Equipo de Ana María', numero: 1 }], contribuciones: { a: 2, b: 1 },
    huellas: { lista: 'l', censo: 'c' }, candidatos: 2, encuentros: 40 };
  const escritaTras = congelacionTrasElOlvido(escritaAntes, 1, v => comoQueda(v, undefined, 'Ana', ajenos));
  ok(JSON.stringify(escritaTras.censo) === JSON.stringify([{ fila: 1, vinculo: '', numero: 2 },
       { fila: 3, vinculo: `Equipo de ${IDENTIDAD_OLVIDADA}`, numero: 3 }, { fila: 5, vinculo: 'Equipo de Ana María', numero: 1 }]),
     'en un censo congelado, el vínculo de su fila se vacía y los de los demás pierden su nombre, como en sus filas, sin que nadie cambie de número');
  ok(escritaTras.censo[2] === escritaAntes.censo[2]
     && JSON.stringify({ ...escritaTras, censo: 0 }) === JSON.stringify({ ...escritaAntes, censo: 0 }) && escritaAntes.censo[0].vinculo === 'Coro',
     '  sin tocar los números de las contribuciones, las huellas ni la cadencia, ni la que recibe');
  const sello = selloTrasElOlvido({ huella: 'h', fecha: '2026-01-01', casa: 'Peña de Ana', comicio: 'Junta de Ana', anonimizadas: 2 }, 'Ana', ajenos);
  ok(sello.casa === `Peña de ${IDENTIDAD_OLVIDADA}` && sello.comicio === `Junta de ${IDENTIDAD_OLVIDADA}` && sello.huella === 'h' && sello.anonimizadas === 2,
     'el sello del libro pierde su nombre en los de la casa y el comicio con que se publicó, como los de hoy');
  // Si se tachan igual que los de hoy, lo que quede distinto es un cambio de
  // nombre de verdad: del olvido, por sí solo, se dice que tachó, y nada más.
  const hoy = { casa: `Peña de ${IDENTIDAD_OLVIDADA}`, comicio: `Junta de ${IDENTIDAD_OLVIDADA}`, anonimizadas: 2 };
  ok(cambiosEnElLibro(sello, hoy).join('|') === NOMBRE_TACHADO_EN_EL_LIBRO && cambiosEnElLibro(sello, { ...hoy, comicio: 'Junta de otoño' }).length === 2,
     '  y así el libro no afirma un cambio de nombre que no hubo, sino el nombre tachado, y sigue contando el que sí');

  // Quien cotejó, activó o declinó otras altas deja su nombre en ellas: un
  // Gestor relevado puede ejercer el olvido, y la cola de Verificación
  // devolvería su nombre a las actas que en el registro ya no lo llevan.
  const socio = (id, nombre, alta, rol = 'Participante') => ({ id, nombre, vinculo: 'Coro', rol, alta });
  const socios = [
    socio(1, 'Ana', { estado: 'VERIFICADA', cotejadaPor: 'Berta', activada: Date.UTC(2026, 0, 1, 10) }),
    socio(2, 'Carla', { estado: 'VERIFICADA', cotejadaPor: 'Ana', activada: Date.UTC(2026, 0, 2, 10) }),
    socio(3, 'Dani', { estado: 'CODIGO_EMITIDO', codigo: '123456', emitidoPor: 'Ana', emitido: Date.UTC(2026, 0, 3, 10) }),
    socio(4, 'Eva', { estado: 'RECHAZADA', declinadaPor: 'Ana', declinada: Date.UTC(2026, 0, 4, 10), motivo: 'Ana no la conoce; Ana María tampoco' }),
    socio(5, 'Ana María', { estado: 'VERIFICADA', cotejadaPor: 'Ana María', activada: Date.UTC(2026, 0, 1, 10) }, 'Gestor'),
    socio(6, 'Fede', { estado: 'RECHAZADA', declinadaPor: 'Ana María', declinada: Date.UTC(2026, 0, 4, 10), motivo: 'No consta en el coro' }),
    socio(7, 'Gema', { estado: 'PENDIENTE' }),
    socio(8, 'Hugo', { estado: 'RECHAZADA', declinadaPor: 'Ana', declinada: Date.UTC(2026, 0, 4, 10), motivo: 'No consta en el coro' }),
    socio(9, 'Inés', { estado: 'RECHAZADA', declinadaPor: 'Berta', declinada: Date.UTC(2026, 0, 4, 10), motivo: 'Ana la vio en otro coro' }),
    socio(10, 'Jon', { estado: 'CODIGO_EMITIDO', codigo: '654321', emitidoPor: 'Berta', emitido: Date.UTC(2026, 0, 3, 10) })
  ];
  const tras = miembrosTrasElOlvido(socios, 'Ana', false, ajenos);
  const altaDe = nombre => tras.find(m => m.nombre === nombre).alta;
  ok(!tras.some(m => m.nombre === 'Ana') && tras.length === socios.length - 1, 'deja de ser miembro, con su cuenta, y los demás se quedan');
  ok(altaDe('Carla').cotejadaPor === IDENTIDAD_OLVIDADA && altaDe('Dani').emitidoPor === IDENTIDAD_OLVIDADA
     && altaDe('Eva').declinadaPor === IDENTIDAD_OLVIDADA && altaDe('Hugo').declinadaPor === IDENTIDAD_OLVIDADA,
     'quien activó a su cargo, emitió un código o declinó un alta pasa a la identidad olvidada, la nombre o no el motivo');
  ok(altaDe('Eva').motivo === `${IDENTIDAD_OLVIDADA} no la conoce; Ana María tampoco` && altaDe('Ana María').cotejadaPor === 'Ana María',
     'su nombre sale del motivo de un rechazo, sin llevarse el de Ana María, que firma lo suyo');
  ok(altaDe('Inés').motivo === `${IDENTIDAD_OLVIDADA} la vio en otro coro` && altaDe('Inés').declinadaPor === 'Berta',
     '  también del que escribió otra persona, que lo sigue firmando');
  ok(altaDe('Dani').codigo === '123456' && altaDe('Carla').activada === Date.UTC(2026, 0, 2, 10)
     && Object.keys(altaDe('Dani')).join() === Object.keys(socios[2].alta).join()
     && Object.keys(tras[0]).join() === Object.keys(socios[1]).join(),
     'lo demás de cada alta, y de cada miembro, se queda como estaba, sin claves nuevas que la sesión no sabría leer');
  ok([4, 5, 6, 9].every(i => tras[i - 1] === socios[i]),
     'y a quien no la nombra no se le toca: el mismo miembro, tal cual');
  ok(socios[1].alta.cotejadaPor === 'Ana', 'sin tocar los miembros que recibe');
}

console.log('\n— Lo que se lleva es de su cuenta, en su casa —');
{
  const marca = (yo, rol, casa, hasta) => ({ ...buzonLeido(yo, rol, casa), hasta });
  const leido = [
    marca('Ana', 'Gestor', 'ateneo', 4), marca('Ana', 'Participante', 'coral', 3),
    marca('Berta', 'Participante', 'ateneo', 2), marca('Ana María', 'Participante', 'ateneo', 1),
    marca('Ana', 'Técnico', 'coral', 7), marca('Ana María', 'Técnico', 'coral', 8)
  ];
  const quedan = leidoSin(leido, 'Ana', 'ateneo');
  const hasta = (yo, rol, casa) => quedan.find(esDeEseBuzon(buzonLeido(yo, rol, casa)))?.hasta;
  ok(hasta('Ana', 'Participante', 'ateneo') === undefined,
     'su marca de lectura en su casa se va, también la de cuando era Gestora');
  ok(hasta('Ana', 'Técnico', 'coral') === undefined && hasta('Ana María', 'Técnico', 'coral') === 8,
     'y la del buzón del servicio, si fue Técnico, que no es de ninguna casa; la de otro Técnico se queda');
  ok(hasta('Ana', 'Participante', 'coral') === 3,
     'las de su cuenta en otra casa se quedan: es otra cuenta, y lo leído allí no se toca');
  ok(hasta('Berta', 'Participante', 'ateneo') === 2 && hasta('Ana María', 'Participante', 'ateneo') === 1 && quedan.length === 4
     && leido.length === 6 && quedan.every(m => leido.includes(m)),
     'como las de los demás, también la de quien lleva su nombre dentro del suyo; las que quedan, las mismas, sin tocar la lista que recibe');

  const fila = (id, nombre, vinculo, vinculoDeclarado) => ({
    id, nombre, vinculo, ...(vinculoDeclarado === undefined ? {} : { vinculoDeclarado }), rol: 'Participante', alta: { estado: 'PENDIENTE' }
  });
  const censo = [
    fila(1, 'Ana', 'Coro', 'Orquesta'), fila(2, 'Berta', 'Coro'), fila(3, 'Carla', 'Equipo de Ana'),
    fila(4, 'Dani', '', 'Equipo de Ana'), fila(5, 'Ana María', 'Equipo de Ana María')
  ];
  const ajenos = amparados(filasDeLaCasa(censo));
  const sinPublicar = miembrosTrasElOlvido(censo, 'Ana', false, ajenos);
  ok(sinPublicar.length === 4 && !sinPublicar.some(u => u.id === 1) && sinPublicar[0] === censo[1],
     'sin censo publicado que la nombre, su fila sale sin dejar rastro, como en el Registro');
  const publicado = miembrosTrasElOlvido(censo, 'Ana', true, ajenos);
  ok(publicado.length === 5 && publicado[0].id === 1 && publicado[1] === censo[1] && publicado[4] === censo[4],
     'con él, su fila se queda, con su número estable, y la de los demás sin tocar');
  ok(publicado[2].vinculo === `Equipo de ${IDENTIDAD_OLVIDADA}` && !('vinculoDeclarado' in publicado[2])
     && publicado[3].vinculoDeclarado === `Equipo de ${IDENTIDAD_OLVIDADA}` && publicado[3].vinculo === ''
     && sinPublicar[1].vinculo === publicado[2].vinculo,
     'salvo los vínculos que la nombran, cotejados o declarados, que la pierden sin añadir claves, con el censo publicado o sin él');
  ok(JSON.stringify(publicado[0]) === '{"id":1,"olvidado":true}',
     'sin nombre, vínculos, rol ni alta: la fila sola. En qué censos sigue, y con qué número, lo dice la congelación de cada uno');
  const leida = filasDeLaCasa(publicado)[0];
  ok(leida.nombre === IDENTIDAD_OLVIDADA && leida.vinculo === '—' && JSON.stringify(Object.keys(leida)) === '["id","nombre","vinculo"]'
     && !Object.hasOwn(cuentasDeLaCasa(publicado), IDENTIDAD_OLVIDADA),
     'y se lee con el rótulo de las bajas y sin vínculo, ni el cotejado ni el que declaró, y sin cuenta');
  ok(censo[0].nombre === 'Ana' && censo[0].vinculoDeclarado === 'Orquesta', 'sin tocar los miembros que recibe');
  const dos = miembrosTrasElOlvido(publicado, 'Berta', true, amparados(filasDeLaCasa(publicado)));
  ok(dos.length === 5 && dos[0] === publicado[0] && JSON.stringify(dos[1]) === '{"id":2,"olvidado":true}'
     && miembrosTrasElOlvido(publicado, IDENTIDAD_OLVIDADA, false, ajenos).length === 5,
     'un segundo olvido deja la suya al lado, y la del primero no se toca ni se va con nadie');

  // La marca es siempre la misma: dos olvidos fundirían en uno dos vínculos, y
  // dos comicios o dos casas se llamarían igual.
  const sinAna = t => tachado(t, 'Ana', ajenos);
  const igual = (nuevo, otros) => otros.includes(nuevo);
  const marcado = `Equipo de ${IDENTIDAD_OLVIDADA}`;
  const escritura = tachadosDistintos(['Equipo de Ana', marcado, 'Coro', 'Equipo de Ana'], sinAna, igual);
  ok(escritura.size === 3 && escritura.get('Coro') === 'Coro' && escritura.get(marcado) === marcado
     && escritura.get('Equipo de Ana') === `${marcado} (2)`,
     'tachar a la vez no iguala dos textos distintos: el que no cambia conserva su escritura, y el que chocaría con él lleva un número');
  const aLaVez = tachadosDistintos(['Ana y Ana', `Ana y ${IDENTIDAD_OLVIDADA}`, 'Equipo de Ana'], sinAna, igual);
  ok(aLaVez.get('Ana y Ana') === `${IDENTIDAD_OLVIDADA} y ${IDENTIDAD_OLVIDADA}`
     && aLaVez.get(`Ana y ${IDENTIDAD_OLVIDADA}`) === `${IDENTIDAD_OLVIDADA} y ${IDENTIDAD_OLVIDADA} (2)` && aLaVez.get('Equipo de Ana') === marcado,
     '  tampoco dos que cambian, y el que no choca con nada no lleva número');
  const casa = tachadosDistintos(['Peña de Ana'], sinAna, igual, [`Peña de ${IDENTIDAD_OLVIDADA}`, `Peña de ${IDENTIDAD_OLVIDADA} (2)`]);
  ok(casa.get('Peña de Ana') === `Peña de ${IDENTIDAD_OLVIDADA} (3)`, '  ni con los de fuera de la lista: los de las demás casas');

  const conEva = [...censo, fila(6, 'Eva', marcado)];
  const vinculos = tachadosDistintos(conEva.flatMap(u => [u.vinculo, u.vinculoDeclarado ?? '']).filter(Boolean), sinAna, igual);
  const distinto = miembrosTrasElOlvido(conEva, 'Ana', false, ajenos, vinculos);
  const de = id => distinto.find(u => u.id === id);
  ok(de(3).vinculo === `${marcado} (2)` && de(4).vinculoDeclarado === `${marcado} (2)` && de(6) === conEva[5],
     'el censo escribe los vínculos así: quien lo compartía lo sigue compartiendo, y quien no, tampoco después');
  const ambitoEscrito = ambitoSin({ vinculos: ['Equipo de Ana', marcado], incluidos: [], excluidos: [] }, 'Ana', ajenos, vinculos);
  const congeladosEscritos = congelacionTrasElOlvido({ censo: [{ fila: 3, vinculo: 'Equipo de Ana', numero: 1 }, { fila: 6, vinculo: marcado, numero: 2 }],
    contribuciones: {}, huellas: { lista: 'l', censo: 'c' }, candidatos: 0, encuentros: 0 }, 1,
    v => comoQueda(v, vinculos, 'Ana', ajenos)).censo.map(f => f.vinculo);
  ok(ambitoEscrito.vinculos.join(' | ') === `${marcado} (2) | ${marcado}` && congeladosEscritos[0] === `${marcado} (2)`
     && congeladosEscritos[1] === marcado,
     '  y los ámbitos y los censos congelados, igual que el censo: nadie entra ni sale de un ámbito');
  const selloEscrito = selloTrasElOlvido({ huella: 'h', casa: 'Peña de Ana', comicio: 'Junta de Ana' }, 'Ana', ajenos,
    { casa, comicio: new Map() });
  ok(selloEscrito.casa === `Peña de ${IDENTIDAD_OLVIDADA} (3)` && selloEscrito.comicio === `Junta de ${IDENTIDAD_OLVIDADA}`,
     '  y el sello del libro, como la casa y el comicio de hoy: no se cuenta como un cambio de nombre');
}

console.log('\n— Los miembros de una casa, y lo que se lee de ellos —');
{
  const miembros = [
    { id: 1, nombre: 'Ana', vinculo: 'Coro', rol: 'Gestor', alta: { estado: 'VERIFICADA', cotejadaPor: 'Berta', activada: Date.UTC(2026, 0, 1, 10) } },
    { id: 2, olvidado: true },
    { id: 4, nombre: 'Dani', vinculo: '', vinculoDeclarado: 'Orquesta', rol: 'Participante',
      alta: { estado: 'CODIGO_EMITIDO', codigo: '123456', emitidoPor: 'Ana', emitido: Date.UTC(2026, 0, 3, 10), fallos: 2 } },
    { id: 5, olvidado: true }
  ];
  const censo = filasDeLaCasa(miembros);
  ok(censo.length === 4 && censo.map(u => u.id).join() === '1,2,4,5',
     'el censo de la casa lleva una fila por miembro, en su orden y con su número estable');
  ok(JSON.stringify(censo[0]) === '{"id":1,"nombre":"Ana","vinculo":"Coro"}'
     && JSON.stringify(censo[2]) === '{"id":4,"nombre":"Dani","vinculo":"","vinculoDeclarado":"Orquesta"}',
     'la de quien sigue inscrito, con su nombre, su vínculo cotejado y, si aún espera, el declarado');
  ok(censo[1].nombre === IDENTIDAD_OLVIDADA && censo[1].vinculo === '—' && !('vinculoDeclarado' in censo[1])
     && censo[3].nombre === IDENTIDAD_OLVIDADA && censo[3].id === 5,
     'y la que deja un olvido, con el rótulo de las bajas y sin vínculo: una por olvido, cada una con su número');
  const cuentas = cuentasDeLaCasa(miembros);
  ok(Object.keys(cuentas).join() === 'Ana,Dani', 'las cuentas, por nombre: la fila que deja un olvido no tiene');
  ok(JSON.stringify(cuentas.Ana) === `{"rol":"Gestor","estado":"VERIFICADA","cotejadaPor":"Berta","activada":${Date.UTC(2026, 0, 1, 10)}}`
     && cuentas.Dani.rol === 'Participante' && cuentas.Dani.codigo === '123456' && cuentas.Dani.fallos === 2,
     'cada una, con el rol del miembro y su alta');
  ok(estaInscrito(miembros[0]) && !estaInscrito(miembros[1]) && miembros.filter(estaInscrito).length === 2,
     'y quien sigue en la casa se distingue de la fila de quien se fue');
  const raros = cuentasDeLaCasa(['__proto__', 'constructor'].map((nombre, i) =>
    ({ id: i + 1, nombre, vinculo: '', rol: 'Participante', alta: { estado: 'PENDIENTE' } })));
  ok(Object.hasOwn(raros, '__proto__') && Object.hasOwn(raros, 'constructor') && raros['constructor'].estado === 'PENDIENTE'
     && Object.keys(raros).length === 2,
     'un nombre que todo objeto ya trae es una cuenta como otra, y propia');
  ok(!('rol' in miembros[0].alta) && miembros[0].rol === 'Gestor' && filasDeLaCasa([]).length === 0
     && Object.keys(cuentasDeLaCasa([])).length === 0,
     'sin tocar los miembros que recibe; y de una casa sin nadie, nada');
}

// Las casas y sus comicios: cómo se llaman, quién los administra, a quién
// conciernen y qué hace falta para que nazca uno.
console.log('\n— Cómo se llaman las casas y sus comicios —');
{
  // Si lo escrito es el nombre dado (`yaSeLlamaAsi`), y qué escrituras imitan
  // la firma del servicio o la de las bajas.
  const mismo = (escrito, nombre) => comoNombre(escrito) === comoNombre(nombre) && yaSeLlamaAsi(escrito, [{ id: '1', nombre }]) === nombre;
  const imitan = (firma, bajas) => firma.every(n => nombreReservado(n) === 'firma-del-servicio') && bajas.every(n => nombreReservado(n) === 'identidad-olvidada');
  ok(mismo('  Coral de  Torrecíerzo ', 'coral de torrecierzo'), 'dos escrituras del mismo nombre (mayúsculas, tildes, blancos) son el mismo nombre');
  ok(comoNombre('Coral de Torrecierzo') !== comoNombre('Coral de Valdebruma'), 'y dos nombres distintos no se confunden');
  ok(['Asamblea\u200B general', 'Asam\u200Dblea general', 'Asamblea\u2060 general'].every(n => mismo(n, 'Asamblea general')),
     'un carácter que no se ve no hace distinto un nombre: ni el espacio de anchura cero, ni la unión, ni la unión de palabras');
  ok(imitan(['Dirección de\u00AD Zovilop'], ['Identidad\u200E olvidada']), 'ni deja pasar una firma reservada con un guion blando o una marca de dirección');
  ok(['Miguel Serrano\u007F', 'Miguel\u2800Serrano'].every(n => mismo(n, 'Miguel Serrano')) && mismaPersona('Miguel Serrano\u007F', 'Miguel Serrano')
     && imitan(['Dirección de Zovilop\uFFFB'], ['Identidad olvidada\u007F']),
     'ni un DEL, un ancla de anotación o un blanco del braille: «Miguel Serrano» con un DEL es Miguel Serrano, y no esconde una firma reservada');
  ok(vinculoDelFundador('\u200B') === 'General' && vinculoInadmisible('\u2060') === 'vacio' && vinculoInadmisible('\u2800') === 'vacio',
     'y un vínculo de un solo carácter que no se ve está vacío: el del fundador es «General»');
  // Una tilde suelta junto a un blanco deja, al quitarla, dos espacios o uno en el
  // borde: las tildes se quitan antes de juntar los blancos.
  ok(mismo('Coral \u0301 de Torrecierzo', 'Coral de Torrecierzo') && imitan([], ['Identidad \u0301 olvidada', '\u0301 Identidad olvidada']),
     'una tilde suelta junto a un blanco no esconde el nombre que hay debajo');
  ok(imitan(['\uFF24irección de Zovilop'], ['\u{1D408}dentidad olvidada']) && mismo('O\uFB01cina del barrio', 'Oficina del barrio'),
     'ni una letra de anchura completa o matemática, ni una ligadura, esconden el nombre que hay debajo');
  // Las cirílicas, las griegas y las armenias; también la que solo se le parece
  // en mayúscula, como la eme cirílica, y la sigma lunar, que se lee «c».
  ok(imitan(['Direcci\u043En de Zovilop', 'Dirección de Zo\u03BDilop'], ['Identidad \u0585lvidada']) && mismo('\u041Cateo Pérez', 'Mateo Pérez')
     && ['\u0421\u043Eral de Torrecierzo', '\u03F9oral de Torrecierzo'].every(n => mismo(n, 'Coral de Torrecierzo')),
     'ni una letra de otra escritura que se lee como la latina, en minúscula o en mayúscula, esconde el nombre que hay debajo');
  // Y «Moscú», en cirílico, es el mismo nombre en mayúsculas.
  {
    const letras = Array.from({ length: 0x590 - 0x370 }, (_, k) => String.fromCodePoint(0x370 + k))
      .filter(c => /\p{L}/u.test(c) && c.toLocaleUpperCase('es').toLocaleLowerCase('es') === c.toLocaleLowerCase('es'));
    const distintas = letras.filter(c => comoNombre(c.toLocaleUpperCase('es')) !== comoNombre(c.toLocaleLowerCase('es')));
    ok(distintas.length === 0 && mismo('\u041C\u043E\u0441\u043A\u0432\u0430', '\u041C\u041E\u0421\u041A\u0412\u0410'),
       `las ${letras.length} letras griegas, cirílicas y armenias valen lo mismo en mayúscula y en minúscula${distintas.length ? `, salvo ${distintas.join(' ')}` : ''}`);
  }
  // La «I» mayúscula y la «l» se leen igual: la reserva las junta, porque
  // compara con tres nombres; los de las casas y los comicios, no.
  ok(imitan(['Dirección de ZoviIop'], ['ldentidad olvidada']) && yaSeLlamaAsi('Lisa', [{ id: '1', nombre: 'Ilsa' }]) === '',
     'ni la «l» por la «I» en un nombre reservado; fuera de la reserva, «Lisa» e «Ilsa» son dos nombres');
  // Como propiedad: un nombre ensuciado al azar (mayúsculas, tildes sueltas tras
  // cualquier carácter, blancos de más) sigue siendo el mismo, y uno con una letra
  // cambiada por otra sin tilde, no. Con azar sembrado, y el primer caso que
  // falla en el mensaje.
  {
    const tirada = azarSembrado(19);
    const al = (n) => Math.floor(tirada() * n);
    const letras = 'abcdeéfghiíjklmnñoópqrstuúüvwxyz';
    const marcas = ['\u0300', '\u0301', '\u0303', '\u0308', '\u0327'];
    const palabra = () => Array.from({ length: 1 + al(8) }, () => letras[al(letras.length)]).join('');
    const ensuciar = (t) => (al(2) ? ' ' : '') + [...t].map(c =>
      (al(3) ? c : c.toLocaleUpperCase('es'))
      + (al(5) ? '' : marcas[al(marcas.length)])
      + (c === ' ' && !al(3) ? ' '.repeat(1 + al(2)) : '')).join('') + (al(2) ? ' \u0301' : '');
    const consonantes = 'bcdfgkpqtvxz';
    let mismos = 0, distintos = 0, primero = '';
    for (let i = 0; i < 500; i++) {
      const nombre = Array.from({ length: 1 + al(4) }, palabra).join(' ');
      const sucio = ensuciar(nombre);
      if (comoNombre(sucio) === comoNombre(nombre)) mismos++;
      else primero ||= `; «${sucio}» no es «${nombre}»`;
      const letrasDelNombre = [...nombre].flatMap((c, k) => c === ' ' ? [] : [k]);
      const j = letrasDelNombre[al(letrasDelNombre.length)];
      const otra = [...consonantes].find(c => c !== comoNombre(nombre[j]));
      const cambiado = nombre.slice(0, j) + otra + nombre.slice(j + 1);
      if (comoNombre(cambiado) !== comoNombre(nombre)) distintos++;
      else primero ||= `; «${cambiado}» se lee como «${nombre}»`;
    }
    ok(mismos === 500 && distintos === 500,
       `en 500 nombres al azar, ensuciado es el mismo (${mismos}) y con otra letra, otro (${distintos})${primero}`);
  }
  const casas = [{ id: '1', nombre: 'Ateneo de Valdebruma' }, { id: '2', nombre: 'Coral de Torrecierzo' }];
  ok(yaSeLlamaAsi('coral de TORRECÍERZO', casas) === 'Coral de Torrecierzo', 'el que ya se llama así se dice con su escritura');
  ok(yaSeLlamaAsi('Coral de Torrecierzo', casas, '2') === '' && yaSeLlamaAsi('Coral de Torrecierzo', casas, '1') === 'Coral de Torrecierzo',
     'al renombrar, el propio no cuenta, y los demás sí');
  ok(yaSeLlamaAsi('   ', casas) === '' && yaSeLlamaAsi('Club Alpino', casas) === '', 'un nombre vacío o nuevo no choca con ninguno');
  ok(imitan([], [' identidad  OLVIDÁDA ']), 'la etiqueta de las bajas no es el nombre de nadie, se escriba como se escriba');
  ok(imitan(['dirección de zovilop', DIRECCION_SERVICIO], []),
     'ni la firma del servicio: sus actas se leerían como de la Dirección, y le llegaría el correo que su casa le escribe a ella');
  ok(imitan([' servicio ZOVILOP'], []) && firmaDelServicioQueImita(' servicio ZOVILOP') === FIRMA_DEL_SERVICIO
     && firmaDelServicioQueImita('dirección de zovilop') === DIRECCION_SERVICIO && firmaDelServicioQueImita('Olvido Ramos') === null,
     'ni la otra firma, la del propio servicio, y se sabe cuál de las dos imita cada nombre, para que el aviso cite la tecleada');
  ok(nombreReservado('Olvido Ramos') === null && nombreReservado('Dirección musical') === null && nombreReservado('') === null,
     'un nombre que solo se les parece sí es un nombre');

  ok(ficheroDelDocumento('participantes', 'Comisión de local y servicios') === 'participantes-comision-de-local-y-servicios.csv',
     'el censo de un comicio se descarga con el nombre del comicio, sin tildes ni espacios');
  const documentos = ['participantes', 'contribuciones', 'comparaciones', 'referentes', 'administracion'];
  const deDos = ['Asamblea general', 'Comisión de local y servicios']
    .flatMap((c) => documentos.map((d) => ficheroDelDocumento(d, c)));
  ok(new Set(deDos).size === 10, 'los diez de los dos comicios del Ateneo no se pisan en una misma carpeta');
  const raros = ['../../etc/passwd', '  Año nuevo: ¿votamos?  ', '🎉🎉', '', 'C:\\Users\\x', 'a.csv'];
  ok(raros.every((c) => /^[a-z]+-[a-z0-9]+(-[a-z0-9]+)*\.csv$/.test(ficheroDelDocumento('referentes', c))),
     'y se llame como se llame, el fichero no sale de la carpeta ni lleva más punto que el de su extensión');
  ok(['Asamblea general', 'Ñandú — 2026', '🎉'].every((c) => ficheroDelCalendario(c) === `${comicioEnFichero(c)}.ics`),
     'la agenda del comicio lleva el mismo nombre que sus documentos');
  // Una sola vara para quitar tildes y mayúsculas, y una para los guiones: la
  // usan la búsqueda, los nombres, los ficheros y las anclas del manual.
  ok(sinTildes('María GONZÁLEZ Núñez') === 'maria gonzalez nunez' && sinTildes('Canción') === sinTildes('Cancio\u0301n'),
     'sin tildes ni mayúsculas, con la eñe en ene y la tilde suelta como la compuesta');
  ok(conGuiones('  Año nuevo: ¿votamos?  ', 'x') === 'ano-nuevo-votamos' && conGuiones('🎉', 'comicio') === 'comicio'
     && comicioEnFichero('Ñandú — 2026') === conGuiones('Ñandú — 2026', 'comicio'),
     'y con guiones: un tramo de lo que no es letra ni cifra da un guion, ninguno en los bordes, y sin nada, el respaldo');
}

console.log('\n— Quién administra una casa, y cuándo se declara el ámbito de un comicio —');
{
  ok(motivoSinAdministrar('Anfitrión', 'VERIFICADA') === null, 'la administra su Anfitrión con la cuenta activada');
  ok(['PENDIENTE', 'CODIGO_EMITIDO', 'RECHAZADA', undefined].every(e => motivoSinAdministrar('Anfitrión', e) === 'sin-activar'),
     'antes de activarla, no: sus actos irían firmados por una cuenta que nadie ha visto en sus manos');
  ok(['Participante', 'Gestor', 'Técnico', 'Propietario'].every(r => motivoSinAdministrar(r, 'VERIFICADA') === 'sin-alcance'),
     'ni nadie más, tampoco el personal del servicio');

  const comicios = [{ id: '1', nombre: 'Asamblea general' }, { id: '2', nombre: 'Comisión de local' }];
  const renombrar = (nombre, administra = null) => motivoSinRenombrar(administra, nombre, comicios, '1');
  ok(renombrar(' asamblea   GENERAL ') === null, 'renombrar con el mismo nombre escrito de otra manera no choca consigo mismo');
  ok(renombrar('comisión de LOCAL') === 'nombre-repetido', 'con el de otro, sí');
  ok(['  ', '\u2800', '\u007F'].every(n => renombrar(n) === 'sin-nombre'),
     'y un nombre vacío no es un nombre: tampoco el de un blanco del braille o un DEL, que se leen vacíos');
  ok(renombrar('  ', 'sin-activar') === 'sin-activar', 'primero, quién lo hace');
  const crecido = 'Peña de Identidad olvidada, de Identidad olvidada (2)', suya = [{ id: '1', nombre: crecido }];
  ok(crecido.length > LARGO_DE_UN_NOMBRE && [motivoSinRenombrar, motivoSinRenombrarCasa].every(motivo =>
       motivo(null, crecido, suya, '1') === null && motivo('sin-activar', crecido, suya, '1') === 'sin-activar' && motivo(null, crecido + '!', suya, '1') === 'nombre-largo'),
     'el que ya tiene no se vuelve a juzgar, aunque un olvido lo haya alargado más allá del tope; uno nuevo tan largo, sí');

  // Con la Publicación abierta, las contribuciones ya le responden.
  const alTope = '¿' + 'a'.repeat(LARGO_DE_UN_ENUNCIADO - 2) + '?';
  ok(['Programado', 'Registro', 'Verificación'].every(f => enunciadoFijable(f) && motivoSinEnunciar(null, f, alTope) === null)
     && ['Publicación', 'Votación', 'Clasificación'].every(f => !enunciadoFijable(f) && motivoSinEnunciar(null, f, '¿Otra?') === 'enunciado-fijado'),
     `el enunciado se fija hasta que se abre la Publicación, con ${LARGO_DE_UN_ENUNCIADO} caracteres como mucho; después, ya no`);
  ok(motivoSinEnunciar(null, 'Registro', alTope + 'x') === 'enunciado-largo'
     && motivoSinEnunciar(null, 'Registro', `  ${alTope}\n `) === null && motivoSinEnunciar(null, 'Registro', '🎉'.repeat(LARGO_DE_UN_ENUNCIADO)) === null,
     '  uno más largo, no; y se cuenta como lo firma el acta, en una línea y por caracteres, no por unidades de UTF-16');
  ok(motivoSinEnunciar(null, 'Registro', '') === null && motivoSinEnunciar(null, 'Registro', ' \u2800 ') === null,
     '  vacío vale: lo retira, y el tema queda libre');
  ok(motivoSinEnunciar('sin-activar', 'Votación', alTope + 'x') === 'sin-activar' && motivoSinEnunciar(null, null, '') === 'enunciado-fijado',
     '  y primero, quién lo hace; sin comicio, no hay nada que fijar');
  ok(motivoSinEnunciar(null, 'Votación', alTope + 'x', alTope + 'x') === null && motivoSinEnunciar('sin-activar', 'Votación', '', '') === 'sin-activar',
     '  el que ya tiene tampoco se vuelve a juzgar: dejarlo como está no es un acto');

  const casas = [{ id: '1', nombre: 'Ateneo de Valdebruma' }, { id: '2', nombre: 'Coral de Torrecierzo' }];
  const renombrarCasa = (nombre, administra = null) => motivoSinRenombrarCasa(administra, nombre, casas, '1');
  ok(['Servicio Zovilop', '  servicio  ZOVILOP ', 'Servlcio Zovilop', 'Dirección de Zovilop', 'identidad olvidada'].every(n => renombrarCasa(n) === 'nombre-reservado'),
     'una casa no toma el rótulo del correo del servicio ni sus dos firmas, se escriban como se escriban');
  ok(renombrarCasa('Servicio Zovilop de Torrecierzo') === null && renombrarCasa('coral de torrecierzo') === 'nombre-repetido'
     && renombrarCasa('Servicio Zovilop', 'sin-activar') === 'sin-activar',
     'uno que solo lo contiene, sí; y quién lo hace y el nombre de otra casa se dicen antes');
  ok(renombrarCasa('\u2800') === 'sin-nombre' && renombrarCasa('\u2800 \u2800') === 'sin-nombre',
     'y la casa sin nombre a la vista tampoco: el blanco del braille no es un nombre');
  ok(renombrar('Servicio Zovilop') === null, 'un comicio sí puede llamarse así: el correo no lleva su nombre');

  // Los archivos de un comicio, además, no se llaman como los de otro de su
  // casa: su nombre va sin puntuación, y sin lo que no es letra ni cifra.
  ok(comicioQueSeConfunde('Comisión-de-local', comicios) === 'Comisión de local'
     && comicioQueSeConfunde('¡Comisión de local!', comicios) === 'Comisión de local'
     && comicioQueSeConfunde('COMISIÓN DE LOCAL', comicios) === 'Comisión de local',
     'un comicio se confunde con otro de su casa si se llama igual o si su nombre da el mismo fichero');
  ok(comicioQueSeConfunde('🎊', [{ id: '1', nombre: '🎉' }]) === '🎉' && comicioQueSeConfunde('Comicio', [{ id: '1', nombre: '🎉' }]) === '🎉',
     'también sin letras ni cifras, que dejan el fichero en «comicio»');
  // El nombre vacío no choca con ninguno, tampoco con los que dan el fichero de
  // respaldo («comicio»), aunque sea el que daría él.
  ok(comicioQueSeConfunde('Comisión-de-local', comicios, '2') === '' && comicioQueSeConfunde('  ', comicios) === ''
     && comicioQueSeConfunde('  ', [{ id: '1', nombre: '🎉' }]) === '' && comicioQueSeConfunde('', [{ id: '1', nombre: 'Comicio' }]) === ''
     && comicioQueSeConfunde('Comisión de locales', comicios) === '',
     'el propio no cuenta, un nombre vacío no choca con ninguno (ni con «🎉» ni con «Comicio») y uno distinto tampoco');
  ok(motivoSinRenombrar(null, 'Comisión-de-local', comicios, '1', comicioQueSeConfunde) === 'nombre-repetido' && renombrar('Comisión-de-local') === null,
     'renombrar un comicio mide con esa vara; una casa, cuyo nombre no va en ningún fichero, solo con la suya');
  const confundidos = ['Asamblea general', 'Asamblea-general', 'asamblea general.', '🎉', 'Comicio', '¿?'];
  ok(confundidos.every((c, i) => confundidos.slice(0, i).every((a) =>
       (comicioEnFichero(a) === comicioEnFichero(c)) === !!comicioQueSeConfunde(c, [{ id: 'a', nombre: a }]))),
     'y se confunden justo los que darían el mismo fichero');

  // El largo, contado como se guarda: en una línea. Lo que el campo no deja
  // escribir (`zvLargo`) lo niega también el servicio a quien lo llame sin campo.
  const justo = 'x'.repeat(LARGO_DE_UN_NOMBRE);
  ok(renombrar(justo) === null && renombrar(justo + 'x') === 'nombre-largo', `un nombre cabe hasta los ${LARGO_DE_UN_NOMBRE} caracteres, y ni uno más`);
  ok(renombrar(`  ${justo}  \n `) === null && renombrar('Comisión  de  local' + ' '.repeat(LARGO_DE_UN_NOMBRE)) === 'nombre-repetido',
     'los blancos que no se guardan no cuentan para el largo, y un nombre que cabe sigue chocando con el de otro');

  ok(FASES.filter(ambitoDeclarable).join() === 'Programado,Registro,Verificación',
     'el ámbito se declara antes de la Publicación: después movería a alguien de una lista camino de sellarse');
  const restringido = ambito(['Cuerda de bajos']), todaLaCasa = ambito(null);
  // Las cuentas cotejadas de la casa, las únicas que caben como excepción.
  const cotejada = (n) => ['Ana', 'Berta', 'Marcos Belda'].includes(n);
  const declarar = (administra, fase, nuevo, vigente = todaLaCasa) => motivoSinDeclararAmbito(administra, fase, nuevo, cotejada, vigente);
  const enElRegistro = (nuevo, vigente) => declarar(null, 'Registro', nuevo, vigente);
  ok(enElRegistro(restringido) === null && declarar(null, 'Programado', todaLaCasa) === null,
     'lo declara el Anfitrión, con un ámbito que concierne a alguien');
  ok(declarar(null, null, restringido) === 'ajeno', 'no en un comicio que no es de su casa, o que no existe');
  ok(['Publicación', 'Votación', 'Clasificación'].every(f => declarar(null, f, restringido) === 'censo-publicado'),
     'ni con la Publicación ya abierta');
  ok(enElRegistro(ambito([' ', ''])) === 'sin-vinculos' && ambitoSinNadie(ambito([])) && !ambitoSinNadie(todaLaCasa),
     '«Solo estos vínculos» sin ninguno (tampoco con vínculos en blanco) no concierne a nadie; toda la casa, sí');
  ok(declarar('sin-alcance', null, { vinculos: [] }) === 'sin-alcance', 'y primero, quién');
  const limpio = ambitoLimpio(ambito([' Cuerda  de bajos', 'Cuerda de bajos', ''], ['Ana', '', 'Ana'], ['Berta', 'Berta']));
  ok(limpio.vinculos.join('|') === 'Cuerda de bajos' && limpio.incluidos.join() === 'Ana' && limpio.excluidos.join() === 'Berta',
     'el ámbito se guarda limpio: en una línea, sin huecos ni repeticiones');
  const deLaCasa = ['Biblioteca', 'Dirección musical'];
  ok(vinculosLimpios(['biblioteca', ' DIRECCION  musical '], deLaCasa).join('|') === 'Biblioteca|Dirección musical'
     && comoLoEscribeLaCasa('biblioteca', deLaCasa) === 'Biblioteca',
     'un vínculo con otras mayúsculas, tildes o blancos se guarda como lo escribe la casa: letra a letra no nombraría a nadie');
  ok(vinculosLimpios(['Cuerda de altos', 'cuerda de ALTOS'], deLaCasa).join('|') === 'Cuerda de altos'
     && ambitoLimpio(ambito(['biblioteca']), deLaCasa).vinculos.join() === 'Biblioteca',
     'y uno que la casa aún no tiene, escrito dos veces, queda en la primera grafía');
  const largo = ambito(['x'.repeat(5000)]);
  ok(vinculoDelAmbitoInadmisible(largo) === 'vinculo-largo' && enElRegistro(largo) === 'vinculo-largo' && enElRegistro(ambito(['x'.repeat(40)])) === null,
     'ni nombra un vínculo más largo que el de una persona: el cotejo lo topa, y el acta lo escribiría entero');
  ok(enElRegistro(ambito(['Socios', 'Toda la organización'])) === 'vinculo-reservado' && enElRegistro(ambito(['Refugio y rutas, Secretaría'])) === 'vinculo-reservado'
     && vinculoDelAmbitoInadmisible(ambito(['Toda la organización', 'x'.repeat(5000)])) === 'vinculo-largo',
     'ni uno que su acta leería como otra cosa, que no coteja nadie; el largo se dice antes');
  // Con un vínculo que la casa ya escribe, los dos actos que lo nombran.
  const alargado = 'Equipo de vestuario que lleva Identidad olvidada', otro = 'x'.repeat(alargado.length);
  const actos = (vinculo, deLaCasa) => [motivoSinDeclararAmbito(null, 'Registro', ambito([vinculo]), cotejada, todaLaCasa, deLaCasa),
    motivoSinCotejar(null, vinculo, false, deLaCasa)].join();
  ok(alargado.length > LARGO_DE_UN_VINCULO && actos(alargado, [alargado]) === ','
     && [actos(alargado, []), actos(otro, [alargado])].every(m => m === 'vinculo-largo,largo'),
     '  salvo el que la casa ya escribe, que un olvido pudo alargar: se declara y se coteja con él; otro igual de largo, no');

  // Con un vínculo: con toda la casa, meter a alguien no decide nada (abajo).
  const conExcepciones = (incluidos, excluidos) => ambito(['Cuerda de bajos'], incluidos, excluidos);
  const espacios = ambitoLimpio(conExcepciones(['Otra\nLínea'], ['  Marcos   Belda  ']));
  ok(espacios.excluidos.join() === 'Marcos Belda' && espacios.incluidos.join() === 'Otra Línea',
     'cada nombre de una excepción se guarda en una línea: con blancos de más no excluiría a nadie, y un salto partiría el acta');
  ok(enElRegistro(conExcepciones([], ['  Marcos Belda  '])) === null, 'así, «  Marcos Belda  » es Marcos Belda, que sí está en la casa');
  const inventada = conExcepciones(['Persona Inventada'], []);
  ok(enElRegistro(inventada) === 'excepcion-sin-cotejar' && enElRegistro(conExcepciones([], ['Identidad olvidada'])) === 'excepcion-sin-cotejar',
     'y no se mete ni se saca a quien no es una cuenta cotejada de la casa: el acta nombraría a quien no está en el censo');
  const firmado = conExcepciones([], ['Aurelio Fresneda']);
  ok(enElRegistro(firmado, firmado) === null && enElRegistro(conExcepciones([], ['Aurelio Fresneda', 'Berta']), firmado) === null,
     'una excepción ya firmada no se vuelve a juzgar: si la cuenta excluida pierde su cotejo, el ámbito se sigue declarando y la exclusión se conserva');
  ok(enElRegistro(conExcepciones(['Aurelio Fresneda'], []), firmado) === 'excepcion-sin-cotejar' && enElRegistro(firmado) === 'excepcion-sin-cotejar',
     'pero pasarla a la otra lista es añadirla, y se juzga, como en un comicio que no la tenía');
  ok(enElRegistro(conExcepciones(['Ana'], ['Ana'])) === 'excepcion-doble' && enElRegistro(conExcepciones(['Ana'], [' Ana '])) === 'excepcion-doble',
     'ni se pone a nadie dentro y fuera a la vez, escrito como se escriba');
  ok(declarar('sin-activar', 'Registro', inventada) === 'sin-activar' && declarar(null, 'Votación', inventada) === 'censo-publicado',
     'y se dice tras quién, cuándo y los vínculos, como lo demás del ámbito');
  ok(ambitoLimpio({ vinculos: null }).vinculos === null && vinculosLimpios(null) === null
     && ambitoLimpio({ vinculos: null }).incluidos.length === 0,
     'y toda la casa sigue siendo toda la casa, también la guardada sin excepciones');
  const todosYAna = ambitoLimpio(ambito(null, ['Ana'], ['Berta']));
  ok(todosYAna.vinculos === null && todosYAna.incluidos.length === 0 && todosYAna.excluidos.join() === 'Berta'
     && mismoAmbito(ambito(null, ['Ana']), todaLaCasa) && describeExcepciones(todosYAna) === describeExcepciones(ambito(null, [], ['Berta'])),
     'y con toda la casa, quien va «dentro pese al ámbito» se descarta, que ya está dentro: declararlo no firma nada; quien va fuera, se queda');
  // Declarar el ámbito que ya tenía no deja acta.
  const dos = ambito(['Cuerda de tenores', 'Cuerda de bajos'], ['Ana', 'Berta']);
  ok(mismoAmbito(dos, ambito(['Cuerda de bajos', ' Cuerda  de tenores', 'Cuerda de bajos'], ['Berta', 'Ana', ''])) && mismoAmbito(todaLaCasa, { vinculos: null }),
     'dos ámbitos son el mismo si conciernen a los mismos, en cualquier orden y con huecos o repeticiones');
  ok(!mismoAmbito(todaLaCasa, ambito([])) && !mismoAmbito(restringido, todaLaCasa)
     && !mismoAmbito(dos, { ...dos, excluidos: ['Ana'] }) && !mismoAmbito(dos, { ...dos, incluidos: ['Ana'] }),
     'y no lo son si cambia un vínculo o una excepción, ni «solo estos vínculos» sin ninguno frente a toda la casa');
}

console.log('\n— Qué hace falta para que nazca un comicio, o una casa —');
{
  const base = { administra: null, nombre: 'Asamblea de otoño', comicios: [{ id: '1', nombre: 'Asamblea general' }], calendario: null };
  const convocar = (cambio) => motivoSinConvocar({ ...base, ...cambio });
  ok(convocar({}) === null, 'convoca el Anfitrión, con nombre y calendario');
  ok(convocar({ administra: 'sin-activar', nombre: '' }) === 'sin-activar', 'primero, quién');
  ok(convocar({ nombre: '  ' }) === 'sin-nombre', 'sin nombre, no');
  ok(convocar({ nombre: 'ASAMBLEA GENERAL' }) === 'nombre-repetido', 'ni con el de otro comicio de la casa');
  ok(convocar({ nombre: 'Asamblea-general' }) === 'nombre-repetido', 'ni con uno cuyos documentos bajarían con los nombres de los suyos');
  ok(convocar({ nombre: 'x'.repeat(LARGO_DE_UN_NOMBRE + 1) }) === 'nombre-largo' && convocar({ nombre: 'x'.repeat(LARGO_DE_UN_NOMBRE) }) === null,
     `ni con uno de más de ${LARGO_DE_UN_NOMBRE} caracteres`);
  ok(convocar({ calendario: 'sin-calendario' }) === 'sin-calendario', 'ni sin un calendario que se pueda comprometer');
  ok(convocar({ calendario: 'calendario-lejano' }) === 'calendario-lejano', 'ni con uno que empiece más allá de los inicios que se convocan, y se dice así');

  // El calendario que se compromete, desde la hora en que nacería el comicio.
  const inicio = { fecha: '2030-03-10', huso: 'Europe/Madrid', diaDeCierre: 0 };
  const abre = limiteDe(crearCalendario(inicio), 'inicio');
  const convocable = calendarioConvocable(inicio, abre - 1);
  ok(JSON.stringify(convocable) === JSON.stringify(crearCalendario(inicio)) && motivoDelCalendario(convocable) === null,
     'se compromete el calendario de un inicio aún por delante, el mismo que daría la convocatoria');
  ok([null, { ...inicio, diaDeCierre: 3 }, { ...inicio, huso: 'Marte/Olimpo' }].every(i => calendarioConvocable(i, abre - 1) === 'sin-calendario'),
     '  y no hay ninguno sin elegir, con un día que no casa con el inicio o con una zona que no existe');
  ok(calendarioConvocable(inicio, abre) === 'sin-calendario' && motivoDelCalendario(calendarioConvocable(inicio, abre)) === 'sin-calendario',
     '  ni con el inicio ya alcanzado, como la propuesta del formulario que vence con él abierto');
  const doceSemanasAntes = abre - INICIOS_CONVOCABLES * 7 * DIA_MS;
  ok(typeof calendarioConvocable(inicio, doceSemanasAntes) === 'object' && calendarioConvocable(inicio, doceSemanasAntes - 1) === 'calendario-lejano',
     '  y lo hay hasta el horizonte de los inicios que se convocan, justo incluido; más allá, es lejano, y se dice así');

  const casa = { rol: 'Técnico', quien: 'Miguel Serrano', nombre: 'Club Alpino', casas: [{ id: '1', nombre: 'Ateneo de Valdebruma' }],
                 anfitrion: 'Olvido Ramos', personal: ['Dirección de Zovilop', 'Miguel Serrano'], calendario: null };
  const desplegar = (cambio) => motivoSinDesplegar({ ...casa, ...cambio });
  ok(desplegar({}) === null && desplegar({ rol: 'Propietario' }) === null, 'despliega una casa el Técnico, y la Dirección como reserva');
  ok(['Participante', 'Gestor', 'Anfitrión'].every(rol => desplegar({ rol }) === 'sin-alcance'), 'nunca alguien de una casa');
  ok(desplegar({ nombre: '' }) === 'sin-nombre' && desplegar({ nombre: 'ateneo de valdebruma' }) === 'nombre-repetido', 'con un nombre que no lleve otra casa');
  ok(['SERVICIO ZOVILOP', 'Dirección de Zovilop'].every(nombre => desplegar({ nombre }) === 'nombre-reservado'),
     'ni el del propio servicio, que rotula y firma con él');
  ok(desplegar({ nombre: 'x'.repeat(LARGO_DE_UN_NOMBRE + 1) }) === 'nombre-largo' && desplegar({ nombre: 'x'.repeat(LARGO_DE_UN_NOMBRE) }) === null,
     `y que quepa en ${LARGO_DE_UN_NOMBRE} caracteres, como el de un comicio`);
  ok(desplegar({ anfitrion: ' ' }) === 'sin-anfitrion', 'y con su Anfitrión: sin él nacería un cascarón en el que nadie podría entrar');
  const enes = (n) => 'n'.repeat(n), tope = LARGO_DE_UN_NOMBRE_COMPLETO;
  ok(desplegar({ anfitrion: enes(tope + 1) }) === 'anfitrion-largo'
     && [enes(tope), ` ${enes(tope / 2)}  \n ${enes(tope / 2 - 1)} `].every(anfitrion => desplegar({ anfitrion }) === null),
     `cuyo nombre quepa en ${tope} caracteres, contados en una línea: entra así en su cuenta y en el censo publicado`);
  ok(desplegar({ anfitrion: 'Dirección de Zovilop' + ' x'.repeat(tope) }) === 'anfitrion-largo',
     '  y se dice antes que las firmas reservadas, como el nombre de la casa antes que el repetido');
  ok(desplegar({ anfitrion: 'Identidad olvidada' }) === 'identidad-olvidada' && desplegar({ anfitrion: 'Dirección de Zovilop' }) === 'firma-del-servicio',
     'que no se llame como las bajas ni firme como el servicio');
  // Quien despliega emite el código del fundador: fundarla a su nombre sería
  // cotejarse a sí mismo y tener voto en una casa cliente.
  ok(['Miguel Serrano', '  miguel  SERRANÓ ', 'M\u0456guel Serrano', 'MigueI Serrano'].every(anfitrion => desplegar({ anfitrion }) === 'anfitrion-propio'),
     'ni a nombre de quien la despliega, escrito como se escriba: con una «i» cirílica, o una «I» por la «l»');
  const otra = { quien: 'Otra Técnica', personal: ['Otra Técnica'] };
  ok(desplegar({ ...otra, anfitrion: 'Miguel Serrano' }) === null,
     'el mismo nombre lo despliega otra persona del servicio, que sí lo coteja, si no es del personal');
  ok(['Miguel Serrano', 'MigueI  serrano'].every(anfitrion => desplegar({ ...otra, personal: [...otra.personal, 'Miguel Serrano'], anfitrion }) === 'anfitrion-del-servicio'),
     'y si lo es, no: gobernaría una casa cliente, escriba su nombre como lo escriba');
  ok(mismaPersona('María González', 'Maria Gonzalez') && mismaPersona('  maría  GONZÁLEZ ', 'María González')
     && mismaPersona('Miguel Serrano', 'MigueI Serrano') && !mismaPersona('María González', 'María Gómez') && !mismaPersona(' ', ''),
     'los nombramientos buscan a la persona con la misma vara: sin mayúsculas, tildes ni blancos de más, y nunca un nombre vacío');
  ok(desplegar({ anfitrion: 'Miguel Serrano', calendario: 'sin-calendario' }) === 'anfitrion-propio'
     && desplegar({ rol: 'Propietario', quien: 'Dirección de Zovilop', anfitrion: 'Dirección de Zovilop' }) === 'firma-del-servicio',
     'y se dice tras las firmas reservadas y antes del calendario');
  ok(desplegar({ calendario: 'sin-calendario' }) === 'sin-calendario', 'y con calendario, como al convocar');
  ok(desplegar({ calendario: 'calendario-lejano' }) === 'calendario-lejano', '  dentro de los inicios que se convocan, también como al convocar');

  // Las barras de lo que falta piden todos los motivos, uno por campo y en el
  // orden del formulario; el primero es el de `motivoSinDesplegar` y
  // `motivoSinConvocar`.
  const vinculoLargo = 'v'.repeat(LARGO_DE_UN_VINCULO + 1);
  const faltanAlDesplegar = (cambio) => motivosSinDesplegar({ ...casa, ...cambio }).join(), faltanAlConvocar = (cambio) => motivosSinConvocar({ ...base, ...cambio }).join();
  ok(faltanAlDesplegar({ nombre: 'ateneo de valdebruma', anfitrion: 'Miguel Serrano', vinculo: vinculoLargo, calendario: 'sin-calendario' })
       === 'nombre-repetido,anfitrion-propio,vinculo-largo,sin-calendario'
     && faltanAlDesplegar({ nombre: '', anfitrion: 'Identidad olvidada' }) === 'sin-nombre,identidad-olvidada' && faltanAlDesplegar({}) === '',
     'el despliegue da todo lo que falta, uno por campo: el nombre, el Anfitrión, su vínculo y el calendario');
  ok(faltanAlConvocar({ nombre: 'ASAMBLEA GENERAL', calendario: 'sin-calendario' }) === 'nombre-repetido,sin-calendario'
     && faltanAlConvocar({ administra: 'sin-activar', nombre: '' }) === 'sin-activar' && faltanAlConvocar({}) === '',
     'y la convocatoria igual; sin poder administrar, solo eso');

  ok(vinculoDelFundador('') === 'General' && vinculoDelFundador(undefined) === 'General' && vinculoDelFundador('  Junta \n directiva ') === 'Junta directiva',
     'el fundador entra con el vínculo que declara, en una línea, y sin él con «General», como cualquier alta');
  ok(desplegar({ vinculo: vinculoLargo }) === 'vinculo-largo' && desplegar({ vinculo: vinculoLargo.slice(1) }) === null && desplegar({ vinculo: '   ' }) === null,
     'y un vínculo que no cabe no se despliega; vacío vale, porque es «General»');
  ok(['Toda la organización', 'Junta, Secretaría'].every(vinculo => desplegar({ vinculo }) === 'vinculo-reservado'),
     'ni uno que el acta del ámbito leería como otra cosa');
  // El nombre del fundador es el único que se escribe a mano, y entra en la
  // lista de las excepciones de un ámbito: no lleva su coma ni sus marcas.
  ok(['Belda, Marcos', 'Marcos · fuera pese al ámbito: Belda'].every(anfitrion => desplegar({ anfitrion }) === 'anfitrion-con-signos')
     && desplegar({ anfitrion: 'Belda,Marcos' }) === null,
     'ni un fundador cuyo nombre lleve la coma que separa los de una excepción, o una de sus marcas');
  ok(desplegar({ vinculo: vinculoLargo, calendario: 'sin-calendario' }) === 'vinculo-largo', 'y se dice antes que el calendario, como lo demás que se escribe');
}

// El censo de un comicio, en `censo.ts`, y su congelación, en `congelacion.ts`:
// quién está, cuándo se escribe y quién tiene voto. De aquí salen el documento
// de Participantes, la puerta de las salas, el número público de cada persona y
// de cada contribución, y la participación que Referentes compara con el
// umbral.
console.log('\n— Quién está en el censo de un comicio —');
{
  const fila = (id, nombre, vinculo, extra = {}) => ({ id, nombre, vinculo, ...extra });
  const censo = [
    fila(1, 'Ana', 'Coro'), fila(2, 'Luis', 'Coro'), fila(3, 'Eva', 'Coro'), fila(4, 'Rosa', 'Coro'),
    fila(5, 'Pío', 'Cocina'), fila(6, 'Sin cuenta', 'Coro'),
    fila(7, IDENTIDAD_OLVIDADA, '—')
  ];
  const cuentas = { Ana: cuenta('Participante'), Luis: cuenta('Participante', 'CODIGO_EMITIDO'), Eva: cuenta('Participante', 'PENDIENTE'),
    Rosa: cuenta('Participante', 'RECHAZADA'), 'Pío': cuenta('Gestor') };
  const coro = ambito(['Coro']), cocina = ambito(['Cocina']);
  const nombres = (filas) => filas.map(u => u.nombre).join(', ');

  ok(nombres(censoVivo(censo, cuentas, coro)) === 'Ana, Luis',
     'sin congelar, las cuentas cotejadas de su ámbito, la activada y la que espera a su titular con el código emitido: ni el alta sin mirar, ni la declinada, ni una fila sin cuenta');
  ok(nombres(censoVivo(censo, cuentas, ambito(null))) === 'Ana, Luis, Pío',
     'y en uno de toda la casa entran todos los cotejados, el Gestor también, pero no la fila de quien se fue, que no tiene cuenta');

  const congeladas = [{ fila: 1, vinculo: 'Coro', numero: 2 }, { fila: 2, vinculo: 'Coro', numero: 1 }];
  ok(nombres(censoCongelado(censo, congeladas)) === 'Ana, Luis',
     'con el censo congelado, son sus filas: cotejar después a Eva no la mete');
  const tachada = censo.map(u => u.id === 2 ? fila(2, IDENTIDAD_OLVIDADA, '—') : u);
  ok(nombres(censoCongelado(tachada, congeladas)) === `Ana, ${IDENTIDAD_OLVIDADA}`,
     'y sus filas tal como están hoy: la de quien se fue después, sin su nombre');
  const corregido = censo.map(u => u.id === 1 ? { ...u, vinculo: 'Corregido después' } : u);
  const conVinculos = censoCongelado(corregido, [{ fila: 1, vinculo: 'El de entonces', numero: 2 }, { fila: 2, vinculo: 'Coro', numero: 1 }]);
  ok(conVinculos.find(u => u.id === 1)?.vinculo === 'El de entonces' && conVinculos.find(u => u.id === 2) === corregido[1],
     'y cada fila con el vínculo que tenía al congelarse, no con el corregido después; la que no cambió, la misma');
  ok(censoCongelado(tachada, [{ fila: 2, vinculo: '', numero: 1 }]).find(u => u.id === 2)?.vinculo === '—',
     'salvo la de quien ejerció el olvido, que se queda sin vínculo');
  ok(censoCongelado(censo, [{ fila: 99, vinculo: 'Coro', numero: 1 }]).length === 0,
     'y una fila congelada que la casa ya no tiene no se inventa');

  const numeradas = censoNumerado([{ fila: 1, nombre: 'Ana' }, { fila: 2, nombre: 'Luis' }, { fila: 3, nombre: 'Eva' }], congeladas);
  ok(JSON.stringify(numeradas) === JSON.stringify([{ id: 1, fila: 2, nombre: 'Luis' }, { id: 2, fila: 1, nombre: 'Ana' }]),
     'el censo numerado da cada fila congelada con su número, por él, y ninguna más');

  const enLaCola = fila(8, 'Noa', '', { vinculoDeclarado: ' cocina ' });
  ok(vinculoAlCotejarse(enLaCola, ['Coro', 'Cocina']) === 'Cocina' && vinculoAlCotejarse(enLaCola, ['Coro']) === 'cocina'
     && vinculoAlCotejarse({ ...enLaCola, vinculo: 'Coro' }, ['Cocina']) === 'Coro',
     'el vínculo que daría el cotejo: el declarado como lo escribe la casa, o tal cual si no lo tiene; el ya cotejado, si lo hay');
  ok(entraAlCotejarse(enLaCola, cocina, ['Cocina']) && !entraAlCotejarse(enLaCola, cocina, [])
     && !entraAlCotejarse(enLaCola, { ...cocina, excluidos: ['Noa'] }, ['Cocina'])
     && entraAlCotejarse(enLaCola, { ...coro, incluidos: ['Noa'] }, ['Cocina']),
     'y con él entraría o no en un ámbito, con sus excepciones, que mandan sobre el vínculo');
  ok(fueraAlCotejarse(enLaCola, cocina, ['Cocina']) === null
     && JSON.stringify(fueraAlCotejarse(enLaCola, coro, ['Cocina'])) === JSON.stringify({ porque: 'ambito', vinculo: 'Cocina', vinculos: ['Coro'] })
     && JSON.stringify(fueraAlCotejarse(enLaCola, { ...cocina, excluidos: ['Noa'] }, ['Cocina'])) === JSON.stringify({ porque: 'por-nombre' }),
     'si no entraría, se le prevé por qué: su nombre, o el vínculo que le daría el cotejo frente a los del ámbito');
  ok(fueraAlCotejarse({ ...enLaCola, vinculoDeclarado: '' }, coro, ['Cocina']) === null,
     'y sin vínculo que darle no se le prevé nada');
}

console.log('\n— La congelación numera el censo y la lista, y lo que numera se lee —');
{
  const censo = [
    { id: 4, nombre: 'Zoe', vinculo: 'Coro' }, { id: 1, nombre: 'Ana', vinculo: 'Junta' }, { id: 9, nombre: 'Íñigo', vinculo: '' },
    { id: 2, nombre: 'Luis', vinculo: 'Coro' }, { id: 7, nombre: 'Marta', vinculo: 'Cuerda' }
  ];
  const lista = [
    vigente('11', 'Zanjar el debate del local.', 'Zoe', 1),
    vigente('12', 'Abrir los sábados.', 'Ana', 2),
    vigente('13', 'Íñigo propone un coro infantil.', 'Luis', 3),
    vigente('14', 'Montar una biblioteca.', 'Marta', 4)
  ];
  const CIFRAS = { ratio: 3, umbral: 50 };
  const c = congelar(censo, lista, CIFRAS, SEMILLA);

  // Se compara con la regla escrita a mano, con las piezas del núcleo (README,
  // «El sorteo, paso a paso»): se ordena, se sella, se siembra y se baraja.
  const porNombre = [...censo].sort((a, b) => ordenReproducible(a.nombre, b.nombre));
  const semillaCenso = semillaDeHuella(sha256(documentoDelCenso(porNombre.map((u, i) => ({ numero: i + 1, nombre: u.nombre, vinculo: u.vinculo })))));
  const censoAMano = numerarPorBarajado(porNombre, barajarConSemilla(porNombre.length, semillaCenso), (u, numero) => ({ fila: u.id, vinculo: u.vinculo, numero }));
  ok(JSON.stringify(c.censo) === JSON.stringify(censoAMano) && c.censo.map(f => f.numero).join() === '1,2,3,4,5',
     'el censo se ordena por nombre, la huella de ese documento lo baraja, y cada fila lleva su vínculo y su número');
  const numeradoAMano = documentoDelCenso(censoAMano.map(f => ({ numero: f.numero, nombre: censo.find(u => u.id === f.fila).nombre, vinculo: f.vinculo })));
  ok(c.huellas.censo === sha256(numeradoAMano) && numeradoAMano.split('\n')[0] === '"ID","Nombre y apellidos","Vínculo"',
     'y la huella que se publica es la del censo numerado, no la del alfabético que lo siembra');
  const porHoja = [...lista].sort((a, b) => a.hoja < b.hoja ? -1 : 1);
  const huellaLista = sha256(listaCongeladaDe(porHoja.map(p => p.hoja)));
  ok(listaDeHojas(lista) === listaCongeladaDe(porHoja.map(p => p.hoja)) && !/Zoe|Ana|Luis|Marta|Zanjar|Abrir|Íñigo|Montar/.test(listaDeHojas(lista)),
     'la lista de hojas lleva de cada contribución su hoja, y ni lo que dice ni quién la firma');
  ok(c.huellas.lista === huellaLista
     && JSON.stringify(c.contribuciones) === JSON.stringify(Object.fromEntries(numerarPorBarajado(porHoja, barajadoDeLaLista(porHoja.length, SEMILLA, huellaLista), (p, n) => [p.id, n]))),
     'la lista se ordena por hoja: su huella es el compromiso, y con la semilla del comicio da el número de cada contribución');
  const otraVez = congelar(censo, lista, CIFRAS, 'f'.repeat(64));
  ok(JSON.stringify([otraVez.huellas, otraVez.censo]) === JSON.stringify([c.huellas, c.censo])
     && [1, 2, 3, 4, 5, 6].some(d => JSON.stringify(congelar(censo, lista, CIFRAS, String(d).repeat(64)).contribuciones) !== JSON.stringify(c.contribuciones)),
     '  otra semilla no cambia las huellas ni el censo, pero sí los números: de la huella sola no se deducen');
  ok(c.candidatos === 4 && c.encuentros === 15,
     'con la cadencia del sorteo: las contribuciones vigentes, y el censo por el techo de votos');
  ok(c.ratio === 3 && c.umbral === 50 && congelar(censo, lista, { ratio: 20, umbral: 60 }, SEMILLA).encuentros === 5 * 3,
     'y las cifras que quedan fijadas, la ratio y el umbral: con una ratio de 20, el techo es el reparto de quien firma (3), no la ratio');
  ok(congelar(censo, [...lista.slice(0, 3), { id: '14', firmada: 4, hoja: lista[3].hoja, estado: 'retirada' }], CIFRAS, SEMILLA).candidatos === 3,
     '  una retirada no es candidata');
  const vacia = congelar([], [], { ratio: 0, umbral: 50 }, SEMILLA);
  ok(vacia.censo.length === 0 && Object.keys(vacia.contribuciones).length === 0 && vacia.candidatos === 0 && vacia.encuentros === 0,
     'y sin nadie ni nada, una congelación vacía, con las huellas de dos documentos vacíos');
  ok(JSON.stringify(congelar([...censo].reverse(), [...lista].reverse(), CIFRAS, SEMILLA)) === JSON.stringify(c),
     'el orden en que llegan las filas no la cambia');

  const numerada = listaNumerada(lista, c);
  ok(numerada.map(x => x.numero).join() === '1,2,3,4' && numerada.every(x => c.contribuciones[x.contribucion.id] === x.numero),
     'la lista numerada va por el número de cada contribución, el de la congelación');
  ok(listaNumerada(lista.slice(1), c).map(x => x.numero).join() === numerada.filter(x => x.contribucion.id !== '11').map(x => x.numero).join(),
     'y una que falte deja su número sin usar');

  const azar = azarSembrado(2026);
  let fallos = 0, tocadas = 0;
  for (let vuelta = 1; vuelta <= 300; vuelta++) {
    const n = 1 + Math.floor(azar() * 14);
    const original = Array.from({ length: n }, (_, i) => vigente(String(i + 1), String.fromCharCode(97 + Math.floor(azar() * 26)) + i, 'Ana', i));
    const escrita = congelar([], original, { ratio: 5, umbral: 50 }, SEMILLA);
    // Con un olvido, unas pierden un nombre y otras se retiran: ninguna se
    // mueve.
    const cambiada = barajarConSemilla(n, vuelta * 7919).map(i => original[i - 1])
      .map(p => { const suerte = azar();
        if (suerte < 0.3) { const { sal: _s, ...sinLaSal } = p; return { ...sinLaSal, texto: String.fromCharCode(97 + Math.floor(azar() * 26)) + 'x' }; }
        return suerte < 0.45 ? { id: p.id, firmada: p.firmada, hoja: p.hoja, estado: 'retirada' } : p; });
    const copia = [...cambiada];
    if (sha256(listaDeHojas(cambiada)) !== escrita.huellas.lista) fallos++;
    if (listaNumerada(cambiada, escrita).some(x => x.numero !== escrita.contribuciones[x.contribucion.id])) fallos++;
    if (cambiada.some((x, i) => x !== copia[i])) tocadas++;
  }
  ok(fallos === 0, `en 300 listas al azar, con textos cambiados, contribuciones retiradas y en otro orden, cada una conserva su número y la lista su huella (fallan ${fallos})`);
  ok(tocadas === 0, 'y la lista de partida no se toca');
}

console.log('\n— Cuándo se congela un comicio, y quién tiene voto —');
{
  const censo = [{ id: 1, nombre: 'Ana', vinculo: '' }, { id: 2, nombre: 'Luis', vinculo: '' }];
  let calculada = 0;
  const escrita = congelar(censo, [], { ratio: 20, umbral: 50 }, SEMILLA);
  const laDeHoy = () => { calculada++; return escrita; };
  const tras = Object.fromEntries(FASES.map(f => [f, congelacionTras(f, null, laDeHoy)]));
  ok(FASES.every(f => conListaCongelada(f) ? tras[f] === escrita : tras[f] === undefined),
     'se congela al abrirse la Votación, con la que rige entonces, y no antes: ' + FASES.filter(f => tras[f]).join(', '));
  calculada = 0;
  ok(congelacionTras('Clasificación', escrita, laDeHoy) === undefined && calculada === 0,
     'ya escrita no se vuelve a escribir, ni se recalcula: quien se coteja después no entra');
  const rigen = [null, escrita].map(fijadas => Object.values(cifrasQueRigen(fijadas, { votosPorParticipante: 15, umbralParticipacion: 40 })).join('/'));
  ok(rigen.join() === '15/40,20/50', `hasta entonces rigen la ratio y el umbral de la configuración, y después, los que fijó: ${rigen.join(' y ')}`);
  ok(congelacionTras('Publicación', escrita, laDeHoy) === null && calculada === 0,
     'y un viaje de la DEMO a antes de la Votación la suelta: entonces aún no se había publicado');

  // Eva declaró «Junta», y la cotejaron con «Coro».
  const eva = { id: 3, nombre: 'Eva', vinculo: 'Coro', vinculoDeclarado: 'Junta' }, todos = ambito(null), junta = ambito(['Junta']);
  ok(motivoFueraDelCenso('Eva', eva, todos, escrita.censo).porque === 'censo-fijado',
     'con un ámbito que la incluye y el censo congelado sin ella, no es cosa del ámbito');
  ok(JSON.stringify(motivoFueraDelCenso('Eva', eva, junta, escrita.censo)) === JSON.stringify({ porque: 'ambito', vinculo: 'Coro', vinculos: ['Junta'] })
     && JSON.stringify(motivoFueraDelCenso('Eva', eva, { ...todos, excluidos: ['Eva'] }, escrita.censo)) === JSON.stringify({ porque: 'por-nombre' }),
     'con un ámbito que no la incluye es el ámbito: por su vínculo, el cotejado, con los que incluye, o por su nombre');
  ok(motivoFueraDelCenso('Eva', eva, { ...junta, excluidos: ['Eva'] }, escrita.censo).porque === 'por-nombre',
     'y si son las dos cosas, su nombre, que manda sobre el vínculo');
  ok(motivoFueraDelCenso('Eva', eva, todos, undefined).porque === 'ambito' && motivoFueraDelCenso('Eva', undefined, todos, escrita.censo).porque === 'ambito',
     'y sin censo congelado o sin fila, es el ámbito');

  const filas = [
    { id: 1, nombre: 'Ana', vinculo: '' }, { id: 2, nombre: 'Luis', vinculo: '' }, { id: 3, nombre: 'Eva', vinculo: '' },
    { id: 4, nombre: 'Teo', vinculo: '' }, { id: 5, nombre: IDENTIDAD_OLVIDADA, vinculo: '—' }, { id: 6, nombre: 'Rosa', vinculo: '' }
  ];
  const cuentas = { Ana: cuenta('Participante'), Luis: cuenta('Gestor'), Eva: cuenta('Participante', 'CODIGO_EMITIDO'), Teo: cuenta('Técnico'), Rosa: cuenta('Participante') };
  const hora = Date.parse('2026-05-01T10:00:00Z');
  const libro = [
    { n: 1, duelo: 1, fechada: hora, votante: 'Ana', tipo: 'emparejamiento', contendientes: ['3', '7'] },
    { n: 2, duelo: 1, fechada: hora, votante: 'Ana', tipo: 'voto', gana: '3' },
    { n: 3, duelo: 3, fechada: hora, votante: 'Rosa', tipo: 'emparejamiento', contendientes: ['1', '2'] },
    { n: 4, duelo: 4, fechada: hora, votante: 'Teo', tipo: 'voto', gana: '1' },
    { n: 5, duelo: 5, fechada: hora, tipo: 'anulado', fila: 5 }
  ];
  ok(tieneVoto(cuentas.Ana, false) && tieneVoto(cuentas.Luis, false) && tieneVoto(cuenta('Anfitrión'), false),
     'tiene voto la cuenta activada de un rol de la casa: Participante, Gestor o Anfitrión');
  ok(!tieneVoto(cuentas.Eva, false) && !tieneVoto(cuenta('Participante', 'PENDIENTE'), false),
     'no la que espera a su titular con el código emitido, ni un alta sin cotejar');
  ok(!tieneVoto(cuentas.Teo, true) && !tieneVoto(cuenta('Propietario'), true),
     'ni el Técnico, aunque sea socio de la casa, ni la Dirección: son del servicio');
  ok(!tieneVoto(cuentas.Ana, true),
     'ni quien es Técnico en otra casa, aunque en esta sea Participante con la cuenta activada');
  const olvidada = filas.find(f => f.nombre === IDENTIDAD_OLVIDADA);
  ok(!!olvidada && !Object.hasOwn(cuentas, olvidada.nombre) && !tieneVoto(cuentas[olvidada.nombre], false),
     'ni la fila que deja un olvido, que no tiene cuenta');
  ok(ocupaAsiento(cuentas.Ana, false) && ocupaAsiento(cuentas.Eva, false),
     'ocupa un asiento de la factura quien figura en el censo con su cuenta, la haya activado o no');
  ok(!ocupaAsiento(cuentas.Teo, true) && !ocupaAsiento(cuentas.Ana, true) && !ocupaAsiento(cuentas[olvidada.nombre], false),
     'salvo quien es del servicio, aquí o en otra casa, como en el voto, y la fila que deja un olvido, sin cuenta');
  const p = participacionEnVivo(filas, cuentas, libro, nombre => nombre === 'Teo');
  ok(p.conVoto.join() === '1,2,6',
     'en el comicio cuentan con voto esas mismas: la Participante, el Gestor y Rosa; no Eva, ni el Técnico, ni la fila sin nombre');
  ok(p.votaron.join() === '1',
     'y votó quien tiene un voto suyo en el libro: no quien solo tuvo delante un duelo, ni el Técnico, ni una fila anulada');
  ok(p.votaron.every(f => p.conVoto.includes(f)), 'y quien votó es siempre alguien con voto');
  ok(participacionEnVivo(filas, cuentas, libro, nombre => nombre === 'Teo' || nombre === 'Rosa').conVoto.join() === '1,2',
     'y quien es del servicio en otra casa tampoco cuenta con voto en esta');

  const enVivo = { congelacion: null }, fijado = (...suyas) => ({ congelacion: { censo: suyas.map(fila => ({ fila })) } });
  ok(enUnCensoPublicado(7, [enVivo, fijado(3), fijado(3, 7)]) && ![[], [enVivo], [enVivo, fijado(3)]].some(c => enUnCensoPublicado(7, c)),
     'una fila figura en un censo publicado si lo fijó con ella cualquiera de los comicios de la casa');

  const alCierre = { conVoto: [1, 2, 6], votaron: [1, 6] };
  const despues = [
    { id: 1, nombre: 'Ana', vinculo: '' }, { id: 2, nombre: 'Luis', vinculo: '' },
    { id: 6, nombre: IDENTIDAD_OLVIDADA, vinculo: '—' }, { id: 8, nombre: 'Nuevo', vinculo: '' }
  ];
  const q = participacionAlCierre(alCierre, despues);
  ok(q.conVoto.join() === '1,2' && q.votaron.join() === '1',
     'al cierre, la cifra liquidada menos las filas que el olvido se llevó después, con su voto');
  ok(!q.conVoto.includes(8), 'y nadie que se active después entra en ella: ya no pudo votar');
  const sinBajas = participacionAlCierre(alCierre, filas);
  ok(sinBajas.conVoto.join() === '1,2,6' && sinBajas.votaron.join() === '1,6',
     'sin bajas, la liquidada tal cual, aunque las cuentas hayan cambiado desde entonces');
}

// El reloj de cada comicio (`reloj.ts`), con instantes escritos: con él se
// decide y se fecha todo acto con plazo. Se afirma lo que promete, no su
// fórmula: lo fechado no retrocede, lo hecho no se deshace con el día de la
// DEMO y lo escrito arrastra a lo que sigue.
console.log('\n— El reloj de cada comicio —');
{
  const HORA = Date.UTC(2026, 2, 10, 11, 0, 0);
  const MIN = 60_000, DIA = 86_400_000;
  const local = (t) => { const d = new Date(t); return [d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]; };
  ok(presenteDeLaDemo(HORA, null) === HORA, 'con el día sin mover, el presente de la DEMO es la hora real');
  const tres = presenteDeLaDemo(HORA, 3), atras = presenteDeLaDemo(HORA, -2);
  ok(local(tres)[3] === local(HORA)[3] && local(tres)[4] === local(HORA)[4] && Math.abs(tres - HORA - 3 * DIA) <= 3_600_000
     && local(atras)[3] === local(HORA)[3] && Math.abs(HORA - atras - 2 * DIA) <= 3_600_000,
     'movido, la misma hora local tantos días después, o antes: sin tocar la hora del acto');

  // Lo que no retrocede: el registro y el correo.
  const filas = [{ fechada: HORA - 5 * MIN }, { fechada: HORA + 7 * MIN }, { fechada: HORA - MIN }];
  ok(trasLoEscrito(HORA, []) === HORA && trasLoEscrito(HORA + DIA, filas) === HORA + DIA,
     'tras un documento vacío, o que va por detrás, la hora de la DEMO');
  ok(trasLoEscrito(HORA, filas) === HORA + 7 * MIN + 1,
     'tras uno que va por delante (el día se movió atrás), justo después de lo último que lleva, aunque no sea su última fila');

  const adelantada = { fechada: HORA + DIA, escrita: HORA };
  ok(enCurso(HORA, HORA, undefined) === HORA && enCurso(HORA, HORA, { fechada: HORA + DIA }) === HORA,
     'sin libro, o con una fila sembrada (sin hora real), corre con la DEMO');
  ok(enCurso(HORA, HORA + 10 * MIN, adelantada) === HORA + DIA + 10 * MIN,
     'tras una fila escrita con el día adelantado, la suya más el tiempo real que ha pasado: el comicio sigue por delante al volver');
  ok(enCurso(HORA - 7 * DIA, HORA + 3 * DIA, { fechada: HORA - DIA, escrita: HORA }) === HORA + 2 * DIA,
     'y tras una escrita con el día atrasado, también, aunque no vaya por delante de la hora real: la siguiente irá detrás de ella');
  ok(enCurso(HORA + 2 * DIA, HORA + 10 * MIN, adelantada) === HORA + 2 * DIA, 'y la DEMO, si va más lejos');

  const limites = ['2026-03-01T11:00:00Z', '2026-03-08T11:00:00Z', '2026-03-15T11:00:00Z', '2026-03-22T11:00:00Z', '2026-03-29T11:00:00Z'];
  const en = limites.map(l => Date.parse(l));
  const suelos = (mas) => ({ calendario: { limites }, concluido: false, yaVota: false, yaFirma: false, firmaLaCasa: -Infinity, ...mas });
  const antes = en[0] - DIA;
  ok(instanteEnElCalendario(antes, suelos()) === antes, 'sin nada hecho, el que corre');
  ok(instanteEnElCalendario(antes, suelos({ yaFirma: true })) === en[2]
     && instanteEnElCalendario(antes, suelos({ yaFirma: true, yaVota: true })) === en[3]
     && instanteEnElCalendario(antes, suelos({ yaFirma: true, yaVota: true, concluido: true })) === en[4],
     'con una firma no baja de su Publicación; con un duelo, de su Votación; concluido, de su cierre: el viaje atrás no los reabre');
  // Lo que admite cada fase se firma en el registro de la casa, que no
  // retrocede: la siguiente acta va detrás de la última.
  const conLaCasaEn = (t) => instanteEnElCalendario(antes, suelos({ firmaLaCasa: t }));
  ok(en.slice(1).every(limite => conLaCasaEn(limite) === limite && conLaCasaEn(limite + DIA) === limite),
     'ni de ninguna frontera que deje atrás la siguiente acta de su casa: lo que cupiera se firmaría fuera de su plazo');
  ok(en.slice(1).every((limite, i) => conLaCasaEn(limite - 1) === (i ? en[i] : antes)), 'un milisegundo antes de cada una, de la anterior');
  ok(conLaCasaEn(en[0] + DIA) === antes, 'con un acta del Registro sí vuelve a su víspera: lo que cabe en ella cabe también en él');
  const dentro = en[3] + DIA;
  ok(instanteEnElCalendario(dentro, suelos({ yaFirma: true, yaVota: true, firmaLaCasa: dentro - MIN })) === dentro,
     'y un suelo no detiene al que corre por delante de él');

  ok(horaDeNacimiento(HORA, []) === HORA && horaDeNacimiento(HORA, [HORA - DIA]) === HORA
     && horaDeNacimiento(HORA, [HORA + DIA, HORA - DIA]) === HORA + DIA + 1,
     'un comicio nace a su hora, y nunca antes que otro ya nacido en su casa, que lo haría pasar por antiguo');
}

// Las puertas que el servicio pregunta antes de cada acto: quién participa y en
// qué sala, qué le ofrece el modo participación a un cargo, quién entra en un
// comicio, quién visita una casa, quién cambia el marco y quién guarda una
// configuración. Decide cada módulo, con los hechos que reúne la fachada
// (`motivoSinParticipar`, `salaDeLaFase`, `ofertaDelModo` y `motivoSinVisitar`,
// en `roles.ts`; `entraEnElComicio`, en `comicios.ts`; `motivoSinMarco` y
// `motivoSinConfigurar`, en `reglas.ts`).
console.log('\n— Quién participa y dónde, qué ofrece el modo, quién entra, quién visita, quién cambia el marco y quién configura —');
{
  const participar = (cambios) => motivoSinParticipar({ haySesion: true, puedeParticipar: true, delPersonal: false, fueraDelCenso: false, alta: 'VERIFICADA', ...cambios });
  ok(participar({}) === null, 'participa quien tiene sesión, alcance, está en el censo y tiene la cuenta activada');
  ok(participar({ haySesion: false, puedeParticipar: false, fueraDelCenso: true, alta: null }) === 'sin-sesion',
     '  sin sesión, lo primero, aunque falte todo lo demás');
  ok(participar({ puedeParticipar: false }) === 'sin-alcance' && participar({ delPersonal: true }) === 'sin-alcance',
     '  un puesto que no participa, o alguien del servicio entre por la puerta que entre, no tiene alcance');
  ok(participar({ fueraDelCenso: true, alta: 'PENDIENTE' }) === 'fuera-del-censo',
     '  fuera del censo va antes que la activación, que no abriría ninguna sala');
  ok(['PENDIENTE', 'CODIGO_EMITIDO', 'RECHAZADA', null].every((alta) => participar({ alta }) === 'sin-verificar'),
     '  y sin la cuenta activada, en cualquier otro paso del alta o sin cuenta, no participa');

  const sala = (cambios) => salaDeLaFase({ motivo: null, conCodigo: false, leeResultados: true, fase: 'Votación', firmada: false, cabeFirma: false, juzga: true, ...cambios });
  ok(sala({}) === 'votar' && sala({ fase: 'Publicación', cabeFirma: true }) === 'publicar' && sala({ fase: 'Publicación', firmada: true }) === 'publicar'
     && sala({ fase: 'Clasificación' }) === 'referentes' && sala({ fase: 'Verificación', juzga: false }) === null,
     'cada fase abre su sala: la de publicación, la de votación o los Referentes; antes, ninguna');
  ok(sala({ juzga: false }) === null && sala({ fase: 'Publicación' }) === null,
     '  y no a quien no le queda un duelo que juzgar, ni a quien ya no le cabe la firma');
  ok(sala({ motivo: 'sin-verificar' }) === null && sala({ motivo: 'sin-verificar', conCodigo: true }) === 'votar',
     '  sin la cuenta activada, solo con el código en la mano, que activa la sala');
  ok(sala({ fase: 'Clasificación', motivo: 'sin-verificar' }) === 'referentes' && sala({ fase: 'Clasificación', leeResultados: false }) === null,
     '  y los Referentes, a quien su casa deja leerlos');
  ok(['sin-sesion', 'sin-alcance', 'fuera-del-censo'].every((motivo) => sala({ motivo }) === null && sala({ motivo, fase: 'Clasificación' }) === null),
     '  a quien no participa, ninguna');
  const acto = (cambios) => actoPendiente({ motivo: null, firmada: false, cabeFirma: false, juzga: false, sinFirmar: false, ...cambios });
  ok(acto({ cabeFirma: true }) === 'firmar' && acto({ cabeFirma: true, firmada: true }) === null && acto({ cabeFirma: true, firmada: true, sinFirmar: true }) === 'firmar'
     && acto({ juzga: true }) === 'juzgar' && acto({ juzga: true, motivo: 'sin-verificar' }) === null,
     'y el acto que le pide es firmar, también los cambios de lo ya firmado, o juzgar; a quien no participa, ninguno');

  ok(['Gestor', 'Anfitrión'].every(tieneModoParticipacion) && !['Participante', 'Técnico', 'Propietario', null].some(tieneModoParticipacion),
     'el modo participación lo tienen el Gestor y el Anfitrión, que votan en la casa que gobiernan, y nadie más');
  const ofrece = (cambios) => ofertaDelModo({ fueraDelCenso: false, fase: 'Votación', caducados: false, sinVotacion: false, porJuzgar: true, juzga: true,
    firmada: false, cabeFirma: false, sinVerificar: false, ...cambios });
  ok(ofrece({}) === 'votar' && ofrece({ fase: 'Publicación', cabeFirma: true }) === 'firmar'
     && ofrece({ fase: 'Publicación', cabeFirma: true, firmada: true }) === 'editar' && ofrece({ fase: 'Registro' }) === 'esperar',
     'el modo ofrece votar en la Votación, firmar o editar en la Publicación y esperar antes');
  ok(ofrece({ fueraDelCenso: true, sinVerificar: true }) === 'fuera-del-censo',
     '  fuera del censo, eso antes que nada');
  ok(ofrece({ fase: 'Clasificación' }) === 'consultar' && ofrece({ fase: 'Clasificación', caducados: true }) === 'nada',
     '  concluido, consultar los resultados, o nada si sus documentos ya no se publican');
  ok(ofrece({ sinVotacion: true }) === 'sin-votacion' && ofrece({ porJuzgar: false }) === 'todo-juzgado' && ofrece({ juzga: false }) === 'voto-que-no-cabe',
     '  en la Votación dice por qué no vota: no llega a votarse, ya lo juzgó todo o no le cabe ningún duelo');
  ok(ofrece({ fase: 'Publicación' }) === 'firma-que-no-cabe' && ofrece({ fase: 'Publicación', firmada: true }) === 'firmada',
     '  con la sala de publicación sin sitio para su firma, si ya firmó o no le cabe');
  ok(ofrece({ sinVerificar: true }) === 'activar' && ofrece({ sinVerificar: true, juzga: false }) === 'voto-que-no-cabe',
     '  y sin la cuenta activada, activarla, salvo que la sala ya diga otra cosa');

  ok(['Participante', 'Gestor', 'Anfitrión', 'Técnico'].every((puesto) => entraEnElComicio(puesto, true))
     && !entraEnElComicio('Propietario', true) && !entraEnElComicio(null, true),
     'en un comicio de su casa entra cualquiera de ella, y el Técnico en los de la que visita; la Dirección, en ninguno');
  ok(!['Participante', 'Gestor', 'Anfitrión', 'Técnico', 'Propietario', null].some((puesto) => entraEnElComicio(puesto, false)),
     '  y en los de otra casa, nadie');
  const visitar = (cambios) => motivoSinVisitar({ puesto: 'Técnico', existe: true, seQueda: false, motivo: 'Revisar el calendario', ...cambios });
  ok(visitar({}) === null, 'el Técnico abre una visita a un comicio que existe, diciendo por qué');
  ok(['Participante', 'Gestor', 'Anfitrión', 'Propietario', null].every((puesto) => visitar({ puesto }) === 'sin-alcance'), '  nadie más visita');
  ok(visitar({ existe: false, motivo: '' }) === 'comicio-inexistente', '  ni a un comicio que no existe');
  ok(visitar({ motivo: '   ' }) === 'sin-motivo' && visitar({ motivo: 'x'.repeat(500) }) === 'motivo-largo', '  la que abre dice por qué, en un motivo breve');
  ok(visitar({ seQueda: true, motivo: '' }) === null, '  y volver al comicio que ya visita, o pasar a otro de la casa, no abre otra ni pide motivo');

  ok(motivoSinMarco(false, MARCO_POR_DEFECTO, {}) === 'sin-rol' && motivoSinMarco(true, MARCO_POR_DEFECTO, {}) === null,
     'el marco lo cambia solo la Dirección');
  ok(motivoSinMarco(true, MARCO_POR_DEFECTO, { votosMin: 30, votosMax: 10 }) === 'incoherente',
     '  y lo que queda ha de ser coherente: un rango invertido no cabe');

  ok(motivoSinConfigurar(true, true) === null && motivoSinConfigurar(false, true) === 'sin-alcance'
     && motivoSinConfigurar(true, false) === 'fuera-del-marco' && motivoSinConfigurar(false, false) === 'sin-alcance',
     'la configuración la guarda su Anfitrión con la cuenta activada, y dentro del marco; sin alcance, eso primero');
}

fin();
