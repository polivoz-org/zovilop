// El reglamento: quién entra en un comicio, qué cuenta como voto, qué marco y
// qué configuración son admisibles, qué publica cada fase y cuánto se espera.
//
// Funciones puras, fuera de `polivoz.service.ts`, para que `pruebas/reglas.mjs`
// las compruebe sin navegador.
//
// Regla del fichero: la de `nucleo.ts` (sin Angular, decoradores ni estado).
// Los tipos que leen las reglas están aquí, y el servicio los reexporta con
// `export type *`.
//
// Las pantallas importan de aquí las reglas, y las comprobaciones también: lo
// que necesitan dentro de la página lo llevan como dato (`svcCon`), o calculan
// en Node sobre lo que la página devuelve. Así, lo que se comprueba es la misma
// función que se usa, y no una copia.
import { conMillares, duracionEnLetra, enLetra, unidad, unidadEnLetra } from './cifras.ts';
import { esMoneda, importeExactoEn } from './moneda.ts';
import type { CodigoMoneda } from './moneda.ts';
import { caracteresDe, enUnaLinea, lectorDe, lineaInadmisible } from './texto.ts';
import { TEXTO_RETIRADO } from './tipos.ts';

// A quién concierne un comicio.
//
// Quien convoca declara el ámbito (toda la casa o ciertos vínculos) y el censo
// se deriva del vínculo cotejado. Las excepciones personales quedan a la vista
// en el acta del ámbito, con su firma.
export interface Ambito {
  vinculos: string[] | null;   // null = toda la organización
  incluidos: string[];         // dentro pese al ámbito
  excluidos: string[];         // fuera pese al ámbito
}

// Quien figura en el censo de una casa o de un comicio, como se lee, con los
// campos del miembro: su fila estable (`id`), su nombre y su vínculo. La fila
// de una casa sale de sus miembros (`filaDelMiembro`, en `miembros.ts`).
export interface Censado {
  id: number;
  nombre: string;
  // Vínculo vigente, el cotejado: decide en qué comicios entra. Vacío hasta el
  // cotejo, y vacío no cabe en un ámbito restringido.
  vinculo: string;
  // Lo declarado en el alta, pendiente de cotejo; aparte para distinguirlo.
  vinculoDeclarado?: string;
}

// Deciden el vínculo cotejado y el ámbito; las excepciones mandan. El diseño
// pide un voto «universal» (divergencia «ámbito» del README). Solo se pregunta
// por quien tiene cuenta: la fila que deja un olvido no entra en ningún censo
// por su ámbito (`censoVivo`), y sigue en los que ya la tenían al congelarse,
// que no se calculan: se leen (`censoCongelado`).
export function perteneceAlAmbito(persona: Pick<Censado, 'nombre' | 'vinculo'>, a: Ambito): boolean {
  if (a.excluidos.includes(persona.nombre)) return false;
  if (a.incluidos.includes(persona.nombre)) return true;
  return a.vinculos === null || a.vinculos.includes(persona.vinculo);
}

// A quién concierne un comicio, dicho en una línea, como lo escriben su acta y
// las pantallas: «Toda la organización», o sus vínculos separados por comas.
// Ningún vínculo se llama así ni lleva esa coma (`vinculoInadmisible`, en
// `comicios.ts`): el acta diría otra cosa.
export const TODA_LA_ORGANIZACION = 'Toda la organización';
export const ENTRE_VINCULOS = ', ';
export const describeAmbito = (a: Pick<Ambito, 'vinculos'>): string => a.vinculos?.join(ENTRE_VINCULOS) ?? TODA_LA_ORGANIZACION;

// Las excepciones en una línea, cada lista tras su marca y con los nombres
// separados por la misma coma; sin excepciones, nada. Ni un vínculo ni el
// nombre de un fundador llevan una marca o la coma (`delActaDelAmbito`).
export const MARCAS_DE_LAS_EXCEPCIONES = [' · dentro pese al ámbito: ', ' · fuera pese al ámbito: '] as const;
export function describeExcepciones(a: Ambito): string {
  const [dentro, fuera] = MARCAS_DE_LAS_EXCEPCIONES;
  return (a.incluidos.length ? dentro + a.incluidos.join(ENTRE_VINCULOS) : '')
    + (a.excluidos.length ? fuera + a.excluidos.join(ENTRE_VINCULOS) : '');
}

// Un instante: milisegundos desde 1970, en UTC. Así se guarda toda hora (lo
// guardado es JSON: un número vuelve tal cual, y un `Date`, como texto), salvo
// las fronteras de un calendario, que van en texto. Los días solo se guardan en
// el calendario de cada comicio (`calendario.ts`), con su zona.
export type Instante = number;

// Lo que dice una fila del libro de Comparaciones: un emparejamiento servido,
// con sus dos contendientes en el orden en que se enseñaron; el voto que lo
// cierra, o lo que queda de cualquiera de los dos cuando quien lo firmó ejerce
// el derecho al olvido. Los contendientes y quien gana van por su identificador
// estable; al publicarse, por el público (`textoDelActo`).
export type ActoDelLibro =
  | { tipo: 'emparejamiento'; contendientes: [string, string] }
  | { tipo: 'voto'; gana: string }
  | { tipo: 'anulado' };

// Una fila del libro: su ordinal, su duelo y sus horas, y su acto con quien lo
// firma. La anulada por derecho al olvido no guarda qué fue ni el nombre de
// quien la firmó, solo su hoja y la fila estable del censo de quien se fue,
// porque su nombre ya no distingue (ver `indiceDelCenso`).
export type FilaDelLibro = {
  // El ordinal de la fila: el orden en que ocurrió.
  n: number;
  // El duelo al que pertenece: el ordinal de la fila de su emparejamiento, que
  // el voto hereda. Es interno y no se publica: el par que publica el libro
  // se calcula sobre lo publicado (`parPublicado`).
  duelo: number;
  // La hora de la fila, la que publica el documento.
  fechada: Instante;
  // Cuándo se escribió la fila según el reloj real (en un emparejamiento,
  // cuándo se sirvió). No se publica. La espera del duelo se mide con él, así
  // que el viaje de la DEMO, que fecha la fila, ni la acorta ni la alarga; con
  // el día movido atrás, el libro avanza desde su última fila lo que pasó de
  // verdad. Falta en las filas sembradas, y rellenarla con `fechada` no daría
  // lo mismo: el reloj contaría desde ella el tiempo real transcurrido.
  escrita?: Instante;
} & (
  // `votante`: la identidad pública de quien vota; `sal`, la de su hoja
  // (`salNueva`), que se publica con la fila.
  | { tipo: 'emparejamiento'; votante: string; contendientes: [string, string]; sal: string }
  | { tipo: 'voto'; votante: string; gana: string; sal: string }
  // La anulada guarda la hoja que tenía la fila (`hojaDeLaFila`): su contenido
  // y su sal ya no están, y sin la hoja no se podría rehacer su eslabón.
  | { tipo: 'anulado'; fila?: number; hoja?: string });

// Un emparejamiento y un voto del libro.
export type Emparejamiento = Extract<FilaDelLibro, { tipo: 'emparejamiento' }>;
export type VotoDelLibro = Extract<FilaDelLibro, { tipo: 'voto' }>;

// El texto con que el libro publica una fila anulada por derecho al olvido.
export const ACTA_ANULADA = 'Anulado por derecho al olvido';

// La prosa del libro («12 vs. 34», «Gana 12»), que es lo que se publica y se
// sella. Se escribe solo aquí, al publicar: lo guardado se consulta sin
// interpretar texto. Transparencia la relee del archivo publicado con las
// mismas frases (`lectorDe`).
const prosaDelEmparejamiento = (a: string, b: string): string => `${a} vs. ${b}`;
const prosaDelVoto = (gana: string): string => `Gana ${gana}`;
export function textoDelActo(acto: ActoDelLibro): string {
  switch (acto.tipo) {
    case 'emparejamiento': return prosaDelEmparejamiento(...acto.contendientes);
    case 'voto': return prosaDelVoto(acto.gana);
    case 'anulado': return ACTA_ANULADA;
  }
}
export const LEE_EL_EMPAREJAMIENTO = lectorDe(prosaDelEmparejamiento, '\\S+', '\\S+');
export const LEE_EL_VOTO = lectorDe(prosaDelVoto, '\\S+');

// Los votos de una contribución: los duelos que ganó (a favor) y los que
// perdió (en contra). Con estos nombres los cuentan el libro y la muestra, y
// los leen las pantallas.
export interface Votos { readonly aFavor: number; readonly enContra: number }
export const SIN_VOTOS: Votos = Object.freeze({ aFavor: 0, enContra: 0 });

// Los votos a favor y en contra de cada contribución, contados en el libro de
// Comparaciones. La clave es su identificador estable. Solo están las que
// salieron en un duelo votado: las demás se leen con `votosDe`, que da su cero.
//
// El voto se empareja con su duelo por su ordinal, no por votante: con dos
// emparejamientos abiertos, un voto sobre el primero se perdería. Lo vigila
// `cerrojos`.
export function contarVotos(libro: readonly FilaDelLibro[]): ReadonlyMap<string, Votos> {
  const cuenta = new Map<string, { aFavor: number; enContra: number }>();
  const de = (id: string) => {
    let votos = cuenta.get(id);
    if (!votos) cuenta.set(id, votos = { aFavor: 0, enContra: 0 });
    return votos;
  };
  const abiertos = new Map<number, readonly string[]>();
  for (const fila of libro) {
    if (fila.tipo === 'emparejamiento') {
      abiertos.set(fila.duelo, fila.contendientes);
    } else if (fila.tipo === 'voto') {
      const duelo = abiertos.get(fila.duelo);
      if (duelo?.includes(fila.gana)) {
        const pierde = duelo.find(id => id !== fila.gana);
        if (pierde) {
          de(fila.gana).aFavor++;
          de(pierde).enContra++;
        }
        abiertos.delete(fila.duelo);
      }
    }
  }
  return cuenta;
}
// Los votos de una contribución en un recuento, con su cero si no salió en
// ningún duelo votado o si no hay recuento.
export const votosDe = (cuenta: ReadonlyMap<string, Votos> | null | undefined, id: string): Votos => cuenta?.get(id) ?? SIN_VOTOS;

// Cuántas veces apareció cada contribución en un duelo: se cuentan los
// emparejamientos (lo mostrado, §9.3.4), también los que nadie votó, y no los
// votos (divergencia «apariciones» del README). Misma clave que `contarVotos`,
// porque las dos cuentas se enseñan juntas. Las filas anuladas por derecho al
// olvido no cuentan, como sus votos.
export function contarApariciones(libro: readonly FilaDelLibro[]): Map<string, number> {
  const vistas = new Map<string, number>();
  for (const fila of libro) {
    if (fila.tipo !== 'emparejamiento') continue;
    for (const id of fila.contendientes) vistas.set(id, (vistas.get(id) ?? 0) + 1);
  }
  return vistas;
}

// Las filas de un libro, por clase, y los emparejamientos sin votar: alguien
// vio el duelo y se marchó. Las cuenta el servicio en lo guardado, para la
// cabecera del documento, y Comparaciones, en el archivo que se descarga.
export function cuentaDelLibro(filas: readonly Pick<ActoDelLibro, 'tipo'>[]) {
  const de = (tipo: ActoDelLibro['tipo']) => filas.filter(f => f.tipo === tipo).length;
  const emparejamientos = de('emparejamiento'), votos = de('voto');
  return { filas: filas.length, emparejamientos, votos, sinVotar: emparejamientos - votos, anonimizadas: de('anulado') };
}

// Marco del servicio (Propietario): límites para la configuración de cada
// comicio (Anfitrión). Las garantías no se configuran: ni los derechos del
// decálogo (olvido programado, auditoría pública) ni las firmas difuminadas,
// que son regla de la DEMO.
export interface Marco {
  precioMaxPorUsuario: number;
  umbralParticipacionMin: number;  // suelo del umbral de cada comicio
  votosMin: number;                // rango permitido para la ratio de votos
  votosMax: number;
  caracteresMin: number;           // entre qué cifras fija cada comicio su máximo de caracteres
  caracteresMax: number;
  // Sin duraciones: todo comicio dura cuatro semanas, una por fase.
  moneda: CodigoMoneda;            // en qué se declara el precio máximo y se factura
}

// Los campos de la tarjeta «Marco de participación»: los dos rangos y el suelo
// del umbral. Los usan el botón que los restablece y la comprobación de que los
// restablece todos. El precio y su moneda van en otra tarjeta.
export const RANGOS_DEL_MARCO = [
  'umbralParticipacionMin', 'votosMin', 'votosMax', 'caracteresMin', 'caracteresMax'
] as const satisfies readonly (keyof Marco)[];

// El marco de fábrica, para el arranque y para restablecerlo.
//
// La ratio de 10 a 30 es el rango simulado en el diseño (§9 y §9.2); ampliarlo
// es responsabilidad de quien lo haga, y la pantalla lo advierte.
export const MARCO_POR_DEFECTO: Marco = {
  precioMaxPorUsuario: 1.0,
  umbralParticipacionMin: 50,
  votosMin: 10,
  votosMax: 30,
  caracteresMin: 100,
  caracteresMax: 1000,
  moneda: 'EUR'
};

// Con qué nace lo que nadie elige, junto al marco de fábrica: un solo sitio para
// cada valor, que usan el servicio, la siembra y las pantallas.
//
// Un comicio nace con veinte votos, quinientos caracteres y un umbral del 60 %,
// cada cifra llevada al rango del marco que rige si cae fuera. El servicio pide
// la configuración con el marco vigente, al convocar y al desplegar; la
// siembra, con el de fábrica. El diseño pide una publicación extensa, sin
// cifra: es la divergencia «extensión» del README.
export const VOTOS_AL_NACER = 20;
export const CARACTERES_AL_NACER = 500;
export const UMBRAL_AL_NACER = 60;
export const configAlNacer = (marco: Marco): ConfigDelComicio => ({
  votosPorParticipante: Math.max(marco.votosMin, Math.min(VOTOS_AL_NACER, marco.votosMax)),
  maxCaracteres: Math.max(marco.caracteresMin, Math.min(CARACTERES_AL_NACER, marco.caracteresMax)),
  umbralParticipacion: Math.max(UMBRAL_AL_NACER, marco.umbralParticipacionMin)
});

// El vínculo de quien se da de alta sin declararlo, también del fundador.
export const VINCULO_AL_NACER = 'General';

// El nombre del comicio con que nace una casa, hasta que su Anfitrión lo cambie.
export const NOMBRE_DEL_PRIMER_COMICIO = 'Primer comicio';

// Tarifa máxima por participante y comicio. No es un precio de mercado, sino un
// tope para que la liquidación no desborde: con una tarifa de 4e306 podría dar
// Infinity, que se guarda como null, y la sesión ya no podría recargarse.
export const PRECIO_MAXIMO_POR_USUARIO = 1_000_000;

// Suelos de los dos rangos.
export const SUELO_DE_VOTOS = 1;
export const SUELO_DE_CARACTERES = 50;

// La regla de `marcoCoherente` campo a campo, para que la pantalla señale cada
// fallo sin llevar su propia copia.
export type FalloDeRango = 'faltan' | 'decimales' | 'suelo' | 'orden';
type FalloDelPrecio = 'cifra' | 'negativo' | 'techo' | 'decimales';
interface FallosDelMarco {
  umbral: boolean;
  votos: FalloDeRango | null;
  caracteres: FalloDeRango | null;
  precio: FalloDelPrecio | null;
}

// Votos, caracteres y porcentajes se cuentan de uno en uno: con decimales, el
// techo truncaría la ratio en silencio, la sala diría «Quedan 0,5 caracteres» y
// las actas escribirían el umbral con punto. Y un entero siempre es finito.
export const esCifraEntera = (v: unknown): v is number => Number.isSafeInteger(v);

// Cifras finitas antes de comparar: Infinity se serializa como null y el marco
// no se podría restaurar.
const falloDeRango = (min: unknown, max: unknown, suelo: number): FalloDeRango | null =>
  !Number.isFinite(min) || !Number.isFinite(max) ? 'faltan'
    : !esCifraEntera(min) || !esCifraEntera(max) ? 'decimales'
      : min < suelo ? 'suelo'
        : min >= max ? 'orden' : null;

// El precio lleva como mucho cuatro decimales, los que escriben el acta y la
// fórmula (`importeExactoEn`): con más, lo guardado y lo firmado se separarían
// («0.12345» se facturaría así y el acta diría 0,1235). Por debajo de eso solo
// queda el ruido de la coma flotante (0,1 + 0,2), que `marcoPropuesto` quita.
const DIEZMILESIMAS = 1e4;
const conMasDeCuatroDecimales = (v: number): boolean => Math.abs(v * DIEZMILESIMAS - Math.round(v * DIEZMILESIMAS)) >= 1e-4;

export function fallosDelMarco(m: Marco): FallosDelMarco {
  const umbral: unknown = m.umbralParticipacionMin;
  // Un precio sin declarar se lee como servicio gratuito.
  const precio: unknown = m.precioMaxPorUsuario ?? 0;
  return {
    umbral: !esCifraEntera(umbral) || umbral < 0 || umbral > 100,
    votos: falloDeRango(m.votosMin, m.votosMax, SUELO_DE_VOTOS),
    caracteres: falloDeRango(m.caracteresMin, m.caracteresMax, SUELO_DE_CARACTERES),
    precio: typeof precio !== 'number' || Number.isNaN(precio) ? 'cifra'
      : precio < 0 ? 'negativo' : precio > PRECIO_MAXIMO_POR_USUARIO ? 'techo'
        : conMasDeCuatroDecimales(precio) ? 'decimales' : null
  };
}

export type MotivoSinMarco = 'sin-rol' | 'incoherente';
// Por qué no se acepta un marco propuesto, o null: solo lo cambia la Dirección
// (también lo exige el servicio), y lo que queda ha de ser coherente.
export function motivoSinMarco(esDireccion: boolean, actual: Marco, cambios: Partial<Marco>): MotivoSinMarco | null {
  if (!esDireccion) return 'sin-rol';
  return marcoCoherente(marcoPropuesto(actual, cambios)) ? null : 'incoherente';
}
// Un marco incoherente bloquea todo el servicio: `configAdmisible` contrasta
// cada comicio con él, y con un rango invertido ninguna configuración sería
// admisible. Por eso la regla está aquí y no solo en la pantalla de la
// Dirección.
export function marcoCoherente(m: Marco): boolean {
  // Con una moneda que no se ofrece, los importes saldrían en euros.
  if (!esMoneda(m.moneda)) return false;
  const fallos = fallosDelMarco(m);
  return !fallos.umbral && !fallos.votos && !fallos.caracteres && !fallos.precio;
}

// Un «-0» es un cero. El campo numérico lo entrega así, y sin esto el acta
// firmaría un cambio que no existe: «de 0,00 € a -0,00 €» en el marco, «del 0 %
// al 0 %» en la configuración. Lo aplican `marcoPropuesto` y `configPropuesta`.
const sinMenosCero = <T>(valor: T): T => (typeof valor === 'number' && Object.is(valor, -0) ? 0 : valor) as T;

// Aplica una propuesta solo sobre las casillas del marco: una clave de más
// impediría recargar la sesión. Un precio sin declarar pasa a 0 (gratuito), porque
// `undefined` desaparecería del JSON. La coherencia la decide `marcoCoherente`.
//
// Al precio se le quita el ruido de la coma flotante, lo que pasa de la
// diezmilésima que escribe el acta: lo guardado es lo firmado.
export function marcoPropuesto(actual: Marco, cambios: Partial<Marco>): Marco {
  const propuesta = { ...actual };
  for (const clave of Object.keys(actual) as (keyof Marco)[]) {
    if (!Object.hasOwn(cambios, clave)) continue;
    Object.assign(propuesta, { [clave]: sinMenosCero(cambios[clave]) });
  }
  propuesta.precioMaxPorUsuario ??= 0;
  const precio = propuesta.precioMaxPorUsuario;
  if (typeof precio === 'number' && !conMasDeCuatroDecimales(precio)) {
    propuesta.precioMaxPorUsuario = Math.round(precio * DIEZMILESIMAS) / DIEZMILESIMAS + 0; // sin «-0»
  }
  return propuesta;
}

// ---------------------------------------------------------------------------
// La configuración de un comicio, que su Anfitrión ajusta dentro del marco. Sin
// fechas: salen del calendario (`calendario.ts`).

// Plazo del olvido programado de todo comicio. No se ajusta ni se guarda con
// la configuración: el olvido es un derecho del decálogo, que no le pone plazo
// (divergencia «plazo» del README). Como es el mismo en todos los comicios,
// tampoco está entre los compromisos del calendario de cada uno.
export const DIAS_DE_OLVIDO = 180;

// Las tres cifras que el Anfitrión ajusta. El antifaz del duelo y la
// mensajería, canal de denuncia, no están aquí: no son casillas que alguien
// pueda apagar, sino reglas, como la espera del voto y el plazo del olvido.
export interface ConfigDelComicio {
  votosPorParticipante: number;
  maxCaracteres: number;
  umbralParticipacion: number; // % de las cuentas con voto que la casa quiere que vote
}

// Las fases de un comicio, en orden, escritas una vez: el tipo sale de la
// lista. `Programado` es la espera hasta que abre el Registro.
export const FASES = ['Programado', 'Registro', 'Verificación', 'Publicación', 'Votación', 'Clasificación'] as const;
export type Fase = typeof FASES[number];

// Qué está abierto en cada fase, con las mismas palabras en la puerta, en el
// calendario para la agenda (`ics.ts`) y en la tabla del índice de los manuales
// (`manuales` lo compara). Las cuentas son de la casa: en la Verificación de un
// comicio aún pueden nacer por otro suyo en Registro (`puertaDelParticipante`),
// y entran en el censo del primero si se cotejan a tiempo.
export const QUE_ESTA_ABIERTO: Readonly<Record<Fase, string>> = {
  Programado: 'Aún no se ha abierto el Registro.',
  Registro: 'Se crean cuentas. Se cotejan identidades.',
  'Verificación': 'Se completa el cotejo. Ya no se crean cuentas por este comicio.',
  'Publicación': 'Se firman y se retiran contribuciones.',
  'Votación': 'Se juzgan duelos. La lista está congelada.',
  'Clasificación': 'Resultados públicos. Solo los cambia un derecho al olvido.'
};

// Si una fase va antes que otra; así no se enumeran las anteriores. Sin
// fase (`null`, fuera de un comicio) no se ha abierto nada: va antes que todas.
export const antesDe = (fase: Fase | null, otra: Fase): boolean => fase === null || FASES.indexOf(fase) < FASES.indexOf(otra);

// Desde la Votación, lista y censo están congelados y publicados: un olvido
// deja hueco, y la ratio ya no cambia. El techo solo puede bajar, si un olvido
// deja menos contribuciones vigentes (`techoDeVotos`); los votos ya emitidos no
// se devuelven. Todos lo preguntan aquí.
export const conListaCongelada = (fase: Fase | null): boolean => fase === 'Votación' || fase === 'Clasificación';

// Qué se publica de un comicio, y hasta cuándo: el censo y la lista congelada,
// solo con sus hojas, al abrirse la Votación; las contribuciones, los votos y
// la clasificación, a la vez al concluir, para no influir en quien vota tarde.
// Publicar los textos al concluir, y no al abrirse la Votación, se aparta del
// diseño (divergencia «lista» del README). Cumplido el olvido programado del
// decálogo (`caducado`), censo y resultados dejan de publicarse, sin borrarse.
export const publicaElCenso = (fase: Fase | null, caducado: boolean): boolean => conListaCongelada(fase) && !caducado;
export const publicaLosResultados = (fase: Fase | null, caducado: boolean): boolean => fase === 'Clasificación' && !caducado;

// Lo que se dice de cada una de las tres cifras de la configuración, con su
// nombre: si ya está comprometida, si se sale del marco.
interface PorCifra<T> { votos: T; caracteres: T; umbral: T }

// Las cifras que ya no se ajustan en un comicio (`configPropuesta`). La
// configuración guardada se juzga sin ninguna comprometida: puede venir de un
// marco anterior, pero ha de caber en alguno (`configPosible`).
export type CifrasComprometidas = PorCifra<boolean>;
export const NINGUNA_COMPROMETIDA: CifrasComprometidas = Object.freeze({ votos: false, caracteres: false, umbral: false });

// Las que lo están en una fase: la extensión, abierta la sala de publicación;
// la ratio y el umbral, abierta la Votación (el porqué, en `configPropuesta`).
export const comprometidasEn = (fase: Fase | null): CifrasComprometidas => {
  const votacion = !antesDe(fase, 'Votación');
  return { votos: votacion, caracteres: !antesDe(fase, 'Publicación'), umbral: votacion };
};

// Lo que una propuesta mueve de la configuración de un comicio, y lo que no.
//
// Solo sus campos, en el orden del tipo: una clave de más impediría recargar, y
// otro orden guardaría distinto dos estados iguales. Lo que llega se toma tal
// cual, `null` incluido, sin reponer en silencio. Si cabe, lo dice
// `configAdmisible`.
//
// Lo comprometido conserva su valor anterior:
//   - La extensión, abierta la sala de publicación: cada contribución se firma
//     con ella, y bajarla dejaría por encima del tope a quien ya firmó.
//   - La ratio, abierta la Votación: bajarla dejaría a quien ya votó por encima
//     de su máximo.
//   - El umbral, también abierta la Votación: Referentes publica si la
//     participación lo alcanza, y no se mueve con los votos ya a la vista.
//
// Un «-0» es un cero (`sinMenosCero`).
export function configPropuesta(previa: ConfigDelComicio, cambios: Partial<ConfigDelComicio>,
  comprometidas: CifrasComprometidas): ConfigDelComicio {
  const dado = <K extends keyof ConfigDelComicio>(clave: K): ConfigDelComicio[K] =>
    sinMenosCero(Object.hasOwn(cambios, clave) ? cambios[clave] as ConfigDelComicio[K] : previa[clave]);
  return {
    votosPorParticipante: comprometidas.votos ? previa.votosPorParticipante : dado('votosPorParticipante'),
    maxCaracteres: comprometidas.caracteres ? previa.maxCaracteres : dado('maxCaracteres'),
    umbralParticipacion: comprometidas.umbral ? previa.umbralParticipacion : dado('umbralParticipacion')
  };
}

// Si dos configuraciones, o dos marcos, dicen lo mismo casilla a casilla:
// guardar lo que ya había no es un acto y no deja acta. Un cero y un «-0» son
// iguales, como para la pantalla, que compara lo que guardaría el JSON; y NaN
// es igual a NaN.
export function mismasCasillas<T extends object>(a: T, b: T): boolean {
  const claves = Object.keys(a) as (keyof T)[];
  return claves.length === Object.keys(b).length && claves.every(clave => a[clave] === b[clave] || Object.is(a[clave], b[clave]));
}

// Lo que cambia de una configuración a otra, para el acta que lo firma: cada
// casilla con lo que había y lo que queda, en el orden de la pantalla. Así el
// registro dice qué se tocó, no solo que algo cambió.
export function cambiosDeConfig(antes: ConfigDelComicio, despues: ConfigDelComicio): string {
  const cambios: string[] = [];
  const casilla = <K extends keyof ConfigDelComicio>(clave: K, frase: (a: ConfigDelComicio[K], b: ConfigDelComicio[K]) => string) => {
    if (!Object.is(antes[clave], despues[clave])) cambios.push(frase(antes[clave], despues[clave]));
  };
  casilla('votosPorParticipante', (a, b) => `votos por participante de ${conMillares(a)} a ${conMillares(b)}`);
  casilla('maxCaracteres', (a, b) => `máximo de caracteres de ${conMillares(a)} a ${conMillares(b)}`);
  casilla('umbralParticipacion', (a, b) => `umbral de participación del ${a} % al ${b} %`);
  return cambios.join('; ');
}

// Las tres cifras de una configuración, en ese mismo orden, para el acta que
// la declara al nacer el comicio. De ellas parte cada cambio: sin esa acta, el
// registro no diría las que rigen mientras nadie las toca.
export const cifrasDeConfig = (config: ConfigDelComicio): string =>
  `${conMillares(config.votosPorParticipante)} votos por participante, un máximo de ${conMillares(config.maxCaracteres)} caracteres `
  + `y un umbral de participación del ${config.umbralParticipacion} %`;

// Lo que cambia de un marco a otro, para el acta que lo firma, con el umbral
// por delante: cada margen entero aunque se mueva un extremo, con palabras
// («del margen de 10 a 30 al de 10 a 25»), porque una raya entre dos cifras se
// lee de maneras distintas, o se calla; y el precio con su moneda, que así
// consta aunque solo cambie ella (`importeExactoEn`).
export function cambiosDelMarco(antes: Marco, despues: Marco): string {
  const distinto = (...claves: (keyof Marco)[]) => claves.some(clave => !Object.is(antes[clave], despues[clave]));
  // Con un espacio corriente, el único blanco que admite un documento: en
  // pantalla, `signos.ts` lo une a la cifra.
  const precio = (m: Marco) => importeExactoEn(m.precioMaxPorUsuario, m.moneda).replace('\u00a0', ' ');
  const cambios: string[] = [];
  if (distinto('umbralParticipacionMin')) {
    cambios.push(`umbral mínimo de participación del ${antes.umbralParticipacionMin} % al ${despues.umbralParticipacionMin} %`);
  }
  if (distinto('votosMin', 'votosMax')) {
    cambios.push(`votos por participante, del margen de ${conMillares(antes.votosMin)} a ${conMillares(antes.votosMax)} al de ${conMillares(despues.votosMin)} a ${conMillares(despues.votosMax)}`);
  }
  if (distinto('caracteresMin', 'caracteresMax')) {
    cambios.push(`máximo de caracteres por contribución, del margen de ${conMillares(antes.caracteresMin)} a ${conMillares(antes.caracteresMax)} al de ${conMillares(despues.caracteresMin)} a ${conMillares(despues.caracteresMax)}`);
  }
  if (distinto('precioMaxPorUsuario', 'moneda')) {
    cambios.push(`precio máximo por participante y comicio de ${precio(antes)} a ${precio(despues)}`);
  }
  return cambios.join('; ');
}

// Si un acta del marco movió el margen del que se sale una configuración. Cada
// margen lo nombran a su modo el acta (`cambiosDelMarco`) y el motivo
// (`motivosFueraDelMarco`, que dice «1 voto por participante»). El acta que
// solo cambia el precio, la moneda u otro margen no la dejó fuera.
const MARGENES = [['votos por participante', 'por participante'], ['máximo de caracteres', 'caracteres'], ['umbral mínimo', 'umbral']] as const;
export const mueveSuMargen = (cambios: string, motivos: readonly string[]): boolean =>
  MARGENES.some(([enElActa, enElMotivo]) => cambios.includes(enElActa) && motivos.some(m => m.includes(enElMotivo)));

// Qué cifra se sale del marco, campo a campo, con la vara de `configAdmisible`.
// Las tres son enteras (`esCifraEntera`).
//
// Lo comprometido (`comprometidasEn`) no se revalida con el marco vigente: uno
// más estricto bloquearía el comicio por un valor que ya no se puede cambiar.
// Queda exento del rango, pero ha de seguir siendo un entero.
export type CifrasFueraDelMarco = PorCifra<boolean>;
export function cifrasFueraDelMarco(c: ConfigDelComicio, marco: Marco, comprometidas: CifrasComprometidas): CifrasFueraDelMarco {
  const fuera = (v: unknown, min: number, max: number) => !esCifraEntera(v) || v < min || v > max;
  return {
    votos: comprometidas.votos ? !esCifraEntera(c.votosPorParticipante)
      : fuera(c.votosPorParticipante, marco.votosMin, marco.votosMax),
    caracteres: comprometidas.caracteres ? !esCifraEntera(c.maxCaracteres)
      : fuera(c.maxCaracteres, marco.caracteresMin, marco.caracteresMax),
    umbral: comprometidas.umbral ? !esCifraEntera(c.umbralParticipacion)
      : fuera(c.umbralParticipacion, marco.umbralParticipacionMin, 100)
  };
}

export type MotivoSinConfigurar = 'sin-alcance' | 'fuera-del-marco';
// Por qué no se guarda la configuración de un comicio, ni a medias, o null:
// solo la guarda su Anfitrión con la cuenta activada (la visita del Técnico no
// la toca, y también lo exige el servicio), y la propuesta ha de caber en el
// marco (`configAdmisible`).
export function motivoSinConfigurar(anfitrionActivo: boolean, admisible: boolean): MotivoSinConfigurar | null {
  if (!anfitrionActivo) return 'sin-alcance';
  return admisible ? null : 'fuera-del-marco';
}
export function configAdmisible(c: ConfigDelComicio, marco: Marco, comprometidas: CifrasComprometidas): boolean {
  const fuera = cifrasFueraDelMarco(c, marco, comprometidas);
  return !fuera.votos && !fuera.caracteres && !fuera.umbral;
}

// Lo que cumple toda configuración con cualquier marco coherente, exigible a una
// sesión guardada (un marco anterior es legítimo, ver `motivosFueraDelMarco`).
// Es `configAdmisible` con el marco más ancho posible.
const MARCO_MAS_ANCHO: Marco = {
  ...MARCO_POR_DEFECTO,
  umbralParticipacionMin: 0, votosMin: SUELO_DE_VOTOS, votosMax: Infinity,
  caracteresMin: SUELO_DE_CARACTERES, caracteresMax: Infinity
};
export function configPosible(c: ConfigDelComicio): boolean {
  return configAdmisible(c, MARCO_MAS_ANCHO, NINGUNA_COMPROMETIDA);
}

// En qué se sale del marco una configuración ya guardada, dicho con palabras.
//
// La misma vara (`cifrasFueraDelMarco`), sin exenciones: lo cuenta aunque la
// ratio o el umbral ya no se puedan cambiar. Avisa a quien estrecha el marco,
// que no reescribe lo configurado. Lo guardado son cifras enteras y un
// umbral de hasta el 100 % (`configPosible`): se sale por el rango.
export function motivosFueraDelMarco(c: ConfigDelComicio, marco: Marco): string[] {
  const fuera = cifrasFueraDelMarco(c, marco, NINGUNA_COMPROMETIDA);
  // Solo cifras: el marco no toca antifaz, mensajería ni duraciones.
  return [
    fuera.votos && `${unidad(c.votosPorParticipante, 'voto', 'votos')} por participante, fuera del margen de ${conMillares(marco.votosMin)} a ${conMillares(marco.votosMax)}`,
    fuera.caracteres && `${conMillares(c.maxCaracteres)} caracteres, fuera del margen de ${conMillares(marco.caracteresMin)} a ${conMillares(marco.caracteresMax)}`,
    fuera.umbral && `umbral del ${c.umbralParticipacion} %, por debajo del ${marco.umbralParticipacionMin} % exigible`
  ].filter((m): m is string => !!m);
}

// ---------------------------------------------------------------------------
// El cartel de un documento que ya no se publica porque venció el olvido
// programado; no debe decir «aún no». Va aquí porque enuncia un derecho del
// decálogo y lo usan los cuatro documentos del comicio. Como en todo cartel, la
// primera frase dice desde cuándo, con el momento escrito como el de los hitos.
//
// El título lo comparten los documentos, las salas y los Inicios, escrito una
// vez para que un cambio de redacción no se quede a medias. `sujeto` es lo que
// ya no se publica («El censo»); sin él, queda el título de las salas.
const seCumplieronSusDias = (dias: number): string => `se cumplieron sus ${dias} días de publicación`;
export const tituloDelOlvido = (dias: number, sujeto?: string): string =>
  `${sujeto ? `${sujeto} ya no se publica` : 'Ya no se publica'}: ${seCumplieronSusDias(dias)}`;

export function textoDelOlvido(dias: number, momento: string): { titulo: string; texto: string } {
  return {
    titulo: tituloDelOlvido(dias),
    texto: `Dejó de publicarse el ${momento}, a los ${dias} días naturales del cierre de la votación. Es el olvido programado, un derecho del decálogo: nadie carga indefinidamente con lo que opinó. No se ha borrado nada: la organización conserva su comicio.`
  };
}

// Lo que se dice del libro cuando su huella ha cambiado y nada de lo que consta
// lo explica, ni filas anuladas por un olvido ni un cambio de nombre. La
// cabecera del archivo y la sala lo dicen igual.
export const SIN_EXPLICACION_DEL_LIBRO = 'y nada de lo que consta lo explica: ni filas anuladas por un derecho al olvido ni un cambio de nombre';
// Y lo que se dice si un olvido posterior tachó a alguien en el nombre de la
// casa o en el del comicio, que el libro lleva en su primera línea.
export const NOMBRE_TACHADO_EN_EL_LIBRO = 'un derecho al olvido tachó un nombre en el de la casa o en el del comicio, y sin él no se rehace el libro que se publicó';

// Qué ha cambiado en el libro desde que se selló su huella.
//
// El archivo publicado lleva su huella de cierre y explica por qué la de hoy no
// coincide: el derecho al olvido, o un cambio de nombre de la casa o del
// comicio, que encabezan el archivo. Si la lista sale vacía, quien llama lo
// dice con `SIN_EXPLICACION_DEL_LIBRO`.
//
// Las filas se cuentan desde el sello: las que ya estaban anuladas al cerrarse
// la Votación salieron así en el libro publicado, y no son un cambio.
export function cambiosEnElLibro(
  sello: { readonly casa: string; readonly comicio: string; readonly anonimizadas: number; readonly nombreTachado?: boolean } | null,
  hoy: { readonly casa: string; readonly comicio: string; readonly anonimizadas: number }
): string[] {
  if (!sello) return [];
  const cambios: string[] = [];
  const nuevas = hoy.anonimizadas - sello.anonimizadas;
  if (nuevas > 0) {
    const cuantas = nuevas === 1 ? 'una fila se anuló' : `${conMillares(nuevas)} filas se anularon`;
    cambios.push(`${cuantas} por derecho al olvido, y su contenido ya no está`);
  }
  if (sello.nombreTachado) cambios.push(NOMBRE_TACHADO_EN_EL_LIBRO);
  if (sello.casa !== hoy.casa) {
    cambios.push(`la casa se llamaba «${sello.casa}» y hoy se llama «${hoy.casa}»`);
  }
  if (sello.comicio !== hoy.comicio) {
    cambios.push(`el comicio se llamaba «${sello.comicio}» y hoy se llama «${hoy.comicio}»`);
  }
  return cambios;
}

// ---------------------------------------------------------------------------
// Parejas distintas de n contribuciones: C(n, 2). Base del reparto de quien
// firma y del techo.
export function parejasDistintas(n: number): number {
  const k = Math.floor(n);
  return k < 2 ? 0 : (k * (k - 1)) / 2;
}

// Comparaciones que puede juzgar quien firma (su contribución no entra en su
// sorteo): el reparto más pequeño, que fija el techo común para que publicar no
// cueste votos.
//
// Con esta cuenta se mide también si un comicio es viable. No basta con que
// haya dos contribuciones: quien firma una de ellas no tendría nada que
// comparar (C(1, 2) = 0).
export function comparacionesDeQuienFirma(vigentes: number): number {
  return parejasDistintas(vigentes - 1);
}

// El techo de votos: la ratio, salvo que el reparto de quien firma no llegue.
// Lo impone la sala, y con él calcula la factura su término «juicio»: con la
// ratio en bruto, mediría los votos sobre una capacidad inalcanzable (tres
// contribuciones y ratio 20 dan un solo voto). La ratio cuenta votos por
// participante, publique o no, y no por contribución (divergencia «ratio» del
// README).
export function techoDeVotos(ratio: number, contribucionesVivas: number): number {
  return Math.min(
    Math.max(0, Math.floor(ratio || 0)),
    comparacionesDeQuienFirma(contribucionesVivas)
  );
}

// Los encuentros previstos de un comicio: cada persona del censo, por el techo
// de la sala (`techoDeVotos`), no por la ratio tecleada. De ellos sale el
// tamaño de bloque del sorteo (`tamanoDeBloque`). Los fija la congelación, y la
// siembra los cuenta igual. El diseño escribe ln(candidatos · ratio esperada),
// porque en su simulador cada votante es candidato (divergencia «encuentros»
// del README).
export const encuentrosEsperados = (censados: number, ratio: number, candidatos: number): number =>
  censados * techoDeVotos(ratio, candidatos);

// Al revés que el techo: el menor número de contribuciones cuyo reparto cubre
// la ratio (20 votos piden ocho). El reparto de quien firma con n vigentes es
// (n − 1)(n − 2)/2, de donde n = ⌈(3 + √(1 + 8·ratio)) / 2⌉, sin tope: el
// marco admite cualquier ratio entera. La raíz en coma flotante puede dar
// n − 1, y nunca n + 1, porque la de una ratio que llena justo un reparto
// sale exacta; se corrige con el mismo reparto que el techo, para no discrepar.
export function contribucionesParaRatio(ratio: number): number {
  const objetivo = Math.max(0, Math.floor(ratio || 0));
  const n = Math.max(2, Math.ceil((3 + Math.sqrt(1 + 8 * objetivo)) / 2));
  return comparacionesDeQuienFirma(n) >= objetivo ? n : n + 1;
}

// ---------------------------------------------------------------------------
// Si la participación alcanza el umbral que fijó la casa: si votó al menos esa
// parte de las cuentas con derecho a voto. El veredicto no dice más: si la
// clasificación sirve, lo decide la casa. El diseño no fija ningún umbral de
// participación: es la divergencia «umbral» del README.
//
// Se decide con la fracción exacta: redondeado, 50 de 84 (59,52 %) daría por
// alcanzado un umbral del 60 %. La cifra que se enseña se trunca, para que con
// un umbral entero no contradiga al veredicto.
export interface Participacion {
  verificados: number;  // las cuentas con derecho a voto
  votantes: number;     // las que votaron
  pct: number;          // el porcentaje, truncado
}

export function participacionDe(verificados: number, votantes: number): Participacion {
  return { verificados, votantes, pct: verificados > 0 ? Math.floor(votantes * 100 / verificados) : 0 };
}

// Sin nadie con voto, solo se alcanza un umbral de cero.
export function umbralAlcanzado(p: Participacion, umbral: number): boolean {
  return p.verificados > 0 ? p.votantes * 100 >= umbral * p.verificados : umbral <= 0;
}

// ---------------------------------------------------------------------------
// El índice de libertad de expresión (§9.3.4) como percentil: el diseño usa el
// mínimo, que un caso raro arrastra (divergencia «percentil» del README).
// Referentes publica el suelo del 95 %: el mayor X tal que al menos el 95 %
// apareció X veces o más.
//
// Descarte por rango, no por interpolación: se aparta una de cada veinte, las
// menos vistas (ninguna con menos de veinte). Se publica cuántas son, para
// poder rehacerlo.
export const apartadasDelSuelo = (contribuciones: number): number =>
  Math.floor(contribuciones / 20);

export function sueloDel95(vistas: readonly number[]): number {
  if (!vistas.length) return 0;
  return [...vistas].sort((a, b) => a - b)[apartadasDelSuelo(vistas.length)];
}

// El índice como lo define el diseño: la visibilidad de la menos vista, sin
// apartar ninguna. Referentes lo da junto al suelo desde veinte contribuciones,
// que es cuando las dos cifras pueden separarse.
export function minimoDeVisibilidad(vistas: readonly number[]): number {
  if (!vistas.length) return 0;
  return vistas.reduce((menor, v) => Math.min(menor, v), Infinity);
}

// El texto de una contribución como se firma: en una línea y compuesto, como
// todo texto libre (`enUnaLinea`). Con la tilde suelta, se ordenaría, se
// mediría y se buscaría distinto que lo tecleado, que se ve igual.
export const textoAlFirmar = (texto: unknown): string => enUnaLinea(texto);

// Si la firma escrita es el nombre de la cuenta: con sus mayúsculas y tildes,
// sin los blancos de los extremos y en forma compuesta, como el texto. La firma
// pegada de otro sitio con la tilde suelta se ve igual que el nombre, y lo es.
export const esSuFirma = (escrita: string, nombre: string): boolean =>
  escrita.trim().normalize('NFC') === nombre.normalize('NFC');

// Qué le pasa al texto de una contribución para que no pueda firmarse:
//   - está vacío: ocuparía un número y un sitio en el sorteo, en blanco;
//   - no llega al mínimo (`MINIMO_DE_UNA_CONTRIBUCION`): «Hola» o «De acuerdo»
//     no dan a nadie nada que juzgar, y competirían en el sorteo con lo que
//     otros pensaron. El mínimo no se configura, y cabe en cualquier tope que
//     admita el marco, que no baja de `SUELO_DE_CARACTERES`. El diseño no fija
//     ninguno (divergencia «mínimo» del README);
//   - pasa del tope, que configura el Anfitrión y exige el servicio, porque el
//     texto acaba en un documento sellado;
//   - es el que los documentos escriben en el sitio de una retirada
//     (`TEXTO_RETIRADO`): se leería como ella, y quien rehace la clasificación
//     la descontaría.
export const MINIMO_DE_UNA_CONTRIBUCION = 11;
export type MotivoTextoInadmisible = 'vacia' | 'corta' | 'larga' | 'reservada';

export function motivoTextoInadmisible(texto: unknown, maxCaracteres: number): MotivoTextoInadmisible | null {
  const limpio = typeof texto === 'string' ? texto.trim() : '';
  if (!limpio) return 'vacia';
  const largo = caracteresDe(limpio);
  if (largo < MINIMO_DE_UNA_CONTRIBUCION) return 'corta';
  if (Number.isFinite(maxCaracteres) && largo > maxCaracteres) return 'larga';
  return limpio === TEXTO_RETIRADO ? 'reservada' : null;
}

// El motivo de los actos cuyo porqué ha de poder leer la casa: declinar un alta
// (`alta.ts`), relevar a un Anfitrión y visitar una casa (`roles.ts`). Es breve
// y va en una línea, como lo firma el acta.
export const LARGO_DE_UN_MOTIVO = 60;

export const motivoInadmisible = (motivo: unknown): 'vacio' | 'largo' | null => lineaInadmisible(motivo, LARGO_DE_UN_MOTIVO);
// Lo que se dice del que pasa del tope, igual en los tres.
export const MOTIVO_LARGO = `El motivo no puede pasar de ${LARGO_DE_UN_MOTIVO} caracteres.`;

// ---------------------------------------------------------------------------
// Las dos esperas obligatorias, la del duelo y la de la firma: una condición en
// el servicio y un renglón en la pantalla, con la cuenta de `esperaRestanteMs`.
//
// La del duelo: treinta segundos entre que se propone y se admite el voto. El
// libro publica la hora de «A vs. B» y de «Gana X», y en una casa pequeña un
// voto de tres segundos se lee como desprecio; la espera fija un suelo de
// esfuerzo, que no es una prueba de lectura. La hora no se redondea: con horas
// menos precisas, nadie comprobaría desde fuera la espera de cada voto.
//
// No es configurable (no está en `Marco` ni en `RANGOS_DEL_MARCO`): es regla de
// la DEMO, no del diseño (divergencia «esperas» del README, con la de la
// firma). Las comprobaciones tampoco tienen interruptor: atrasan la hora en que
// se sirvió el duelo (`ATRASAR_DUELO`) y votan al momento.
export const ESPERA_VOTO_MS = 30_000;

// ---------------------------------------------------------------------------
// La de la firma: cinco minutos entre que la sala sirve el formulario y se
// admite la contribución. El reloj corre mientras se redacta, así que solo frena
// a quien entra y firma de corrido. Es diez veces la del duelo porque cada
// persona tiene una sola contribución, que queda unida a su nombre y es lo que
// los demás juzgarán (la sala pide los tres filtros de Sócrates).
//
// Arranca en cada entrada en la sala; una recarga no es una entrada (ver
// `_salaDeFirmaMontada`, en el servicio).
//
// Editar es volver a firmar, y rearma la espera. Retirar no espera (nadie debe
// esperar para quitar lo suyo), pero la rearma: si no, bastaría firmar, retirar
// y firmar otro texto.
//
// No es configurable; las comprobaciones mueven la hora de apertura de la sala.
export const ESPERA_FIRMA_MS = 300_000;

// Lo que falta, en milisegundos, nunca negativo. Por defecto, la espera del voto.
export function esperaRestanteMs(desde: Instante, ahora: Instante, minimo: number = ESPERA_VOTO_MS): number {
  return Math.max(0, minimo - (ahora - desde));
}

// La condición del voto y la firma. Un comienzo con hora futura no la cumple:
// lo contrario admitiría el acto instantáneo.
export function esperaCumplida(desde: Instante, ahora: Instante, minimo: number = ESPERA_VOTO_MS): boolean {
  return esperaRestanteMs(desde, ahora, minimo) === 0;
}

// Que la espera quepa en la fase lo decide `cabeActoEnCalendario`
// (`calendario.ts`): a las 12:00 en punto ya rige la siguiente, así que la
// espera debe acabar estrictamente antes.

// El acto que la espera retiene, con el verbo de su botón. La sala de
// publicación dice firmar también con la contribución firmada: su botón es
// «Firmar públicamente los cambios».
export type ActoDemorado = 'votar' | 'firmar';

// Lo que dice la barra bloqueada a quien no la ve: el motivo, sin la cifra que
// corre. Su nombre y su valor no cambian cada segundo, porque un lector de
// pantalla anuncia los cambios del control enfocado; la cuenta va en el renglón
// visible (`textoDeEspera`). Las duraciones son las de `ESPERA_VOTO_MS` y
// `ESPERA_FIRMA_MS`, y `reglas` lo comprueba.
export const motivoDeEspera = (acto: ActoDemorado = 'votar'): string =>
  acto === 'votar' ? `espera de ${ESPERA_DEL_VOTO_EN_LETRA} para votar` : `espera de ${ESPERA_DE_LA_FIRMA_EN_LETRA} para ${acto}`;

// Las dos esperas en letra, sacadas de sus duraciones, como las dicen las
// frases de las salas. `compila` ata a ellas las de los manuales y el README,
// que no pueden interpolarlas.
export const ESPERA_DEL_VOTO_EN_LETRA = duracionEnLetra(ESPERA_VOTO_MS);
export const ESPERA_DE_LA_FIRMA_EN_LETRA = duracionEnLetra(ESPERA_FIRMA_MS);

// El tiempo que piden `n` comparaciones, al menos una, como un margen: desde la
// suma de sus esperas, que es lo menos que cuestan, hasta el doble, porque leer
// y decidir también lleva lo suyo. Por debajo del minuto, exacto; desde ahí, en
// minutos hacia arriba («entre cinco y diez minutos»), que es lo que una
// persona aparta en su agenda.
export const tiempoDeVotar = (n: number): string => {
  const ms = n * ESPERA_VOTO_MS;
  if (ms < 60_000) return `entre ${duracionEnLetra(ms)} y ${duracionEnLetra(2 * ms)}`;
  const minutos = (t: number) => Math.ceil(t / 60_000);
  return `entre ${enLetra(minutos(ms)).replace(/[uú]n$/, 'uno')} y ${unidadEnLetra(minutos(2 * ms), 'minuto', 'minutos')}`;
};

// El renglón de la espera, o `null` cuando se cumple: la barra desbloqueada ya lo
// dice. Va aquí, como `textoDelOlvido`, porque lo usan las salas y sus
// comprobaciones. Desde el minuto dice minutos y segundos, y en el exacto, solo
// minutos. Como el renglón se va, las salas reservan el hueco (con `min-h`)
// para que nada salte.
export function textoDeEspera(restanteMs: number, acto: ActoDemorado = 'votar'): string | null {
  if (restanteMs <= 0) return null;
  const total = Math.ceil(restanteMs / 1000);
  const minutos = Math.floor(total / 60);
  const segundos = total % 60;
  const partes: string[] = [];
  if (minutos) partes.push(unidad(minutos, 'minuto', 'minutos'));
  if (segundos || !minutos) partes.push(unidad(segundos, 'segundo', 'segundos'));
  return `Espera ${partes.join(' y ')} para ${acto}`;
}
