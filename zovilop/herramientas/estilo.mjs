// El estilo de los textos, en dos partes. Las reglas de sí o no (las palabras,
// los giros y los signos que no se escriben) las hace cumplir `compila` con
// las listas de aquí; la medida de los rasgos de frecuencia, por documento y
// por género, solo informa, y la saca esta orden:
//
//   node herramientas/estilo.mjs                         todos los documentos, por género
//   node herramientas/estilo.mjs --solo manuales         los de un género, o un documento
//   node herramientas/estilo.mjs --desde origin/main     y cuánto cambia cada uno desde ahí, y qué se aleja de su banda
//   node herramientas/estilo.mjs --detalle               y cada oración por encima del tope y cada párrafo largo
//
// La norma, con el porqué de cada regla, sus ejemplos y las bandas de cada
// género, está en `diseno/estilo.md`; las bandas las escribe ahí
// `npm run documentacion` desde `GENEROS`, y `compila` exige que coincidan.
//
// Cuenta sin dependencias lo que se puede contar sin analizar la gramática:
// longitudes, signos, terminaciones y listas de palabras. Las sílabas del
// índice INFLESZ salen de las reglas de los diptongos y los hiatos, sin
// diccionario: se equivoca en alguna palabra suelta, no en la media de un
// documento. La medida de un texto breve (un rótulo, un aviso) no dice nada:
// esos se vigilan con las reglas de sí o no.
//
// Al cargarse como módulo no hace nada: lo importa `compila`.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { enumeracion } from '../src/services/nucleo.ts';
import { leerArgumentos, parar } from './argumentos.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

// ---------------------------------------------------------------------------
// Las reglas de sí o no. Cada una, con lo que se dice al fallar (`que`), un
// ejemplo de lo que no se escribe (`no`, que caza) y el mismo arreglado (`si`,
// que ninguna caza). `diseno/estilo.md` da los dos ejemplos de cada una.
//
// Por defecto, una regla mira todos los textos sin sus citas. Algunas solo
// miran unos ficheros (`en`, que recibe el fichero desde la raíz del
// proyecto): las de la interfaz, el código de sus pantallas sin sus
// comentarios, que no se leen en ella. Las que miran las propias comillas
// (`crudo`), el texto con sus citas, que es donde está lo que cazan, y del
// código tampoco los comentarios. Y las que miran lo que se lee en las
// pantallas (`visible`): de un componente o de la página, solo el texto de sus
// plantillas y las frases que arma su código (`textoVisible`); de un manual,
// todo.
const LETRA = '\\p{L}';
// El hueco entre dos palabras de un giro: un blanco, o el salto de renglón con
// las barras, el asterisco o la almohadilla del comentario que sigue. Un
// renglón en blanco separa dos párrafos, y no lo cruza.
const HUECO = '(?:[^\\S\\n]+|[^\\S\\n]*\\n[^\\S\\n]*(?:(?://|[*#])[^\\S\\n]*)?)';
const palabra = (p) => new RegExp(`(?<!${LETRA})(?:${p.replaceAll(' ', HUECO)})(?!${LETRA})`, 'iu');
// Las pantallas: el código de sus componentes, el armazón de la aplicación, los
// títulos y los avisos de sus rutas, la página y los módulos que componen lo
// que se lee en alguna.
const PANTALLAS = (f) => /^src\/(?:components\/.*|app\.(?:component|routes)|services\/(?:convocatoria|recordatorios|vigilancia))\.ts$/.test(f)
  || f === 'index.html';
const MANUALES = (f) => /^manuales\/.*\.md$/.test(f);
const MANUALES_Y_PANTALLAS = (f) => MANUALES(f) || PANTALLAS(f);
const DOCUMENTOS_Y_PANTALLAS = (f) => f.endsWith('.md') || PANTALLAS(f);
// Y lo que los servicios componen para que se lea (las actas, la convocatoria,
// los recordatorios): de su código, solo sus frases.
const SERVICIOS = (f) => /^src\/services\/.*\.ts$/.test(f);
const LO_QUE_SE_LEE = (f) => DOCUMENTOS_Y_PANTALLAS(f) || SERVICIOS(f);
// La metodología explica el diseño con sus cifras, que citan la sección de
// donde salen, y el manifiesto lo argumenta: le atribuye cada tesis con su
// sección y cierra con una cita literal y su fuente. Los dos pueden nombrar la
// sección del diseño.
const CITAN_EL_DISENO = ['src/components/metodologia.component.ts', 'src/components/manifiesto.component.ts'];
// Las pantallas que se leen de corrido, con su propia banda de signos: la
// portada, el manifiesto, la metodología y la ayuda, con las respuestas que
// guarda aparte. Y el aviso de la DEMO, un texto encargado, que no se reescribe.
// Las demás llevan solo punto, coma y dos puntos.
const CON_SU_BANDA = ['src/components/portada.component.ts', 'src/components/manifiesto.component.ts',
  'src/components/metodologia.component.ts', 'src/components/ayuda.component.ts', 'src/components/ui/en-el-repositorio.ts',
  'src/components/ui/aviso-demo.component.ts'];
const PANTALLAS_DE_SIGNOS_LLANOS = (f) => PANTALLAS(f) && !CON_SU_BANDA.includes(f);

export const VETOS = [
  // Las que la DEMO comparte con el diseño.
  { patron: palabra('todavía'), que: '«todavía», por «aún»',
    no: 'Todavía no se ha publicado', si: 'Aún no se ha publicado' },
  { patron: palabra('sólo'), que: '«sólo», sin tilde',
    no: 'Sólo vota quien está en el censo', si: 'Solo vota quien está en el censo' },
  { patron: palabra('éste|ésta|éstos|éstas|ése|ésa|ésos|ésas|aquél|aquélla|aquéllos|aquéllas'), que: 'un demostrativo con tilde',
    no: 'Éste es tu acuse', si: 'Este es tu acuse' },
  { patron: palabra('importantes?'), que: '«importante», que no dice por qué',
    no: 'Es importante guardar el acuse', si: 'Guarda el acuse, porque con él compruebas tu voto' },
  { patron: /¡/u, que: 'una exclamación',
    no: '¡Tu voto cuenta!', si: 'Tu voto cuenta' },

  // El léxico.
  { patron: palabra('sin embargo|no obstante|pese a(?:l(?!\\s+ámbito))?|a pesar del?|si bien'),
    que: '«sin embargo», «no obstante», «pese a», «a pesar de» o «si bien», por «pero» o «aunque»',
    no: 'Sin embargo, el voto es público', si: 'Pero el voto es público' },
  { patron: palabra('mientras que'), que: '«mientras que», por «en cambio» en otra oración',
    no: 'El Gestor tiene voto, mientras que el Técnico no', si: 'El Gestor tiene voto. El Técnico, en cambio, no' },
  // Entre comillas rectas es un valor del código.
  { patron: palabra('(?<![\'"])amb[oa]s(?![\'"])'), que: '«ambos», por «los dos»',
    no: 'Ambos firman el acta', si: 'Los dos firman el acta' },
  { patron: palabra('tan s[oó]lo|únicamente|solamente'), que: '«tan solo», «únicamente» o «solamente», por «solo»',
    no: 'Únicamente vota quien está en el censo', si: 'Vota solo quien está en el censo' },
  { patron: palabra('utiliz\\p{L}*'), que: '«utilizar», por «usar»',
    no: 'Utiliza el verificador', si: 'Usa el verificador' },
  { patron: palabra('realiz\\p{L}*|efect[uú]\\p{L}*|llev\\p{L}* a cabo|proced(?:e|en|er|ió|ía|ían|erá|erán) al?'),
    que: '«realizar», «efectuar», «llevar a cabo» o «proceder a», por el verbo preciso',
    no: 'El Gestor realiza el cotejo', si: 'El Gestor coteja la cuenta' },
  { patron: palabra('se hall(?:a|an|aba|aban|ará|arán)|hallarse'), que: '«hallarse», por «estar»',
    no: 'El mérito se halla en los votos', si: 'El mérito está en los votos' },
  { patron: palabra('a nivel'), que: '«a nivel», que se dice sin la locución',
    no: 'Se cuenta a nivel de la casa', si: 'Se cuenta en cada casa' },
  { patron: palabra('facilit\\p{L}*|habilit\\p{L}*|foment\\p{L}*|promov\\p{L}*|promuev\\p{L}*'),
    que: '«facilitar», «habilitar», «fomentar» o «promover», por lo que pasa',
    no: 'La DEMO fomenta la participación', si: 'En la DEMO, cada cual firma una contribución' },
  { patron: palabra('fundamental(?:es|mente)?|crucial(?:es|mente)?'), que: '«fundamental» o «crucial», que no dicen por qué',
    no: 'La sal es fundamental', si: 'Sin la sal, una contribución breve se adivinaría por su huella' },
  { patron: palabra('ad hoc|a priori|a posteriori|per se|de facto|grosso modo|sine qua non|status quo|in situ|motu proprio|ipso facto'),
    que: 'un latinismo, por lo que dice en español',
    no: 'Una regla ad hoc', si: 'Una regla para la ocasión' },
  { patron: palabra('usuarios? finales?|casos? de uso|escalabilidad|retroalimentación'),
    que: 'jerga de producto («caso de uso», «retroalimentación»)',
    no: 'Recoge la retroalimentación de la casa', si: 'Recoge lo que opina la casa' },
  // «Soportar» un peso está bien: el calco es el de los programas y los
  // aparatos.
  { patron: palabra('soportad[oa]s?|(?:navegador(?:es)?|Angular|Node|Chrome|Edge|Firefox|Safari|iOS|Windows) soportan?|en base a|hac(?:e|en|er) sentido'),
    que: 'un calco del inglés («soportado», «en base a», «hace sentido»), por la forma española',
    no: 'Los navegadores soportados por Angular', si: 'Los navegadores que admite Angular' },
  { patron: palabra('democrátic[oa]s?|meritocrátic[oa]s?|solidari[oa]s?|inteligencia colectiva'),
    que: 'un valor proclamado («democrático», «solidario»), que la DEMO muestra',
    no: 'Un sistema democrático y solidario', si: 'Cada voto queda a la vista de la casa' },
  { patron: palabra('robust[oa]s?|elegantes?|minimalistas?|genuin[oa]s?|orgánic[oa]s?|vertebrador[ae]?s?|holístic[oa]s?'),
    que: 'un adjetivo que valora lo propio («robusto», «elegante»)',
    no: 'Un sorteo robusto y elegante', si: 'Un sorteo que cualquiera repite con la semilla' },
  { patron: palabra('al pie de la letra|recoger el testigo|recoge el testigo|talón de aquiles'),
    que: 'una frase hecha que no se entiende palabra por palabra',
    no: 'No lo implementa al pie de la letra', si: 'No lo implementa tal cual' },
  // Tras una cifra anuncia una enumeración, y vale. Se mira en lo que lee quien
  // usa la DEMO o abre un documento, no en los comentarios del código.
  { patron: /(?<![\p{L}-])(?<!(?:dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s)cosas?(?!\p{L})/iu,
    que: '«cosa», que no dice cuál', en: LO_QUE_SE_LEE,
    no: 'Bastaría con firmar, retirar y firmar otra cosa', si: 'Bastaría con firmar, retirar y firmar otro texto' },

  // El vocabulario: un concepto, un nombre, el que le da su pantalla o su
  // documento. Cada regla veta sus sinónimos, y no los identificadores del
  // código (`salasDeFirma`, `cupoFacturable`, `'sin-verificar'`).
  { patron: palabra('salas? de (?:firma|firmar|redacción|votar|voto|publicar)'),
    que: 'otro nombre para la sala de publicación o la de votación, que se llaman como su título',
    no: 'Firma en la sala de firma', si: 'Firma en la sala de publicación' },
  { patron: palabra('encuentros? esperados?'), que: '«encuentros esperados», por «encuentros previstos», como los llama el libro',
    no: 'Con 375 encuentros esperados', si: 'Con 375 encuentros previstos' },
  { patron: palabra('filas? anonimizadas?|se anonimiz(?:ó|aron)'), que: 'una fila «anonimizada», por «anulada», como la llama el libro',
    no: 'Dos filas se anonimizaron', si: 'Dos filas se anularon' },
  { patron: palabra('posición'), que: '«posición», por «puesto», el lugar en la clasificación', en: MANUALES_Y_PANTALLAS, visible: true,
    no: 'La posición se publica con la clasificación', si: 'El puesto se publica con la clasificación' },
  // El sustantivo «cupo», y no el verbo («no cupo», «ya cupo»).
  { patron: /(?<![\p{L}-])(?<!(?:no|ya)\s)cupos?(?!\p{L})/iu, que: '«cupo», por «techo», el máximo de votos de cada persona, o por «voto»',
    no: 'Un duelo abandonado no gasta cupo', si: 'Un duelo abandonado no gasta ningún voto' },
  { patron: palabra('claves? de la casa|códigos? de activación'), que: '«clave de la casa» o «código de activación», por «clave de alta» y «código personal»',
    no: 'Teclea la clave de la casa', si: 'Teclea la clave de alta' },
  { patron: palabra('(?:cuentas?|altas?) (?:ya )?(?:verificadas?|sin verificar)'), que: 'una cuenta «verificada» o «sin verificar», por «activada» y «sin activar»',
    no: 'Una cuenta verificada publica y vota', si: 'Una cuenta activada publica y vota' },

  // La gramática.
  { patron: palabra('(?:hay|haya|había|hubo|habrá|habría|hubiera|haber|habido) que'), que: '«hay que», sin decir quién',
    no: 'Hay que cotejar la cuenta', si: 'Un Gestor tiene que cotejar la cuenta' },
  { patron: palabra('(?:voy|vas|va|vamos|vais|van|iba|ibas|íbamos|ibais|iban|vaya|vayas|vayamos|vayáis|vayan) a (?!cualquier|lugar|hogar|mujer|ayer|taller|alquiler|par(?!\\p{L}))\\p{L}+(?:ar|er|ir|ír)(?:se|lo|la|los|las|le|les|me|te|nos)?'),
    que: '«ir a» con infinitivo, por el futuro o el presente',
    no: 'Vas a retirar tu contribución', si: 'Retiras tu contribución' },
  // Se salvan, uno a uno, los nombres y los presentes que acaban igual y las
  // palabras del código: los verbos en «-asar» son pocos. Con tilde es otra
  // forma («véase»).
  { patron: /(?<![\p{L}_-])(?!(?:base|rebase|case|fracase|clase|subclase|envase|trasvase|fase|desfase|interfase|frase|atrase|retrase|arrase|engrase|abrase|amase|tase|pase|repase|traspase|sobrepase|acompase|ease|lease|please|release|erase|phrase|phase|database|uppercase|lowercase)n?(?!\p{L}))(?:[a-zñü]+(?:ase|iese|jese|yese)|fuese)n?(?![\p{L}_-])/u,
    que: 'un subjuntivo en «-se», por la forma en «-ra»',
    no: 'Si la sala se cerrase antes, lo diría', si: 'Si la sala se cerrara antes, lo diría' },
  { patron: palabra('podrías|deberías|querrías|convendría que|cabría preguntarse'), que: 'un condicional de cortesía, por el presente',
    no: 'Podrías escribir al Gestor', si: 'Puedes escribir al Gestor' },
  { patron: palabra('(?:el|la|los|las|lo|del|al) cual(?:es)?'), que: '«el cual» o «lo cual», por «el que» o «lo que»',
    no: 'El acta, la cual firma el servicio', si: 'El acta, que firma el servicio' },
  { patron: palabra('incluyendo|dependiendo del?|teniendo en cuenta'),
    que: '«incluyendo», «dependiendo de» o «teniendo en cuenta», por «con», «según» o «salvo»',
    no: 'Dependiendo de la fase, el botón cambia', si: 'Según la fase, el botón cambia' },
  { patron: palabra('usted(?:es)?'), que: '«usted»: a quien usa la DEMO se le tutea',
    no: 'Usted puede votar', si: 'Puedes votar' },
  { patron: palabra('uno mismo'), que: '«uno mismo», por «cada persona», «cada cual» o «quien»',
    no: 'Su cuenta la activa uno mismo', si: 'Cada persona activa su cuenta' },
  { patron: palabra('nosotr[oa]s|nuestr[oa]s?'), que: 'la primera persona del plural: el repositorio habla en tercera',
    no: 'Nuestro verificador no importa nada', si: 'El verificador no importa nada de la aplicación' },

  // El discurso.
  { patron: palabra('es decir'), que: '«es decir»: se reescribe lo primero',
    no: 'El duelo, es decir, la pareja que se compara', si: 'El duelo es la pareja que se compara' },
  { patron: palabra('en este sentido|en este contexto|y es que'),
    que: '«en este sentido», «en este contexto» o «y es que», que enlazan sin decir cómo',
    no: 'En este sentido, la ratio importa', si: 'Por eso importa la ratio' },
  { patron: /(?<!\p{L})Con[\s/*#]+todo,/u, que: '«Con todo,» en cabeza, por «Aun así,»',
    no: 'Con todo, nadie ve el resultado antes', si: 'Aun así, nadie ve el resultado antes' },
  { patron: /(?<!\p{L})(?:Así[\s/*#]+que|Además(?![\s/*#]+del?(?!\p{L})))(?!\p{L})/u, que: '«Así que» o «Además» en cabeza, por «Por eso» o «También»',
    no: 'Además, se sella la lista', si: 'También se sella la lista' },
  { patron: palabra('eso sí'), que: '«eso sí», que sobra',
    no: 'Algo se intuye, eso sí', si: 'Algo se intuye' },
  { patron: palabra('es notable|es destacable|nótese|cabe destacar|cabe señalar|cabe subrayar|merece la pena destacar|vale la pena destacar'),
    que: 'una fórmula de realce («nótese», «cabe destacar»)',
    no: 'Cabe destacar que el voto es público', si: 'El voto es público' },
  { patron: palabra('un (?:\\p{L}+ )?abanico de|un sinfín de|una amplia gama de|(?:jueg|jug|desempeñ)\\p{L}* un (?:\\p{L}+ )?papel'),
    que: 'un giro de redacción automática («un abanico de», «juega un papel»)',
    no: 'Ofrece un abanico de opciones', si: 'Ofrece cuatro opciones' },
  { patron: palabra('no dudes en|encantad[oa]s? de|lamentamos|disculpa las molestias|gracias por tu paciencia|esperamos que'),
    que: 'una fórmula de asistente («no dudes en», «lamentamos»)',
    no: 'No dudes en escribir al Gestor', si: 'Escribe al Gestor' },

  // La ortotipografía.
  // La raya pegada a una letra, a un código o a una negrita, que en un
  // documento se sustituyen por su texto; no la suelta de un título.
  { patron: /(?<=[\s(])—(?=[\p{L}`*])|(?<=[\p{L}`*…])—(?=[\s,.;:)])/u, que: 'un inciso entre rayas, por comas o paréntesis',
    no: 'Nadie —tampoco tú— los conoce', si: 'Nadie, tampoco tú, los conoce' },
  // Con espacios, dos en la misma oración: la suelta separa título y subtítulo,
  // y entre barras o en listas no hay inciso. La consola la usa en sus títulos.
  { patron: /(?<=[^\s—–|])\s[—–]\s(?=(?:[^.\n—–|]|\n(?![ \t]*(?:\n|[-*#>]|\d+\.\s))){1,120}\s[—–][\s,.;:)])/u,
    que: 'un inciso entre rayas con espacios, por comas o paréntesis', en: LO_QUE_SE_LEE,
    no: 'Nadie — tampoco tú — los conoce', si: 'Nadie, tampoco tú, los conoce' },
  { patron: /(?<!\p{L})(?:etc|p\. ?ej|e\. ?g|i\. ?e|aprox|págs?|núms?)\.(?!\p{L})/iu, que: 'una abreviatura, por la palabra entera',
    no: 'Los roles, las fases, etc.', si: 'Los roles y las fases' },
  { patron: /(?<!\p{L})[nN]\.?º/u, que: '«n.º» o «N.º»: el número de orden va con la palabra entera, y con «#» en una columna',
    no: 'Eres el n.º 12 del censo', si: 'Eres el número 12 del censo' },
  // Una cifra de cuatro dígitos con punto, seguida de una palabra, una unidad
  // o un signo de puntuación: no un decimal del código (`1.125 *`) ni el dato
  // de un trazo de icono (`2.828L`), que siguen de otra manera.
  { patron: /(?<![\d.,\p{L}])[1-9]\.\d{3}(?=\s+[^\d\s\-.]|\s*$|[,;:)»…%]|\.(?!\d))/u,
    que: 'una cifra de cuatro dígitos con punto de millares, que solo lo lleva desde las cinco',
    no: 'Desde 1.024 px, en dos columnas', si: 'Desde 1024 px, en dos columnas' },
  // El punto y coma, y el paréntesis de un inciso: no el de una fórmula, que
  // lleva sus signos, ni el «(UTC)» de las columnas que copian la cabecera de
  // un documento.
  { patron: /;|\((?!UTC\))[^()+=·√×÷−]*\)/u, que: 'un punto y coma o un paréntesis en una pantalla, que solo lleva punto, coma y dos puntos',
    en: PANTALLAS_DE_SIGNOS_LLANOS, visible: true,
    no: 'La sala se cierra el lunes; vota antes', si: 'La sala se cierra el lunes. Vota antes' },
  // Las comillas, latinas en todo texto: ni las inglesas ni las rectas, que
  // quedan para el código y los datos. Se miran los documentos y lo que se ve
  // en las pantallas; en el código, una comilla es sintaxis.
  { patron: /[“”‘’]|"[^"\n]*"/u, que: 'unas comillas inglesas o rectas, por las latinas',
    en: LO_QUE_SE_LEE, visible: true,
    no: 'Pulsa "Confirmar"', si: 'Pulsa «Confirmar»' },
  // Lo que solo pasa en la DEMO y lo que pasaría en un servicio de verdad,
  // dicho al frente de la oración o tras un punto y coma o dos puntos.
  { patron: /(?:En|(?<=[;:]\s+)en)\s+(?:(?:la|esta)\s+DEMO|uso\s+real|un\s+(?:servicio|comicio)\s+real)\s+(?!(?:publicada|de|y|o|con|que|como)(?!\p{L}))[\p{L}«<]/u,
    que: '«En la DEMO» o «En uso real» al frente, sin su coma', en: DOCUMENTOS_Y_PANTALLAS,
    no: 'En uso real la repartes tú', si: 'En uso real, la repartes tú' },
  // Los extranjerismos crudos que usa el repositorio, en cursiva en los
  // documentos, donde la hay: no en un enlace ni en un ancla, que llevan la
  // palabra tal cual.
  { patron: /(?<![\p{L}*_\/#.-])(?:commits?|pull\s+requests?|lockfiles?|software|hardware|frontend|backend|feedback|online|likes?)(?![\p{L}*_])/iu,
    que: 'un extranjerismo crudo sin cursiva', en: (f) => f.endsWith('.md'),
    no: 'Los mensajes de los commits', si: 'Los mensajes de los *commits*' },
  // El signo de porcentaje, separado de la cifra. Lo que se cita del diseño
  // conserva el suyo, y va entre comillas.
  { patron: /\d%/u, que: 'el signo de porcentaje pegado a la cifra, que va separado por un espacio',
    en: LO_QUE_SE_LEE, visible: true,
    no: 'Un umbral del 60%', si: 'Un umbral del 60 %' },
  { patron: /\d\.?[ºª]/u, que: 'un ordinal con cifra y letra volada, que va en letra',
    no: 'Quedó en el 3.º puesto', si: 'Quedó en el tercer puesto' },
  { patron: /\*Polivoz\*|_Polivoz_|<(?:em|i)>Polivoz<\/(?:em|i)>/u, que: '«Polivoz» en cursiva: el nombre del diseño va en redonda',
    no: 'Lo cuenta *Polivoz*', si: 'Lo cuenta Polivoz' },
  { patron: /\d\s?[–—]\s?\d/u, que: 'un intervalo con raya, por «de … a …»', en: MANUALES_Y_PANTALLAS,
    no: 'Una ratio de 10–30', si: 'Una ratio de 10 a 30' },
  // Con guion, solo en lo que se ve: en el código es una resta. Ni una fecha,
  // ni una hora, ni el número de un nombre («SHA-256»).
  { patron: /(?<![\d\-:./,\p{L}])\d+(?:,\d+)?-\d+(?:,\d+)?(?![\d\-:/\p{L}]|[.,]\d)/u, que: 'un intervalo con guion, por «de … a …»', en: MANUALES_Y_PANTALLAS, visible: true,
    no: 'Una ratio de 10-30', si: 'Una ratio de 10 a 30' },
  { patron: /[→›]/u, que: 'una flecha o «›» como separador: las rutas y los pasos van en prosa', en: DOCUMENTOS_Y_PANTALLAS,
    no: 'Abre Comunicación → Avisos de la casa', si: 'Abre Comunicación, en Avisos de la casa' },
  // Sin cruzar un renglón en blanco: en el código, una comilla suelta (la de
  // una expresión regular) no abre nada.
  { patron: /«[^«»\n]*(?:\n(?![ \t]*\n)[^«»\n]*)*«/u, que: 'unas comillas dentro de otras: se reescribe, o se cita en código', crudo: true,
    no: 'Cada cambio es un acta («Fija el enunciado: «…»»)', si: 'Cada cambio es un acta, que empieza por su verbo' },
  { patron: /(?<!(?:\bvs|\betc))\.»/u, que: 'el punto dentro de las comillas, que va fuera', crudo: true,
    no: 'La portada dice «Descubramos el consenso.»', si: 'La portada dice «Descubramos el consenso».' },
  { patron: palabra('aquí arriba|aquí abajo|más arriba|más abajo|de arriba|de abajo|a la derecha|a la izquierda|del pie|al pie|en rojo|en verde|en azul'),
    que: 'un mando señalado por su sitio o su color, que se nombra por su rótulo', en: MANUALES_Y_PANTALLAS, visible: true,
    no: 'Pulsa el botón del pie', si: 'Pulsa el botón de los atajos de teclado' },
  { patron: palabra('cuy[oa]s?'), que: '«cuyo» en la interfaz, que se reformula', en: PANTALLAS,
    no: 'Los comicios cuyo censo aún no se ha fijado', si: 'Los comicios que aún no han fijado su censo' },
  { patron: /§\s?\d|(?<!\p{L})Apéndice\s+[A-Z](?!\p{L})/u, que: 'el número de una parte del diseño, que los manuales y las pantallas citan sin él',
    en: (f) => MANUALES_Y_PANTALLAS(f) && !CITAN_EL_DISENO.includes(f),
    no: 'Según el Apéndice G del diseño', si: 'Según el diseño' }
];

// Las excepciones, una a una: el fichero (desde la raíz del proyecto), el
// texto que la regla deja pasar y por qué. `compila` exige que cada una siga
// haciendo falta. Lo que una regla no deja pasar se reescribe, y una excepción
// es lo último.
export const EXCEPCIONES = [];

// Lo que va entre comillas latinas (una cita o un ejemplo), en un bloque de
// cita o, en Markdown, en código, borrado sin mover nada: cada carácter, por un
// espacio, y los saltos se quedan, para que los renglones sigan donde estaban.
const borrar = (m) => m.replace(/[^\n]/g, ' ');
// Una cita no cruza un renglón en blanco: en el código, una comilla suelta (la
// de un trozo de acta o la de una expresión regular) no abre nada.
const SIN_COMILLAS = '[^«»\\n]*(?:\\n(?![ \\t]*\\n)[^«»\\n]*)*';
const ENTRE_COMILLAS = new RegExp(`«${SIN_COMILLAS}(?:«${SIN_COMILLAS}»${SIN_COMILLAS})*»`, 'g');
export function sinCitas(texto, markdown = false) {
  return sinCodigo(texto, markdown)
    .replace(ENTRE_COMILLAS, borrar)
    .replace(/<blockquote\b[\s\S]*?<\/blockquote>/g, borrar);
}

// Lo que va en código en un documento de Markdown, o en un bloque de cita,
// borrado igual: lo que miran las reglas en crudo.
export function sinCodigo(texto, markdown = false) {
  return !markdown ? texto
    : texto.replace(/^```[\s\S]*?^```/gm, borrar).replace(/`[^`\n]*`/g, borrar).replace(/^ {0,3}>.*$/gm, borrar);
}

// El código sin sus comentarios, que no se leen en la pantalla: el bloque, la
// línea que empieza por barras y el comentario de plantilla, borrados igual.
function sinComentarios(texto) {
  return texto.replace(/<!--[\s\S]*?-->/g, borrar).replace(/\/\*[\s\S]*?\*\//g, borrar).replace(/^[ \t]*\/\/.*$/gm, borrar);
}

// Lo que se ve en una pantalla: el texto de las plantillas de un componente, o
// el del cuerpo de la página, y las frases que escribe el código, sin las
// etiquetas, los bloques de control ni las entidades, todo borrado sin mover
// nada. Fuera quedan también lo que solo se oye (`sr-only` y los `aria-…`),
// como el «se abre en otra pestaña» de un enlace, y lo que no se oye
// (`aria-hidden`), como una fórmula con sus signos, que se dice aparte con
// palabras.
const ETIQUETA = /<\/?[a-zA-Z][\w-]*(?:[^>"']|"[^"]*"|'[^']*')*>/g;
export function textoVisible(codigo, fichero = '') {
  if (fichero.endsWith('.md')) return codigo;
  const limpio = sinComentarios(codigo);
  if (fichero.endsWith('.html')) return plantillaVisible(limpio.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, borrar));
  let visto = frasesDelCodigo(limpio);
  for (const m of limpio.matchAll(/template:\s*`((?:[^`\\]|\\.)*)`/g)) {
    const inicio = m.index + m[0].indexOf('`') + 1;
    visto = visto.slice(0, inicio) + plantillaVisible(m[1]) + visto.slice(inicio + m[1].length);
  }
  return visto;
}

// Lo que un código pone en la pantalla: sus cadenas con dos palabras seguidas,
// también las de plantilla, y lo que va entre las piezas de una lista (`join`).
// De una interpolación (`todas`), cualquier cadena.
function frasesDelCodigo(codigo, todas = false) {
  const ts = createRequire(import.meta.url)('typescript');
  const fuente = ts.createSourceFile('x.ts', codigo, ts.ScriptTarget.Latest, true);
  const tramos = [];
  const mirar = (n) => {
    if (ts.isPropertyAssignment(n) && n.name.getText(fuente) === 'template') return;
    const trozos = ts.isTemplateExpression(n) ? [n.head, ...n.templateSpans.map((s) => s.literal)] : ts.isStringLiteralLike(n) ? [n] : [];
    if (todas || n.parent?.expression?.name?.text === 'join' || esFrase(trozos.map((t) => t.text).join(' ')))
      tramos.push(...trozos.map((t) => [t.getStart(fuente) + 1, t.end - 1]));
    ts.forEachChild(n, mirar);
  };
  mirar(fuente);
  let visto = '', desde = 0;
  for (const [a, b] of tramos.sort((x, y) => x[0] - y[0])) {
    visto += borrar(codigo.slice(desde, a)) + codigo.slice(a, b).replace(/\\u[\da-f]{4}|\$$/gi, borrar);
    desde = b;
  }
  return visto + borrar(codigo.slice(desde));
}

// De una etiqueta, lo que dicen sus atributos: el texto de los sencillos y las
// frases de los que calculan. No la descripción de la página (`content`), que es
// una frase de la portada, con sus signos.
const atributosVisibles = (etiqueta) => etiqueta.replace(/(\s(?!\[?(?:class|style|content|aria-|attr\.aria-))(\[?)[\w.-]+\]?=")([^"]*)|[^\n]/g,
  (todo, abre, calcula, valor) => !abre ? ' ' : borrar(abre) + (calcula ? frasesDelCodigo(valor) : esFrase(valor) ? valor : borrar(valor)));

function plantillaVisible(t) {
  // Lo oculto, hasta el cierre de su etiqueta, con las del mismo nombre que se
  // abran dentro.
  const abre = /<([a-zA-Z][\w-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  for (let m = abre.exec(t); m; m = abre.exec(t)) {
    if (m[2].endsWith('/') || !/\bclass="[^"]*\bsr-only\b|\baria-hidden="true"/.test(m[2])) continue;
    const otra = new RegExp(`<(/?)${m[1]}\\b(?:[^>"']|"[^"]*"|'[^']*')*>`, 'g');
    otra.lastIndex = abre.lastIndex;
    let abiertas = 1, c = null;
    while (abiertas && (c = otra.exec(t))) abiertas += c[1] ? -1 : c[0].endsWith('/>') ? 0 : 1;
    const fin = c ? otra.lastIndex : t.length;
    t = t.slice(0, m.index) + borrar(t.slice(m.index, fin)) + t.slice(fin);
    abre.lastIndex = fin;
  }
  t = t.replace(ETIQUETA, atributosVisibles).replace(/\{\{[\s\S]*?\}\}/g, (m) => frasesDelCodigo(m, true)).replace(/&(?:#\d+|#x[\da-f]+|[a-z]+);/gi, borrar);
  // Los bloques de control, con su expresión entre paréntesis, y el `@let`
  // hasta su punto y coma.
  let fuera = '';
  for (let i = 0; i < t.length;) {
    const bloque = t[i] === '@' && /^@(?:if|for|switch|case|defer|else\s+if|else|default|empty|let)\b\s*/.exec(t.slice(i, i + 24));
    if (!bloque) { fuera += t[i++]; continue; }
    let j = i + bloque[0].length;
    if (bloque[0].startsWith('@let')) j = finDeExpresion(t, j, ';');
    else if (t[j] === '(') j = finDeExpresion(t, j + 1, ')');
    fuera += borrar(t.slice(i, j));
    i = j;
  }
  return fuera;
}

// Dónde acaba una expresión de Angular: tras el `cierre` que no va entre
// comillas ni entre paréntesis.
function finDeExpresion(t, desde, cierre) {
  let parentesis = 0, comilla = null;
  for (let j = desde; j < t.length; j++) {
    const c = t[j];
    if (comilla) { if (c === comilla) comilla = null; continue; }
    if (c === "'" || c === '"') comilla = c;
    else if (c === '(') parentesis++;
    else if (c === cierre && parentesis === 0) return j + 1;
    else if (c === ')') parentesis--;
  }
  return t.length;
}

// Lo que dice el contenido sembrado son voces ficticias, que escriben como
// escribiría cada cual: sus cadenas, borradas igual. Quedan sus comentarios.
const sinVoces = (texto) => texto.replace(/^(?![ \t]*\/\/).*$/gm, (renglon) => renglon.replace(/'(?:[^'\\]|\\.)*'/g, borrar));

const global = (re) => new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');

// Las faltas de una lista de textos (`[fichero, texto]`, el fichero desde la
// raíz del proyecto), y qué excepciones se han usado.
export function faltasDe(textos, vetos = VETOS, excepciones = EXCEPCIONES) {
  const faltas = [];
  const usadas = new Set();
  for (const [fichero, original] of textos) {
    const markdown = fichero.endsWith('.md');
    const suyo = SEMBRADOS.includes(fichero) ? sinVoces(original) : original;
    const leido = { citas: sinCitas(suyo, markdown), crudo: sinCodigo(suyo, markdown) };
    for (const v of vetos) {
      if (v.en && !v.en(fichero)) continue;
      let texto = v.crudo ? leido.crudo : leido.citas;
      if ((v.en || v.crudo) && /\.(?:ts|mjs)$/.test(fichero)) texto = sinComentarios(texto);
      if (v.visible || (v.en === LO_QUE_SE_LEE && SERVICIOS(fichero))) texto = leido.visible ??= textoVisible(texto, fichero);
      for (const m of texto.matchAll(global(v.patron))) {
        const excusa = excepciones.findIndex((e) => e.fichero === fichero && dentroDe(original, e.texto, m.index, m[0].length));
        if (excusa >= 0) { usadas.add(excusa); continue; }
        const renglon = original.slice(0, m.index).split('\n').length;
        // Lo cazado se dice en un renglón, aunque el texto lo parta en dos.
        const dicho = m[0].replace(/\s*\n\s*(?:\/\/|[*#])?\s*/g, ' ');
        faltas.push(`${fichero}:${renglon}: ${v.que} («${dicho}»)`);
      }
    }
  }
  return { faltas, usadas };
}

// Los renglones de prosa de un documento de Markdown que pasan de ochenta
// columnas, cada uno con su número: se salvan las tablas, el código, los
// comentarios y el renglón que no se puede partir, el que solo lleva un enlace
// o una imagen (con su viñeta y su puntuación).
export const COLUMNAS = 80;
const SOLO_UN_ENLACE = /^(?:[-*]\s+|\d+\.\s+)?[(«]*!?\[[^\]]*\]\([^)\s]*\)[)».,;:]*$/u;
export function renglonesLargos(texto) {
  const largos = [];
  let enCodigo = false;
  for (const [i, renglon] of texto.split('\n').entries()) {
    const l = renglon.trim();
    if (l.startsWith('```')) { enCodigo = !enCodigo; continue; }
    if (enCodigo || l.startsWith('|') || l.startsWith('<!--') || [...renglon].length <= COLUMNAS || SOLO_UN_ENLACE.test(l)) continue;
    largos.push(i + 1);
  }
  return largos;
}

// Si el tramo [desde, desde + largo) cae dentro de alguna aparición de `trozo`.
function dentroDe(texto, trozo, desde, largo) {
  for (let i = texto.indexOf(trozo); i >= 0; i = texto.indexOf(trozo, i + 1)) {
    if (i <= desde && desde + largo <= i + trozo.length) return true;
  }
  return false;
}

// Si una regla caza un texto.
export const caza = (veto, texto) => global(veto.patron).test(texto);

// ---------------------------------------------------------------------------
// Los rasgos de frecuencia. Cada uno, con su nombre, cómo se escribe su medida
// y su banda en cada género: `[mínimo, máximo]` (cualquiera de los dos puede
// faltar), o `{ hacia }`, una meta sin margen escrito, que se enseña sin marcar.
const RASGOS = [
  { id: 'media', nombre: 'Palabras por oración (media)', unidad: '' },
  { id: 'variacion', nombre: 'Variación de la longitud de la oración', unidad: '%' },
  { id: 'cortas', nombre: 'Oraciones de diez palabras o menos', unidad: '%' },
  { id: 'largas', nombre: 'Oraciones de cuarenta palabras o más', unidad: '%' },
  { id: 'sobreElTope', nombre: 'Oraciones por encima del tope', unidad: '', casos: 'ninguna' },
  { id: 'parrafo', nombre: 'Palabras por párrafo (media)', unidad: '' },
  { id: 'parrafosLargos', nombre: 'Párrafos de más de cien palabras o cinco oraciones', unidad: '', casos: 'ninguno' },
  { id: 'bloquesLargos', nombre: 'Bloques de más de tres oraciones', unidad: '', casos: 'ninguno' },
  { id: 'gerundios', nombre: 'Gerundios', unidad: '‰' },
  { id: 'intensificadores', nombre: 'Intensificadores («muy», «sumamente»…)', unidad: '‰' },
  { id: 'comaYPunto', nombre: 'Coma y punto, entre todas las pausas', unidad: '%' },
  { id: 'puntoYComa', nombre: 'Punto y coma', unidad: '‰' },
  { id: 'dosPuntos', nombre: 'Dos puntos', unidad: '‰' },
  { id: 'inflesz', nombre: 'Legibilidad (INFLESZ)', unidad: '' },
  // Sin meta: se enseñan para ver cómo cambian.
  { id: 'mente', nombre: 'Adverbios en «-mente»', unidad: '‰' },
  { id: 'aperturas', nombre: 'Aperturas breves (de una a cinco palabras y coma)', unidad: '%' },
  { id: 'conectores', nombre: 'Oraciones que abren con un conector', unidad: '%' },
  { id: 'que', nombre: '«Que»', unidad: '‰' },
  { id: 'parentesis', nombre: 'Paréntesis', unidad: '‰' }
];

// Las bandas que valen para toda la prosa, y las de cada género encima.
const COMUNES = { parrafosLargos: [null, 0], intensificadores: [null, 1], comaYPunto: [75, 95], puntoYComa: [null, 4] };
const LECTURA_LARGA = { ...COMUNES, largas: [null, 5], tope: 50 };
const DE_LA_APLICACION = { ...COMUNES, largas: [null, 5], tope: 35 };

// Los géneros, cada uno con sus documentos (desde la raíz del proyecto; los de
// la raíz del repositorio, con `../`) y sus bandas. Los comentarios del código
// y el contenido sembrado se miden aparte y sin metas, salvo los gerundios de
// los comentarios, y las fichas, sin meta de longitud media, de legibilidad ni
// de pausas. Un documento puede medirse por partes, con los epígrafes de
// segundo nivel que lleva (`solo`) o que deja fuera (`sin`): las secciones de
// especificación del README del proyecto no tienen meta de longitud media de
// oración, porque en ellas manda la precisión de cada paso, ni de puntos y
// coma, que cierran los elementos de sus listas. Tampoco la tienen de longitud
// media la portada, donde la medida cuenta los rótulos, ni las respuestas de la
// ayuda, a las que basta caber en tres a cinco líneas.
const ESPECIFICACION = ['El sorteo, paso a paso', 'Formato de los documentos'];
export const GENEROS = [
  { id: 'argumentativo', nombre: 'El manifiesto y la metodología', columna: 'Manifiesto y metodología',
    documentos: ['src/components/manifiesto.component.ts', 'src/components/metodologia.component.ts'],
    bandas: { ...LECTURA_LARGA, media: [18, 21], variacion: [null, 50], cortas: [5, 15], parrafo: [40, 60], bloquesLargos: [null, 0], gerundios: { hacia: 1 }, dosPuntos: [null, 5], inflesz: [65, 80] } },
  { id: 'manuales', nombre: 'Los manuales', columna: 'Manuales',
    documentos: ['manuales/participante.md', 'manuales/gestor.md', 'manuales/anfitrion.md', 'manuales/tecnico.md', 'manuales/propietario.md'],
    bandas: { ...DE_LA_APLICACION, media: [14, 17], variacion: [null, 50], cortas: [15, 30], parrafo: [null, 40], bloquesLargos: [null, 0], gerundios: { hacia: 1 }, dosPuntos: [null, 5], inflesz: [65, 80] } },
  { id: 'portada', nombre: 'La portada', columna: 'Portada',
    documentos: ['src/components/portada.component.ts'],
    bandas: { ...DE_LA_APLICACION, bloquesLargos: [null, 0], gerundios: [1, 2], inflesz: [65, 80] } },
  { id: 'ayuda', nombre: 'La ayuda', columna: 'Ayuda',
    documentos: ['src/components/ayuda.component.ts'],
    bandas: { ...DE_LA_APLICACION, gerundios: [1, 2], inflesz: [65, 80] } },
  // Las demás pantallas: sus plantillas y sus frases, que se leen sueltas, a
  // trozos, entre rótulos, tablas y botones. No llevan media ni pausas, porque
  // esas frases se mezclan con párrafos: se mide la oración, que no pasa de dos
  // renglones; el bloque de texto, que no pasa de tres oraciones, y lo que
  // cuesta leerlas.
  { id: 'pantallas', nombre: 'Las demás pantallas', columna: 'Pantallas', pantallas: true,
    bandas: { parrafosLargos: COMUNES.parrafosLargos, bloquesLargos: [null, 0], largas: [null, 5], tope: 35, gerundios: [1, 2], inflesz: [65, 80] } },
  { id: 'readme', nombre: 'El README de la raíz', columna: 'README de la raíz',
    documentos: ['../README.md'],
    bandas: { ...LECTURA_LARGA, media: [18, 21], variacion: [null, 50], parrafo: [40, 60], bloquesLargos: [null, 0], gerundios: { hacia: 1 }, dosPuntos: [null, 5], inflesz: [65, 80] } },
  { id: 'tecnica', nombre: 'La documentación técnica', columna: 'Documentación técnica',
    documentos: [{ fichero: 'README.md', sin: ESPECIFICACION }, 'funcionamiento.md', 'pruebas/README.md', 'auditoria.md', 'diseno/calendario.md', 'diseno/portada.md'],
    bandas: { ...LECTURA_LARGA, media: [18, 21], variacion: [null, 50], parrafo: [40, 60], bloquesLargos: [null, 0], gerundios: { hacia: 1 }, dosPuntos: [null, 5], inflesz: [65, 80] } },
  { id: 'especificacion', nombre: 'La especificación del README del proyecto', columna: 'Especificación',
    documentos: [{ fichero: 'README.md', solo: ESPECIFICACION }],
    bandas: { ...LECTURA_LARGA, puntoYComa: undefined, bloquesLargos: [null, 0] } },
  { id: 'comunidad', nombre: 'Los documentos de la comunidad', columna: 'Comunidad',
    documentos: ['../CONTRIBUTING.md', '../SECURITY.md', '../CODE_OF_CONDUCT.md', '../CHANGELOG.md'],
    bandas: { ...LECTURA_LARGA, media: [18, 21], variacion: [null, 50], bloquesLargos: [null, 0] } },
  // Las listas de entradas breves: la norma, el índice de los manuales con su
  // vocabulario y lo imprescindible para los agentes. Sus entradas son breves y
  // siguen una forma fija (`Sí: «…»; no: «…»`), y medidas con su género
  // bajarían la media sin decir nada de él: sin meta de longitud media, de
  // legibilidad ni de pausas.
  { id: 'fichas', nombre: 'Las fichas', columna: 'Fichas',
    documentos: ['diseno/estilo.md', 'manuales/README.md', '../AGENTS.md'],
    bandas: { parrafosLargos: COMUNES.parrafosLargos, intensificadores: COMUNES.intensificadores,
      largas: [null, 5], tope: 50 } },
  { id: 'comentarios', nombre: 'Los comentarios del código', columna: 'Comentarios del código', comentarios: true,
    bandas: { gerundios: { hacia: 1 } } },
  { id: 'sembrado', nombre: 'El contenido sembrado', columna: 'Sembrado', sembrado: true,
    documentos: ['src/services/datos-demo.ts', 'src/components/transparencia/muestra.ts'],
    bandas: {} }
];
const SEMBRADOS = GENEROS.filter((g) => g.sembrado).flatMap((g) => g.documentos);

// Una banda, escrita con palabras: «de 18 a 21», «hasta el 5 %», «en torno a 1 ‰»;
// la de un rasgo que cuenta casos, «ninguno».
const cifra = (n) => String(n).replace('.', ',');
export function bandaEscrita(banda, unidad, casos) {
  if (banda === undefined) return '';
  if (casos && Array.isArray(banda) && banda[0] === null && banda[1] === 0) return casos;
  const u = unidad ? `\u00a0${unidad}` : '';
  const el = unidad === '%' ? 'el ' : '';
  if (!Array.isArray(banda)) return `en torno a ${cifra(banda.hacia)}${u}`;
  const [a, b] = banda;
  if (a === null) return unidad === '%' ? `hasta el ${cifra(b)}${u}` : `menos de ${cifra(b)}${u}`;
  if (b === null) return `desde ${el}${cifra(a)}${u}`;
  return unidad === '%' ? `del ${cifra(a)}${u} al ${cifra(b)}${u}` : `de ${cifra(a)} a ${cifra(b)}${u}`;
}

// La tabla de las bandas para `diseno/estilo.md`: un rasgo por renglón y un
// género por columna, vacía donde no hay meta; el tope, en su renglón.
export function tablaDeBandas() {
  const conMeta = GENEROS.filter((g) => Object.keys(g.bandas).length);
  const filas = RASGOS.filter((r) => r.id !== 'sobreElTope' && conMeta.some((g) => g.bandas[r.id] !== undefined)).map((r) =>
    `| ${r.nombre} | ${conMeta.map((g) => bandaEscrita(g.bandas[r.id], r.unidad, r.casos)).join(' | ')} |`);
  const tope = `| Palabras de la oración más larga | ${conMeta.map((g) => g.bandas.tope ? `hasta ${g.bandas.tope}` : '').join(' | ')} |`;
  return [`| Rasgo | ${conMeta.map((g) => g.columna).join(' | ')} |`, `|---|${conMeta.map(() => '---|').join('')}`, ...filas, tope].join('\n');
}

// Una frase en renglones de ochenta columnas, con la sangría de su sitio, como
// se escribe la prosa de los README.
export function enRenglones(frase, sangria = '') {
  const renglones = [];
  for (const palabra of frase.split(' ')) {
    const ultimo = renglones.at(-1);
    if (ultimo !== undefined && (ultimo + ' ' + palabra).length <= COLUMNAS) renglones[renglones.length - 1] = ultimo + ' ' + palabra;
    else renglones.push(sangria + palabra);
  }
  return renglones.join('\n');
}

// Qué documentos forman cada género, para `diseno/estilo.md`, bajo la tabla:
// un género por elemento de una lista, con el nombre de su columna. Lo escribe
// `npm run documentacion`, como la tabla, y `compila` exige que coincida: un
// documento que cambia de género cambia también lo que dice la norma.
export function documentosDeCadaGenero() {
  return GENEROS.map((g) => {
    const cuales = g.comentarios ? 'Los comentarios de los guiones de `src/`, `herramientas/` y `pruebas/`'
      : g.pantallas ? 'Las plantillas y las frases de los demás ficheros de `src/components/`'
      : enumeracion(g.documentos.map((d) => `\`${ficheroDe(d)}\`${nombreDe(d).slice(ficheroDe(d).length)}`));
    // La viñeta ocupa el primer espacio de la sangría.
    return '-' + enRenglones(`**${g.columna}.** ${Object.keys(g.bandas).length ? '' : 'Sin metas: '}${cuales}.`, '  ').slice(1);
  }).join('\n');
}

// ---------------------------------------------------------------------------
// La prosa que se mide: sin código, sin citas (lo que va entre comillas cuenta
// como una palabra, para no partir la oración), sin títulos, sin tablas ni los
// bloques que se escriben solos, como el índice, que repite los títulos. Sale
// en párrafos, cada uno una lista de oraciones; un elemento de una lista es un
// párrafo propio, que tiene su mismo tope y no cuenta para la media ni para el
// bloque de tres oraciones (`suelto`). La palabra que ocupa el sitio de la cita
// va con mayúscula: la oración que empieza por una cita o por código («Añadir a
// mi calendario», en Inicio, lleva…) abre una oración nueva, como lo haría su
// primera letra (`oracionesDe`).
const CITA = 'Cita';

function prosaDeMarkdown(texto) {
  const limpio = texto
    .replace(/<!-- ([\w-]+):inicio -->[\s\S]*?<!-- \1:fin -->/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/^```[\s\S]*?^```/gm, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`[^`\n]*`/g, CITA)
    .replace(ENTRE_COMILLAS, CITA)
    // El rótulo en negrita que abre un párrafo o un elemento («El reparto.») lo
    // nombra, y no es una oración suya, como en las pantallas.
    .replace(/^(\s*(?:(?:[-*+]|\d+\.)\s+)?)\*\*(?:[^\s*.]+\s+){0,2}[^\s*.]+\.\*\*\s+/gm, '$1')
    .replace(/\*\*|__|(?<!\p{L})[*_](?=\S)|(?<=\S)[*_](?!\p{L})/gu, '');
  const parrafos = [];
  let actual = null;
  const cerrar = () => { if (actual) parrafos.push(actual); actual = null; };
  for (const renglon of limpio.split('\n')) {
    if (/^\s*$/.test(renglon) || /^\s{0,3}(#|\||>|---|<)/.test(renglon)) { cerrar(); continue; }
    const elemento = renglon.match(/^\s*(?:[-*+]|\d+\.)\s+(.*)$/);
    if (elemento) { cerrar(); actual = { texto: elemento[1], suelto: true }; continue; }
    if (actual) actual.texto += ' ' + renglon.trim();
    else actual = { texto: renglon.trim(), suelto: false };
  }
  cerrar();
  return parrafos;
}

// De un componente, lo que dicen los párrafos, las listas y los carteles
// (`app-cartel`, sin sus ranuras) de su plantilla, no sus títulos, rótulos,
// botones ni celdas, y las cadenas largas del código, como las respuestas de la
// ayuda; sin comentarios, etiquetas ni lo que calcula Angular, que cuenta como
// una palabra. Lo que solo se oye (`sr-only`) tampoco: se mide lo que se lee, y
// una fórmula que se ve y se dice con palabras contaría dos veces. En
// «@for (…) {{{ t }}}», la primera llave abre el bloque: la interpolación
// empieza en las dos últimas, y así el bloque se quita entero, sin dejar su
// cabeza como si fuera prosa.
function prosaDeComponente(texto) {
  const parrafos = [];
  for (const m of texto.matchAll(/template:\s*`([\s\S]*?)`\s*[,}]/g)) {
    const plantilla = m[1]
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<blockquote\b[\s\S]*?<\/blockquote>/g, '')
      .replace(/<button\b[\s\S]*?<\/button>/g, ' ')
      .replace(/<span class="sr-only">[^<]*<\/span>/g, ' ')
      .replace(/<(code|pre|svg|style)\b[\s\S]*?<\/\1>/g, ` ${CITA} `)
      .replace(/\{\{(?!\{)[\s\S]*?\}\}/g, ` ${CITA} `)
      .replace(ENTRE_COMILLAS, CITA);
    for (const e of [/<(p|li|dd|figcaption)\b[^>]*>([\s\S]*?)<\/\1>/g, /<(app-cartel)\b[^>]*>([\s\S]*?)<\/\1>/g].flatMap((r) => [...plantilla.matchAll(r)])) {
      // El rótulo en negrita que abre un párrafo («El reparto.») lo nombra, y
      // no es una oración suya.
      const sinRotulo = e[2].replace(/^\s*<strong\b[^>]*>\s*(?:[^\s<.]+\s+){0,2}[^\s<.]+\.\s*<\/strong>/, ' ');
      const leidas = alternativas(sinRotulo.replace(/<([\w-]+) (?:accion|nota)\b[^>]*>[\s\S]*?<\/\1>/g, ' ').replace(/@let\s[^;]*;/g, ' ')).map((a) => a
        .replace(/<[^>]+>/g, ' ')
        .replace(/@(?:if|for|switch|case|let)\b[^{]*\{|\}\s*@else(?:\s+if\b[^{]*)?\s*\{|@default\s*\{|\}/g, ' ')
        .replace(/&nbsp;|\\u00a0/g, ' ').replace(/&[a-z]+;/g, ' ')
        .replace(/\s+([,.;:)])/g, '$1').replace(/\s+/g, ' ').trim()).filter((t) => /\p{L}/u.test(t));
      // De un párrafo con ramas se mide la que más se aparta de los topes: la
      // que lleva la oración más larga, más oraciones o más palabras.
      const desborde = (t) => Math.max(...oracionesDe(t).map((o) => palabrasDe(o).length / 35), oracionesDe(t).length / 5, palabrasDe(t).length / 100);
      const t = leidas.sort((a, b) => desborde(b) - desborde(a))[0];
      if (t) parrafos.push({ texto: t, suelto: e[1] === 'li' });
    }
  }
  parrafos.push(...cadenasLargas(texto.replace(/template:\s*`[\s\S]*?`\s*[,}]/g, '')));
  return parrafos;
}

// Lo que se lee de un trozo de plantilla, rama a rama: con un `@if … { … }
// @else { … }` o un `@switch`, un texto por rama, cada uno con lo de antes y lo
// de después, y sin la rama si no hay `@else`. Las llaves de las
// interpolaciones ya no están. Como mucho, 64 lecturas.
function alternativas(t) {
  const m = /@(if|switch)\b/.exec(t);
  if (!m) return [t];
  const cierre = (desde) => {
    let hondo = 0;
    for (let i = desde; i < t.length; i++) {
      if (t[i] === '{') hondo++;
      else if (t[i] === '}' && --hondo === 0) return i;
    }
    return -1;
  };
  const ramas = [];
  let i = t.indexOf('{', m.index), fin = cierre(i);
  if (i < 0 || fin < 0) return [t];
  if (m[1] === 'switch') {
    const cuerpo = t.slice(i + 1, fin);
    for (const c of cuerpo.matchAll(/@(?:case\b[^{]*|default\s*)\{/g)) {
      const desde = i + 1 + c.index + c[0].length - 1, hasta = cierre(desde);
      if (hasta > 0) ramas.push(t.slice(desde + 1, hasta));
    }
  } else {
    ramas.push(t.slice(i + 1, fin));
    let conElse = false;
    for (let resto; (resto = /^\s*@else(\s+if\b[^{]*)?\s*\{/.exec(t.slice(fin + 1)));) {
      i = fin + 1 + resto[0].length - 1;
      fin = cierre(i);
      if (fin < 0) return [t];
      ramas.push(t.slice(i + 1, fin));
      if (!resto[1]) { conElse = true; break; }
    }
    if (!conElse) ramas.push('');
  }
  const antes = t.slice(0, m.index), despues = t.slice(fin + 1);
  return ramas.flatMap((r) => alternativas(antes + r + despues)).slice(0, 64);
}

// Las cadenas del código con seis palabras o más: las respuestas de la ayuda,
// lo sembrado. Las de plantilla, con lo que calculan contado como una palabra.
// Ni el trazo de un icono ni las clases de un elemento son prosa: unas clases
// son palabras sueltas en minúscula, sin tilde ni puntuación, y casi todas
// llevan un guion («max-w-lectura») o alguna empieza por «@» («@container»).
const NO_ES_PROSA = /^(?=.*\d)[MmLlHhVvCcSsQqTtAaZz\d\s.,-]+$|\[|\b[a-z][\w-]*:[a-z]/;
const sonClases = (t) => {
  const piezas = t.split(' ');
  return piezas.every((x) => /^@?[a-z0-9][a-z0-9/.%_-]*$/.test(x))
    && (piezas.some((x) => x.startsWith('@')) || piezas.filter((x) => x.includes('-')).length * 2 >= piezas.length);
};
const esFrase = (t) => /\p{L}[,.;»]*\s+«?\p{L}/u.test(t) && !/[<>{}=]/.test(t) && !NO_ES_PROSA.test(t) && !sonClases(t);
function cadenasLargas(codigo) {
  const sinComentarios = codigo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/([^:'"`\\])\/\/[^'"`\n]*$/gm, '$1');
  const cadenas = [];
  for (const m of sinComentarios.matchAll(/'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)) {
    const t = (m[1] ?? m[2]).replace(/\$\{[^}]*\}/g, CITA).replace(/\\u00a0/g, ' ').replace(/\\n/g, ' ')
      .replace(ENTRE_COMILLAS, CITA).replace(/\s+/g, ' ').trim();
    if ((t.match(/\p{L}+/gu) || []).length >= 6 && esFrase(t)) cadenas.push({ texto: t, suelto: false });
  }
  return cadenas;
}

// Los comentarios de un guion: los renglones seguidos de `//` hacen un párrafo,
// y cada bloque `/* */` o `<!-- -->`, otro.
function comentariosDe(texto) {
  const parrafos = [];
  let actual = [];
  const cerrar = () => { if (actual.length) parrafos.push({ texto: actual.join(' '), suelto: false }); actual = []; };
  for (const renglon of texto.split('\n')) {
    const m = renglon.match(/^\s*\/\/\s?(.*)$/);
    if (m && m[1].trim()) actual.push(m[1].trim()); else cerrar();
  }
  cerrar();
  for (const m of texto.matchAll(/\/\*+([\s\S]*?)\*\/|<!--([\s\S]*?)-->/g)) {
    const t = (m[1] ?? m[2]).replace(/^\s*\*\s?/gm, '').replace(/\s+/g, ' ').trim();
    if (t && !/^(?:indice|definicion|arranque|comprobaciones|bandas|aparato)[:\w-]*$/.test(t)) parrafos.push({ texto: t, suelto: false });
  }
  return parrafos.map((p) => ({ ...p, texto: p.texto.replace(/`[^`]*`/g, CITA).replace(ENTRE_COMILLAS, CITA) }));
}

// ---------------------------------------------------------------------------
// Las oraciones de un párrafo: acaban en punto, cierre de interrogación o de
// exclamación, seguidos de un espacio y de lo que abre otra (una mayúscula, un
// signo de apertura o una cifra); el punto de «vs.», la única abreviatura que
// se admite, no cierra. Un elemento de lista es un párrafo propio (`suelto`).
export function oracionesDe(texto) {
  return texto.split(/(?<=[.?!][»”’)]*)(?<!(?<!\p{L})vs\.)\s+(?=[\p{Lu}¿¡«“(\p{N}])/u)
    .map((o) => o.trim()).filter((o) => /[\p{L}\p{N}]/u.test(o));
}

// Una huella, una sal o un eslabón (un tramo hexadecimal de ocho cifras o más,
// con letras y cifras) cuenta como una palabra, como una cita: si se partiera
// en sus tramos de letras y de cifras, una huella de 64 sumaría unas treinta.
export const palabrasDe = (texto) =>
  texto.match(/(?<![\p{L}\p{N}])(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{8,}(?![\p{L}\p{N}])|\p{L}[\p{L}\p{M}'’-]*|\p{N}+(?:[.,]\p{N}+)*/gu) || [];

// Las sílabas de una palabra, por sus núcleos: dos vocales abiertas van en
// sílabas distintas; una cerrada átona junto a otra vocal hace diptongo, y una
// cerrada con tilde, hiato. La «u» de «que», «qui», «gue» y «gui» no suena, y
// la «y» ante vocal es consonante.
export function silabasDe(palabra) {
  const p = palabra.toLowerCase().replace(/([qg])u(?=[eiéí])/g, '$1').replace(/y(?=[aeiouáéíóú])/g, 'ʝ');
  let n = 0;
  let antes = null; // 'a' abierta, 'c' cerrada átona, 't' cerrada tónica; null tras una consonante
  for (const c of p) {
    if ('aeoáéó'.includes(c)) { if (antes === null || antes === 'a' || antes === 't') n++; antes = 'a'; }
    else if ('iuüy'.includes(c)) { if (antes === null) n++; antes = 'c'; }
    else if ('íú'.includes(c)) { n++; antes = 't'; }
    else antes = null;
  }
  return Math.max(1, n);
}

const GERUNDIO = /(?:ando|iendo|yendo|ándo\p{L}+|iéndo\p{L}+|yéndo\p{L}+)$/u;
const NO_GERUNDIOS = new Set(['cuando', 'cuándo', 'mando', 'comando', 'bando', 'blando', 'nefando', 'contrabando', 'ando', 'remiendo',
  'fernando', 'armando', 'orlando', 'rolando']);
const NO_ADVERBIOS = new Set(['mente', 'demente', 'clemente', 'inclemente', 'vehemente', 'lamente', 'aumente', 'comente', 'documente',
  'implemente', 'incremente', 'argumente', 'experimente', 'complemente', 'alimente', 'cimente', 'fermente', 'segmente', 'atormente',
  'fomente', 'reglamente', 'sedimente', 'suplemente', 'cumplimente', 'parlamente']);
const INTENSIFICADORES = new Set(['muy', 'tan', 'sumamente', 'enormemente', 'extremadamente', 'tremendamente', 'increíblemente', 'terriblemente',
  'altamente', 'completamente', 'totalmente', 'absolutamente']);
const CONECTORES = /^(?:además|pero|y|o|ni|así|así que|así pues|por eso|por ello|por tanto|por lo tanto|por consiguiente|en consecuencia|aun así|en cambio|sin embargo|no obstante|con todo|de hecho|en realidad|por ejemplo|es decir|esto es|luego|entonces|asimismo|también|incluso|ahora bien|por último|primero|después|finalmente|en definitiva|en resumen|pues|o sea|al contrario|por otro lado|por otra parte|por su parte|a su vez|en este sentido|en este contexto|igualmente|del mismo modo|de este modo|de esta forma|de ahí|aunque|mientras tanto|en fin)(?!\p{L})/iu;

// Los rasgos de una lista de párrafos, con el tope de palabras de su género.
// Un bloque de texto de la interfaz no pasa de tres oraciones, ni un párrafo de
// la prosa extensa: cuántos pasan se cuenta en todos los géneros, y no tienen
// meta la ayuda, las fichas, los comentarios ni el sembrado.
export function medir(parrafos, tope = 50) {
  const oraciones = [], largosDeParrafo = [];
  let parrafosLargos = 0, bloquesLargos = 0;
  for (const p of parrafos) {
    const suyas = oracionesDe(p.texto), n = palabrasDe(p.texto).length;
    oraciones.push(...suyas);
    if (n > 100 || suyas.length > 5) parrafosLargos++;
    if (!p.suelto) {
      largosDeParrafo.push(n);
      if (suyas.length > 3) bloquesLargos++;
    }
  }
  const prosa = oraciones.join(' ');
  const palabras = palabrasDe(prosa);
  const conLetra = palabras.filter((w) => /\p{L}/u.test(w));
  const largos = oraciones.map((o) => palabrasDe(o).length);
  const n = palabras.length || 1;
  const porMil = (k) => 1000 * k / n;
  const cuantas = (f) => conLetra.filter((w) => f(w.toLowerCase())).length;
  const mediaDe = (xs) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
  const deCadaCien = (algunas) => oraciones.length ? 100 * algunas.length / oraciones.length : 0;
  const signos = (re) => (prosa.match(re) || []).length;
  const comas = signos(/,/g);
  const puntos = signos(/\.(?=\s|$)/g);
  const pausas = comas + puntos + signos(/;/g) + signos(/(?<!\d):(?!\d)/g) + signos(/[?!…()—]/g);
  const silabas = conLetra.reduce((a, w) => a + silabasDe(w), 0);
  const apertura = (o) => {
    const coma = o.indexOf(',');
    if (coma < 0) return false;
    const antes = o.slice(0, coma);
    const k = palabrasDe(antes).length;
    return k >= 1 && k <= 5 && !/[.;:?!()«»—]/.test(antes);
  };
  return {
    palabras: palabras.length,
    oraciones: oraciones.length,
    media: mediaDe(largos),
    variacion: largos.length ? 100 * Math.sqrt(mediaDe(largos.map((l) => (l - mediaDe(largos)) ** 2))) / mediaDe(largos) : 0,
    cortas: deCadaCien(largos.filter((l) => l <= 10)),
    largas: deCadaCien(largos.filter((l) => l >= 40)),
    sobreElTope: largos.filter((l) => l > tope).length,
    parrafo: mediaDe(largosDeParrafo),
    parrafosLargos,
    bloquesLargos,
    gerundios: porMil(cuantas((w) => GERUNDIO.test(w) && !NO_GERUNDIOS.has(w))),
    mente: porMil(cuantas((w) => w.length > 6 && w.endsWith('mente') && !NO_ADVERBIOS.has(w))),
    intensificadores: porMil(cuantas((w) => INTENSIFICADORES.has(w))),
    comaYPunto: pausas ? 100 * (comas + puntos) / pausas : 0,
    puntoYComa: porMil(signos(/;/g)),
    dosPuntos: porMil(signos(/(?<!\d):(?!\d)/g)),
    parentesis: porMil(signos(/\(/g)),
    inflesz: oraciones.length && conLetra.length ? 206.835 - 62.3 * silabas / conLetra.length - n / oraciones.length : 0,
    aperturas: deCadaCien(oraciones.filter(apertura)),
    conectores: deCadaCien(oraciones.filter((o) => CONECTORES.test(o.replace(/^[¿¡«“(]+/, '')))),
    que: porMil(cuantas((w) => w === 'que'))
  };
}

// Un documento de un género: su fichero, y las secciones que se miden de él.
const ficheroDe = (documento) => typeof documento === 'string' ? documento : documento.fichero;
export const nombreDe = (documento) => typeof documento === 'string' ? documento
  : `${documento.fichero} (${documento.solo ? 'solo' : 'sin'} «${(documento.solo ?? documento.sin).join('» y «')}»)`;

// Lo que se mide de un documento en Markdown: entero o, con `solo` o `sin`,
// las secciones de segundo nivel que se nombran o las demás, con lo que va
// antes del primer epígrafe entre las demás.
export function seccionesDe(texto, documento) {
  if (typeof documento === 'string') return texto;
  return texto.split(/^(?=## )/m).filter((parte) => {
    const titulo = parte.startsWith('## ') ? parte.slice(3, parte.indexOf('\n') < 0 ? undefined : parte.indexOf('\n')).trim() : null;
    return documento.solo ? titulo !== null && documento.solo.includes(titulo) : titulo === null || !documento.sin.includes(titulo);
  }).join('');
}

// La prosa de un documento, según su género y su tipo.
export function prosaDe(ruta, texto, genero) {
  if (genero.comentarios) return comentariosDe(texto);
  if (genero.sembrado) return cadenasLargas(texto);
  return ruta.endsWith('.md') ? prosaDeMarkdown(texto) : prosaDeComponente(texto);
}

// Lo que pasa de su sitio en un documento, para buscarlo sin leerlo entero:
// cada oración por encima del tope de su género y cada párrafo de más de cien
// palabras o cinco oraciones, con su principio y su medida. Con `bloque`, el
// tope de oraciones de un bloque de la interfaz, también los que pasan de él.
export function loQuePasa(documento, parrafos, tope, bloque = Infinity) {
  const principio = (t) => { const ps = t.split(' '); return ps.length > 12 ? `${ps.slice(0, 12).join(' ')}…` : t; };
  const pasa = [];
  for (const p of parrafos) {
    const suyas = oracionesDe(p.texto);
    const n = palabrasDe(p.texto).length;
    if (n > 100 || suyas.length > 5) pasa.push(`${documento}: párrafo de ${n} palabras y ${suyas.length} oraciones: «${principio(p.texto)}»`);
    else if (!p.suelto && suyas.length > bloque) pasa.push(`${documento}: bloque de ${suyas.length} oraciones: «${principio(p.texto)}»`);
    for (const o of suyas) {
      const k = palabrasDe(o).length;
      if (k > tope) pasa.push(`${documento}: oración de ${k} palabras: «${principio(o)}»`);
    }
  }
  return pasa;
}

// Si una medida sale de su banda, y cuánto.
const lejos = (valor, banda) => !Array.isArray(banda) ? 0
  : Math.max(0, banda[0] === null ? 0 : banda[0] - valor, banda[1] === null ? 0 : valor - banda[1]);
export const fuera = (valor, banda) => lejos(valor, banda) > 0;

// Los rasgos principales: mientras su texto no alcance la banda, un cambio no
// lo aleja de ella más que su margen, la décima parte de lo que va del
// percentil 5 al 95 del rasgo entre los documentos de Zovilop.
const PRINCIPALES = ['media', 'cortas', 'largas', 'sobreElTope', 'parrafosLargos', 'inflesz'];
export function margenDe(valores) {
  const v = [...valores].sort((a, b) => a - b), p = (q) => v[Math.min(v.length - 1, Math.floor(q * v.length))] ?? 0;
  return (p(0.95) - p(0.05)) / 10;
}
export const seAleja = (antes, ahora, banda, margen) => lejos(ahora, banda) > lejos(antes, banda) + margen;

// ---------------------------------------------------------------------------
// La orden.
if (import.meta.main) {
  const { opcion, tiene } = leerArgumentos({ conValor: ['--solo', '--desde'], sinValor: ['--detalle'] });
  const solo = opcion('solo', null);
  const desde = opcion('desde', null);
  const detalle = tiene('detalle');

  // Las listas salen del disco, y no de git, que no contesta en una copia sin
  // su historia, como el ZIP de GitHub.
  const ficherosDe = (g) => {
    if (!g.comentarios && !g.pantallas) return g.documentos;
    const suyos = (g.pantallas ? ['src/components'] : ['src', 'herramientas', 'pruebas'])
      .flatMap((c) => readdirSync(join(RAIZ, c), { recursive: true }).map((f) => `${c}/${f.replaceAll('\\', '/')}`)).sort();
    const deOtro = new Set(GENEROS.flatMap((o) => o.documentos ?? []).map(ficheroDe));
    return suyos.filter((f) => g.pantallas ? f.endsWith('.ts') && !deOtro.has(f) : /\.(ts|mjs)$/.test(f));
  };
  const leer = (ruta, ref) => {
    if (!ref) return existsSync(join(RAIZ, ruta)) ? readFileSync(join(RAIZ, ruta), 'utf8') : null;
    const r = spawnSync('git', ['show', `${ref}:./${ruta}`], { cwd: RAIZ, encoding: 'utf8' });
    return r.status === 0 ? r.stdout : null;
  };
  // Lo que empieza por un guion, `git` lo leería como una opción suya (la de
  // escribir en un fichero, por ejemplo), y no como una revisión.
  if (desde !== null && (desde.startsWith('-') || spawnSync('git', ['rev-parse', '--verify', '--quiet', desde], { cwd: RAIZ }).status !== 0)) {
    parar(`--desde no encuentra «${desde}» en git.`);
  }

  const elegidos = GENEROS.map((g) => ({ ...g, ficheros: ficherosDe(g) }))
    .map((g) => ({ ...g, ficheros: !solo || solo === g.id ? g.ficheros : g.ficheros.filter((f) => ficheroDe(f) === solo) }))
    .filter((g) => g.ficheros.length);
  if (!elegidos.length) parar(`--solo pide un género (${GENEROS.map((g) => g.id).join(', ')}) o uno de sus documentos, y ha recibido «${solo}».`);

  const numero = (v, unidad) => `${Number.isInteger(v) ? v : v.toFixed(1).replace('.', ',')}${unidad ? '\u00a0' + unidad : ''}`;
  // Con `--desde`, el margen de cada rasgo principal, con los documentos de
  // todos los géneros que tienen bandas de prosa. Sin los ficheros que no
  // llevan ninguna, que contarían como ceros.
  const porDocumento = !desde ? [] : GENEROS.filter((g) => !g.comentarios && !g.sembrado).flatMap((g) => ficherosDe(g).flatMap((d) => {
    const texto = leer(ficheroDe(d));
    return texto === null ? [] : [medir(prosaDe(ficheroDe(d), seccionesDe(texto, d), g), g.bandas.tope ?? 50)];
  })).filter((m) => m.oraciones);
  const margenes = Object.fromEntries(PRINCIPALES.map((id) => [id, margenDe(porDocumento.map((m) => m[id]))]));
  for (const g of elegidos) {
    const tope = g.bandas.tope ?? 50;
    const medidas = [], todos = [], antes = [], largos = [];
    for (const d of g.ficheros) {
      const f = ficheroDe(d);
      const texto = leer(f);
      if (texto === null) { console.log(`  (no está ${f})`); continue; }
      const parrafos = prosaDe(f, seccionesDe(texto, d), g);
      todos.push(...parrafos);
      medidas.push([nombreDe(d), medir(parrafos, tope)]);
      if (desde) { const previo = leer(f, desde); if (previo !== null) antes.push(...prosaDe(f, seccionesDe(previo, d), g)); }
      if (detalle && !g.comentarios) largos.push(...loQuePasa(nombreDe(d), parrafos, tope, g.bandas.bloquesLargos ? 3 : Infinity));
    }
    const total = medir(todos, tope);
    const previo = desde && antes.length ? medir(antes, tope) : null;
    console.log(`\n${g.nombre}: ${medidas.length} ${medidas.length === 1 ? 'documento' : 'documentos'}, ${total.palabras} palabras y ${total.oraciones} oraciones`);
    for (const r of RASGOS) {
      const banda = r.id === 'sobreElTope' ? (g.bandas.tope ? [null, 0] : undefined) : g.bandas[r.id];
      const valor = total[r.id];
      const aleja = previo && PRINCIPALES.includes(r.id) && seAleja(previo[r.id], valor, banda, margenes[r.id]);
      const marca = !fuera(valor, banda) ? '' : aleja ? '  ← fuera, y se aleja más que su margen' : '  ← fuera';
      const cambio = previo ? `  (antes, ${numero(previo[r.id], r.unidad)})` : '';
      const escrita = r.id === 'sobreElTope' && banda ? `ninguna de más de ${tope} palabras` : bandaEscrita(banda, r.unidad, r.casos);
      console.log(`  ${r.nombre.padEnd(52)} ${numero(valor, r.unidad).padStart(9)}   ${escrita}${marca}${cambio}`);
    }
    if (medidas.length > 1 && !g.comentarios) {
      console.log('  Por documento: palabras, oraciones, media, de cuarenta o más, por encima del tope e INFLESZ');
      for (const [f, m] of medidas) {
        console.log(`    ${f.padEnd(44)} ${String(m.palabras).padStart(6)} ${String(m.oraciones).padStart(5)} ${numero(m.media, '').padStart(6)} ${numero(m.largas, '%').padStart(8)} ${String(m.sobreElTope).padStart(3)} ${numero(m.inflesz, '').padStart(6)}`);
      }
    }
    if (largos.length) {
      console.log('  Lo que pasa del tope, con su principio:');
      for (const l of largos) console.log(`    ${l}`);
    }
  }
  console.log('\nSolo informa: un texto que se lee bien y sale de su banda se decide caso por caso (`diseno/estilo.md`).');
}
