// El comicio de ejemplo de la sala de Transparencia, para los documentos que aún
// no tocan: sin él, en la Votación se vería una de las cuatro tablas, y antes,
// ninguna. No sale del comicio que se mira, no lleva huella ni se descarga.
//
// Estas 219 filas salieron de ejecutar una vez el mecanismo (`sortearPar` con
// (F+1)/(C+1), bloques de m = 6 votos, sin la propia ni pares repetidos) y se
// congelaron: muestran el efecto Mateo, puntuaciones apretadas y un empate en el
// corte del cuarto.
//
// Los nombres llevan dos apellidos que son adjetivos, como «Juan Bonito Bueno»
// (`CUENTA_DEMO`), para que no parezcan un censo real. El número de cada uno es
// el que le daría el servicio (`numerarElCenso`). `nucleo` comprueba que
// ninguno está en la DEMO y que los números salen así.
//
// Sin Angular, como el núcleo y el reglamento, para cargarse en Node: aquí se
// cuenta, y la puntuación (`nucleo.ts`) la aplica quien pinta. Lo derivado se
// calcula del libro: si cambia un ganador de los 219 votos, el resto se mueve
// solo.
import type { Votos } from '../../services/reglas.ts';

interface FilaMuestraParticipante {
  id: number;
  nombre: string;
  /** Vínculo cotejado, por un Gestor o el Anfitrión. */
  vinculo: string;
}

interface FilaMuestraContribucion {
  id: number;
  /** Número del censo de quien firma (barajado), distinto del de la
   *  contribución (barajado de la lista). */
  autor: number;
  texto: string;
}

interface FilaMuestraComparacion {
  n: number;
  /** Hora en UTC, sin la «Z»: la pone quien la pinta. */
  cuando: string;
  /** Contendientes en el orden en que se enseñaron (a cara o cruz). */
  contendientes: [number, number];
  gana: number;
  /** El número del censo de quien votó. */
  votante: number;
}

/** Techo de votos por participante, común a todo el censo y sin obligación de
 *  agotarlo. */
export const MUESTRA_RATIO = 8;

export const MUESTRA_PARTICIPANTES: FilaMuestraParticipante[] = [
  { id: 1, nombre: 'Quiteria Sobria Parca', vinculo: 'Contabilidad' },
  { id: 2, nombre: 'Ada Bonito Claro', vinculo: 'Coordinación' },
  { id: 3, nombre: 'Olivia Grata Callada', vinculo: 'Biblioteca' },
  { id: 4, nombre: 'Quirós Diligente Entero', vinculo: 'Senderismo' },
  { id: 5, nombre: 'Nadia Recto Firme', vinculo: 'Formación' },
  { id: 6, nombre: 'Elisa Prudente Atento', vinculo: 'Biblioteca' },
  { id: 7, nombre: 'Olga Constante Sobrio', vinculo: 'Secretaría' },
  { id: 8, nombre: 'Pablo Puntual Certero', vinculo: 'Actividades' },
  { id: 9, nombre: 'Yago Parco Sobrio', vinculo: 'Local y obras' },
  { id: 10, nombre: 'Ximena Cauto Sereno', vinculo: 'Contabilidad' },
  { id: 11, nombre: 'Marta Clara Buena', vinculo: 'Coordinación' },
  { id: 12, nombre: 'Sara Pulcra Atenta', vinculo: 'Senderismo' },
  { id: 13, nombre: 'Irene Llano Templado', vinculo: 'Grupo de teatro' },
  { id: 14, nombre: 'Abel Lozano Templado', vinculo: 'Grupo de teatro' },
  { id: 15, nombre: 'Zoe Certera Clara', vinculo: 'Redes' },
  { id: 16, nombre: 'Tania Cortés Grato', vinculo: 'Biblioteca' },
  { id: 17, nombre: 'Delia Atenta Cabal', vinculo: 'Formación' },
  { id: 18, nombre: 'Bruno Alegre Bueno', vinculo: 'Talleres' },
  { id: 19, nombre: 'Saúl Tenaz Íntegro', vinculo: 'Talleres' },
  { id: 20, nombre: 'Emilia Justa Recta', vinculo: 'Junta directiva' },
  { id: 21, nombre: 'Gema Leal Sincera', vinculo: 'Senderismo' },
  { id: 22, nombre: 'Julia Serena Amable', vinculo: 'Secretaría' },
  { id: 23, nombre: 'Cosme Jovial Risueño', vinculo: 'Coro' },
  { id: 24, nombre: 'Félix Cabal Honrado', vinculo: 'Actividades' },
  { id: 25, nombre: 'Ulises Callado Ufano', vinculo: 'Voluntariado' },
  { id: 26, nombre: 'Rita Formal Pulcro', vinculo: 'Comunicación' },
  { id: 27, nombre: 'Berta Gentil Cortés', vinculo: 'Acogida' },
  { id: 28, nombre: 'Jaime Sensato Honrado', vinculo: 'Local y obras' },
  { id: 29, nombre: 'Hugo Justo Noble', vinculo: 'Talleres' },
  { id: 30, nombre: 'Celia Sereno Amable', vinculo: 'Comunicación' },
  { id: 31, nombre: 'Pelayo Noble Justo', vinculo: 'Voluntariado' },
  { id: 32, nombre: 'Leo Bonito Cierto', vinculo: 'Redes' },
  { id: 33, nombre: 'Vera Sencillo Llano', vinculo: 'Coordinación' },
  { id: 34, nombre: 'Íker Modesto Llano', vinculo: 'Talleres' },
  { id: 35, nombre: 'Darío Cordial Sincero', vinculo: 'Tesorería' },
  { id: 36, nombre: 'Rodrigo Cierto Formal', vinculo: 'Coro' },
  { id: 37, nombre: 'Nilo Firme Constante', vinculo: 'Local y obras' },
  { id: 38, nombre: 'Gala Franco Leal', vinculo: 'Junta directiva' },
  { id: 39, nombre: 'Laura Paciente Risueño', vinculo: 'Acogida' },
  { id: 40, nombre: 'Mateo Afable Cabal', vinculo: 'Coro' },
  { id: 41, nombre: 'Fabián Discreto Modesto', vinculo: 'Voluntariado' }
];

export const MUESTRA_CONTRIBUCIONES: FilaMuestraContribucion[] = [
  { id: 1, autor: 7, texto: 'Publicar el acta de cada junta en la misma semana, para que quien faltó pueda opinar antes de la siguiente.' },
  { id: 2, autor: 11, texto: 'Pido retrasar los talleres de las seis y media a las siete, que es la hora a la que se llega desde el trabajo.' },
  { id: 3, autor: 13, texto: 'Dediquemos la primera media hora de cada junta a los asuntos que traiga quien casi nunca toma la palabra.' },
  { id: 4, autor: 1, texto: 'Sugiero dejar un solo canal para los avisos, porque con tres nadie sabe en cuál salió cada aviso.' },
  { id: 5, autor: 20, texto: 'Que las cuentas se publiquen cada trimestre con el detalle de cada partida, además del total anual de la asamblea.' },
  { id: 6, autor: 27, texto: 'Reservemos la sala pequeña dos tardes al mes para quien quiera montar algo por su cuenta, sin pasar por la junta.' },
  { id: 7, autor: 8, texto: 'Anunciar con cada actividad el mínimo de personas que necesita, para que no se cancele a última hora.' },
  { id: 8, autor: 31, texto: 'Un armario cerrado para el material del taller, con una llave en la secretaría y otra en manos de quien lo coordine.' },
  { id: 9, autor: 29, texto: 'Cerrar el calendario de cada trimestre antes de que empiece, porque publicarlo en la segunda semana deja gente fuera.' },
  { id: 10, autor: 39, texto: 'Pido que las convocatorias digan cuánto durará la junta, para que cada cual pueda organizarse la tarde.' },
  { id: 11, autor: 23, texto: 'Turnar entre quienes forman la junta la moderación de cada reunión, que ahora recae siempre en quien más habla.' },
  { id: 12, autor: 4, texto: 'Una lista visible del material que se presta, con el nombre de quien lo guarda.' },
  { id: 13, autor: 35, texto: 'Sugiero abrir un sábado por la mañana al mes, para quienes trabajan a turnos y nunca pueden venir entre semana.' },
  { id: 14, autor: 22, texto: 'Revisemos ya las cuotas, que llevan seis años iguales mientras los gastos no han dejado de subir.' },
  { id: 15, autor: 14, texto: 'Un fondo pequeño para que quien organiza una actividad no tenga que adelantar el dinero de su bolsillo.' },
  { id: 16, autor: 36, texto: 'Propongo grabar el audio de las juntas y guardarlo tres meses, por si alguien discute lo que dice el acta.' },
  { id: 17, autor: 25, texto: 'Señalizar bien la entrada desde la calle, que quien viene por primera vez suele dar vueltas a la manzana.' },
  { id: 18, autor: 32, texto: 'Que el grupo de teatro y el coro dejen de ensayar a la misma hora en salas contiguas.' },
  { id: 19, autor: 3, texto: 'Una hoja de bienvenida de una sola cara, con lo que hay, cuándo y a quién preguntar.' },
  { id: 20, autor: 6, texto: 'Que las decisiones de la junta se publiquen con el voto de cada miembro, para entender por qué salieron así.' },
  { id: 21, autor: 16, texto: 'Repartamos las llaves entre más gente, porque ahora la actividad de cuarenta personas depende de que dos puedan ir.' },
  { id: 22, autor: 10, texto: 'Revisar la lista de correo, que conserva bajas de hace años y le faltan altas que nunca se apuntaron.' },
  { id: 23, autor: 24, texto: 'Un tablón en la entrada, además del digital, para quien no mira el móvil.' },
  { id: 24, autor: 28, texto: 'Pido repetir los talleres de iniciación dos veces al año, para que quien llega en noviembre no espere doce meses.' },
  { id: 25, autor: 12, texto: 'Pidamos presupuesto a tres sitios antes de cualquier gasto grande, como ya se hace algunas veces.' },
  { id: 26, autor: 33, texto: 'Que se anote quién se ofrece a cada tarea y quién la hizo al final, para ver si son siempre las mismas personas.' },
  { id: 27, autor: 19, texto: 'Sugiero un rincón con las actas y las cuentas impresas de los dos últimos años, para quien no entra en la web.' },
  { id: 28, autor: 5, texto: 'Probar cada actividad nueva durante una temporada antes de fijarla en el calendario.' },
  { id: 29, autor: 38, texto: 'Un protocolo breve para cuando alguien se pasa de la raya, que no dependa de quién esté delante ese día.' },
  { id: 30, autor: 17, texto: 'Terminar de adaptar el local, porque la rampa ya está y el baño sigue sin poder usarse en silla de ruedas.' },
  { id: 31, autor: 26, texto: 'Propongo que nadie ocupe el mismo puesto de la junta más de dos años seguidos.' },
  { id: 32, autor: 15, texto: 'Dejemos una tarde a la semana sin nada programado, para que la gente coincida y salgan ideas.' },
  { id: 33, autor: 18, texto: 'Que las cuentas separen el gasto del local del de las actividades, que ahora aparecen sumados en una sola partida.' },
  { id: 34, autor: 30, texto: 'Publicar cuánta gente va a cada actividad, para decidir con datos cuáles se mantienen.' },
  { id: 35, autor: 9, texto: 'Avisemos de las obras con dos semanas de margen, que la última dejó a tres grupos sin sala.' },
  { id: 36, autor: 37, texto: 'Una persona encargada de contestar el correo de la asociación en menos de una semana.' },
  { id: 37, autor: 2, texto: 'Propongo que cada asamblea empiece por un repaso de lo acordado en la anterior y de lo que se ha cumplido.' }
];

// El libro: 219 votos, dos por renglón, en el orden en que se emitieron. De
// cada uno, la hora, los dos contendientes, cuál gana y quién vota. Los nombres
// de los campos se ponen después: en cada voto pesarían más que los datos.
const LIBRO: [string, number, number, number, number][] = [
  ['2026-03-09T17:13:28',  3, 13,  3, 25], ['2026-03-09T17:27:32', 29, 37, 37, 13],
  ['2026-03-09T17:38:32', 20, 25, 20,  3], ['2026-03-09T17:48:32', 30,  4,  4,  9],
  ['2026-03-09T17:49:46', 14, 21, 14, 30], ['2026-03-09T17:55:01',  5,  4,  4, 24],
  ['2026-03-09T18:05:29', 27, 32, 27, 13], ['2026-03-09T18:13:53',  6,  3,  6,  9],
  ['2026-03-09T18:27:14', 22,  9, 22, 25], ['2026-03-09T18:28:51',  9, 34,  9, 34],
  ['2026-03-09T18:32:22', 36, 16, 16, 24], ['2026-03-09T18:36:54', 35,  8, 35, 19],
  ['2026-03-09T18:45:57', 14,  1,  1,  1], ['2026-03-09T18:54:01', 35, 16, 35, 15],
  ['2026-03-09T19:02:57', 12,  7,  7, 13], ['2026-03-09T19:16:47', 16,  3, 16, 27],
  ['2026-03-09T19:20:47', 35, 18, 35,  5], ['2026-03-09T19:22:06',  4,  7,  4, 21],
  ['2026-03-09T19:32:07', 30, 23, 23, 23], ['2026-03-09T19:41:22',  1, 14, 14,  8],
  ['2026-03-09T19:49:04', 17,  6, 17,  1], ['2026-03-09T19:57:16',  5, 22, 22, 28],
  ['2026-03-09T20:05:34', 13,  1, 13, 27], ['2026-03-09T20:17:42',  4, 33, 33, 27],
  ['2026-03-09T20:31:00', 19, 26, 19, 31], ['2026-03-09T20:40:41', 13,  6,  6, 33],
  ['2026-03-09T20:41:45', 34, 35, 35, 26], ['2026-03-09T20:42:26', 35,  7,  7, 28],
  ['2026-03-09T20:43:55', 22, 18, 18, 29], ['2026-03-09T20:51:48', 35,  2,  2, 24],
  ['2026-03-09T21:01:35', 20, 17, 17, 28], ['2026-03-09T21:15:41', 11, 33, 11,  4],
  ['2026-03-09T21:18:19', 17, 20, 17, 26], ['2026-03-09T21:32:40', 30, 20, 20, 27],
  ['2026-03-09T21:34:59',  4, 33,  4,  5], ['2026-03-09T21:43:27', 27, 31, 31, 17],
  ['2026-03-09T21:46:08',  5, 31,  5,  1], ['2026-03-09T21:50:02', 31, 17, 31, 33],
  ['2026-03-09T21:57:11', 28,  7, 28, 12], ['2026-03-09T22:00:31', 10, 37, 37, 26],
  ['2026-03-09T22:08:18', 35,  2, 35, 15], ['2026-03-09T22:15:18', 24, 17, 24, 29],
  ['2026-03-09T22:28:38', 22, 20, 22, 20], ['2026-03-09T22:29:54', 17,  7,  7, 32],
  ['2026-03-09T22:40:22',  4, 35, 35, 34], ['2026-03-09T22:50:58', 13,  4,  4, 15],
  ['2026-03-09T22:57:23',  4, 15, 15, 18], ['2026-03-09T22:58:30', 26, 35, 35, 21],
  ['2026-03-10T17:01:00', 14, 11, 11,  9], ['2026-03-10T17:13:49', 23, 19, 19,  4],
  ['2026-03-10T17:22:56', 26,  7, 26,  4], ['2026-03-10T17:28:23',  1, 14,  1, 13],
  ['2026-03-10T17:35:47',  3, 28,  3,  7], ['2026-03-10T17:50:49', 24, 35, 24,  3],
  ['2026-03-10T17:52:58', 11, 37, 11,  1], ['2026-03-10T17:57:57', 20, 25, 25,  8],
  ['2026-03-10T18:08:31', 29, 21, 29, 24], ['2026-03-10T18:09:04', 11, 26, 26, 36],
  ['2026-03-10T18:18:28', 21, 19, 21, 19], ['2026-03-10T18:20:19', 16,  4, 16,  4],
  ['2026-03-10T18:25:40', 24, 37, 24, 15], ['2026-03-10T18:38:01', 13, 30, 13, 20],
  ['2026-03-10T18:52:42', 15, 22, 15, 16], ['2026-03-10T19:00:18',  4,  7,  4,  5],
  ['2026-03-10T19:06:02', 15, 37, 15,  8], ['2026-03-10T19:19:53',  4, 35, 35,  2],
  ['2026-03-10T19:24:53', 35,  3,  3, 11], ['2026-03-10T19:35:13', 15,  8,  8, 18],
  ['2026-03-10T19:42:33', 15, 35, 35,  6], ['2026-03-10T19:57:54',  6, 18, 18, 16],
  ['2026-03-10T20:04:09', 32, 13, 32,  1], ['2026-03-10T20:13:24', 18, 24, 24,  3],
  ['2026-03-10T20:20:27', 31,  5, 31,  7], ['2026-03-10T20:27:58', 35, 24, 24, 22],
  ['2026-03-10T20:28:55',  9, 14,  9,  6], ['2026-03-10T20:43:52',  8,  9,  9, 38],
  ['2026-03-10T20:58:21', 24, 35, 35, 11], ['2026-03-10T21:04:28', 16,  7, 16,  9],
  ['2026-03-10T21:19:36', 28, 31, 31,  9], ['2026-03-10T21:33:45', 28, 22, 28, 25],
  ['2026-03-10T21:46:01', 16, 35, 35, 10], ['2026-03-10T21:50:09', 18, 29, 18, 28],
  ['2026-03-10T21:52:06', 16, 19, 16,  5], ['2026-03-10T21:55:34', 11, 15, 11, 16],
  ['2026-03-10T22:02:07',  9, 35, 35, 30], ['2026-03-10T22:05:03', 20,  7,  7, 14],
  ['2026-03-10T22:10:21',  3,  2,  3,  7], ['2026-03-10T22:10:53',  1, 10,  1, 32],
  ['2026-03-10T22:14:39',  7, 17,  7, 24], ['2026-03-10T22:24:32', 34, 31, 34, 16],
  ['2026-03-10T22:36:39', 11, 32, 32, 31], ['2026-03-10T22:42:04', 11, 37, 37,  5],
  ['2026-03-10T22:46:01', 25,  7, 25, 11], ['2026-03-11T17:01:00', 32,  1, 32,  2],
  ['2026-03-11T17:11:09', 26, 16, 16,  2], ['2026-03-11T17:17:57', 37,  6, 37, 10],
  ['2026-03-11T17:22:02', 26, 36, 26, 21], ['2026-03-11T17:35:56',  5,  8,  8, 11],
  ['2026-03-11T17:48:48', 37, 18, 37, 36], ['2026-03-11T18:00:31', 35, 13, 35, 37],
  ['2026-03-11T18:01:17', 22, 32, 22,  9], ['2026-03-11T18:02:30', 32,  5, 32, 21],
  ['2026-03-11T18:17:33',  1, 35, 35, 21], ['2026-03-11T18:21:42',  8, 33, 33,  2],
  ['2026-03-11T18:32:09', 35, 16, 35, 17], ['2026-03-11T18:37:40',  1, 34,  1, 11],
  ['2026-03-11T18:47:32',  7, 23, 23, 23], ['2026-03-11T18:56:20', 22, 25, 22,  3],
  ['2026-03-11T19:08:34', 32,  2, 32, 14], ['2026-03-11T19:15:00', 35, 16, 16, 30],
  ['2026-03-11T19:24:53',  2, 37,  2, 26], ['2026-03-11T19:40:07',  4, 20, 20, 23],
  ['2026-03-11T19:47:12', 24, 37, 24, 13], ['2026-03-11T19:54:32',  9, 22, 22, 23],
  ['2026-03-11T19:58:48', 23, 31, 23, 27], ['2026-03-11T20:02:08', 31,  1,  1, 22],
  ['2026-03-11T20:15:14', 24, 32, 24, 33], ['2026-03-11T20:15:58', 17, 24, 24, 14],
  ['2026-03-11T20:25:56', 33, 14, 14,  3], ['2026-03-11T20:40:52',  4, 35, 35, 23],
  ['2026-03-11T20:47:42', 18,  2, 18, 14], ['2026-03-11T20:55:41', 17, 35, 35, 28],
  ['2026-03-11T20:56:31', 25,  9, 25,  9], ['2026-03-11T21:06:27', 32, 18, 32, 18],
  ['2026-03-11T21:16:52', 16, 18, 18, 31], ['2026-03-11T21:24:31', 19, 35, 35,  6],
  ['2026-03-11T21:34:32', 28, 27, 28, 20], ['2026-03-11T21:37:15', 32,  1,  1, 12],
  ['2026-03-11T21:43:44', 32, 11, 32, 18], ['2026-03-11T21:46:01', 26, 19, 26, 17],
  ['2026-03-11T22:01:13', 32, 28, 32, 32], ['2026-03-11T22:11:16', 22, 27, 27, 29],
  ['2026-03-11T22:21:47',  3, 24, 24, 16], ['2026-03-11T22:32:40', 17, 28, 28, 21],
  ['2026-03-11T22:34:57', 15, 14, 15, 37], ['2026-03-11T22:45:34', 24, 35, 35, 36],
  ['2026-03-11T22:56:49', 18,  3, 18, 22], ['2026-03-12T17:01:00',  7, 24,  7,  2],
  ['2026-03-12T17:10:55', 18,  3,  3, 10], ['2026-03-12T17:14:07',  9, 29, 29, 15],
  ['2026-03-12T17:29:16', 26, 22, 22,  7], ['2026-03-12T17:34:00', 33,  9,  9, 20],
  ['2026-03-12T17:45:17', 21, 11, 11, 10], ['2026-03-12T17:56:02', 28, 35, 35,  3],
  ['2026-03-12T17:59:41', 23, 32, 32, 17], ['2026-03-12T18:06:22', 21, 11, 11, 19],
  ['2026-03-12T18:13:00', 14, 12, 12, 35], ['2026-03-12T18:22:33', 37, 16, 16, 23],
  ['2026-03-12T18:35:47', 27, 30, 30, 18], ['2026-03-12T18:48:45', 31,  8,  8,  5],
  ['2026-03-12T19:00:12', 35, 32, 35, 22], ['2026-03-12T19:03:14', 31, 24, 24,  4],
  ['2026-03-12T19:04:26',  1, 19, 19,  8], ['2026-03-12T19:17:29', 21, 26, 21, 35],
  ['2026-03-12T19:21:54', 18, 22, 18, 34], ['2026-03-12T19:24:52', 32, 22, 32,  7],
  ['2026-03-12T19:38:12', 21, 36, 36, 25], ['2026-03-12T19:44:58',  6, 25,  6, 19],
  ['2026-03-12T19:59:38', 35,  2,  2,  2], ['2026-03-12T20:12:29', 12, 24, 24, 12],
  ['2026-03-12T20:26:21', 35,  9, 35, 25], ['2026-03-12T20:40:23', 31,  3, 31, 33],
  ['2026-03-12T20:48:25', 25, 28, 28, 20], ['2026-03-12T20:56:43', 14, 27, 14, 11],
  ['2026-03-12T21:01:08', 31, 37, 37,  4], ['2026-03-12T21:04:20',  7, 19,  7,  1],
  ['2026-03-12T21:09:35', 35, 29, 29, 35], ['2026-03-12T21:24:53', 35, 24, 24,  5],
  ['2026-03-12T21:36:32', 29,  6, 29,  3], ['2026-03-12T21:46:46', 29,  1, 29, 12],
  ['2026-03-12T21:48:00', 33, 24, 33, 14], ['2026-03-12T21:55:20', 27, 35, 35,  1],
  ['2026-03-12T22:05:30', 34, 29, 34, 12], ['2026-03-12T22:16:15',  7, 23,  7, 22],
  ['2026-03-12T22:28:21',  2, 27,  2,  2], ['2026-03-12T22:38:48', 17, 28, 28, 26],
  ['2026-03-12T22:49:49',  1,  3,  3, 16], ['2026-03-12T22:59:52', 24, 23, 23, 31],
  ['2026-03-13T17:01:00', 25, 11, 25, 10], ['2026-03-13T17:11:11',  8, 33,  8,  3],
  ['2026-03-13T17:13:41', 35,  7, 35, 13], ['2026-03-13T17:16:03', 17,  7,  7,  6],
  ['2026-03-13T17:24:13',  4,  9,  4,  4], ['2026-03-13T17:30:04', 28, 14, 28, 19],
  ['2026-03-13T17:44:16', 16,  2,  2, 20], ['2026-03-13T17:54:38', 24, 35, 35, 30],
  ['2026-03-13T18:09:13', 32, 36, 32, 13], ['2026-03-13T18:11:36', 24, 36, 24, 14],
  ['2026-03-13T18:25:21',  8, 18, 18,  7], ['2026-03-13T18:34:46', 35,  7, 35, 11],
  ['2026-03-13T18:44:17', 22, 25, 25,  1], ['2026-03-13T18:45:33', 16,  2,  2, 32],
  ['2026-03-13T18:48:06', 24, 35, 24,  6], ['2026-03-13T18:50:22', 11, 25, 25, 22],
  ['2026-03-13T18:53:30', 34, 28, 28, 38], ['2026-03-13T18:54:50',  8, 26, 26,  4],
  ['2026-03-13T19:10:10', 11, 15, 11, 39], ['2026-03-13T19:17:46', 24, 20, 24, 29],
  ['2026-03-13T19:19:02', 23, 14, 23, 10], ['2026-03-13T19:24:28', 35, 29, 35, 15],
  ['2026-03-13T19:27:58',  2, 24,  2, 19], ['2026-03-13T19:41:52', 35, 29, 35, 17],
  ['2026-03-13T19:51:23', 33, 20, 20,  8], ['2026-03-13T19:53:00', 19, 12, 12, 15],
  ['2026-03-13T20:05:32', 23, 15, 15,  6], ['2026-03-13T20:12:16', 25,  9, 25, 10],
  ['2026-03-13T20:23:56', 37, 16, 16, 17], ['2026-03-13T20:25:31', 35, 22, 35, 14],
  ['2026-03-13T20:38:21',  8, 28, 28,  8], ['2026-03-13T20:40:26', 24,  1,  1, 29],
  ['2026-03-13T20:42:13', 34, 28, 28,  6], ['2026-03-13T20:55:16', 35, 22, 35, 12],
  ['2026-03-13T21:07:13', 32, 12, 32,  2], ['2026-03-13T21:21:43', 28, 32, 32,  6],
  ['2026-03-13T21:26:11',  1,  7,  7, 18], ['2026-03-13T21:28:27', 31, 35, 35,  5],
  ['2026-03-13T21:42:22',  1, 15,  1,  8], ['2026-03-13T21:46:08',  7, 32,  7,  7],
  ['2026-03-13T21:54:34', 35, 15, 15, 12]
];

export const MUESTRA_COMPARACIONES: FilaMuestraComparacion[] = LIBRO.map(([cuando, una, otra, gana, votante], i) =>
  ({ n: i + 1, cuando, contendientes: [una, otra], gana, votante }));

// --- Y lo que se cuenta del libro, que no se escribe a mano en ninguna parte ---

interface RecuentoDeMuestra extends Votos {
  id: number;
  autor: number;
  texto: string;
  /** Comparaciones en que salió, ganara o no. */
  vistas: number;
}

/** Recuento del libro por contribución. */
export function recuentoDeMuestra(): RecuentoDeMuestra[] {
  return MUESTRA_CONTRIBUCIONES.map(p => {
    let aFavor = 0, enContra = 0, vistas = 0;
    for (const v of MUESTRA_COMPARACIONES) {
      if (v.contendientes[0] !== p.id && v.contendientes[1] !== p.id) continue;
      vistas++;
      if (v.gana === p.id) aFavor++; else enContra++;
    }
    return { id: p.id, autor: p.autor, texto: p.texto, aFavor, enContra, vistas };
  });
}

/** Votos emitidos por participante, contados del libro. */
export function votosDeMuestra(): Map<number, number> {
  const m = new Map<number, number>(MUESTRA_PARTICIPANTES.map(p => [p.id, 0]));
  for (const v of MUESTRA_COMPARACIONES) m.set(v.votante, (m.get(v.votante) ?? 0) + 1);
  return m;
}

/** Quién firmó alguna contribución. */
export function firmantesDeMuestra(): Set<number> {
  return new Set(MUESTRA_CONTRIBUCIONES.map(c => c.autor));
}
