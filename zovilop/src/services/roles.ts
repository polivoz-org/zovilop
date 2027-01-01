// Reglas de la cadena de confianza: quién reparte qué roles, qué cuenta puede
// recibir uno de confianza y por qué no cabe un nombramiento. Y las puertas de
// cada puesto: quién participa y en qué sala, qué ofrece el modo participación
// a un cargo y quién visita una casa o la lee por dentro.
//
// Sin Angular: el servicio reúne los hechos y este módulo decide, sin escribir
// nada. Lo comprueba `reglas`, sin navegador.
import { motivoInadmisible } from './reglas.ts';
import type { Fase } from './reglas.ts';
import { IDENTIDAD_OLVIDADA, ROLES_DEL_SERVICIO, esRol, firmanteDe } from './tipos.ts';
import type { Comicio, EstadoDelAlta, MotivoSinParticipar, MotivoSinVisitar, OfertaDelModo, Rol, RolDeCasa, RolDelServicio, RolYEstado } from './tipos.ts';

// El personal del servicio, Técnico y Propietario (`ROLES_DEL_SERVICIO`), no
// pertenece a ninguna casa. Los otros roles se ejercen en una casa cliente y se
// definen por exclusión, sin escribir sus nombres a mano (`compila` lo vigila).
// Quien no tiene puesto, porque no hay sesión (`null`), no es de una casa ni
// del servicio.
export const esDelServicio = (rol: Rol | null): rol is RolDelServicio => ROLES_DEL_SERVICIO.some(r => r === rol);
export const esRolDeCasa = (rol: Rol | null): rol is RolDeCasa => rol !== null && !esDelServicio(rol);

// Techo jerárquico: qué roles alcanza a repartir cada uno. Nadie más que estos
// tres reparte roles, y nadie reparte el de Propietario.
export function rolesQueReparte(rol: Rol | null): Rol[] {
  switch (rol) {
    // El Propietario nombra Técnicos y conserva el resto como reserva, por si
    // no queda ningún Técnico que nombre otro Anfitrión.
    case 'Propietario': return ['Participante', 'Gestor', 'Anfitrión', 'Técnico'];
    // El Técnico solo nombra Anfitriones: alcanza al nuevo y al relevado.
    case 'Técnico': return ['Participante', 'Anfitrión'];
    case 'Anfitrión': return ['Participante', 'Gestor'];
    default: return [];
  }
}

// Qué roles puede dar `quienNombra` a quien hoy tiene el rol `actual`: los de
// su alcance, si `actual` también está en él; si no, ninguno. Una excepción: el
// Técnico hace Anfitrión a un Gestor, porque quien ya coteja las altas de la
// casa suele ser su mejor relevo. Los Gestores siguen siendo cosa del
// Anfitrión: el Técnico no los nombra ni los devuelve a Participante.
export function rolesQueDaA(quienNombra: Rol | null, actual: Rol): Rol[] {
  const alcance = rolesQueReparte(quienNombra);
  if (alcance.includes(actual)) return alcance;
  return quienNombra === 'Técnico' && actual === 'Gestor' ? ['Anfitrión'] : [];
}

// Una cuenta está cotejada desde que se emite su código; activarla es cosa del
// titular. Sin cotejo no entra en el censo ni recibe un rol de confianza.
export const cotejada = (e: RolYEstado | undefined): boolean =>
  e?.estado === 'CODIGO_EMITIDO' || e?.estado === 'VERIFICADA';

// Si una cuenta hace de su titular miembro de su casa: cotejada, o con un cargo
// aunque ya no lo esté, como el Gestor o el fundador que agotaron su código y
// conservan el cargo. Un alta pendiente sin cargo no basta: la clave de alta no
// es secreta, y cualquiera podría usarla a nombre de otro.
export const esMiembro = (e: RolYEstado | undefined): boolean =>
  !!e && esRolDeCasa(e.rol) && (cotejada(e) || e.rol !== 'Participante');

// Si una sesión lee por dentro la casa en que está (`dentro`): la del Técnico
// que la visita y la de quien es miembro. Una cuenta sin cotejo no: la abre
// cualquiera con la clave de alta, que no es secreta, y la casa no la cuenta
// como suya.
export const leeLaCasa = (dentro: boolean, puesto: Rol | null, cuenta: RolYEstado | undefined): boolean =>
  dentro && (puesto === 'Técnico' || esMiembro(cuenta));

// Si alguien ha empezado a votar o ha firmado en un comicio de la casa que aún
// no ha concluido. Basta un duelo que no votara: su fila sigue en el libro, y
// el personal del servicio no figura en él.
type ComicioConFase = Pick<Comicio, 'contribuciones' | 'libro'> & { readonly fase: Fase };
export const tieneActividadAbierta = (nombre: string, comicios: readonly ComicioConFase[]): boolean =>
  comicios.some(c => c.fase !== 'Clasificación'
    && (c.contribuciones.some(p => firmanteDe(p) === nombre) || c.libro.some(l => l.tipo !== 'anulado' && l.votante === nombre)));

// Los hechos de un nombramiento, tal como los reúne el servicio.
interface Nombramiento {
  /** Quién nombra (su puesto, o ninguno sin sesión, y su nombre), y si ya
   *  activó su cuenta: sin activarla, el Anfitrión no administra. */
  quienNombra: Rol | null;
  yo: string;
  cuentaActivada: boolean;
  /** Si la casa existe y si es aquella en que está la sesión: la de un
   *  miembro es la suya, y el Técnico solo está en una mientras la visita. */
  existeLaCasa: boolean;
  enLaCasaDeLaSesion: boolean;
  /** A quién: si tiene fila en el censo de esa casa, y su cuenta, si está escrita. */
  nombre: string;
  enElCenso: boolean;
  cuenta: RolYEstado | undefined;
  /** Fuera de esa casa: si es Técnico en otra, y si es miembro de otra
   *  (`esMiembro`). */
  tecnicoEnOtraCasa: boolean;
  miembroDeOtraCasa: boolean;
  /** En esa casa: si ha empezado a votar o ha firmado en alguno de sus comicios
   *  que aún no ha concluido. */
  conActividadAbierta: boolean;
  /** El rol pedido, tal como llega de un desplegable: texto suelto. */
  rol: string;
  /** Si la casa tiene otro Anfitrión, que quedaría relevado, y el motivo del
   *  relevo. Sin motivo (`undefined`), se pregunta solo si cabe, como Permisos
   *  al proponerlo. */
  otroAnfitrion: boolean;
  motivo?: string;
}

// Por qué no cabe un nombramiento. Lo decide el servicio y la pantalla lo dice
// con sus palabras, sin adivinarlo a partir de un «no».
export type MotivoSinNombrar =
  | 'casa-inexistente'     // la casa no existe
  | 'otra-casa'            // quien gobierna una casa nombra solo en la suya
  | 'sin-visita'           // el Técnico nombra solo en la casa que visita
  | 'sin-activar'          // el Anfitrión aún no ha activado su cuenta
  | 'rol-fuera-de-alcance'      // el rol de llegada, fuera del alcance de quien nombra
  | 'propio'               // nadie se nombra a sí mismo
  | 'persona-fuera-de-alcance'  // el rol de partida, fuera de su alcance: un Anfitrión no toca a un Técnico
  | 'sin-relevo'           // una casa no se queda sin Anfitrión: se le releva
  | 'fuera-del-censo'      // la persona no tiene fila en el censo de esa casa
  | 'sin-cotejar'          // un rol de confianza, solo a una cuenta cotejada
  | 'anfitrion-sin-activar' // la anfitrionía, a una cuenta ya activada
  | 'tecnico-sin-activar'  // el puesto de Técnico, a una cuenta ya activada
  | 'miembro-de-otra-casa' // no pasa a Técnico quien tiene cuenta cotejada o un cargo en otra casa
  | 'con-actividad-abierta' // no pasa a Técnico quien vota o firma en un comicio de su casa aún abierto
  | 'del-servicio'         // un cargo de casa, nunca a quien es Técnico en otra
  | 'relevo-sin-motivo'    // relevar al Anfitrión pide un motivo, que lleva el acta
  | 'motivo-largo';        // breve, como el de declinar un alta

// Por qué no cabe un nombramiento, o `null`. El orden (existencia, casa,
// alcance, persona) da el primer motivo por resolver.
export function motivoSinNombrar(n: Nombramiento): MotivoSinNombrar | null {
  // En una casa que no existe no hay a quién nombrar.
  if (!n.existeLaCasa) return 'casa-inexistente';
  // Entre casas solo nombra el personal del servicio: la Dirección, desde fuera
  // de todas; el Técnico, en la que visita, porque sin un soporte en curso no
  // está en ninguna y la visita es lo que la casa ve.
  if (!n.enLaCasaDeLaSesion && esRolDeCasa(n.quienNombra)) return 'otra-casa';
  if (!n.enLaCasaDeLaSesion && n.quienNombra === 'Técnico') return 'sin-visita';
  if (n.quienNombra === 'Anfitrión' && !n.cuentaActivada) return 'sin-activar';
  // El rol de destino ha de estar en el alcance de quien nombra, y la persona
  // también (`rolesQueDaA`).
  if (!esRol(n.rol) || !rolesQueReparte(n.quienNombra).includes(n.rol)) return 'rol-fuera-de-alcance';
  // Nadie se nombra a sí mismo: su rol lo asigna quien está por encima. Dentro
  // de una casa ya lo impide el alcance, pero no a quien es Técnico en una y
  // miembro de otra: de visita en ella, alcanzaría su propia fila.
  if (n.nombre === n.yo) return 'propio';
  const actual = n.cuenta?.rol;
  if (actual && !rolesQueDaA(n.quienNombra, actual).includes(n.rol)) return 'persona-fuera-de-alcance';
  // Una casa no se queda sin Anfitrión: se le releva nombrando a otra persona.
  if (actual === 'Anfitrión' && n.rol !== 'Anfitrión') return 'sin-relevo';
  // Sin fila en el censo, el acta hablaría de alguien que no está en ningún
  // documento.
  if (n.nombre === IDENTIDAD_OLVIDADA || !n.enElCenso) return 'fuera-del-censo';
  // Un rol de confianza solo se da a una cuenta cotejada; el de Participante,
  // siempre. Sin cuenta escrita tampoco está cotejada, como en `censo.ts`.
  if (n.rol !== 'Participante' && !cotejada(n.cuenta)) return 'sin-cotejar';
  // La anfitrionía, además, con la cuenta activada: sin ella no se administra la
  // casa (`comicios.ts`), y el relevo la dejaría sin quien la gobierne hasta que
  // se activara. Solo la del fundador nace sin activar, con el código de quien
  // despliega la casa.
  if (n.rol === 'Anfitrión' && n.cuenta?.estado !== 'VERIFICADA') return 'anfitrion-sin-activar';
  // El Técnico coteja a los fundadores, y nadie avala la identidad de otros sin
  // que conste la suya (`alta.ts`). Una cuenta activada no vuelve a la cola: el
  // Técnico no ejerce nunca sin ella.
  if (n.rol === 'Técnico' && n.cuenta?.estado !== 'VERIFICADA') return 'tecnico-sin-activar';
  // El personal del servicio no tiene voto ni cargo en ninguna casa cliente
  // (`tecnico.md`). No se nombra Técnico a quien es miembro de otra casa
  // (`esMiembro`), porque conservaría allí su cargo o sus votos, que la
  // participación dejaría de contar. En la propia, el rol nuevo sustituye al que
  // tenía, salvo si ha empezado a votar o ha firmado en un comicio sin concluir.
  // Tampoco se da un cargo de casa (Gestor o Anfitrión) a quien es Técnico en
  // otra.
  if (n.rol === 'Técnico' && n.miembroDeOtraCasa) return 'miembro-de-otra-casa';
  if (n.rol === 'Técnico' && n.conActividadAbierta) return 'con-actividad-abierta';
  if (esRolDeCasa(n.rol) && n.rol !== 'Participante' && n.tecnicoEnOtraCasa) return 'del-servicio';
  // Relevar cambia a quien gobierna la casa: el acta dice por qué, con la
  // regla del motivo de declinar un alta.
  if (n.rol === 'Anfitrión' && n.otroAnfitrion && n.motivo !== undefined) {
    const sinMotivo = motivoInadmisible(n.motivo);
    if (sinMotivo) return sinMotivo === 'vacio' ? 'relevo-sin-motivo' : 'motivo-largo';
  }
  return null;
}

// Por qué una sesión no puede firmar, recibir comparaciones ni votar, o null:
// una sola puerta para todos los actos y pantallas. Fuera del censo va antes que
// la activación, que no abriría ninguna sala. El personal del servicio no
// participa en ninguna casa, entre por la puerta que entre.
interface HechosDeLaParticipacion {
  readonly haySesion: boolean;
  readonly puedeParticipar: boolean;      // el puesto de la sesión participa
  readonly delPersonal: boolean;          // quien entra es del servicio
  readonly fueraDelCenso: boolean;        // el censo del comicio no lo incluye
  readonly alta: EstadoDelAlta | null;    // su cuenta en la casa, si la tiene
}
export function motivoSinParticipar(h: HechosDeLaParticipacion): MotivoSinParticipar | null {
  if (!h.haySesion) return 'sin-sesion';
  if (!h.puedeParticipar || h.delPersonal) return 'sin-alcance';
  if (h.fueraDelCenso) return 'fuera-del-censo';
  if (h.alta !== 'VERIFICADA') return 'sin-verificar';
  return null;
}

// La sala que la fase abre a quien participa, o `null`: entonces, el botón de la
// ayuda, la metodología y el manifiesto lleva al Inicio, que explica por qué.
interface HechosDeLaSala {
  readonly motivo: MotivoSinParticipar | null;  // por qué no participa, si es así
  readonly conCodigo: boolean;    // su código espera a que lo escriba
  readonly leeResultados: boolean;  // lee los documentos publicados de su casa
  readonly fase: Fase | null;
  readonly firmada: boolean;      // ya firmó su contribución
  readonly cabeFirma: boolean;    // la sala de publicación aún la admite
  readonly juzga: boolean;        // hay un duelo que servirle
}
export function salaDeLaFase(h: HechosDeLaSala): 'publicar' | 'votar' | 'referentes' | null {
  if (h.motivo && h.motivo !== 'sin-verificar') return null;
  // Los Referentes no piden la cuenta activada, pero sí cotejada: están en
  // Transparencia, que el alta sin cotejar no lee, y su guardián la devolvería a
  // Inicio.
  if (h.fase === 'Clasificación') return h.leeResultados ? 'referentes' : null;
  // Sin activar, solo si ya tiene el código: la sala activa la cuenta.
  if (h.motivo && !h.conCodigo) return null;
  // En los últimos cinco minutos de la Publicación, a quien no ha firmado no se
  // le lleva a una sala que ya no admite firmas, como en el último medio minuto
  // de la Votación no se lleva a la que ya no sirve duelos.
  if (h.fase === 'Publicación') return h.firmada || h.cabeFirma ? 'publicar' : null;
  return h.juzga ? 'votar' : null;
}

// Y el acto que le pide, atajo del Inicio y del perfil, o `null`: firmar,
// también los cambios de lo ya firmado (`sinFirmar`), o juzgar. A quien no
// participa, ninguno: las tarjetas le explican por qué.
export const actoPendiente = (h: Pick<HechosDeLaSala, 'motivo' | 'firmada' | 'cabeFirma' | 'juzga'> & { readonly sinFirmar: boolean }): 'firmar' | 'juzgar' | null =>
  h.motivo ? null : h.cabeFirma && (!h.firmada || h.sinFirmar) ? 'firmar' : h.juzga ? 'juzgar' : null;

// Qué puestos tienen el modo participación: los que gobiernan una casa y votan
// en ella, Gestor y Anfitrión, con Inicio propio y sitio en el comicio. Son los
// mismos que `ROLES_QUE_COTEJAN` (`alta.ts`), pero por otra regla.
export const tieneModoParticipacion = (puesto: Rol | null): boolean => esRolDeCasa(puesto) && puesto !== 'Participante';

// Qué ofrece el modo participación a un Gestor o Anfitrión (`OfertaDelModo`):
// lo mismo que le ofrecería allí su «Ahora». Si no le deja firmar o votar, dice
// por qué, como la sala; con la cuenta sin activar, que ha de activarla.
interface HechosDelModo {
  readonly fueraDelCenso: boolean;
  readonly fase: Fase | null;
  readonly caducados: boolean;      // los documentos ya dejaron de publicarse
  readonly sinVotacion: boolean;    // el techo de votos es cero
  readonly porJuzgar: boolean;      // le quedan comparaciones en la Votación
  readonly juzga: boolean;          // y hay un duelo que servirle
  readonly firmada: boolean;        // ya firmó su contribución
  readonly cabeFirma: boolean;      // la sala de publicación aún la admite
  readonly sinVerificar: boolean;   // su cuenta no está activada
}
export function ofertaDelModo(h: HechosDelModo): OfertaDelModo {
  // Fuera del censo del comicio no se firma ni se vota.
  if (h.fueraDelCenso) return 'fuera-del-censo';
  if (h.fase === 'Clasificación') return h.caducados ? 'nada' : 'consultar';
  if (h.fase === 'Votación') {
    if (h.sinVotacion) return 'sin-votacion';
    if (!h.porJuzgar) return 'todo-juzgado';
    if (!h.juzga) return 'voto-que-no-cabe';
  }
  if (h.fase === 'Publicación' && !h.cabeFirma) return h.firmada ? 'firmada' : 'firma-que-no-cabe';
  if (h.sinVerificar) return 'activar';
  switch (h.fase) {
    case 'Publicación': return h.firmada ? 'editar' : 'firmar';
    case 'Votación': return 'votar';
    default: return 'esperar';
  }
}

// Por qué un Técnico no abre una visita a un comicio (`MotivoSinVisitar`), o
// null: solo el Técnico visita, a un comicio que existe, y la casa ve por qué
// entra. Volver al comicio que ya visita, o pasar a otro de la misma casa, no
// abre otra visita (`seQueda`) y no pide motivo.
interface HechosDeLaVisita {
  readonly puesto: Rol | null;
  readonly existe: boolean;
  readonly seQueda: boolean;
  readonly motivo: string;
}
export function motivoSinVisitar(h: HechosDeLaVisita): MotivoSinVisitar | null {
  if (h.puesto !== 'Técnico') return 'sin-alcance';
  if (!h.existe) return 'comicio-inexistente';
  if (h.seQueda) return null;
  const sinMotivo = motivoInadmisible(h.motivo);
  return sinMotivo === null ? null : sinMotivo === 'vacio' ? 'sin-motivo' : 'motivo-largo';
}
