// Los datos con que arranca la DEMO, y solo los datos: se pueden sustituir sin
// tocar las reglas (`reglas.ts`) ni el cálculo (`nucleo.ts`).
//
// Primero las tablas (socios, contribuciones, votantes); después lo que sale de
// ellas: censo, lista de contribuciones, los dos libros sembrados, los registros
// administrativos y, al final, las cuatro casas y sus seis comicios, cada uno
// entero, como los guarda el servicio.
import {
  huellaDeLaSemilla, hojaDeLaFila, sha256, LARGO_DE_LA_SAL,
  extraccionDelSorteo, bloqueDelSorteo
} from './nucleo.ts';
import { numerarElCenso, numerarLaLista } from './congelacion.ts';
import { censoVivo } from './censo.ts';
import { cuentasDeLaCasa, filasDeLaCasa } from './miembros.ts';
import { dosCifras } from './cifras.ts';
import { crearCalendario, fechaEnZona, fechaMasDias, instanteEnZona } from './calendario.ts';
import type { CalendarioComicio } from './calendario.ts';
import {
  MARCO_POR_DEFECTO, NOMBRE_DEL_PRIMER_COMICIO, cambiosDeConfig, cifrasDeConfig, configAlNacer, describeAmbito, encuentrosEsperados,
} from './reglas.ts';
import { filaDelActa, fraseDelActa } from './actas.ts';
import type { Acta, DatosDelActa } from './actas.ts';
import { citasDelOlvido, registroTrasElOlvido } from './olvido.ts';
import { bomboDe, recuentoHasta, sortearDuelo } from './votacion.ts';
import type { Ambito, Censado, FilaDelLibro, Instante, ConfigDelComicio } from './reglas.ts';
import { AMBITO_TODA_LA_ORGANIZACION, CUENTA_DEMO, FIRMA_DEL_SERVICIO, IDENTIDAD_OLVIDADA } from './tipos.ts';
import { DIRECCION_SERVICIO } from './mensajeria.ts';
import type { Alta, AvisoDeLaCasa, Casa, CasaId, Comicio, ComicioId, Contribucion, Cuenta, GrupoDelDirectorio, Mensaje, Miembro, Parte } from './tipos.ts';

// ---------------------------------------------------------------------------
// El reloj de la siembra, y el calendario de cada comicio.
//
// Las cuatro casas siguen la hora de Madrid y sus comicios tienen las fronteras
// a las 12:00 de esa zona. Cada acto sembrado se mide en ella, no en la del
// dispositivo, así que cae en su fase se abra la DEMO desde donde se abra.
export const HUSO_DE_LA_SIEMBRA = 'Europe/Madrid';

// La DEMO se ancla al día en que se abre: con fechas absolutas caducaría. Cada
// fecha sembrada es un desplazamiento en días desde hoy.
const HOY = fechaEnZona(HUSO_DE_LA_SIEMBRA, Date.now());

// La fecha de hoy más `dias`, en Madrid: se suma sobre la fecha, no sobre
// el instante.
export function fechaSembrada(dias: number): string {
  return fechaMasDias(HOY, dias);
}

// La hora de Madrid en esa fecha, como instante. Ninguna hora sembrada
// cae entre las 02:00 y las 03:00, donde Madrid cambia de hora.
function instanteSembrado(dias: number, hora: string): Instante {
  return instanteDeLaSiembra(fechaSembrada(dias), hora);
}

// Madrid solo cambia de hora entre las 02:00 y las 03:00; antes y después, el
// instante avanza como el reloj. Leer la zona es lo más lento de la siembra,
// que pide cientos de instantes, así que se lee una vez por tramo (a las 00:00
// o a las 12:00) y el resto se cuenta desde ahí. Entre las 02:00 y las 03:00, o
// con la hora mal escrita, se hace la cuenta entera, que dice por qué no vale.
// `escenario` compara las dos, minuto a minuto, en los días en que cambia la hora.
const ANCLAS = new Map<string, number>();

export function instanteDeLaSiembra(fecha: string, hora: string): number {
  const partes = /^(\d{2}):([0-5]\d):([0-5]\d)$/.exec(hora);
  const h = partes ? Number(partes[1]) : NaN;
  if (!partes || h === 2 || h > 23) return instanteEnZona(HUSO_DE_LA_SIEMBRA, fecha, hora);
  const tramo = h < 2 ? 0 : 12;
  const clave = `${fecha} ${tramo}`;
  let ancla = ANCLAS.get(clave);
  if (ancla === undefined) ANCLAS.set(clave, ancla = instanteEnZona(HUSO_DE_LA_SIEMBRA, fecha, `${dosCifras(tramo)}:00:00`));
  return ancla + ((h - tramo) * 3600 + Number(partes[2]) * 60 + Number(partes[3])) * 1000;
}

// El compromiso de un comicio cuyo Registro abre a las 12:00 del día `dias`.
//
// El día de cierre es el de esa fecha y cambia según el día en que se abra la
// DEMO: con uno fijo, a veces no cabrían los 427 votos del Ateneo. Cada casa
// mantiene el mismo día en todos sus comicios.
function calendarioSembrado(dias: number): CalendarioComicio {
  const fecha = fechaSembrada(dias);
  return crearCalendario({ fecha, huso: HUSO_DE_LA_SIEMBRA, diaDeCierre: new Date(fecha + 'T12:00:00Z').getUTCDay() });
}

// Los seis compromisos, por comicio, con el día en que abrió cada Registro.
// Ninguno es múltiplo de siete, así que ninguna frontera cae hoy.
//
//   comicio                           abre   fase hoy        cierra la votación
//   1 Ateneo · Asamblea general        −26   Votación         +2
//   5 Ateneo · Comisión de local       −19   Publicación      +9
//   2 Coral · Repertorio               −17   Publicación     +11
//   6 Coral · Junta de temporada       −10   Verificación    +18
//   3 Club Alpino · Programa           −3    Registro        +25
//   4 Puente Verde · Prioridades       −32   Clasificación    −4
//
// Los dos comicios de una casa abren su Registro con una semana de diferencia,
// y sus fases se cierran el mismo día de la semana.
const CALENDARIOS: Readonly<Record<string, CalendarioComicio>> = Object.freeze({
  '1': calendarioSembrado(-26),
  '2': calendarioSembrado(-17),
  '3': calendarioSembrado(-3),
  '4': calendarioSembrado(-32),
  '5': calendarioSembrado(-19),
  '6': calendarioSembrado(-10)
});

// ---------------------------------------------------------------------------
// Las tablas de las dos casas grandes, el Ateneo y Puente Verde: su censo y sus
// contribuciones. Que cada autor esté en el censo lo comprueba `escenario`.
//
// Con siete contribuciones, la actualización por bloques del §9.1 daría m = 1
// y no se vería. Con 55 contribuciones y 60 participantes, m = 8; en la casa
// vecinal, 21 y 25 dan m = 4.

// Socios del Ateneo de Valdebruma: nombre y vínculo declarado. Los once primeros
// tienen su historia escrita a mano (`historiaDelAteneo`), porque la DEMO los
// nombra (la Anfitriona, la Gestora, el Técnico y las cuentas de entrada). La
// de los demás sale de esta tabla (`restoDelCenso`), y por eso van detrás.
const SOCIOS_ATENEO: [string, string][] = [
  ['Juan Pérez', 'Informática'],
  ['María González', 'Sección de Teatro'],
  ['Carlos Ruiz', 'Administración'],
  ['Lucía Méndez', 'Atención al socio'],
  ['Ana Martínez', 'Contabilidad'],
  ['Pedro Gómez', 'Mantenimiento'],
  ['Miguel Serrano', 'Sistemas'],
  ['Sofía Navarro', 'Comunicación'],
  ['Andrés Ortega', 'Voluntariado'],
  [CUENTA_DEMO, 'General'],
  ['Elena Ríos', 'Biblioteca'],
  ['Rosa Bermejo', 'Biblioteca'],
  ['Tomás Iriarte', 'Archivo'],
  ['Nuria Bastida', 'Sección de Filosofía'],
  ['Ismael Cuadrado', 'Sección de Ciencias'],
  ['Berta Salcedo', 'Sección de Música'],
  ['Aurelio Vega', 'Sección de Teatro'],
  ['Marta Espejo', 'Comunicación'],
  ['Iván Robledo', 'Informática'],
  ['Clara Sandoval', 'Formación'],
  ['Rubén Alcántara', 'Actividades'],
  ['Paula Miravalles', 'Juventud'],
  ['Néstor Quiroga', 'Conserjería'],
  ['Adela Ferrán', 'Secretaría'],
  ['Gonzalo Ribas', 'Tesorería'],
  ['Irene Palomar', 'Prensa'],
  ['Damián Sotelo', 'Voluntariado'],
  ['Bruno Lagares', 'Sección de Historia'],
  ['Silvia Berrocal', 'Sección de Artes Plásticas'],
  ['Ernesto Valdivia', 'Sección de Ciencias'],
  ['Lourdes Cañete', 'Atención al socio'],
  ['Óscar Benavides', 'Mantenimiento'],
  ['Teresa Olmedo', 'Biblioteca'],
  ['Javier Domenech', 'Sección de Filosofía'],
  ['Marina Escudero', 'Formación'],
  ['Alfonso Herrán', 'Archivo'],
  ['Celia Manrique', 'Sección de Música'],
  ['Ramón Tejedor', 'Sección de Teatro'],
  ['Beatriz Anglada', 'Comunicación'],
  ['Julio Cepeda', 'Informática'],
  ['Ángela Ruano', 'Juventud'],
  ['Sergio Maldonado', 'Actividades'],
  ['Pilar Escrivá', 'Secretaría'],
  ['Emilio Zabala', 'Tesorería'],
  ['Rocío Landa', 'Prensa'],
  ['Vicente Aguirre', 'Voluntariado'],
  ['Noelia Prieto', 'Cafetería'],
  ['Héctor Salvatierra', 'Sección de Historia'],
  ['Inés Bravo', 'Sección de Artes Plásticas'],
  ['Fernando Quintana', 'Atención al socio'],
  ['Alicia Verdejo', 'Mantenimiento'],
  ['Guillermo Sáez', 'Biblioteca'],
  ['Mónica Larrea', 'Sección de Filosofía'],
  ['Álvaro Castedo', 'Sección de Ciencias'],
  ['Lidia Fontán', 'Sección de Música'],
  ['Diego Arellano', 'Sección de Teatro'],
  ['Cristina Vilar', 'Comunicación'],
  ['Marcos Ledesma', 'Informática'],
  ['Sara Gallardo', 'Formación'],
  ['Pablo Zurita', 'Actividades'],
  ['Elvira Montseny', 'Juventud'],
  ['Ruth Cebrián', 'Secretaría']
];

// Contribuciones del Ateneo: autor, día, hora de Madrid y texto. El
// identificador es la posición en la lista. Las fechas caen en la Publicación
// (de las 12:00 del día −12 a las 12:00 del −5).
const CONTRIBUCIONES_ATENEO: [string, number, string, string][] = [
  ['Juan Pérez', -11, '09:14:30', 'Propongo que las cuotas sean voluntarias, porque así la organización se sostiene con quien de verdad quiere estar.'],
  ['María González', -10, '18:40:53', 'Deberíamos rotar la presidencia cada 6 meses para evitar la acumulación de poder informal.'],
  ['Carlos Ruiz', -8, '11:05:16', 'Todas las facturas deberían publicarse en la intranet, para que cualquier socio sepa en qué se gasta su cuota.'],
  ['Lucía Méndez', -6, '20:22:39', 'Es necesario implementar un sistema de mentoría para los nuevos socios.'],
  ['Ana Martínez', -10, '12:31:02', 'Las actas de las asambleas deberían resumirse en una página y enviarse por correo.'],
  ['Pedro Gómez', -8, '17:48:25', 'Propongo abrir la biblioteca los sábados por la mañana, con turnos voluntarios.'],
  ['Elena Ríos', -5, '09:05:48', 'Cada socio debería poder proponer una actividad al trimestre, sin filtro previo.'],
  ['Rosa Bermejo', -11, '10:12:11', 'Catalogar el fondo antiguo y publicar el catálogo en abierto, porque solo sabe lo que hay quien lleva veinte años en la casa.'],
  ['Tomás Iriarte', -12, '17:40:34', 'El archivo necesita un plan de digitalización por prioridades, empezando por las actas y los carteles.'],
  ['Nuria Bastida', -12, '12:05:57', 'Recuperar el ciclo de lecturas de los martes, con una obra por trimestre y sin ponente invitado.'],
  ['Ismael Cuadrado', -12, '19:30:20', 'Un taller de estadística para socios, de seis sesiones, pensado para quien no toca un número desde el colegio.'],
  ['Berta Salcedo', -11, '11:18:43', 'Abrir la sala de ensayo a grupos jóvenes del barrio a cambio de un concierto al año en la casa.'],
  ['Aurelio Vega', -11, '18:02:06', 'Programemos teatro leído una vez al mes, que solo pide unas sillas, un texto y una fecha fija.'],
  ['Marta Espejo', -11, '21:15:29', 'Un boletín mensual de una hoja, en vez de los cinco correos sueltos que llegan ahora.'],
  ['Iván Robledo', -11, '09:47:52', 'Cambiar la web por una que se lea bien en el móvil, porque la mitad de los socios entra desde el teléfono.'],
  ['Clara Sandoval', -11, '16:33:15', 'Los cursos deberían reservar una plaza para quien no pueda pagarlos, financiada por la propia matrícula.'],
  ['Rubén Alcántara', -11, '20:58:38', 'Publicar el calendario de actividades con tres meses de antelación, aunque falten detalles.'],
  ['Paula Miravalles', -10, '10:26:01', 'Una cuota joven hasta los treinta años, con los mismos derechos y la mitad del precio.'],
  ['Néstor Quiroga', -10, '13:51:24', 'Ampliar el horario de conserjería hasta las diez, que es cuando terminan casi todas las actividades.'],
  ['Adela Ferrán', -10, '20:09:47', 'Que las convocatorias de asamblea lleguen con quince días y con el orden del día cerrado.'],
  ['Gonzalo Ribas', -10, '09:33:10', 'Pido que el presupuesto se presente por secciones, porque ahora mismo nadie sabe lo que cuesta cada una.'],
  ['Irene Palomar', -10, '17:05:33', 'Un archivo de prensa digital, con lo que se publica sobre la casa, accesible para cualquier socio.'],
  ['Damián Sotelo', -10, '21:44:56', 'Reconocer las horas de voluntariado como descuento en la cuota del año siguiente.'],
  ['Bruno Lagares', -9, '11:02:19', 'Un ciclo sobre la historia del propio Ateneo, con las actas del archivo como material.'],
  ['Silvia Berrocal', -9, '16:20:42', 'Dos exposiciones al año de obra de socios, con convocatoria abierta y jurado rotatorio.'],
  ['Ernesto Valdivia', -9, '19:38:05', 'Organicemos un café científico al mes con una investigadora invitada, una hora de charla y preguntas libres.'],
  ['Lourdes Cañete', -9, '10:41:28', 'Una guía de bienvenida para el socio nuevo, con quién es quién y qué se puede pedir.'],
  ['Óscar Benavides', -9, '15:12:51', 'Arreglar la megafonía del salón de actos antes de programar nada más allí.'],
  ['Teresa Olmedo', -9, '20:27:14', 'Ampliar el préstamo de libros a quince días y permitir renovarlo por internet.'],
  ['Javier Domenech', -8, '09:58:37', 'Me gustaría un seminario de lectura en el que leyéramos cada obra entera, capítulo a capítulo, durante el curso.'],
  ['Marina Escudero', -8, '18:14:00', 'Grabar las conferencias y publicarlas, porque quien trabaja de tarde no puede venir nunca a escucharlas.'],
  ['Alfonso Herrán', -8, '21:03:23', 'Un depósito climatizado para el fondo antiguo, que ahora pasa los inviernos en un sótano húmedo.'],
  ['Celia Manrique', -8, '10:36:46', 'Propongo afinar el piano dos veces al año, porque en cada concierto se nota lo desafinado que está.'],
  ['Ramón Tejedor', -8, '19:22:09', 'Que los grupos de teatro puedan reservar sala con solo dos semanas de antelación.'],
  ['Beatriz Anglada', -8, '21:50:32', 'Pongamos a dos socios al frente de las redes sociales, con un calendario de publicaciones para todo el mes.'],
  ['Julio Cepeda', -7, '09:25:55', 'Hagamos copias de seguridad del archivo digital fuera de la casa, porque todo está en un único disco de secretaría.'],
  ['Ángela Ruano', -7, '17:47:18', 'Un espacio de estudio abierto en épocas de exámenes, aunque sea sin actividades.'],
  ['Sergio Maldonado', -7, '20:31:41', 'Coordinar el calendario con las otras casas del barrio para no solapar actos el mismo día.'],
  ['Pilar Escrivá', -7, '11:09:04', 'Firmar las actas por medios digitales, porque se pierden semanas hasta que coinciden tres personas en la oficina.'],
  ['Emilio Zabala', -7, '16:44:27', 'Publicar la cuenta de resultados en abierto, con las cifras del año anterior al lado.'],
  ['Rocío Landa', -7, '21:18:50', 'Una nota de prensa por cada ciclo, escrita por la sección que lo organiza.'],
  ['Vicente Aguirre', -6, '10:03:13', 'Formar durante media hora a los voluntarios antes de ponerlos a atender el mostrador de la entrada.'],
  ['Noelia Prieto', -6, '15:36:36', 'Pido que la cafetería cierre a las once los días de concierto, cuando sale el público.'],
  ['Héctor Salvatierra', -6, '19:57:59', 'Rescatemos el fondo de folletos y programas de mano, que guarda la memoria de todo lo que se hizo aquí.'],
  ['Inés Bravo', -5, '11:26:22', 'Un taller de grabado con la prensa que lleva diez años parada en el sótano.'],
  ['Fernando Quintana', -6, '17:08:45', 'Un teléfono de atención al socio con horario publicado, aunque sean solo tres tardes.'],
  ['Alicia Verdejo', -6, '20:44:08', 'Revisar la accesibilidad del edificio, porque la entrada lateral lleva dos años sin rampa.'],
  ['Guillermo Sáez', -7, '12:39:31', 'Una sala silenciosa de lectura, sin reuniones ni visitas guiadas cruzándola.'],
  ['Mónica Larrea', -7, '21:52:54', 'Publicar las ponencias en un cuaderno anual, en papel y en abierto.'],
  ['Álvaro Castedo', -7, '09:15:17', 'Un club de lectura científica con un artículo al mes, elegido por votación.'],
  ['Lidia Fontán', -7, '19:33:40', 'Quiero un coro abierto, sin audición previa, donde pueda cantar cualquier socio que tenga ganas.'],
  ['Diego Arellano', -6, '13:47:03', 'Una muestra de teatro breve de socios al final de curso, con entrada libre.'],
  ['Cristina Vilar', -6, '21:29:26', 'Traducir la web al menos a una segunda lengua, porque hay socios que no leen castellano con soltura.'],
  ['Marcos Ledesma', -6, '14:11:49', 'Necesitamos wifi en las salas del primer piso, porque ahora la señal solo llega a la planta baja.'],
  ['Sara Gallardo', -6, '19:04:12', 'Un curso de introducción a la casa para socios nuevos, dos veces al año.']
];

// Vecinos de la Asociación Vecinal Puente Verde. Los siete primeros tienen su
// historia escrita a mano (`historiaDePuenteVerde`), como en el Ateneo. Otro se
// fue antes de fijarse el censo, y solo lo cuenta el registro: enseña qué queda
// de quien ejerce el derecho al olvido.
const VECINOS_PUENTE_VERDE: [string, string][] = [
  ['Elsa Carrión', 'Presidencia'],
  ['Julián Bravo', 'Secretaría'],
  ['Amparo Gil', 'Escalera 4'],
  ['Óscar Peña', 'Escalera 7'],
  ['Berta Lomas', 'Comisión de fiestas'],
  ['Rafael Ortiz', 'Comisión de fiestas'],
  [CUENTA_DEMO, 'Escalera 2'],
  ['Nuria Castaño', 'Escalera 1'],
  ['Tomás Rebollo', 'Escalera 3'],
  ['Marisa Gallego', 'Escalera 5'],
  ['Andrés Villalba', 'Escalera 6'],
  ['Pilar Cordero', 'Escalera 8'],
  ['Emilio Navas', 'Comisión de fiestas'],
  ['Rosa Cifuentes', 'Escalera 2'],
  ['Lucas Bermúdez', 'Escalera 4'],
  ['Carmen Pineda', 'Escalera 9'],
  ['Ignacio Tovar', 'Local de la asociación'],
  ['Sonia Marchena', 'Escalera 1'],
  ['Adrián Quesada', 'Escalera 7'],
  ['Teresa Alonso', 'Escalera 5'],
  ['Ramiro Cuesta', 'Comisión de fiestas'],
  ['Elvira Pardo', 'Escalera 3'],
  ['Nicolás Arroyo', 'Escalera 6'],
  ['Marta Sedano', 'Escalera 8'],
  ['Jorge Villar', 'Escalera 9']
];

// Sus contribuciones, dentro de la fase de Publicación de esa casa (de las 12:00
// del día −18 a las 12:00 del −11) y con su tope de 400 caracteres. Su libro es
// el del ejercicio de la guía de auditoría (`auditoria.md`), que la unitaria
// `verificar` repite: cambiar un texto cambia su hoja, la lista congelada y
// con ella el sorteo entero, y el voto que la guía pone del revés podría dejar
// de mover la clasificación.
const CONTRIBUCIONES_PUENTE_VERDE: [string, number, string, string][] = [
  ['Elsa Carrión', -17, '11:20:30', 'Las fiestas del barrio deberían financiarse con una cuota voluntaria y cuentas publicadas al terminar.'],
  ['Amparo Gil', -17, '18:05:53', 'Pidamos al ayuntamiento un paso de peatones elevado en la salida del colegio.'],
  ['Óscar Peña', -15, '20:30:16', 'El solar de la esquina puede ser huerto vecinal, que ya hay quien lo cuida por su cuenta.'],
  ['Berta Lomas', -14, '09:45:39', 'Propongo turnos de acompañamiento para las vecinas mayores que van solas al centro de salud.'],
  ['Rafael Ortiz', -12, '17:12:02', 'Reservemos el local de la asociación dos tardes por semana para estudiar, sin actividades programadas.'],
  [CUENTA_DEMO, -11, '10:40:25', 'Publiquemos un calendario común de las cesiones del local, para que nadie tenga que preguntar quién lo tiene reservado.'],
  ['Nuria Castaño', -18, '12:15:48', 'Poner contenedores de reciclaje en la esquina de la calle larga, porque los más cercanos están a diez minutos.'],
  ['Tomás Rebollo', -18, '18:40:11', 'Arreglar el alumbrado del callejón, que tiene tres farolas apagadas desde el verano.'],
  ['Marisa Gallego', -17, '11:30:34', 'Una fiesta de bienvenida en septiembre para las familias que llegan nuevas al barrio.'],
  ['Andrés Villalba', -17, '20:05:57', 'Pedir un carril bici que conecte con la estación, que hoy se llega por el arcén.'],
  ['Pilar Cordero', -16, '09:50:20', 'Un banco a la sombra en la parada del autobús, para quienes esperamos veinte minutos de pie.'],
  ['Emilio Navas', -16, '17:25:43', 'Que las cuentas de las fiestas se publiquen en el tablón antes de que acabe el mes.'],
  ['Rosa Cifuentes', -15, '12:10:06', 'Un grupo de acompañamiento escolar por las tardes, con voluntarios del barrio.'],
  ['Lucas Bermúdez', -15, '19:44:29', 'Cerrar la calle del mercado los sábados por la mañana y dejarla para los puestos.'],
  ['Carmen Pineda', -14, '10:32:52', 'Un buzón físico de sugerencias en el portal del local, para quien no usa internet.'],
  ['Ignacio Tovar', -14, '18:15:15', 'Alquilar el local a precio simbólico a talleres del barrio los días que está vacío.'],
  ['Sonia Marchena', -13, '11:48:38', 'Plantar árboles en el tramo sin sombra de la avenida, con riego los dos primeros veranos.'],
  ['Adrián Quesada', -13, '20:20:01', 'Un aparcamiento de bicicletas cubierto junto al centro de salud.'],
  ['Teresa Alonso', -13, '09:35:24', 'Talleres de memoria para los mayores dos mañanas por semana en el local.'],
  ['Ramiro Cuesta', -12, '17:55:47', 'Contratar la megafonía de las fiestas con una empresa del barrio, aunque cueste algo más.'],
  ['Elvira Pardo', -12, '12:40:10', 'Una asamblea al trimestre, con acta publicada, y no solo la anual de diciembre.']
];

// Los miembros que el censo sembrado genera de su tabla, tras los que tienen
// historia propia, con el día de su cotejo:
//   - en el Ateneo, los cincuenta y uno desde el duodécimo, nueve al día desde
//     el −25;
//   - en Puente Verde, los dieciocho desde el octavo, tres al día desde el −31.
// Sus actas, sus cuentas y sus votos salen de aquí.
const restoDelCenso = (tabla: readonly [string, string][], desde: number, primerDia: number, porDia: number) =>
  tabla.slice(desde).map(([nombre, vinculo], i) => ({ nombre, vinculo, i, dia: primerDia + Math.floor(i / porDia) }));
const RESTO_ATENEO = restoDelCenso(SOCIOS_ATENEO, 11, -25, 9);
const RESTO_PUENTE_VERDE = restoDelCenso(VECINOS_PUENTE_VERDE, 7, -31, 3);

// Quién ha votado en el Ateneo y cuántas veces, en orden. Juan Pérez agotó su
// techo (veinte votos) y el resto varía. María González, Elena Ríos, el Técnico
// y la cuenta con que se entra como Participante no han votado.
const VOTANTES_ATENEO: [string, number][] = [
  ['Juan Pérez', 20], ['Carlos Ruiz', 12], ['Lucía Méndez', 9], ['Ana Martínez', 14], ['Pedro Gómez', 11],
  ...RESTO_ATENEO.map(({ nombre, i }) => [nombre, 2 + ((i * 5) % 11)] as [string, number])
];

const VOTANTES_PUENTE_VERDE: [string, number][] = [
  ['Elsa Carrión', 6], ['Julián Bravo', 8], ['Amparo Gil', 5], ['Óscar Peña', 6],
  ['Berta Lomas', 4], ['Rafael Ortiz', 6], [CUENTA_DEMO, 9],
  ...RESTO_PUENTE_VERDE.map(({ nombre, i }) => [nombre, 9 + ((i * 3) % 7)] as [string, number])
];

// Censo, lista de contribuciones y autoría, a partir de las tablas. Quien aún
// espera en la cola no tiene vínculo cotejado: el de la tabla es el que declaró
// al darse de alta, y lo coteja quien emita su código, con su acta (ver
// «Cotejo del vínculo», en `polivoz.service.ts`).
function censoDe(tabla: [string, string][], cuentas: Record<string, CuentaSembrada>): Censado[] {
  return tabla.map(([nombre, vinculo], i) => cuentas[nombre]?.estado === 'PENDIENTE'
    ? { id: i + 1, nombre, vinculo: '', vinculoDeclarado: vinculo }
    : { id: i + 1, nombre, vinculo });
}

// Las sales de lo sembrado (`salNueva`): la de cada contribución, cada fila de
// los libros y cada acta. No salen al azar, por lo mismo que las semillas: lo
// sembrado es siempre lo mismo. Salen de esta clave, que no se publica, y de lo
// que distingue a cada una. No de la semilla sola, que se publica al cierre:
// con ella cualquiera reharía, probando, lo que tachó un olvido, desde la hoja
// que conserva lo anulado. Se leen desde la consola, como las semillas: es el
// mismo límite de la DEMO (README).
const CLAVE_DE_LAS_SALES = 'cc525fbb825dd25641a36e4fc9e845a4bcccca87036c113e7ccf09aa45d42a0e';
const salSembradaDe = (...partes: (string | number)[]): string =>
  sha256([CLAVE_DE_LAS_SALES, ...partes].join(':')).slice(0, LARGO_DE_LA_SAL);

// Una contribución sembrada, vigente: su ordinal, quién la firma, cuándo (el
// día, contado desde hoy, y la hora de Madrid) y qué dice, con su sal y su
// hoja (`hojaDeLaFila`). La sal sale del día contado y no del instante, que se
// mueve con el día en que se abre la DEMO: con él cambiarían cada día las
// hojas, la lista congelada, el número de cada contribución y el reparto del
// libro sembrado (lo comprueba `escenario`).
type ContribucionVigente = Extract<Contribucion, { estado: 'vigente' }>;
const contribucion = (id: string, firmante: string, dia: number, hora: string, texto: string): ContribucionVigente => {
  const sal = salSembradaDe('contribucion', firmante, dia, hora, texto);
  return { id, firmada: instanteSembrado(dia, hora), estado: 'vigente', firmante, texto, sal, hoja: hojaDeLaFila(sal, [firmante, texto]) };
};

function publicacionesDe(tabla: [string, number, string, string][]): ContribucionVigente[] {
  return tabla.map(([firmante, dia, hora, texto], i) => contribucion((i + 1).toString(), firmante, dia, hora, texto));
}

const PUBLICACIONES_ATENEO = publicacionesDe(CONTRIBUCIONES_ATENEO);
const PUBLICACIONES_PUENTE_VERDE = publicacionesDe(CONTRIBUCIONES_PUENTE_VERDE);

// La semilla del sorteo de cada comicio sembrado. Los que nacen en la DEMO la
// sacan al azar (`semillaNueva`); estas se sacaron igual una vez y se dejaron
// escritas, porque la DEMO arranca siempre con el mismo registro. Con otra, la
// asamblea del Ateneo y Prioridades del barrio tendrían otro libro, y las
// huellas, los manuales y las comprobaciones cuentan con este. Como el resto de
// lo que guarda el servicio, se leen desde la consola: es el límite de esta
// DEMO (README).
const SEMILLAS: Record<string, string> = {
  '1': '854579e5591ff18c27f8969a8149f681e8b73b5a68973fe9be7cc2d624ae33b6',
  '2': 'a39c7cd52fa3955c621870a5c22f8909f44b396e3b7488243bba996a9e935218',
  '3': '5cea468a1d876e3b311a249aeb9f9992953cd416f8df5601a8745e438e3fd0fc',
  '4': 'f8019245dba42c57d97f94f67e78f62683af548ac8249a1b4c6e8701efb3472a',
  '5': '95f040bed9666573da2f311e658ee5a308466ab087fcc9bc98b21a00334d03a5',
  '6': 'fff6f82e53172a1ff20393700dd23625f91bfb53f292635c565ffaeea51f8fc7'
};

// Un libro sembrado: sus filas y lo que gastó del flujo de cada votante, por su
// número del censo.
interface LibroSembrado {
  filas: FilaDelLibro[];
  extracciones: Record<string, number>;
}

// Libro de votos sembrado, con el sorteo de la sala (`sortearDuelo`): los pesos
// (F+1)/(C+1) del último bloque cerrado, sin repetir par por votante ni
// arbitrar en causa propia. Las cifras del sorteo salen del censo y de la
// configuración con que el comicio abre su Votación, con las cuentas de la
// congelación. Lo inventado es el resultado de cada duelo: gana la favorita
// según una calidad latente, con sorpresas periódicas.
function generarVotosSembrados(
  publicaciones: { id: string; texto: string; firmante: string; hoja: string }[],
  votantes: [string, number][],     // quién votó y cuántas veces, en el orden en que se sentaron
  ventana: [number, number],        // días de la votación: desde y hasta
  censo: readonly Censado[],        // el que su comicio congela al abrirse la Votación
  config: ConfigDelComicio,         // la de su comicio en ese momento, con su ratio de votos
  semilla: string                   // la de su comicio (`SEMILLAS`)
): LibroSembrado {
  const libro: FilaDelLibro[] = [];
  let emitidos = 0;

  // El bombo en el orden publicado: otro orden daría otros emparejamientos. Con
  // la huella de esa lista, que entra en cada extracción.
  const { orden, lista } = numerarLaLista(publicaciones, semilla);
  const enOrden = orden.map(id => publicaciones.find(p => p.id === id)!);

  // Los encuentros previstos, con la cuenta de la congelación, y la cadencia
  // de los bloques (§9.1) que sale de ellos, la de la sala: con cada voto se
  // sabe qué votos pesan (`bloqueDelSorteo`). Lo rehace la unitaria
  // `verificar`.
  const encuentros = encuentrosEsperados(censo.length, config.votosPorParticipante, orden.length);
  const bloque = (votos: number) => bloqueDelSorteo(orden.length, encuentros, votos);

  // El recuento que pesa (`recuentoHasta`), que solo cambia al cerrarse un
  // bloque: rehacerlo en cada duelo costaría un recorrido del libro por voto.
  let pesan = { corte: 0, recuento: recuentoHasta(libro, 0) };
  const recuentoAl = (votos: number) => {
    const { corte } = bloque(votos);
    if (corte !== pesan.corte) pesan = { corte, recuento: recuentoHasta(libro, corte) };
    return pesan.recuento;
  };

  // El número de cada cual en el censo congelado, que da su flujo del sorteo.
  const numeroDe = new Map(numerarElCenso(censo).map(f => [f.nombre, f.numero]));

  // Calidad latente: decide la favorita. No sigue al identificador, o la
  // clasificación saldría ordenada como la lista.
  const fuerza: Record<string, number> = {};
  for (const id of orden) fuerza[id] = 30 + ((parseInt(id, 10) * 37) % 61);

  // Cada votante se sienta una vez, a una hora razonable, para despachar sus
  // duelos uno tras otro. En las casas sembradas las sentadas no se solapan;
  // con muchos votantes, sí, como en una votación de verdad, y el libro se
  // escribe por orden de hora: cada fila, cuando le toca.
  const [desde, hasta] = ventana;
  const dias = Math.max(1, hasta - desde);
  const porDia = Math.max(1, Math.ceil(Math.max(1, votantes.length) / dias));
  const hueco = Math.floor(840 / porDia);   // el reparto va de las 9:00 a las 23:00
  const sentada = (i: number): number => {
    const dia = desde + Math.floor(i / porDia);
    // Con varios votantes al día, cada uno se mueve dentro de su hueco sin
    // adelantar al siguiente.
    const minutos = porDia === 1
      ? 540 + ((i * 293 + 41) % 840)
      : 540 + (i % porDia) * hueco + ((i * 37 + 13) % Math.max(1, Math.floor(hueco / 2)));
    return instanteSembrado(dia, `${dosCifras(Math.floor(minutos / 60))}:${dosCifras(minutos % 60)}:${dosCifras((i * 17 + 11) % 60)}`);
  };

  // El flujo del sorteo de cada votante, el del servicio, por su número del
  // censo: arranca en su primera extracción y deja el contador donde lo
  // encontrará si sigue votando.
  const extracciones: Record<string, number> = {};

  // Una sentada abierta: quién, cuántos duelos le quedan por despachar y el
  // que tiene servido, con la hora de su voto. Lo que ya se le sirvió está en
  // sus filas (`suyas`): el sorteo las mira a ellas (`paresServidosA`), sin
  // recorrer el libro entero en cada duelo.
  interface Sentada {
    votante: string; cuantos: number; indice: number; inicio: number;
    transcurrido: number;             // milisegundos desde el inicio, acumulados duelo a duelo
    k: number;                        // los duelos ya votados
    bombo: string[]; suyas: FilaDelLibro[]; azar: () => number;
    servido: { duelo: number; ganadora: string; tardanza: number } | null;
  }
  const abrir = (indice: number): Sentada => {
    const [votante, cuantos] = votantes[indice];
    const numero = numeroDe.get(votante);
    if (!numero) throw new Error(`La siembra hace votar a ${votante}, que no está en el censo congelado`);
    // Quien firmó no juzga la suya, como en la sala: tiene menos parejas.
    return { votante, cuantos, indice, inicio: sentada(indice), transcurrido: 0, k: 0, servido: null, suyas: [],
      bombo: bomboDe(votante, enOrden).map(p => p.id),
      azar: () => extraccionDelSorteo(semilla, lista, numero, extracciones[numero] = (extracciones[numero] ?? 0) + 1) };
  };
  // La hora de lo próximo de una sentada: su voto, si tiene un duelo servido, o
  // el siguiente duelo.
  const proxima = (s: Sentada) => s.inicio + s.transcurrido + (s.servido?.tardanza ?? 0);

  // Sirve el duelo de la sala, con los votos de los bloques ya cerrados. Si no
  // le queda ningún par sin juzgar, la sentada se levanta (`false`).
  const servir = (s: Sentada): boolean => {
    if (s.k >= s.cuantos) return false;
    const par = sortearDuelo(s.votante, s.suyas, s.bombo, recuentoAl(emitidos), s.azar);
    if (!par) return false;
    const a = s.bombo[par[0]], b = s.bombo[par[1]];

    // Gana la favorita, salvo sorpresas periódicas.
    const sorpresa = emitidos % 7 === 3;
    const favorita = fuerza[a] >= fuerza[b] ? a : b;
    const ganadora = sorpresa ? (favorita === a ? b : a) : favorita;

    // El emparejamiento se anota en el orden en que se enseñó, antes de haber
    // ganador: si no, ganaría siempre el de la izquierda. El duelo es el
    // ordinal de esta fila, su sitio en el libro, que el voto hereda.
    const duelo = libro.length + 1;
    const fila: FilaDelLibro = { n: duelo, duelo, votante: s.votante, fechada: proxima(s), tipo: 'emparejamiento', contendientes: [a, b],
      sal: salSembradaDe(semilla, duelo) };
    libro.push(fila);
    s.suyas.push(fila);

    // Tiempo de decisión: nunca menos de los treinta segundos de la sala (lo
    // comprueba `escenario`); uno de cada nueve tarda de uno a dos minutos.
    // Fijo, no al azar, para que las huellas no cambien al recargar.
    const lenta = emitidos % 9 === 4;
    s.servido = { duelo, ganadora, tardanza: (lenta ? 60 + (emitidos * 13) % 61 : 30 + (emitidos * 7) % 26) * 1000 };
    return true;
  };

  // Anota el voto del duelo servido. El siguiente duelo empieza de cinco a
  // veinticinco segundos después, siempre tras él.
  const votar = (s: Sentada) => {
    const { duelo, ganadora, tardanza } = s.servido!;
    const n = libro.length + 1;
    libro.push({ n, duelo, votante: s.votante, fechada: proxima(s), tipo: 'voto', gana: ganadora, sal: salSembradaDe(semilla, n) });
    emitidos++;
    s.transcurrido += tardanza + (5 + ((s.k * 13 + s.indice * 7) % 21)) * 1000;
    s.k++;
    s.servido = null;
  };

  // Lo que antes toca: lo próximo de una sentada abierta o la siguiente que se
  // abre; a la misma hora, la que ya estaba abierta, y entre dos abiertas, la
  // que se abrió antes.
  const abiertas: Sentada[] = [];
  for (let siguiente = 0; siguiente < votantes.length || abiertas.length;) {
    let cual = -1;
    for (let i = 0; i < abiertas.length; i++) if (cual < 0 || proxima(abiertas[i]) < proxima(abiertas[cual])) cual = i;
    if (siguiente < votantes.length && (cual < 0 || sentada(siguiente) < proxima(abiertas[cual]))) {
      const s = abrir(siguiente++);
      if (servir(s)) abiertas.push(s);
      continue;
    }
    const s = abiertas[cual];
    if (s.servido) votar(s);
    else if (!servir(s)) abiertas.splice(cual, 1);
  }

  return { filas: libro, extracciones };
}

// Comicio en curso del Ateneo de Valdebruma: 55 contribuciones y 427 votos
// emitidos desde el día siguiente a la apertura de la votación.
//
// De sus 56 votantes, 53 firmaron y tienen 1431 emparejamientos ajenos; los
// otros tres, los 1485 del comicio.
function generarVotosAteneo(): LibroSembrado {
  return generarVotosSembrados(
    PUBLICACIONES_ATENEO,
    VOTANTES_ATENEO,
    // La votación abrió a las 12:00 del día −5: sentadas desde el día siguiente
    // hasta ayer, catorce por día.
    [-4, 0],
    // Su censo es la casa entera, y vota con los topes de nacer: con 55
    // contribuciones, cada participante tiene la ratio entera.
    censoAlVotar('1'),
    CONFIG_AL_NACER,
    SEMILLAS['1']
  );
}

// Comicio ya concluido de la Asociación Vecinal Puente Verde: 21 contribuciones
// y su votación entera, dentro de un plazo ya vencido.
//
// Quien firmó compara las veinte ajenas; quien no, las veintiuna.
function generarVotosPuenteVerde(): LibroSembrado {
  return generarVotosSembrados(
    PUBLICACIONES_PUENTE_VERDE,
    VOTANTES_PUENTE_VERDE,
    // Votación de las 12:00 del día −11 a las 12:00 del −4.
    [-10, -5],
    // La casa entera, con la ratio ceñida que su registro fijó.
    censoAlVotar('4'),
    CONFIG_CENIDA,
    SEMILLAS['4']
  );
}

// Los enunciados sembrados, a los que responden sus contribuciones, para
// enseñar lo que cabe en uno: tres preguntas, un encargo en la comisión y un
// tema en la junta. El Programa de salidas, aún en Registro, no tiene: el tema
// es libre hasta que su Anfitrión fije uno.
const ENUNCIADOS: Record<string, string> = {
  '1': '¿Qué debería cambiar el Ateneo en el próximo curso?',
  '2': '¿Qué cambiarías de la Coral para la temporada que viene?',
  '4': '¿Qué debería resolver primero la asociación en el barrio?',
  '5': 'Propón una mejora para el local o para sus servicios.',
  '6': 'Los viajes y los conciertos de la próxima temporada.'
};

// La historia de una casa, acta a acta, como la escribiría el servicio: es su
// registro, que guarda cada acta una vez. Las de la casa (altas, cotejos,
// códigos, nombramientos, convocatorias…) las lee el registro de todos sus
// comicios, también el de uno convocado después (`actasDelComicio`). Las del
// comicio (su nombre, su enunciado, su configuración, su ámbito, su calendario
// y su semilla) dicen de cuál son.
//
// Nadie firma un acto que la aplicación le negaría:
//   - el alta, solo en un Registro de la casa;
//   - el código, a quien ya está en el censo, por su alta o por fundar la casa,
//     y lo emite quien tiene el rol por un acta anterior;
//   - el nombramiento, a quien ya tiene su código;
//   - desplegar, la Dirección o un Técnico ya nombrado.
//
// Un acta sembrada: día relativo, hora de Madrid, quién la firma y qué dice.
type ActaSembrada = [number, string, string, DatosDelActa];

// El registro de una casa a partir de su historia, numerado por hora; a igual
// hora, por orden de la tabla. Cada acta, con su sal (`salSembradaDe`).
function registro(historia: ActaSembrada[], casa: string): Acta[] {
  return trasElOlvido(historia
    .map(([dia, hora, firma, datos]) => ({ ...datos, fechada: instanteSembrado(dia, hora), firma }))
    .sort((a, b) => a.fechada - b.fechada)
    .map((e, i) => ({ ...e, n: i + 1, sal: salSembradaDe('acta', casa, i + 1) })), casa);
}

// La historia que acaba con el olvido de alguien, como la deja el servicio
// (`#escribirElOlvido`): sin su nombre, y con el acta del olvido citando las
// que cambia. Las sales que estrenan tampoco salen al azar.
function trasElOlvido(historia: Acta[], casa: string): Acta[] {
  const antes = historia.slice(0, -1), olvido = historia[historia.length - 1];
  if (olvido.tipo !== 'olvido') return historia;
  const filaDe = (a: Acta) => filaDelActa(a, fraseDelActa(a, { comicio: '' as ComicioId, compromiso: '' }));
  const quedan = registroTrasElOlvido(antes, olvido.firma, [], filaDe)
    .map(a => a.hoja ? { ...a, sal: salSembradaDe('olvido', casa, a.n) } : a);
  return [...quedan, { ...olvido, firma: IDENTIDAD_OLVIDADA, actas: citasDelOlvido(antes, quedan, a => a.n, filaDe) }];
}

// Con qué configuración nace un comicio con el marco de fábrica, la misma regla
// que el servicio (`configAlNacer`). Los que la cambian lo dicen en su registro.
const CONFIG_AL_NACER: ConfigDelComicio = configAlNacer(MARCO_POR_DEFECTO);

// La de los comicios con menos votos y contribuciones más cortas.
const CONFIG_CENIDA: ConfigDelComicio = { ...CONFIG_AL_NACER, votosPorParticipante: 15, maxCaracteres: 400 };

// Las tres actas con que nace un comicio, como en `#nacerComicio`: su
// calendario, el compromiso de su semilla (`SEMILLAS`), con su huella, que
// firma el servicio, y la configuración con que nace.
const alNacer = (comicio: string, dia: number, hora: string, quien: string): ActaSembrada[] => [
  [dia, hora, quien, { tipo: 'calendario', comicio: comicio as ComicioId }],
  [dia, hora, FIRMA_DEL_SERVICIO, { tipo: 'semilla', comicio: comicio as ComicioId, huella: huellaDeLaSemilla(SEMILLAS[comicio]) }],
  [dia, hora, quien, { tipo: 'configuracion-al-nacer', comicio: comicio as ComicioId, cifras: cifrasDeConfig(CONFIG_AL_NACER) }]
];

// Desplegar una casa, como `desplegar`: en el mismo instante nace con su
// «Primer comicio», y quien despliega coteja al fundador, le emite su código y
// fija el calendario y la configuración; la semilla la compromete el servicio.
const despliegue = (comicio: string, dia: number, hora: string, quien: string, casa: string,
  fundador: string, vinculo: string): ActaSembrada[] => [
  [dia, hora, quien, { tipo: 'despliegue', casa, fundador }],
  [dia, hora, quien, { tipo: 'cotejo', sujeto: fundador, vinculo }],
  [dia, hora, quien, { tipo: 'codigo', sujeto: fundador }],
  ...alNacer(comicio, dia, hora, quien)
];

// Un comicio que nace en una casa ya desplegada escribe sus cinco actas en el
// mismo instante, como `convocarComicio`. La primera es de la casa. Nace para
// toda la organización, como desde Configuración, y su ámbito se declara
// después.
const convocatoria = (comicio: string, dia: number, hora: string, quien: string, nombre: string): ActaSembrada[] => [
  [dia, hora, quien, { tipo: 'convocatoria', nombre }],
  [dia, hora, quien, { tipo: 'ambito', comicio: comicio as ComicioId, descripcion: describeAmbito(AMBITO_TODA_LA_ORGANIZACION) }],
  ...alNacer(comicio, dia, hora, quien)
];

// El primer comicio de una casa toma su nombre al renombrarse.
const renombre = (comicio: string, dia: number, hora: string, quien: string, nombre: string): ActaSembrada =>
  [dia, hora, quien, { tipo: 'nombre-del-comicio', comicio: comicio as ComicioId, antes: NOMBRE_DEL_PRIMER_COMICIO, ahora: nombre }];

// El enunciado que fija su Anfitriona antes de abrirse la Publicación, el mismo
// con que se siembra el comicio (`ENUNCIADOS`).
const enunciado = (comicio: string, dia: number, hora: string, quien: string): ActaSembrada =>
  [dia, hora, quien, { tipo: 'enunciado', comicio: comicio as ComicioId, texto: ENUNCIADOS[comicio] }];

// El ajuste de la configuración, con las cifras que cambian.
const ajuste = (comicio: string, dia: number, hora: string, quien: string, config: ConfigDelComicio): ActaSembrada =>
  [dia, hora, quien, { tipo: 'configuracion', comicio: comicio as ComicioId, cambios: cambiosDeConfig(CONFIG_AL_NACER, config) }];

const alta = (dia: number, hora: string, nombre: string): ActaSembrada => [dia, hora, nombre, { tipo: 'alta' }];

// El código que coteja a la vez el vínculo declarado en el alta, como
// `emitirCodigo`: primero el cotejo y después el código.
const codigo = (dia: number, hora: string, quien: string, nombre: string, vinculo: string): ActaSembrada[] => [
  [dia, hora, quien, { tipo: 'cotejo', sujeto: nombre, vinculo }],
  [dia, hora, quien, { tipo: 'codigo', sujeto: nombre }]
];

const activa = (dia: number, hora: string, nombre: string): ActaSembrada => [dia, hora, nombre, { tipo: 'activacion' }];

// Una hora del día a partir de sus minutos.
const horaDe = (minutos: number, segundos: number) =>
  `${dosCifras(Math.floor(minutos / 60))}:${dosCifras(minutos % 60)}:${dosCifras(segundos)}`;

// El vínculo de una persona, según la tabla de su casa.
const vinculoEn = (tabla: [string, string][], nombre: string) => tabla.find(([n]) => n === nombre)?.[1] ?? '';

// El ámbito de la comisión del Ateneo. Los demás comicios son de toda la casa.
const AMBITO_DE_LA_COMISION: Ambito = {
  vinculos: ['Mantenimiento', 'Informática', 'Biblioteca', 'Atención al socio'], incluidos: [], excluidos: []
};

// El Ateneo de Valdebruma. La Dirección lo despliega tres días antes del
// Registro de la asamblea (de las 12:00 del día −26 a las 12:00 del −19), con
// el calendario fijado. Abierto el Registro, la Gestora se da de alta y la
// Anfitriona la coteja y la nombra. El Técnico también se da de alta: lo coteja
// la Gestora, y la Dirección lo nombra antes de que él despliegue la Coral. El
// cotejo es de la casa y cabe en cualquier fase: no espera a la Verificación.
const SOCIO = (nombre: string) => vinculoEn(SOCIOS_ATENEO, nombre);

function historiaDelAteneo(): ActaSembrada[] {
  const historia: ActaSembrada[] = [
    ...despliegue('1', -29, '09:00:00', DIRECCION_SERVICIO, 'Ateneo de Valdebruma', 'Lucía Méndez', SOCIO('Lucía Méndez')),
    activa(-29, '10:05:37', 'Lucía Méndez'),
    renombre('1', -29, '10:20:00', 'Lucía Méndez', 'Asamblea general'),
    enunciado('1', -29, '10:26:00', 'Lucía Méndez'),
    alta(-26, '12:31:08', 'María González'),
    ...codigo(-26, '12:40:03', 'Lucía Méndez', 'María González', SOCIO('María González')),
    activa(-26, '12:44:51', 'María González'),
    [-26, '12:46:20', 'Lucía Méndez', { tipo: 'cargo', sujeto: 'María González', rol: 'Gestor' }],
    alta(-26, '13:02:40', 'Miguel Serrano'),
    ...codigo(-26, '13:30:00', 'María González', 'Miguel Serrano', SOCIO('Miguel Serrano')),
    activa(-26, '14:12:40', 'Miguel Serrano'),
    [-26, '14:20:15', DIRECCION_SERVICIO, { tipo: 'cargo', sujeto: 'Miguel Serrano', rol: 'Técnico' }],
    alta(-26, '15:05:12', 'Juan Pérez'),
    alta(-26, '16:40:31', 'Carlos Ruiz'),
    alta(-26, '17:52:20', 'Ana Martínez'),
    ...codigo(-25, '09:15:44', 'María González', 'Juan Pérez', SOCIO('Juan Pérez')),
    ...codigo(-25, '10:12:31', 'María González', 'Ana Martínez', SOCIO('Ana Martínez')),
    alta(-25, '12:47:03', 'Elena Ríos'),
    activa(-25, '17:22:05', 'Juan Pérez'),
    activa(-25, '18:30:47', 'Ana Martínez'),
    ...codigo(-24, '09:03:12', 'María González', 'Carlos Ruiz', SOCIO('Carlos Ruiz')),
    ...codigo(-24, '09:22:18', 'María González', 'Elena Ríos', SOCIO('Elena Ríos')),
    // La cuenta de la sesión de Participante, dentro del Registro, como exige
    // `accesoParticipante`. El código llega en Verificación.
    alta(-24, '10:15:00', CUENTA_DEMO),
    activa(-24, '11:47:56', 'Carlos Ruiz'),
    activa(-24, '14:07:33', 'Elena Ríos'),
    alta(-23, '20:11:45', 'Pedro Gómez'),
    ...codigo(-22, '09:41:09', 'María González', 'Pedro Gómez', SOCIO('Pedro Gómez')),
    activa(-22, '13:05:52', 'Pedro Gómez'),
    // La comisión nace en la casa para toda la organización y con la
    // configuración de nacer, y la Anfitriona le declara enseguida su ámbito y
    // ciñe sus cifras.
    ...convocatoria('5', -21, '12:00:00', 'Lucía Méndez', 'Comisión de local y servicios'),
    [-21, '12:05:00', 'Lucía Méndez', { tipo: 'ambito', comicio: '5' as ComicioId, nombre: 'Comisión de local y servicios',
      descripcion: describeAmbito(AMBITO_DE_LA_COMISION) }],
    ajuste('5', -21, '12:10:00', 'Lucía Méndez', CONFIG_CENIDA),
    enunciado('5', -21, '12:14:00', 'Lucía Méndez'),
    ...codigo(-17, '10:21:30', 'María González', CUENTA_DEMO, SOCIO(CUENTA_DEMO)),
    // Las dos altas que esperan en la cola, en el Registro de la comisión.
    alta(-15, '19:40:00', 'Sofía Navarro'),
    alta(-14, '21:05:00', 'Andrés Ortega')
  ];
  // Los cincuenta y un socios restantes, generados de la tabla del censo: el
  // alta, una tarde del Registro; el código de la Gestora, la mañana siguiente,
  // y la activación, esa misma tarde.
  RESTO_ATENEO.forEach(({ nombre, vinculo, i, dia }) => {
    historia.push(alta(dia - 1, horaDe(19 * 60 + ((i * 37) % 240), (i * 13) % 60), nombre));
    historia.push(...codigo(dia, horaDe(9 * 60 + ((i * 71) % 300), (i * 29) % 60), 'María González', nombre, vinculo));
    historia.push(activa(dia, horaDe(15 * 60 + ((i * 113) % 420), (i * 47) % 60), nombre));
  });
  return historia;
}

const HISTORIA_DEL_ATENEO = historiaDelAteneo();

// La Coral de Torrecierzo. La despliega el Técnico, ya nombrado; su Gestor se da de
// alta al abrir el Registro del repertorio (de las 12:00 del día −17 a las
// 12:00 del −10), y las dos altas de la cola, en el de la junta (de las 12:00
// del −10 a las 12:00 del −3).
const CORISTAS: [string, string][] = [
  ['Rosa Iglesias', 'Dirección musical'], ['Tomás Vela', 'Secretaría'], ['Nuria Cano', 'Cuerda de sopranos'],
  ['Ismael Prat', 'Cuerda de bajos'], [CUENTA_DEMO, 'General'], ['Berta Nogal', 'Cuerda de contraltos'],
  ['Aurelio Fresneda', 'Dirección musical']
];
const CORISTA = (nombre: string) => vinculoEn(CORISTAS, nombre);
const HISTORIA_DE_LA_CORAL: ActaSembrada[] = [
  ...despliegue('2', -20, '09:12:00', 'Miguel Serrano', 'Coral de Torrecierzo', 'Rosa Iglesias', CORISTA('Rosa Iglesias')),
  activa(-20, '18:05:00', 'Rosa Iglesias'),
  renombre('2', -20, '18:20:00', 'Rosa Iglesias', 'Repertorio de temporada'),
  enunciado('2', -20, '18:27:00', 'Rosa Iglesias'),
  alta(-17, '12:48:00', 'Tomás Vela'),
  ...codigo(-17, '13:20:00', 'Rosa Iglesias', 'Tomás Vela', CORISTA('Tomás Vela')),
  activa(-17, '13:52:00', 'Tomás Vela'),
  [-17, '14:03:00', 'Rosa Iglesias', { tipo: 'cargo', sujeto: 'Tomás Vela', rol: 'Gestor' }],
  alta(-17, '18:30:00', 'Nuria Cano'),
  ...codigo(-16, '10:20:00', 'Tomás Vela', 'Nuria Cano', CORISTA('Nuria Cano')),
  activa(-16, '17:45:00', 'Nuria Cano'),
  alta(-15, '20:10:00', 'Ismael Prat'),
  ...codigo(-14, '12:30:00', 'Tomás Vela', 'Ismael Prat', CORISTA('Ismael Prat')),
  activa(-14, '19:02:00', 'Ismael Prat'),
  alta(-12, '10:15:00', CUENTA_DEMO),
  ...convocatoria('6', -12, '11:00:00', 'Rosa Iglesias', 'Junta de temporada'),
  ajuste('6', -12, '11:20:00', 'Rosa Iglesias', CONFIG_CENIDA),
  enunciado('6', -12, '11:24:00', 'Rosa Iglesias'),
  ...codigo(-8, '10:26:00', 'Tomás Vela', CUENTA_DEMO, CORISTA(CUENTA_DEMO)),
  // Las dos altas que esperan en la cola: `crearCuenta` escribe siempre su
  // acta, antes de que nadie las coteje.
  alta(-6, '19:14:00', 'Berta Nogal'),
  alta(-4, '21:37:00', 'Aurelio Fresneda')
];

// El Club Alpino Brezalta, en su primer Registro (desde las 12:00 del día −3):
// la Gestora se da de alta en cuanto abre.
const ALPINISTAS: [string, string][] = [['Marcos Belda', 'Refugio y rutas'], ['Irene Sanz', 'Secretaría']];
const ALPINISTA = (nombre: string) => vinculoEn(ALPINISTAS, nombre);
const HISTORIA_DEL_CLUB_ALPINO: ActaSembrada[] = [
  ...despliegue('3', -5, '08:40:00', 'Miguel Serrano', 'Club Alpino Brezalta', 'Marcos Belda', ALPINISTA('Marcos Belda')),
  activa(-5, '16:30:00', 'Marcos Belda'),
  renombre('3', -5, '16:45:00', 'Marcos Belda', 'Programa de salidas'),
  alta(-3, '12:25:00', 'Irene Sanz'),
  ...codigo(-3, '13:10:00', 'Marcos Belda', 'Irene Sanz', ALPINISTA('Irene Sanz')),
  activa(-3, '13:48:00', 'Irene Sanz'),
  [-3, '14:25:00', 'Marcos Belda', { tipo: 'cargo', sujeto: 'Irene Sanz', rol: 'Gestor' }]
];

// La Asociación Vecinal Puente Verde. La despliega la Dirección tres días antes
// del Registro (de las 12:00 del día −32 a las 12:00 del −25), cuando aún no hay
// Técnico; la Anfitriona ciñe la configuración antes de abrirlo, coteja al
// Gestor y él, a los veintitrés restantes y a quien se fue después.
const VECINO = (nombre: string) => vinculoEn(VECINOS_PUENTE_VERDE, nombre);

function historiaDePuenteVerde(resto = RESTO_PUENTE_VERDE): ActaSembrada[] {
  const historia: ActaSembrada[] = [
    ...despliegue('4', -35, '10:05:23', DIRECCION_SERVICIO, 'Asociación Vecinal Puente Verde', 'Elsa Carrión', VECINO('Elsa Carrión')),
    activa(-35, '17:26:09', 'Elsa Carrión'),
    renombre('4', -35, '17:40:12', 'Elsa Carrión', 'Prioridades del barrio'),
    enunciado('4', -35, '17:46:31', 'Elsa Carrión'),
    ajuste('4', -34, '09:12:30', 'Elsa Carrión', CONFIG_CENIDA),
    alta(-32, '12:21:47', 'Julián Bravo'),
    ...codigo(-32, '16:34:18', 'Elsa Carrión', 'Julián Bravo', VECINO('Julián Bravo')),
    activa(-32, '18:07:55', 'Julián Bravo'),
    [-32, '18:22:41', 'Elsa Carrión', { tipo: 'cargo', sujeto: 'Julián Bravo', rol: 'Gestor' }],
    alta(-32, '20:41:05', 'Amparo Gil'),
    alta(-31, '12:05:39', 'Óscar Peña'),
    alta(-31, '18:02:14', CUENTA_DEMO),
    alta(-31, '21:30:10', 'Berta Lomas'),
    alta(-30, '22:14:55', 'Rafael Ortiz'),
    ...codigo(-30, '09:18:44', 'Julián Bravo', 'Amparo Gil', VECINO('Amparo Gil')),
    activa(-30, '19:33:17', 'Amparo Gil'),
    ...codigo(-29, '10:52:36', 'Julián Bravo', 'Óscar Peña', VECINO('Óscar Peña')),
    ...codigo(-29, '11:24:51', 'Julián Bravo', 'Berta Lomas', VECINO('Berta Lomas')),
    activa(-29, '16:07:02', 'Óscar Peña'),
    activa(-28, '08:56:29', 'Berta Lomas'),
    ...codigo(-28, '12:15:07', 'Julián Bravo', 'Rafael Ortiz', VECINO('Rafael Ortiz')),
    ...codigo(-28, '18:30:48', 'Julián Bravo', CUENTA_DEMO, VECINO(CUENTA_DEMO)),
    activa(-28, '20:41:33', 'Rafael Ortiz'),
    activa(-27, '09:11:26', CUENTA_DEMO),
    // Quien ejerció el olvido, con el nombre que se tacha.
    alta(-31, '18:20:40', 'Eloy Barrientos'),
    ...codigo(-29, '11:41:05', 'Julián Bravo', 'Eloy Barrientos', 'Escalera 6'),
    activa(-29, '17:44:12', 'Eloy Barrientos'),
    [-13, '17:25:30', 'Eloy Barrientos', { tipo: 'olvido', numeros: {}, filas: {} }]
  ];
  resto.forEach(({ nombre, vinculo, i, dia }) => {
    historia.push(alta(dia - 1, horaDe(19 * 60 + ((i * 41) % 240), (i * 19) % 60), nombre));
    historia.push(...codigo(dia, horaDe(9 * 60 + ((i * 83) % 300), (i * 31) % 60), 'Julián Bravo', nombre, vinculo));
    historia.push(activa(dia, horaDe(15 * 60 + ((i * 127) % 420), (i * 53) % 60), nombre));
  });
  return historia;
}

const HISTORIA_DE_PUENTE_VERDE = historiaDePuenteVerde();

// ---------------------------------------------------------------------------
// Con qué arrancan las cuatro casas y sus seis comicios, cada uno entero: la
// casa, con su censo, sus cuentas y su registro; el comicio, con su
// calendario, su configuración, sus contribuciones y su libro.

// Una cuenta activada: su rol y quién cotejó su alta. La hora, la de su acta
// (`conLaHoraDeSuActa`).
const cuentaActivada = (rol: Cuenta['rol'], cotejadaPor: string): CuentaSembrada => ({ rol, estado: 'VERIFICADA', cotejadaPor });

// Cuentas del Ateneo: las que tienen actividad están activadas; las pendientes
// son altas sin actividad que esperan cotejo.
const CUENTAS_ATENEO: Record<string, CuentaSembrada> = {
  'Juan Pérez': cuentaActivada('Participante', 'María González'),
  'María González': cuentaActivada('Gestor', 'Lucía Méndez'),
  'Carlos Ruiz': cuentaActivada('Participante', 'María González'),
  'Lucía Méndez': cuentaActivada('Anfitrión', DIRECCION_SERVICIO),
  'Ana Martínez': cuentaActivada('Participante', 'María González'),
  'Pedro Gómez': cuentaActivada('Participante', 'María González'),
  'Miguel Serrano': cuentaActivada('Técnico', 'María González'),
  'Sofía Navarro': { rol: 'Participante', estado: 'PENDIENTE' },
  'Andrés Ortega': { rol: 'Participante', estado: 'PENDIENTE' },
  // La cuenta de la sesión de Participante: dada de alta en el Registro, con
  // código emitido y sin activar. Retomarla no inscribe a nadie a mitad de
  // comicio.
  [CUENTA_DEMO]: { rol: 'Participante', estado: 'CODIGO_EMITIDO', codigo: '123456', emitidoPor: 'María González' },
  'Elena Ríos': cuentaActivada('Participante', 'María González'),
  // Los cincuenta y un socios restantes, cotejados por la Gestora entre el día
  // −25 y el −20, generados de la tabla del censo.
  ...Object.fromEntries(RESTO_ATENEO.map(({ nombre }) => [nombre, cuentaActivada('Participante', 'María González')]))
};

// Lo que la siembra escribe de cada cuenta: su rol, su estado y quién firmó el
// paso que la dejó así. No cuándo: es la hora de su acta, que está en el
// registro de su casa y se toma de él (`conLaHoraDeSuActa`). Si se escribiera
// también aquí, la cola y el registro podrían contar dos historias.
type SinHora<T> = T extends unknown ? Omit<T, 'emitido' | 'activada' | 'declinada' | 'codigoAnulado'> : never;
type CuentaSembrada = SinHora<Cuenta>;

// El alta de `nombre` con la hora del acta que la dejó así: su última
// activación, o el último código que se le emitió. Lo sembrado no lleva otros
// pasos con hora. Sin su acta no hay historia que contar: la siembra no arranca.
function conLaHoraDeSuActa(nombre: string, alta: SinHora<Alta>, actas: Acta[]): Alta {
  const ultima = (es: (a: Acta) => boolean): Instante => {
    const acta = actas.filter(es).at(-1);
    if (!acta) throw new Error(`La siembra no trae el acta del alta de ${nombre} (${alta.estado}).`);
    return acta.fechada;
  };
  switch (alta.estado) {
    case 'VERIFICADA': return { ...alta, activada: ultima(a => a.tipo === 'activacion' && a.firma === nombre) };
    case 'CODIGO_EMITIDO': return { ...alta, emitido: ultima(a => a.tipo === 'codigo' && a.sujeto === nombre) };
    case 'PENDIENTE': return alta;
    case 'RECHAZADA': return { ...alta, declinada: ultima(a => a.tipo === 'declinacion' && a.sujeto === nombre) };
  }
}

// Los miembros de una casa sembrada: cada fila de su censo, con su cuenta. Las
// tablas van aparte, la del censo y la de las cuentas, porque así se leen; lo
// que se guarda de cada cual es una sola cosa (`Miembro`).
const miembros = (censo: Censado[], cuentas: Record<string, CuentaSembrada>, actas: Acta[]): Miembro[] =>
  censo.map(({ id, nombre, vinculo, vinculoDeclarado }) => {
    const { rol, ...alta } = cuentas[nombre];
    return { id, nombre, vinculo, ...(vinculoDeclarado === undefined ? {} : { vinculoDeclarado }), rol,
      alta: conLaHoraDeSuActa(nombre, alta as SinHora<Alta>, actas) };
  });

// Los avisos sembrados de cada casa (`AvisoDeLaCasa`), los de su Anfitriona,
// en el orden en que los publicó: sin la hora real de su escritura, porque son
// su historia, y el Inicio los da por leídos. El Club Alpino no ha publicado
// ninguno.
type AvisoSembrado = [number, string, string, string | null, boolean, string];
const avisosDe = (avisos: AvisoSembrado[]): AvisoDeLaCasa[] =>
  avisos.map(([dia, hora, firma, comicio, referentes, cuerpo], i) =>
    ({ id: `a${i + 1}`, firma, enviado: instanteSembrado(dia, hora), cuerpo, comicio: comicio as ComicioId | null, referentes }));
const AVISOS: Record<string, AvisoDeLaCasa[]> = {
  '1': avisosDe([
    [-21, '12:20:00', 'Lucía Méndez', '5', false, 'Queda convocada la Comisión de local y servicios, para quienes lleváis '
      + 'mantenimiento, informática, biblioteca o atención al socio. Si ya tenéis cuenta en el Ateneo, os sirve la misma.'],
    [-5, '12:30:00', 'Lucía Méndez', '1', false, 'Ya está abierta la votación de la asamblea, y se cierra dentro de una semana, a '
      + 'mediodía. Cada duelo pide treinta segundos de lectura, y los votos se publicarán al cierre, porque aquí el voto es público. Si '
      + 'aún no habéis activado la cuenta, hacedlo desde vuestro Inicio con el código que os dio María.']
  ]),
  '2': avisosDe([
    [-3, '12:15:00', 'Rosa Iglesias', '2', false, 'Hola, coristas. Ya podéis firmar vuestra propuesta para el repertorio, una por '
      + 'persona, y la sala estará abierta una semana. Contad qué obra, qué día o qué ensayo cambiaríais, que así se compara mejor.'],
    [-2, '21:00:00', 'Rosa Iglesias', null, false, 'En el próximo ensayo cotejaremos a quienes acaban de darse de alta. Si conocéis a '
      + 'alguien, pedidle que traiga un documento que le identifique, porque estos avisos aún no le llegan. Sin cotejo no entrará en el '
      + 'censo, que se fija al abrirse cada votación.']
  ]),
  '4': avisosDe([
    [-3, '19:00:00', 'Elsa Carrión', '4', true, 'Gracias a quienes votasteis. La junta verá los referentes en su próxima reunión, y '
      + 'os contaremos en este tablón qué hacemos con cada uno. De lo que dependa de la asociación daremos una fecha y quién se '
      + 'encarga. Lo del ayuntamiento lo pediremos por escrito y publicaremos lo que conteste.']
  ])
};

// El correo sembrado (`Mensaje`): unas conversaciones del Ateneo, para que el
// buzón de quien entra en la DEMO no se abra vacío. La Anfitriona pregunta al
// Técnico cómo convocar la comisión, y él le contesta; la Gestora escribe a
// Juan Bonito Bueno al darle su código; y un socio le pregunta por la clave de
// alta, y ella le contesta. Cada mensaje es uno que el servicio habría
// admitido (lo comprueba `escenario`) y, como los avisos, es la historia de la
// casa: va sin la hora real de escritura, y el buzón lo da por leído. Se
// escribe en el orden de sus horas y se guarda como lo guarda el servicio, lo
// último primero.
type MensajeSembrado = [string, number, string, Parte, Parte, GrupoDelDirectorio, string, string?];
const miembro = (nombre: string): Parte => ({ miembro: nombre });
const personal = (nombre: string): Parte => ({ personal: nombre });
const correoDe = (mensajes: MensajeSembrado[]): Mensaje[] =>
  mensajes.map(([id, dia, hora, de, para, grupo, cuerpo, respondeA]): Mensaje =>
    ({ id, de, para, grupo, cuerpo, enviado: instanteSembrado(dia, hora), ...(respondeA === undefined ? {} : { respondeA }) })).reverse();
const CORREO: Record<string, Mensaje[]> = {
  '1': correoDe([
    ['c1', -22, '18:05:00', miembro('Lucía Méndez'), personal('Miguel Serrano'), 'tecnicos', 'Miguel, queremos convocar una comisión '
      + 'para quienes llevan el local y los servicios del Ateneo. ¿Tiene que desplegarla el servicio, como la asamblea, o la convoco yo?'],
    ['c2', -22, '19:30:00', personal('Miguel Serrano'), miembro('Lucía Méndez'), 'tecnicos', 'Esa la convocas tú, Lucía. Está en '
      + 'Configuración, en «Convocar otro comicio». El servicio solo deja puesto el primero, el de la asamblea. Las cuentas valen para '
      + 'toda la casa, así que nadie se da de alta otra vez. Cuando la tengas creada, entra en ella y marca en su ámbito quién la '
      + 'forma, antes de que se abra su Publicación.', 'c1'],
    ['c3', -17, '10:24:00', miembro('María González'), miembro(CUENTA_DEMO), 'participantes', 'Hola, Juan. Por si se te olvida, te '
      + 'acabo de dar en mano tu código personal, de seis cifras. Escríbelo en tu Inicio cuanto antes, que sin activar la cuenta no se '
      + 'firma ni se vota. Si no te funciona, me lo dices.'],
    ['c4', -15, '10:12:00', miembro('Juan Pérez'), miembro('María González'), 'gestores', '¡Hola, María! Mi hija también es socia del '
      + 'Ateneo. ¿Le vale la clave de alta que me diste a mí, o necesita una suya?'],
    ['c5', -15, '13:40:00', miembro('María González'), miembro('Juan Pérez'), 'gestores', 'Le vale la misma, que la clave de alta es '
      + 'para toda la casa. Que cree su cuenta con ella y pase a verme una tarde con un documento, y le doy en mano su código personal.', 'c4']
  ])
};

// Una casa sembrada, con lo que cada una lleva de suyo: nadie la visita, su
// correo es el sembrado, sus avisos son los de su Anfitriona y su registro es
// su historia.
const casa = (id: string, nombre: string, claveDeAlta: string, historia: ActaSembrada[], tabla: [string, string][],
  cuentas: Record<string, CuentaSembrada>): Casa => {
  const actas = registro(historia, id);
  return { id: id as CasaId, nombre, claveDeAlta, miembros: miembros(censoDe(tabla, cuentas), cuentas, actas), visita: null, correo: CORREO[id] ?? [],
    avisos: AVISOS[id] ?? [], registro: actas };
};

// Las cuentas de Puente Verde: su Anfitriona, su Gestor, los cinco vecinos con
// historia propia y, cotejados por el Gestor, los restantes (los dieciocho de
// la siembra, entre el día −31 y el −26).
const cuentasDePuenteVerde = (resto = RESTO_PUENTE_VERDE): Record<string, CuentaSembrada> => ({
  'Elsa Carrión': cuentaActivada('Anfitrión', DIRECCION_SERVICIO),
  'Julián Bravo': cuentaActivada('Gestor', 'Elsa Carrión'),
  'Amparo Gil': cuentaActivada('Participante', 'Julián Bravo'),
  'Óscar Peña': cuentaActivada('Participante', 'Julián Bravo'),
  'Berta Lomas': cuentaActivada('Participante', 'Julián Bravo'),
  'Rafael Ortiz': cuentaActivada('Participante', 'Julián Bravo'),
  // La cuenta activada con que se visita esta casa.
  [CUENTA_DEMO]: cuentaActivada('Participante', 'Julián Bravo'),
  ...Object.fromEntries(resto.map(({ nombre }) => [nombre, cuentaActivada('Participante', 'Julián Bravo')]))
});

// Las cuatro casas clientes del servicio.
export const CASAS: Record<CasaId, Casa> = Object.fromEntries([
  casa('1', 'Ateneo de Valdebruma', 'K7MQ4R', HISTORIA_DEL_ATENEO, SOCIOS_ATENEO, CUENTAS_ATENEO),
  casa('2', 'Coral de Torrecierzo', 'T9BXN2', HISTORIA_DE_LA_CORAL, CORISTAS, {
    'Rosa Iglesias': cuentaActivada('Anfitrión', 'Miguel Serrano'),
    'Tomás Vela': cuentaActivada('Gestor', 'Rosa Iglesias'),
    'Nuria Cano': cuentaActivada('Participante', 'Tomás Vela'),
    'Ismael Prat': cuentaActivada('Participante', 'Tomás Vela'),
    [CUENTA_DEMO]: { rol: 'Participante', estado: 'CODIGO_EMITIDO', codigo: '123456', emitidoPor: 'Tomás Vela' },
    // Dos altas en la cola, para enseñar la Verificación: una legítima y otra
    // de alguien a quien nadie tiene por socio.
    'Berta Nogal': { rol: 'Participante', estado: 'PENDIENTE' },
    'Aurelio Fresneda': { rol: 'Participante', estado: 'PENDIENTE' }
  }),
  casa('3', 'Club Alpino Brezalta', 'H4PDW6', HISTORIA_DEL_CLUB_ALPINO, ALPINISTAS, {
    'Marcos Belda': cuentaActivada('Anfitrión', 'Miguel Serrano'),
    'Irene Sanz': cuentaActivada('Gestor', 'Marcos Belda')
  }),
  casa('4', 'Asociación Vecinal Puente Verde', 'Z3FGK8', HISTORIA_DE_PUENTE_VERDE, VECINOS_PUENTE_VERDE, cuentasDePuenteVerde())
].map(c => [c.id, c]));

// El censo que congela al abrirse la Votación un comicio que alcanza a toda la
// casa, como lo congelará el servicio (`congelar`): sus cuentas cotejadas
// (`censoVivo`), no las que esperan en la cola. De él salen el número con que
// sortea cada votante y los encuentros previstos.
function censoAlVotar(casa: string): Censado[] {
  const miembros = CASAS[casa as CasaId].miembros;
  return censoVivo(filasDeLaCasa(miembros), cuentasDeLaCasa(miembros), AMBITO_TODA_LA_ORGANIZACION);
}

// Los libros se generan una vez, al cargar el módulo: de la misma cuenta salen
// sus filas y lo que gastó cada votante de su flujo.
export const SEMBRADO_ATENEO = generarVotosAteneo();
export const SEMBRADO_PUENTE_VERDE = generarVotosPuenteVerde();

// Un comicio sembrado: nace a la hora del acta de su calendario, la misma del
// despliegue de su casa o de su convocatoria, en la fase que diga ese
// calendario (`CALENDARIOS`), y con lo que cada uno lleve de suyo. Sin salas de
// publicación abiertas ni sellos: nadie ha entrado aún. Su registro se lee del
// de su casa, y de ahí, la hora en que nace.
interface ComicioSembrado {
  casa: string;
  nombre: string;
  enunciado?: string;            // el que fija su registro; sin él, tema libre
  config?: ConfigDelComicio;     // la de nacer, si el registro no la cambia
  ambito?: Ambito;               // toda la casa, si no se dice
  contribuciones?: Contribucion[];
  libro?: LibroSembrado;
}

function comicio(id: string, c: ComicioSembrado): Comicio {
  return {
    id: id as ComicioId, casa: c.casa as CasaId, nombre: c.nombre, enunciado: c.enunciado ?? '',
    convocado: CASAS[c.casa as CasaId].registro.find(a => a.tipo === 'calendario' && a.comicio === id)!.fechada,
    calendario: CALENDARIOS[id],
    config: { ...(c.config ?? CONFIG_AL_NACER) },
    ambito: c.ambito ?? AMBITO_TODA_LA_ORGANIZACION,
    salasDeFirma: {},
    contribuciones: c.contribuciones ?? [],
    libro: c.libro?.filas ?? [],
    semilla: SEMILLAS[id],
    // Extracciones consumidas del flujo de cada votante, contadas desde la
    // primera: quien rehaga el libro debe llegar aquí.
    extracciones: c.libro?.extracciones ?? {},
    // Lo que publican su Votación y su cierre lo escribe el servicio al
    // arrancar, con el día en que arranca (`alDia`).
    congelacion: null, cierre: null
  };
}

// Los seis comicios, en fases distintas para enseñar el ciclo entero. El Ateneo
// y la Coral llevan dos a la vez: comparten cuentas y cada uno congela su
// censo.
export const COMICIOS: Record<ComicioId, Comicio> = Object.fromEntries([
  // La asamblea del Ateneo, siempre en Votación: con los topes de nacer, que su
  // registro no cambia.
  comicio('1', { casa: '1', nombre: 'Asamblea general', enunciado: ENUNCIADOS['1'],
    contribuciones: PUBLICACIONES_ATENEO, libro: SEMBRADO_ATENEO }),
  // Coral de Torrecierzo: Publicación. La sala abrió a las 12:00 del día −3: la
  // primera firma llega esa tarde.
  comicio('2', { casa: '2', nombre: 'Repertorio de temporada', enunciado: ENUNCIADOS['2'], contribuciones: [
    contribucion('1', 'Rosa Iglesias', -3, '19:40:00', 'Deberíamos ensayar los martes, porque el sábado agota a quienes también trabajan el fin de semana.'),
    contribucion('2', 'Tomás Vela', -2, '18:12:00', 'Propongo abrir el repertorio a canciones en otras lenguas peninsulares.'),
    contribucion('3', 'Nuria Cano', -1, '20:05:00', 'Grabar los ensayos y compartirlos ayudaría a quienes se incorporan a mitad de temporada.')
  ] }),
  // Club Alpino Brezalta: Registro.
  comicio('3', { casa: '3', nombre: 'Programa de salidas' }),
  // Asociación Vecinal Puente Verde: Clasificación. La votación cerró a las
  // 12:00 del día −4.
  comicio('4', { casa: '4', nombre: 'Prioridades del barrio', enunciado: ENUNCIADOS['4'], config: CONFIG_CENIDA,
    contribuciones: PUBLICACIONES_PUENTE_VERDE, libro: SEMBRADO_PUENTE_VERDE }),
  // Segundo comicio del Ateneo de Valdebruma: la comisión de local y servicios,
  // en Publicación. Solo cuatro vínculos: Juan Bonito Bueno («General») está en
  // el censo de la asamblea y no en este. Su sala abrió a las 12:00 del día −5,
  // cuando la de la asamblea cerraba. Su registro nace con lo que la casa firmó
  // hasta su convocatoria: quien está en su censo tiene en él su alta, su
  // cotejo, su código y su activación.
  comicio('5', { casa: '1', nombre: 'Comisión de local y servicios', enunciado: ENUNCIADOS['5'], config: CONFIG_CENIDA,
    ambito: AMBITO_DE_LA_COMISION, contribuciones: [
      contribucion('1', 'Elena Ríos', -4, '11:30:00', 'Cambiemos el horario de la sala de lectura y abramos a las ocho, antes de que la gente entre a trabajar.'),
      contribucion('2', 'Pedro Gómez', -2, '17:50:00', 'El sótano necesita un deshumidificador antes que pintura, porque si no volveremos a pintarlo cada dos años.')
    ] }),
  // Segundo comicio de la Coral de Torrecierzo: Verificación. El Registro cerró a
  // las 12:00 del día −3, y el cotejo sigue hasta que se sella el censo. El
  // cierre del Registro no lleva acta: lo decide el calendario. Las dos altas
  // en cola sí la llevan, porque `crearCuenta` la escribe siempre, y
  // también el código emitido con la junta ya convocada.
  comicio('6', { casa: '2', nombre: 'Junta de temporada', enunciado: ENUNCIADOS['6'], config: CONFIG_CENIDA })
].map(c => [c.id, c]));

// ---------------------------------------------------------------------------
// Puente Verde a la escala del diseño, que reconoce el derecho a auditar un
// comicio «con cómputo doméstico» (§9.1); los sembrados son de decenas. Es la
// misma casa con su comicio concluido, crecida hasta `personas` vecinos: firman
// las `contribuciones` primeras (las de la siembra y, por orden, quien aún no
// firmó) y votan hasta sumar `votos`, cada cual hasta su techo, en sentadas
// que se solapan. No se siembra: lo fabrica la unitaria del verificador, que
// audita así mil contribuciones y veinte mil votos.
export function puenteVerdeAEscala(personas: number, contribuciones: number, votos: number): { casa: Casa; comicio: Comicio } {
  const tabla: [string, string][] = [...VECINOS_PUENTE_VERDE, ...Array.from(
    { length: Math.max(0, personas - VECINOS_PUENTE_VERDE.length) },
    (_, i): [string, string] => [`Vecina ${VECINOS_PUENTE_VERDE.length + i + 1}`, `Escalera ${(i % 9) + 1}`])];
  // Cotejados como los de la siembra, desde el octavo, en cinco días.
  const resto = restoDelCenso(tabla, 7, -31, Math.ceil((tabla.length - 7) / 5));
  const grande = casa('4', 'Asociación Vecinal Puente Verde', 'Z3FGK8', historiaDePuenteVerde(resto), tabla,
    cuentasDePuenteVerde(resto));

  // Las nuevas, a lo largo de su Publicación (del día −17 al −12, de 10:00 a
  // 20:00), cada una con su tramo de calle.
  const firmaron = new Set(CONTRIBUCIONES_PUENTE_VERDE.map(([firmante]) => firmante));
  const nuevas = tabla.map(([nombre]) => nombre).filter(nombre => !firmaron.has(nombre))
    .slice(0, Math.max(0, contribuciones - CONTRIBUCIONES_PUENTE_VERDE.length))
    .map((firmante, i): [string, number, string, string] => [firmante, -17 + (i % 6), horaDe(600 + ((i * 7) % 600), (i * 13) % 60),
      `Que el tramo ${i + 1} de la calle tenga un banco a la sombra y una papelera junto a la parada.`]);
  const publicaciones = publicacionesDe([...CONTRIBUCIONES_PUENTE_VERDE, ...nuevas]).slice(0, contribuciones);

  const votantes: [string, number][] = [];
  for (let i = 0, quedan = votos; i < tabla.length && quedan > 0; i++) {
    const cuantos = Math.min(CONFIG_CENIDA.votosPorParticipante, quedan);
    votantes.push([tabla[i][0], cuantos]);
    quedan -= cuantos;
  }
  const censo = censoVivo(filasDeLaCasa(grande.miembros), cuentasDeLaCasa(grande.miembros), AMBITO_TODA_LA_ORGANIZACION);
  const libro = generarVotosSembrados(publicaciones, votantes, [-10, -5], censo, CONFIG_CENIDA, SEMILLAS['4']);
  return { casa: grande, comicio: comicio('4', { casa: '4', nombre: 'Prioridades del barrio', enunciado: ENUNCIADOS['4'],
    config: CONFIG_CENIDA, contribuciones: publicaciones, libro }) };
}
