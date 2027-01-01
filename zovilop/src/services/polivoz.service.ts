// El servicio de la aplicación: la fachada que leen todas las pantallas.
//
// Guarda el estado en señales y lo conserva en la pestaña, en tres capas: lo
// que tendría un servidor (el marco, las casas y los comicios, cada uno entero
// y bajo su identificador), la sesión, que dice en qué comicio está, y el reloj
// de la DEMO. Lo que se deriva de un comicio (su censo, sus documentos, sus
// huellas) se calcula con su identificador, sea o no el de la sesión. Las tres
// capas van en esta clase, y `compila` vigila que lo del servidor no toque la
// sesión ni lo que guarda la pestaña.
//
// Cada acto reúne aquí sus hechos y pregunta a un módulo sin Angular si cabe.
// Si cabe, lo escribe, con su acta si va al registro, y responde `'ok'`; si no,
// responde el motivo, un literal declarado en `tipos.ts` o en el módulo que
// decide, que la pantalla redacta sin volver a preguntarlo. Lo que cabía y no
// se pudo guardar responde `'sin-guardar'`, y no deja nada a medias
// (`#actoGuardado`, que dice también cuáles se hacen sin esperar a guardarse).
// Con servidor, esos literales serían el contrato de errores de su interfaz.
// Los actos que dan algo (un código, una clave, un duelo) lo devuelven, o nada
// si no cabía o no se guardó.
//
// Las reglas están fuera, para comprobarlas sin navegador (`pruebas/reglas.mjs`
// y `pruebas/nucleo.mjs`):
//
//   nucleo.ts       la huella, el CSV, el barajado, el sorteo, la regla de
//                   mérito, el orden de la clasificación y los ordinales
//   cifras.ts       cómo se escribe una cifra: millares, decimales y plural
//   texto.ts        cómo se guarda y se mide un texto libre: en una línea o en
//                   renglones, sin lo que no se ve
//   moneda.ts       las monedas, y cómo se escribe un importe
//   reglas.ts       a quién concierne un comicio, qué es un voto, el recuento,
//                   el techo de votos, el marco y la configuración (y quién los
//                   cambia), las fases, qué se publica en cada una y las
//                   esperas
//   calendario.ts   las cuatro semanas de un comicio, su fase y cómo se suman días
//   reloj.ts        con qué instante se decide y se fecha lo que pasa en un comicio
//   ics.ts          el calendario de un comicio, para la agenda de cada cual;
//                   lo compone su sección de los Inicios, que se cargan aparte
//   roles.ts        quién nombra a quién, quién participa y en qué sala, qué le
//                   ofrece el modo participación a un cargo y quién visita una
//                   casa o la lee por dentro
//   alta.ts         la clave de alta, el cotejo, el código personal y qué
//                   cuentas lee cada cual
//   miembros.ts     quién es de una casa: su fila en el censo y su cuenta
//   comicios.ts     cómo se llaman las casas, sus comicios y los vínculos, cómo
//                   nacen y quién entra en un comicio
//   censo.ts        quién está en el censo de un comicio y quién tiene voto
//   congelacion.ts  lo que un comicio publica al abrirse su Votación, sus
//                   números y desde cuándo rige cada techo de votos
//   firma.ts        quién firma, cuándo se guarda una contribución y qué queda
//                   sin firmar
//   votacion.ts     qué duelo se le debe a cada cual, cuántos le quedan y qué
//                   voto vale
//   cabecera.ts     lo que dicen las cabeceras del libro y de Referentes, y
//                   cómo se leen
//   actas.ts        qué guarda un acta del registro, de qué trata y cómo se lee
//   olvido.ts       qué se lleva quien ejerce el derecho al olvido
//   mensajeria.ts   quién lee qué mensaje
//   vigilancia.ts   qué casas piden atención al Técnico
//   factura.ts      lo que cuesta un comicio
//   sesion.ts       qué forma ha de tener lo guardado para volver a cargarse
//   comprobantes.ts lo que guardó el dispositivo de cada cual, en el fichero
//                   que se lleva; lo usan solo sus salas, que se cargan aparte
//   convocatoria.ts el texto con que se difunde un comicio fuera de la
//                   aplicación; lo compone su recuadro, que se carga aparte
//   recordatorios.ts los recordatorios por correo electrónico de cada
//                   puesto; los dice el perfil, que se carga aparte
//   tipos.ts        las formas que comparten los módulos
//   datos-demo.ts   la DEMO sembrada, y solo los datos
//
// Lo que escribe sin guardias (asignar un rol, abrir la sesión de cualquiera,
// gastar el azar del sorteo) va con almohadilla, que lo hace privado también en
// el navegador. `private` solo existe al compilar: desde la página se alcanza,
// y las comprobaciones lo usan para fabricar estados que la siembra no trae.
import {
  restaurarEstado,
  CLAVE_ESTADO, VERSION_DEL_ESTADO, CLAVE_SALA_MONTADA, APARTE, APARTADOS, PRUEBAS_DEL_ESTADO, leerGuardado, guardarEn, guardarJuntas, sustituirLaSesion, estadoGuardado,
  descartarEstado, tomarSesionSeguida, sinAlmacen, revisarAparte, objeto, esDeOtraVersion
} from './sesion';
import type { Aparte, Borrador, BorradorDeFormulario, BorradorDeMensaje, MotivoSinCargar, PruebaDelEstado, QueVaAparte, TestigoDelRegistro } from './sesion';
import { Injectable, Signal, WritableSignal, signal, computed, effect } from '@angular/core';
import { INICIOS_CONVOCABLES, cierreDeLaFase, faseDelCalendario, cabeActoEnCalendario, resumenDelCalendario, dentroDe, horaDeLaZona, fechaDelLimite, fechaAnunciada, fechaLegible, iniciosPosibles, actaDelCalendario, DIA_MS, fechaMasDias, diasEntre, fechaEnZona, horaEnZona, diasNaturalesHasta, instanteDelOlvidoDe, limiteDe, olvidoCumplido, zonaConocidaDelNavegador } from './calendario';
import { conMillares, dosCifras, dosDecimales, unidad } from './cifras';
import { lineaDeLaBaja, lineaDeLaCadencia, lineaDeLaLista, lineaDeLaParticipacion, lineaDeLasCuentasConVoto, lineaDeLasFilas, lineaDeLaSemilla, lineaDeLosSinVotar,
  lineaDeLaVotacion, lineaDeLosEncuentros, lineaDelCenso, lineaDelCompromiso, lineaDelLibro, lineaDelSello, lineaDelTecho, lineaDelUmbral, lineaDeLaVisibilidad,
  PUBLICADA_AL_CIERRE, SIN_COMPROMISO } from './cabecera';
import type { CalendarioComicio, Frontera, HitoDelComicio, InicioCalendario } from './calendario';
import type { DatosDelCalendario } from './ics';
import {
  enCurso, horaDeNacimiento, instanteEnElCalendario, presenteDeLaDemo, trasLoEscrito
} from './reloj';

import { CASAS, COMICIOS } from './datos-demo';

import {
  hexAlAzar, sha256, parPublicado, puntuacion, ordenDeLaClasificacion, cuartoDeMayorConsenso,
  fechaDelDocumento, horaDelDocumento,
  semillaNueva, salNueva, esSal, huellaDeLaSemilla, extraccionDelSorteo, csvDe, lineaDeCabecera, eslabonDe,
  hojaDeLaFila, eslabonDeLaHoja,
  ordenLegible, bloqueDelSorteo,
  siguienteOrdinal
} from './nucleo';

// Los tipos de `reglas.ts` y `actas.ts`, y todo lo de `tipos.ts`, se reexportan
// enteros para no mantener una lista a mano.
import { describeAmbito, describeExcepciones, contarVotos, votosDe, contarApariciones, cuentaDelLibro, comprometidasEn, configAdmisible, cifrasFueraDelMarco, configPropuesta, marcoPropuesto, mismasCasillas, cambiosDeConfig, cifrasDeConfig, cambiosDelMarco, motivosFueraDelMarco, motivoSinConfigurar, motivoSinMarco as motivoSinMarcoEn, textoDelActo, textoDelOlvido, SIN_EXPLICACION_DEL_LIBRO, comparacionesDeQuienFirma, techoDeVotos, motivoTextoInadmisible, textoAlFirmar, cambiosEnElLibro, participacionDe, umbralAlcanzado, apartadasDelSuelo, sueloDel95, minimoDeVisibilidad, ESPERA_VOTO_MS, ESPERA_FIRMA_MS, esperaCumplida, MARCO_POR_DEFECTO, configAlNacer, VINCULO_AL_NACER, NOMBRE_DEL_PRIMER_COMICIO, FASES, conListaCongelada, publicaElCenso, publicaLosResultados, DIAS_DE_OLVIDO } from './reglas';
import { enUnaLinea, enRenglones } from './texto';
import { importeEn, decimalesDeLaMoneda } from './moneda';
import type { Ambito, Censado, CifrasComprometidas, CifrasFueraDelMarco, Fase, Instante, ActoDelLibro, FilaDelLibro, Participacion, Marco, ConfigDelComicio, MotivoSinConfigurar, MotivoSinMarco } from './reglas';
export type * from './reglas';

import { MATERIA_DEL_ACTA, actasDelComicio, actasQueConciernen, cargoQueDeja, compromisoDeLaSemilla, conActa, elMarcoQueLaDejaFuera, esperaEnLaCola, filaDelActa, fraseDelActa, hojaDelActa, laFirmaElPersonal, laVisitaQueCierra, selloDelRegistro } from './actas';
import type { FilaCitada } from './actas';
import type { Acta, ActaDeComicio, DatosDelActa, DatosDelActaDeComicio } from './actas';
export type * from './actas';

import {
  AMBITO_TODA_LA_ORGANIZACION, CUENTA_DEMO, FIRMA_DEL_SERVICIO, IDENTIDAD_OLVIDADA, NADIE, esRol, firmaDeLaContribucion, firmaDeLaFila, firmanteDe, textoDe
} from './tipos';
import type {
  CuentaServida, ActaQueMeConcierne, ActaServida, Alta, AvisoDeLaCasa, AvisoServido, Casa, CasaId, Cierre, Comicio, ComicioDelServicio, ComicioId, Congelacion, Contribucion, Cuenta, DiagnosticoDelComicio,
  MensajeServido, Estado, Fichero, FilaDeLaCasa, FilaDelCenso, FilaDelDirectorio, FilaDelServicio, GrupoDelDirectorio, Mensaje, Miembro, MiembroInscrito,
  MotivoSinAvisar, MotivoSinVisitar, OfertaDelModo, ParticipacionContada, ContribucionServida, Rol, SelloDelRegistro, Sesion, ActividadPropia,
  VisitaDeSoporte
} from './tipos';
export * from './tipos';

// Una regla que la fachada sirve con su mismo nombre, para la sesión, se lee
// por su módulo: `alta.motivoSinCodigo` es la regla; `motivoSinCodigo`, lo que
// dice de quien mira.
import { cotejada, esDelServicio, esMiembro, esRolDeCasa, motivoSinVisitar, ofertaDelModo, rolesQueDaA, rolesQueReparte, tieneActividadAbierta } from './roles';
import * as roles from './roles';
import type { MotivoSinNombrar } from './roles';

import { cupoFacturable, lineaDeFactura, liquidar, totalesDeFactura, type LineaDeFactura } from './factura';

import { diagnosticar, parteDeGuardia } from './vigilancia';
import {
  DIRECCION_SERVICIO, buzonDe, buzonLeido, canalDeLaConversacion, comoParte, correoDeCasa, correoDelServicio, esDeEseBuzon, marcaDeLectura,
  mensajeServido, nuevosDesde, ROTULO_DEL_SERVICIO, entreElPersonal, GRUPO_DEL_ROL
} from './mensajeria';
import * as mensajeria from './mensajeria';
import type { AlcanceDelAviso, BuzonLeido, CasaDeLaConversacion, MotivoSinDestino, MotivoSinEnviar } from './mensajeria';
import {
  activada, claveCorrecta, claveNueva, codigoAcertado, codigoPersonal, conCodigo, coteja, cuentaServida, declinada, dejaUnaFirmaSinFila, devueltaALaCola,
  colaAlDevolverAlGestor, fundadorSinQuienLeCoteje, gestorQueCoteja, intentosQueQuedan, leeSuCuenta, motivoSinCotejar, motivoSinDeclinar, motivoSinDevolver, motivoSinProbarElCodigo, puertaDelParticipante, quienCoteja, quienMeCoteja, rolesQueLee, rolYEstado, sinSecreto, trasUnFallo,
  veLaClave, vinculoDelCodigo, yaCoteja, CUENTA_DE_FUERA
} from './alta';
import * as alta from './alta';
import type {
  ColaSinGestor, MotivoSinActivar, MotivoSinAlcance, MotivoSinCodigo, MotivoSinCotejar, MotivoSinCrearCuenta, MotivoSinDeclinar, MotivoSinDevolver,
  MotivoSinReemitir, PuertaDelParticipante, QuienCoteja, QuienMira
} from './alta';
import {
  bomboDe, comoSeSirve, dueloPendiente, dueloQueToca, emparejamientoAbierto, esVoto, inicioDeLaEspera, motivoSinVotar, quedanPorJuzgar, recuentoHasta,
  sortearDuelo, votosDados
} from './votacion';
import type { ContribucionEnDuelo, MotivoSinVotar } from './votacion';
import { conEsperaCumplida, salasRearmadas, salasSin } from './firma';
import * as firma from './firma';
import type { LoSinFirmar, MotivoSinFirmar, MotivoSinPublicar, MotivoSinRetirar, SalasDeFirma } from './firma';
import {
  aMediasSin, ambitoSin, amparados, avisosTrasElOlvido, citasDelOlvido, contribucionesTrasElOlvido, correoTrasElOlvido, leidoSin,
  libroTrasElOlvido, miembrosTrasElOlvido, motivoSinOlvidarse, registroTrasElOlvido,
  comoQueda, correoDelPersonalTrasElOlvido, selloTrasElOlvido, tachado, tachadosDistintos
} from './olvido';
import type { MotivoSinOlvidarse } from './olvido';
import {
  ambitoLimpio, comoLoEscribeLaCasa, fundaConSuNombre, fundaElPersonal, motivoSinDeclararAmbito,
  mismaPersona, mismoAmbito, motivoSinRenombrar, nombreDeCasaReservado,
  yaSeLlamaAsi, comicioQueSeConfunde, ficheroDelDocumento,
  vinculoDelFundador, calendarioConvocable, motivoDelCalendario
} from './comicios';
import * as comicios from './comicios';
import type {
  Convocatoria, Despliegue, DocumentoPublico, DocumentoSellado, Momento, MotivoDelCalendario, MotivoSinAdministrar, MotivoSinConvocar, MotivoSinDeclararAmbito,
  MotivoSinDesplegar, MotivoSinEnunciar, MotivoSinRenombrar, MotivoSinRenombrarCasa
} from './comicios';
import { cuentaDelMiembro, cuentasDeLaCasa, estaInscrito, filasDeLaCasa } from './miembros';
import { censoVivo, enUnCensoPublicado, entraAlCotejarse, fueraAlCotejarse, indiceDelCenso, motivoFueraDelCenso, ocupaAsiento, participacionAlCierre, tieneVoto } from './censo';
import * as censo from './censo';
import type { AmbitoSinCotejo, FueraDelCenso } from './censo';
import {
  censoCongelado, censoNumerado, cifrasQueRigen, congelacionTras, congelacionTrasElOlvido, congelar, documentoDelCenso, listaDeHojas, listaNumerada,
  tramosDelTecho
} from './congelacion';
import type { TramoDelTecho } from './congelacion';

// Una lista de las que se guardan aparte sin el elemento que cumple `suyo`, y
// con `nuevo` en su lugar si no es `null` (`#ponerAparte`).
const conElSuyo = <B>(lista: readonly B[], suyo: (b: B) => boolean, nuevo: B | null): B[] =>
  [...lista.filter(b => !suyo(b)), ...(nuevo === null ? [] : [nuevo])];
// Si un borrador es el de esa conversación, o el de ese formulario: se dice
// con sus campos, sin componer una clave.
const esDeEsaConversacion = (c: Omit<BorradorDeMensaje, 'texto'>) => (b: BorradorDeMensaje): boolean =>
  b.de === c.de && b.para === c.para && b.casa === c.casa;
const esEseFormulario = (f: Omit<BorradorDeFormulario, 'valor'>) => (b: BorradorDeFormulario): boolean =>
  b.de === f.de && b.formulario === f.formulario && b.donde === f.donde;

// El comicio y la casa de quien no está en ninguno: el personal del servicio
// sin visita y quien no ha entrado. Es la cadena vacía, que ningún almacén
// admite como identificador, como `NADIE` entre los nombres: lo que se lea de
// ellos es lo que da un comicio o una casa que no existe.
const SIN_COMICIO = '' as ComicioId;
const SIN_CASA = '' as CasaId;

// Lo que se lee de un comicio o de una casa que no está: listas y cuentas
// vacías, siempre las mismas, para que una derivada que las lea no se dé por
// cambiada. Congeladas: nadie escribe en ellas.
const NINGUNA = Object.freeze([]) as unknown as never[];
const SIN_SALAS: SalasDeFirma = Object.freeze({});

// Los topes de quien no está en ningún comicio: ni un voto ni un carácter.
const SIN_CONFIG: ConfigDelComicio = Object.freeze({ votosPorParticipante: 0, maxCaracteres: 0, umbralParticipacion: 0 });

// El recuento de un libro que aún no se publica: ni filas ni duelos. Sus
// cifras salen con él (`libroComparaciones`).
const LIBRO_SIN_PUBLICAR = Object.freeze({ filas: 0, emparejamientos: 0, votos: 0, sinVotar: 0, anonimizadas: 0 });
// Un momento como lo dicen las pantallas: «30/09/2026 a las 12:00», con la zona
// tras la hora si no es la de quien lee; sin momento, nada.
const dicho = (momento: Momento | null): string => momento ? `${momento.fecha} a las ${momento.hora}` : '';
// Un documento que no se sirve: sin contenido ni huellas (`sellado`). La del
// censo se da siempre.
const SIN_DOCUMENTO = Object.freeze({ csv: '', huella: '', publicada: '' });

// La sal que publica una fila del libro: la anulada ya no la tiene. Una fila
// fabricada sin ella (las comprobaciones lo hacen) publica la celda vacía.
const salDe = (fila: FilaDelLibro): string => fila.tipo === 'anulado' ? '' : fila.sal ?? '';

// Comicios del más nuevo al más viejo y, entre dos convocados en el mismo
// instante, delante el último que entró: los del servicio van en el orden en
// que entraron, el de sus ordinales (`siguienteOrdinal`). Es el orden de los
// de cada casa (`#idsDeLaCasa`) y el que decide qué comicio enseña una fase.
const delMasNuevo = (comicios: readonly Comicio[]): Comicio[] => [...comicios].reverse().sort((a, b) => b.convocado - a.convocado);

// Lo que dirá la fila de un duelo, como lo ve quien vota: la pareja servida,
// por sus números públicos y en el orden en que se le enseña. Se lo lleva su
// justificante (`#justificar`).
const accionVista = ([a, b]: readonly [ContribucionEnDuelo, ContribucionEnDuelo]): string =>
  textoDelActo({ tipo: 'emparejamiento', contendientes: [a.id, b.id] });

// Si dos listas llevan lo mismo, y si dos listas de filas llevan los mismos
// campos: con ellas, una derivada que rehace su lista no avisa a quien la lee
// mientras diga lo mismo.
const mismaLista = <T>(a: readonly T[], b: readonly T[]): boolean => a.length === b.length && a.every((x, i) => x === b[i]);
const mismasFilas = <T extends object>(a: readonly T[], b: readonly T[]): boolean =>
  a.length === b.length && a.every((fila, i) => {
    const otra = b[i], campos = Object.keys(fila) as (keyof T)[];
    return campos.length === Object.keys(otra).length && campos.every(campo => fila[campo] === otra[campo]);
  });

// Una contribución con su número público (`id`) y su identificador estable
// (`estable`), sin recuento ni nada de quien mira: lo que es del comicio.
type ContribucionNumerada = Omit<ContribucionServida, 'aFavor' | 'enContra' | 'vistas' | 'propia'>
  & { estable: string; retirada: boolean; sal: string; hoja: string };
// La misma, con el recuento y la marca de quien mira, como la lee el servicio:
// con el número estable, que no cambia al reordenar la lista. Con él sortea,
// cuenta y olvida, y no se lo sirve a nadie (`contribuciones`).
type ContribucionDelComicio = ContribucionServida & { estable: string };
// Los votos y las apariciones de cada contribución, por su identificador estable.
type Recuento = { votos: ReturnType<typeof contarVotos>; vistas: ReturnType<typeof contarApariciones> };

// Los formularios cuyo borrador se guarda: el del comicio, el del marco del
// servicio, el nombre de la casa, la convocatoria de otro comicio, el
// despliegue de una casa nueva y el aviso a la casa que se está escribiendo.
type FormularioDeConfiguracion = 'comicio' | 'marco' | 'casa' | 'convocatoria' | 'despliegue' | 'aviso';

// Cada uno, a medias, como lo nombra el aviso de cerrar la sesión
// (`borradoresQueSeDescartan`), que a la configuración le añade su comicio.
const FORMULARIO_A_MEDIAS: Readonly<Record<FormularioDeConfiguracion, string>> = {
  comicio: 'la configuración sin guardar',
  marco: 'el marco del servicio sin guardar',
  casa: 'el nombre nuevo de la casa sin guardar',
  convocatoria: 'la convocatoria a medias',
  despliegue: 'el despliegue de una casa a medias',
  aviso: 'el aviso a la casa sin publicar'
};

// Una fila del libro ya encadenada (`#eslabones`): el par de su duelo, su hoja
// y su eslabón, y aquello de lo que salen los tres (`de`).
interface FilaEncadenada { readonly de: readonly string[]; readonly par: string; readonly hoja: string; readonly eslabon: string }

// Una línea de la cuenta del servicio: la factura de un comicio, con su casa.
type LineaDelServicio = LineaDeFactura & { id: string; nombre: string; comicio: string };

// Un comicio abierto que un marco propuesto dejaría fuera: su casa (`nombre`),
// el comicio y por qué (`comiciosFueraDelMarco`).
export interface ComicioFueraDelMarco { id: string; nombre: string; comicio: string; motivos: string[] }

@Injectable({
  providedIn: 'root'
})
export class PolivozService {
  private _guardadoFallido = signal(false);
  readonly guardadoFallido = this._guardadoFallido.asReadonly();
  // Reintentos de guardado fallidos: el aviso los cuenta para que un nuevo
  // fallo se note.
  private _intentosFallidos = signal(0);
  readonly intentosFallidos = this._intentosFallidos.asReadonly();
  // Lo guardado se descartó al cargar, por roto o por ser de otra versión, y la
  // DEMO arrancó de nuevo: la raíz lo avisa, y dice cuál de las dos
  // (`descartadaDeOtraVersion`). Es un hecho de esta carga, que nadie apaga:
  // quien pinta el aviso sabe si ya se leyó.
  private _sesionDescartada = signal(false);
  readonly sesionDescartada = this._sesionDescartada.asReadonly();
  private _descartadaDeOtraVersion = signal(false);
  readonly descartadaDeOtraVersion = this._descartadaDeOtraVersion.asReadonly();
  // El fichero con cuya sesión arrancó esta carga, si se acaba de seguir uno
  // (`cargarSesion`): la raíz lo anuncia al llegar.
  private _sesionSeguida = signal<string | null>(null);
  readonly sesionSeguida = this._sesionSeguida.asReadonly();
  // Sin almacén (`sinAlmacen`), la sesión está solo en memoria: no hay nada que
  // recuperar al arrancar ni dónde guardar después. Cada acto vale en la
  // pestaña, el acceso lo dice, y salir de ella pregunta en cuanto hay algo
  // que perder.
  readonly soloEnMemoria = sinAlmacen();

  // ---- El almacén: lo que tendría el servidor ----
  //
  // Cada casa y cada comicio, enteros y en un solo sitio, bajo su
  // identificador: el comicio de la sesión no va aparte. Quien lee o escribe
  // uno cualquiera lo hace igual, por su identificador (`comicio`, `enComicio`,
  // `casa`, `enCasa`), y así se calcula también lo que se deriva de él
  // (`#por`). Nada de eso, ni el reloj de cada comicio, toca la sesión ni lo
  // que guarda la pestaña, por sí o por lo que llama: `compila` lo vigila.

  // Marco del servicio, del Propietario. Copia del de fábrica para no tocar la
  // constante.
  private _marco = signal<Marco>({ ...MARCO_POR_DEFECTO });

  // Las casas clientes del servicio (`Casa`). No se sirven enteras: cada una
  // lleva su clave de alta, y ninguna pantalla las lista. El nombre de cada una
  // lo da `nombreDeCasa`, y la clave, `claveDeCasa`, a quien los ve en alguna
  // pantalla.
  private _casas = signal<Readonly<Record<CasaId, Casa>>>(CASAS);

  // Los comicios desplegados (`Comicio`). Sin lectura pública: el libro se calla
  // hasta que se publica (`libroComparaciones` y los documentos).
  private _comicios = signal<Readonly<Record<ComicioId, Comicio>>>(COMICIOS);

  // El correo que se cruza el personal del servicio, que no es de ninguna casa.
  private _correoDelServicio = signal<readonly Mensaje[]>(NINGUNA);

  // ---- La sesión ----
  //
  // Existe o no (`Sesion`). Con `private` y no con almohadilla: las
  // comprobaciones la ponen a mano para fabricar sesiones que la puerta no
  // abre.
  private _sesion = signal<Sesion | null>(null);

  // Quien mira, con qué puesto y desde qué comicio y qué casa. Sin sesión,
  // nadie (`NADIE`) y sin puesto; sin estar en ninguno, `SIN_COMICIO` y
  // `SIN_CASA`.
  readonly haySesion = computed(() => this._sesion() !== null);
  readonly miNombre = computed(() => this._sesion()?.nombre ?? NADIE);
  readonly miRol = computed<Rol | null>(() => this._sesion()?.puesto ?? null);
  readonly comicioActivo = computed<ComicioId>(() => this._sesion()?.comicio ?? SIN_COMICIO);
  readonly casaActiva = computed<CasaId>(() => this.comicio(this.comicioActivo())?.casa ?? SIN_CASA);

  // Si la sesión es de una cuenta de casa (Participante, Gestor o Anfitrión) o
  // del personal del servicio (Técnico o Dirección); sin sesión, de ninguno:
  // las dos guardas lo dicen de un puesto `null`.
  readonly #sesionDeCasa = computed(() => esRolDeCasa(this.miRol()));
  readonly #sesionDelServicio = computed(() => esDelServicio(this.miRol()));

  // Una derivada por identificador: la misma cuenta para cualquier comicio o
  // cualquier casa, no solo para los de la sesión. Cada una recuerda su
  // resultado mientras no cambie lo que lee, como cualquier `computed`, y nace
  // la primera vez que se pregunta por ese identificador.
  #por<I extends string, T>(calcular: (id: I) => T, opciones?: { equal: (a: T, b: T) => boolean }): (id: I) => T {
    const derivadas = new Map<I, Signal<T>>();
    return (id) => {
      let derivada = derivadas.get(id);
      if (!derivada) derivadas.set(id, derivada = computed(() => calcular(id), opciones));
      return derivada();
    };
  }

  // Un acto de quien mira, como una derivada (`readonly votar = this.#acto(…)`):
  // todo lo que escribe en el almacén entra por aquí, y `compila` lo vigila.
  // Antes de decidir nada, late (`latir`): lee el reloj una vez y con esa
  // lectura decide y fecha, aunque la pestaña se durmiera y el último latido
  // fuera anterior. Con dos lecturas, entre ellas podría caer una frontera del
  // calendario, y un voto decidido en la Votación se fecharía tras su cierre.
  // Por eso ningún acto llama a otro, que volvería a latir: lo que comparten va
  // en un método aparte. Lo que el calendario cierra solo (congelar el censo y
  // la lista, cerrar los concluidos) queda escrito antes: el acto lo encuentra
  // comprometido, sin tener que acordarse.
  #acto<A extends unknown[], R>(hacer: (...args: A) => R): (...args: A) => R {
    return (...args) => {
      this.latir();
      return hacer(...args);
    };
  }

  // Un acto que solo se da por hecho guardado, como casi todos: si el navegador
  // no deja guardar lo que escribe, no se hace, y responde `'sin-guardar'`
  // (`#guardarOReponer`).
  //
  // Se hacen sin esperar a guardarse los que no se pueden negar o no firman
  // nada: los que solo cambian la sesión (entrar, cerrarla, pasar a otro comicio
  // de la casa, también de visita, y el modo participación), mover el día, abrir
  // la sala de publicación o adelantar su reloj, poner en hora el servicio y
  // los avisos por correo. Lo suyo lo guarda el `effect` de `#guardar`, y un
  // fallo se avisa y se reintenta (`guardarYa`).
  #actoGuardado<A extends unknown[], R>(hacer: (...args: A) => R): (...args: A) => R | 'sin-guardar' {
    return this.#acto((...args: A) => this.#guardarOReponer(() => hacer(...args)));
  }

  // El que da un código o una clave: lo da guardado o, si no cabe o no se
  // guarda, nada (''). Con un código en la mano que no se guardó, la cuenta no
  // se activaría tras recargar.
  #actoQueDa<A extends unknown[]>(dar: (...args: A) => string): (...args: A) => string {
    const acto = this.#actoGuardado(dar);
    return (...args) => {
      const dado = acto(...args);
      return dado === 'sin-guardar' ? '' : dado;
    };
  }

  // Escribe lo que haga `cambiar`, lo guarda ya y responde lo que `cambiar`
  // responda. Si no se guarda, vuelve a poner el estado entero de antes
  // (`estadoEntero`) y lo que va aparte (`aparte`), y responde `'sin-guardar'`:
  // un comicio que no nace o un voto que no cuenta no dejan nada a medias, y
  // quien llama no ha de saber qué señales toca su acto. El que solo cambia la
  // sesión, como retomar una cuenta, se hace sin esperar, como entrar. Lo que
  // estuviera por guardar va antes: si el acto se deshace, no queda nada nuevo
  // que escribir.
  #guardarOReponer<T>(cambiar: () => T): T | 'sin-guardar' {
    const sinEscribir = !this.#guardar();
    const antes = this.estadoEntero(), aparte = this.#loAparte();
    const hecho = cambiar();
    const igual = mismaLista(Object.values(antes.servicio), Object.values(this.estadoEntero().servicio))
      && mismaLista<unknown>(Object.values(aparte), Object.values(this.#loAparte()));
    if (igual || this.guardarYa()) return hecho;
    this.#poner(antes);
    for (const que of Object.keys(aparte) as QueVaAparte[]) (this.aparte[que] as WritableSignal<unknown>).set(aparte[que]);
    this.#sinEscribir = sinEscribir;
    return 'sin-guardar';
  }

  // Un comicio y una casa por su identificador, y lo que guardan, campo a
  // campo: quien lee un campo no despierta cuando cambia otro. Lo que no está
  // en el almacén no es nada, se llame como se llame («constructor» no es un
  // comicio): se lee como uno vacío. Con `private`, como las señales del
  // almacén: las comprobaciones leen y escriben por aquí los estados que
  // fabrican.
  private readonly comicio = this.#por((id: string): Comicio | undefined => {
    const comicios = this._comicios();
    return Object.hasOwn(comicios, id) ? comicios[id as ComicioId] : undefined;
  });
  private readonly casa = this.#por((id: string): Casa | undefined => {
    const casas = this._casas();
    return Object.hasOwn(casas, id) ? casas[id as CasaId] : undefined;
  });
  readonly #contribucionesDe = this.#por((id: string): Contribucion[] => this.comicio(id)?.contribuciones ?? NINGUNA);
  readonly #libroDe = this.#por((id: string): FilaDelLibro[] => this.comicio(id)?.libro ?? NINGUNA);
  // El registro es de la casa, y el de un comicio se lee de él
  // (`actasDelComicio`).
  readonly #registroDeLaCasa = this.#por((casa: string): Acta[] => this.casa(casa)?.registro ?? NINGUNA);
  readonly #registroDe = this.#por((id: string): Acta[] => {
    const casa = this.casaDelComicio(id);
    return casa ? actasDelComicio(this.#registroDeLaCasa(casa), id as ComicioId) : NINGUNA;
  });
  // El registro como se sirve y como lo escribe su documento, cada acta con:
  //   - su ordinal, que es su posición en este registro;
  //   - su frase, compuesta aquí (`fraseDelActa`), y su materia;
  //   - lo que la encadena: su sal, su hoja (`hojaDelActa`) y su eslabón, que
  //     sale del de la anterior en este registro (`eslabonDeLaHoja`).
  //
  // Es el de cualquier comicio, por su identificador y sin la puerta de
  // `registro`: lo leen también las comprobaciones, que miran los de otros
  // comicios.
  private readonly actasDe = this.#por((id: string): ActaServida[] => {
    const calendario = this.#calendarioDe(id);
    if (!calendario) return NINGUNA;
    // El ordinal de cada acta de la casa en este registro, con el que un olvido
    // cita las que cambió.
    const actas = this.#registroDe(id), ordinales = new Map(actas.map((acta, i) => [acta.n, i + 1]));
    const lector = { comicio: id as ComicioId, compromiso: actaDelCalendario(calendario), ordinalDe: (n: number) => ordinales.get(n) ?? 0 };
    let anterior = '';
    return actas.map((acta, i) => {
      const accion = fraseDelActa(acta, lector), hoja = hojaDelActa(acta, filaDelActa(acta, accion));
      anterior = eslabonDeLaHoja(anterior, hoja);
      return { id: (i + 1).toString(), fechada: acta.fechada, actor: acta.firma, accion, materia: MATERIA_DEL_ACTA[acta.tipo],
        sal: acta.sal ?? '', hoja, eslabon: anterior };
    });
  });

  // La fila que publica un acta en el registro de los comicios que la leen
  // (`actasDe`), la misma en todos. Solo en dos tipos de acta depende la frase
  // del comicio desde el que se lee:
  //   - la del calendario, que solo lee su comicio y lleva sus fechas
  //     (`actaDelCalendario`): sin ellas saldría en blanco, y el olvido de
  //     quien convocó le dejaría una hoja que el registro nunca publicó;
  //   - la del olvido, que lleva el número de cada censo y que ningún olvido
  //     cambia: ya la firma la identidad olvidada.
  #filaQuePublica(acta: Acta): string[] {
    const suyo = 'comicio' in acta ? this.comicio(acta.comicio) : undefined;
    return filaDelActa(acta, fraseDelActa(acta, suyo
      ? { comicio: suyo.id, compromiso: actaDelCalendario(suyo.calendario) }
      : { comicio: SIN_COMICIO, compromiso: '' }));
  }

  // El sello del registro de un comicio en un hito de su calendario.
  #selloDelRegistro(id: string, hito: 'finPublicacion' | 'finVotacion'): SelloDelRegistro {
    const calendario = this.#calendarioDe(id);
    return selloDelRegistro(this.actasDe(id), calendario ? limiteDe(calendario, hito) : -Infinity);
  }

  // Los dos sellos del registro del comicio de la sesión, los escritos: el de
  // la congelación y el del cierre, o null si aún no lo hay.
  readonly sellosDelRegistro = computed(() => {
    const id = this.comicioActivo();
    return { votacion: this.#congelacionDe(id)?.huellas.registro ?? null, cierre: this.#cierreDe(id)?.huellas.registro ?? null };
  });
  // Los miembros de una casa; los inscritos, que son todos menos las filas que
  // dejó un olvido, y las dos vistas que leen las reglas (`miembros.ts`): su
  // censo, con esas filas rotuladas, y sus cuentas por nombre. Con `private`,
  // como el almacén: las comprobaciones leen por aquí lo que la casa guarda de
  // cada cual.
  readonly #miembrosDe = this.#por((casa: string): Miembro[] => this.casa(casa)?.miembros ?? NINGUNA);
  readonly #inscritosDe = this.#por((casa: string): MiembroInscrito[] => this.#miembrosDe(casa).filter(estaInscrito));
  private readonly censoDeLaCasaDe = this.#por((casa: string): Censado[] => filasDeLaCasa(this.#miembrosDe(casa)));
  private readonly cuentasDe = this.#por((casa: string): Readonly<Record<string, Cuenta>> => cuentasDeLaCasa(this.#miembrosDe(casa)));

  // Todos, en el orden en que nacieron: sus identificadores son ordinales.
  readonly #todosLosComicios = computed(() => Object.values(this._comicios()));
  readonly #todasLasCasas = computed(() => Object.values(this._casas()));

  // Escribe un comicio o una casa: lo que devuelva `cambio`, en su sitio. En
  // uno que no existe no escribe nada.
  private enComicio(id: string, cambio: (comicio: Comicio) => Comicio) {
    const comicio = this.comicio(id);
    if (comicio) this._comicios.update(todos => ({ ...todos, [comicio.id]: cambio(todos[comicio.id]) }));
  }
  private enCasa(id: string, cambio: (casa: Casa) => Casa) {
    const casa = this.casa(id);
    if (casa) this._casas.update(todas => ({ ...todas, [casa.id]: cambio(todas[casa.id]) }));
  }

  // Registro administrativo del comicio de la sesión: sus actas y las de su
  // casa, con actor y fecha. Se sirve a quien lee la casa (`leeLaCasa`).
  readonly registro = computed(() => this.leeLaCasa() ? this.actasDe(this.comicioActivo()) : []);

  // Recordatorios por correo (Apéndice F.7). La DEMO no envía correo, pero la
  // preferencia se guarda por cuenta (persona y casa; sin casa, las identidades
  // del servicio), para que una cuenta no herede la de otra en la misma pestaña.
  // Vienen activados; se guardan las cuentas que los apagaron.
  private _avisosApagados = signal<readonly { casa: string; nombre: string }[]>(NINGUNA);

  private cuentaDeAvisos(): { casa: string; nombre: string } {
    return { casa: this.#sesionDeCasa() ? this.casaActiva() : '', nombre: this.miNombre() };
  }

  readonly avisosPorCorreo = computed(() => {
    const { casa, nombre } = this.cuentaDeAvisos();
    return !this._avisosApagados().some(c => c.casa === casa && c.nombre === nombre);
  });

  // Sin sesión no hay cuenta: se guardaría a nombre de nadie (`NADIE`).
  readonly alternarAvisosPorCorreo = this.#acto(() => {
    if (!this.haySesion()) return;
    const cuenta = this.cuentaDeAvisos(), encendidos = this.avisosPorCorreo();
    this._avisosApagados.update(lista => encendidos
      ? [...lista, cuenta]
      : lista.filter(c => c.casa !== cuenta.casa || c.nombre !== cuenta.nombre));
  });

  // Un acta de un comicio (su ámbito, su nombre, su configuración): se anota
  // en el registro de su casa con su identificador, firmada por quien se diga,
  // y fechada tras lo último que el registro de ese comicio lleva. Se guarda lo
  // que dice (`DatosDelActa`), no su frase. Quién firma lo dice el acto, que
  // lee la sesión una vez: los escritores no la leen, y lo que anotan no
  // depende del orden en que el acto la cambie.
  #actaEnComicio(id: string, acta: DatosDelActaDeComicio, firma: string) {
    const comicio = this.comicio(id);
    if (!comicio) return;
    this.#anotar(comicio.casa, { ...acta, comicio: comicio.id } as ActaDeComicio, firma, this.instanteTras(this.#registroDe(id)));
  }

  // Una fila más en el registro de una casa, con la hora real en que se anota.
  // Solo se alarga por aquí: el olvido tacha las que ya hay. Si la firma quien
  // está en la sesión, su dispositivo anota por dónde pasa el registro de su
  // comicio (`#anotarElRegistro`): eso es suyo, no del registro, que se escribe
  // igual sin sesión.
  #anotar(casa: string, acta: DatosDelActa, firma: string, hora: Instante) {
    this.#rastroSiVaPorDelante(hora);
    this.enCasa(casa, c => ({ ...c, registro: conActa(c.registro, firma, acta, hora, this._latido(), salNueva()) }));
    if (firma === this.miNombre()) this.#anotarElRegistro();
  }

  // Lo que se hace con el día movido y no se deshace al volver (un voto, un
  // duelo servido, una factura) es rastro del viaje: se anota, y la DEMO lo
  // tiene en cuenta al volver.
  #rastroDelViaje() {
    if (this.diaFijado()) this._viajeConEfectos.set(true);
  }

  // Lo que se firma con el día adelantado queda por delante de la hora real, y
  // al volver el reloj de su comicio no baja de ahí (`instanteDe`): también es
  // rastro del viaje.
  #rastroSiVaPorDelante(hora: Instante) {
    if (hora > this._latido()) this.#rastroDelViaje();
  }

  // Lo que la pestaña guarda aparte del estado versionado (`APARTADOS`, en
  // `sesion.ts`), para que un cambio de versión no lo borre: cada lista en su
  // señal, leída de su clave al nacer y guardada en ella con el estado
  // (`#guardar`). De cada persona guarda, como mucho, una contribución sin
  // firmar por comicio, un mensaje a medias por conversación, un borrador por
  // formulario y una prueba de cada clase por comicio (`PRUEBAS_DEL_ESTADO`),
  // además de hasta dónde ha leído. Cerrar la sesión se lleva lo que quedó a
  // medias; las marcas de lectura y las pruebas, no: son de quien leyó, votó o
  // firmó.
  private readonly aparte = Object.fromEntries(Object.entries(APARTADOS).map(([que, { clave, revisar }]) =>
    [que, signal(leerGuardado<unknown[]>(clave, revisar, []))])) as { readonly [K in QueVaAparte]: WritableSignal<Aparte[K]> };

  // Todas, como están ahora.
  readonly #loAparte = (): Aparte => Object.fromEntries(Object.entries(this.aparte).map(([que, lista]) => [que, lista()])) as Aparte;

  // El registro de una persona en una de esas listas, el que cumple `suyo`,
  // cambiado por `nuevo`, o quitado si es `null`. Sin sesión, `nuevo` no es de
  // nadie, y no se guarda: al cerrarla, un formulario aún puede anotar lo suyo
  // antes de irse.
  #ponerAparte<K extends QueVaAparte>(que: K, suyo: (r: Aparte[K][number]) => boolean, nuevo: Aparte[K][number] | null) {
    if (nuevo?.de === '') return;
    this.aparte[que].set(conElSuyo<Aparte[K][number]>(this.aparte[que](), suyo, nuevo) as Aparte[K]);
  }

  // Una de las pruebas que este dispositivo guarda de quien mira, en el
  // comicio de la sesión, o null. La compara Transparencia con lo publicado: el
  // acuse y los justificantes, y el testigo del cierre, con el libro; la hoja,
  // con la lista; el testigo del registro, con el registro.
  #miPrueba<K extends PruebaDelEstado>(que: K): Signal<Aparte[K][number] | null> {
    return computed(() => {
      const yo = this.miNombre(), id = this.comicioActivo();
      return this.aparte[que]().find((p: Aparte[K][number]) => p.de === yo && p.comicio === id) ?? null;
    });
  }

  // El borrador de contribución de quien mira en el comicio de la sesión, o
  // null: lo escrito y la firma, que se guardan juntos. Uno vacío no es un
  // borrador: vaciarlo, o firmar, lo quita, y solo a él. Como los de mensajes y
  // formularios, se guarda al escribirlo, sin esperar al `effect`.
  borradorPropio(): Borrador | null {
    return this.aparte.borradores().find(this.#esPropio) ?? null;
  }
  // Lo que alguien tiene sin firmar en un comicio (`loSinFirmar`, en
  // `firma.ts`): nada, un borrador o cambios en su contribución firmada.
  #sinFirmarEn(id: string, yo: string): LoSinFirmar {
    const firmada = this.#contribucionesDe(id).find(p => firmanteDe(p) === yo);
    const escrito = this.aparte.borradores().find(b => b.de === yo && b.comicio === id)?.contenido;
    return firma.loSinFirmar(escrito, firmada ? textoDe(firmada) : null);
  }
  // Si queda algo en el comicio de la sesión, también tras haber firmado: los
  // botones que llevan a la sala de publicación ofrecen entonces seguir con
  // ello (`rotuloDePublicar`).
  readonly conBorradorPropio = computed(() => this.#sinFirmarEn(this.comicioActivo(), this.miNombre()) !== 'nada');
  guardarBorradorPropio(contenido: string | null, firma: string | null) {
    const suyo = { de: this.miNombre(), comicio: this.comicioActivo() };
    this.#ponerAparte('borradores', this.#esPropio, contenido === null && firma === null ? null : { ...suyo, contenido, firma });
    this.#guardar();
  }
  descartarBorradorPropio() {
    this.guardarBorradorPropio(null, null);
  }
  readonly #esPropio = (b: Borrador): boolean => b.de === this.miNombre() && b.comicio === this.comicioActivo();

  // De quién es un mensaje a medio escribir y de qué conversación: con quién y
  // en la casa en que `enviar` lo guardaría, que entre el personal es ninguna.
  // Así el borrador de la Dirección no salta de una casa a otra, y es el mismo
  // se abra desde el directorio o desde el buzón.
  #conversacion(destinatario: string, casa?: CasaId): Omit<BorradorDeMensaje, 'texto'> {
    const yo = this.miNombre();
    const entrePersonal = this.#esDelPersonal(yo) && this.#esDelPersonal(destinatario);
    return { de: yo, para: destinatario, casa: entrePersonal ? SIN_CASA : this.#casaDeLaConversacion(casa) };
  }

  borradorDeMensaje(destinatario: string, casa?: CasaId): string {
    const suya = this.#conversacion(destinatario, casa);
    return this.aparte.mensajes().find(esDeEsaConversacion(suya))?.texto ?? '';
  }

  guardarBorradorDeMensaje(destinatario: string, texto: string, casa?: CasaId) {
    const suya = this.#conversacion(destinatario, casa);
    this.#ponerAparte('mensajes', esDeEsaConversacion(suya), texto.trim() ? { ...suya, texto } : null);
    this.#guardar();
  }

  // Los mensajes a medias para alguien a quien ya no se puede escribir, porque
  // ejerció el olvido o cambió de rol: ni el directorio ni el buzón los abren,
  // y se enseñan para copiarlos. Los de otra casa no cuentan: se abren en ella.
  readonly mensajesSinDestino = computed(() => this.aparte.mensajes().filter(b => b.de === this.miNombre()
    && ![null, 'otra-casa'].includes(this.motivoSinDestino(b.para, b.casa as CasaId))));

  descartarMensaje(b: BorradorDeMensaje) {
    this.#ponerAparte('mensajes', esDeEsaConversacion(b), null);
    this.#guardar();
  }

  // De quién es un formulario y de qué: de su comicio, de su casa o, en blanco,
  // del servicio.
  #formulario(formulario: FormularioDeConfiguracion): Omit<BorradorDeFormulario, 'valor'> {
    const donde = formulario === 'comicio' ? this.comicioActivo()
      : formulario === 'casa' || formulario === 'convocatoria' || formulario === 'aviso' ? this.casaActiva() : '';
    return { de: this.miNombre(), formulario, donde };
  }

  borradorDeFormulario(formulario: FormularioDeConfiguracion): unknown {
    return this.aparte.formularios().find(esEseFormulario(this.#formulario(formulario)))?.valor ?? null;
  }

  // `null` lo quita: lo que hay en el formulario ya es lo guardado.
  guardarBorradorDeFormulario(formulario: FormularioDeConfiguracion, valor: unknown) {
    const suyo = this.#formulario(formulario);
    this.#ponerAparte('formularios', esEseFormulario(suyo), (valor ?? null) === null ? null : { ...suyo, valor });
    this.#guardar();
  }

  // Lo que cerrar la sesión descarta de quien mira (`cerrarSesion`), dicho
  // para avisarle antes (`CierreDeSesion`): lo que no ha firmado en cada
  // comicio (`#sinFirmarEn`), cada mensaje sin enviar, con su casa si es otra,
  // y cada formulario sin guardar. Lo vacío no cuenta.
  readonly borradoresQueSeDescartan = computed((): string[] => {
    if (!this._sesion()) return [];
    const yo = this.miNombre();
    return [
      ...this.aparte.borradores().filter(b => b.de === yo).flatMap(({ comicio }) => {
        const queda = this.#sinFirmarEn(comicio, yo), donde = `en «${this.#nombreDelComicio(comicio)}»`;
        return queda === 'nada' ? [] : `${queda === 'cambios' ? 'los cambios sin firmar de tu contribución' : 'tu contribución sin firmar'} ${donde}`;
      }),
      ...this.aparte.mensajes().filter(b => b.de === yo && !!b.texto.trim())
        .map(b => `tu mensaje sin enviar a ${mensajeria.quienLoLee(b.para)}${b.casa && b.casa !== this.casaActiva() ? ` en «${this.#nombreDe(b.casa)}»` : ''}`),
      ...this.aparte.formularios().filter(b => b.de === yo)
        .map(b => (FORMULARIO_A_MEDIAS[b.formulario as FormularioDeConfiguracion] ?? 'un formulario sin guardar')
          + (b.formulario === 'comicio' ? ` de «${this.#nombreDelComicio(b.donde)}»` : ''))
    ];
  });

  // Si la sala de publicación estaba en pantalla (`CLAVE_SALA_MONTADA`): se
  // anota al montar y se borra al desmontar, paso que la recarga se salta. La
  // API de navegación no sirve: también da «recarga» al recargar el Inicio.
  // Cuándo abrió cada cual la sala lo guarda su comicio
  // (`Comicio.salasDeFirma`).
  private _salaDeFirmaMontada = signal(leerGuardado(CLAVE_SALA_MONTADA, g => g === true, false));

  private montarSalaDeFirma(montada: boolean) {
    if (montada === this._salaDeFirmaMontada()) return;
    this._salaDeFirmaMontada.set(montada);
    guardarEn(CLAVE_SALA_MONTADA, true, !montada);
  }

  // ---- Lo que se deriva de un comicio ----
  //
  // Su censo, la numeración de sus contribuciones y de su gente, los pesos de
  // su sorteo, sus documentos y sus huellas. Cada cuenta toma el identificador
  // del comicio como dato: vale igual para el de la sesión que para cualquier
  // otro, y los actos que alcanzan a varios (el olvido, el nombre de la casa)
  // preguntan por cada uno. Las pantallas leen las del comicio en que está la
  // sesión (`comicioActivo`), con sus condiciones: lo que aún no se publica, o
  // no es de quien mira, no sale.

  // Lo que guarda cada comicio, campo a campo (`#por`): la casa, el ámbito, la
  // configuración y los sellos cambian poco, y quien los lee no despierta con
  // cada fila del libro.
  //
  // La casa de un comicio. Uno que no existe no es de ninguna: con una casa de
  // respaldo, su clave, su puerta y quién coteja en él responderían por ella.
  // Sin casa (`SIN_CASA`), cada lectura da lo que da una casa vacía.
  readonly casaDelComicio = this.#por((id: string): CasaId => this.comicio(id)?.casa ?? SIN_CASA);
  readonly #nombreDelComicio = this.#por((id: string): string => this.comicio(id)?.nombre ?? '');
  readonly #ambitoDe = this.#por((id: string): Ambito => this.comicio(id)?.ambito ?? AMBITO_TODA_LA_ORGANIZACION);
  readonly #configDe = this.#por((id: string): ConfigDelComicio | undefined => this.comicio(id)?.config);
  readonly #congelacionDe = this.#por((id: string): Congelacion | null => this.comicio(id)?.congelacion ?? null);
  readonly #cierreDe = this.#por((id: string): Cierre | null => this.comicio(id)?.cierre ?? null);

  // La congelación que rige en un comicio: la escrita al abrirse su Votación o,
  // hasta entonces, la que se escribiría ahora, que cambia con cada alta y cada
  // firma. De ella se leen el censo, el número de cada cual y las huellas, antes
  // y después: una sola cuenta, que al escribirse deja de rehacerse.
  readonly #congelacionVigente = this.#por((id: string): Congelacion =>
    this.#congelacionDe(id) ?? congelar(this.#censoVivo(id), this.#contribucionesDe(id), this.#cifrasDe(id), this.#semillaDe(id),
      this.#selloDelRegistro(id, 'finPublicacion')));

  // La ratio de votos y el umbral que rigen en un comicio (`congelacion.ts`).
  readonly #cifrasDe = this.#por((id: string) => cifrasQueRigen(this.#congelacionDe(id), this.#configDe(id)), { equal: mismasCasillas });

  // La semilla del sorteo de un comicio (`Comicio.semilla`). Su huella se publica
  // desde que nace (`huellaSemilla`), y ella, con los resultados.
  readonly #semillaDe = this.#por((id: string): string => this.comicio(id)?.semilla ?? '');

  // El censo al día de un comicio: las cuentas cotejadas de su casa que su
  // ámbito alcanza (`censo.ts`).
  readonly #censoVivo = this.#por((id: string): Censado[] => {
    const casa = this.casaDelComicio(id);
    return censoVivo(this.censoDeLaCasaDe(casa), this.cuentasDe(casa), this.#ambitoDe(id));
  });

  // El número de una persona en el censo publicado; los documentos la citan por
  // él y sobrevive al derecho al olvido. Recibe la firma, y no solo el nombre:
  // la de lo que un olvido anuló o retiró se busca por `filaOlvidada`.
  //
  // Se sirve con el censo (`censoPublico`): antes de la Votación los números
  // aún cambian, y cumplido el olvido programado ligaría cada nombre a
  // documentos que ya no se publican. Sin censo, o para quien no lee la casa
  // (`leeLaCasa`), da 0, como a quien no está. Los documentos usan el interno
  // (`#numeroEnElCenso`), de cualquier comicio y sin esas condiciones.
  numeroEnElCenso(firma: { readonly nombre: string; readonly filaOlvidada?: number }): number {
    return this.leeLaCasa() && this.censoPublico() ? this.#numeroEnElCenso(this.comicioActivo(), firma) : 0;
  }

  #numeroEnElCenso(id: string, firma: { readonly nombre: string; readonly filaOlvidada?: number }): number {
    return this.#indiceDelCenso(id)(firma.nombre, firma.filaOlvidada);
  }

  // Indexado una vez (`indiceDelCenso`): el libro pregunta por cada fila.
  readonly #indiceDelCenso = this.#por((id: string) => indiceDelCenso(this.#censoNumerado(id)));

  // Traducción entre el número estable de una contribución (sorteo, recuento,
  // olvido) y el público del barajado. Confundirlos atribuye en silencio un voto
  // a otra contribución.
  //
  // El estable dice en qué orden llegaron y, a quien sepa quién firmaba a cada
  // hora, de quién es cada una. Por eso la traducción solo sale, y solo en ese
  // sentido, en lo que se publica con los resultados, que ya llevan la firma
  // de todas (los documentos, la tabla del libro).
  #numeroPublicoDe(id: string, estable: string): string {
    return this.#numeracion(id).publico.get(estable) ?? '';
  }

  // Y la vuelta, para los actos que nombran una contribución por el número que
  // se les sirvió (votar, la espera del duelo). Lo que no es un número público
  // no es ninguna: devolverlo tal cual dejaría nombrar una contribución por su
  // número estable, y la respuesta diría en qué orden se firmó cada una.
  private idEstableDe(id: string): string {
    return this.#numeracion(this.comicioActivo()).estable.get(id) ?? '';
  }

  // Los dos sentidos, indexados una vez: el libro traduce cada fila.
  readonly #numeracion = this.#por((id: string) => ({
    publico: new Map(this.#numeradas(id).map(p => [p.estable, p.id])), estable: new Map(this.#numeradas(id).map(p => [p.id, p.estable]))
  }));

  // Contribuciones que siguen compitiendo en un comicio, y su techo de votos.
  readonly #vivasDe = this.#por((id: string): number => this.#contribucionesDe(id).filter(p => p.estado === 'vigente').length);
  readonly #techoDe = this.#por((id: string): number => techoDeVotos(this.#cifrasDe(id).ratio, this.#vivasDe(id)));

  // El techo que rigió desde que se abrió la Votación, por tramos
  // (`tramosDelTecho`), para la cabecera del libro: con las actas que cuenta el
  // sello del cierre o, mientras se vota, con todas.
  readonly #techosDe = this.#por((id: string): TramoDelTecho[] => {
    const congelacion = this.#congelacionDe(id), alCierre = this.#cierreDe(id)?.huellas.registro.actas;
    return congelacion ? tramosDelTecho(congelacion, this.#contribucionesDe(id),
      this.#registroDe(id).slice(0, alCierre), id as ComicioId) : [];
  });
  readonly #votosDe = this.#por((id: string): number => this.#libroDe(id).filter(esVoto).length);

  // Cada cuántos votos se recalculan los pesos, y cuántos pesan ya
  // (`bloqueDelSorteo`).
  //
  // Las dos cifras de que sale son las de la congelación (`congelar`), y un
  // derecho al olvido no las mueve: con las de hoy, m cambiaría a mitad del
  // libro, y su cabecera atribuiría al sorteo una cadencia que nunca rigió. Los
  // cortes, en cambio, cuentan los votos que quedan, sin los anulados.
  readonly #bloqueSorteo = this.#por((id: string) => {
    const { candidatos, encuentros } = this.#congelacionVigente(id);
    return bloqueDelSorteo(candidatos, encuentros, this.#votosDe(id));
  });
  readonly bloqueSorteo = computed(() => this.#bloqueSorteo(this.#comicioConRecuento()));

  // El comicio de la sesión, para lo que se cuenta de su lista: cuántas
  // compiten, el techo que dan y cada cuántos votos se recalculan los pesos.
  // Desde que se congela, a cualquiera; antes cambia con cada firma, y solo lo
  // sabe su Anfitrión, que ajusta con ello la ratio.
  readonly #comicioConRecuento = computed(() => this.listaCongelada() || this.miRol() === 'Anfitrión' ? this.comicioActivo() : SIN_COMICIO);

  // El recuento con que se sortea: solo los votos de bloques cerrados
  // (`recuentoHasta`). El corte lo fija `bloqueSorteo`, lo mismo que enseña la
  // sala.
  readonly #pesosDelBloque = this.#por((id: string) => recuentoHasta(this.#libroOrdenado(id), this.#bloqueSorteo(id).corte));
  private readonly _pesosBloque = computed(() => this.#pesosDelBloque(this.comicioActivo()));

  // Votos y apariciones de cada contribución, por su identificador estable, y
  // los de un comicio concluido, que son los que se sirven. Se cuentan al
  // cerrarse la votación, se publiquen o no: el cierre sella con ellos la
  // clasificación (`#cierreAhora`).
  readonly #recuentoDelLibro = this.#por((id: string): Recuento =>
    ({ votos: contarVotos(this.#libroOrdenado(id)), vistas: contarApariciones(this.#libroDe(id)) }));
  readonly #recuento = this.#por((id: string) => this.#faseDe(id) === 'Clasificación' ? this.#recuentoDelLibro(id) : null);

  // El documento de Contribuciones, con el número público de cada una, como la
  // tabla, para no tener dos numeraciones bajo el mismo «ID», y con su sal y su
  // hoja (`hojaDeLaFila`). Se descarga con los resultados (`sellado`); su
  // huella la sella antes el cierre.
  readonly #documentoDeContribuciones = this.#por((id: string) => {
    const cabeceras = ['ID', 'Contribución', 'Firma', 'Sal', 'Hoja'];
    const filas = this.#numeradas(id).map(contribucion => [
      contribucion.id,
      contribucion.texto || '',
      this.#numeroEnElCenso(id, firmaDeLaContribucion(contribucion)).toString(),
      contribucion.sal,
      contribucion.hoja
    ]);
    return csvDe(cabeceras, filas);
  });
  // El del comicio de la sesión: entero, es para el servicio; el que se
  // descarga espera a los resultados.
  private readonly documentoDeContribuciones = computed(() => this.#documentoDeContribuciones(this.comicioActivo()));

  // La lista congelada, solo con la hoja de cada contribución
  // (`listaDeHojas`): su huella es el compromiso de la congelación.
  readonly #listaCongeladaCSV = this.#por((id: string) => listaDeHojas(this.#contribucionesDe(id)));

  // La que se descarga: desde que se congela, a quien lee la casa y mientras se
  // publique el censo, que se congela con ella (`censoPublico`). Quien firmó
  // busca en ella su hoja sin esperar a los resultados. No descubre nada: sin
  // las sales, una hoja no dice su texto, y sin la semilla, que se revela al
  // concluir, su puesto no dice el número de la contribución.
  readonly listaCongeladaCSV = computed(() =>
    this.leeLaCasa() && this.censoPublico() ? this.#listaCongeladaCSV(this.comicioActivo()) : '');

  // Huella del documento de Contribuciones, que sí lleva la autoría. La sella
  // el cierre (`#cierreAhora`), y se sirve con el documento (`sellado`).
  readonly #huellaDeContribuciones = this.#por((id: string) => sha256(this.#documentoDeContribuciones(id)));

  // La huella de la lista congelada, que Transparencia compara con la de las
  // hojas que da Contribuciones. Desde que la lista se congela, y no antes: la
  // que se escribiría ahora delataría cada firma, edición o retirada ajena.
  readonly listaHuellaPublicada = computed(() =>
    this.listaCongelada() ? this.#congelacionVigente(this.comicioActivo()).huellas.lista : '');

  // El libro de Comparaciones como se publicó al cierre (`Cierre`), si hoy ya no
  // es aquel, para decir qué ha cambiado (`cambiosEnElLibro`). Mientras siga
  // dando aquella huella, nada: un cambio que se deshace, como renombrar el
  // comicio y volver al nombre de antes, lo devuelve a ella. Los documentos
  // caducados ya no se enseñan, pero se publicaron al cierre, y su huella
  // circula.
  readonly #selloDelLibro = this.#por((id: string) => {
    const comicio = this.comicio(id);
    const cierre = comicio?.cierre;
    if (!comicio || !cierre || sha256(this.#libroSinSello(id).texto) === cierre.huellas.comparaciones) return null;
    return { huella: cierre.huellas.comparaciones, fecha: fechaDelDocumento(limiteDe(comicio.calendario, 'finVotacion')),
      casa: cierre.casa, comicio: cierre.comicio, anonimizadas: cierre.anuladas, nombreTachado: !!cierre.nombreTachado };
  });
  readonly selloComparaciones = computed(() => this.#selloDelLibro(this.comicioActivo()));

  // Recuento del libro (`cuentaDelLibro`). El que se sirve espera a los
  // resultados, como su documento, y sus cifras salen con él. La sala de
  // votación cuenta los votos con `bloqueSorteo`.
  readonly #resumenDelLibro = this.#por((id: string) => cuentaDelLibro(this.#libroDe(id)));
  readonly libroComparaciones = computed(() =>
    this.#resultadosDeLaCasa() ? this.#resumenDelLibro(this.comicioActivo()) : LIBRO_SIN_PUBLICAR);

  // Una fila del libro como se publica: fecha, hora, acción y votante. Se guarda
  // con números estables y se publica con los públicos, como la tabla: la prosa
  // del acto se escribe aquí (`textoDelActo`).
  #filaPublicada(id: string, fila: FilaDelLibro): [string, string, string, string] {
    const publico = (estable: string) => this.#numeroPublicoDe(id, estable);
    const accion = textoDelActo(fila.tipo === 'emparejamiento'
      ? { tipo: 'emparejamiento', contendientes: [publico(fila.contendientes[0]), publico(fila.contendientes[1])] }
      : fila.tipo === 'voto' ? { tipo: 'voto', gana: publico(fila.gana) } : { tipo: 'anulado' });
    return [fechaDelDocumento(fila.fechada), horaDelDocumento(fila.fechada), accion,
      this.#numeroEnElCenso(id, firmaDeLaFila(fila)).toString()];
  }

  // La cadena del libro: de cada fila, el par de su duelo, su hoja y su
  // eslabón.
  //
  // El par (`parPublicado`) sale de la primera fila del duelo (el
  // emparejamiento o, si se anuló, su primera fila anulada), y el voto lo
  // hereda. La hoja (`hojaDeLaFila`) resume la acción y el par con la sal de la
  // fila, y el eslabón (`eslabonDe`) encadena esa hoja, la hora y el votante
  // desde la huella de la lista congelada. Una fila que anuló un olvido
  // conserva la hoja que tenía (`FilaDelLibro`), porque sin su contenido ni su
  // sal no se rehace, y con ella su eslabón sale el mismo. Un olvido no cambia
  // ninguna otra fila publicada (los números del censo y de la lista son los de
  // la congelación), así que el eslabón que recibió cada voto (`#acusar`) es el
  // que se publica.
  //
  // Los de una fila se guardan con ella mientras no cambie de qué salen: con
  // cada voto se rehacen solo los suyos, y no los de todo el libro.
  readonly #encadenadas = new WeakMap<FilaDelLibro, FilaEncadenada>();
  readonly #eslabones = this.#por((id: string): Map<number, FilaEncadenada> => {
    const pares = new Map<number, string>(), cadena = new Map<number, FilaEncadenada>();
    let anterior = this.#congelacionVigente(id).huellas.lista;
    for (const fila of this.#libroOrdenado(id)) {
      const publicada = this.#filaPublicada(id, fila), delDuelo = pares.get(fila.duelo) ?? '';
      const de = [anterior, delDuelo, ...publicada];
      let hecha = this.#encadenadas.get(fila);
      if (!hecha || !mismaLista(hecha.de, de)) {
        const [fecha, hora, accion, votante] = publicada, par = delDuelo || parPublicado(votante, accion, fecha, hora);
        const hoja = fila.tipo === 'anulado' && fila.hoja ? fila.hoja : hojaDeLaFila(salDe(fila), [accion, par]);
        hecha = { de, par, hoja, eslabon: eslabonDe(anterior, [fecha, hora, votante, hoja]) };
        this.#encadenadas.set(fila, hecha);
      }
      pares.set(fila.duelo, hecha.par);
      cadena.set(fila.n, hecha);
      anterior = hecha.eslabon;
    }
    return cadena;
  });

  // El acuse de un voto recién escrito (`Acuse`), que se lleva el dispositivo de
  // quien vota.
  #acusar(id: string, votante: string, n: number) {
    const eslabon = this.#eslabones(id).get(n)?.eslabon;
    const fila = this.#libroOrdenado(id).findIndex(l => l.n === n) + 1;
    if (!eslabon || !fila) return;
    this.#ponerAparte('acuses', a => a.de === votante && a.comicio === id, { de: votante, comicio: id, fila, eslabon });
  }

  readonly miAcuse = this.#miPrueba('acuses');

  // Anota el justificante (`Justificante`) de una fila que el dispositivo de
  // quien está en la sesión acaba de ver: el duelo que se le sirve, nuevo o
  // pendiente, o el voto que emite. Guarda lo que vio, la pareja como se le
  // enseña o la que eligió (`accionVista`), no lo que el servicio escribió. Con
  // los justificantes se descubren, al cierre, un duelo que el servicio
  // sorteara a su nombre sin enseñárselo (para saltarle una extracción de su
  // flujo), un voto que no emitió y uno escrito del revés.
  #justificar(id: string, n: number, accion: string) {
    const yo = this.miNombre(), libro = this.#libroOrdenado(id);
    const fila = libro.findIndex(l => l.n === n) + 1, eslabon = this.#eslabones(id).get(n)?.eslabon;
    if (!yo || !fila || !eslabon) return;
    const suyo = this.aparte.justificantes().find(j => j.de === yo && j.comicio === id);
    if (suyo?.filas.some(f => f.fila === fila)) return;
    const previas = suyo?.previas ?? libro.filter(l => l.tipo !== 'anulado' && l.votante === yo && l.n !== n).length;
    this.#ponerAparte('justificantes', j => j.de === yo && j.comicio === id,
      { de: yo, comicio: id, previas, filas: [...suyo?.filas ?? [], { fila, accion, eslabon }] });
  }

  readonly misJustificantes = this.#miPrueba('justificantes');

  // Anota el testigo del cierre (`Testigo`) cuando se cierra la votación del
  // comicio de la sesión y el servicio aún no ha escrito su cierre: es lo que
  // le enviaría en ese instante al dispositivo de quien está en ella. Quien
  // entra con la votación ya cerrada no lo anota: no vio cómo acababa.
  #anotarElTestigo() {
    const yo = this.miNombre(), id = this.comicioActivo(), comicio = this.comicio(id);
    if (!comicio || comicio.cierre || !comicio.congelacion || this.faseDe(id) !== 'Clasificación') return;
    const libro = this.#libroOrdenado(id), ultima = libro.at(-1);
    const eslabon = ultima ? this.#eslabones(id).get(ultima.n)?.eslabon : '';
    if (eslabon === undefined) return;
    this.#ponerAparte('testigos', t => t.de === yo && t.comicio === id, { de: yo, comicio: id, filas: libro.length, eslabon });
  }

  readonly miTestigo = this.#miPrueba('testigos');

  // Toma el testigo del registro (`TestigoDelRegistro`) de un comicio, el de la
  // sesión si no se dice: tras un acta que firma quien está en ella (`#anotar`,
  // y al convocar, `#nacerComicio`), y al escribir el servicio sus dos sellos
  // (`alDia`). Sustituye al que guardaba solo si el registro sigue pasando por
  // él, con su eslabón en el mismo sitio. Si no, el anterior es la prueba, y se
  // queda.
  #anotarElRegistro(id: string = this.comicioActivo()) {
    if (!this.leeLaCasa()) return;
    const yo = this.miNombre(), registro = this.actasDe(id), ultima = registro.at(-1);
    const suyo = (t: TestigoDelRegistro) => t.de === yo && t.comicio === id, antes = this.aparte.testigosDelRegistro().find(suyo);
    if (!ultima || (antes && registro[antes.actas - 1]?.eslabon !== antes.eslabon)) return;
    this.#ponerAparte('testigosDelRegistro', suyo, { de: yo, comicio: id, actas: registro.length, eslabon: ultima.eslabon });
  }

  readonly miTestigoDelRegistro = this.#miPrueba('testigosDelRegistro');

  // El libro como sale de sus filas: su cabecera, que dice qué es y cómo
  // repetir el sorteo, y el documento entero. Es el que se publica al cierre.
  readonly #libroSinSello = this.#por((id: string) => {
    const libro = this.#resumenDelLibro(id), congelacion = this.#congelacionVigente(id), calendario = this.calendarioDe(id);
    const casa = this.#nombreDe(this.casaDelComicio(id)), comicio = this.#nombreDelComicio(id);
    const cuando = (instante: Instante) => ({ fecha: fechaDelDocumento(instante), hora: horaDelDocumento(instante) });
    // Cada línea, la almohadilla en su celda y la frase en la siguiente
    // (`lineaDeCabecera`): los nombres de la casa y del comicio los elige otro,
    // y sueltos tras una coma podrían importarse como fórmula.
    const cabecera = [
      lineaDelLibro(comicio, casa),
      lineaDeLasFilas(libro),
      // Cuándo se pudo votar: ninguna fila cae fuera, y cada cual lo comprueba
      // con las horas de las filas, sin el calendario.
      lineaDeLaVotacion(cuando(limiteDe(calendario, 'finPublicacion')), cuando(limiteDe(calendario, 'finVotacion'))),
      // Semilla y cadencia, que no están en otro documento: con ellas y la lista
      // publicada, cualquiera repite el sorteo. La semilla va con el acta del
      // registro que la comprometió al nacer el comicio, citada y no
      // recalculada: quien guardó el registro comprueba que es la misma, y
      // cualquiera, que la semilla da su huella. Siguen la huella de la lista
      // congelada, que entra en cada extracción, y la del censo congelado, que
      // da a cada votante el número con que firma. El libro se publica al
      // concluir: hasta entonces, la semilla no sale de aquí.
      lineaDeLaSemilla(this.#semillaDe(id)),
      this.#citaDelCompromiso(id),
      lineaDeLaLista(congelacion.huellas.lista),
      lineaDelCenso(congelacion.huellas.censo),
      // La cadencia, y de dónde sale (`tamanoDeBloque`): las vigentes y los
      // encuentros previstos al abrirse la Votación, que un olvido no mueve.
      lineaDeLaCadencia(this.#bloqueSorteo(id).m),
      lineaDeLosEncuentros(congelacion.candidatos, congelacion.censo.length, techoDeVotos(congelacion.ratio, congelacion.candidatos)),
      // El techo que rigió, para comparar con él los votos de cada cual.
      ...this.#lineasDelTecho(id),
    ];
    if (libro.sinVotar > 0) {
      cabecera.push(lineaDeLosSinVotar(libro.sinVotar));
    }
    // Dos sellos del registro administrativo, que se publica al día: cómo
    // estaba al abrirse la Votación, que lo selló la congelación, y al
    // concluir, que se sella con el libro. Quien descargue el registro
    // comprueba que los dos siguen en él. Con el cierre escrito, el segundo es
    // el suyo: un acta anotada después con el día de la DEMO movido atrás no lo
    // mueve.
    cabecera.push(lineaDelSello('al abrirse la Votación', congelacion.huellas.registro));
    cabecera.push(lineaDelSello('al cerrarse la votación', this.#cierreDe(id)?.huellas.registro ?? this.#selloDelRegistro(id, 'finVotacion')));
    // La cadena: cómo se rehace el eslabón de cada fila, que es el acuse de
    // quien la firma.
    cabecera.push('cada fila lleva una sal al azar, una hoja y un eslabón: la hoja es el SHA-256 de la sal, dos puntos y sus celdas de acción y par, '
      + 'como se publican, y el eslabón, el del eslabón de la anterior, dos puntos y sus celdas de fecha, hora, votante y hoja; '
      + 'la primera encadena con la huella de la lista congelada, y una fila anulada pierde su sal y conserva su hoja');

    const eslabones = this.#eslabones(id);
    const filas = this.#libroOrdenado(id).map((fila, i) =>
      [(i + 1).toString(), ...this.#filaPublicada(id, fila), eslabones.get(fila.n)!.par, salDe(fila), eslabones.get(fila.n)!.hoja, eslabones.get(fila.n)!.eslabon]);
    const cuerpo = csvDe(['ID', 'Fecha (UTC)', 'Hora (UTC)', 'Acción', 'Votante', 'Par', 'Sal', 'Hoja', 'Eslabón'], filas);
    return { cabecera, cuerpo, texto: cabecera.map(lineaDeCabecera).join('\n') + '\n' + cuerpo, casa, comicio, anonimizadas: libro.anonimizadas };
  });

  // Las líneas de la cabecera del libro que dicen el techo de votos: el de la
  // apertura de la Votación, con la ratio fijada entonces y las vigentes, y
  // cada vez que un olvido lo bajó, desde qué acta del registro.
  #lineasDelTecho(id: string): string[] {
    const [primero, ...siguientes] = this.#techosDe(id);
    if (!primero) return [];
    return [
      lineaDelTecho(primero.techo, this.#cifrasDe(id).ratio, primero.vigentes),
      ...siguientes.map(({ desde, vigentes, techo }) =>
        lineaDeLaBaja(desde!.ordinal, fechaDelDocumento(desde!.fechada), horaDelDocumento(desde!.fechada), vigentes, techo))
    ];
  }

  // La línea de la cabecera del libro que cita el acta de la semilla: su
  // ordinal en el registro administrativo, su hora y la huella que dice.
  #citaDelCompromiso(id: string): string {
    const compromiso = this.#compromisoDeLaSemilla(id);
    if (!compromiso) return SIN_COMPROMISO;
    return lineaDelCompromiso(compromiso.ordinal, fechaDelDocumento(compromiso.fechada), horaDelDocumento(compromiso.fechada), compromiso.huella);
  }

  // El libro que se descarga hoy: el de `#libroSinSello`, mientras dé la huella
  // publicada; si ya no la da (`#selloDelLibro`), con esa huella en su cabecera
  // y lo que ha cambiado desde entonces, porque lo que circula es el archivo.
  readonly #libroCSV = this.#por((id: string) => {
    const libro = this.#libroSinSello(id);
    const sello = this.#selloDelLibro(id);
    if (!sello) return libro.texto;
    // Que este archivo lleve dentro aquella huella es consecuencia, no causa:
    // explicaría cualquier cambio, y no se cuenta entre lo que cambió. Si lo
    // que consta (las filas que anuló un olvido, los nombres) no lo explica, se
    // dice. La viñeta es una semirraya: con un guion al principio, la celda
    // llevaría delante un apóstrofo, como si fuera una fórmula.
    const cambios = cambiosEnElLibro(sello, libro);
    const cabecera = [...libro.cabecera,
      `${PUBLICADA_AL_CIERRE}${sello.huella} (${sello.fecha})`,
      'la huella de ESTE archivo ya no coincide con aquella, ni puede volver a coincidir, porque la lleva dentro',
      ...(cambios.length ? ['lo que ha cambiado desde entonces:', ...cambios.map(cambio => `– ${cambio}`)]
        : [SIN_EXPLICACION_DEL_LIBRO])];
    return cabecera.map(lineaDeCabecera).join('\n') + '\n' + libro.cuerpo;
  });

  // El libro en el orden de los hechos, el de su ordinal, con el que sortea el
  // servicio.
  readonly #libroOrdenado = this.#por((id: string) => [...this.#libroDe(id)].sort((a, b) => a.n - b.n));

  // El registro administrativo descargable, en el orden en que se firmó.
  readonly #registroCSV = computed(() => {
    const cabeceras = ['ID', 'Fecha (UTC)', 'Hora (UTC)', 'Actor', 'Acción', 'Sal', 'Hoja', 'Eslabón'];
    const filas = this.registro().map((acta, i) =>
      [(i + 1).toString(), fechaDelDocumento(acta.fechada), horaDelDocumento(acta.fechada), acta.actor, acta.accion,
        acta.sal, acta.hoja, acta.eslabon]);
    return csvDe(cabeceras, filas);
  });

  // La huella de la semilla del sorteo (`semillaNueva`), desde que el comicio
  // nace, a quien esté en él: no lleva nada de nadie. Se lee del acta que la
  // comprometió (`#compromisoDeLaSemilla`), no de la semilla de hoy:
  // recalculada, diría siempre que cuadra.
  readonly huellaSemilla = computed(() => this.#compromisoDeLaSemilla(this.comicioActivo())?.huella ?? '');

  // El acta del registro con que un comicio comprometió su semilla: su huella,
  // su ordinal en el registro que publica (`sellado`) y su hora, que cita la
  // cabecera del libro.
  readonly #compromisoDeLaSemilla = this.#por((id: string) => {
    const compromiso = compromisoDeLaSemilla(this.#registroDe(id));
    return compromiso && { huella: compromiso.acta.huella, ordinal: compromiso.ordinal, fechada: compromiso.acta.fechada };
  });

  // La lista por el número público de cada contribución (`id`), el de su
  // congelación (`listaNumerada`): en orden alfabético, las primeras se leerían
  // más. El estable va en `estable`. Sin recuento ni nada de quien mira: es del
  // comicio.
  readonly #numeradas = this.#por((id: string): ContribucionNumerada[] =>
    listaNumerada(this.#contribucionesDe(id), this.#congelacionVigente(id)).map(({ numero, contribucion }) => ({
      id: numero.toString(),
      estable: contribucion.id,
      // Lo que se lee de ella: de la retirada, sus rótulos.
      texto: textoDe(contribucion),
      firmante: firmanteDe(contribucion),
      retirada: contribucion.estado === 'retirada',
      // Sin su fila, la contribución retirada se atribuiría a otra fila del
      // censo.
      filaOlvidada: contribucion.estado === 'retirada' ? contribucion.fila : undefined,
      // Lo que la lista congelada compromete de ella: su sal, si la conserva,
      // y su hoja (`listaDeHojas`).
      sal: contribucion.estado === 'vigente' ? contribucion.sal ?? '' : '',
      hoja: contribucion.hoja ?? ''
    })));

  // La misma, la del comicio de la sesión, como la ve quien mira: con el
  // recuento, la visibilidad y cuál es la suya. Entera, es para el servicio;
  // las pantallas leen `contribuciones`. El recuento es el resultado provisional
  // y no se sirve hasta los resultados, porque influiría en quien aún no ha
  // votado (el sorteo usa `#pesosDelBloque`, que lee el libro por su cuenta);
  // la visibilidad espera a lo mismo, porque revela los pesos del sorteo.
  private readonly _contribucionesNumeradas = computed<ContribucionDelComicio[]>(() => {
    const id = this.comicioActivo();
    const recuento = this.resultadosPublicos() ? this.#recuento(id) : null;
    const yo = this.miNombre();
    return this.#numeradas(id).map(p =>
      ({ ...p, ...votosDe(recuento?.votos, p.estable), vistas: recuento?.vistas.get(p.estable) ?? 0, propia: p.firmante === yo }));
  });

  // La lista que se sirve: entera con los resultados, a quien lee la casa, y si
  // no, solo la propia. Contribuciones la da por no publicada, y en la Votación
  // cada votante lee solo los pares que le tocan (`proponerComparacion`): una
  // lista pública a mitad de comicio dejaría elegir favorito de antemano y
  // coordinar el voto. La condición va aquí, como en `clasificacion`. Ninguna
  // lleva su número estable, que dice en qué orden se firmó cada una
  // (`#numeroPublicoDe`). Hasta que la lista se congela, la propia tampoco
  // lleva el público, que es provisional y cambia con cada firma, edición o
  // retirada ajena:
  //   - delataría esa actividad;
  //   - quien firmara al final del plazo podría retocar su texto hasta obtener
  //     el número que quisiera, que decide los empates y el sitio en el bombo.
  // La sala de publicación no lo necesita: la propia es una sola, y se retira
  // sin nombrarla (`retirar`).
  readonly contribuciones = computed<ContribucionServida[]>(() => {
    const todas = this.#resultadosDeLaCasa(), congelada = this.listaCongelada();
    return this._contribucionesNumeradas().filter(p => todas || p.propia)
      .map(({ estable, ...p }) => congelada ? p : { ...p, id: '' });
  });

  // Actividad de la identidad de la sesión: sus votos y sus contribuciones
  // vigentes.
  readonly actividadPropia = computed<ActividadPropia>(() => {
    const yo = this.miNombre(), id = this.comicioActivo();
    return { votosDados: votosDados(yo, this.#libroDe(id)), firmadas: this.#contribucionesDe(id).filter(p => firmanteDe(p) === yo).length };
  });

  // El ámbito de un comicio, a quien lee su casa (`leeLaCasa`): sus
  // excepciones nombran a personas, como el acta que lo declara en su registro.
  // A los demás se les da el de toda la organización, como para un comicio que
  // no existe.
  ambitoDe(id: string): Ambito {
    const comicio = this.comicio(id);
    return comicio && this.leeLaCasa() && comicio.casa === this.casaActiva() ? comicio.ambito : AMBITO_TODA_LA_ORGANIZACION;
  }

  // El censo de un comicio, al día hasta que se abre la Votación (`censoVivo`)
  // y congelado desde entonces (`censoCongelado`). Derivado, no puede discrepar
  // del de la casa. No mira la sesión: es para el servicio, y con `private`,
  // para las comprobaciones.
  private readonly censoDe = this.#por((id: string): Censado[] => {
    const congelada = this.#congelacionDe(id);
    return congelada ? censoCongelado(this.censoDeLaCasaDe(this.casaDelComicio(id)), congelada.censo) : this.#censoVivo(id);
  });

  // Ese censo con la actividad de cada cual: si firmó y cuántos votos dio. Tras
  // un derecho al olvido con el censo publicado, la fila queda tachada en su
  // sitio. Libro y contribuciones se recorren una vez, no una por persona.
  readonly #censoConActividad = this.#por((id: string) => {
    const votos = new Map<string, number>();
    for (const l of this.#libroDe(id)) {
      if (esVoto(l)) votos.set(l.votante, (votos.get(l.votante) ?? 0) + 1);
    }
    // Las retiradas, por su fila; las vigentes, por el nombre de quien firma.
    const contribuciones = this.#contribucionesDe(id);
    const firmantes = new Set<string>(contribuciones.flatMap(p => p.estado === 'vigente' ? [p.firmante] : []));
    const firmasOlvidadas = new Set<number>(contribuciones
      .flatMap(p => p.estado === 'retirada' && p.fila !== undefined ? [p.fila] : []));

    return this.censoDe(id).map(u => ({
      fila: u.id,
      nombre: u.nombre,
      vinculo: u.vinculo,
      firmo: firmantes.has(u.nombre) || firmasOlvidadas.has(u.id),
      // Las filas anuladas no cuentan: `esVoto` las descarta.
      votosDados: votos.get(u.nombre) ?? 0
    }));
  });

  // El documento del censo, entero, y su huella. Lleva solo identidades, no
  // actividad, para que su huella no cambie durante el comicio. Se descarga con
  // las condiciones de su tabla (`sellado`).
  readonly #censoCSV = this.#por((id: string) => documentoDelCenso(
    this.#censoNumerado(id).map(u => ({ numero: u.id, nombre: u.nombre, vinculo: u.vinculo }))));
  readonly #huellaDelCenso = this.#por((id: string) => sha256(this.#censoCSV(id)));

  // El censo por el número público de cada fila, el de su congelación
  // (`congelar`): una baja no renumera a nadie. Entero, es para el servicio: se
  // sirve en `participantes` y en su documento, que es el que lee su tabla.
  readonly #censoNumerado = this.#por((id: string) =>
    censoNumerado(this.#censoConActividad(id), this.#congelacionVigente(id).censo));
  // El del comicio de la sesión.
  private readonly _censoNumerado = computed(() => this.#censoNumerado(this.comicioActivo()));

  // El censo que se sirve: publicado, como su documento (`sellado`).
  // La actividad de cada fila, si firmó y cuántos votos dio, sale con los
  // resultados, como en su tabla (`conResultados`): antes, a mitad de comicio,
  // diría quién falta por votar. Quién está en el comicio, sin número, lo dice
  // `censoDelComicio`.
  readonly participantes = computed<FilaDelCenso[]>(() => !this.leeLaCasa() || !this.censoPublico() ? []
    : this.resultadosPublicos() ? this._censoNumerado()
    : this._censoNumerado().map(({ firmo, votosDados, ...fila }) => fila));

  // El nombre de la casa en que está la sesión.
  readonly nombreDeLaCasa = computed(() => this.#nombreDe(this.casaActiva()));
  // Los topes del comicio de la sesión; fuera de un comicio, ninguno: ni un
  // voto ni un carácter. Su calendario lo da `calendario`.
  readonly config = computed<ConfigDelComicio>(() => this.#configDe(this.comicioActivo()) ?? SIN_CONFIG);
  readonly marco = this._marco.asReadonly();

  // Los comicios del servicio (`ComicioDelServicio`), para Espacios y los
  // Inicios del Técnico y de la Dirección. A una cuenta de casa, ninguno: los
  // de la suya los lista `comiciosDeLaCasa`.
  readonly comiciosDelServicio = computed<ComicioDelServicio[]>(() => this.#sesionDelServicio() ? this.#comiciosDelServicio() : []);

  // Con la misma lista mientras no cambie ninguna de sus filas: el libro de un
  // comicio crece sin que la lista se repinte.
  readonly #comiciosDelServicio = computed<ComicioDelServicio[]>(() => this.#todosLosComicios().map(c => ({
    id: c.id, casa: c.casa, nombre: c.nombre, anfitrion: this.#anfitrionDe(c.casa) ?? ''
  })), { equal: mismasFilas });

  // ---- El comicio de la sesión: su fase y lo que publica ----

  // Fuera de un comicio (sin sesión, la Dirección, el Técnico sin visita) no
  // hay calendario ni fase, y sus lecturas lo dicen (`null`): ninguna se toma
  // de otro comicio. Lo demás que se lee de «este comicio» da entonces lo que
  // da uno en el que no se ha abierto nada: ni sala, ni lista, ni plazo.

  // Fase del comicio de la sesión, derivada de su calendario: Programado →
  // Registro → Verificación → Publicación → Votación → Clasificación. Fuera de
  // un comicio, ninguna. Como la de cualquiera (`#faseDe`), se recalcula con
  // cada latido y solo avisa cuando cambia.
  readonly fase = computed(() => this.#faseDe(this.comicioActivo()));

  // Si lista y censo ya están congelados: desde la Votación
  // (`conListaCongelada`). La leen también las condiciones de lo que la
  // congelación escribe (el número de cada contribución y su huella), que así
  // no se rehacen con cada latido.
  readonly listaCongelada = computed(() => conListaCongelada(this.fase()));

  // Qué publica, y si ya cumplió su olvido programado (`publicaElCenso` y
  // `publicaLosResultados`, en `reglas.ts`).
  readonly documentosCaducados = computed(() => this.#olvidoCumplido(this.comicioActivo()));
  readonly censoPublico = computed(() => publicaElCenso(this.fase(), this.documentosCaducados()));
  readonly resultadosPublicos = computed(() => publicaLosResultados(this.fase(), this.documentosCaducados()));

  // Y a quién se sirven: a quien lee la casa (`leeLaCasa`), como su censo y su
  // registro. La lista y el libro llevan el nombre de quien firma y de quien
  // vota, y sus documentos, su número en el censo: quien no ha entrado, la
  // Dirección y el Técnico sin visita no leen nada de eso.
  readonly #resultadosDeLaCasa = computed(() => this.resultadosPublicos() && this.leeLaCasa());

  // El aviso de los cuatro documentos caducados, con el plazo y desde cuándo.
  readonly avisoDeOlvido = computed(() => textoDelOlvido(DIAS_DE_OLVIDO, this.momentoDelOlvido()));

  // El instante en que caducan los documentos (`instanteDelOlvidoDe`).
  instanteDelOlvido(): number | null {
    const calendario = this.calendario();
    return calendario ? instanteDelOlvidoDe(calendario) : null;
  }

  // Su día, en la zona del comicio: el que dicen el aviso y la lista de los
  // documentos.
  fechaDelOlvido(): string {
    const calendario = this.calendario(), instante = this.instanteDelOlvido();
    return calendario && instante !== null ? fechaEnZona(calendario.huso, instante) : '';
  }

  // Y ese momento, dicho como `momentoDelHito`.
  momentoDelOlvido(): string {
    return dicho(this.#momentoDelOlvido());
  }
  #momentoDelOlvido(): Momento | null {
    const calendario = this.calendario(), instante = this.instanteDelOlvido();
    if (!calendario || instante === null) return null;
    const zona = calendario.huso === zonaConocidaDelNavegador() ? '' : `, ${horaDeLaZona(calendario.huso)}`;
    return { fecha: fechaLegible(this.fechaDelOlvido()), hora: horaEnZona(calendario.huso, instante) + zona };
  }

  // El calendario del comicio de la sesión, y el de uno cualquiera. Uno que no
  // existe no tiene: da un error en vez de inventar una fase.
  readonly calendario = computed<CalendarioComicio | null>(() => this.#calendarioDe(this.comicioActivo()) ?? null);
  calendarioDe(id: string): CalendarioComicio {
    const calendario = this.#calendarioDe(id);
    if (!calendario) throw new RangeError(`El comicio ${id} no tiene calendario.`);
    return calendario;
  }
  readonly #calendarioDe = this.#por((id: string): CalendarioComicio | undefined => this.comicio(id)?.calendario);

  // Cuándo cambia de fase un comicio, el de la sesión si no se dice otro:
  // «30/09/2026 a las 12:00». La zona se nombra, con su nombre corriente («a las
  // 12:00, hora de Madrid»), salvo que sea la de quien lee, también donde la
  // hora va sola (un sello); `breve` la calla en la segunda fecha de un texto
  // que ya la dijo con la primera. El inicio (la frontera que abre el Registro)
  // se dice igual: «a las 12:00», sin la zona, se leería como el mediodía de
  // quien lee. El acceso lo pide de un comicio distinto del de la sesión: el de
  // la fase que se escoge. De un comicio que no existe no hay momento que decir.
  momentoDelHito(hito: Frontera, breve = false, id: string = this.comicioActivo()): string {
    return dicho(this.#momentoDelHito(hito, breve, id));
  }
  #momentoDelHito(hito: Frontera, breve = false, id: string = this.comicioActivo()): Momento | null {
    const calendario = this.#calendarioDe(id);
    if (!calendario) return null;
    const zona = breve || calendario.huso === zonaConocidaDelNavegador() ? '' : `, ${horaDeLaZona(calendario.huso)}`;
    return { fecha: fechaAnunciada(calendario, hito), hora: `12:00${zona}` };
  }

  // El día de un hito, que el calendario dice «jue, 19/11», con el año si no
  // es el de hoy (`app-dia`): la fecha y el hoy que decide el año, el del
  // comicio, como en `plazoDelHito`. Lo lleva la chapa de lo que aún no ha
  // abierto, que es una palabra corta: el momento entero, con su hora y su
  // zona, lo dice «Ahora» cuando es el plazo del acto.
  diaDelHito(hito: HitoDelComicio): { fecha: string; hoy: string } | null {
    const calendario = this.calendario();
    if (!calendario) return null;
    return { fecha: fechaDelLimite(calendario, hito), hoy: fechaEnZona(calendario.huso, this.instanteDe(this.comicioActivo())) };
  }

  // El plazo entero de un hito por venir, para «Ahora»: el momento y después lo
  // que queda («18/10/2026 a las 12:00, hora de Madrid, dentro de 1 día y 19
  // horas»). Cuenta, como `resumenDeLaFase`, desde el reloj del comicio
  // mientras corre (`#enCurso`): uno retenido en su Votación (`instanteDe`) la
  // cierra a su hora, y hasta entonces se cuenta lo que falta.
  plazoDelHito(hito: HitoDelComicio): string {
    const calendario = this.calendario();
    if (!calendario) return '';
    const fin = limiteDe(calendario, hito);
    return `${this.momentoDelHito(hito)}, ${dentroDe(fin, this.#enCurso(this.comicioActivo()))}`;
  }

  // ---- El reloj ----

  // La hora real con que se lee y se decide todo: la del último latido
  // (`latir`). Lo que se pinta no cambia entre dos latidos: en desarrollo,
  // Angular repasa las vistas a cualquier hora (`main.ts`), y vería moverse sin
  // aviso lo que leyera el reloj.
  private _latido = signal(Date.now());

  // Un latido: lee el reloj, que el servicio no lee en ningún otro sitio, y
  // cierra con esa hora lo que el calendario deje atrás (`alDia`). A medianoche
  // avanza la fecha real, y el día de la DEMO con ella (`fijarDia`): el viaje
  // es de N días, no hasta una fecha. Late al arrancar, cada segundo y al
  // empezar cada acto (`#acto`).
  private latir() {
    this._latido.set(Date.now());
    this.alDia();
    const hoy = PolivozService.fechaDe(this._latido());
    if (hoy !== this._hoyReal()) this.fijarDia(this._desfaseDeLaDemo(), hoy);
  }

  // Un latido que no espera al segundo siguiente: lo pide la sala de votación
  // al cumplirse la espera, para que las firmas lleguen con ella.
  readonly ponerEnHora = this.#acto(() => {});

  // El presente de la DEMO (`presenteDeLaDemo`). Lo lee también el formulario de
  // convocatoria, para ofrecer lo que el guardado admite.
  ahora(): Instante {
    return presenteDeLaDemo(this._latido(), this._desfaseDeLaDemo());
  }

  // La hora de un acto en el registro o en el correo, que no retroceden
  // (`trasLoEscrito`). Con horas hacia atrás, el registro, que se lee en el
  // orden de sus actas, diría que alguien emitió un código antes de tener el
  // rol, y lo que llega por correo se daría por leído. El libro, que mide además
  // lo que pasa entre filas, lleva su propia cuenta (`#horaEnElComicio`).
  private instanteTras(filas: readonly { fechada: Instante }[]): Instante {
    return trasLoEscrito(this.ahora(), filas);
  }

  // La hora de lo que se hace ahora en un comicio, una fila de su libro o una
  // firma: la suya (`instanteDe`) o, si ya van por delante, justo después de lo
  // último de su libro y del registro de su casa. Con ella se decide si cabe y
  // con ella se fecha. Así:
  //   - el libro no retrocede, y el sorteo se rehace en su orden;
  //   - entre un emparejamiento y su voto sigue a la vista la espera que hubo;
  //   - cada fila va detrás de lo que la hizo posible, la activación y el rol de
  //     quien vota, y del último olvido, desde cuya acta cambia el sorteo.
  // La regla es la del registro y el correo (`trasLoEscrito`).
  #horaEnElComicio(id: string): Instante {
    return trasLoEscrito(this.instanteDe(id), [...this.#libroDe(id), ...this.#registroDeLaCasa(this.casaDelComicio(id))]);
  }

  // La hora de nacimiento de un comicio en su casa (`horaDeNacimiento`). Los de
  // otras casas no cuentan: lo que una firmó con el día adelantado fecharía por
  // delante al nuevo, y adelantaría su fase.
  #horaDeNacimiento(desde: Instante, casa: string): Instante {
    return horaDeNacimiento(desde, this.comiciosDe(casa).map(c => c.convocado));
  }

  // La hora con que nacería un comicio: convocado en la casa de la sesión, la
  // de las actas de la casa (`#horaDeLaCasa`); desplegado con una casa nueva, la
  // de la DEMO. Su inicio ha de ser posterior: tras un viaje atrás, la hora de
  // la casa va por delante del día, y la convocatoria quedaría fechada después
  // de abrirse su propio Registro.
  #horaDeUnComicioNuevo(enLaCasa: boolean): Instante {
    return enLaCasa ? this.#horaDeNacimiento(this.#horaDeLaCasa(this.casaActiva()), this.casaActiva())
      : this.ahora();
  }

  // Los inicios convocables ahora en una zona y día de la semana, los que
  // admitirían `convocarComicio` o, con una casa nueva, `desplegar`. Los
  // candidatos se guardan por día y el latido solo los filtra. El día sale del
  // mismo instante del filtro y se cuenta desde dos días antes, para cubrir la
  // diferencia entre UTC y la zona. Lanza RangeError si la zona o el día no
  // valen.
  iniciosConvocables(huso: string, diaDeCierre: number, cuantos = INICIOS_CONVOCABLES, enLaCasa = true): CalendarioComicio[] {
    const ahora = this.#horaDeUnComicioNuevo(enLaCasa);
    const ancla = Math.floor(ahora / DIA_MS) * DIA_MS - 2 * DIA_MS;
    const clave = `${ancla}|${huso}|${diaDeCierre}|${cuantos}`;
    let candidatos = this._candidatosDeInicio.get(clave);
    if (!candidatos) {
      candidatos = iniciosPosibles(huso, diaDeCierre, ancla, cuantos + 2);
      if (this._candidatosDeInicio.size > 32) this._candidatosDeInicio.clear();
      this._candidatosDeInicio.set(clave, candidatos);
    }
    return candidatos.filter(c => limiteDe(c, 'inicio') > ahora).slice(0, cuantos);
  }
  private readonly _candidatosDeInicio = new Map<string, CalendarioComicio[]>();

  // Fase de cualquier comicio, derivada solo de su calendario. De uno que no
  // existe, da un error.
  faseDe(id: string): Fase {
    const fase = this.#faseDe(id);
    if (fase === null) throw new RangeError(`El comicio ${id} no tiene calendario.`);
    return fase;
  }

  // La misma, o ninguna si el comicio no existe. Se recalcula con cada latido,
  // como las cuentas atrás y las barras, pero solo avisa cuando la fase cambia:
  // una derivada que cambiara con el latido arrastraría la lista, su numeración
  // y los documentos con su huella.
  readonly #faseDe = this.#por((id: string): Fase | null => {
    const calendario = this.#calendarioDe(id);
    return calendario ? faseDelCalendario(calendario, this.instanteDe(id)) : null;
  });

  // Si un comicio ya cumplió su olvido programado, avisando solo cuando cambia.
  // Lo dicen `documentosCaducados`, del de la sesión, y el parte de guardia
  // (`diagnosticoDeLosComicios`).
  readonly #olvidoCumplido = this.#por((id: string): boolean => {
    const calendario = this.#calendarioDe(id);
    return !!calendario && olvidoCumplido(calendario, this.#faseDe(id), this.ahora());
  });

  // El instante en el calendario de un comicio. Lo hecho no se deshace con el
  // día de la DEMO: uno que concluyó (`cierraLosConcluidos`) no baja de su
  // cierre; uno que ya vota (`#yaVota`), de la apertura de su Votación, y uno
  // con contribuciones firmadas (`#yaFirma`), de la de su Publicación. Y
  // ninguno baja de la frontera que ya dejó atrás el registro de su casa, donde
  // va la siguiente acta (`#horaDeLaCasa`). Si no, un viaje atrás reabriría lo
  // que esos actos cerraron, y sus documentos cambiarían en silencio: cada acto
  // con plazo se decide con la hora con que se fecha. La regla es de `reloj.ts`
  // (`instanteEnElCalendario`); aquí, sus hechos.
  private instanteDe(id: string): Instante {
    const casa = this.casaDelComicio(id), acta = this._porFirmar();
    return instanteEnElCalendario(this.#enCurso(id), {
      calendario: this.calendarioDe(id), concluido: !!this.#cierreDe(id), yaVota: this.#yaVota(id), yaFirma: this.#yaFirma(id),
      firmaLaCasa: acta?.casa === casa ? acta.hora : this.#horaDeLaCasa(casa)
    });
  }

  // El reloj de un comicio mientras corre (`enCurso`, en `reloj.ts`). Lo que
  // queda de una fase se cuenta desde aquí: los suelos de `instanteDe` no
  // corren, y la fase sigue cuando el día los alcanza.
  #enCurso(id: string): number {
    return enCurso(this.ahora(), this._latido(), this.#libroDe(id).at(-1));
  }

  // Si un comicio ya vota: lleva alguna fila en su libro. Basta un duelo
  // servido, aunque nadie lo vote: se sorteó con la lista congelada, y de vuelta
  // en la Publicación una firma, una retirada o un texto nuevo la cambiarían
  // debajo de él, y el sorteo publicado ya no se podría rehacer.
  readonly #yaVota = this.#por((id: string): boolean => this.#libroDe(id).length > 0);

  // Si un comicio tiene alguna contribución en su lista. Firmarla comprometió
  // el ámbito y la extensión, que se congelan al abrirse la Publicación: antes,
  // el ámbito podría dejar a quien firmó sin su fila en el censo, y la
  // extensión, su texto por encima del tope.
  readonly #yaFirma = this.#por((id: string): boolean => this.#contribucionesDe(id).length > 0);

  // El instante del comicio de la sesión, para las pantallas que pintan su
  // calendario; fuera de un comicio, el de la DEMO.
  ahoraEnElComicio(): number {
    return this.calendario() ? this.instanteDe(this.comicioActivo()) : this.ahora();
  }

  // Qué comicio enseña ahora una fase. Si coinciden dos, gana el más nuevo
  // (`delMasNuevo`), y uno convocado o desplegado en la sesión pasa delante de
  // los sembrados. La DEMO siembra dos en la Publicación, el Repertorio de
  // temporada y la Comisión de local y servicios: por esa fase se entra en el
  // Repertorio.
  comicioEnFase(fase: Fase): ComicioId | null {
    const enEsaFase = delMasNuevo(this.#todosLosComicios().filter(c => this.faseDe(c.id) === fase));
    return (enEsaFase.find(c => !Object.hasOwn(COMICIOS, c.id)) ?? enEsaFase[0])?.id ?? null;
  }

  // Las fases cuya casa tiene a alguien con ese rol, para no ofrecer un clic que
  // fallaría.
  fasesConRol(rol: Rol): Fase[] {
    return FASES.filter(f => {
      const id = this.comicioEnFase(f);
      return id !== null && this.#hayRolEn(rol, this.casaDelComicio(id));
    });
  }

  // El día de un instante, en ISO y en la hora local, la de las pantallas. El
  // viaje se mide desde el día de la fecha real. Lo guardado no lleva días de
  // la zona del navegador: la ficha de una cuenta guarda la hora de su acta.
  private static fechaDe(instante: Instante): string {
    const d = new Date(instante);
    return `${d.getFullYear()}-${dosCifras(d.getMonth() + 1)}-${dosCifras(d.getDate())}`;
  }

  // ---- El día de la DEMO ----
  //
  // La fase y lo que la sigue (la congelación, el cierre, el olvido programado)
  // salen del reloj real más el desfase de la DEMO (`ahora`). Moverlo no es un
  // poder de ningún rol, sino una ayuda al visitante: se anuncia y se deshace.
  //
  // El viaje en días, o `null` sin viaje, es lo que se guarda (`Estado.demo`) y
  // lo que mueve el reloj del comicio (`ahora`). La fecha no se guarda, porque
  // la medianoche real la movería (ver el latido). Sin guardar el viaje,
  // recargar devolvería el día a hoy con las cuentas que el viaje ya cerró.
  private _desfaseDeLaDemo = signal<number | null>(null);
  // La fecha real desde la que se mide el viaje, en una señal para que el día
  // vigente se recalcule al cruzar la medianoche (una derivada con `new Date()`
  // no lo haría). La fase no depende de esto: la vuelve a derivar el latido.
  private _hoyReal = signal(PolivozService.fechaDe(this._latido()));
  // El día vigente sale de los dos, y si está movido lo dice el viaje.
  readonly hoy = computed(() => {
    const desfase = this._desfaseDeLaDemo();
    return desfase === null ? this._hoyReal() : fechaMasDias(this._hoyReal(), desfase);
  });
  readonly diaFijado = computed(() => this._desfaseDeLaDemo() !== null);

  // Si el viaje dejó algo que no se deshace al volver (`#rastroDelViaje`).
  private _viajeConEfectos = signal(false);
  readonly viajeConEfectos = this._viajeConEfectos.asReadonly();

  // El día de la DEMO más N días, en ISO, sobre la fecha y no el instante
  // (`fechaMasDias`): al este de Greenwich, de madrugada, faltaría un día. Con
  // días que no se suman (medio día, uno fuera del calendario), da un error.
  private diaMas(dias: number): string {
    return fechaMasDias(this.hoy(), dias);
  }

  // Mover el día escribe el viaje (y, a medianoche, la fecha real) y cierra
  // lo que el calendario deje atrás (censos, liquidaciones). Lo usan el
  // viaje, la vuelta, el latido y la recarga, que repone el viaje guardado. No
  // toca la sala de publicación: el latido y la recarga no mueven el reloj de
  // nadie (`#moverElDiaALaVista`).
  private fijarDia(desfase: number | null, real: string = this._hoyReal()) {
    this._hoyReal.set(real);
    // Cero días no es un viaje: queda como tras `volverAHoy`.
    this._desfaseDeLaDemo.set(desfase || null);
    this.alDia();
  }

  // El viaje y la vuelta mueven el día a la vista de quien mira. Con la sala de
  // publicación en pantalla, es como volver a entrar: la espera se rearma si
  // cabe en la Publicación del día nuevo, y si no, la sala se retira. Sin eso,
  // al llevar el día atrás con la sala ya retirada, la espera se quedaría fija,
  // sin reloj; y al final de la fase, contaría cinco minutos que no caben. La
  // medianoche real y la recarga no mueven el instante del comicio, y no
  // reinician la espera («recargar no es entrar»).
  #moverElDiaALaVista(desfase: number | null): string {
    this.fijarDia(desfase);
    if (this._salaDeFirmaMontada() && !this.motivoSinFirmar()) this.rearmarSalaDeFirma();
    // No espera a guardarse, pero se guarda ya, con lo que haya cerrado.
    this.#guardar();
    return this.hoy();
  }

  // Mueve el día de la DEMO y devuelve el día en que queda.
  readonly viajarDias = this.#acto((dias: number): string => {
    return this.#moverElDiaALaVista(diasEntre(this._hoyReal(), this.diaMas(dias)));
  });

  // Vuelve a la fecha real, la del latido del acto. Si el viaje fue hacia
  // atrás, volver puede cerrar cuentas.
  readonly volverAHoy = this.#acto((): string => {
    return this.#moverElDiaALaVista(null);
  });

  // Si un instante cae en el día de la DEMO, en la hora local de las pantallas.
  esDeHoy(instante: number): boolean {
    return PolivozService.fechaDe(instante) === this.hoy();
  }

  // Los días que el viaje ha de sumar para llegar al cierre de la fase; 0 en
  // Clasificación, y fuera de un comicio. La fase es la del reloj del comicio,
  // y los días, los naturales del viaje (`diasNaturalesHasta`): con jornadas de
  // 24 horas, el salto que cruza un cambio de hora se quedaría una hora corto.
  // Con el reloj retenido en la apertura de su Votación (`instanteDe`), llega
  // hasta su cierre.
  diasDeFase(): number {
    const calendario = this.calendario(), fase = this.fase();
    const cierre = calendario && fase && cierreDeLaFase(calendario, fase);
    return cierre ? diasNaturalesHasta(this.ahora(), cierre) : 0;
  }

  // Los días hasta el cierre de la Votación de cada comicio del servicio que
  // aún no ha concluido, contados igual. Mover el día concluye todos los que
  // cruzan su cierre (`alDia`), estén o no en pantalla, y concluir no se
  // deshace al volver: la banda del día avisa antes de cada salto de cuántos
  // concluiría, no solo del que se mira. El salto de siete días no llega desde
  // la última hora de la Publicación, salvo si un cambio de hora deja
  // la semana de la Votación (en la zona del comicio) más corta que la
  // del salto (en la del navegador): el de primavera en la primera o el
  // de otoño en la segunda. Si las cifras no cambian, da el mismo valor
  // (`mismasFilas`): el latido no despierta a quien lo lee.
  readonly diasHastaQueConcluyan = computed(() => this.#idsDeLosComicios().flatMap(id => {
    const dias = this.#diasHastaElCierreDe(id);
    return dias === null ? [] : [{ id, dias }];
  }), { equal: mismasFilas });

  // Los días naturales hasta el cierre de la Votación de un comicio, o `null`
  // si su reloj ya lo pasó.
  #diasHastaElCierreDe(id: string): number | null {
    const cierre = limiteDe(this.calendarioDe(id), 'finVotacion');
    return this.instanteDe(id) >= cierre ? null : diasNaturalesHasta(this.ahora(), cierre);
  }

  // Si cabe una espera entera más en la fase. Lo usan `proponerComparacion` y
  // `dueloQueServir`, que lee la sala: así cartel y puerta coinciden.
  readonly cabeUnDuelo = computed(() => {
    const calendario = this.calendario();
    return !!calendario && cabeActoEnCalendario(calendario, 'Votación', this.#horaEnElComicio(this.comicioActivo()), ESPERA_VOTO_MS);
  });

  // Lo mismo para la firma, cuya espera es diez veces mayor. Lo preguntan
  // también las pantallas que llevan a la sala de publicación: entrar reinicia
  // la espera (`rearmarSalaDeFirma`), así que quien la cumplió y salió tampoco
  // firma ya.
  readonly cabeUnaFirma = computed(() => {
    const calendario = this.calendario();
    return !!calendario && cabeActoEnCalendario(calendario, 'Publicación', this.#horaEnElComicio(this.comicioActivo()), ESPERA_FIRMA_MS);
  });

  // Lo próximo del calendario, con su fecha y lo que queda, para la visita del
  // Técnico.
  readonly resumenDeLaFase = computed(() => {
    const calendario = this.calendario();
    if (!calendario) return '';
    const id = this.comicioActivo();
    const resumen = resumenDelCalendario(calendario, this.instanteDe(id), this.#enCurso(id));
    if (resumen) return resumen;
    // Sin límite por delante, la Clasificación dura hasta el olvido programado.
    return this.documentosCaducados()
      ? `se cumplieron los ${DIAS_DE_OLVIDO} días del olvido programado: los documentos ya no se publican`
      : 'los resultados ya son públicos y auditables';
  });

  // Qué ofrece ahora el modo participación (`ofertaDelModo`, en `roles.ts`).
  readonly queOfreceElModo = computed<OfertaDelModo>(() => ofertaDelModo({
    ...this.#enLaFase(), fueraDelCenso: this.#fueraDelCenso(), caducados: this.documentosCaducados(),
    sinVotacion: this.sinVotacion(), sinVerificar: this.motivoSinParticipar() === 'sin-verificar'
  }));

  // Actividad facturable de un comicio. Sin las identidades olvidadas, el
  // personal del servicio (`ocupaAsiento`) ni las contribuciones retiradas, y
  // con el techo que rigió (`cupoFacturable`).
  private actividadDelComicio(id: string) {
    const comicio = this.comicio(id);
    if (!comicio) return { usuarios: 0, publicaciones: 0, votos: 0, limite: 0 };
    const cuentas = this.cuentasDe(comicio.casa);
    const publicaciones = this.#vivasDe(id);
    return {
      usuarios: this.censoDe(id).filter(u => ocupaAsiento(cuentas[u.nombre], this.#esDelPersonal(u.nombre))).length,
      publicaciones,
      votos: this.#votosDe(id),
      limite: cupoFacturable(this.#cifrasDe(id).ratio, publicaciones, comicio.congelacion?.candidatos)
    };
  }

  // ---- Las casas y sus comicios ----
  //
  // Censo, roles y clave de alta son de la casa; el ámbito, del comicio.

  // Lo que guarda cada casa, campo a campo, como lo de cada comicio.
  readonly #nombreDe = this.#por((casa: string): string => this.casa(casa)?.nombre ?? '');
  readonly #claveDe = this.#por((casa: string): string => this.casa(casa)?.claveDeAlta ?? '');
  readonly #visitaDe = this.#por((casa: string): VisitaDeSoporte | null => this.casa(casa)?.visita ?? null);
  readonly #correoGuardadoDe = this.#por((casa: string): Mensaje[] => this.casa(casa)?.correo ?? NINGUNA);
  // Su correo, y el que se cruza el personal, como los leen los buzones
  // (`mensajeServido`): cada parte, por su nombre. Con `private`: las
  // comprobaciones leen por aquí lo que se guarda de cada conversación.
  private readonly correoDe = this.#por((casa: string): MensajeServido[] => this.#correoGuardadoDe(casa).map(mensajeServido));
  private readonly correoEntreElPersonal = computed((): MensajeServido[] => this._correoDelServicio().map(mensajeServido));

  // Los identificadores de los comicios y de las casas, y los de los comicios
  // de una casa, del más nuevo al más viejo (`delMasNuevo`): la misma lista
  // mientras no nazca otro, para que quien los recorre no despierte con cada
  // fila de un libro.
  readonly #idsDeLosComicios = computed(() => this.#todosLosComicios().map(c => c.id), { equal: mismaLista });
  readonly #idsDeLasCasas = computed(() => this.#todasLasCasas().map(c => c.id), { equal: mismaLista });
  readonly #idsDeLaCasa = this.#por((casa: string): ComicioId[] =>
    delMasNuevo(this.#todosLosComicios().filter(c => c.casa === casa)).map(c => c.id), { equal: mismaLista });

  // Las consultas que el servicio hace a cada paso, con nombre: los comicios de
  // una casa y los de aquella en que está la sesión, la cuenta de alguien en
  // una casa, la de quien mira y su fila en el censo de la casa.
  private comiciosDe(casa: string): Comicio[] {
    return this.#idsDeLaCasa(casa).flatMap(id => this.comicio(id) ?? []);
  }
  #comiciosDeEstaCasa(): Comicio[] {
    return this.comiciosDe(this.casaActiva());
  }
  #cuentaDe(casa: string, nombre: string): Cuenta | undefined {
    const cuentas = this.cuentasDe(casa);
    return Object.hasOwn(cuentas, nombre) ? cuentas[nombre] : undefined;
  }
  #miCuenta(): Cuenta | undefined {
    return this.#cuentaDe(this.casaActiva(), this.miNombre());
  }
  #filaDe(nombre: string): Censado | undefined {
    return this.censoDeLaCasaDe(this.casaActiva()).find(u => u.nombre === nombre);
  }

  // Cada comicio se congela al abrirse su Votación (`congelacionTras`). Es un
  // acto del calendario, no estado derivado (`alDia`).
  private congelaLosQueVotan() {
    for (const { id, congelacion } of this.#todosLosComicios()) {
      const nueva = congelacionTras(this.faseDe(id), congelacion, () => this.#congelacionVigente(id));
      if (nueva !== undefined) this.enComicio(id, c => ({ ...c, congelacion: nueva }));
    }
  }

  // Lo que el calendario cierra solo: primero las congelaciones, luego los
  // cierres, que las necesitan escritas. Lo escriben el latido, el día de la
  // DEMO al moverse (`fijarDia`), cada acto antes de decidir (`#acto`) y el
  // olvido, a la hora de su acta (`#alDiaDelActa`). Si con ello el comicio de la
  // sesión se sella, al abrirse la Votación o al concluir, el dispositivo de
  // quien está en ella anota por dónde pasa su registro.
  private alDia() {
    const id = this.comicioActivo(), sellos = () => [this.comicio(id)?.congelacion, this.comicio(id)?.cierre];
    const antes = sellos();
    this.congelaLosQueVotan();
    this.#anotarElTestigo();
    this.cierraLosConcluidos();
    if (sellos().some((sello, i) => sello && sello !== antes[i])) this.#anotarElRegistro();
  }

  // Una cuenta de casa no lee el censo de otra casa, la misma frontera que
  // `visitarComicio`. El personal del servicio tampoco: la Dirección usa el censo
  // del servicio (`censoDelServicio`), y el Técnico solo lee el de la casa que
  // visita, con la visita ya firmada (`leeLaCasa`).
  censoDelComicio(id: string): Censado[] {
    const comicio = this.comicio(id);
    if (!comicio || comicio.casa !== this.casaActiva() || !this.leeLaCasa()) return [];
    return this.censoDe(id);
  }

  // Propuesta para la siguiente convocatoria: la última que confirmó la casa,
  // la de su comicio más nuevo.
  preferenciasDeCalendario(casa: CasaId = this.casaActiva()): Pick<InicioCalendario, 'huso' | 'diaDeCierre'> | null {
    const [ultimo] = this.comiciosDe(casa);
    if (!ultimo) return null;
    const { huso, diaDeCierre } = ultimo.calendario;
    return { huso, diaDeCierre };
  }

  // El nombre de una casa, a quien lo ve en alguna pantalla: el de la casa en
  // que está la sesión, y el de cualquiera al personal del servicio, que las
  // despliega, las visita y las factura. Un miembro no ve otras casas:
  // `comiciosDelServicio` le llega vacío y la puerta no nombra ninguna. Al
  // resto, vacío.
  nombreDeCasa(casa: CasaId): string {
    return casa === this.casaActiva() || esDelServicio(this.miRol()) ? this.#nombreDe(casa) : '';
  }

  // Censo de la casa, para que el Gestor coteje también vínculos fuera del ámbito
  // del comicio en que está. Sin identificadores públicos: no es un censo
  // publicable. Solo se sirve a quien está en la casa (`#dentroDeLaCasa`):
  // entero, a quien coteja en ella (`#cotejaEnLaCasa`), con la cola de altas y
  // las declinadas; a los demás, las filas que leen (`leeSuCuenta`, en
  // `alta.ts`), las ajenas con el rol y el estado.
  readonly censoDeLaCasa = computed<FilaDeLaCasa[]>(() => {
    const filas = this.#censoDeLaCasa();
    if (this.#cotejaEnLaCasa()) return filas;
    const yo = this.miNombre(), puesto = this.miRol();
    return filas.filter(u => leeSuCuenta(puesto, u.nombre === yo, u.cuenta.rol))
      .map(u => u.nombre === yo ? u : { nombre: u.nombre, vinculo: u.vinculo, cuenta: rolYEstado(u.cuenta) });
  });

  // Los Participantes de la casa, como los lista su directorio: la
  // conversación se guarda en la casa y se lee desde cualquiera de sus
  // comicios, así que la pestaña no cambia con la puerta por la que se entra.
  //   - A quien coteja en ella, toda la casa, también las altas por cotejar y
  //     las declinadas, cada una con su estado: les escribe para resolver su
  //     caso, que es su tarea.
  //   - A quien lee la casa sin cotejar en ella, la gente de sus comicios: la
  //     suma de sus censos, que ya lee (`censoDelComicio`), con el vínculo del
  //     más nuevo en que figura; el resto de la casa, no (`censoDeLaCasa`).
  // Sin identidades olvidadas ni la propia, y con el rol de hoy.
  readonly participantesDeLaCasa = computed<FilaDelDirectorio[]>(() => {
    const yo = this.miNombre();
    const casa = this.#censoDeLaCasa().filter(u => u.nombre !== yo && u.cuenta.rol === 'Participante');
    if (this.#cotejaEnLaCasa()) {
      return casa.map(u => ({ nombre: u.nombre, vinculo: u.vinculo, estado: u.cuenta.estado,
        ...(u.vinculoDeclarado ? { vinculoDeclarado: u.vinculoDeclarado } : {}) }));
    }
    if (!this.leeLaCasa()) return [];
    const enSusComicios = new Map<string, string>();
    for (const c of this.#comiciosDeEstaCasa()) {
      for (const u of this.censoDe(c.id)) if (!enSusComicios.has(u.nombre)) enSusComicios.set(u.nombre, u.vinculo);
    }
    return casa.flatMap(u => enSusComicios.has(u.nombre) ? [{ nombre: u.nombre, vinculo: enSusComicios.get(u.nombre)! }] : []);
  });

  // Entero, para contar (`reparteDeLaCasa`): cuántos Gestores tiene la casa lo
  // lee también el Participante, en su perfil.
  readonly #censoDeLaCasa = computed<FilaDeLaCasa[]>(() => !this.#dentroDeLaCasa() ? [] :
    this.#inscritosDe(this.casaActiva()).map(m => ({
      nombre: m.nombre,
      vinculo: m.vinculo,
      vinculoDeclarado: m.vinculoDeclarado,
      cuenta: this.#sinSecreto(m.nombre, cuentaDelMiembro(m))
    })));

  // A cuántos concerniría el ámbito en edición, contado como su censo
  // (`censo.ts`) y con el ámbito ya limpio. Lo cuenta la Configuración del
  // Anfitrión, y solo a él se responde: con un nombre entre las excepciones, la
  // cifra dice si está cotejado en la casa.
  censoConAmbito(ambito: Ambito): number {
    if (!this.leeLaCasa() || this.miRol() !== 'Anfitrión') return 0;
    const casa = this.casaActiva();
    return censoVivo(this.censoDeLaCasaDe(casa), this.cuentasDe(casa), ambitoLimpio(ambito, this.#vinculosConocidos())).length;
  }

  // Y lo que queda fuera de ese recuento: las altas por cotejar de la casa, y
  // cuántas entrarían en ese ámbito al cotejarse (`entraAlCotejarse`), con los
  // vínculos que ya escribe la casa y los del propio ámbito, que serán suyos al
  // guardarlo. No cuenta la del Anfitrión, que no coteja la suya. Como ese
  // recuento, solo se responde a él.
  pendientesConAmbito(ambito: Ambito): { total: number; declaran: number } {
    if (!this.leeLaCasa() || this.miRol() !== 'Anfitrión') return { total: 0, declaran: 0 };
    const limpio = ambitoLimpio(ambito, this.#vinculosConocidos());
    const deLaCasa = [...this.#vinculosConocidos(), ...(limpio.vinculos ?? [])];
    const casa = this.casaActiva(), cuentas = this.cuentasDe(casa);
    const pendientes = this.censoDeLaCasaDe(casa).filter(u => u.nombre !== this.miNombre() && cuentas[u.nombre]?.estado === 'PENDIENTE');
    return { total: pendientes.length, declaran: pendientes.filter(u => entraAlCotejarse(u, limpio, deLaCasa)).length };
  }

  // Los vínculos existentes en la casa, para escoger el ámbito entre ellos. Se
  // sirven a quien lee la casa (`leeLaCasa`), como su registro, que recoge cada
  // cotejo con su vínculo.
  readonly vinculosDeLaCasa = computed(() => this.leeLaCasa() ? this.#vinculosDeLaCasa() : []);

  // Los de sus inscritos, como en `#censoDeLaCasa`: la fila que deja un olvido
  // no lleva ninguno, y la raya con que se sirve, «—», es un vínculo admisible,
  // que otra persona puede llevar de verdad.
  readonly #vinculosDeLaCasa = computed(() =>
    [...new Set(this.#inscritosDe(this.casaActiva()).map(m => m.vinculo).filter(Boolean))].sort(ordenLegible));

  // Los que declaran las altas de la cola (no las declinadas), con la escritura
  // de la casa si ya la tiene: el ámbito puede escoger uno antes de que nadie lo
  // tenga cotejado. Como la cola, solo a quien coteja en la casa
  // (`censoDeLaCasa`).
  readonly vinculosEnLaCola = computed(() => {
    if (!this.#cotejaEnLaCasa()) return [];
    const conocidos = this.#vinculosConocidos();
    const casa = this.casaActiva();
    return [...new Set(this.censoDeLaCasaDe(casa)
      .filter(u => u.vinculoDeclarado && this.#cuentaDe(casa, u.nombre)?.estado !== 'RECHAZADA')
      .map(u => comoLoEscribeLaCasa(u.vinculoDeclarado!, conocidos)))].sort(ordenLegible);
  });

  // Los que la casa ya escribe, cotejados o nombrados por el ámbito de alguno
  // de sus comicios: el cotejo los toma con esa escritura, y con ellos prevé la
  // cola en qué censos entraría cada alta.
  readonly #vinculosConocidos = computed(() => [...new Set([
    ...this.#vinculosDeLaCasa(),
    ...this.#idsDeLaCasa(this.casaActiva()).flatMap(id => this.#ambitoDe(id).vinculos ?? [])
  ])].sort(ordenLegible));
  readonly vinculosConocidos = computed(() => this.leeLaCasa() ? this.#vinculosConocidos() : []);

  // Si el ámbito de un comicio aún se declara (`comicios.ts`).
  ambitoDeclarable(id: string): boolean {
    return comicios.ambitoDeclarable(this.faseDe(id));
  }

  // Lo que se exige está en `comicios.ts`. Cada vínculo, como ya lo escribe la
  // casa, con la vara del cotejo (`ambitoLimpio`).
  readonly declararAmbito = this.#actoGuardado((id: string, ambito: Ambito): 'ok' | MotivoSinDeclararAmbito => {
    const yo = this.miNombre(), casa = this.casaActiva();
    const pedido = this.comicio(id);
    const comicio = pedido && pedido.casa === casa ? pedido : undefined;
    const limpio = ambitoLimpio(ambito, this.#vinculosConocidos());
    const no = motivoSinDeclararAmbito(this.motivoSinAdministrar(), comicio ? this.faseDe(comicio.id) : null, limpio,
      nombre => this.censoDeLaCasaDe(casa).some(u => u.nombre === nombre) && cotejada(this.#cuentaDe(casa, nombre)), this.#ambitoDe(id), this.#vinculosConocidos());
    if (no || !comicio) return no ?? 'ajeno';
    // Declarar el que ya tenía no es un acto, como renombrar con el mismo nombre.
    if (mismoAmbito(limpio, comicio.ambito)) return 'ok';
    this.enComicio(comicio.id, c => ({ ...c, ambito: limpio }));
    // El acta va al comicio que cambia, que puede no ser el de la sesión.
    this.#actaEnComicio(comicio.id, { tipo: 'ambito', nombre: comicio.nombre, descripcion: describeAmbito(limpio) + describeExcepciones(limpio) }, yo);
    return 'ok';
  });

  // Un acta de la casa, que lee el registro de cada uno de sus comicios
  // (`actasDelComicio`). Lleva la hora que no retrocede en ninguno, o la que se
  // le dé (la de un olvido), y la devuelve. Quién firma y en qué casa, como en
  // `#actaEnComicio`, lo dice el acto.
  private actaEnLaCasa(acta: Exclude<DatosDelActa, ActaDeComicio>, { firma, casa, cuando }:
    { firma: string; casa: string; cuando?: Instante }): Instante {
    const hora = cuando ?? this.#horaDeLaCasa(casa);
    this.#anotar(casa, acta, firma, hora);
    return hora;
  }

  // La hora de un acta de la casa: tras lo último de su registro, que es lo
  // último del de cualquiera de sus comicios.
  #horaDeLaCasa(casa: string): Instante {
    return this.instanteTras(this.#registroDeLaCasa(casa));
  }

  // La del acta del olvido, además, tras la última fila del libro de cada
  // comicio, que puede ir por delante del registro (`#horaEnElComicio`): lo que
  // el olvido anula lleva una hora anterior a la suya, y lo que se sortea
  // después, una posterior.
  #horaDelOlvido(casa: string): Instante {
    return trasLoEscrito(this.#horaDeLaCasa(casa), this.#idsDeLaCasa(casa).flatMap(id => this.#libroDe(id)));
  }

  // Congela y cierra lo que un acta dejará atrás en los comicios de su casa,
  // antes de escribirla. La del olvido puede pasar así la apertura de un comicio
  // sin duelos que se congeló con el día adelantado y se descongeló al volver:
  // se congela con el nombre de quien se va, que lleva su número en el acta.
  private readonly _porFirmar = signal<{ casa: string; hora: Instante } | null>(null);
  #alDiaDelActa(casa: string, hora: Instante) {
    this._porFirmar.set({ casa, hora });
    this.alDia();
    this._porFirmar.set(null);
  }

  // El comicio de la casa con el que ese nombre se confundiría, o ''
  // (`comicioQueSeConfunde`), para los avisos de la configuración; `salvo`
  // excluye el propio. Se sirve a quien lee la casa, como `comiciosDeLaCasa`.
  comicioConEseNombre(nombre: string, salvo?: string): string {
    return this.leeLaCasa() ? comicioQueSeConfunde(nombre, this.#comiciosDeEstaCasa(), salvo) : '';
  }

  // Por qué no se renombra el comicio de la sesión, o null
  // (`motivoSinRenombrar`).
  motivoSinRenombrarComicio(nombre: string): MotivoSinRenombrar | null {
    return motivoSinRenombrar(this.motivoSinAdministrar(), nombre, this.#comiciosDeEstaCasa(), this.comicioActivo(), comicioQueSeConfunde);
  }

  readonly renombrarComicio = this.#actoGuardado((nombre: string): 'ok' | MotivoSinRenombrar => {
    const no = this.motivoSinRenombrarComicio(nombre);
    const comicio = this.comicio(this.comicioActivo());
    if (no || !comicio) return no ?? 'sin-alcance';
    const limpio = enUnaLinea(nombre);
    if (comicio.nombre === limpio) return 'ok';
    // El libro empieza por este nombre: si ya se publicó, su cierre ya está
    // escrito (`#acto`), como al renombrar la casa.
    this.enComicio(comicio.id, c => ({ ...c, nombre: limpio }));
    this.#actaEnComicio(comicio.id, { tipo: 'nombre-del-comicio', antes: comicio.nombre, ahora: limpio }, this.miNombre());
    return 'ok';
  });

  nombreDelComicio(): string {
    return this.#nombreDelComicio(this.comicioActivo());
  }

  // El enunciado del comicio de la sesión, o '' si no tiene: la pregunta o el
  // encargo que se lee en el Inicio, en las dos salas y en Transparencia.
  enunciadoDelComicio(): string {
    return this.comicio(this.comicioActivo())?.enunciado ?? '';
  }

  // Si el enunciado aún se puede fijar: hasta que se abre la Publicación.
  enunciadoFijable(): boolean {
    const fase = this.fase();
    return fase !== null && comicios.enunciadoFijable(fase);
  }

  // Por qué no se fija el enunciado del comicio de la sesión, o null
  // (`motivoSinEnunciar`).
  motivoSinEnunciarComicio(enunciado: string): MotivoSinEnunciar | null {
    return comicios.motivoSinEnunciar(this.motivoSinAdministrar(), this.fase(), enunciado, this.enunciadoDelComicio());
  }

  readonly enunciarComicio = this.#actoGuardado((enunciado: string): 'ok' | MotivoSinEnunciar => {
    const no = this.motivoSinEnunciarComicio(enunciado);
    const comicio = this.comicio(this.comicioActivo());
    if (no || !comicio) return no ?? 'sin-alcance';
    const limpio = enUnaLinea(enunciado);
    if (comicio.enunciado === limpio) return 'ok';
    this.enComicio(comicio.id, c => ({ ...c, enunciado: limpio }));
    this.#actaEnComicio(comicio.id, { tipo: 'enunciado', texto: limpio }, this.miNombre());
    return 'ok';
  });

  // El nombre con que se descarga la lista congelada, que no es uno de los
  // cinco documentos sellados (`sellado`): la descarga Contribuciones en la
  // Votación, antes de los resultados.
  ficheroDeLaListaCongelada(): string {
    return ficheroDelDocumento('lista-congelada', this.nombreDelComicio());
  }

  // Cada uno de los cinco documentos del comicio de la sesión, de una pieza
  // (`DocumentoSellado`): las salas no juntan el archivo de uno con la huella
  // de otro, ni leen otro sello que el de aquí. Cada uno es una derivada: el
  // sello la lee entera, y solo se rehace si cambia algo de lo que mira.
  sellado(documento: DocumentoPublico): DocumentoSellado {
    return this.#sellados[documento]();
  }
  readonly #sellados: Record<DocumentoPublico, Signal<DocumentoSellado>> = {
    // El censo, con las condiciones de su tabla (`participantes`): ni antes de
    // que la Votación lo congele, porque sus números aún cambian, ni cumplido
    // el olvido programado (`censoPublico`), ni a quien no lee la casa. Su
    // huella se calcula siempre, sobre el entero; la publicada es la de la
    // congelación (`Comicio.congelacion`), con la que reclama quien la anotó, y
    // difiere tras un derecho al olvido.
    participantes: this.#sello('participantes', 'finPublicacion', id => ({
      csv: this.leeLaCasa() && this.censoPublico() ? this.#censoCSV(id) : '',
      huella: this.#huellaDelCenso(id),
      publicada: this.#congelacionVigente(id).huellas.censo
    })),
    // Contribuciones, con los resultados, y su huella a la vez: antes no
    // acreditaría nada que se pudiera leer, y diría quién firmó. El documento
    // lleva el número del censo de quien firma, y el censo numerado es público
    // desde la Votación: quien conozca los textos (los de sus duelos, si son
    // pocos) probaría firmas hasta dar con la huella. En la Publicación,
    // además, cambiaría con cada firma ajena. La publicada, la del cierre: un
    // olvido posterior cambia el documento, y Transparencia enseña las dos.
    contribuciones: this.#sello('contribuciones', 'finVotacion', id => {
      if (!this.#resultadosDeLaCasa()) return SIN_DOCUMENTO;
      const huella = this.#huellaDeContribuciones(id);
      return { csv: this.documentoDeContribuciones(), huella, publicada: this.#cierreDe(id)?.huellas.contribuciones ?? huella };
    }),
    // El libro, por hora, con el ordinal como ID. La cabecera con # resume el
    // contenido y, tras un olvido o un cambio de nombre, da la huella
    // publicada, porque lo que circula es el archivo. Sin publicar no hay
    // documento, como en `libroComparaciones`, y fuera de la casa tampoco; el
    // interno (`#libroSinSello`) lo sella el cierre. La publicada, solo si el
    // libro ya no la da (`selloComparaciones`).
    comparaciones: this.#sello('comparaciones', 'finVotacion', id => {
      if (!this.#resultadosDeLaCasa()) return SIN_DOCUMENTO;
      const csv = this.#libroCSV(id);
      return { csv, huella: sha256(csv), publicada: this.#selloDelLibro(id)?.huella ?? '' };
    }),
    // Referentes, de la tabla (`referentes`), con los resultados. La publicada,
    // la del cierre, como en Contribuciones.
    referentes: this.#sello('referentes', 'finVotacion', id => {
      if (!this.#resultadosDeLaCasa()) return SIN_DOCUMENTO;
      const csv = this.#documentoDeReferentes(id, this.clasificacion()), huella = sha256(csv);
      return { csv, huella, publicada: this.#cierreDe(id)?.huellas.referentes ?? huella };
    }),
    // El registro, al día: no se publicó en ningún hito.
    administracion: this.#sello('administracion', null, () => {
      if (!this.leeLaCasa()) return SIN_DOCUMENTO;
      const csv = this.#registroCSV();
      return { csv, huella: sha256(csv), publicada: '' };
    })
  };
  #sello(documento: DocumentoPublico, hito: Frontera | null,
    leer: (id: ComicioId) => Pick<DocumentoSellado, 'csv' | 'huella' | 'publicada'>): Signal<DocumentoSellado> {
    return computed(() => {
      const { csv, huella, publicada } = leer(this.comicioActivo());
      const el = hito && this.#momentoDelHito(hito), hasta = this.#momentoDelOlvido();
      return { documento, fichero: ficheroDelDocumento(documento, this.nombreDelComicio()), csv, huella, publicada,
        alterado: !!publicada && publicada !== huella, publicado: el && hasta ? { el, hasta } : null };
    });
  }

  // Convocar un comicio en la propia casa: lo hace su Anfitrión, y exige
  // calendario (`comicios.ts`). Da todos los motivos de un «no», para la barra
  // de lo que falta: sin calendario elegido, también ese.
  motivosSinConvocar(nombre: string, inicio: InicioCalendario | null): MotivoSinConvocar[] {
    return comicios.motivosSinConvocar(this.#convocatoria(nombre, motivoDelCalendario(this.#calendarioConvocable(inicio, true))));
  }

  #convocatoria(nombre: string, calendario: MotivoDelCalendario | null): Convocatoria {
    return { administra: this.motivoSinAdministrar(), nombre, comicios: this.#comiciosDeEstaCasa(), calendario };
  }

  readonly convocarComicio = this.#actoGuardado((nombre: string, inicio: InicioCalendario): 'ok' | MotivoSinConvocar => {
    const calendario = this.#calendarioConvocable(inicio, true);
    const no = comicios.motivoSinConvocar(this.#convocatoria(nombre, motivoDelCalendario(calendario)));
    if (no || typeof calendario === 'string') return no ?? 'sin-calendario';
    const limpio = enUnaLinea(nombre);
    const id = siguienteOrdinal(this.#idsDeLosComicios()).toString() as ComicioId;
    // El registro es de la casa: el del comicio que nace lee lo que la casa
    // firmó hasta hoy y, después, su convocatoria, que es de la casa, y lo
    // propio, firmado a la hora en que nace.
    const ahora = this.#horaDeUnComicioNuevo(true);
    this.#nacerComicio(id, { casa: this.casaActiva(), nombre: limpio }, calendario, ahora, this.miNombre(),
      [{ tipo: 'convocatoria', nombre: limpio }, { tipo: 'ambito', comicio: id, descripcion: describeAmbito(AMBITO_TODA_LA_ORGANIZACION) }]);
    return 'ok';
  });

  // Un comicio que nace, al convocarlo o al desplegar su casa, a la hora
  // `ahora`: entero y de una vez, para toda la casa, con su calendario y la
  // configuración ajustada al marco (que uno en marcha quede fuera es
  // deliberado: ver `comiciosFueraDelMarco`). En el registro de su casa quedan,
  // a esa hora, sus `actas` y, tras ellas, las tres con que nace: la de su
  // calendario, la de su semilla, que firma el servicio, y la de su
  // configuración. Las demás las firma quien lo hace nacer (`firma`).
  #nacerComicio(id: ComicioId, comicio: Pick<Comicio, 'casa' | 'nombre'>, calendario: CalendarioComicio, ahora: Instante,
    firma: string, actas: DatosDelActa[]) {
    const semilla = semillaNueva(), config = configAlNacer(this._marco());
    const nuevo: Comicio = {
      id, ...comicio, ambito: AMBITO_TODA_LA_ORGANIZACION, enunciado: '', convocado: ahora, calendario,
      config,
      salasDeFirma: {},
      contribuciones: [],
      libro: [],
      semilla,
      extracciones: {},
      congelacion: null, cierre: null
    };
    this._comicios.update(todos => ({ ...todos, [id]: nuevo }));
    const propias: DatosDelActa[] = [{ tipo: 'calendario', comicio: id }, { tipo: 'semilla', comicio: id, huella: huellaDeLaSemilla(semilla) },
      { tipo: 'configuracion-al-nacer', comicio: id, cifras: cifrasDeConfig(config) }];
    // El compromiso de la semilla lo firma el servicio, que la sacó, y no quien
    // convoca (`FIRMA_DEL_SERVICIO`).
    for (const acta of [...actas, ...propias]) this.#anotar(comicio.casa, acta, acta.tipo === 'semilla' ? FIRMA_DEL_SERVICIO : firma, ahora);
    // Las propias las lee el comicio que nace, que no es el de la sesión.
    if (firma === this.miNombre()) this.#anotarElRegistro(id);
  }

  // El calendario que se comprometería con ese inicio, o por qué no
  // (`calendarioConvocable`, en `comicios.ts`).
  #calendarioConvocable(inicio: InicioCalendario | null, enLaCasa: boolean): CalendarioComicio | MotivoDelCalendario {
    return calendarioConvocable(inicio, this.#horaDeUnComicioNuevo(enLaCasa));
  }

  // Cuántas filas tiene el censo de un comicio, con la misma cuenta en todas
  // las pantallas y en su documento: también la que deja un olvido. A quien lee
  // su casa y al personal del servicio, en Espacios; a los demás, 0. Es una
  // cifra, no un censo: no dice quién está.
  filasDelCenso(id: string): number {
    const suya = this.leeLaCasa() && this.casaDelComicio(id) === this.casaActiva();
    return suya || this.#sesionDelServicio() ? this.censoDe(id).length : 0;
  }

  // Los comicios de la casa en que está la sesión. Toda la casa ve que existen
  // y su ámbito, con sus excepciones, para que nadie convoque uno en secreto, y
  // entra en ellos a leerlos; firmar y votar es de su censo. Fuera de la casa
  // (`leeLaCasa`), ninguno.
  readonly comiciosDeLaCasa = computed(() => {
    if (!this.leeLaCasa()) return [];
    const yo = this.miNombre(), casa = this.casaActiva();
    const anfitrion = this.#anfitrionDe(casa) ?? '';
    return this.#idsDeLaCasa(casa).map(id => {
      const censo = this.censoDe(id), ambito = this.#ambitoDe(id), delCenso = censo.some(p => p.nombre === yo);
      return {
        id,
        nombre: this.#nombreDelComicio(id),
        fase: this.faseDe(id),
        activo: id === this.comicioActivo(),
        censo: this.filasDelCenso(id),
        delCenso,
        anfitrion,
        esAnfitrion: anfitrion === yo,
        // Con sus excepciones: quedan a la vista de toda la casa, como su
        // acta, que firma quien las declara.
        ambito: describeAmbito(ambito) + describeExcepciones(ambito),
        pendiente: delCenso ? this.#pendienteEn(id, yo) : ''
      };
    });
  });

  // Lo que quien mira tiene por hacer en un comicio de cuyo censo es, dicho
  // para su fila en «Comicios de la casa»: las comparaciones que le quedan por
  // juzgar en una Votación, o lo que dejó sin firmar en una Publicación, un
  // borrador o cambios en lo firmado (firmar es libre: sin nada escrito, no hay
  // nada pendiente). Con la cuenta sin activar, nada: ni firma ni vota, y su
  // Inicio ya lo pide.
  #pendienteEn(id: string, yo: string): string {
    // Tampoco al personal del servicio, que no participa en ninguna casa.
    if (!tieneVoto(this.#miCuenta(), this.#sesionDelPersonal())) return '';
    switch (this.faseDe(id)) {
      case 'Votación': {
        const quedan = quedanPorJuzgar(this.#techoDe(id), votosDados(yo, this.#libroDe(id)));
        return quedan ? `${unidad(quedan, 'duelo', 'duelos')} por juzgar` : '';
      }
      case 'Publicación':
        return { nada: '', borrador: 'Borrador sin firmar', cambios: 'Cambios sin firmar' }[this.#sinFirmarEn(id, yo)];
      default:
        return '';
    }
  }

  // Cuántos de los otros comicios de la casa esperan algo de quien mira: el
  // selector lo dice plegado.
  readonly comiciosConPendiente = computed(() => this.comiciosDeLaCasa().filter(c => !c.activo && c.pendiente).length);

  // Pasa a otro comicio de la casa (`entraEnElComicio`, en `comicios.ts`). El
  // Técnico, con `visitarComicio`, que lleva su visita consigo: por aquí
  // cambiaría de comicio sin que la visita lo siguiera.
  entrarEnComicio(id: string): boolean {
    const sesion = this._sesion(), destino = this.comicio(id);
    if (!sesion || !destino || !comicios.entraEnElComicio(sesion.puesto, destino.casa === this.casaActiva())) return false;
    if (destino.id === sesion.comicio) return true;
    if (esDelServicio(sesion.puesto)) return this.visitarComicio(destino.id) === 'ok';
    this.#situarSesion(destino.id);
    return true;
  }

  // Quiénes tienen hoy voto en un comicio y quiénes votaron (`censo.ts`).
  private participacionEnVivo(id: string): ParticipacionContada {
    return censo.participacionEnVivo(this.censoDe(id), this.cuentasDe(this.casaDelComicio(id)), this.#libroDe(id),
      nombre => this.#esDelPersonal(nombre));
  }

  // Lo mismo, como lo guardó el cierre (`participacionAlCierre`) o, hasta
  // entonces, lo de hoy.
  #participacionContada(id: string): ParticipacionContada {
    const alCierre = this.#cierreDe(id)?.participacion;
    return alCierre ? participacionAlCierre(alCierre, this.censoDeLaCasaDe(this.casaDelComicio(id))) : this.participacionEnVivo(id);
  }

  // Participación de un comicio frente a su umbral, que se publica al cerrarse
  // la votación: a mitad sería un resultado parcial, que condicionaría el voto;
  // hasta entonces, null.
  //
  // Dice cómo fue el comicio de una casa: se sirve a quien lee esa casa, como
  // su censo (`censoDelComicio`), y a quien recibe el parte de guardia
  // (`diagnosticoDeLosComicios`), que la cuenta. A los demás, nula, como antes del
  // cierre.
  participacionDelComicio(id: string): (Participacion & { umbral: number; alcanzaElUmbral: boolean }) | null {
    const comicio = this.comicio(id);
    const leeLaCasa = !!comicio && comicio.casa === this.casaActiva() && this.leeLaCasa();
    const recibeElParte = esDelServicio(this.miRol());
    return leeLaCasa || recibeElParte ? this.#participacion(id) : null;
  }

  readonly #participacion = this.#por((id: string): (Participacion & { umbral: number; alcanzaElUmbral: boolean }) | null => {
    const config = this.#configDe(id);
    if (!config || this.#faseDe(id) !== 'Clasificación') return null;
    const { conVoto, votaron } = this.#participacionContada(id);
    const participacion = participacionDe(conVoto.length, votaron.length);
    const umbral = this.#cifrasDe(id).umbral;
    return { ...participacion, umbral, alcanzaElUmbral: umbralAlcanzado(participacion, umbral) };
  });

  // Qué comicios necesitan atención del Técnico, uno por fila (`diagnosticar`,
  // en `vigilancia.ts`). Se sirve a los mismos que `comiciosDelServicio`: dice
  // cómo van los comicios de cada casa y si sus cargos han activado la cuenta.
  readonly diagnosticoDeLosComicios = computed<DiagnosticoDelComicio[]>(() => !esDelServicio(this.miRol()) ? []
    : this.#idsDeLosComicios().flatMap(id => this.#diagnostico(id) ?? []));

  // El diagnóstico de cada comicio, con la fase del latido: no se rehace
  // mientras no cambie lo que mira.
  readonly #diagnostico = this.#por((id: string): DiagnosticoDelComicio | null => {
    const fase = this.#faseDe(id), config = this.#configDe(id);
    if (fase === null || !config) return null;
    const casa = this.casaDelComicio(id);
    const cuentas = this.cuentasDe(casa), censoCasa = this.censoDeLaCasaDe(casa);
    const hayRol = (r: Rol) => this.identidadConRol(r, casa) !== null;
    const cierre = fase === 'Clasificación' ? this.#cierreDe(id) : null;
    return {
      id,
      nombre: this.#nombreDe(casa),
      comicio: this.#nombreDelComicio(id),
      vence: cierreDeLaFase(this.calendarioDe(id), fase),
      ...diagnosticar({
        fase,
        hayAnfitrion: hayRol('Anfitrión'),
        anfitrionActivado: censoCasa.some(u => cuentas[u.nombre]?.rol === 'Anfitrión' && cuentas[u.nombre]?.estado === 'VERIFICADA'),
        hayGestor: hayRol('Gestor'),
        gestorQueCoteja: censoCasa.some(u => gestorQueCoteja(cuentas[u.nombre])),
        verificadas: cierre?.participacion.conVoto.length
          ?? this.censoDe(id).filter(u => tieneVoto(cuentas[u.nombre], this.#esDelPersonal(u.nombre))).length,
        vigentes: cierre?.liquidacion.publicaciones ?? this.#vivasDe(id),
        votos: cierre?.liquidacion.votos ?? this.#votosDe(id),
        umbral: this.#cifrasDe(id).umbral,
        olvidoCumplido: this.#olvidoCumplido(id)
      }, () => this.#participacion(id)!)
    };
  });

  // Cuántos comicios piden atención ahora mismo: se comparan con
  // `comiciosDelServicio()`, no con las casas.
  readonly comiciosConIncidencias = computed(() =>
    this.diagnosticoDeLosComicios().filter(e => e.incidencias > 0).length);

  // El parte de guardia del Técnico, comicio a comicio, en el orden en que
  // piden que actúe (`parteDeGuardia`).
  readonly comiciosQuePidenAtencion = computed(() => parteDeGuardia(this.diagnosticoDeLosComicios()));

  // Roles de la casa de la sesión, contados en su censo, no en el del comicio.
  // Se cuentan sobre el entero, también para el Participante, que no lo lee.
  readonly reparteDeLaCasa = computed(() => {
    const censo = this.#censoDeLaCasa();
    const cuenta = (rol: string) => censo.filter(u => u.cuenta.rol === rol).length;
    return {
      anfitriones: cuenta('Anfitrión'),
      gestores: cuenta('Gestor'),
      // De ellos, los que ya cotejan (`gestorQueCoteja`). Se pinta `gestores`,
      // y con esta cifra se avisa de que ninguno coteja.
      gestoresQueCotejan: censo.filter(u => gestorQueCoteja(u.cuenta)).length,
      // Quienes tienen voto (`tieneVoto`), como en `censoInsuficiente`. Quien es
      // del servicio no cuenta aunque sea socio.
      participantes: censo.filter(u => tieneVoto(u.cuenta, this.#esDelPersonal(u.nombre))).length
    };
  });

  // A quién se acude para el cotejo en una casa (`quienCoteja`), según tenga
  // Gestor; y en la casa en que está la sesión. Quien está en ella
  // (`#dentroDeLaCasa`) sabe además quién activó su cuenta, y para él cuenta
  // solo el Gestor que ya coteja; para los demás basta con que haya Gestor.
  quienCotejaEn(casa: CasaId): QuienCoteja {
    return quienCoteja(this.identidadConRol('Gestor', casa) !== null);
  }
  readonly quienCoteja = computed(() => this.#dentroDeLaCasa()
    ? quienCoteja(this.reparteDeLaCasa().gestoresQueCotejan > 0)
    : this.quienCotejaEn(this.casaActiva()));
  // Y a quién acude quien mira para su propio cotejo (`quienMeCoteja`): sin
  // contarse a sí mismo ni a un Gestor que aún no puede cotejar. Mira quién ha
  // activado su cuenta, así que solo a quien está en la casa
  // (`#dentroDeLaCasa`), también con el alta sin cotejar, que es quien lo
  // necesita; a los demás, lo que se dice de la casa.
  readonly quienMeCoteja = computed(() => this.#dentroDeLaCasa()
    ? quienMeCoteja(this.miNombre(), this.censoDeLaCasaDe(this.casaActiva()), this.cuentasDe(this.casaActiva()))
    : this.quienCoteja());

  // Los roles del servicio entero, para el Inicio de la Dirección: solo se le
  // dan a ella, como su factura (`estadoServicio`); a los demás, ceros.
  readonly reparteDelServicio = computed(() => {
    const filas = this.miRol() === 'Propietario' ? this.#censoEntero() : [];
    const cuenta = (rol: string) => filas.filter(f => f.cuenta.rol === rol).length;
    return {
      tecnicos: cuenta('Técnico'),
      anfitriones: cuenta('Anfitrión'),
      gestores: cuenta('Gestor'),
      participantes: filas.filter(f => tieneVoto(f.cuenta, this.#esDelPersonal(f.nombre))).length
    };
  });

  // Estado del servicio: suma de todos los comicios, porque el precio del
  // Apéndice G es por comicio. Líneas y sumas, de `factura.ts`.
  //
  // Es la cuenta de la Dirección, y solo a ella se sirve: lleva al momento las
  // contribuciones y los votos de todas las casas a la vez (el parte del Técnico
  // da la inviabilidad como aviso, nunca como recuento). A los demás, vacía.
  readonly estadoServicio = computed(() => this.miRol() === 'Propietario'
    ? this._cuentaDelServicio() : this.#factura([], 0));

  private readonly _cuentaDelServicio = computed(() => {
    const tarifa = this._marco().precioMaxPorUsuario;
    return this.#factura(this.#idsDeLosComicios().map(id => ({
      id,
      nombre: this.#nombreDe(this.casaDelComicio(id)),
      comicio: this.#nombreDelComicio(id),
      ...lineaDeFactura(this.#cierreDe(id)?.liquidacion, fechaDelLimite(this.calendarioDe(id), 'finVotacion'), () => this.actividadDelComicio(id), tarifa)
    })), new Set(this.#censoEntero().map(f => f.nombre)).size);
  });

  // La factura: las líneas de sus comicios y lo que suman.
  #factura(detalle: LineaDelServicio[], personas: number) {
    return {
      comicios: detalle.length,
      // Tres cuentas distintas: los `usuarios` de cada línea, los asientos
      // facturados (quien está en dos comicios paga en los dos); `personas`,
      // contadas una vez; y `censoDelServicio`, una fila por persona y casa. Los
      // totales suman lo que se enseña fila a fila, en la unidad mínima de la
      // moneda.
      ...totalesDeFactura(detalle, decimalesDeLaMoneda(this._marco().moneda)),
      personas,
      detalle
    };
  }

  // Un importe en la moneda guardada del marco. La pantalla de la Dirección usa
  // la del formulario.
  importe(cantidad: number): string {
    return importeEn(cantidad, this._marco().moneda);
  }

  // Cada comicio se cierra al concluir (`Cierre`). Como la congelación, es un
  // acto del calendario (`alDia`).
  private cierraLosConcluidos() {
    const pendientes = this.#todosLosComicios().filter(c => !c.cierre && this.faseDe(c.id) === 'Clasificación');
    if (!pendientes.length) return;
    // Una factura emitida no se deshace al volver.
    this.#rastroDelViaje();
    const tarifa = this._marco().precioMaxPorUsuario;
    for (const comicio of pendientes) {
      const cierre = this.#cierreAhora(comicio, tarifa);
      this.enComicio(comicio.id, c => ({ ...c, cierre }));
    }
  }

  // El cierre que se escribiría ahora. La clasificación, con el recuento del
  // libro (`#recuentoDelLibro`), el que se sirve una vez concluido.
  #cierreAhora(comicio: Comicio, tarifa: number): Cierre {
    const id = comicio.id;
    const libro = this.#libroSinSello(id);
    const clasificacion = this.#clasificar(id, this.#recuentoDelLibro(id));
    return {
      liquidacion: liquidar(this.actividadDelComicio(id), tarifa),
      participacion: this.participacionEnVivo(id),
      huellas: {
        comparaciones: sha256(libro.texto),
        contribuciones: this.#huellaDeContribuciones(id),
        referentes: sha256(this.#documentoDeReferentes(id, clasificacion)),
        registro: this.#selloDelRegistro(id, 'finVotacion')
      },
      casa: libro.casa, comicio: libro.comicio, anuladas: libro.anonimizadas,
      referentes: clasificacion.slice(0, cuartoDeMayorConsenso(clasificacion.length))
        .map(({ estable, aFavor, enContra, vistas = 0 }) => ({ estable, aFavor, enContra, vistas }))
    };
  }

  // ---- Entrar ----

  // La persona que ejerce un rol en una casa, la que encarna la sesión. Se
  // busca en el censo de la casa: el ámbito de un comicio podría dejarla fuera.
  private identidadConRol(rol: Rol, casa: string, salvo?: string): string | null {
    const cuentas = this.cuentasDe(casa);
    return this.censoDeLaCasaDe(casa).find(p => p.nombre !== salvo && cuentas[p.nombre]?.rol === rol)?.nombre ?? null;
  }

  // El Anfitrión de una casa, que lo es de todos sus comicios. No se guarda en
  // cada uno: así, un relevo vale también para los que ya había. Quién convocó
  // cada uno lo dice su acta.
  readonly #anfitrionDe = this.#por((casa: string): string | null => this.identidadConRol('Anfitrión', casa));

  // Lleva la sesión a otro comicio. Quien llama ya validó la entrada: una
  // rechazada no debe dejar la sesión en otra casa.
  #situarSesion(destino: ComicioId) {
    this._sesion.update(sesion => sesion && { ...sesion, comicio: destino });
  }

  // El comicio que propone la puerta de la DEMO mientras no se escoge una fase:
  // el primero del Ateneo.
  static readonly ESPACIO_BASE = '1' as ComicioId;

  // La entrada por rol de la DEMO: no hay credenciales que comprobar, solo el
  // puesto y el comicio que se eligen en la pantalla de acceso.
  entrarConRol(pedido: string, id?: string): boolean {
    // El rol llega de la pantalla de acceso; ha de ser uno de los cinco. El de
    // Participante no se abre por aquí: encarnaría a la primera cuenta del censo
    // que lo tiene, sin clave de alta ni puerta. Su única entrada es
    // `crearCuenta`, con la cuenta fija de la DEMO.
    const rol = pedido.trim();
    if (!esRol(rol) || rol === 'Participante') return false;

    // El personal del servicio no entra en ningún comicio. La Dirección no
    // encarna a nadie del censo; el Técnico encarna a cualquiera del servicio
    // que lo sea, de la casa que sea, porque la Dirección los nombra en todas.
    if (rol === 'Propietario') return this.#abrirSesion({ nombre: DIRECCION_SERVICIO, puesto: rol, comicio: null });
    if (rol === 'Técnico') {
      // Salvo el que dejó abierta su visita al cambiar de puesto, que vuelve a
      // ella: es de la casa, y pasar por la pantalla de acceso no la termina.
      const abierta = this.#visitaAbierta();
      const persona = abierta?.tecnico ?? this.unTecnico();
      if (!persona) return false;
      return this.#abrirSesion({ nombre: persona, puesto: rol, comicio: abierta ? this.#idsDeLaCasa(abierta.casa)[0] ?? null : null });
    }

    // Un rol de casa encarna a quien lo tiene en ella, en el comicio elegido.
    // Una casa sin nadie que lo ejerza no admite esa sesión.
    const destino = this.comicio(id ?? PolivozService.ESPACIO_BASE);
    const persona = destino && this.identidadConRol(rol, destino.casa);
    if (!destino || !persona) return false;
    return this.#abrirSesion({ nombre: persona, puesto: rol, comicio: destino.id, modoParticipacion: false });
  }

  // Abre una sesión, ya en su comicio. Común a la entrada por rol y al alta,
  // para que no diverjan. Con almohadilla: sin guardias, abriría la de
  // cualquiera.
  #abrirSesion(sesion: Sesion): true {
    this._sesion.set(sesion);
    return true;
  }

  // Un Técnico del servicio, empezando por la primera casa, o nadie. Lo usan el
  // acceso, que lo encarna, y `hayRolDelServicio`, que preguntan las pantallas.
  private unTecnico(): string | null {
    for (const casa of this.#idsDeLasCasas()) {
      const tecnico = this.identidadConRol('Técnico', casa);
      if (tecnico) return tecnico;
    }
    return null;
  }

  // Si alguien del servicio ejerce un rol del servicio: la Dirección, siempre; un
  // Técnico, si queda alguno.
  hayRolDelServicio(rol: Rol): boolean {
    return rol === 'Técnico' ? this.unTecnico() !== null : rol === 'Propietario';
  }

  // Si alguien es el único Técnico del servicio: devolverlo a Participante deja
  // las casas sin nadie que las visite, y los relevos de Anfitrión, en manos de
  // la Dirección. Se responde a quien ve a la gente de esa casa (`#veLaCasa`),
  // porque dice que esa persona tiene en ella su cuenta.
  esElUnicoTecnico(casa: CasaId, nombre: string): boolean {
    return this.#veLaCasa(casa) && this.#cuentaDe(casa, nombre)?.rol === 'Técnico'
      && this.#idsDeLasCasas().every(otra => this.identidadConRol('Técnico', otra, nombre) === null);
  }

  // Si alguien ejerce ese rol en la casa, para la pantalla de acceso. El de
  // Participante, la cuenta de la DEMO, mientras no sea del servicio.
  #hayRolEn(rol: Rol, casa: string): boolean {
    if (!esRolDeCasa(rol)) return true;
    if (rol === 'Participante') return !this.participanteDelServicio();
    return this.identidadConRol(rol, casa) !== null;
  }

  // ---- Cotejo del vínculo ----
  //
  // Las reglas, en `alta.ts`. Se coteja en cualquier fase, también a quien
  // figura en un censo publicado.

  // Por qué la sesión no alcanza a esa persona en los actos de cotejo, o null.
  private motivoSinAlcance(nombre: string): MotivoSinAlcance | null {
    return alta.motivoSinAlcance({
      rol: this.miRol(),
      activada: this.#miCuenta()?.estado === 'VERIFICADA',
      yo: this.miNombre(),
      nombre,
      enElCenso: this.#filaDe(nombre) !== undefined
    });
  }

  // Como `enCasa`, un miembro de una casa. A quien no lo es, o dejó su fila al
  // olvidarse, no le escribe nada. Con `private`: las comprobaciones fabrican
  // por aquí las cuentas que la siembra no trae.
  private enMiembro(casa: string, nombre: string, cambio: (miembro: MiembroInscrito) => MiembroInscrito) {
    this.enCasa(casa, c => ({ ...c, miembros: c.miembros.map(m => estaInscrito(m) && m.nombre === nombre ? cambio(m) : m) }));
  }

  // Escribe el alta de un miembro: el paso que la deja así es de `alta.ts`.
  #escribirAlta(casa: string, nombre: string, alta: Alta) {
    this.enMiembro(casa, nombre, m => ({ ...m, alta }));
  }

  // Coteja o corrige un vínculo. Devuelve el motivo si no cabe. Confirmar el
  // vínculo cotejado tal como estaba no corrige nada, y no deja acta.
  readonly cotejarVinculo = this.#actoGuardado((nombre: string, vinculo: string): 'ok' | MotivoSinCotejar => {
    const no = this.motivoDelCotejo(nombre, vinculo);
    if (no) return no;
    this.#cotejar(nombre, vinculo);
    return 'ok';
  });

  // El cotejo ya admitido: lo escriben este acto y el que emite el código.
  #cotejar(nombre: string, vinculo: string) {
    const limpio = comoLoEscribeLaCasa(vinculo, this.#vinculosConocidos());
    const anterior = this.#filaDe(nombre)?.vinculo ?? '';
    if (anterior === limpio) return;
    const casa = this.casaActiva();
    // El declarado se va con el cotejo: ya no espera a nadie.
    this.enMiembro(casa, nombre, ({ vinculoDeclarado: _declarado, ...m }) => ({ ...m, vinculo: limpio }));
    this.actaEnLaCasa({ tipo: 'cotejo', sujeto: nombre, vinculo: limpio, ...(anterior ? { anterior } : {}) }, { firma: this.miNombre(), casa });
  }

  // Por qué no cabe cotejar ese vínculo, o null: por ejemplo, porque saca a la
  // persona del ámbito de un comicio donde ya firmó (`dejaUnaFirmaSinFila`).
  private motivoDelCotejo(nombre: string, vinculo: string): MotivoSinCotejar | null {
    const fila = this.#filaDe(nombre);
    return motivoSinCotejar(this.motivoSinAlcance(nombre), vinculo,
      !!fila && dejaUnaFirmaSinFila(fila, vinculo, this.#vinculosConocidos(), this.#comiciosDeEstaCasa()), this.#vinculosConocidos());
  }

  // ---- Declinar un alta ----
  //
  // Separa lo no mirado de lo que no cuadraba (`alta.ts`). Reversible con otro
  // acto firmado.
  readonly rechazarAlta = this.#actoGuardado((nombre: string, motivo: string): 'ok' | MotivoSinDeclinar => {
    const no = this.motivoSinDeclinar(nombre, motivo);
    // Sin cuenta escrita no hay alta en la cola que declinar.
    const yo = this.miNombre(), casa = this.casaActiva();
    const cuenta = this.#cuentaDe(casa, nombre);
    if (no || !cuenta) return no ?? 'no-pendiente';
    const limpio = enUnaLinea(motivo);
    // El acta primero: la ficha lleva su hora.
    const hora = this.actaEnLaCasa({ tipo: 'declinacion', sujeto: nombre, motivo: limpio }, { firma: yo, casa });
    this.#escribirAlta(casa, nombre, declinada(cuenta, yo, hora, limpio));
    return 'ok';
  });

  // Por qué no cabe declinar un alta, o null (`alta.ts`). Sin `motivo`, se
  // pregunta solo si cabe, como al proponer un nombramiento: con esa respuesta
  // ofrece la cola «Declinar», y el motivo lo pide después.
  motivoSinDeclinar(nombre: string, motivo?: string): MotivoSinDeclinar | null {
    const { estado, rol } = this.#estadoBruto(nombre), fila = this.#filaDe(nombre);
    return motivoSinDeclinar({ alcance: this.motivoSinAlcance(nombre), motivo, estado,
      enUnCensoPublicado: !!fila && enUnCensoPublicado(fila.id, this.#comiciosDeEstaCasa()), conCargo: rol !== 'Participante' });
  }

  // Devolver un alta declinada a la cola, con el mismo alcance.
  readonly deshacerRechazo = this.#actoGuardado((nombre: string): 'ok' | MotivoSinDevolver => {
    const yo = this.miNombre(), casa = this.casaActiva();
    const cuenta = this.#cuentaDe(casa, nombre);
    const no = motivoSinDevolver(this.motivoSinAlcance(nombre), cuenta?.estado);
    if (no || !cuenta) return no ?? 'no-declinada';
    this.#escribirAlta(casa, nombre, devueltaALaCola(cuenta));
    this.actaEnLaCasa({ tipo: 'vuelta-a-la-cola', sujeto: nombre }, { firma: yo, casa });
    return 'ok';
  });

  // Las altas que esperan cotejo en la cola: ni cotejadas ni declinadas.
  readonly altasPorCotejar = computed(() =>
    this.censoDeLaCasa().filter(u => u.cuenta.estado === 'PENDIENTE').length);

  // Desde cuándo espera cada alta de la cola (`esperaEnLaCola`, en `actas.ts`):
  // la sala de Verificación pone delante a quien lleva más esperando
  // (`urgencia`). Como la cola, solo a quien coteja en la casa.
  readonly esperaEnLaCola = computed(() => esperaEnLaCola(this.#cotejaEnLaCasa() ? this.#registroDeLaCasa(this.casaActiva()) : []));

  // Quienes esperan en la cola figurando ya en el censo fijado del comicio de
  // la sesión: entraron cotejadas y agotaron los intentos de su código
  // (`alta.ts`). Con otro código aún votan en él, hasta su cierre. Solo a quien
  // coteja en la casa, como la cola.
  readonly colaEnElCensoFijado = computed<string[]>(() => {
    const congelada = this.#congelacionDe(this.comicioActivo());
    if (!congelada || !this.#cotejaEnLaCasa()) return [];
    const filas = new Set(congelada.censo.map(f => f.fila));
    const casa = this.casaActiva();
    return this.censoDeLaCasaDe(casa)
      .filter(u => filas.has(u.id) && this.#cuentaDe(casa, u.nombre)?.estado === 'PENDIENTE')
      .map(u => u.nombre);
  });

  // Si la sesión tiene en la casa a quién nombrar Gestor (`motivoSinNombrar`):
  // alguien cotejado que aún no lo es. Sin nadie, Inicio y Comunicación no
  // mandan a Permisos, donde no habría a quién.
  readonly hayAQuienNombrarGestor = computed(() => this.censoDeLaCasa()
    .some(u => u.cuenta.rol !== 'Gestor' && this.motivoSinNombrar(this.casaActiva(), u.nombre, 'Gestor') === null));

  // ---- Clave de alta de una casa ----
  //
  // Las reglas, en `alta.ts`: a quien no la ve (`veLaClave`) se le da vacía.
  claveDeCasa(casa: CasaId): string {
    return veLaClave(this.miRol(), casa === this.casaActiva(), this.casaEnRegistro(casa)) ? this.#claveDe(casa) : '';
  }

  // Renovar la clave de alta corta una filtración sin romper nada: solo se
  // comprueba al crear una cuenta. El acta no lleva la clave nueva, que leería
  // cualquiera.
  readonly renovarClave = this.#actoQueDa((): string => {
    if (!this.anfitrionActivo()) return '';
    const yo = this.miNombre(), casa = this.casaActiva();
    const nueva = claveNueva(new Set(this.#todasLasCasas().map(c => c.claveDeAlta)));
    this.enCasa(casa, c => ({ ...c, claveDeAlta: nueva }));
    this.actaEnLaCasa({ tipo: 'clave' }, { firma: yo, casa });
    return nueva;
  });

  // Si es la clave de alta, la vea o no quien pregunta: solo dice sí o no.
  claveCorrecta(casa: CasaId, clave: string): boolean {
    return claveCorrecta(this.#claveDe(casa), clave);
  }

  // El día en que la casa renovó su clave por última vez, o '' si nunca: el
  // acceso se lo dice a quien escribe una que no es, por si trae la de antes,
  // que ya no da de alta a nadie. Sale de su acta (`ACTA_DE_LA_CLAVE`): la
  // clave anterior no se guarda.
  claveRenovadaEl(casa: CasaId): string {
    const ultima = this.#registroDeLaCasa(casa).filter(a => a.tipo === 'clave').at(-1);
    return ultima ? fechaLegible(PolivozService.fechaDe(ultima.fechada)) : '';
  }

  // Qué puerta abre cada casa al Participante: crear, activar, entrar o ninguna
  // (`alta.ts`).
  accesoParticipante(casa: CasaId): PuertaDelParticipante {
    return puertaDelParticipante(this.#cuentaDe(casa, CUENTA_DEMO), this.casaEnRegistro(casa));
  }

  // Si a la cuenta de la DEMO (`CUENTA_DEMO`) le quedan duelos por juzgar en un
  // comicio: está en su censo, la lista da para votarla y no ha gastado el
  // techo. Lo pregunta el acceso, sin sesión, antes de sugerir la Votación.
  leQuedanDuelos(id: ComicioId): boolean {
    return this.censoDe(id).some(p => p.nombre === CUENTA_DEMO)
      && quedanPorJuzgar(this.#techoDe(id), votosDados(CUENTA_DEMO, this.#libroDe(id))) > 0;
  }

  // ---- Las altas de la casa ----
  //
  // Se juzgan por la casa, y no por el comicio que se mira
  // (`puertaDelParticipante`, en `alta.ts`).
  #comiciosEnFase(casa: string, fase: Fase): Comicio[] {
    return this.comiciosDe(casa).filter(c => this.#faseDe(c.id) === fase);
  }

  // Si una casa admite altas: alguno de sus comicios está en Registro. Lo
  // preguntan el acceso, la clave (`claveDeCasa`), la puerta del Participante
  // (`accesoParticipante`) y el próximo Registro (`proximoRegistro`).
  readonly casaEnRegistro = this.#por((casa: string): boolean => this.#idsDeLaCasa(casa).some(id => this.#faseDe(id) === 'Registro'));

  // Hasta cuándo las admite: el cierre del último de sus Registros abiertos. Si
  // antes, o en ese mismo instante, se abre el de otro comicio convocado,
  // cuenta su cierre, y así mientras se enlacen: entre dos Registros que se
  // tocan, la puerta no se cierra. Null si no tiene ninguno abierto.
  cierreDeLasAltas(casa: CasaId = this.casaActiva()): string | null {
    const cierra = (c: Comicio) => limiteDe(c.calendario, 'finRegistro'), abre = (c: Comicio) => limiteDe(c.calendario, 'inicio');
    const abierto = this.#comiciosEnFase(casa, 'Registro')
      .reduce<Comicio | null>((a, c) => !a || cierra(c) > cierra(a) ? c : a, null);
    if (!abierto) return null;
    const ultimo = this.#comiciosEnFase(casa, 'Programado').sort((a, b) => abre(a) - abre(b))
      .reduce((a, c) => abre(c) <= cierra(a) && cierra(c) > cierra(a) ? c : a, abierto);
    return this.momentoDelHito('finRegistro', false, ultimo.id);
  }

  // El próximo Registro de una casa que hoy no admite altas: el del comicio
  // convocado que lo abre antes, con su momento y, a quien está en ella, su
  // nombre. Null si las admite o si no tiene ninguno convocado.
  proximoRegistro(casa: CasaId = this.casaActiva()): { id: string; comicio: string; momento: string } | null {
    if (this.casaEnRegistro(casa)) return null;
    const primero = this.#comiciosEnFase(casa, 'Programado')
      .reduce<Comicio | null>((a, c) => !a || limiteDe(c.calendario, 'inicio') < limiteDe(a.calendario, 'inicio') ? c : a, null);
    return primero ? { id: primero.id, comicio: casa === this.casaActiva() ? primero.nombre : '', momento: this.momentoDelHito('inicio', false, primero.id) } : null;
  }

  // Si la cuenta de la puerta del Participante (`CUENTA_DEMO`) es hoy del
  // personal del servicio, que no se da de alta ni participa en ninguna casa,
  // tampoco en la suya: entonces esa puerta no se abre en ninguna, y el acceso
  // lo dice.
  readonly participanteDelServicio = computed(() => this.#esDelPersonal(CUENTA_DEMO));

  // Crea la cuenta del Participante, pendiente de cotejo como cualquiera, o
  // retoma la que ya tiene. Si naciera con el código emitido, el registro
  // llevaría la firma de un Gestor que no cotejó nada.
  readonly crearCuenta = this.#actoGuardado((vinculo: string, id?: string, clave: string = ''): 'ok' | MotivoSinCrearCuenta => {
    const nombre = CUENTA_DEMO; // la DEMO encarna siempre a la misma persona
    const destino = this.comicio(id ?? this.comicioActivo());
    const no = alta.motivoSinCrearCuenta({
      delServicio: this.participanteDelServicio(),
      puerta: destino ? this.accesoParticipante(destino.casa) : null,
      claveCorrecta: !!destino && this.claveCorrecta(destino.casa, clave),
      vinculo
    });
    if (no || !destino) return no ?? 'sin-comicio';
    const casa = destino.casa;
    this.#abrirSesion({ nombre, puesto: 'Participante', comicio: destino.id, modoParticipacion: false });
    // Alta solo la primera vez: quien ya es miembro conserva su fila y su alta.
    if (!this.#cuentaDe(casa, nombre)) {
      this.enCasa(casa, c => ({ ...c, miembros: [...c.miembros, {
        // Una baja puede dejar huecos: no vale la longitud.
        id: siguienteOrdinal(c.miembros.map(m => m.id)),
        nombre,
        // Sin vínculo vigente hasta el cotejo (ver «Cotejo del vínculo»).
        vinculo: '',
        vinculoDeclarado: enUnaLinea(vinculo) || VINCULO_AL_NACER,
        rol: 'Participante',
        alta: { estado: 'PENDIENTE' }
      }] }));
      this.actaEnLaCasa({ tipo: 'alta' }, { firma: nombre, casa });
    }
    return 'ok';
  });

  readonly cerrarSesion = this.#acto(() => {
    this.#dejarLaSesion();
    this._cierresDeSesion.update(n => n + 1);
  });

  // Con la sesión termina la visita en curso, también la que el Técnico conservó
  // al cambiar de puesto, como promete el manual. Y se va lo que quien la cierra
  // dejó a medias, como se le avisa (`borradoresQueSeDescartan`); lo de otra
  // persona que entrara antes en la pestaña se queda, y solo ella lo ve.
  #dejarLaSesion() {
    const yo = this.miNombre();
    this.#cerrarVisitaConservada();
    this._sesion.set(null);
    for (const que of ['borradores', 'mensajes', 'formularios'] as const) this.#ponerAparte(que, b => b.de === yo, null);
  }

  // Cuántas veces se ha cerrado la sesión en esta carga: con cada una, la raíz,
  // que tiene el enrutador, lleva la pestaña a la portada, la cierre quien la
  // cierre. Se cuentan, y no se mira si hay sesión: un cierre seguido de otra
  // entrada en el mismo acto la deja abierta, y la raíz ha de verlo igual.
  private _cierresDeSesion = signal(0);
  readonly cierresDeSesion = this._cierresDeSesion.asReadonly();

  // ---- Quién participa, y desde qué Inicio ----

  // Por qué la sesión no administra su casa, o null (`comicios.ts`).
  private motivoSinAdministrar(): MotivoSinAdministrar | null {
    return comicios.motivoSinAdministrar(this.miRol(), this.#miCuenta()?.estado);
  }

  private anfitrionActivo(): boolean {
    return !this.motivoSinAdministrar();
  }

  // Publican y votan los roles de casa; el servicio no participa.
  puedeParticipar(): boolean {
    return esRolDeCasa(this.miRol());
  }

  // Cuenta cotejada de la casa que no está en el censo de este comicio (se
  // llega por el acceso, con «Leerlo» o como Anfitrión). Las no cotejadas no
  // cuentan. Privado: las pantallas preguntan `motivoSinParticipar`.
  readonly #fueraDelCenso = computed(() => this.puedeParticipar() && cotejada(this.#miCuenta()) && !this.#enElCenso());

  // Si quien mira tiene fila en el censo del comicio en que está la sesión,
  // publicado o no: es para el servicio.
  readonly #enElCenso = computed(() => {
    const yo = this.miNombre();
    return this.censoDe(this.comicioActivo()).some(p => p.nombre === yo);
  });

  // Por qué quien mira, con la cuenta cotejada, no está en el censo del
  // comicio, o null (`motivoFueraDelCenso`, en `censo.ts`). Lo redactan igual
  // el Inicio, el perfil y las dos salas (`avisoFueraDelCenso`).
  readonly porQueFueraDelCenso = computed<FueraDelCenso | null>(() => {
    if (!this.#fueraDelCenso()) return null;
    const id = this.comicioActivo(), yo = this.miNombre();
    return motivoFueraDelCenso(yo, this.#filaDe(yo), this.#ambitoDe(id), this.#congelacionDe(id)?.censo);
  });

  // Si el censo del comicio de la sesión ya se fijó: un cotejo de ahora ya no
  // abre sus salas.
  readonly censoYaFijado = computed(() => !!this.#congelacionDe(this.comicioActivo()));

  // A quien el censo ya fijado dejó fuera con el alta aún en la cola: cotejarla
  // y activarla no le abrirían este comicio, solo los siguientes. Lo dicen el
  // Inicio, el perfil y la sala de votación, que no le ofrece activar nada
  // (`avisoCensoFijadoSinCotejo`). Quien entró en él cotejada y vuelve a la
  // cola porque agotó los intentos de su código sigue dentro: con otro código,
  // vota.
  readonly censoFijadoSinCotejo = computed(() =>
    this.censoYaFijado() && this.motivoSinParticipar() === 'sin-verificar'
      && this.#miCuenta()?.estado === 'PENDIENTE'
      && !this.#enElCenso());

  // A quien espera en la cola con un vínculo que el ámbito del comicio no
  // alcanza (`fueraAlCotejarse`, en `censo.ts`), el Inicio y el perfil no le
  // prometen la sala, y lo dicen en condicional (`avisoAmbitoSinCotejo`), porque
  // quien coteja puede darle otro. Con el censo ya fijado manda
  // `censoFijadoSinCotejo`.
  readonly ambitoSinCotejo = computed<AmbitoSinCotejo | null>(() => {
    const fila = this.#filaDe(this.miNombre());
    if (!fila || this.censoYaFijado() || this.motivoSinParticipar() !== 'sin-verificar'
      || this.#miCuenta()?.estado !== 'PENDIENTE') return null;
    return fueraAlCotejarse(fila, this.#ambitoDe(this.comicioActivo()), this.#vinculosConocidos());
  });

  // Por qué la sesión no puede firmar, recibir comparaciones ni votar, o null
  // (`roles.ts`).
  readonly motivoSinParticipar = computed(() => roles.motivoSinParticipar({
    haySesion: this.haySesion(), puedeParticipar: this.puedeParticipar(), delPersonal: this.#sesionDelPersonal(),
    fueraDelCenso: this.#fueraDelCenso(), alta: this.#miCuenta()?.estado ?? null
  }));

  // Cambiar de modo es cambiar de Inicio (`/panel` frente al del puesto), y cada
  // uno vuelve a su altura (la raíz, `alturasDeInicio`). Solo lo tiene la sesión
  // de una cuenta de casa. Lo piden los guardianes en cada entrada en una sala:
  // si el modo no cambia, la sesión es la misma, y guardar no vuelve a escribir
  // el estado entero (`#guardar`, que compara por identidad).
  cambiarModoParticipacion(on: boolean) {
    this._sesion.update(sesion => sesion && 'modoParticipacion' in sesion && sesion.modoParticipacion !== on
      ? { ...sesion, modoParticipacion: on } : sesion);
  }

  // El rol de confianza (Gestor, Anfitrión o Técnico) de la cuenta de la sesión,
  // o null. No es el puesto de entrada: el olvido pregunta por la cuenta.
  readonly rolDeConfianza = computed<Rol | null>(() => {
    if (!this.haySesion()) return null;
    const rol = this.#miCuenta()?.rol;
    return rol && rol !== 'Participante' ? rol : null;
  });

  // El rol que retiene el olvido de quien entra como Participante
  // (`motivoSinOlvidarse`): el de confianza de su cuenta o, si es Técnico en
  // otra casa, ese. Lo dicen el perfil y la sala de publicación.
  readonly rolQueRetieneElOlvido = computed<Rol | null>(() =>
    this.rolDeConfianza() ?? (this.#sesionDelPersonal() ? 'Técnico' : null));

  // Quién es en su casa quien mira: su rol de confianza o, sin él, su puesto.
  // Por la puerta del Participante entra también quien es Gestor o Anfitrión de
  // la casa, y su directorio y su ayuda no lo mandan a buscarse a sí mismo. Una
  // sesión del servicio es su puesto, aunque su nombre tenga cuenta en la casa.
  // Sin sesión, ninguno.
  readonly rolPropio = computed<Rol | null>(() => esRolDeCasa(this.miRol())
    ? this.rolDeConfianza() ?? this.miRol() : this.miRol());

  tieneModoParticipacion(): boolean {
    return roles.tieneModoParticipacion(this.miRol());
  }

  // Si quien gobierna la casa está participando en vez de ejercer su rol, sin
  // cerrar la sesión (la ayuda cambia según esto). De ello depende también su
  // Inicio (`Armazon.inicio`), que se lee de la tabla de rutas: el servicio no
  // sabe de rutas.
  readonly enModoParticipacion = computed(() => {
    const sesion = this._sesion();
    return this.tieneModoParticipacion() && !!sesion && 'modoParticipacion' in sesion && sesion.modoParticipacion;
  });

  // La sala que la fase abre a quien mira y el acto que le pide, o `null`
  // (`roles.ts`).
  readonly salaDeLaFase = computed(() => roles.salaDeLaFase({
    ...this.#enLaFase(), motivo: this.motivoSinParticipar(),
    conCodigo: this.#miCuenta()?.estado === 'CODIGO_EMITIDO', leeResultados: this.#resultadosDeLaCasa()
  }));

  readonly actoPendiente = computed(() => roles.actoPendiente({
    ...this.#enLaFase(), motivo: this.motivoSinParticipar(), sinFirmar: this.conBorradorPropio()
  }));

  // Lo que la fase deja hacer a quien participa. Lo comparten la sala a la que
  // se le lleva, el acto pendiente y la invitación del modo participación:
  //   - en la Publicación, si ya firmó y si aún cabe una firma;
  //   - en la Votación, si le quedan comparaciones y si, con ellas, la sala le
  //     sirve un duelo que juzgar.
  readonly #enLaFase = computed(() => {
    const fase = this.fase();
    const porJuzgar = fase === 'Votación' && this.comparacionesPorJuzgar() > 0;
    return {
      fase, porJuzgar,
      firmada: this.actividadPropia().firmadas > 0,
      cabeFirma: fase === 'Publicación' && this.cabeUnaFirma(),
      juzga: porJuzgar && this.dueloQueServir()
    };
  });

  // ---- La clasificación y los Referentes ----

  // Clasificación de un comicio: solo compiten las contribuciones vigentes, en
  // el orden de `ordenDeLaClasificacion` (`nucleo`). La sella el cierre
  // (`#cierreAhora`), se publique o no: por eso lleva el recuento aunque la
  // lista lo calle (`_contribucionesNumeradas`).
  readonly #clasificacion = this.#por((id: string): ContribucionDelComicio[] => this.#clasificar(id, this.#recuento(id)));

  #clasificar(id: string, recuento: Recuento | null): ContribucionDelComicio[] {
    return this.#numeradas(id).filter(p => !p.retirada)
      .map(p => ({ ...p, ...votosDe(recuento?.votos, p.estable), vistas: recuento?.vistas.get(p.estable) ?? 0 }))
      .sort(ordenDeLaClasificacion);
  }

  // La que se publica, a la casa, con cuál es la de quien mira. Sin resultados
  // públicos saldría ordenada por identificador, un orden falso: se calla, como
  // el libro. La condición va aquí y no en la pantalla, para que tampoco
  // responda a la consola.
  readonly clasificacion = computed<ContribucionServida[]>(() => {
    if (!this.#resultadosDeLaCasa()) return [];
    const yo = this.miNombre();
    return this.#clasificacion(this.comicioActivo()).map(({ estable, ...p }) => ({ ...p, propia: p.firmante === yo }));
  });

  // El primer cuarto de la clasificación (`cuartoDeMayorConsenso`).
  readonly referentes = computed(() => {
    const orden = this.clasificacion();
    return orden.slice(0, cuartoDeMayorConsenso(orden.length));
  });

  // Los Referentes que se publicaron al concluir, como los guardó el cierre
  // (`Cierre`), y cada contribución como está hoy en la lista. Se sirven a quien
  // lee la clasificación, y solo si un olvido posterior la cambió, también si
  // se llevó la última contribución: si no, son los de hoy.
  readonly referentesAlConcluir = computed<ContribucionServida[]>(() => {
    const id = this.comicioActivo(), cierre = this.#cierreDe(id);
    if (!cierre || !this.#resultadosDeLaCasa() || !this.#referentesAlterado()) return [];
    const numeradas = new Map(this.#numeradas(id).map(({ estable, ...p }) => [estable, p]));
    const yo = this.miNombre();
    return cierre.referentes.flatMap(r => {
      const p = numeradas.get(r.estable);
      return p ? [{ ...p, aFavor: r.aFavor, enContra: r.enContra, vistas: r.vistas, propia: p.firmante === yo }] : [];
    });
  });

  // La contribución vigente de quien mira, de las que se sirven
  // (`contribuciones`), o nula.
  readonly miContribucion = computed(() => this.contribuciones().find(p => p.propia && !p.retirada) ?? null);

  // Su puesto en la clasificación, de cuántas, y si está entre los Referentes.
  // Nulo sin clasificación publicada o sin contribución vigente.
  readonly miPuesto = computed(() => {
    const orden = this.clasificacion();
    const i = orden.findIndex(p => p.propia);
    return i < 0 ? null : { id: orden[i].id, puesto: i + 1, de: orden.length, referente: i < this.referentes().length };
  });

  // La cabecera de Referentes (`cabecera.ts`): si su participación alcanza el
  // umbral, sin juzgar el resultado, con lo que hace falta para comprobarlo sin
  // preguntar al servicio (quiénes votaron lo dice el libro), y el índice de
  // libertad de expresión. Transparencia la lee y la compara con el libro
  // (`cotejarReferentes`).
  #cabeceraDeReferentes(id: string, vistas: readonly number[]): string[] {
    const { conVoto, votaron } = this.#participacionContada(id);
    const p = participacionDe(conVoto.length, votaron.length), umbral = this.#cifrasDe(id).umbral;
    const numero = new Map((this.#congelacionDe(id)?.censo ?? []).map(f => [f.fila, f.numero]));
    const numeros = conVoto.map(fila => numero.get(fila) ?? 0).sort((a, b) => a - b);
    // Sin los nombres de la casa y del comicio, que se pueden cambiar después:
    // lo único que mueve un documento sellado de Referentes es el olvido
    // (`#referentesAlterado`).
    return [lineaDeLaParticipacion(p.votantes, p.verificados, p.pct), lineaDelUmbral(umbral, umbralAlcanzado(p, umbral)),
      lineaDeLasCuentasConVoto(numeros),
      lineaDeLaVisibilidad(vistas.length, sueloDel95(vistas), apartadasDelSuelo(vistas.length), minimoDeVisibilidad(vistas))];
  }

  // El documento de Referentes de un comicio, tras su cabecera: de su
  // clasificación entera, su primer cuarto. Con las columnas, el orden y el
  // formato de la tabla, para que la huella acredite lo que se ve: el número de
  // cada contribución, que decide los empates, va en ella delante del texto.
  #documentoDeReferentes(id: string, clasificacion: readonly ContribucionServida[]): string {
    const cabeceras = ['#', 'Pts', 'Vis', 'ID', 'Contribución', 'Firma'];
    const filas = clasificacion.slice(0, cuartoDeMayorConsenso(clasificacion.length)).map((contribucion, i) => [
      (i + 1).toString(),
      // Con `dosDecimales`, como la tabla: que no digan «2,80» y «2.80».
      dosDecimales(puntuacion(contribucion.aFavor, contribucion.enContra)),
      // Las veces que salió en un duelo del libro.
      conMillares(contribucion.vistas ?? 0),
      contribucion.id,
      contribucion.texto || '',
      // El número del censo de quien firma, como en Contribuciones.
      this.#numeroEnElCenso(id, firmaDeLaContribucion(contribucion)).toString()
    ]);
    return this.#cabeceraDeReferentes(id, clasificacion.map(c => c.vistas ?? 0)).map(lineaDeCabecera).join('\n') + '\n' + csvDe(cabeceras, filas);
  }

  // Si el documento del comicio de la sesión ya no da la huella que selló el
  // cierre.
  readonly #referentesAlterado = computed(() => {
    const id = this.comicioActivo(), cierre = this.#cierreDe(id);
    return !!cierre && cierre.huellas.referentes !== sha256(this.#documentoDeReferentes(id, this.#clasificacion(id)));
  });

  // ---- La sala de publicación y la contribución ----

  // Por qué no cabe firmar ahora, o null (`firma.ts`).
  motivoSinFirmar(autorDeclarado?: string): MotivoSinFirmar | null {
    return firma.motivoSinFirmar(autorDeclarado, this.miNombre(), this.motivoSinParticipar(), this.fase());
  }

  readonly #salasDe = this.#por((id: string): SalasDeFirma => this.comicio(id)?.salasDeFirma ?? SIN_SALAS);

  // La de quien mira en el comicio en que está, si la tiene abierta.
  #miSala(): Instante | undefined {
    const salas = this.#salasDe(this.comicioActivo()), yo = this.miNombre();
    return Object.hasOwn(salas, yo) ? salas[yo] : undefined;
  }

  // Cuándo abrió la sala esta persona, o null.
  readonly salaDeFirmaAbiertaEn = computed<number | null>(() => this.#miSala() ?? null);

  // Cada entrada en la sala reinicia el reloj, a propósito. Recargar no es
  // entrar (ver `_salaDeFirmaMontada`). La hora la pone el servicio: si llegara
  // como argumento, se podría firmar al instante, también en los últimos cinco
  // minutos de la Publicación.
  readonly abrirSalaDeFirma = this.#acto((): number | null => {
    if (this.motivoSinFirmar()) return null;
    const abierta = this.#miSala();
    const recarga = this._salaDeFirmaMontada() && abierta !== undefined;
    this.montarSalaDeFirma(true);
    return recarga ? abierta : this.rearmarSalaDeFirma();
  });

  // Salir hace que la visita siguiente sea una entrada. La raíz también cierra
  // la sala si la carga arranca en otra pantalla.
  cerrarSalaDeFirma() {
    this.montarSalaDeFirma(false);
  }

  // Lo que falta para poder firmar. Sin sala abierta, la espera entera; si no
  // se puede firmar por otro motivo, ninguna. Lo que falta se cuenta a la hora
  // del latido, o a la que dé la sala, que lleva su cuenta con un reloj más
  // fino (`ui/espera.ts`).
  esperaDeFirmaRestanteMs(ahora: Instante = this._latido()): number {
    return firma.esperaDeFirmaRestanteMs(this.#miSala(), ahora, !this.motivoSinFirmar(), this.cabeUnaFirma());
  }

  // Por qué no se guardaría ahora esta contribución, o null: lo que comprueba
  // `publicar`, sin tocar nada.
  motivoSinPublicar(escrito: string, autorDeclarado?: string): MotivoSinPublicar | null {
    // El texto no va en `motivoSinFirmar`, que se pregunta antes de haberlo.
    return firma.motivoSinPublicar(
      this.motivoSinFirmar(autorDeclarado),
      motivoTextoInadmisible(textoAlFirmar(escrito), this.config().maxCaracteres),
      this.#miSala(),
      this.cabeUnaFirma(),
      this._latido());
  }

  // La sal de la hoja (`hojaDeLaFila`) la saca el dispositivo de quien firma
  // (la sala de publicación): si la sacara el servicio, que conoce la semilla y
  // las demás hojas, probaría sales hasta dar con la huella de la lista que le
  // conviniera. Sin ella, o sin su forma, se saca aquí.
  //
  // La hoja que se lleva el dispositivo se guarda con la contribución
  // (`#guardar`): si se guardara sola, tras recargar acusaría de quitar lo que
  // nunca llegó a guardarse.
  readonly publicar = this.#actoGuardado((escrito: string, autorDeclarado?: string, sal?: string): 'ok' | MotivoSinPublicar => {
    const motivo = this.motivoSinPublicar(escrito, autorDeclarado);
    // Si la sala nunca se abrió, se abre aquí y esta firma espera. Una abierta
    // no se reinicia: una firma negada por prisa no suma otra espera.
    if (motivo === 'espera' && this.#miSala() === undefined) this.rearmarSalaDeFirma();
    if (motivo) return motivo;
    const texto = textoAlFirmar(escrito);
    const yo = this.miNombre(), id = this.comicioActivo();
    const salDeLaFirma = esSal(sal) ? sal : salNueva();
    const hoja = hojaDeLaFila(salDeLaFirma, [yo, texto]);
    // La misma hora que decide si la firma cabe (`cabeUnaFirma`).
    const hora = this.#horaEnElComicio(id);
    this.#rastroSiVaPorDelante(hora);
    // Una contribución por persona: sustituye a la anterior, con un número
    // que no es el de la sustituida. Ningún duelo nombra aún el de nadie: un
    // comicio con duelos en su libro ya no vuelve a la Publicación
    // (`#yaVota`).
    this.enComicio(id, c => ({ ...c, contribuciones: [{
      id: siguienteOrdinal(c.contribuciones.map(p => p.id)).toString(),
      firmada: hora,
      estado: 'vigente',
      // La firma es la de la sesión.
      firmante: yo,
      texto,
      sal: salDeLaFirma,
      hoja
    }, ...c.contribuciones.filter(p => firmanteDe(p) !== yo)] }));
    // Editar es volver a firmar: el reloj vuelve a empezar.
    this.rearmarSalaDeFirma();
    // Y la hoja, al dispositivo de quien firma: la de la última firma.
    this.#ponerAparte('hojas', h => h.de === yo && h.comicio === id, { de: yo, comicio: id, hoja, sal: salDeLaFirma, texto });
    return 'ok';
  });

  readonly miHojaFirmada = this.#miPrueba('hojas');

  // Atajo de la DEMO (`conEsperaCumplida`). Solo con la espera corriendo, que no
  // arranca si ya no cabe en la Publicación: sin ella, no mueve nada.
  readonly saltarEsperaDeFirmaEnLaDemo = this.#acto((): 'ok' | 'sin-espera' => {
    const id = this.comicioActivo();
    const movidas = conEsperaCumplida(this.#salasDe(id), this.miNombre(), this._latido());
    if (!movidas) return 'sin-espera';
    this.enComicio(id, c => ({ ...c, salasDeFirma: movidas }));
    return 'ok';
  });

  // Pone el reloj a cero al entrar, firmar o retirar, si a la Publicación le
  // cabe la espera entera (`salasRearmadas`), y devuelve la hora puesta.
  private rearmarSalaDeFirma(): number | null {
    const cabe = this.cabeUnaFirma(), ahora = this._latido();
    const id = this.comicioActivo();
    const antes = this.#salasDe(id);
    const despues = salasRearmadas(antes, this.miNombre(), ahora, cabe);
    if (despues !== antes) this.enComicio(id, c => ({ ...c, salasDeFirma: despues }));
    return cabe ? ahora : null;
  }

  // Borrar: solo la propia y con la lista abierta. Tras la congelación, retirar
  // es el derecho al olvido, que marca la fila en vez de borrarla.
  //
  // Sin nombrarla: cada cual tiene una sola, y en la Publicación su número es
  // provisional y no se sirve (`contribuciones`). Un argumento nombraría otra, y
  // con él no se retira nada: quien pidiera borrar la ajena no borraría la suya.
  readonly retirar = this.#actoGuardado((...ninguna: never[]): 'ok' | MotivoSinRetirar => {
    const comicio = this.comicioActivo();
    const yo = this.miNombre();
    const contribucion = this.#contribucionesDe(comicio).find(p => firmanteDe(p) === yo);
    const motivo = firma.motivoSinRetirar(ninguna.length > 0, !!contribucion && !!yo, this.fase());
    if (motivo || !contribucion) return motivo ?? 'sin-contribucion';
    this.enComicio(comicio, c => ({ ...c, contribuciones: c.contribuciones.filter(p => p.id !== contribucion.id) }));
    // Retirar no espera, pero rearma el reloj para la siguiente.
    this.rearmarSalaDeFirma();
    // Ya no hay hoja que buscar en la lista.
    this.#ponerAparte('hojas', h => h.de === yo && h.comicio === comicio, null);
    return 'ok';
  });

  // Lo que la sesión tiene en los comicios de su casa y el olvido se llevaría:
  // sus votos y sus contribuciones vigentes. Los nombra su constancia.
  huellaEnLaCasa(): { votos: number; contribuciones: number } {
    const nombre = this.miNombre();
    const comicios = this.#comiciosDeEstaCasa();
    return {
      votos: comicios.reduce((n, c) => n + votosDados(nombre, c.libro), 0),
      contribuciones: comicios.reduce((n, c) => n + c.contribuciones.filter(p => firmanteDe(p) === nombre).length, 0)
    };
  }

  // ---- El derecho al olvido ----

  // Derecho al olvido: quien se va se lleva su influencia. Sus votos se anulan
  // con constancia anónima y su contribución se retira (el identificador queda
  // si la lista estaba congelada). Los demás votos no se tocan. Sin sesión, o
  // con una cuenta que aún no puede ejercerlo, dice por qué.
  //
  // La cuenta es de la casa: alcanza a todos sus comicios, a cada cual por su
  // identificador.
  readonly ejercerElOlvido = this.#acto((): 'ok' | MotivoSinOlvidarse | 'sin-guardar' => {
    const nombre = this.miNombre();
    const casa = this.casaActiva();
    const no = motivoSinOlvidarse(this.miRol(), !!this.#miCuenta(), this.rolQueRetieneElOlvido());
    if (no) return no;
    // Se guarda con la sesión ya cerrada: quien se va deja de tener cuenta.
    const olvidado = this.#guardarOReponer((): 'ok' => {
      const tachar = this.#escribirElOlvido(nombre, casa);
      this.#dejarLaSesion();
      // Con ella se va lo que la pestaña tenía de su cuenta en la casa: sus
      // marcas de lectura y sus pruebas de los comicios (`PRUEBAS_DEL_ESTADO`),
      // que ya no verá.
      this.aparte.leido.set(leidoSin(this.aparte.leido(), nombre, casa));
      this.#ponerAparte('enterados', m => m.de === nombre && m.casa === casa, null);
      this.#ponerAparte('avisosLeidos', m => m.de === nombre && m.casa === casa, null);
      const ids: readonly string[] = this.#idsDeLaCasa(casa);
      for (const que of PRUEBAS_DEL_ESTADO) this.#ponerAparte(que, p => p.de === nombre && ids.includes(p.comicio), null);
      // Lo que otras personas dejaron a medias en esa casa es suyo: se queda, sin
      // el nombre de quien se va, como lo que ya firmaron o enviaron. El mensaje
      // sin casa es del correo que se cruza el personal, que también lo pierde.
      const sinEl = <T>(b: T): T => aMediasSin(b, nombre, tachar);
      this.aparte.borradores.update(lista => lista.map(b => ids.includes(b.comicio) ? sinEl(b) : b));
      this.aparte.mensajes.update(lista => lista.map(b => b.casa === casa || !b.casa ? sinEl(b) : b));
      this.aparte.formularios.update(lista => lista.map(b =>
        (b.formulario === 'comicio' ? ids.includes(b.donde) : b.donde === casa) ? sinEl(b) : b));
      return 'ok';
    });
    if (olvidado === 'ok') this._cierresDeSesion.update(n => n + 1);
    return olvidado;
  });

  // Lo que el olvido cambia de lo que guarda el servicio. Devuelve cómo se tacha
  // el nombre en lo que la pestaña guarda aparte: los vínculos y los nombres de
  // los comicios, con la escritura que les da la casa.
  #escribirElOlvido(nombre: string, casa: CasaId): (texto: string, campo: string) => string {
    // Lo que el olvido cambia queda comprometido antes de que se vaya: lo que el
    // calendario ya cerró (`#acto`) y lo que cierre la hora de su acta.
    const hora = this.#horaDelOlvido(casa);
    this.#alDiaDelActa(casa, hora);

    const ids = this.#idsDeLaCasa(casa);
    const comicios = this.comiciosDe(casa);

    // La fila estable del censo, leída antes de perder el nombre y sellada en
    // cada fila anulada (ver `indiceDelCenso`), y las identidades que deben
    // seguir legibles (`amparados`): las de todas las casas, porque lo que
    // guarda la suya puede nombrar a alguien de otra, como el correo del
    // personal.
    const filaOlvidada = this.#filaDe(nombre)?.id;
    const ajenos = amparados(this.#idsDeLasCasas().flatMap(id => this.censoDeLaCasaDe(id)));
    const sinSuNombre = (texto: string) => tachado(texto, nombre, ajenos);

    // Los nombres que da la casa, tachados sin que dos distintos queden iguales
    // (`tachadosDistintos`): los vínculos, letra a letra, como los compara el
    // ámbito; los comicios, como al renombrarlos, y la casa, frente a las demás
    // y a los nombres del servicio.
    const enLista = (nombres: readonly string[]) => nombres.map(n => ({ id: '', nombre: n }));
    const vinculos = tachadosDistintos([
      ...this.censoDeLaCasaDe(casa).flatMap(u => [u.vinculo, u.vinculoDeclarado ?? '']),
      ...comicios.flatMap(c => [...(c.ambito.vinculos ?? []), ...(c.congelacion?.censo ?? []).map(f => f.vinculo)])
    ].filter(Boolean), sinSuNombre, (nuevo, otros) => otros.includes(nuevo));
    const nombreDeLaCasa = this.#nombreDe(casa);
    const nombres = {
      comicio: tachadosDistintos(comicios.map(c => c.nombre), sinSuNombre,
        (nuevo, otros) => !!comicioQueSeConfunde(nuevo, enLista(otros))),
      casa: tachadosDistintos([nombreDeLaCasa], sinSuNombre,
        (nuevo, otros) => nombreDeCasaReservado(nuevo) || !!yaSeLlamaAsi(nuevo, enLista(otros)),
        this.#todasLasCasas().filter(c => c.id !== casa).map(c => c.nombre))
    };

    // Lo publicado no se sella aquí: lo escribieron la congelación y el cierre
    // (`alDia`). Censo y lista solo dejan hueco desde la Votación: si figuraba
    // en algún censo congelado, su fila sigue en la casa, sin nombre, porque
    // esos censos la citan por su número; si no, sale sin rastro.
    const publicada = filaOlvidada !== undefined
      && enUnCensoPublicado(filaOlvidada, comicios);

    // Qué queda lo decide `olvido.ts`, comicio a comicio: su lista y su libro;
    // su nombre, su enunciado, su ámbito y sus salas de publicación, y lo que
    // guardan su congelación (los vínculos de entonces) y su cierre (los
    // nombres que encabezaban el libro).
    //
    // El acta es de la casa, y es una. Lleva una hora que no retrocede en
    // ningún registro (`actaEnLaCasa`) ni queda antes de ninguna fila de sus
    // libros (`#horaDelOlvido`), y el número de quien se va en cada censo
    // publicado, leído antes de que el censo lo pierda.
    const comoQuedaElVinculo = (vinculo: string) => comoQueda(vinculo, vinculos, nombre, ajenos);
    // Con el número, la última fila de cada libro (0 sin ninguna): quien rehace
    // el sorteo sabe así entre qué filas cayó el olvido, aunque compartan su
    // segundo. Y de cada comicio, las contribuciones con número a las que tacha
    // su nombre, que cita el acta (`citasDelOlvido`).
    const numeros: Record<ComicioId, number> = {}, filas: Record<ComicioId, number> = {};
    const tachadas: Record<ComicioId, FilaCitada[]> = {};
    for (const id of ids) {
      const congelada = !!this.#congelacionDe(id);
      const numero = congelada ? this.#numeroEnElCenso(id, { nombre }) : 0;
      if (numero > 0) {
        numeros[id] = numero;
        filas[id] = (this.comicio(id)?.libro ?? []).reduce((ultima, f) => Math.max(ultima, f.n), 0);
      }
      // Las hojas de su libro, antes de anular sus filas: las anuladas las
      // conservan.
      const eslabones = this.#eslabones(id);
      const antes = this.comicio(id)?.contribuciones ?? [];
      this.enComicio(id, c => ({
        ...c,
        nombre: comoQueda(c.nombre, nombres.comicio, nombre, ajenos),
        enunciado: sinSuNombre(c.enunciado),
        ambito: ambitoSin(c.ambito, nombre, ajenos, vinculos),
        salasDeFirma: salasSin(c.salasDeFirma, nombre),
        contribuciones: contribucionesTrasElOlvido(c.contribuciones, nombre, congelada, filaOlvidada, ajenos),
        libro: libroTrasElOlvido(c.libro, nombre, filaOlvidada, n => eslabones.get(n)?.hoja),
        congelacion: c.congelacion && congelacionTrasElOlvido(c.congelacion, filaOlvidada, comoQuedaElVinculo),
        cierre: c.cierre && selloTrasElOlvido(c.cierre, nombre, ajenos, nombres)
      }));
      const publicos = this.#congelacionDe(id)?.contribuciones ?? {};
      const conNumero = citasDelOlvido(antes, this.#contribucionesDe(id), p => publicos[p.id], p => [firmanteDe(p), textoDe(p)]);
      if (conNumero.length) tachadas[id] = conNumero;
    }

    // Fuera de sus comicios, solo en su casa: deja de ser miembro, y su nombre
    // se borra de los avisos apagados, las altas que cotejó o declinó, el
    // correo y los avisos de la casa (que quedan, con su firma tachada) y el
    // registro. También del nombre de la casa y de los vínculos. Se van además
    // sus avisos apagados como personal del servicio, que no son de ninguna
    // casa. Y después, su acta.
    let actas: FilaCitada[] = [];
    this.enCasa(casa, c => {
      const filaDe = (acta: Acta) => this.#filaQuePublica(acta), registro = registroTrasElOlvido(c.registro, nombre, ajenos, filaDe);
      actas = citasDelOlvido(c.registro, registro, acta => acta.n, filaDe);
      return {
        ...c, nombre: comoQueda(c.nombre, nombres.casa, nombre, ajenos),
        miembros: miembrosTrasElOlvido(c.miembros, nombre, publicada, ajenos, vinculos),
        correo: correoTrasElOlvido(c.correo, nombre, ajenos),
        avisos: avisosTrasElOlvido(c.avisos, nombre, ajenos),
        registro
      };
    });
    this.actaEnLaCasa({ tipo: 'olvido', numeros, filas, ...(actas.length ? { actas } : {}), ...(Object.keys(tachadas).length ? { contribuciones: tachadas } : {}) },
      { firma: IDENTIDAD_OLVIDADA, casa, cuando: hora });
    // En las demás casas, su nombre se tacha del correo que escribió o recibió
    // como personal del servicio, que se queda. También del que se cruzó el
    // personal, que guarda el servicio (`correoDelPersonalTrasElOlvido`).
    for (const otra of this.#idsDeLasCasas()) {
      if (otra !== casa) this.enCasa(otra, c => ({ ...c, correo: correoDelPersonalTrasElOlvido(c.correo, nombre, ajenos) }));
    }
    this._correoDelServicio.update(correo => correoDelPersonalTrasElOlvido(correo, nombre, ajenos));
    this._avisosApagados.update(lista => lista.filter(c => c.nombre !== nombre || (c.casa !== casa && c.casa !== '')));
    return (texto, campo) => (campo === 'comicio' ? nombres.comicio.get(texto) : undefined) ?? comoQuedaElVinculo(texto);
  }

  // ---- El sorteo del duelo y el voto ----

  // Contribuciones que la sesión puede juzgar (`bomboDe`, en `votacion.ts`).
  private bomboVotable(): ContribucionDelComicio[] {
    return bomboDe(this.miNombre(), this._contribucionesNumeradas());
  }

  // El tamaño del bombo, de la misma lista.
  readonly contribucionesJuzgables = computed(() => this.#comicioConRecuento() ? this.bomboVotable().length : 0);

  // La siguiente extracción del flujo de un votante, por su número del censo
  // (`extraccionDelSorteo`), que se cuenta gastada (`Comicio.extracciones`). La
  // cuenta no se publica: sale al rehacer el sorteo. Tampoco se sirve: en plena
  // Votación diría qué extracción toca a quien pida un duelo.
  #siguienteAzar(id: string, votante: number): number {
    const k = (this.comicio(id)?.extracciones[votante] ?? 0) + 1;
    this.enComicio(id, c => ({ ...c, extracciones: { ...c.extracciones, [votante]: k } }));
    return extraccionDelSorteo(this.#semillaDe(id), this.#congelacionVigente(id).huellas.lista, votante, k);
  }

  // Contribuciones que siguen compitiendo en el comicio.
  readonly contribucionesVivas = computed(() => this.#vivasDe(this.#comicioConRecuento()));

  // Comparaciones distintas que puede juzgar quien firma, el menor reparto del
  // censo (`comparacionesDeQuienFirma`).
  readonly comparacionesPosibles = computed(() =>
    comparacionesDeQuienFirma(this.contribucionesVivas()));

  // El techo de votos con cualquier ratio (`techoDeVotos`), para la previsión de
  // la pantalla.
  techoConRatio(ratio: number): number {
    return techoDeVotos(ratio, this.contribucionesVivas());
  }

  // El techo con que concluyó el comicio de la sesión, el último que rigió, y
  // las contribuciones de que salía (`tramosDelTecho`): un olvido posterior ya
  // no los mueve. Y el de la apertura (`limite`): en cero, no llegó a votarse.
  // El resto de su cuenta, con el precio, solo lo lee la Dirección.
  readonly techoAlCerrar = computed(() => {
    const id = this.comicioActivo(), cuenta = this.#cierreDe(id)?.liquidacion, ultimo = this.#techosDe(id).at(-1);
    return cuenta && ultimo ? { limite: cuenta.limite, techo: ultimo.techo, vigentes: ultimo.vigentes } : null;
  });

  // El techo de hoy, con la misma cuenta que la previsión.
  readonly limiteEfectivo = computed(() => this.#techoDe(this.#comicioConRecuento()));

  // El techo sobre el que se cuenta lo votado, en el Inicio y en el perfil:
  // el de hoy o, concluido el comicio, el de la apertura, sobre el que lo mide
  // también la factura. Nadie pudo emitir más, y un olvido, de antes o de
  // después del cierre, no deja un «3/1».
  readonly techoDeLoVotado = computed(() => this.techoAlCerrar()?.limite ?? this.limiteEfectivo());

  // Comparaciones que le quedan a esta cuenta bajo el techo (`quedanPorJuzgar`).
  readonly comparacionesPorJuzgar = computed(() =>
    quedanPorJuzgar(this.limiteEfectivo(), this.actividadPropia().votosDados));

  // Lo votado, como porcentaje del techo: la barra de la sala y la del Inicio.
  // Con tope, porque lo emitido puede pasar un techo que ha bajado; sin techo,
  // nada.
  readonly avanceDelVoto = computed(() => {
    const techo = this.limiteEfectivo();
    return techo ? Math.min(100, Math.round(100 * this.actividadPropia().votosDados / techo)) : 0;
  });

  // Una Votación con techo 0 (menos de tres contribuciones vigentes) no admite
  // votos, aunque ya los tenga. Lo explica la pantalla (`noLlegaAVotarse`).
  readonly sinVotacion = computed(() => this.fase() === 'Votación' && this.limiteEfectivo() === 0);

  // Sin ninguna contribución vigente desde la Votación no hay clasificación, ni
  // la habrá, porque la lista congelada ya no admite ninguna. Concluido el
  // comicio, lo dicen los Referentes que guardó el cierre: un olvido posterior
  // ni borra la que se publicó ni da por publicada la que no hubo. Con una o
  // dos sí la hay, aunque sea sin votos. Tras el cierre lo dicen los Inicios y
  // las salas (`avisoSinClasificacion`).
  readonly sinClasificacion = computed(() => this.listaCongelada()
    && (this.#cierreDe(this.comicioActivo())?.referentes.length ?? this.contribucionesVivas()) === 0);

  // Si la sala tiene un duelo que servir: el pendiente o, si aún da tiempo a
  // votarlo (`cabeUnDuelo`), uno nuevo. Con la hora del latido, «Ahora», el
  // perfil y la sala coinciden también en el último medio minuto.
  readonly dueloQueServir = computed(() => this.cabeUnDuelo() || !!this.#dueloPendiente());

  // El duelo servido y aún sin votar de quien vota, o null (`votacion.ts`).
  #dueloPendiente() {
    return dueloPendiente(this.miNombre(), this.#libroDe(this.comicioActivo()), new Map(this.bomboVotable().map(p => [p.estable, p])));
  }

  // Sorteo por recorrido lineal ponderado, O(n), y no por el Alias Method del
  // simulador (`simulador.cpp`, junto al PDF, en 10.5281/zenodo.18703650): es
  // la divergencia «lineal» del README, y su porqué, con dos tablas de alias,
  // está en `pruebas/nucleo.mjs`. La rama de reserva de `sortearPar` enumera
  // los C(n,2) pares libres: vale para decenas o centenares de contribuciones.
  //
  // El azar entra por argumento: el reparto real consume el flujo sembrado, y
  // medir la distribución pide extracciones sin escribir en el libro. Por eso
  // es `private` y no lleva almohadilla. Con servidor no saldría de él: sin
  // fase, techo ni fila, daría a cualquiera la lista sellada y, con miles de
  // extracciones, los pesos sin publicar. Lo sirve `proponerComparacion`.
  private sacarPar(azar: () => number): [ContribucionDelComicio, ContribucionDelComicio] | null {
    // Compiten las vigentes, salvo la de quien vota, con los pesos del último
    // bloque cerrado y no del recuento al día, y sin repetir par (§9.1). Sortea
    // `sortearDuelo`, el mismo que siembra el libro de la DEMO.
    const bombo = this.bomboVotable();
    const par = sortearDuelo(this.miNombre(), this.#libroDe(this.comicioActivo()), bombo.map(p => p.estable), this._pesosBloque(), azar);
    return par ? [bombo[par[0]], bombo[par[1]]] : null;
  }

  // El duelo que toca a quien vota (`dueloQueToca`), como lo enseña la sala
  // (`comoSeSirve`): el pendiente, o uno nuevo, que se anota al proponerlo
  // (Apéndice F.9), y así cada extracción tiene su fila. Cumplida la espera, las
  // firmas las da `firmasDelDuelo`.
  //
  // Solo se sirve con su fila y su justificante guardados, como el voto
  // (`#guardarOReponer`). Sin guardarlos, el mismo sorteo daría al recargar la
  // misma pareja en la misma fila, con otra hora, otra sal y otro eslabón, y el
  // justificante que el dispositivo ya se llevó acusaría de cambiarla.
  readonly proponerComparacion = this.#acto((): [ContribucionEnDuelo, ContribucionEnDuelo] | null => {
    const servido = this.#guardarOReponer(() => this.#servirDuelo());
    return servido === 'sin-guardar' ? null : servido;
  });

  #servirDuelo(): [ContribucionEnDuelo, ContribucionEnDuelo] | null {
    const id = this.comicioActivo();
    const enVotacion = this.fase() === 'Votación';
    const pendiente = enVotacion ? this.#dueloPendiente() : null;
    const votante = enVotacion ? this.#numeroEnElCenso(id, { nombre: this.miNombre() }) : 0;
    const toca = dueloQueToca({ enVotacion, participa: !this.motivoSinParticipar(), porJuzgar: this.comparacionesPorJuzgar(),
      pendiente: !!pendiente, cabeLaEspera: this.cabeUnDuelo(), numero: votante });

    if (toca === 'pendiente' && pendiente) {
      // El dispositivo se lleva su justificante, si aún no lo tenía.
      const abierto = emparejamientoAbierto(this.miNombre(), this.#libroDe(id), pendiente[0].estable, pendiente[1].estable);
      const servido = comoSeSirve(pendiente);
      if (abierto) this.#justificar(id, abierto.n, accionVista(servido));
      return servido;
    }
    if (toca !== 'nuevo') return null;

    const par = this.sacarPar(() => this.#siguienteAzar(id, votante));
    if (!par) return null;
    // Identificadores estables en el orden de presentación, para recuperar
    // el duelo y reproducir la extracción.
    const [{ estable: a }, { estable: b }] = par, servido = comoSeSirve(par);
    const fila = this.anotarFila(id, this.miNombre(), { tipo: 'emparejamiento', contendientes: [a, b] });
    // El duelo servido sigue en el libro al volver, se vuelve a servir y su
    // comicio ya no baja de la Votación (`instanteDe`).
    this.#rastroDelViaje();
    this.#justificar(id, fila.n, accionVista(servido));
    return servido;
  }

  // Las dos firmas del duelo abierto de la sesión, en el orden en que se piden,
  // cuando se cumple la espera que también exige el voto; antes, o con el duelo
  // ya votado, null.
  firmasDelDuelo(a: string, b: string): [string, string] | null {
    const desde = this.propuestoEl(a, b);
    if (desde === null || !esperaCumplida(desde, this._latido())) return null;
    const firma = (id: string) => this._contribucionesNumeradas().find(p => p.id === id)?.firmante ?? '';
    return [firma(a), firma(b)];
  }

  // Registra un voto o, sin escribir nada, dice por qué no (`motivoSinVotar`).
  // Si no se guarda con su acuse y su justificante, el duelo sigue pendiente y
  // no gasta ningún voto.
  readonly votar = this.#actoGuardado((ganadora: string, perdedora: string): 'ok' | MotivoSinVotar => {
    const id = this.comicioActivo(), yo = this.miNombre();
    const gana = this.idEstableDe(ganadora);
    const pierde = this.idEstableDe(perdedora);
    const abierto = emparejamientoAbierto(yo, this.#libroDe(id), gana, pierde);
    const no = motivoSinVotar({
      enVotacion: this.fase() === 'Votación',
      participa: !this.motivoSinParticipar(),
      votados: this.actividadPropia().votosDados,
      techo: this.limiteEfectivo(),
      gana, pierde,
      juzgables: new Set(this.bomboVotable().map(p => p.estable)),
      abierto,
      ahora: this._latido()
    });
    if (no || !abierto) return no ?? 'sin-proponer';

    const { n } = this.anotarFila(id, yo, { tipo: 'voto', gana }, abierto.duelo);
    this.#rastroDelViaje();
    this.#acusar(id, yo, n);
    this.#justificar(id, n, textoDelActo({ tipo: 'voto', gana: ganadora }));
    return 'ok';
  });

  // Desde cuándo corre la espera del duelo en curso (`inicioDeLaEspera`). La
  // barra lo toma de aquí para que sobreviva a la recarga.
  propuestoEl(a: string, b: string): Instante | null {
    const abierto = emparejamientoAbierto(
      this.miNombre(), this.#libroDe(this.comicioActivo()), this.idEstableDe(a), this.idEstableDe(b));
    return abierto ? inicioDeLaEspera(abierto) : null;
  }

  // Escribe una fila en el libro de un comicio, con su ordinal y su hora. Es el
  // único escritor del libro de Comparaciones, para que tenga un solo formato.
  // El emparejamiento estrena duelo, que es su propio ordinal; el voto hereda el
  // de la comparación que cierra. La anulación no se anota: es lo que queda de
  // una fila tras un olvido (`libroTrasElOlvido`).
  private anotarFila(id: string, votante: string, acto: Exclude<ActoDelLibro, { tipo: 'anulado' }>, duelo?: number): FilaDelLibro {
    const n = siguienteOrdinal(this.#libroDe(id).map(f => f.n));
    const fila: FilaDelLibro = {
      n, duelo: duelo ?? n,
      votante,
      fechada: this.#horaEnElComicio(id),
      ...acto,
      // La de su hoja (`salNueva`), al azar: secreta hasta el cierre.
      sal: salNueva(),
      // La hora real, desde la que corre la espera del duelo.
      escrita: this._latido()
    };
    this.enComicio(id, c => ({ ...c, libro: [...c.libro, fila] }));
    return fila;
  }

  // ---- La correspondencia ----
  //
  // Quién lee qué, y quién guarda cada conversación, lo decide `mensajeria.ts`.

  // El correo del servicio lleva la casa de cada mensaje y su nombre; el que se
  // cruza el personal, ninguna, y el rótulo del servicio.
  readonly mensajesDelServicio = computed(() =>
    correoDelServicio(this.miRol(), this.miNombre(), () => [
      ...this.#idsDeLasCasas().flatMap(casa => {
        const organizacion = this.#nombreDe(casa);
        return this.correoDe(casa).map(m => ({ ...m, casa, organizacion }));
      }),
      ...this.correoEntreElPersonal().map(m => ({ ...m, casa: SIN_CASA, organizacion: ROTULO_DEL_SERVICIO }))
    ]));

  // El personal del servicio: la Dirección y quien tiene cuenta de Técnico en
  // alguna casa (la Dirección los nombra en cualquiera).
  readonly #personal = computed(() => new Set([DIRECCION_SERVICIO, ...this.#idsDeLasCasas().flatMap(casa =>
    Object.entries(this.cuentasDe(casa)).filter(([, e]) => e.rol === 'Técnico').map(([nombre]) => nombre))]));

  #esDelPersonal(nombre: string): boolean {
    return this.#personal().has(nombre);
  }

  // Si la persona de la sesión es del servicio, entre por la puerta que entre:
  // la participación y el olvido preguntan por la persona, no por el puesto
  // (`motivoSinParticipar`, `motivoSinOlvidarse`).
  readonly #sesionDelPersonal = computed(() => this.haySesion() && this.#esDelPersonal(this.miNombre()));

  // Los puestos de quien recibe un mensaje, para su canal: la Dirección; su rol
  // en la casa de la conversación, y el de Técnico si lo es en alguna.
  #puestosEnElCorreo(nombre: string, casa: string): Rol[] {
    if (nombre === DIRECCION_SERVICIO) return ['Propietario'];
    const enLaCasa = this.#cuentaDe(casa, nombre)?.rol;
    return [...(enLaCasa ? [enLaCasa] : []), ...(this.#esDelPersonal(nombre) ? ['Técnico' as const] : [])];
  }

  readonly correoDeLaCasa = computed(() =>
    correoDeCasa(this.miRol(), this.miNombre(), () => {
      const casa = this.casaActiva();
      return this.correoDe(casa).map(m => ({ ...m, casa }));
    }));

  // El buzón de recibidos; aquí porque de lo nuevo avisan también la barra, el
  // título de la pestaña y el Inicio del Técnico. De los dos correos, uno
  // siempre está vacío según el rol.
  readonly buzonRecibido = computed(() =>
    buzonDe(this.miNombre(), [...this.mensajesDelServicio(), ...this.correoDeLaCasa()]));

  // De quién es la marca, con el mismo alcance que el buzón (ver `buzonLeido`).
  // Sin sesión no hay buzón ni marca.
  #buzonLeido(): BuzonLeido | null {
    const puesto = this.miRol();
    return puesto === null ? null : buzonLeido(this.miNombre(), puesto, this.casaActiva());
  }

  // Hasta dónde ha leído quien mira. El correo sembrado se da por leído sin
  // marca (`esNuevo`).
  leidoHasta(): number {
    const buzon = this.#buzonLeido();
    return buzon === null ? 0 : this.aparte.leido().find(esDeEseBuzon(buzon))?.hasta ?? 0;
  }

  readonly mensajesNuevos = computed(() => nuevosDesde(this.buzonRecibido(), this.leidoHasta(), this.miNombre()));

  // Lo leído es de una cuenta: sin sesión no hay a nombre de quién guardarlo.
  marcarBuzonLeido() {
    const buzon = this.#buzonLeido();
    if (buzon === null) return;
    if (!this.mensajesNuevos()) return;
    this.#ponerAparte('leido', esDeEseBuzon(buzon), { ...buzon, hasta: marcaDeLectura(this.buzonRecibido()) });
  }

  // Las actas que conciernen a quien mira (`actasQueConciernen`) y aún no ha
  // dado por leídas (`darPorLeidasLasActas`), con lo que las explica
  // (`ActaQueMeConcierne`), para su Inicio. Las sembradas son la historia de la
  // DEMO y se dan por leídas: se avisan las que se escriben en ella, que llevan
  // la hora real (`escrita`). Al personal del servicio, que no es de ninguna
  // casa, ninguna. Lo que concierne por el estado de la casa se mira en sus
  // comicios abiertos.
  readonly actasQueMeConciernen = computed<ActaQueMeConcierne[]>(() => {
    const rol = this.#sesionDeCasa() ? this.#miCuenta()?.rol : undefined;
    if (!rol) return [];
    const casa = this.casaActiva(), yo = this.miNombre(), hasta = this.#enteradaHasta();
    const abiertos = this.comiciosDe(casa).filter(c => this.faseDe(c.id) !== 'Clasificación');
    const fuera = rol !== 'Anfitrión' ? [] : abiertos.flatMap(c => {
      const motivos = motivosFueraDelMarco(c.config, this._marco());
      return motivos.length ? [{ comicio: c.nombre, motivos }] : [];
    });
    const excluidaDe = abiertos.filter(c => c.ambito.excluidos.includes(yo)).map(c => c.id);
    const registro = this.#registroDeLaCasa(casa), deEsteComicio = new Set(this.#registroDe(this.comicioActivo()));
    return actasQueConciernen(registro, yo, rol, { excluidaDe, fueraDelMarco: fuera.flatMap(f => f.motivos), lee: this.leeLaCasa() })
      .filter(acta => acta.escrita !== undefined && acta.n > hasta)
      .map(acta => {
        const visita = laVisitaQueCierra(registro, acta), deja = cargoQueDeja(registro, acta);
        return {
          acta,
          enEsteRegistro: deEsteComicio.has(acta),
          ...(deja ? { cargoQueDeja: deja } : {}),
          ...(acta.tipo === 'ambito' ? { comicio: this.comicio(acta.comicio)?.nombre ?? '' } : {}),
          ...(acta.tipo === 'marco' ? { fuera: fuera.flatMap(f => {
            const motivos = f.motivos.filter(m => elMarcoQueLaDejaFuera(registro, m) === acta);
            return motivos.length ? [{ ...f, motivos }] : [];
          }) } : {}),
          ...(visita ? { visita: { desde: visita.entrada.fechada, motivo: visita.entrada.motivo,
            firmadas: visita.firmadas.map(a => fraseDelActa(a, { comicio: SIN_COMICIO, compromiso: '' })) } } : {}),
          escribir: this.#aQuienPorElActa(acta)
        };
      });
  });

  // Hasta qué acta del registro de su casa ha dado quien mira por leídas las
  // que le conciernen: el ordinal de la última, o 0.
  #enteradaHasta(): number {
    const yo = this.miNombre(), casa = this.casaActiva();
    return this.aparte.enterados().find(m => m.de === yo && m.casa === casa)?.hasta ?? 0;
  }

  // Las da por leídas, hasta la última que su Inicio le dice.
  darPorLeidasLasActas() {
    const ultima = Math.max(0, ...this.actasQueMeConciernen().map(a => a.acta.n));
    if (ultima <= this.#enteradaHasta()) return;
    const de = this.miNombre(), casa = this.casaActiva();
    this.#ponerAparte('enterados', m => m.de === de && m.casa === casa, { de, casa, hasta: ultima });
  }

  // A quién escribe quien mira si un acta que le concierne no le cuadra. Si la
  // firmó el personal del servicio, a la Dirección, que nombra a los Técnicos y
  // fija el marco, también cuando quien la firmó ya no es Técnico
  // (`laFirmaElPersonal`). Si la firmó alguien de la casa, a esa persona, por
  // el grupo de su puesto, mientras tenga el cargo con que se deshace: corregir
  // un vínculo y devolver un alta a la cola son de quien coteja, y lo demás,
  // del Anfitrión. Si ya no lo tiene, o se fue con su derecho al olvido, a
  // quien es hoy el Anfitrión. A nadie, si es quien mira.
  #aQuienPorElActa(acta: Acta): ActaQueMeConcierne['escribir'] {
    const { firma } = acta;
    if (this.#esDelPersonal(firma) || laFirmaElPersonal(acta)) {
      return this.motivoSinDestino(DIRECCION_SERVICIO) === null ? { para: DIRECCION_SERVICIO, grupo: 'propietario' } : null;
    }
    const casa = this.casaActiva(), rol = this.#cuentaDe(casa, firma)?.rol ?? null;
    const laDeshace = acta.tipo === 'cotejo' || acta.tipo === 'vuelta-a-la-cola' ? coteja(rol) : rol === 'Anfitrión';
    const para = laDeshace ? firma : this.#anfitrionDe(casa);
    return para && this.motivoSinDestino(para) === null ? { para, grupo: laDeshace && rol ? GRUPO_DEL_ROL[rol] : 'anfitrion' } : null;
  }

  // En qué casa se guarda una conversación: la que se dice o, en blanco, la de
  // quien escribe (con `??`, el blanco no daría la suya). Quien no está en
  // ninguna, la Dirección o el Técnico sin visita, ha de decirla, salvo para
  // escribir a otro del personal.
  #casaDeLaConversacion(casa?: CasaId): CasaId {
    return casa || this.casaActiva();
  }

  // Esa casa, como la mira `mensajeria.ts`, o null si la conversación no tiene
  // dónde guardarse. Sin casa solo cabe el correo que se cruza el personal, que
  // guarda el servicio.
  #conversacionCon(para: string, casaPedida?: CasaId): CasaDeLaConversacion | null {
    const yo = this.miNombre();
    const destinoDelServicio = this.#esDelPersonal(para);
    const casa = this.casa(this.#casaDeLaConversacion(casaPedida));
    if (!casa) {
      return destinoDelServicio && esDelServicio(this.miRol())
        ? { deMiCasa: false, destinoEnLaCasa: false, destinoDelServicio, cotejado: false, destinoCoteja: false, destinoParticipa: false, leEscribio: false }
        : null;
    }
    const suPuesto = this.#cuentaDe(casa.id, para)?.rol;
    return {
      deMiCasa: casa.id === this.casaActiva(),
      destinoEnLaCasa: this.censoDeLaCasaDe(casa.id).some(u => u.nombre === para),
      destinoDelServicio,
      cotejado: cotejada(this.#cuentaDe(casa.id, yo)),
      destinoCoteja: !!suPuesto && coteja(suPuesto),
      destinoParticipa: suPuesto === 'Participante',
      leEscribio: this.buzonRecibido().some(m => m.de === para && m.casa === casa.id)
    };
  }

  // Por qué no saldría este mensaje, o null (`mensajeria.ts`).
  motivoSinEnviar(para: string, cuerpo: string, casa?: CasaId): MotivoSinEnviar | null {
    return mensajeria.motivoSinEnviar(para, cuerpo, this.miNombre(), this.miRol(), this.#conversacionCon(para, casa));
  }

  // Y sin lo escrito: si a esa persona, desde esa casa, le llegaría un mensaje.
  motivoSinDestino(para: string, casa?: CasaId): MotivoSinDestino | null {
    return mensajeria.motivoSinDestino(para, this.miNombre(), this.miRol(), this.#conversacionCon(para, casa));
  }

  // Si la sesión es de una cuenta de la casa sin cotejar (`motivoSinDestino`): el
  // directorio no le ofrece a los Participantes.
  readonly escribeSinCotejo = computed(() => esRolDeCasa(this.miRol()) && !cotejada(this.#miCuenta()));

  // El canal en el que `enviar` guardaría el mensaje: el redactor lo rotula con
  // él, y no con uno que un cambio de rol ha dejado atrás. El puesto de alguien
  // a quien no le llegaría no se dice.
  canalAlEnviar(para: string, canal: string, casa?: CasaId): GrupoDelDirectorio {
    const remitente = [this.miRol(), this.rolPropio()].filter((r): r is Rol => r !== null);
    const destinatario = this.motivoSinDestino(para, casa) ? [] : this.#puestosEnElCorreo(para, this.#casaDeLaConversacion(casa));
    return canalDeLaConversacion(canal, remitente, destinatario);
  }

  // Envía un mensaje interno, o dice por qué no (`motivoSinEnviar`).
  // `respondeA` es el mensaje al que contesta, uno que quien escribe recibió de
  // esa persona: con cualquier otro, el mensaje sale sin cita.
  readonly enviar = this.#actoGuardado((para: string, cuerpo: string, canal: string, casa?: CasaId, respondeA?: string): 'ok' | MotivoSinEnviar => {
    const no = this.motivoSinEnviar(para, cuerpo, casa);
    if (no) return no;
    const yo = this.miNombre();
    const contesta = respondeA !== undefined && this.buzonRecibido().some(m => m.id === respondeA && m.de === para);
    const mensaje: Mensaje = {
      id: hexAlAzar(15),
      // Cada parte, como lo que es hoy (`Parte`).
      de: comoParte(yo, this.#esDelPersonal(yo)),
      para: comoParte(para, this.#esDelPersonal(para)),
      grupo: this.canalAlEnviar(para, canal, casa),
      cuerpo: enRenglones(cuerpo),
      // Tras lo último del correo, aunque el día de la DEMO vuelva atrás: lo
      // llegado después de leer no puede quedar por detrás de la marca de
      // lectura.
      enviado: this.instanteTras([...this.#todasLasCasas().flatMap(c => c.correo), ...this._correoDelServicio()].map(m => ({ fechada: m.enviado }))),
      escrita: this._latido(),
      ...(contesta ? { respondeA } : {})
    };
    if (entreElPersonal(mensaje)) this._correoDelServicio.update(lista => [mensaje, ...lista]);
    else this.enCasa(this.#casaDeLaConversacion(casa), c => ({ ...c, correo: [mensaje, ...c.correo] }));
    return 'ok';
  });

  // ---- Los avisos de la casa ----

  // Los que ha publicado (`AvisoDeLaCasa`), para quien la lee (`leeLaCasa`): los
  // más recientes, primero, con el nombre de hoy del comicio del que tratan.
  readonly avisosDeLaCasa = computed<AvisoServido[]>(() => {
    if (!this.leeLaCasa()) return [];
    const casa = this._casas()[this.casaActiva()];
    return [...(casa?.avisos ?? [])].reverse().map(a => ({ ...a, sobre: a.comicio === null ? null : this.#nombreDelComicio(a.comicio) }));
  });

  // La respuesta de la casa a los Referentes del comicio de la sesión: los
  // avisos que la dan, el último primero. La publica Transparencia con ellos.
  readonly respuestaALosReferentes = computed(() =>
    this.avisosDeLaCasa().filter(a => a.referentes && a.comicio === this.comicioActivo()));

  // Por qué no saldría un aviso, o null (`mensajeria.ts`).
  motivoSinAvisar(cuerpo: string, alcance: AlcanceDelAviso): MotivoSinAvisar | null {
    const comicio = this.comicio(this.comicioActivo());
    return mensajeria.motivoSinAvisar(this.motivoSinAdministrar(), cuerpo, alcance,
      comicio ? { clasificado: this.resultadosPublicos() && !this.sinClasificacion() } : null);
  }

  // Publica un aviso a toda la casa, tras el último que tenga, o dice por qué
  // no.
  readonly avisar = this.#actoGuardado((cuerpo: string, alcance: AlcanceDelAviso): 'ok' | MotivoSinAvisar => {
    const no = this.motivoSinAvisar(cuerpo, alcance);
    if (no) return no;
    const casa = this.casaActiva();
    const aviso: AvisoDeLaCasa = {
      id: hexAlAzar(15),
      firma: this.miNombre(),
      enviado: this.instanteTras((this._casas()[casa]?.avisos ?? []).map(a => ({ fechada: a.enviado }))),
      cuerpo: enRenglones(cuerpo),
      comicio: alcance === 'casa' ? null : this.comicioActivo() as ComicioId,
      referentes: alcance === 'referentes',
      escrita: this._latido()
    };
    this.enCasa(casa, c => ({ ...c, avisos: [...c.avisos, aviso] }));
    return 'ok';
  });

  // Los avisos que quien mira aún no ha dado por leídos, para su Inicio: los
  // que otros publicaron en la DEMO (`escrita`) después del último que vio. Al
  // personal del servicio, ninguno, como de las actas.
  readonly avisosPorLeer = computed<AvisoServido[]>(() => {
    if (!this.#sesionDeCasa()) return [];
    const yo = this.miNombre(), hasta = this.#avisosLeidosHasta();
    return this.avisosDeLaCasa().filter(a => a.escrita !== undefined && a.firma !== yo && a.enviado > hasta);
  });

  #avisosLeidosHasta(): number {
    const yo = this.miNombre(), casa = this.casaActiva();
    return this.aparte.avisosLeidos().find(m => m.de === yo && m.casa === casa)?.hasta ?? -Infinity;
  }

  // Los da por leídos, hasta el último que su Inicio le dice.
  darPorLeidosLosAvisos() {
    const avisos = this.avisosPorLeer();
    if (!avisos.length) return;
    const de = this.miNombre(), casa = this.casaActiva();
    this.#ponerAparte('avisosLeidos', m => m.de === de && m.casa === casa,
      { de, casa, hasta: Math.max(...avisos.map(a => a.enviado)) });
  }

  // ---- Administración: códigos, nombramientos, configuración y despliegues ----

  // La cuenta de alguien en la casa de la sesión, entera, código incluido: el
  // servicio decide con ella, y no sale tal cual. Quien no tiene cuenta en esa
  // casa (el personal del servicio) pasa por activado, sin atribuir el
  // cotejo a nadie.
  #estadoBruto(nombre: string): CuentaServida {
    return this.#cuentaDe(this.casaActiva(), nombre) ?? CUENTA_DE_FUERA;
  }

  #quienMira(mismaCasa = true): QuienMira {
    return {
      yo: this.miNombre(), rol: this.miRol(),
      activada: this.#miCuenta()?.estado === 'VERIFICADA', mismaCasa
    };
  }

  // Quita el código personal a quien no puede verlo (`alta.ts`).
  #sinSecreto(nombre: string, st: CuentaServida, mismaCasa = true): CuentaServida {
    return sinSecreto(nombre, st, this.#quienMira(mismaCasa));
  }

  // La cuenta de alguien en la casa de la sesión, como se sirve a quien
  // pregunta (`cuentaServida`). Al alta sin cotejar, que está en la casa sin
  // leerla, también el rol y el estado de quienes cotejan, como en su directorio
  // (`censoDeLaCasa`): son a quienes acude, y la declinada escribe a quien la
  // declinó si aún coteja.
  estadoDeLaCuenta(nombre: string): CuentaServida {
    const cuenta = this.#estadoBruto(nombre);
    const laLee = this.leeLaCasa() || (this.#dentroDeLaCasa() && coteja(cuenta.rol));
    return cuentaServida(nombre, cuenta, this.#quienMira(), laLee);
  }

  // La cuenta de quien mira, como se le sirve, y si está activada.
  readonly miCuenta = computed(() => this.estadoDeLaCuenta(this.miNombre()));
  readonly miCuentaActivada = computed(() => this.miCuenta().estado === 'VERIFICADA');

  // Por qué no cabe emitir un código para esta cuenta, o null (`alta.ts`).
  motivoSinCodigo(nombre: string): MotivoSinCodigo | null {
    return this.#motivoSinCodigo(nombre, vinculoDelCodigo(this.#filaDe(nombre)));
  }

  #motivoSinCodigo(nombre: string, aCotejar: string | undefined): MotivoSinCodigo | null {
    return alta.motivoSinCodigo({ alcance: this.motivoSinAlcance(nombre), estado: this.#estadoBruto(nombre).estado,
      delServicio: this.#esDelPersonal(nombre), cotejo: aCotejar === undefined ? null : this.motivoDelCotejo(nombre, aCotejar) });
  }

  // Emite el código personal, que se entrega en mano, y coteja con él el
  // vínculo (`vinculoDelCodigo`): sin eso, la cuenta entraría en los censos de
  // toda la casa con el vínculo en blanco y sin acta de cotejo. A quien pierde
  // el suyo se le reemite: el nuevo anula el anterior, que quizá vio otra
  // persona.
  readonly emitirCodigo = this.#actoQueDa((nombre: string, vinculo?: string): string => {
    const aCotejar = vinculoDelCodigo(this.#filaDe(nombre), vinculo);
    if (this.#motivoSinCodigo(nombre, aCotejar)) return '';
    if (aCotejar !== undefined) this.#cotejar(nombre, aCotejar);
    return this.#emitirCodigo(nombre, this.casaActiva(), this.miNombre());
  });

  // Un código nuevo para `nombre` en su casa: el acta, que no lo lleva, y la
  // cuenta con él, a la hora del acta. Devuelve el código.
  #emitirCodigo(nombre: string, casa: string, firma: string): string {
    const codigo = codigoPersonal();
    const hora = this.actaEnLaCasa({ tipo: 'codigo', sujeto: nombre }, { firma, casa });
    this.#escribirAlta(casa, nombre, conCodigo(codigo, firma, hora));
    return codigo;
  }

  // Activa la cuenta de quien mira con su código. Cada fallo se cuenta, y al tope
  // el código se anula con su acta (`alta.ts`).
  readonly activarConCodigo = this.#actoGuardado((codigo: string): 'ok' | MotivoSinActivar => {
    const nombre = this.miNombre(), casa = this.casaActiva();
    const cuenta = this.haySesion() ? this.#miCuenta() : undefined;
    // La segunda condición del `if` solo estrecha el tipo.
    const motivo = motivoSinProbarElCodigo(this.haySesion(), cuenta?.estado);
    if (motivo || cuenta?.estado !== 'CODIGO_EMITIDO') return motivo ?? 'sin-codigo';
    // La ficha, con la hora de su acta.
    if (codigoAcertado(cuenta, codigo)) {
      const hora = this.actaEnLaCasa({ tipo: 'activacion' }, { firma: nombre, casa });
      this.#escribirAlta(casa, nombre, activada(cuenta, hora));
      return 'ok';
    }
    // Si el fallo agota el código, el acta lleva esta hora, y la ficha con ella.
    const hora = this.#horaDeLaCasa(casa);
    const tras = trasUnFallo(cuenta, hora);
    this.#escribirAlta(casa, nombre, tras);
    if (tras.estado === 'CODIGO_EMITIDO') return 'codigo-erroneo';
    this.actaEnLaCasa({ tipo: 'codigo-agotado' }, { firma: nombre, casa, cuando: hora });
    return 'codigo-anulado';
  });

  // Los intentos que le quedan al código de la sesión, para la tarjeta que lo
  // pide.
  intentosDelCodigo(): number {
    return intentosQueQuedan(this.#miCuenta());
  }

  // Censo del servicio: las personas de todas las casas, cada una con la suya,
  // para que el Propietario nombre roles en ella. A cada puesto se le sirven
  // las que lee (`rolesQueLee`, en `alta.ts`), con el rol y el estado, lo que
  // enseñan Permisos y el directorio; a quien no es del servicio, sin decir en
  // qué casa tienen su cuenta: nadie lee el censo de otra casa
  // (`censoDelComicio`), tampoco por aquí.
  readonly censoDelServicio = computed(() => {
    const leidos = rolesQueLee(this.miRol()), sinSuCasa = this.#sesionDelServicio() ? {} : { casa: SIN_CASA, organizacion: '' };
    return this.#censoEntero().filter(f => leidos.includes(f.cuenta.rol))
      .map((f): typeof f => ({ ...f, cuenta: rolYEstado(f.cuenta), ...sinSuCasa }));
  });

  readonly #censoEntero = computed(() => {
    const filas: FilaDelServicio[] = [];
    for (const casa of this.#idsDeLasCasas()) {
      const organizacion = this.#nombreDe(casa);
      for (const m of this.#inscritosDe(casa)) {
        filas.push({ casa, organizacion, nombre: m.nombre, vinculo: m.vinculo, cuenta: cuentaDelMiembro(m) });
      }
    }
    return filas;
  });

  // Techo jerárquico de la sesión: qué roles alcanza a repartir (`roles.ts`).
  rolesAsignables(): Rol[] {
    return rolesQueReparte(this.miRol());
  }

  // Y cuáles da a quien hoy tiene `actual` (`rolesQueDaA`): Permisos ofrece
  // esos, y bloquea la fila si no da ninguno.
  rolesAsignablesA(actual: Rol): Rol[] {
    return rolesQueDaA(this.miRol(), actual);
  }

  // Quién es hoy Anfitrión de una casa, para mostrar a quién releva un
  // nombramiento. Lo pregunta Permisos, y se responde a quien ve a la gente de
  // esa casa (`#veLaCasa`) y al Técnico, cuya lista de casas nombra al
  // Anfitrión de cada una.
  anfitrionDe(casa: CasaId, salvo?: string): string | null {
    if (this.miRol() !== 'Técnico' && !this.#veLaCasa(casa)) return null;
    return this.identidadConRol('Anfitrión', casa, salvo);
  }

  // Si devolver a un Gestor a Participante deja la cola a su Anfitrión
  // (`colaAlDevolverAlGestor`, en `alta.ts`). Se responde a quien ve a la gente
  // de esa casa (`#veLaCasa`).
  dejaLaColaSinGestor(casa: CasaId, nombre: string): ColaSinGestor | null {
    if (!this.#veLaCasa(casa)) return null;
    const cuentas = this.cuentasDe(casa);
    return colaAlDevolverAlGestor(this.#cuentaDe(casa, nombre),
      this.censoDeLaCasaDe(casa).filter(u => u.nombre !== nombre).map(u => cuentas[u.nombre]));
  }

  // Si la sesión ve quién es quién en una casa: la Dirección, en todas
  // (`censoDelServicio`); los demás, en la que leen (`leeLaCasa`).
  #veLaCasa(casa: string): boolean {
    return this.miRol() === 'Propietario'
      || (this.leeLaCasa() && casa === this.casaActiva());
  }

  // Por qué no cabe nombrar a alguien en una casa (aunque no sea la de la
  // sesión), o `null`. La regla, `motivoSinNombrar` de `roles.ts`; la preguntan
  // `nombrar` y Permisos. Sin `motivo`, se pregunta solo si cabe, aunque releve
  // a un Anfitrión: el motivo del relevo se pide al firmarse.
  motivoSinNombrar(casa: CasaId, nombre: string, rol: string, motivo?: string): MotivoSinNombrar | null {
    const existe = this.casa(casa) !== undefined;
    // De visita, la casa de la sesión es la visitada: el Técnico solo está en
    // ella mientras su sesión tiene comicio.
    const enLaCasaDeLaSesion = existe && casa === this.casaActiva();
    // En las demás casas, la persona se busca con la vara del despliegue
    // (`mismaPersona`): escrita allí de otra manera, sigue siendo ella.
    const fuera = this.#idsDeLasCasas().filter(otra => otra !== casa).flatMap(otra =>
      Object.entries(this.cuentasDe(otra)).filter(([quien]) => mismaPersona(quien, nombre)).map(([, e]) => e));
    return roles.motivoSinNombrar({
      quienNombra: this.miRol(),
      yo: this.miNombre(),
      cuentaActivada: this.#miCuenta()?.estado === 'VERIFICADA',
      existeLaCasa: existe,
      enLaCasaDeLaSesion,
      nombre,
      enElCenso: this.censoDeLaCasaDe(casa).some(u => u.nombre === nombre),
      cuenta: this.#cuentaDe(casa, nombre),
      tecnicoEnOtraCasa: fuera.some(e => e.rol === 'Técnico'),
      miembroDeOtraCasa: fuera.some(esMiembro),
      conActividadAbierta: tieneActividadAbierta(nombre, this.comiciosDe(casa).map(c => ({ ...c, fase: this.faseDe(c.id) }))),
      rol,
      // Como lo busca `#escribirRol`.
      otroAnfitrion: this.identidadConRol('Anfitrión', casa, nombre) !== null,
      motivo
    });
  }

  // Asigna un rol en una casa, aunque no sea la de la sesión, o dice por qué no
  // (`motivoSinNombrar`). Nombrar a alguien con el rol que ya tiene no cambia
  // nada, y no deja acta.
  readonly nombrar = this.#actoGuardado((casa: CasaId, nombre: string, rol: string, motivo: string = ''): 'ok' | MotivoSinNombrar => {
    const no = this.motivoSinNombrar(casa, nombre, rol, motivo);
    if (no || !esRol(rol)) return no ?? 'rol-fuera-de-alcance';
    if (this.#cuentaDe(casa, nombre)?.rol === rol) return 'ok';
    this.#escribirRol(casa, nombre, rol, motivo, this.miNombre());
    return 'ok';
  });

  // El nombramiento ya admitido, en cualquier casa. Hay un solo Anfitrión:
  // nombrar a otro releva al anterior, que vuelve a Participante, y el acta del
  // relevo firma su motivo. Con almohadilla y no `private`, que solo existe al
  // compilar: sin guardias, bastaría llamarlo para asignarse cualquier rol.
  #escribirRol(casa: string, nombre: string, rol: Rol, motivo: string, firma: string) {
    const releva = rol === 'Anfitrión' ? this.identidadConRol('Anfitrión', casa, nombre) : null;
    // Solo a quien es miembro, y de una vez, para que la casa no se lea con
    // dos Anfitriones ni sin ninguno. Su alta sigue como esté, también con el
    // código pendiente: sin él, el titular no podría activarse.
    this.enCasa(casa, c => ({ ...c, miembros: c.miembros.map(m => !estaInscrito(m) ? m
      : m.nombre === nombre ? { ...m, rol }
      : m.nombre === releva ? { ...m, rol: 'Participante' } : m) }));
    if (releva) this.actaEnLaCasa({ tipo: 'relevo', sujeto: releva, motivo: enUnaLinea(motivo) }, { firma, casa });
    this.actaEnLaCasa({ tipo: 'cargo', sujeto: nombre, rol }, { firma, casa });
    // Quien deja de ser del servicio no sigue de visita en ninguna casa, ni
    // anunciado en ella: su salida se firma ya.
    if (!this.#esDelPersonal(nombre)) this.#cerrarVisitaConservada(nombre);
  }

  // Actualiza la configuración del comicio de la sesión, o dice por qué no
  // (`motivoSinConfigurar`). Lo comprometido se restaura en silencio
  // (`configPropuesta`); si lo demás no cuadra con el marco, no se guarda nada.
  readonly configurarComicio = this.#actoGuardado((parcial: Partial<ConfigDelComicio>): 'ok' | MotivoSinConfigurar => {
    // Sin comicio, la propuesta parte de `SIN_CONFIG` y no se guarda: quien no
    // lo administra no pasa de ahí.
    const id = this.comicioActivo();
    const actual = this.config();
    const comprometidas = this.cifrasComprometidas();
    const propuesta = configPropuesta(actual, parcial, comprometidas);
    const no = motivoSinConfigurar(this.anfitrionActivo(), configAdmisible(propuesta, this._marco(), comprometidas));
    if (no) return no;
    if (mismasCasillas(propuesta, actual)) return 'ok';
    const cambios = cambiosDeConfig(actual, propuesta);
    this.enComicio(id, c => ({ ...c, config: propuesta }));
    this.#actaEnComicio(id, { tipo: 'configuracion', cambios }, this.miNombre());
    return 'ok';
  });

  // Si se guardaría lo que pide el formulario, con la misma propuesta que
  // `configurarComicio`, para que la pantalla apague su botón.
  configGuardable(cambios: Partial<ConfigDelComicio>): boolean {
    const comprometidas = this.cifrasComprometidas();
    return configAdmisible(configPropuesta(this.config(), cambios, comprometidas), this._marco(), comprometidas);
  }

  // Qué cifra lo impide, campo a campo, con la misma propuesta.
  cifrasNoGuardables(cambios: Partial<ConfigDelComicio>): CifrasFueraDelMarco {
    const comprometidas = this.cifrasComprometidas();
    return cifrasFueraDelMarco(configPropuesta(this.config(), cambios, comprometidas), this._marco(), comprometidas);
  }

  // Lo que ya no se ajusta (`comprometidasEn`): lo que la configuración del
  // comicio apaga y devuelve a lo comprometido. Guardar lo vuelve a mirar
  // (`configurarComicio`), con la hora de su acto.
  cifrasComprometidas(): CifrasComprometidas {
    return comprometidasEn(this.fase());
  }

  // Qué comicios quedarían fuera de un marco propuesto, y por qué
  // (`motivosFueraDelMarco`). Estrechar el marco no reescribe lo configurado.
  // Los concluidos no cuentan: ya no hay qué ajustar, y el servicio no los
  // borra, así que contarían para siempre.
  //
  // Lista los comicios abiertos de todas las casas, con su nombre y sus cifras:
  // solo a la Dirección, que es quien ajusta el marco, como la cuenta del
  // servicio (`estadoServicio`). A los demás, vacía.
  comiciosFueraDelMarco(marco: Marco): ComicioFueraDelMarco[] {
    if (this.miRol() !== 'Propietario') return [];
    return this.#todosLosComicios().flatMap(c => {
      if (this.faseDe(c.id) === 'Clasificación') return [];
      const motivos = motivosFueraDelMarco(c.config, marco);
      return motivos.length ? [{ id: c.id, nombre: this.#nombreDe(c.casa), comicio: c.nombre, motivos }] : [];
    });
  }

  // Por qué no cabe un marco, o null (`reglas.ts`).
  motivoSinMarco(parcial: Partial<Marco>): MotivoSinMarco | null {
    return motivoSinMarcoEn(this.miRol() === 'Propietario', this._marco(), parcial);
  }

  readonly configurarServicio = this.#actoGuardado((parcial: Partial<Marco>): 'ok' | MotivoSinMarco => {
    const no = this.motivoSinMarco(parcial);
    if (no) return no;
    const propuesta = marcoPropuesto(this._marco(), parcial);
    if (mismasCasillas(propuesta, this._marco())) return 'ok';
    const cambios = cambiosDelMarco(this._marco(), propuesta);
    // El marco acota a todas las casas, y cada una lo anota con la hora de su
    // propio registro (`#horaDeLaCasa`): con una hora común, lo que una firmó
    // con el día adelantado fecharía por delante a las demás, y las adelantaría
    // de fase.
    const yo = this.miNombre();
    this._marco.set(propuesta);
    for (const casa of this.#idsDeLasCasas()) this.actaEnLaCasa({ tipo: 'marco', cambios }, { firma: yo, casa });
    return 'ok';
  });

  // La casa que ya se llama así, o '' (`yaSeLlamaAsi`). Se responde a quien le
  // pone nombre a una: a su Anfitrión y a quien las despliega.
  casaConEseNombre(nombre: string, salvo?: string): string {
    return this.miRol() === 'Anfitrión' || this.#sesionDelServicio() ? yaSeLlamaAsi(nombre, this.#todasLasCasas(), salvo) : '';
  }

  // Por qué no se renombra la casa de la sesión, o null (`comicios.ts`).
  motivoSinRenombrarCasa(nombre: string): MotivoSinRenombrarCasa | null {
    return comicios.motivoSinRenombrarCasa(this.motivoSinAdministrar(), nombre, this.#todasLasCasas(), this.casaActiva());
  }

  readonly renombrarCasa = this.#actoGuardado((nombre: string): 'ok' | MotivoSinRenombrarCasa => {
    const no = this.motivoSinRenombrarCasa(nombre);
    if (no) return no;
    const limpio = enUnaLinea(nombre);
    const casa = this.casaActiva();
    const anterior = this.#nombreDe(casa);
    if (anterior === limpio) return 'ok';
    // El libro de cada comicio de la casa empieza por este nombre: como en el
    // olvido, el cierre de los concluidos ya está escrito (`#acto`).
    this.enCasa(casa, c => ({ ...c, nombre: limpio }));
    this.actaEnLaCasa({ tipo: 'nombre-de-la-casa', antes: anterior, ahora: limpio }, { firma: this.miNombre(), casa });
    return 'ok';
  });

  // Por qué no se despliega una casa (`comicios.ts`): todos los motivos, para la
  // barra, como los de la convocatoria.
  motivosSinDesplegar(nombre: string, anfitrion: string, inicio: InicioCalendario | null, vinculo = ''): MotivoSinDesplegar[] {
    return comicios.motivosSinDesplegar(this.#despliegue(nombre, anfitrion, motivoDelCalendario(this.#calendarioConvocable(inicio, false)), vinculo));
  }

  #despliegue(nombre: string, anfitrion: string, calendario: MotivoDelCalendario | null, vinculo: string): Despliegue {
    return { rol: this.miRol(), quien: this.miNombre(), nombre, casas: this.#todasLasCasas(), anfitrion,
      personal: [...this.#personal()], vinculo, calendario };
  }

  // Si ese fundador es quien despliega, o alguien del personal del servicio,
  // para avisarlo al escribir. Lo segundo se dice solo al personal.
  fundaConSuNombre(anfitrion: string): boolean {
    return fundaConSuNombre(anfitrion, this.miNombre());
  }
  fundaElPersonal(anfitrion: string): boolean {
    return this.#sesionDelServicio() && fundaElPersonal(anfitrion, [...this.#personal()]);
  }

  // Despliega una casa con su primer comicio y su Anfitrión como único censado,
  // que entra como todos: quien despliega hace de Gestor, coteja su identidad y
  // su vínculo, y le emite el código (`fundadorSinQuienLeCoteje`). Su rol no le
  // sirve de vínculo: tras un relevo, seguiría en el censo con él.
  readonly desplegar = this.#actoGuardado((nombre: string, anfitrion: string, inicio: InicioCalendario, vinculo: string = ''): 'ok' | MotivoSinDesplegar => {
    const calendario = this.#calendarioConvocable(inicio, false);
    const no = comicios.motivoSinDesplegar(this.#despliegue(nombre, anfitrion, motivoDelCalendario(calendario), vinculo));
    if (no || typeof calendario === 'string') return no ?? 'sin-calendario';
    const nombreLimpio = enUnaLinea(nombre);
    const fundador = comicios.nombreDelFundador(anfitrion);
    const suVinculo = vinculoDelFundador(vinculo);
    const yo = this.miNombre();
    const id = siguienteOrdinal(this.#idsDeLosComicios()).toString() as ComicioId;
    const casa = siguienteOrdinal(this.#idsDeLasCasas()).toString() as CasaId;
    // Cada casa nace con su propia clave de alta.
    const claveDeAlta = claveNueva(new Set(this.#todasLasCasas().map(c => c.claveDeAlta)));
    // Nace, y firma lo suyo, a la hora de la DEMO.
    const ahora = this.#horaDeUnComicioNuevo(false);
    const nueva: Casa = {
      id: casa, nombre: nombreLimpio, claveDeAlta,
      miembros: [{
        id: 1, nombre: fundador, vinculo: suVinculo, rol: 'Anfitrión',
        alta: conCodigo(codigoPersonal(), yo, ahora)
      }],
      visita: null,
      correo: [],
      avisos: [],
      registro: []
    };
    this._casas.update(todas => ({ ...todas, [casa]: nueva }));
    // El acta fundacional va al registro de la casa nueva; después, como un
    // Gestor al emitir con el vínculo, el cotejo y el código.
    this.#nacerComicio(id, { casa, nombre: NOMBRE_DEL_PRIMER_COMICIO }, calendario, ahora, yo, [{ tipo: 'despliegue', casa: nombreLimpio, fundador },
      { tipo: 'cotejo', sujeto: fundador, vinculo: suVinculo }, { tipo: 'codigo', sujeto: fundador }]);
    return 'ok';
  });

  // Si en una casa alguien coteja con su cuenta activada.
  #hayQuienCoteje(casa: string): boolean {
    return Object.values(this.cuentasDe(casa)).some(yaCoteja);
  }

  // Por qué quien mira no puede emitirle otro código al fundador de una casa, o
  // null (`alta.ts`). Es su Anfitrión mientras nadie más coteja en ella.
  motivoSinReemitirAlFundador(casa: CasaId): MotivoSinReemitir | null {
    const fundador = this.#anfitrionDe(casa);
    if (!fundador) return 'con-quien-coteje';
    return alta.motivoSinReemitirAlFundador({ rol: this.miRol(), yo: this.miNombre(), fundador,
      cuenta: this.#cuentaDe(casa, fundador), hayQuienCoteje: this.#hayQuienCoteje(casa), fundadorDelServicio: this.#esDelPersonal(fundador) });
  }

  // Si el código del fundador de esa casa se anuló por intentos fallidos, o
  // sigue sin usar: su fila en Espacios lo dice junto a «Reemitir código».
  // Al personal del servicio, que es quien se lo emite; a los demás, nulo.
  codigoDelFundador(casa: CasaId): 'anulado' | 'sin-usar' | null {
    const fundador = this.#anfitrionDe(casa);
    if (!fundador || !esDelServicio(this.miRol())) return null;
    const estado = this.#cuentaDe(casa, fundador)?.estado;
    return estado === 'PENDIENTE' ? 'anulado' : estado === 'CODIGO_EMITIDO' ? 'sin-usar' : null;
  }

  // El código nuevo del fundador sin quien lo coteje, emitido desde el servicio
  // como el primero y con su acta en la casa; el que tuviera queda anulado.
  // Devuelve el código, o ''.
  readonly reemitirAlFundador = this.#actoQueDa((casa: CasaId): string => {
    const fundador = this.#anfitrionDe(casa);
    if (!fundador || this.motivoSinReemitirAlFundador(casa)) return '';
    return this.#emitirCodigo(fundador, casa, this.miNombre());
  });

  // Si la sesión coteja en su casa con la cuenta aún por activar: el servicio
  // le niega los cuatro actos de cotejo (`alta.ts`), y la cola no los ofrece.
  readonly cotejoSinActivar = computed(() => coteja(this.miRol()) && !yaCoteja(this.#miCuenta()));

  // Si la cuenta de la sesión es la del fundador sin quien lo coteje: el
  // siguiente código solo puede emitírselo el servicio.
  readonly codigoDelServicio = computed(() =>
    fundadorSinQuienLeCoteje(this.#miCuenta(), this.#hayQuienCoteje(this.casaActiva())));

  // El código pendiente del Anfitrión de una casa, si quien mira puede verlo
  // (`alta.ts`), para que quien la desplegó se lo entregue. Si no, vacío.
  codigoPorEntregar(casa: CasaId): string {
    const fundador = this.#anfitrionDe(casa);
    const cuenta = fundador ? this.#cuentaDe(casa, fundador) : undefined;
    if (!fundador || cuenta?.estado !== 'CODIGO_EMITIDO') return '';
    return this.#sinSecreto(fundador, cuenta, casa === this.casaActiva()).codigo ?? '';
  }

  // ---- La visita del Técnico ----
  //
  // El Técnico entra en una casa sin pedir permiso; la garantía es que se vea
  // (`VisitaDeSoporte`) y que solo lea los documentos públicos, el registro,
  // los avisos de la casa y su propio correo, y nombre otro Anfitrión. La
  // visita es a la casa, y su sesión está de visita mientras tiene comicio.

  // Lo anunciado en la casa en que está la sesión.
  readonly soporteEnCurso = computed(() => this.#visitaDe(this.casaActiva()));

  // Si la sesión está dentro de una casa, en uno de sus comicios: los miembros,
  // siempre; el Técnico, solo durante una visita. La Dirección, nunca: nombra
  // con el censo del servicio (`censoDelServicio`), y de cada comicio ve los
  // agregados.
  readonly #dentroDeLaCasa = computed(() => !!this._sesion()?.comicio);

  // Si tiene dónde operar: también la Dirección, que administra desde fuera.
  readonly conectada = computed(() => this.#dentroDeLaCasa() || this.miRol() === 'Propietario');

  // Y si además la lee: su censo (`censoDelComicio`, `participantes` y su
  // documento), sus vínculos, su registro, sus avisos, sus ámbitos con sus
  // excepciones, los resultados con el voto de cada cual y la cuenta de cada
  // uno (`estadoDeLaCuenta`). Quién, lo dice `roles.leeLaCasa`. A una cuenta
  // sin cotejo, que no la lee, se le sirve lo que necesita para completar el
  // alta: su fila y a quién acudir (`censoDeLaCasa`, `quienMeCoteja`) y el
  // calendario. Y, como a todos en la casa, el aviso de una visita de soporte
  // en curso (`soporteEnCurso`). Lo preguntan también Transparencia y su
  // entrada en el menú, que no se abren a quien no lee la casa.
  readonly leeLaCasa = computed(() => roles.leeLaCasa(this.#dentroDeLaCasa(), this.miRol(), this.#miCuenta()));

  // Si además coteja en ella, Gestor o Anfitrión: la cola entera, con lo que
  // declara cada alta y cómo va cada cuenta, es suya (Verificación).
  readonly #cotejaEnLaCasa = computed(() => this.leeLaCasa() && coteja(this.miRol()));

  // Cierra la visita a una casa, que deja de anunciarla, con su acta de salida
  // en el registro de la casa, como la de entrada, y siempre a nombre del
  // Técnico que la hizo, la cierre quien la cierre.
  #cerrarVisita(casa: string, tecnico: string) {
    this.actaEnLaCasa({ tipo: 'visita' }, { firma: tecnico, casa });
    this.enCasa(casa, c => ({ ...c, visita: null }));
  }

  // La visita que un Técnico dejó abierta al cambiar de puesto y la casa que
  // la anuncia, o `null`. No hay dos: el Técnico que entra vuelve a la suya
  // (`entrarConRol`) antes de poder abrir otra, y quien deja de serlo la cierra.
  #visitaAbierta(): { tecnico: string; casa: CasaId } | null {
    for (const casa of this.#idsDeLasCasas()) {
      const visita = this.#visitaDe(casa);
      if (visita) return { tecnico: visita.tecnico, casa };
    }
    return null;
  }

  // De quién es la visita que terminaría cerrar la sesión (`#dejarLaSesion`), o
  // null, para decirlo antes (`CierreDeSesion`): también la que un Técnico dejó
  // abierta al cambiar de puesto. Dónde está no se dice: puede ser otra casa.
  readonly visitaQueSeCierra = computed(() => this.#visitaAbierta()?.tecnico ?? null);

  // Cierra, donde esté y con su acta, la visita conservada al cambiar de
  // puesto: la de un Técnico concreto, o la que haya.
  #cerrarVisitaConservada(de?: string) {
    const visita = this.#visitaAbierta();
    if (visita && (de === undefined || visita.tecnico === de)) this.#cerrarVisita(visita.casa, visita.tecnico);
  }

  // Finaliza la visita: la sesión del Técnico deja la casa, con acta en ella,
  // como al entrar. Sin visita en curso no hay nada que finalizar.
  readonly terminarVisita = this.#actoGuardado((): 'ok' | 'sin-visita' => {
    const sesion = this._sesion();
    if (sesion?.puesto !== 'Técnico' || sesion.comicio === null) return 'sin-visita';
    this.#cerrarVisita(this.casaActiva(), sesion.nombre);
    this._sesion.set({ ...sesion, comicio: null });
    return 'ok';
  });

  // Si `visitarComicio` llevaría a ese comicio, otro de la casa visitada, la
  // visita en curso en vez de abrir una nueva: las pantallas lo dicen así.
  trasladaLaVisita(id: string): boolean {
    const destino = this.comicio(id);
    return this.miRol() === 'Técnico' && !!destino && destino.casa === this.casaActiva() && destino.id !== this.comicioActivo();
  }

  // Abre la visita del Técnico a la casa de un comicio, o dice por qué no
  // (`motivoSinVisitar`, en `roles.ts`). Pasar a otro de la misma casa
  // (`trasladaLaVisita`), o volver a pedir el que ya visita, no firma otra
  // entrada ni mueve la hora que anuncia el aviso. Los demás roles usan
  // `entrarEnComicio`: por aquí firmarían una visita falsa.
  readonly visitarComicio = this.#actoGuardado((id: string, motivo: string = ''): 'ok' | MotivoSinVisitar => {
    const sesion = this._sesion(), destino = this.comicio(id), aqui = this.casaActiva();
    const seQueda = !!destino && destino.casa === aqui;
    const no = motivoSinVisitar({ puesto: this.miRol(), existe: !!destino, motivo, seQueda });
    if (no) return no;
    if (!sesion || !destino) return 'sin-alcance';
    if (seQueda) {
      this.#situarSesion(destino.id);
      return 'ok';
    }
    const porque = enUnaLinea(motivo);
    // Cierra la visita anterior, que, si no, seguiría anunciada para siempre.
    // No hay otra (`#visitaAbierta`).
    const visita = this.#visitaDe(aqui);
    if (visita) this.#cerrarVisita(aqui, visita.tecnico);
    this.#situarSesion(destino.id);
    // Desde la hora de su acta.
    const desde = this.actaEnLaCasa({ tipo: 'visita', casa: this.#nombreDe(destino.casa), motivo: porque },
      { firma: sesion.nombre, casa: destino.casa });
    this.enCasa(destino.casa, c => ({ ...c, visita: { tecnico: sesion.nombre, desde, motivo: porque } }));
    return 'ok';
  });

  // ---- Persistencia de la sesión (sessionStorage) ----
  //
  // El estado sobrevive a la recarga, no a la pestaña. Claves y formato, en
  // `sesion.ts`; aquí, qué se guarda y cuándo.

  constructor() {
    this.#recuperarElEstado();
    // Fijar censos y cerrar cuentas son actos, no estado derivado: no cuelgan de
    // un `effect`, sino que se hacen al arrancar y con cada latido (`latir`).
    this.latir();
    // El effect lee todas las señales mutables: cualquier cambio dispara el
    // guardado.
    effect(() => this.#guardar());

    // Late cada segundo: las fases cambian a las 12:00, no a medianoche. Si la
    // pestaña se duerme, cada acto late al empezar (`#acto`). Es lo único del
    // arranque que pide algo fuera de las señales y del almacén (`sesion.ts`):
    // sin `setInterval`, como en las unitarias que cargan la fachada en Node
    // (`fachada.test.mjs`), solo late con los actos, y la que quiere el latido
    // lo da y lo dispara a mano.
    if (typeof setInterval !== 'undefined') setInterval(() => this.latir(), 1000);
  }

  // Reinicio de la DEMO desde la siembra, porque hay actos irreversibles por
  // diseño (el derecho al olvido, por ejemplo). Borra lo guardado y devuelve si
  // pudo; recargar la pestaña, que arranca de cero, es de quien lo pide (la
  // pantalla de acceso, con `Recarga`). Desde aquí no se guarda nada más: la
  // sesión que se descarta no ha de volver a escribirse antes de recargar.
  private _reiniciando = false;

  reiniciarDemo(): boolean {
    this._reiniciando = true;
    // Sin almacén no hay nada que borrar: recargar ya empieza de cero. Los
    // borradores se descartan con la sesión.
    if (this.soloEnMemoria || sustituirLaSesion(null)) return true;
    // Si no se ha podido borrar, no se recarga, y el guardado sigue.
    this._reiniciando = false;
    return false;
  }

  // Lo que sobrevive a una recarga (`Estado`).
  private estadoEntero(): Estado {
    return {
      version: VERSION_DEL_ESTADO,
      servicio: {
        marco: this._marco(),
        casas: this._casas(),
        comicios: this._comicios(),
        correo: this._correoDelServicio() as Mensaje[],
        avisosApagados: this._avisosApagados() as { casa: string; nombre: string }[]
      },
      sesion: this._sesion(),
      demo: { desfaseDias: this._desfaseDeLaDemo(), conEfectos: this._viajeConEfectos() }
    };
  }

  // Pone un estado entero: el ya revisado (`restaurarEstado`), que es la única
  // puerta por la que entra lo guardado, al recargar o al seguir un fichero, o
  // la foto de antes de un acto que no se pudo guardar (`#guardarOReponer`). El
  // día, al recuperar lo guardado, lo pone después quien llama (`fijarDia`).
  #poner(estado: Estado) {
    this._marco.set(estado.servicio.marco);
    this._casas.set(estado.servicio.casas);
    this._comicios.set(estado.servicio.comicios);
    this._correoDelServicio.set(estado.servicio.correo);
    this._avisosApagados.set(estado.servicio.avisosApagados);
    this._sesion.set(estado.sesion);
    this._viajeConEfectos.set(estado.demo.conEfectos);
  }

  // Lo último que se escribió en cada clave, pieza a pieza. Un voto guarda en el
  // acto (`guardarYa`), y el effect, que despierta después por el mismo cambio,
  // no vuelve a escribir la sesión entera: es lo que más cuesta de cada acto, y
  // crece con el libro. Al escribir un borrador, solo se escribe su lista.
  readonly #escrito = new Map<string, readonly unknown[]>();
  // Si lo último que se intentó guardar sigue solo en memoria, y se perdería al
  // recargar. Tras un acto que se deshizo, no, aunque el aviso siga puesto.
  #sinEscribir = false;
  // Sin almacén: si la sesión ya cambió desde que arrancó la página, que es
  // lo que se perdería al salir.
  #cambiosEnMemoria = false;

  // Si salir de la pestaña perdería algo: lo que no se pudo guardar o, sin
  // almacén, lo hecho desde que arrancó. La raíz lo pregunta antes de dejarla
  // salir. Reiniciar o seguir otra sesión ya expresa la decisión de descartar
  // esta: preguntar entonces, y que se cancelara, dejaría el guardado apagado
  // por `_reiniciando`.
  salirPierdeAlgo(): boolean {
    return !this._reiniciando && (this._guardadoFallido() || this.#cambiosEnMemoria);
  }

  // Si recargar perdería algo que se guarda, para quien ofrece recargar.
  recargarPierdeAlgo(): boolean {
    return this.#sinEscribir;
  }

  // Guarda lo que ha cambiado, en el estado y en lo que va aparte, todo o nada
  // (`guardarJuntas`): lo guardado es siempre de un mismo momento. Si no, al
  // recargar habría una prueba sin lo que acredita, que acusaría en falso, un
  // voto sin su justificante, o el nombre de quien se fue en lo que otros
  // dejaron a medias. A cambio, mientras una parte no quepa, las demás esperan.
  // Con `todo`, también lo que no ha cambiado.
  #guardar(todo = false): boolean {
    if (this._reiniciando) return false;
    // Leer las señales mantiene la suscripción del effect, también cuando no se
    // escribe. El error no se guarda, así que no provoca un bucle de reintentos.
    const foto = this.estadoEntero();
    const cambios = [
      { clave: CLAVE_ESTADO, valor: foto as unknown, piezas: [...Object.values(foto.servicio), foto.sesion, ...Object.values(foto.demo)] as unknown[] },
      ...Object.entries(this.#loAparte()).map(([que, lista]) => ({ clave: APARTADOS[que as QueVaAparte].clave, valor: lista, piezas: [lista] }))
    ].filter(({ clave, piezas }) => todo || !mismaLista(piezas, this.#escrito.get(clave) ?? NINGUNA));
    if (!cambios.length) return true;
    // Sin almacén, lo que hay en memoria es todo lo que se puede conservar: se
    // da por guardado. La primera foto es la de partida.
    if (this.soloEnMemoria) this.#cambiosEnMemoria ||= this.#escrito.size > 0;
    else if (!guardarJuntas(cambios)) {
      this._guardadoFallido.set(true);
      this.#sinEscribir = true;
      return false;
    }
    for (const { clave, piezas } of cambios) this.#escrito.set(clave, piezas);
    // El aviso de un acto que se deshizo no se va con un borrador que sí cabe:
    // espera a que se escriba el estado.
    if (this.#sinEscribir || cambios[0].clave === CLAVE_ESTADO) {
      this._guardadoFallido.set(false);
      this._intentosFallidos.set(0);
    }
    this.#sinEscribir = false;
    return true;
  }

  // Guardado a petición de casi todos los actos y del reintento del aviso,
  // con respuesta. Tras un fallo escribe aunque no haya cambios, que es como se
  // sabe si ya se puede; un nuevo fallo tras otro se cuenta.
  guardarYa(): boolean {
    const yaFallaba = this._guardadoFallido(), guardado = this.#guardar(yaFallaba);
    if (!guardado && yaFallaba) this._intentosFallidos.update(veces => veces + 1);
    return guardado;
  }

  // La sesión entera en un fichero, para seguirla en otra pestaña, con lo que
  // esta guarda fuera del estado (`APARTADOS`); la pantalla lo descarga y dice si
  // no pudo. Con la fecha en el nombre, para distinguirlas.
  ficheroDeLaSesion(): Fichero {
    return { contenido: JSON.stringify({ ...this.estadoEntero(), [APARTE]: this.#loAparte() }, null, 2), tipo: 'application/json',
      nombre: `zovilop-sesion-${this._hoyReal()}.json` };
  }

  // El estado de un fichero y lo que lleva aparte, si es un objeto.
  private static separarAparte(guardado: unknown): { estado: unknown; aparte: unknown } {
    if (!objeto(guardado) || !Object.hasOwn(guardado, APARTE)) {
      return { estado: guardado, aparte: undefined };
    }
    const { [APARTE]: aparte, ...estado } = guardado as Record<string, unknown>;
    return { estado, aparte };
  }

  // Por qué no se carga la sesión de un fichero (`MotivoSinCargar`), o null, sin
  // tocar nada: se comprueba como una recarga (`restaurarEstado`). Lo que no
  // lleva lo que guarda el servicio no es una sesión.
  motivoSinCargar(texto: string): MotivoSinCargar | null {
    let guardado: unknown;
    try { guardado = JSON.parse(texto); } catch { return 'no-es-sesion'; }
    const { estado } = PolivozService.separarAparte(guardado);
    if (!objeto(estado) || !Object.hasOwn(estado, 'servicio')) return 'no-es-sesion';
    if (esDeOtraVersion(estado)) return 'otra-version';
    try {
      restaurarEstado(estado);
      return null;
    } catch {
      return 'danada';
    }
  }

  // Sigue la sesión de un fichero: con `'ok'`, la sesión ya es la suya, y
  // quien la pidió recarga la pestaña, que arranca en su Inicio y dice de qué
  // fichero viene, quién está dentro y dónde. Como al reiniciar, desde aquí no
  // se guarda nada más.
  cargarSesion(texto: string, fichero?: string): 'ok' | MotivoSinCargar {
    const motivo = this.motivoSinCargar(texto);
    if (motivo) return motivo;
    this._reiniciando = true;
    const { estado, aparte } = PolivozService.separarAparte(JSON.parse(texto));
    if (!sustituirLaSesion(estado, fichero, revisarAparte(aparte))) {
      this._reiniciando = false;
      return 'sin-guardar';
    }
    return 'ok';
  }

  // Lo que lleva el fichero de agenda del comicio de la sesión: las fechas que
  // anuncian las salas; fuera de un comicio, nada. Con el puesto de quien lo
  // descarga, que decide lo suyo en cada fase y sus avisos, y la dirección de
  // la aplicación, para enlazar cada sala; sin navegador (las unitarias), sin
  // enlaces. El fichero lo compone su sección (`calendarioIcs`), en los
  // Inicios, que se cargan aparte: `ics.ts` no viaja en el paquete inicial.
  datosDeLaAgenda(): DatosDelCalendario | null {
    const calendario = this.calendario(), olvido = this.instanteDelOlvido();
    if (!calendario || olvido === null) return null;
    const enlace = typeof location === 'undefined' ? undefined : location.origin + location.pathname;
    return {
      limites: calendario.limites, desfases: calendario.desfases, huso: calendario.huso, comicio: this.nombreDelComicio(),
      organizacion: this.nombreDeLaCasa(), id: this.comicioActivo(), ahora: new Date(this._latido()), olvido: new Date(olvido).toISOString(),
      semilla: this.huellaSemilla() || undefined, rol: this.miRol() ?? undefined, enlace, enunciado: this.enunciadoDelComicio() || undefined,
      // Cuando su perfil le dice que en este comicio no firma ni vota.
      sinSala: this.motivoSinParticipar() === 'fuera-del-censo' || this.miCuenta().estado === 'RECHAZADA'
        || this.censoFijadoSinCotejo() || !!this.ambitoSinCotejo()
    };
  }

  // Repone al arrancar lo que guardó la pestaña, si se lee y vale
  // (`restaurarEstado`), con el día que estuviera movido. Lo roto y lo de otra
  // versión se descartan con sus pruebas: la DEMO arranca de la siembra, y la
  // raíz lo avisa (`sesionDescartada`).
  #recuperarElEstado() {
    // Sin almacén no hay nada que recuperar, ni nada que se perdiera.
    if (this.soloEnMemoria) return;
    let deOtraVersion = false;
    try {
      const seguida = tomarSesionSeguida();
      const texto = estadoGuardado();
      if (texto === null) return;
      // Se relee entero antes de escribir nada: si algo falla, da un error sin
      // haber tocado nada. Uno de otra versión tampoco se lee, y se pierde con
      // el mismo aviso que un estado roto, que dice cuál de los dos era.
      const leido: unknown = JSON.parse(texto);
      deOtraVersion = esDeOtraVersion(leido);
      const estado = restaurarEstado(leido);
      // El día vuelve como desfase sobre la fecha real de hoy. Se suma antes de
      // poner nada: si fallara, no quedaría puesto nada del estado guardado.
      const desfase = estado.demo.desfaseDias;
      if (desfase !== null) fechaMasDias(this._hoyReal(), desfase);
      this.#poner(estado);
      this._sesionSeguida.set(seguida);
      // El día se pone por el camino de siempre (`fijarDia`), que cierra lo que
      // el día ya dejó atrás.
      if (desfase !== null) this.fijarDia(desfase);
    } catch {
      this._sesionDescartada.set(true);
      this._descartadaDeOtraVersion.set(deOtraVersion);
      // No se aplicó nada del estado inválido. Se descarta con las pruebas que
      // el dispositivo guardaba de él, también las que ya tenía en memoria.
      descartarEstado();
      for (const que of PRUEBAS_DEL_ESTADO) this.aparte[que].set([]);
    }
  }
}
