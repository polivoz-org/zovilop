// Lo que las pantallas dicen a quien mira de su sitio en el comicio: por qué no
// está en su censo, por qué no se vota o no hay clasificación, y qué le ofrece
// el modo participación. El servicio da los hechos (`quienMeCoteja`,
// `porQueFueraDelCenso`, `censoFijadoSinCotejo`, `ambitoSinCotejo`,
// `sinVotacion`, `sinClasificacion`, `queOfreceElModo`) y aquí se escriben una
// vez, para que el Inicio, las salas y el perfil no se desdigan. Sin Angular:
// las comprobaciones lo leen desde Node, y de la fachada pide solo las lecturas
// que usa, como funciones (una señal lo es). Lo que también dice el acceso va
// en `rotulos.ts`: aquí, metería este fichero entero en el paquete inicial.
import { alguienQueCoteja } from './rotulos.ts';
import { ESPERA_DE_LA_FIRMA_EN_LETRA, ESPERA_DEL_VOTO_EN_LETRA, describeAmbito, type Fase } from '../../services/reglas.ts';
import type { DelServicio, QuienCoteja } from '../../services/alta.ts';
import type { AmbitoSinCotejo, FueraDelCenso } from '../../services/censo.ts';
import type { ActaQueMeConcierne, OfertaDelModo } from '../../services/tipos.ts';
import { actaDelMarco } from '../../services/actas.ts';
import { diaYHora } from '../../services/calendario.ts';
import { enumeracion } from '../../services/nucleo.ts';

// Por qué quien mira no está en el censo del comicio, igual en el Inicio y en
// las dos salas. Del censo fijado sin la cuenta no se afirma la causa.
export function avisoFueraDelCenso(fuera: FueraDelCenso | null): string {
  if (!fuera) return '';
  if (fuera.porque === 'censo-fijado') {
    return 'No estás en el censo de este comicio: se fijó al abrirse su Votación, y entonces no te incluía. Un cotejo o un vínculo posteriores cuentan para los comicios de la casa que abran después la suya. En este no firmas ni votas.';
  }
  const porque = fuera.porque === 'por-nombre'
    ? 'su ámbito te deja fuera por nombre'
    : `su ámbito, «${describeAmbito(fuera)}», no incluye tu vínculo${fuera.vinculo && `, «${fuera.vinculo}»`}`;
  return `No estás en el censo de este comicio: ${porque}. Aquí no firmas ni votas.`;
}

// A quien el censo ya fijado dejó fuera con el alta aún en la cola
// (`censoFijadoSinCotejo`), con las palabras de quien coteja.
export const avisoCensoFijadoSinCotejo = (quien: QuienCoteja | DelServicio): string =>
  `Este comicio fijó su censo al abrirse la Votación, sin tu cuenta: aunque ${alguienQueCoteja(quien)} la coteje ahora, contará para los comicios de la casa que fijen el suyo después, no para este.`;

// A quien espera en la cola con un vínculo que el ámbito no alcanza: en
// condicional, porque quien coteja puede darle otro.
export function avisoAmbitoSinCotejo(sin: AmbitoSinCotejo | null): string {
  if (!sin) return '';
  return sin.porque === 'por-nombre'
    ? 'Este comicio no te alcanza: su ámbito te deja fuera por nombre.'
    : `Si te cotejan con el vínculo «${sin.vinculo}», este comicio no te alcanza: su ámbito, «${describeAmbito(sin)}», no lo incluye.`;
}

// Lo que se dice a quien espera en la cola y no entraría en este comicio
// aunque lo cotejaran ya: el censo se fijó sin él, o el ámbito no alcanza su
// vínculo.
export const avisoDeLaCola = (s: {
  censoFijadoSinCotejo(): boolean; quienMeCoteja(): QuienCoteja | DelServicio; ambitoSinCotejo(): AmbitoSinCotejo | null;
}): string =>
  s.censoFijadoSinCotejo() ? avisoCensoFijadoSinCotejo(s.quienMeCoteja()) : avisoAmbitoSinCotejo(s.ambitoSinCotejo());

// Por qué ya no cabe el acto antes de que su fase se cierre: su espera, en
// letra, y el cierre. Cada pantalla le pone su principio y su final.
export const FIRMA_QUE_NO_CABE = `firmar pide ${ESPERA_DE_LA_FIRMA_EN_LETRA} de espera, y la Publicación se cerrará antes`;
export const VOTO_QUE_NO_CABE = `pide ${ESPERA_DEL_VOTO_EN_LETRA} desde que se propone, y la votación se cerrará antes`;

// Por qué en una Votación con techo cero no se vota (`sinVotacion`), según las
// contribuciones vigentes. Con menos de dos se dice cuántas hacen falta, tres,
// como Referentes y el Inicio del Anfitrión: con dos tampoco se vota.
export function porQueNoSeVota(vigentes: number): string {
  if (vigentes < 2) return `${vigentes === 0 ? 'no tiene ninguna contribución vigente' : 'solo tiene una contribución vigente'}, y hacen falta tres, porque cada cual compara dos que no son la suya`;
  return `con ${vigentes} contribuciones vigentes, a quien firmó no le queda ninguna pareja que juzgar, y el techo de votos, común a todo el censo, se queda en cero`;
}

// Qué pasa entonces, según los votos emitidos: sin ninguno, no llega a votarse;
// con alguno, que sigue contando, un olvido bajó el techo después y no caben
// más. Y la frase entera, con su porqué.
export const tituloSinVotacion = (emitidos: number): string => emitidos ? 'Ya no caben más votos en este comicio' : 'Este comicio no llega a votarse';
export const noLlegaAVotarse = (vigentes: number, emitidos = 0): string => `${tituloSinVotacion(emitidos)}: ${porQueNoSeVota(vigentes)}.`;

// La frase, si en el comicio de la sesión no se vota; null si se vota.
export const avisoSinVotacion = (s: { sinVotacion(): boolean; contribucionesVivas(): number; bloqueSorteo(): { emitidos: number } }): string | null =>
  s.sinVotacion() ? noLlegaAVotarse(s.contribucionesVivas(), s.bloqueSorteo().emitidos) : null;

// Por qué un comicio concluyó sin clasificación (`sinClasificacion`): cada
// pantalla le pone su principio.
export const SIN_NADA_QUE_ORDENAR = 'no tenía ninguna contribución vigente que ordenar';
export const CERRO_SIN_CLASIFICACION = `El comicio concluyó sin clasificación: ${SIN_NADA_QUE_ORDENAR}.`;

// La frase tras el cierre, como `avisoSinVotacion` durante la Votación; null
// en otro caso.
export const avisoSinClasificacion = (s: { fase(): Fase | null; sinClasificacion(): boolean }): string | null =>
  s.fase() === 'Clasificación' && s.sinClasificacion() ? CERRO_SIN_CLASIFICACION : null;

// La descripción del botón que cambia al modo participación (`queOfreceElModo`),
// con las vigentes y los votos emitidos para decir por qué no se vota.
export function invitacionAlModo(oferta: OfertaDelModo, vigentes: number, emitidos = 0): string {
  const comun = 'Como miembro de la casa, ';
  switch (oferta) {
    case 'fuera-del-censo': return 'No estás en el censo de este comicio: aquí no firmas ni votas.';
    case 'nada': return '';
    case 'consultar': return comun + 'también puedes consultar los resultados del comicio.';
    case 'sin-votacion': return noLlegaAVotarse(vigentes, emitidos);
    case 'todo-juzgado': return comun + 'ya has juzgado todos tus duelos.';
    case 'voto-que-no-cabe': return `La sala de votación ya no sirve más duelos: cada uno ${VOTO_QUE_NO_CABE}.`;
    case 'firmada': return 'Tu contribución firmada sigue vigente, y ya no cabe editarla antes del cierre.';
    case 'firma-que-no-cabe': return `La sala de publicación ya no admite firmas: ${FIRMA_QUE_NO_CABE}.`;
    case 'activar': return comun + 'participarás cuando actives tu cuenta.';
    case 'editar': return comun + 'también puedes editar o retirar tu contribución.';
    case 'firmar': return comun + 'también puedes firmar tu contribución.';
    case 'votar': return comun + 'también puedes votar.';
    case 'esperar': return comun + 'publicarás y votarás cuando se abran sus salas.';
  }
}

// Lo que el Inicio dice de cada acta que concierne a quien mira
// (`actasQueMeConciernen`): qué hizo quien la firma, en segunda persona y con
// el verbo del registro, para encontrarla en él, y qué cambia para quien la
// lee, de modo que valga también si se lee días después. De la del ámbito, en
// qué registro está: solo en el de su comicio, y el Inicio puede ser de otro.
// De la del marco, los comicios abiertos de la casa que deja fuera, y en qué.
export function avisoDelActa({ acta, comicio = '', fuera = [], visita, cargoQueDeja }: Pick<ActaQueMeConcierne, 'acta' | 'comicio' | 'fuera' | 'visita' | 'cargoQueDeja'>): { frase: string; cambia: string } {
  switch (acta.tipo) {
    case 'cargo': return {
      frase: `Te asigna el rol ${acta.rol}.`,
      cambia: acta.rol === 'Gestor' ? 'Con tu cuenta activada, cotejas las altas de la casa: compruebas quién es cada cual y le emites su código.'
        : acta.rol === 'Anfitrión' ? 'Desde ahora configuras los comicios de la casa, nombras a sus Gestores y cotejas las altas, como ellos.'
        : cargoQueDeja ? `Dejas de ser ${cargoQueDeja}: firmas y votas como cualquiera, y lo que firmaste como ${cargoQueDeja} sigue en el registro administrativo.`
        : 'Dejas el cargo que tenías: firmas y votas como cualquiera, y lo que firmaste con él sigue en el registro administrativo.'
    };
    case 'relevo': return {
      frase: `Te releva de la anfitrionía por este motivo: «${acta.motivo}».`,
      cambia: 'Vuelves a Participante. Lo que firmaste como Anfitrión sigue en el registro administrativo.'
    };
    case 'cotejo': return {
      frase: `Corrige tu vínculo de «${acta.anterior}» a «${acta.vinculo}».`,
      cambia: 'El nuevo cuenta en los comicios que aún no habían fijado su censo. Los censos fijados antes guardan el que tenías.'
    };
    case 'vuelta-a-la-cola': return {
      frase: 'Devuelve tu alta a la cola.',
      cambia: 'Con esta acta, dejó de constar como declinada y volvió a esperar su cotejo.'
    };
    case 'clave': return {
      frase: 'Renueva la clave de alta.',
      cambia: 'La anterior ya no da de alta a nadie. La nueva sale en tu Inicio de Gestor mientras algún comicio de la casa está en Registro: entrégala entonces a quien se incorpore.'
    };
    case 'ambito': return {
      frase: `Declara el ámbito de «${comicio}» y te deja fuera por nombre.`,
      cambia: 'En ese comicio, no firmas ni votas, y su registro administrativo guarda esta acta. En los demás de la casa, no cambia nada.'
    };
    case 'marco': return {
      frase: `${actaDelMarco(acta.cambios)}.`,
      cambia: `${fuera.map(f => `«${f.comicio}» queda fuera: ${f.motivos.join(', y ')}.`).join(' ')} `
        + `${fuera.length === 1 ? 'Conserva su configuración' : 'Conservan su configuración'}, pero lo que aún no está fijado tendrá que caber en el marco cuando la cambies.`
    };
    // La visita terminada, para cada miembro: desde cuándo, por qué y lo que
    // el Técnico firmó en ella, con las frases del registro.
    case 'visita': {
      const firmadas = visita?.firmadas ?? [];
      return {
        frase: `Finaliza la visita de soporte${visita ? ` que empezó el ${diaYHora(visita.desde)}` : ''}`
          + `${visita?.motivo ? ` por este motivo: «${visita.motivo}».` : '.'}`,
        cambia: firmadas.length === 0
          ? 'No firmó ningún acta mientras duraba: pudo consultar los documentos públicos, el registro administrativo y los avisos de la casa, nada más.'
          : `Mientras duraba, firmó ${firmadas.length === 1 ? 'un acta' : `${firmadas.length} actas`}: ${enumeracion(firmadas.map(f => `«${f}»`))}.`
      };
    }
  }
}
