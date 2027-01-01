// `compila`, la prosa frente al código. Vigila que:
//   - los documentos y la portada digan las cifras y las garantías de las
//     reglas;
//   - lo que citan los comentarios y los manuales exista;
//   - la tabla de las comprobaciones, los índices y los valores del guion de
//     arranque estén al día (`npm run documentacion` los reescribe);
//   - cada divergencia del diseño tenga su fila y su sitio en el código;
//   - los enlaces entre documentos lleven a un fichero y a un apartado que
//     existen.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { arranqueDe, bloqueDe, COMPROBARLA, CON_INDICE, definicionDe, ENTRAR, enRenglones, enumeradas, indiceDe, modulosDe, primeraFrase, rotulo, SELECCION, SIN_NAVEGADOR, tablaDeComprobaciones, tablaDeModulos, valoresDelArranque, VERLA } from '../../herramientas/documentacion.mjs';
import { COLUMNAS, documentosDeCadaGenero, EXCEPCIONES, faltasDe, renglonesLargos, tablaDeBandas, VETOS } from '../../herramientas/estilo.mjs';
import { PUERTO } from '../../herramientas/estatico.mjs';
import { IMAGENES } from '../../herramientas/imagenes.mjs';
import { enCifras, PUERTO_DE_DESARROLLO, salvo } from '../comun.mjs';
import { FASES_CON_SEMANA, FASES_DEL_CALENDARIO, INICIOS_CONVOCABLES, SEMANAS_EN_LETRA } from '../../src/services/calendario.ts';
import { apartadasDelSuelo, cifrasDeConfig, configAlNacer, DIAS_DE_OLVIDO, ESPERA_DE_LA_FIRMA_EN_LETRA, ESPERA_DEL_VOTO_EN_LETRA, ESPERA_FIRMA_MS, ESPERA_VOTO_MS, LARGO_DE_UN_MOTIVO, MARCO_POR_DEFECTO, MINIMO_DE_UNA_CONTRIBUCION, PRECIO_MAXIMO_POR_USUARIO, SUELO_DE_CARACTERES } from '../../src/services/reglas.ts';
import { ALFABETO_CLAVE, INTENTOS_DEL_CODIGO, LARGO_CLAVE, LARGO_DEL_CODIGO } from '../../src/services/alta.ts';
import { LARGO_DE_UN_ENUNCIADO, LARGO_DE_UN_NOMBRE, LARGO_DE_UN_NOMBRE_COMPLETO, LARGO_DE_UN_VINCULO } from '../../src/services/comicios.ts';
import { LARGO_DE_UN_MENSAJE } from '../../src/services/mensajeria.ts';
import { CLAVE_ESTADO } from '../../src/services/sesion.ts';
import { puntuacion } from '../../src/services/nucleo.ts';
import { MANUALES } from '../../src/components/manuales.ts';
import { documentoDelManual } from '../../src/components/secciones-del-manual.ts';
import { EN_EL_REPOSITORIO, LO_QUE_LE_FALTA } from '../../src/components/ui/en-el-repositorio.ts';
import { enElRepositorio } from '../../src/components/ui/direcciones.ts';
import { AQUI, arbolDe, arranque, cadaNodo, comprobaciones, deCorrido, DEL_PROYECTO, desdeAqui, DOCUMENTOS, enElFuente, esComentario, fichaDeCita, ficheros, ficherosConElIndice, fuenteDe, funcionamiento, GUIONES, indice, leer, manuales, ninguno, ok, paqueteDeNpm, RAIZ, readme, readmePruebas, readmeRaiz, renglonDe, sinProsa, ts } from './base.mjs';

const README = deCorrido(readme), FUNCIONAMIENTO = deCorrido(funcionamiento), DE_LA_RAIZ = deCorrido(readmeRaiz);
// Lo que casa la expresión en un texto, o nada.
const dice = (texto, re) => texto.match(re)?.[1] ?? '';
// El bloque que un documento lleva entre sus marcas es el que escribe `npm run
// documentacion`; si no, qué le falta y qué le sobra.
const alDia = (texto, marca, debido, t) => {
  const puesto = bloqueDe(texto, marca), [hay, toca] = [puesto, debido].map(b => (b ?? '').split('\n'));
  ok(debido !== undefined && puesto === debido, t + (debido === undefined ? ': no se encuentra de qué escribirlo'
    : puesto === undefined ? `: faltan las marcas de «${marca}»`
    : puesto === debido ? ''
    : salvo(toca.filter(l => !hay.includes(l)), '; faltan ', ' ') + salvo(hay.filter(l => !toca.includes(l)), '; sobran ', ' ') + '; `npm run documentacion` lo reescribe'));
};
// Un documento sin lo de sus bloques cercados, que es un ejemplo para teclear y
// no una cita, un enlace ni un título; cada renglón, en su sitio. Y las anclas
// de sus títulos.
const sinCercados = (texto) => {
  let cercado = false;
  return texto.split('\n').map((l) => {
    if (/^\s*```/.test(l)) { cercado = !cercado; return ''; }
    return cercado ? '' : l;
  }).join('\n');
};
const anclasDe = (texto) => new Set([...sinCercados(texto).matchAll(/^#{1,6} (.+)$/gm)].map((m) => rotulo(m[1])));

// La clave va sin `0/O` ni `1/I/L`, porque «se dicta en una mesa de altas».
console.log('\n— Y la clave de alta es como `funcionamiento.md` la describe —');
{
  const largo = enCifras(dice(FUNCIONAMIENTO, /([a-zá-úñ]+) caracteres de un alfabeto/));
  ok(largo === LARGO_CLAVE, `dice ${largo} caracteres, y la clave lleva ${LARGO_CLAVE}`);

  // Los excluidos se leen del documento, no se copian aquí.
  const excluidos = [...(FUNCIONAMIENTO.match(/sin `([^`]+)` ni `([^`]+)`/) || []).slice(1).join('/')]
    .filter(c => /[A-Z0-9]/.test(c));
  const presentes = excluidos.filter(c => ALFABETO_CLAVE.includes(c));
  ok(excluidos.length === 5 && presentes.length === 0,
     `y los ${excluidos.length} caracteres que promete excluir (${excluidos.join(', ')}) no están en el alfabeto${salvo(presentes, ': sí están ')}`);
}

// La espera de un duelo, la de firmar una contribución y los topes de lo que se
// escribe no los configura nadie.
console.log('\n— Y las cifras que prometen los documentos son las de sus reglas —');
{
  const voto = ESPERA_VOTO_MS / 1000;
  const firma = ESPERA_FIRMA_MS / 60_000;
  const segundos = enCifras(dice(FUNCIONAMIENTO, /juzgar cuesta ([a-zá-úñ]+) segundos/));
  ok(segundos === voto, `\`funcionamiento.md\` dice que juzgar cuesta ${segundos} segundos, y la regla espera ${voto}`);
  const minutos = enCifras(dice(FUNCIONAMIENTO, /firmar cuesta ([a-zá-úñ]+) minutos/));
  ok(minutos === firma, `que firmar cuesta ${minutos} minutos, y la regla espera ${firma}`);
  const enLaRaiz = enCifras(dice(DE_LA_RAIZ, /un duelo, ([a-zá-úñ]+) segundos de espera/));
  ok(enLaRaiz === voto, `y el README de la raíz, que un duelo pide ${enLaRaiz} segundos de espera`);
  // El plazo del olvido programado, un derecho del decálogo, lo fija la DEMO.
  const plazos = [['el README de la raíz', DE_LA_RAIZ], ['`funcionamiento.md`', FUNCIONAMIENTO], ['la tabla de divergencias', README]]
    .flatMap(([donde, texto]) => [...texto.matchAll(/(\d+) días naturales/g)].map((m) => [donde, Number(m[1])]));
  const otrosPlazos = plazos.filter(([, n]) => n !== DIAS_DE_OLVIDO).map(([donde, n]) => `${donde} (${n})`);
  ok(new Set(plazos.map(([donde]) => donde)).size === 3 && otrosPlazos.length === 0,
     `y los tres, el plazo del olvido programado: ${DIAS_DE_OLVIDO} días naturales${salvo(otrosPlazos, '; no ')}`);

  // Y los límites que el servicio aplica sin que nadie los configure, que los
  // documentos y los manuales dan donde hablan de cada campo. Cada uno, con cómo
  // lo dicen, la regla y cuántas veces lo dan al menos: la cifra es siempre la
  // de la regla, y ninguno deja de decirse.
  const LIMITES = [
    ['el tope de un vínculo', /vínculo[^.]*?\b(\d+) caracteres/gi, LARGO_DE_UN_VINCULO, 5],
    ['el de un motivo', /motivo[^.]*?\b(\d+) caracteres/gi, LARGO_DE_UN_MOTIVO, 5],
    ['el de un mensaje o un aviso', /(?:mensaje admite|(?:tu nombre|la Dirección|fechado,) y tiene) (\d+) caracteres/gi, LARGO_DE_UN_MENSAJE, 7],
    ['el del enunciado', /una línea de (\d+) caracteres/gi, LARGO_DE_UN_ENUNCIADO, 2],
    ['el del nombre de una casa o de un comicio', /nombre(?: de una casa o de un comicio tiene| tiene que ser único en tu casa y tener| de) (\d+) caracteres/gi, LARGO_DE_UN_NOMBRE, 3],
    ['el del nombre de quien funda una casa', /(?:Anfitrión, en|funda la casa,|la casa, en) (\d+)/gi, LARGO_DE_UN_NOMBRE_COMPLETO, 2],
    ['el suelo de la extensión en el marco', /no baja de (\d+) caracteres/gi, SUELO_DE_CARACTERES, 2],
    ['entre cuántas fechas se elige un inicio', /las ([a-zá-úñ]+) próximas fechas/gi, INICIOS_CONVOCABLES, 3],
    ['cuántos intentos admite un código', /\b(?:admite|tienes|sus) ([a-zá-úñ]+) intentos/gi, INTENTOS_DEL_CODIGO, 4],
    ['cuántas cifras lleva', /(?:código personal(?:\.\*\*| de)|porque) ([a-zá-úñ]+) cifras/gi, LARGO_DEL_CODIGO, 3],
    ['desde cuántas contribuciones aparta alguna el suelo', /desde ([a-zá-úñ]+) contribuciones/gi, [...Array(1000).keys()].find((n) => apartadasDelSuelo(n) > 0), 3],
    ['el mínimo de una contribución', /contribución (?:lleva de|lleva al menos|necesita al menos) (\d+) caracteres/gi, MINIMO_DE_UNA_CONTRIBUCION, 3],
    ['cuántos caracteres lleva la clave de alta', /Clave de alta\.\*\* Los ([a-zá-úñ]+) caracteres/gi, LARGO_CLAVE, 1],
    ['el tope del precio máximo', /hasta ([\d.]+) (?:por participante|y con cuatro decimales)/gi, PRECIO_MAXIMO_POR_USUARIO, 2]
  ];
  const cifrasDe = (patron, texto) => [...deCorrido(texto).matchAll(patron)].map((m) => Number(m[1].replaceAll('.', '')) || enCifras(m[1]));
  for (const [cual, patron, regla, minimo] of LIMITES) {
    const dichas = [['el README', readme], ['`funcionamiento.md`', funcionamiento], ...manuales].flatMap(([donde, texto]) => cifrasDe(patron, texto).map((n) => [donde, n]));
    const otras = dichas.filter(([, n]) => n !== regla).map(([donde, n]) => `${donde} (${n})`);
    ok(dichas.length >= minimo && otras.length === 0,
       `${cual}, ${regla}, como lo exige el servicio (veces que lo dan los documentos y los manuales: ${dichas.length})${salvo(otras, '; no: ')}`);
  }
  ok(cifrasDe(LIMITES[0][1], 'El vínculo cabe en\n39 caracteres. Un mensaje admite 500 caracteres. Su vínculo, pasado de 41 caracteres.').join() === '39,41',
     '  y el detector toma la cifra de la oración que nombra el límite, también partida en dos renglones, y no la de otra');

  // Y con qué nace un comicio, con el marco de fábrica: lo que declara su acta,
  // que cita `funcionamiento.md`, y lo que dice la tabla de divergencias.
  const nace = configAlNacer(MARCO_POR_DEFECTO), { caracteresMin, caracteresMax } = MARCO_POR_DEFECTO;
  ninguno([`«${cifrasDeConfig(nace)}»`, `nace con un tope de ${nace.maxCaracteres} caracteres, el marco de fábrica admite de ${caracteresMin} a ${caracteresMax},`,
    `(el ${nace.umbralParticipacion} % al nacer,`].filter((frase) => ![README, FUNCIONAMIENTO].some((texto) => texto.includes(frase))), 'y entre los dos dan las cifras con que nace un comicio', '; no: ');

  // Los manuales no pueden interpolar las dos esperas: cada «N segundos»
  // escrito en letra es la del voto, y cada «N minutos», la de la firma. Las
  // que hablan de otra cosa se nombran aquí, enteras, con su manual.
  const OTRAS = [
    ['participante.md', 'tardas veinte minutos'], ['participante.md', 'en diez segundos'],
    ['participante.md', 'un voto de tres segundos'], ['participante.md', 'probar en cinco minutos'],
    ['participante.md', 'entre diez y veinte minutos'], ['anfitrion.md', 'entre cinco y diez minutos']
  ];
  const desfasadas = [], vistas = new Set();
  let dichas = 0;
  for (const [f, crudo] of manuales) {
    const texto = deCorrido(crudo);
    const otras = OTRAS.filter(([m]) => m === f).map(([, frase]) => frase);
    for (const frase of otras) if (texto.includes(frase)) vistas.add(f + ': ' + frase);
    for (const m of texto.matchAll(/([A-Za-zÁÉÍÓÚáéíóúñ]+) (segundos|minutos)\b/g)) {
      const n = enCifras(m[1]);
      if (n === undefined || otras.some(frase => frase.includes(m[0]) && texto.indexOf(frase) <= m.index
        && m.index < texto.indexOf(frase) + frase.length)) continue;
      dichas++;
      if (n !== (m[2] === 'segundos' ? voto : firma)) desfasadas.push(`${f}: «${m[0]}»`);
    }
  }
  ok(dichas >= 10 && !desfasadas.length,
     `los manuales dicen las esperas en letra ${dichas} veces, todas las de la regla (${voto} s y ${firma} min)${salvo(desfasadas, ', salvo ')}`);
  ninguno(OTRAS.filter(([m, frase]) => !vistas.has(m + ': ' + frase)).map(([m, frase]) => `«${frase}» en ${m}`),
          `y las ${OTRAS.length} que hablan de otra cosa siguen escritas así`, ': falta ');
}

// Cuánto dura un comicio, cuánto esperan las salas y cuánto sigue publicado lo
// deciden reglas, y las pantallas lo cuentan. La cifra escrita en número se
// interpola de su constante, y la escrita en letra también, en letra
// (`SEMANAS_EN_LETRA`, `ESPERA_DEL_VOTO_EN_LETRA`, de `enLetra`): una copia a
// mano envejecería sin que nada fallara. Los README y los manuales, que no
// interpolan, se atan a las reglas más arriba.
console.log('\n— Y las pantallas no escriben a mano las cifras de sus reglas —');
{
  const portada = sinProsa(fuenteDe('components/portada.component.ts'));

  // Fuera de los comentarios, con mayúscula o sin ella. Los datos del ejemplo
  // de Transparencia (`muestra.ts`) son textos de contribuciones, no reglas.
  const LETRAS = [SEMANAS_EN_LETRA, ESPERA_DEL_VOTO_EN_LETRA, ESPERA_DE_LA_FIRMA_EN_LETRA];
  const aManoEn = (texto) => LETRAS.filter((letra) => sinProsa(texto).toLowerCase().includes(letra));
  const pantallas = ficheros.filter(([f]) => /[\\/]components[\\/].*\.ts$/.test(f) && !/[\\/]muestra\.ts$/.test(f));
  const aMano = pantallas.flatMap(([f, texto]) => aManoEn(texto).map((letra) => `${desdeAqui(f)}: «${letra}»`));
  ok(pantallas.length > 50 && aMano.length === 0,
     `ninguna de las ${pantallas.length} piezas de las pantallas escribe a mano «${LETRAS.join('», «')}»${salvo(aMano)}`);
  ok(aManoEn("const d = 'Firmar pide ' + 'Cinco minutos';\n// cuatro semanas\n<!-- treinta segundos -->\n`dura ${SEMANAS_EN_LETRA}`")
       .join('|') === ESPERA_DE_LA_FIRMA_EN_LETRA,
     '  y el detector caza la letra de una cadena, con mayúscula, y no la de un comentario ni la interpolada');

  const enNumero = (t) => [...t.matchAll(/\d[\d.]*(?:\s|&nbsp;)*días/g)].map((m) => m[0]);
  ninguno(pantallas.flatMap(([f, texto]) => enNumero(sinProsa(texto)).map((d) => `${desdeAqui(f)}: «${d}»`)), 'y ningún plazo en días va escrito en número');
  ok(enNumero("'Se publica todo durante 180 días.' a los 180&nbsp;días, 1.000 días").length === 3
     && enNumero('a los {{ diasDeOlvido }} días naturales').length === 0,
     '  y el detector caza la cifra pegada, con espacio duro o con millares, y no la interpolada');

  // Y la portada no cuenta ninguna, tampoco interpolada: de cifras lleva las
  // de la prueba del diseño y las de su comicio de ejemplo, que salen de su
  // cuenta. Cuánto espera un voto, cuántas semanas dura un comicio y a los
  // cuántos días se olvida el libro lo dicen la sala, el calendario y los
  // manuales.
  ninguno(['SEMANAS_EN_LETRA', 'ESPERA_DEL_VOTO_EN_LETRA', 'ESPERA_DE_LA_FIRMA_EN_LETRA', 'DIAS_DE_OLVIDO'].filter((regla) => portada.includes(regla)),
          'y la portada no cuenta las cifras de las reglas, tampoco interpoladas', ': usa ');
}

// Los puertos son el de `npm run dev`, que fija `angular.json` y donde miran
// las comprobaciones (`URL`, en `comun.mjs`, lo toma de allí), y el de
// `npm run preview`, que es el de `herramientas/estatico.mjs`.
console.log('\n— Y los puertos que cuentan los README son los del código —');
{
  const DEL_CODIGO = { dev: PUERTO_DE_DESARROLLO, preview: PUERTO };
  // El comentario de una orden va en el renglón de encima: se lee tras ella.
  const puertosDichos = (texto) => [...texto.replace(/^# (.*)\n(npm run \w+)$/gm, '$2 $1')
    .matchAll(/`?npm run (dev|preview)`?[^\n]*?(?:\bpuerto |\/\/localhost:)(\d+)/g)].map(m => [m[1], Number(m[2])]);
  const dichos = [['el README de la raíz', readmeRaiz], ['el README', readme], ['el de las comprobaciones', readmePruebas], ['`AGENTS.md`', leer('..', 'AGENTS.md')]]
    .flatMap(([donde, texto]) => puertosDichos(texto).map(([orden, n]) => [donde, orden, n]));
  const otros = dichos.filter(([, orden, n]) => n !== DEL_CODIGO[orden]).map(([donde, orden, n]) => `${donde}: \`npm run ${orden}\` en el ${n}`);
  ok(dichos.length >= 4 && otros.length === 0,
     `las ${dichos.length} veces que los README y \`AGENTS.md\` dicen dónde sirven \`npm run dev\` (el ${PUERTO_DE_DESARROLLO}) y \`npm run preview\` (el ${PUERTO}), dicen su puerto${salvo(otros, '; no: ')}`);
  ok(puertosDichos('# sirve en el puerto 1\nnpm run dev\n`npm run preview` sirve en el puerto 2, y npm run build no\n# en http://localhost:3\nnpm run dev').join(';') === 'dev,1;preview,2;dev,3',
     '  y el lector toma el puerto de cada orden, en un bloque de órdenes y en la prosa, en letra o en su dirección');
}

// «Sin anonimato» promete lo que pasa con el libro, cada promesa con su nombre
// en negrita: el título del apartado de «Transparencia y derechos», en
// `funcionamiento.md`, que la explica entera y dice qué la vigila. Un nombre
// propio de la portada sería una promesa sin regla detrás.
console.log('\n— Y las garantías de la portada son las de «Transparencia y derechos», con su nombre —');
{
  const portada = sinProsa(fuenteDe('portada.component.ts'));
  const banda = portada.slice(portada.indexOf('aria-labelledby="sin-anonimato"'), portada.indexOf('data-cierre'));
  const nombradas = [...banda.matchAll(/<li[^>]*><strong[^>]*>([^<]+?)[.:]?<\/strong>/g)].map((m) => m[1].trim());
  const seccion = (funcionamiento.split(/^## Transparencia y derechos$/m)[1] || '').split(/^## /m)[0];
  const titulos = new Set([...seccion.matchAll(/^### (.+)$/gm)].map((m) => m[1].trim()));
  const sueltas = nombradas.filter((n) => !titulos.has(n));
  ok(nombradas.length > 0 && titulos.size > 0 && sueltas.length === 0,
     `las ${nombradas.length} garantías de «Sin anonimato» (${nombradas.join(', ')}) son apartados de «Transparencia y derechos»${salvo(sueltas, '; no lo son: ')}`);
}

// Cuánto acierta el algoritmo en las simulaciones del diseño lo dicen la
// portada, la tabla de la metodología y el README de la raíz. Son cifras del
// diseño y no de una regla, así que no salen de ninguna constante. La portada
// las lleva escritas, y no interpoladas de la tabla de la metodología, para no
// traerla al paquete inicial. Escritas tres veces, se comparan aquí: con cien
// mil contribuciones y con diez, del escenario peor al mejor.
console.log('\n— Y las cifras de la prueba son las mismas en la portada, la metodología y el README —');
{
  // El espacio duro, como lo escribe cada sitio: la entidad, su escape o él.
  const llano = (texto) => deCorrido(texto.replace(/&nbsp;|\\u00a0/g, ' '));
  const pares = (cienMil, diez) => [cienMil, diez].map((m) => m ? `${m[1]} % y ${m[2]} %` : 'nada').join(', y con diez, ');
  const portada = llano(sinProsa(fuenteDe('components/portada.component.ts')));
  const metodologia = llano(fuenteDe('components/metodologia.component.ts'));
  const sitios = [
    ['la portada', pares(portada.match(/Entre el (\d+) % y el (\d+) %<\/strong> de las veces[^.]*de cien mil contribuciones/),
                         portada.match(/y con diez, entre el (\d+) % y el (\d+) %/))],
    ['la metodología', pares(metodologia.match(/contribuciones: '100\.000'[^}]*acierto: 'del (\d+) % al (\d+) %'/),
                             metodologia.match(/contribuciones: '10'[^}]*acierto: 'del (\d+) % al (\d+) %'/))],
    ['el README de la raíz', pares(DE_LA_RAIZ.match(/con cien mil contribuciones, acierta[^.]*entre el (\d+) % y el (\d+) % de las veces/),
                                   DE_LA_RAIZ.match(/Con diez contribuciones[^.]*acierta entre el (\d+) % y el (\d+) % de las veces/))]
  ];
  const dicen = sitios[0][1];
  const otras = sitios.filter(([, cifras]) => cifras !== dicen).map(([donde, cifras]) => `${donde}, ${cifras}`);
  ok(!dicen.includes('nada') && otras.length === 0,
     `la portada, la metodología y el README de la raíz dan el mismo acierto: con cien mil contribuciones, entre el ${dicen}${salvo(otras, '; no: ', '; ')}`);
}

// Donde hace falta anonimato, esta plataforma no sirve. Lo dicen la portada, al
// cerrar «Sin anonimato», el README de la raíz, el manifiesto, el manual del
// Participante y el Centro de ayuda, cada uno con sus palabras y todos con las
// mismas dos: «anonimato» y «esta plataforma no sirve». Es la frase que decide
// si la DEMO le vale a una organización, y avisa a quien el voto con nombre le
// costaría caro: si se cayera de uno de los cinco, nada más lo notaría.
console.log('\n— Y la advertencia del anonimato sigue en sus cinco sitios —');
{
  const ADVERTENCIA = /anonimato[^.]{0,200}esta plataforma no (?:te )?sirve/;
  const sitios = [
    ['la portada', sinProsa(fuenteDe('components/portada.component.ts'))],
    ['el README de la raíz', readmeRaiz],
    ['el manifiesto', sinProsa(fuenteDe('components/manifiesto.component.ts'))],
    ['el manual del Participante', manuales.find(([f]) => f === 'participante.md')?.[1] ?? ''],
    ['el Centro de ayuda', sinProsa(fuenteDe('components/ayuda.component.ts'))]
  ];
  ninguno(sitios.filter(([, texto]) => !ADVERTENCIA.test(deCorrido(texto))).map(([donde]) => donde),
          'la portada, el README de la raíz, el manifiesto, el manual del Participante y el Centro de ayuda dicen que, donde hace falta anonimato, esta plataforma no sirve', '; no lo dice ');
  // Ni para elegir cargos, lo otro que alguien esperaría de una votación.
  ninguno(sitios.filter(([donde, texto]) => /README|manual/.test(donde) && !/\b(?:no|tampoco) sirve para elegir (?:un cargo|cargos)/i.test(deCorrido(texto))).map(([donde]) => donde),
          '  y el README de la raíz y el manual, que tampoco sirve para elegir cargos', '; no lo dice ');
  ok(ADVERTENCIA.test('Si necesitas anonimato, esta plataforma no te sirve.')
     && !ADVERTENCIA.test('Aquí no hay anonimato. Y esta plataforma no sirve para todo.'),
     '  y el detector pide las dos cosas en la misma frase');
}

// El código se ofrece sin condiciones (0BSD), y el diseño es de dominio
// público: la portada lo dice con un sello que tacha la «C» del derecho de
// autor. Ningún «©» hace pensar en un permiso que pedir.
console.log('\n— Y nada hace pensar en un permiso que pedir —');
{
  // Una sola licencia, en la raíz, con el texto legal que lee GitHub; su porqué
  // y lo que no cubre, en el README de la raíz. La repiten quienes no pueden
  // leerla de ahí.
  ok(/^BSD Zero Clause License\n\nCopyright \(c\) \d{4} \S.*\n\nPermission to use, copy, modify, and\/or distribute/.test(leer('..', 'LICENSE'))
     && /bajo la licencia 0BSD, con el texto legal en \[`LICENSE`\]\(LICENSE\)/.test(DE_LA_RAIZ),
     'el código se ofrece bajo 0BSD: el texto legal va en `LICENSE` y el README de la raíz lo dice');
  ok(paqueteDeNpm.license === '0BSD' && fichaDeCita.license === '0BSD' && /Código, <span [^>]*>0BSD</.test(fuenteDe('components/ui/pie.component.ts')),
     '  y también `package.json`, la ficha de cita y el pie de la aplicación');
  const { 'given-names': nombre, 'family-names': apellidos } = fichaDeCita.authors?.[0] ?? {};
  ok(leer('..', 'LICENSE').includes(`Copyright (c) ${String(fichaDeCita.version).slice(0, 4)} ${nombre} ${apellidos}\n`),
     `  y la firma quien consta como autor en la ficha, con el año de su versión: ${nombre} ${apellidos}`);
  const reclama = (t) => /©|&copy;|&#0*169;|&#x0*a9;/i.test(t);
  ninguno(ficherosConElIndice.filter(([, t]) => reclama(sinProsa(t))).map(([p]) => desdeAqui(p)), 'y ninguna pantalla pone «©»', ': lo ponen ');
  ok(reclama('Zovilop &copy; 2026') && reclama('© 2026') && reclama('&#169;') && reclama('&#xA9;') && !reclama('Zovilop, 2026'),
     '  y el detector caza el signo y sus entidades, y no el nombre con su año');
}

// Los comentarios señalan («lo vigila X», «lo escribe Y»). Renombrar una
// función arrastra sus usos y no sus comentarios.
console.log('\n— Y lo que los comentarios citan se puede ir a buscar —');
{
  // Ausencias deliberadas: nombres que no son de aquí, cada uno con su motivo.
  const A_PROPOSITO = new Map([
    ['forwards', 'un valor de animation-fill-mode, no un nombre de este repositorio'],
    ['sorted', 'la función de Python con que se rehace una lista fuera del navegador, no un nombre de este repositorio'],
    ['keyup', 'un evento del teclado que la sonda no dispara, no un nombre de este repositorio'],
    ['paste', 'el evento de pegar, que la sonda imita a mano, no un nombre de este repositorio'],
    ['insertFromPaste', 'el tipo de entrada de lo pegado, no un nombre de este repositorio']
  ]);

  // `main.ts` entra aunque no esté en `src/`: es el arranque. Y las
  // herramientas, que citan igual y cuyo código cuenta como vivo: un documento
  // puede citar un nombre que solo exista en una de ellas.
  const fuentes = [
    [join(RAIZ, 'main.ts'), arranque],
    ...ficheros.filter(([p]) => p.endsWith('.ts')),
    ...GUIONES
  ];
  const soloCodigo = ([, t]) => t.split('\n').filter(l => !esComentario(l)).join('\n');
  const CODIGO = fuentes.map(soloCodigo).join('\n');
  // Las excepciones se buscan en el código de los demás ficheros: en este se
  // escriben, y la lista se daría por vigente a sí misma.
  const CODIGO_AJENO = fuentes.filter(([p]) => p !== fileURLToPath(import.meta.url)).map(soloCodigo).join('\n');
  const ESCRITOS = new Set(fuentes.map(([p]) => basename(p).replace(/\.(ts|mjs)$/, '')));

  // Solo se juzga lo que tiene forma de nombre: `ng build` o `class="…"` no son
  // citas. Un nombre con almohadilla (`#yaVota`), muy citado en el servicio, es
  // un miembro privado o un fragmento, y existe si el código lo escribe así: el
  // nombre sin ella no basta.
  const CITA = /`(#?)([A-Za-z_$][A-Za-z0-9_$]*)\(?\)?`/g;
  const vive = (n) => ESCRITOS.has(n) || new RegExp(`\\b${n}\\b`).test(CODIGO);
  const viveConAlmohadilla = (n) => new RegExp(`#${n.replace(/\$/g, '\\$')}(?![A-Za-z0-9_$])`).test(CODIGO);
  // Las citas de un texto a algo que no existe, sin contar las de `ausentes`.
  const citasRotas = (ruta, texto, ausentes) => texto.split('\n').flatMap((l, i) => [...l.matchAll(CITA)]
    .filter(([, almohadilla, n]) => n.length >= 4 && !ausentes.has(n) && !(almohadilla ? viveConAlmohadilla(n) : vive(n)))
    .map(([, almohadilla, n]) => `${ruta}:${i + 1} \`${almohadilla}${n}\``));
  const citasDe = ([ruta, texto]) => citasRotas(desdeAqui(ruta), texto.split('\n').map(l => esComentario(l) ? l : '').join('\n'), A_PROPOSITO);

  ninguno(fuentes.flatMap(citasDe), 'las citas de los comentarios señalan a algo que existe', ': no lo hacen ');

  // Y en el arranque, la remisión que acompaña a cada llamada («ver
  // `pistas.ts`») señala el fichero de donde se importa lo llamado. Que el
  // fichero citado exista no basta: otro con nombre de fichero también existe.
  const importados = new Map([...arranque.matchAll(/^import \{([^}]+)\} from '\.\/([^']+)';$/gm)]
    .flatMap(([, nombres, de]) => nombres.split(',').map(n => [n.trim(), `${basename(de)}.ts`])));
  const renglonesDelArranque = arranque.split('\n');
  const remisiones = renglonesDelArranque.flatMap((l, i) => {
    const llamada = l.match(/^([A-Za-z_$][\w$]*)\(/)?.[1];
    if (!importados.has(llamada)) return [];
    // El comentario que la precede, en prosa: la remisión puede partirse en dos
    // renglones.
    const comentario = [];
    for (let j = i - 1; j >= 0 && esComentario(renglonesDelArranque[j]); j--) {
      comentario.unshift(renglonesDelArranque[j].replace(/^\s*\/\/\s?/, ''));
    }
    const citado = comentario.join(' ').match(/\(ver `([^`]+\.ts)`\)/)?.[1];
    return citado ? [[llamada, citado, importados.get(llamada)]] : [];
  });
  const torcidas = remisiones.filter(([, citado, de]) => citado !== de).map(([n, citado, de]) => `${n} (cita ${citado}, viene de ${de})`);
  ok(remisiones.length >= 5 && torcidas.length === 0,
     `y en el arranque, las ${remisiones.length} llamadas que remiten a un fichero remiten al de donde se importan${salvo(torcidas, ': no lo hacen ')}`);

  // Un número de renglón envejece con la siguiente edición.
  const seAncla = (l) => /(línea|renglón)s? \d+/.test(l);
  ninguno(fuentes.flatMap(([ruta, texto]) => texto.split('\n').flatMap((l, i) => esComentario(l) && seAncla(l) ? [`${desdeAqui(ruta)}:${i + 1}`] : [])),
          'y ninguno se ancla a un número de renglón');
  ok(seAncla('// de modo que la línea 326, escrita antes, se estrellaba')
     && !seAncla('// de modo que el renglón de más arriba se estrellaba'),
     'y el buscador distingue el número de renglón de la referencia que no lo trae');

  ninguno([...A_PROPOSITO.keys()].filter(n => new RegExp(`\\b${n}\\b`).test(CODIGO_AJENO)),
          `y las ${A_PROPOSITO.size} ausencias a propósito siguen ausentes`, ': han vuelto ');

  // Que el buscador busca. El nombre inventado va partido en dos: entero, el
  // buscador lo encontraría en este código.
  const finge = (linea) => citasDe(['/x/prueba.ts', linea]).length;
  const inventado = 'no' + 'ExisteEsteNombreEnNingunSitio';
  ok(finge(`// Lo vigila \`${inventado}\`.`) === 1 && finge('// Lo vigila `contarVotos`.') === 0,
     'y el buscador distingue un nombre que no está de uno que sí');
  // Con almohadilla, igual; y la del nombre que solo existe sin ella, también
  // falta. Esa va partida: entera, estaría en este código.
  ok(finge(`// Lo vigila \`#${inventado}\`.`) === 1 && finge('// Lo vigila `#yaVota`.') === 0
     && finge(`// Lo vigila \`${'#contar' + 'Votos'}\`.`) === 1,
     'y el de un miembro privado, también: `#yaVota` existe, y la almohadilla no vale por el nombre sin ella');

  // Lo mismo en los documentos, que citan igual («lo vigila `cerrojos`», «está
  // en `nucleo.ts`»): los README, la guía de auditoría, los manuales, que se
  // sirven en `/manual`, y los del diseño, que describen una pantalla con los
  // nombres de su código. Con las ausencias de arriba, y órdenes de consola
  // citadas como se teclean.
  const EN_LOS_DOCUMENTOS = new Map([
    ...A_PROPOSITO,
    ['printf', 'la orden de consola (y la función de C), citada por cómo redondea']
  ]);
  const citasDelDoc = (ruta, texto) => citasRotas(ruta, sinCercados(texto), EN_LOS_DOCUMENTOS);
  ninguno(DOCUMENTOS.flatMap(([ruta, texto]) => citasDelDoc(ruta, texto)), `y las de los ${DOCUMENTOS.length} documentos, también`, ': no lo hacen ');

  // Que este buscador busca, y que el cercado excluye solo lo cercado.
  const fingeDoc = (t) => citasDelDoc('x.md', t).length;
  ok(fingeDoc(`Lo vigila \`${inventado}\`.`) === 1 && fingeDoc('Lo vigila `contarVotos`.') === 0
     && fingeDoc(`Lo vigila \`#${inventado}\`.`) === 1 && fingeDoc('Lo vigila `#yaVota`.') === 0,
     'y el buscador de los documentos distingue un nombre que no está de uno que sí, con almohadilla o sin ella');
  ok(fingeDoc(`\`\`\`\n${inventado}\n\`\`\``) === 0,
     'y lo que va en un bloque cercado es un ejemplo y no una cita');
}

// La tabla del README de las comprobaciones es la primera frase de cada
// fichero: una comprobación sin su renglón, o una cabecera cambiada sin
// llevarla al README, lo pone en rojo.
console.log('\n— Y el índice de todas se escribe solo —');
{
  const debido = tablaDeComprobaciones(AQUI);
  const filas = debido.split('\n').slice(2);
  alDia(readmePruebas, 'comprobaciones', debido, `los ${filas.length} renglones del índice de las comprobaciones, en su README, son los que dan las cabeceras de los ficheros`);

  // Que el lector lee: una cabecera de dos renglones se trae entera, sin el
  // párrafo siguiente. Si no, una avería se compararía consigo misma.
  ok(primeraFrase('// Dos renglones\n// que son una frase.\n// Y otra cosa.\nconst x = 1;') === 'Dos renglones que son una frase.',
     'y la primera frase se trae entera aunque ocupe dos renglones, sin arrastrar la siguiente');

  // Cada una abre afirmando la regla que vigila («Publicar no puede costar
  // votos.»): ni lo que se exige, con «Que» y subjuntivo, ni el asunto dicho
  // como una pregunta («Qué pasa con…», «Cómo entró…»), que no dicen qué ha de
  // pasar. Un asunto sin verbo no lo caza nadie: lo vigila quien escribe.
  const noAfirma = (frase) => /^(?:Que|Qué|Cómo|Cuándo|Dónde|De dónde|Con qué|Quién|Cuánto) /.test(frase);
  ninguno(filas.filter((l) => noAfirma(l.split(' | ')[1] ?? '')).map((l) => l.split(' | ')[0].replace(/^\| /, '')), 'y cada una abre afirmando su regla', '; no: ');
  ok(noAfirma('Que la página no salte cuando llega la letra.') && noAfirma('Qué pasa con la pantalla entre una ruta y otra.')
     && !noAfirma('La página no salta cuando llega la letra.'),
     '  y el detector distingue la afirmación del «Que» y de la pregunta');
}

// «Dónde está cada regla» es adonde remiten `CONTRIBUTING.md`, `AGENTS.md` y
// el README de la raíz para saber qué fichero tocar: lleva la tabla de los
// módulos, que `npm run documentacion` escribe desde la cabecera de la fachada
// (`tablaDeModulos`). Que la cabecera los nombre todos lo vigila `guiones`.
console.log('\n— Y el README dice qué decide cada módulo del servicio —');
{
  const debida = tablaDeModulos();
  alDia(readme, 'modulos', debida, `«Dónde está cada regla» da los ${debida.split('\n').length - 2} módulos del servicio, con lo que decide cada uno según la cabecera de la fachada`);
  const muestra = '// Cabecera.\n//\n//   uno.ts      lo primero\n//               y su resto\n//   dos-b.ts    lo segundo\n//\n//   tres.ts     fuera\nimport x from "y";\n//   cuatro.ts   tras el import\n';
  ok(JSON.stringify(modulosDe(muestra)) === JSON.stringify([['uno.ts', 'lo primero y su resto'], ['dos-b.ts', 'lo segundo']]),
     '  y el lector toma cada módulo con su descripción partida, hasta el final de la lista');
}

// Las que pide un PR según lo que toca, que el README de las comprobaciones
// enumera, son las de `herramientas/seleccion.mjs`, que escribe `SELECCION`.
console.log('\n— Y las listas de la selección de un PR son las de su regla —');
{
  for (const [marca, lista] of Object.entries(SELECCION)) alDia(readmePruebas, marca, lista(), `el README de las comprobaciones nombra las de «${marca}» como su regla`);
  ok(enumeradas(['a', 'b', 'c'], '  ') === '  `a`, `b` y `c`.' && enumeradas(['uno'.repeat(30), 'dos'], '  ').split('\n').length === 2,
     '  y la frase las nombra con su conjunción y parte el renglón que no cabe');
}

// Para empezar sin abrir otro fichero, el README de la raíz copia las órdenes
// de «Ejecución local» en tres tramos: las que bastan para ver la DEMO; la que
// la comprueba deprisa, sin navegador, antes que la batería entera, y las que
// piden descargar un navegador. Las escribe `npm run documentacion`
// (`arranqueDe`): copiadas a mano, se quedarían atrás al cambiar una.
console.log('\n— Y el README de la raíz copia las órdenes de arranque del README del proyecto —');
{
  const debido = arranqueDe(readme);
  const ordenes = (debido ?? '').split('\n').filter((l) => /^(npm|npx) /.test(l));
  alDia(readmeRaiz, 'arranque', debido, `el README de la raíz copia ${ordenes.length} órdenes de «Ejecución local», tras \`cd zovilop\`: ${ordenes.join(', ')}`);
  // Lo que basta para verla va antes que el navegador de las comprobaciones, y
  // la comprobación rápida, antes que la batería entera.
  const [verla, rapidas = ''] = (debido ?? '').split(COMPROBARLA)[0].split(SIN_NAVEGADOR);
  ok(/npm run dev/.test(verla) && /npm run rapidas/.test(rapidas) && !/playwright/.test(verla + rapidas),
     '  y para verla, o para comprobarla deprisa, no pide descargar el navegador de las comprobaciones');
  const prueba = '## Ejecución local\n\n```bash\n# a\nnpm ci\n# b\nnpm run dev\n```\n\n```bash\n# e\nnpm run rapidas\n```\n\n```bash\n# c\nnpx playwright install\n# d\nnpm run pruebas\n# f\nnpm run build\n```\n## Otra\n';
  ok(arranqueDe(prueba) === `${VERLA}\n\n\`\`\`bash\n${ENTRAR}\n# a\nnpm ci\n# b\nnpm run dev\n\`\`\`\n\n${SIN_NAVEGADOR}\n\n\`\`\`bash\n${ENTRAR}\n# e\nnpm run rapidas\n\`\`\`\n\n${COMPROBARLA}\n\n\`\`\`bash\n${ENTRAR}\n# c\nnpx playwright install\n# d\nnpm run pruebas\n\`\`\``
     && arranqueDe('## Otra\n\n```bash\nnpm run dev\n```\n\n```bash\nnpm run rapidas\nnpm run pruebas\n```\n') === undefined
     && arranqueDe('## Ejecución local\n\n```bash\nnpm ci\nnpm run dev\n```\n\n```bash\nnpm run pruebas\n```\n') === undefined
     && arranqueDe('## Ejecución local\n\n```bash\nnpm ci\nnpm run pruebas\n```\n') === undefined,
     '  y el lector toma de esa sección el bloque de verla, el de la orden rápida y el de las comprobaciones, hasta la que las ejecuta');
}

// La descripción de `index.html` es la de la portada, la del manifiesto web y
// la de un enlace compartido (`concordancia` las ata), y el epígrafe es el de
// su título. Los README abren con esas palabras, no con otras: cada canal
// presentaría otro proyecto. Las escribe `npm run documentacion`
// (`definicionDe`), entre sus marcas.
console.log('\n— Y los dos README dicen qué es Zovilop con las palabras de la página —');
{
  const debida = definicionDe(indice);
  for (const [cual, texto] of [['el README de la raíz', readmeRaiz], ['el README del proyecto', readme]]) {
    alDia(texto, 'definicion', debida, `${cual} abre con el epígrafe y la descripción de la página`);
    ok(/^# [^\n]+$/.test(texto.slice(0, texto.indexOf('<!-- definicion:inicio -->')).trim()), `  y ${cual} no dice nada antes, salvo su título`);
  }
  ok(definicionDe('<title>Z — Un epígrafe</title>\n<meta name="description" content="Una frase.">') === '**Un epígrafe.** Una frase.'
     && definicionDe('<title>Z</title>') === undefined
     && enRenglones('uno '.repeat(30).trim()).split('\n').every((l) => l.length <= 80),
     '  y el lector toma el epígrafe tras la raya del título y la descripción, en renglones de ochenta columnas');

  // Y lo mismo dicen `package.json`, que npm enseña, y la ficha de cita, que
  // GitHub ofrece en «Cite this repository»: la descripción, y el epígrafe con
  // ella. No los reescribe nadie: se copian a mano al cambiar la página. El
  // título de la ficha, que nombra el diseño, es el del README del proyecto, y
  // no el de la página, que lleva el epígrafe.
  const llana = deCorrido((debida ?? '').replace(/\*\*/g, ''));
  for (const [dicho, debido, t] of [
    [paqueteDeNpm.description, llana.replace(/^[^.]+\. /, ''), '`package.json` se describe con la descripción de la página'],
    [fichaDeCita.abstract, llana, 'y la ficha de cita (`CITATION.cff`) la resume con el epígrafe y la descripción'],
    [dice(readme, /^# (.+)$/m), fichaDeCita.title, `y el README del proyecto se titula como la ficha de cita: «${fichaDeCita.title}»`]
  ]) ok(!!debido && dicho === debido, t + (dicho === debido ? '' : `; dice «${dicho}»`));
}

// El guion aplica las preferencias antes del primer pintado y, como guion
// clásico, no puede importar `aparato.ts`: lleva escritos sus valores (las
// claves, el tema guardado, lo apagado, las escalas de la letra, los colores de
// la barra y el fundido del tema). Los escribe `npm run documentacion`
// (`valoresDelArranque`), entre sus marcas; copiados a mano, uno cambiaría sin
// el otro.
console.log('\n— Y el guion de arranque lleva los valores del aparato —');
{
  const debido = valoresDelArranque();
  alDia(indice, 'aparato', debido, `el guion de arranque de \`index.html\` lleva los ${debido.split('\n').length} valores de \`aparato.ts\``);
  ok(bloqueDe('a\n  // x:inicio\n  uno\n  // x:fin\nb', 'x') === '  uno' && bloqueDe('<!-- x:inicio -->\nuno\n<!-- x:fin -->', 'x') === 'uno',
     '  y las marcas se leen en un guion y en la prosa');
}

// Las tablas del README nombran comprobaciones en su primera columna (la de
// las reglas que más importan, también varias por renglón): cada una ha de
// existir. Y `ok(true, …)` escribe «ok» sin comprobar nada: solo se caza la
// forma literal, fuera de los comentarios, porque este la cita. Va aquí y no
// en `manuales`, que pide navegador: un PR que añadiera un literal
// pasaría en verde y fallaría al integrarse.
console.log('\n— Y el README de las comprobaciones cita las que hay, y ninguna afirma sin comprobar —');
{
  const citadas = [...readmePruebas.matchAll(/^\| ((?:`[a-z0-9]+`(?:, )?)+) \|/gm)]
    .flatMap(m => [...m[1].matchAll(/`([a-z0-9]+)`/g)].map(x => x[1]));
  const fantasmas = citadas.filter(n => !comprobaciones.some(([f]) => f === n + '.mjs'));
  ok(citadas.length > comprobaciones.length && fantasmas.length === 0,
     `las ${citadas.length} veces que las tablas del README citan una comprobación, existe${salvo(fantasmas, ': falta ')}`);

  const literal = (l) => !esComentario(l) && /\bok\(\s*(true|1|!0)\s*,/.test(l);
  ninguno(comprobaciones.flatMap(([f, t]) => t.split('\n').flatMap((l, i) => literal(l) ? [`${f}:${i + 1}`] : [])),
          `y ninguna de las ${comprobaciones.length} afirma un literal verdadero`, ', salvo ');
  // Los cebos, partidos: enteros, el detector los cazaría en este fichero.
  const cebo = (resto) => 'o' + 'k(' + resto;
  ok(literal('  ' + cebo("true, 'siempre');")) && literal(cebo(' !0 , `x`)')) && !literal('  // ' + cebo('true, …) no cuenta'))
     && !literal(cebo('trueish, "x")')) && !literal('bo' + cebo('true, 1)')),
     '  y el detector caza el literal, no su cita en un comentario ni un nombre que empiece igual');
}

// Los cuatro README, `funcionamiento.md` y la guía de auditoría llevan índice,
// regenerado: uno a mano envejece callado. Los manuales de los roles no: con
// enrutado por hash (`withHashLocation`), un enlace a `#un-apartado` se llevaría
// la ruta. El de los manuales lo lleva para GitHub, y el visor de la aplicación
// lo salta: allí pinta el suyo desde los títulos.
console.log('\n— Y los índices llevan todos los apartados que hay —');
{
  // El índice y el ancla de cada título los calcula
  // `herramientas/documentacion.mjs`, que los reescribe: el ancla, con la regla
  // del manual (`anclaDeGitHub`, en `manuales.ts`), sobre el texto que se lee
  // del título, el que pinta `marked` (el componente la aplica al `textContent`
  // del `<h2>`). Las tildes se conservan: `#ejecución-local`.
  for (const rel of CON_INDICE) {
    const texto = leer(rel), debido = indiceDe(texto);
    alDia(texto, 'indice', debido, `las ${debido.split('\n').length} entradas del índice de ${rel} son los apartados que hay`);
  }

  // `secciones-del-manual.ts` traduce cada ancla de GitHub a su sección. El
  // índice queda fuera: el visor lo salta, y sus anclas, también las de los
  // `###`, se han mirado arriba.
  const remisiones = manuales.flatMap(([f, texto]) => {
    const anclas = new Set([...texto.matchAll(/^## (.+)$/gm)].map(m => rotulo(m[1])));
    const sinIndice = texto.replace(/<!-- indice:inicio -->[\s\S]*?<!-- indice:fin -->/, '');
    return [...sinIndice.matchAll(/\]\(#([^)]+)\)/g)].map(([, a]) => [`${f}#${a}`, anclas.has(a)]);
  });
  ninguno(remisiones.filter(([, esta]) => !esta).map(([a]) => a), `y las ${remisiones.length} remisiones de los manuales a sus secciones llevan a una que existe`, '; no ');

  // Que el rotulador rotula: las tildes se quedan y los dos puntos se van; y
  // mira lo que se lee, no el Markdown: el texto de un enlace sin su destino, el
  // código sin sus comillas, una entidad como lo que escribe.
  ok(rotulo('El precio: por comicio, no por mes') === 'el-precio-por-comicio-no-por-mes'
     && rotulo('Ejecución local') === 'ejecución-local'
     && rotulo('Lo que dice [el README](../README.md#x)') === 'lo-que-dice-el-readme'
     && rotulo('`compila` y Tom &amp; Jerry') === 'compila-y-tom--jerry',
     'y el rotulador conserva las tildes, se come la puntuación y lee el título como se pinta');
}

// Los README, los documentos de la raíz (`CONTRIBUTING.md`, `SECURITY.md`,
// `CHANGELOG.md`…), la guía de auditoría, los manuales y los documentos del
// diseño se enlazan entre sí por su ruta y, a veces, por el ancla de un
// apartado (`zovilop/README.md#ejecución-local`).
// Al mover un fichero o retitular un apartado, el enlace se rompe sin que nada
// lo diga: GitHub abre la página, pero no en el apartado. El ancla se calcula
// con la misma regla que el índice (`rotulo`).
console.log('\n— Y los enlaces entre documentos llevan a un fichero y a un apartado que existen —');
{
  // De un documento, sus enlaces relativos que no llevan a nada: el fichero no
  // existe o, si es Markdown, no tiene el apartado del ancla.
  const enlacesDe = (texto) => [...sinCercados(texto).matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]).filter((destino) => !/^[a-z][a-z0-9+.-]*:/i.test(destino));
  const rotosDe = (ruta, texto, existe = existsSync, leido = (f) => readFileSync(f, 'utf8')) => enlacesDe(texto).filter((destino) => {
    const [camino, ancla] = destino.split('#');
    const fichero = camino ? resolve(dirname(ruta), decodeURIComponent(camino)) : ruta;
    if (!existe(fichero)) return true;
    return ancla !== undefined && fichero.endsWith('.md') && !anclasDe(camino ? leido(fichero) : texto).has(decodeURIComponent(ancla));
  });
  const rotos = DOCUMENTOS.flatMap(([ruta, texto]) => rotosDe(join(RAIZ, ruta), texto).map((destino) => `${ruta} → ${destino}`));
  ok(DOCUMENTOS.length >= 15 && rotos.length === 0,
     `los ${DOCUMENTOS.flatMap(([, texto]) => enlacesDe(texto)).length} enlaces relativos de los ${DOCUMENTOS.length} documentos llevan a un fichero y a un apartado que existen${salvo(rotos, '; no: ')}`);

  // Que el buscador busca: un fichero que falta, un apartado que falta, uno que
  // está (con su tilde) y lo que va cercado.
  const finge = (texto) => rotosDe('/r/README.md', texto, (f) => ['/r/README.md', '/r/a.md', '/r/c'].includes(f),
    () => '# A\n\n## Ejecución local\n');
  ok(finge('[x](b.md) [y](a.md#otro) [z](#nada)').join() === 'b.md,a.md#otro,#nada'
     && finge('# A\n\n[x](a.md#ejecución-local) [y](c) [z](https://ejemplo.org/b.md) [w](#a)\n```\n[v](b.md)\n```').length === 0,
     '  y el buscador caza el fichero y el apartado que faltan, no los que están ni lo cercado');
}

// `pruebas/README.md` cita la clave de `sessionStorage`, que se busca en las
// herramientas del navegador. `recarga` falla con otra; el README, no. La
// versión que el estado lleva dentro la cita por su nombre, que se comprueba
// como cualquier otra cita.
console.log('\n— Y la clave del estado guardado es la que el README dice —');
ok(deCorrido(readmePruebas).includes(`en la clave \`${CLAVE_ESTADO}\`, con su versión dentro (\`VERSION_DEL_ESTADO\`)`),
   `el README de las comprobaciones cita la clave del estado, \`${CLAVE_ESTADO}\`, y la versión por su nombre`);

// Que la regla de mérito diga lo mismo donde se explica que donde se calcula.
//
// Se calcula en `puntuacion`, en `nucleo.ts`, y se explica en la metodología, la
// portada, la muestra de Transparencia y el manual del Participante. Se ata por
// el suavizado, que da la propia `puntuacion`: el mismo número a los dos lados
// de la fracción. La frase entera no se compara.
//
// La portada lo escribe dos veces, plegadas las dos tras «Cómo se calcula»:
// en la fórmula y en su ejemplo, el voto del duelo de muestra, que calcula con
// `puntuacion` y escribe sus sumandos, para la vista y, con palabras («más»,
// «dividido entre»), para el oído.
{
  // El suavizado sale de la regla: con un voto a favor y ninguno en contra da
  // (1 + n) / n, y con el mismo n abajo, uno en contra da n / (1 + n).
  const n = 1 / (puntuacion(1, 0) - 1);
  ok(Number.isInteger(n) && n > 0 && puntuacion(0, 1) === n / (1 + n) && puntuacion(3, 5) === (3 + n) / (5 + n),
     `el reglamento suaviza con el mismo número arriba y abajo: +${n}`);

  // Cada sitio con su patrón: la fracción en dos renglones, con barra o con
  // «entre». En el ejemplo de la portada, la elegida con un voto a favor y la
  // otra con uno en contra. El manual lo dice en el sorteo ponderado y en el
  // orden del resultado.
  const enDosRenglones = `Votos a favor \\+ ${n}[\\s\\S]{0,400}?Votos en contra \\+ ${n}`, conEntre = `\\(favorables\\s+\\+\\s+${n}\\)\\s+entre\\s+\\(contrarias\\s+\\+\\s+${n}\\)`;
  for (const [fichero, patron, donde = '', veces] of [
    ['src/components/metodologia.component.ts', enDosRenglones],
    ['src/components/portada.component.ts', enDosRenglones],
    ['src/components/portada.component.ts', `\\(1 \\+ ${n}\\) / \\(0 \\+ ${n}\\) = [\\s\\S]{0,400}?\\(0 \\+ ${n}\\) / \\(1 \\+ ${n}\\) = `, ', también en su ejemplo, el voto del duelo'],
    ['src/components/portada.component.ts', `1 más ${n}, dividido entre 0 más ${n}, da [\\s\\S]{0,400}?0 más ${n}, dividido entre 1 más ${n}, da `, ', y en lo que oye de él el lector, con palabras'],
    ['src/components/transparencia/muestra.component.ts', conEntre],
    ['manuales/participante.md', conEntre, ', las dos veces que lo escribe', 2]
  ]) {
    const hay = leer(fichero).match(new RegExp(patron, 'g'))?.length ?? 0;
    ok(veces ? hay === veces : hay > 0, `y ${fichero} lo explica con ese mismo suavizado${donde}`);
  }
}

// Donde el código se aparta del diseño, un comentario lo nombra con la clave de
// su fila, entre comillas angulares tras la palabra «divergencia»; la tabla de
// «Relación con el diseño de origen» dice qué pide el diseño, qué hace la DEMO y
// por qué, y la lista de debajo, lo que cuesta cada una, en el mismo orden. Un
// nombre sin fila es una divergencia que nadie declaró; una fila sin nombre,
// una que quizá ya no se aplica, y una fila sin su coste, una que no se pesó.
console.log('\n— Cada divergencia del diseño tiene su fila, su coste y su sitio en el código —');
{
  const cotejar = (readme, fuentes) => {
    const seccion = readme.split(/^## /m).find(trozo => trozo.startsWith('Relación con el diseño de origen')) ?? '';
    const filas = [...seccion.matchAll(/^\| «([a-záéíóúñ]+)» \|/gm)].map(m => m[1]);
    const costes = [...seccion.matchAll(/^- \*\*«([a-záéíóúñ]+)»\.\*\*/gm)].map(m => m[1]);
    const marcas = new Set(fuentes.flatMap(([, t]) => [...t.matchAll(/divergencia «([a-záéíóúñ]+)»/g)].map(m => m[1])));
    return {
      filas,
      repetidas: filas.filter((f, i) => filas.indexOf(f) !== i),
      costesEnOrden: costes.join() === filas.join(),
      sinFila: [...marcas].filter(k => !filas.includes(k)),
      sinSitio: filas.filter(f => !marcas.has(f))
    };
  };
  const { filas, repetidas, costesEnOrden, sinFila, sinSitio } = cotejar(readme, ficheros);
  ok(filas.length > 0 && repetidas.length === 0,
     `la tabla del README reúne ${filas.length} divergencias, cada una una vez: ${filas.join(', ')}${salvo(repetidas, '; repite ')}`);
  ok(costesEnOrden, 'y debajo, lo que cuesta cada una, en el orden de la tabla y sin otras');
  ok(sinFila.length === 0 && sinSitio.length === 0,
     `y el código nombra cada una donde la aplica, y ninguna más${salvo(sinFila, '; sin fila: ')}${salvo(sinSitio, '; sin sitio en el código: ')}`);
  // Que la comparación compara: una marca sin fila, una fila sin marca o sin
  // coste, y nada de lo que hay fuera de la sección.
  const prueba = cotejar('## Relación con el diseño de origen\n\n| Clave |\n|---|\n| «una» | x |\n| «dos» | y |\n\n- **«una».** Cuesta.\n\n## Otra\n\n| «tres» | z |\n',
    [['a.ts', '// la divergencia «una» y la divergencia «cuatro»']]);
  ok(prueba.filas.join() === 'una,dos' && !prueba.costesEnOrden && prueba.sinFila.join() === 'cuatro' && prueba.sinSitio.join() === 'dos',
     '  y la comparación caza la marca sin fila, la fila sin marca y la que no dice lo que cuesta, solo en esa sección');
}

// Las imágenes las saca `herramientas/imagenes.mjs`, que las lista
// (`IMAGENES`): las de `imagenes/` las enseña el README de la raíz, cada una
// con un texto alternativo de ocho a quince palabras que dice qué es y, debajo,
// un pie en cursiva que cuenta lo que se ve, para todos; y la de `public/`, la
// página, como tarjeta de un enlace compartido. Cada una mide lo que le da la
// herramienta (su ventana, de 1400 × 900 si no dice otra, al ancho de la foto):
// otra medida diría que no la sacó ella o que se quedó atrás. Una que nadie
// lista ni enseña se quedaría en el repositorio sin que nadie la rehiciera.
console.log('\n— Y las imágenes que enseñan la DEMO existen, y se enseñan —');
{
  const medida = (f) => {
    const png = existsSync(join(RAIZ, f)) ? readFileSync(join(RAIZ, f)) : null;
    return png && png.toString('latin1', 1, 4) === 'PNG' ? `${png.readUInt32BE(16)} × ${png.readUInt32BE(20)}` : null;
  };
  const debida = ({ ancho, ventana = { ancho: 1400, alto: 900 } }) => `${ancho} × ${Math.round(ventana.alto * ancho / ventana.ancho)}`;
  const malas = IMAGENES.filter((i) => medida(i.destino) !== debida(i)).map((i) => `${i.destino} (${medida(i.destino) ?? 'no está'}, y no ${debida(i)})`);
  ok(IMAGENES.length >= 2 && malas.length === 0,
     `las ${IMAGENES.length} imágenes de \`herramientas/imagenes.mjs\` están, cada una con las medidas que le da la herramienta${salvo(malas, '; no: ')}`);

  const delReadme = IMAGENES.filter((i) => i.destino.startsWith('imagenes/')).map((i) => i.destino);
  const ensenadas = [...readmeRaiz.matchAll(/!\[([^\]]*)\]\(zovilop\/(imagenes\/[^)\s]+)\)\n\n(\*[^*]+\*\n)?/g)]
    .map((m) => [m[2], m[1].trim(), m[3] ?? '']);
  const conSuPie = ([, alt, pie]) => { const n = alt.split(/\s+/).length; return n >= 8 && n <= 15 && pie.split(/\s+/).length > n; };
  const sinEnsenar = delReadme.filter((f) => !ensenadas.some((e) => e[0] === f && conSuPie(e)));
  const sueltas = readdirSync(join(RAIZ, 'imagenes')).map((f) => `imagenes/${f}`).filter((f) => !delReadme.includes(f));
  const ajenas = ensenadas.map(([g]) => g).filter((g) => !delReadme.includes(g));
  ok(delReadme.length >= 1 && sinEnsenar.length === 0 && sueltas.length === 0 && ajenas.length === 0,
     `y el README de la raíz enseña las ${delReadme.length} de \`imagenes/\`, con un texto alternativo de ocho a quince palabras y un pie más largo en cursiva, y ninguna más`
     + salvo(sinEnsenar, '; no enseña, o sin ese texto o sin su pie, ') + salvo(sueltas, '; nadie lista ') + salvo(ajenas, '; enseña, sin que se saquen, '));

  const tarjeta = dice(indice, /<meta property="og:image" content="[^"]*\/([^"/]+)">/);
  const deLaPagina = IMAGENES.filter((i) => i.destino.startsWith('public/')).map((i) => i.destino);
  ok(deLaPagina.length === 1 && deLaPagina[0] === `public/${tarjeta}`,
     `y la de \`public/\` es la tarjeta de la página (\`og:image\`): ${deLaPagina.join(', ') || 'ninguna'}`);
}

// Las reglas son las de `herramientas/estilo.mjs`, que `diseno/estilo.md`
// explica: las que la DEMO comparte con el diseño («aún» y nunca «todavía»,
// «solo» y los demostrativos sin tilde, ninguna exclamación ni ningún
// «importante») y las de su léxico, su gramática, su discurso y su
// ortotipografía. Se miran los documentos, los flujos de GitHub y el código,
// con sus comentarios, que también se leen. Lo que va entre comillas latinas,
// en un bloque de cita o en el código de un documento es una cita o un ejemplo,
// y no cuenta. De la sonda, la herramienta del estilo y las comprobaciones, que
// los escriben para cazarlos o para tentar a la aplicación, solo se miran los
// comentarios, y de las comprobaciones, también los mensajes. No hay
// tolerancia: solo las excepciones anotadas una a una, cada una con su porqué,
// y ninguna que ya no haga falta. Que cada regla caza lo suyo, y no lo citado,
// lo prueba la unitaria `estilo`.
console.log('\n— Y los textos siguen las reglas de sí o no del estilo —');
{
  const ESCRITOS = /\.(ts|mjs|md|html|css|yml|cff)$/;
  const textos = [
    ...DEL_PROYECTO.filter((f) => ESCRITOS.test(f) && !/[\\/](?:node_modules|pruebas)[\\/]|[\\/]herramientas[\\/](?:sonda|estilo)\.mjs$/.test(f)),
    join(AQUI, 'README.md'),
    ...['..', join('..', '.github', 'workflows')].flatMap((d) => readdirSync(join(RAIZ, d)).filter((f) => ESCRITOS.test(f)).map((f) => join(RAIZ, d, f)))
  ];
  const { faltas, usadas } = faltasDe(textos.map((f) => [desdeAqui(f), readFileSync(f, 'utf8')]));
  ok(textos.length > 100 && faltas.length === 0,
     `los ${textos.length} textos del repositorio siguen las ${VETOS.length} reglas de sí o no del estilo${salvo(faltas.slice(0, 8), '; no: ', ' · ')}`);
  const sobran = EXCEPCIONES.filter((_, i) => !usadas.has(i)).map((e) => `${e.fichero}: «${e.texto}»`);
  ok(EXCEPCIONES.every((e) => e.porque) && sobran.length === 0,
     `  y cada una de las ${EXCEPCIONES.length} excepciones anotadas lleva su porqué y sigue haciendo falta${salvo(sobran, '; sobran ')}`);
  // Los comentarios de las comprobaciones, la sonda y la herramienta del estilo
  // no son cebos, y se leen como los del código: de cada una, los renglones que
  // empiezan por barras, sin lo que cita entre comillas latinas o invertidas,
  // que es lo que caza.
  const comentarios = (texto) => texto.split('\n')
    .map((l) => (/^\s*\/\//.test(l) ? l.replace(/`[^`\n]*`/g, (m) => ' '.repeat(m.length)) : '')).join('\n');
  const deLasPruebas = DEL_PROYECTO.filter((f) => /[\\/]pruebas[\\/].*\.mjs$/.test(f) && !/[\\/]node_modules[\\/]/.test(f));
  const conCebos = [...deLasPruebas, ...['sonda.mjs', 'estilo.mjs'].map((f) => join(RAIZ, 'herramientas', f))];
  const enLasPruebas = faltasDe(conCebos.map((f) => [desdeAqui(f), comentarios(readFileSync(f, 'utf8'))])).faltas;
  ok(deLasPruebas.length > 50 && enLasPruebas.length === 0,
     `  y los comentarios de las ${deLasPruebas.length} comprobaciones, la sonda y la herramienta del estilo, también${salvo(enLasPruebas.slice(0, 8), '; no: ', ' · ')}`);
  ok(faltasDe([['pruebas/cebo.mjs', comentarios("// Hay que mirarlo.\nconst cebo = 'hay que';\n// Caza «hay que» y `hay que`.\n")]]).faltas.join() === 'pruebas/cebo.mjs:1: «hay que», sin decir quién («Hay que»)',
     '    y de ellas mira solo el comentario, sin lo que cita');
  // Y sus mensajes, que se leen al ejecutarlas y al fallar: lo que dice cada
  // `ok`, el título de cada sección (`seccion` o `console.log`), el nombre de
  // cada unitaria y el mensaje de cada `assert`. Se juntan sus trozos literales,
  // con un hueco por cada valor calculado, y los miran las reglas que valen
  // para todo texto, no las de unos ficheros ni las de las comillas, que en un
  // mensaje citan lo que hay. Lo que se escribe para tentar a la aplicación o a
  // las reglas va en otros argumentos, y no cuenta. De cada llamada, el
  // argumento que lo lleva: el de `assert`, si lo trae, tras los que compara; y
  // los de `salvo` y `ninguno` que presentan y separan las faltas.
  const CON_MENSAJE = { ok: 1, ninguno: [1, 2, 3], salvo: [1, 2], alDia: 3, seccion: 0, 'console.log': 0, test: 0, 'assert.ok': 1, 'assert.equal': 2, 'assert.notEqual': 2,
    'assert.strictEqual': 2, 'assert.deepEqual': 2, 'assert.deepStrictEqual': 2, 'assert.match': 2, 'assert.doesNotMatch': 2 };
  const literal = (n) => ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) ? n.text
    : ts.isTemplateExpression(n) ? n.head.text + n.templateSpans.map((s) => ' … ' + s.literal.text).join('')
    : ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.PlusToken ? literal(n.left) + literal(n.right)
    : ts.isParenthesizedExpression(n) ? literal(n.expression)
    : ts.isConditionalExpression(n) ? `${literal(n.whenTrue)} ${literal(n.whenFalse)}`
    : ts.isIdentifier(n) ? enSuTabla(n) : '';
  // El que un bucle toma de una columna de su tabla: lo que esta dice en cada
  // fila.
  const enSuTabla = (n) => {
    for (let p = n.parent; p; p = p.parent) {
      if (!ts.isForOfStatement(p) || !ts.isArrayLiteralExpression(p.expression)) continue;
      const columna = p.initializer.declarations?.[0].name.elements?.findIndex((e) => e.name?.getText() === n.text) ?? -1;
      if (columna >= 0) return p.expression.elements.map((fila) => fila.elements?.[columna] ? literal(fila.elements[columna]) : '').join(' · ');
    }
    return '';
  };
  const mensajesDe = (fichero, texto) => {
    const arbol = arbolDe(fichero, texto), dichos = [];
    cadaNodo(arbol, (n) => {
      const cuales = ts.isCallExpression(n) ? [CON_MENSAJE[n.expression.getText(arbol)] ?? []].flat() : [];
      const suyos = cuales.flatMap((i) => n.arguments[i] ?? []).map((m) => [`${fichero}:${renglonDe(arbol, m)}`, literal(m)]);
      dichos.push(...suyos.filter(([, dicho]) => dicho.trim()));
    });
    return dichos;
  };
  const generales = VETOS.filter((v) => !v.en && !v.crudo);
  const deSusMensajes = (lista) => faltasDe(lista, generales).faltas.map((f) => f.replace(/^(.+?:\d+):\d+: /, '$1: '));
  const mensajes = deLasPruebas.flatMap((f) => mensajesDe(desdeAqui(f), readFileSync(f, 'utf8')));
  const enLosMensajes = deSusMensajes(mensajes);
  ok(mensajes.length > 5000 && enLosMensajes.length === 0,
     `  y sus ${mensajes.length} mensajes, también${salvo(enLosMensajes.slice(0, 8), '; no: ', ' · ')}`);
  // Un valor calculado no junta las palabras de sus dos lados: «va a» y un
  // infinitivo calculado no son una perífrasis.
  const cebos = deSusMensajes(mensajesDe('pruebas/cebo.mjs',
    "ok(true, 'hay que mirarlo');\nok(true, `no va a ${'x'}llegar`);\nassert.equal(a, 'hay que');\nde('hay que');\nok(true, 'dice «hay que»');\nninguno(['hay que'], 'hay que verlo');\n"
      + "for (const [n, t] of [['hay que', 'así'], [1, 'hay que ver']]) ok(n, t);\nninguno(['hay que'], 'así', '; hay que ver ', ' y hay que ver ');\nok(a, `así${salvo(['hay que'], '; hay que ver ', ' y hay que ver ')}`);\n"));
  ok([1, 6, 7, 8, 8, 9, 9].map((n) => `pruebas/cebo.mjs:${n}: «hay que», sin decir quién («hay que»)`).join() === cebos.join(),
     `    y de ellas mira el mensaje, también en una tabla o al decir las faltas, sin lo que compara, lo que calcula ni lo que cita (${cebos.join(' · ') || 'nada'})`);
  // Entre comillas o, si las lleva dentro, en código.
  const norma = deCorrido(leer('diseno', 'estilo.md')), da = (ejemplo) => norma.includes(`«${ejemplo}»`) || norma.includes('`' + ejemplo + '`');
  ninguno(VETOS.filter((v) => !da(v.si) || !da(v.no)).map((v) => v.que),
          'y `diseno/estilo.md` da de cada una el ejemplo de lo que sí y el de lo que no', '; no los da de ');
}

// La norma lo pide (`diseno/estilo.md`): un renglón más largo se lee mal en el
// terminal y en un diff, y obliga a mover la vista de lado. Se salvan las
// tablas, el código, los comentarios y el renglón que solo lleva un enlace o
// una imagen, que no se puede partir (`renglonesLargos`). Y que la regla caza
// lo que dice, y no lo que salva.
console.log('\n— Y la prosa de los documentos de Markdown, a ochenta columnas —');
{
  ninguno(DOCUMENTOS.flatMap(([ruta, texto]) => renglonesLargos(texto).map((n) => `${ruta}:${n}`)).slice(0, 8),
          `los ${DOCUMENTOS.length} documentos de Markdown parten su prosa a ${COLUMNAS} columnas`, '; no: ');
  const cebo = renglonesLargos([
    'x'.repeat(40) + ' ' + 'y'.repeat(41),
    '| ' + 'z'.repeat(90) + ' |',
    '```', 'w'.repeat(90), '```',
    '  ([Un enlace largo](' + 'a'.repeat(80) + ')).',
    'Texto y [un enlace](' + 'b'.repeat(80) + ')'
  ].join('\n'));
  ok(cebo.join() === '1,7', `  y caza la prosa larga, también con un enlace dentro, y no la tabla, el código ni el enlace solo (${cebo.join(', ') || 'nada'})`);
}

// Un párrafo sin la sangría de su elemento se sale de la lista y la parte en
// dos. Lo delata lo que va detrás: el elemento siguiente, pegado a él, u otro
// párrafo que sí la lleva.
console.log('\n— Y ningún párrafo se sale de su lista —');
{
  const salidos = (texto) => [...sinCercados(texto).matchAll(/^(?!- |\d+\. |[|#>]|<!--)\S.*\n(?=- |\n {2}\S)/gm)]
    .map((m) => m.input.slice(0, m.index).split('\n').length);
  ninguno(DOCUMENTOS.flatMap(([ruta, texto]) => salidos(texto).map((n) => `${ruta}:${n}`)), 'los párrafos de cada lista llevan la sangría de su elemento', '; no: ');
  const cebo = salidos('- Uno.\n\nSuelto.\n- Dos.\n\nSuelto.\n\n  Suyo.\n\nAntes de otra:\n\n- Tres.');
  ok(cebo.join() === '3,6', `  y caza el que se sale, no el que presenta una lista (${cebo.join(', ') || 'nada'})`);
}

// La norma lo pide (`diseno/estilo.md`): el comentario de una orden va en el
// renglón de encima. Detrás, la terminal de un Mac no lo toma por un
// comentario, sino por más argumentos, y la orden copiada falla. Encima lo lee
// como otra orden, que no conoce, y sigue con la de debajo, salvo que lleve un
// signo de los suyos: una comilla suelta se la llevaría, y lo que fuera tras un
// punto y coma se ejecutaría.
console.log('\n— Y las órdenes de los documentos se copian sin tropezar con su comentario —');
{
  const malComentadas = (texto) => {
    let ordenes = false;
    return texto.split('\n').flatMap((l, i) => {
      if (/^\s*```/.test(l)) { ordenes = /^\s*```bash\b/.test(l); return []; }
      return ordenes && (/^\s*[^#\s].*\s#\s/.test(l) || /^\s*#.*[()'"`;&|<>\\]/.test(l)) ? [i + 1] : [];
    });
  };
  ninguno(DOCUMENTOS.flatMap(([ruta, texto]) => malComentadas(texto).map((n) => `${ruta}:${n}`)).slice(0, 8),
          'cada orden lleva su comentario encima, sin un signo que la terminal tome por suyo', '; no: ');
  const cebo = malComentadas(['```bash', 'npm ci   # instala', '# instala', 'npm ci', "# lo de 'npm'", '# todo (o casi)', '```',
    '```python', 'x = 1  # uno', '```', 'npm ci   # en la prosa'].join('\n'));
  ok(cebo.join() === '2,5,6', `  y caza el comentario de detrás y el que lleva comillas o paréntesis, solo en un bloque de órdenes (${cebo.join(', ') || 'nada'})`);
}

// Las bandas las da `GENEROS`: una cambiada en un sitio y no en el otro haría
// medir una cosa y contar otra.
console.log('\n— Y la norma de estilo enseña las bandas que mide la herramienta —');
alDia(leer('diseno', 'estilo.md'), 'bandas', tablaDeBandas(), 'las bandas de `diseno/estilo.md` son las de `herramientas/estilo.mjs`');
alDia(leer('diseno', 'estilo.md'), 'generos', documentosDeCadaGenero(), '  y los documentos que forman cada género, también');

// La norma lo pide (`diseno/estilo.md`): el pasaje que se repite en varios
// manuales abre en todos con su rótulo del repertorio, para que quien lee dos
// lo encuentre en el mismo sitio. Cada pasaje se reconoce por unas palabras que
// lleva en todos los manuales que lo cuentan.
console.log('\n— Y los pasajes que se repiten en los manuales abren con el rótulo de su repertorio —');
{
  const PASAJES = {
    'Un mensaje es de dos': /Lo leéis tú y quien lo recibe/,
    'Lo que te escriben': /Tu (?:grupo|pestaña) del directorio/,
    'Lo que dejas a medias': /se guarda como borrador de esa conversación/,
    'La mensajería no se apaga': /canal de contacto y de denuncia/,
    'Lo que alcanza': /documentos públicos, el registro administrativo, los avisos de la casa/,
    'Lo que no alcanza': /sin publicar, (?:los|tus) votos en curso/,
    'Si una visita no te cuadra': /escribe a la Dirección, que nombra a los Técnicos/
  };
  const queLoCuentan = (palabras, textos) => textos.flatMap(([f, texto]) => texto.split(/\n{2,}/).map(deCorrido)
    .filter((p) => palabras.test(p) && !p.startsWith('- ')).map((p) => [f, p]));
  const sinRotulo = (textos) => Object.entries(PASAJES).flatMap(([r, palabras]) =>
    queLoCuentan(palabras, textos).filter(([, p]) => !p.startsWith(`**${r}`)).map(([f]) => `${f}, «${r}»`));
  ninguno(sinRotulo(manuales), `los ${Object.keys(PASAJES).length} pasajes comunes abren con el mismo rótulo en los manuales que los cuentan`, '; no: ');
  const norma = deCorrido(leer('diseno', 'estilo.md'));
  ninguno(Object.entries(PASAJES).filter(([r, palabras]) => queLoCuentan(palabras, manuales).length < 2 || !norma.includes(`«${r}»`)).map(([r]) => r),
          '  cada uno se cuenta en dos manuales o más, y `diseno/estilo.md` da su rótulo', '; no: ');
  const cebo = sinRotulo([['cebo.md', 'Lo leéis tú y quien\nlo recibe.\n\n**Un mensaje es de dos.** Lo leéis tú y quien lo recibe.']]);
  ok(cebo.join() === 'cebo.md, «Un mensaje es de dos»', `  y se caza el que no lo lleva (${cebo.join('; ') || 'nada'})`);
}

// Un manual cita entre comillas lo que se lee en la pantalla: un botón, una
// pestaña, la frase de un aviso. Si la pantalla cambia sus palabras y el manual
// no, quien lo sigue busca algo que ya no está. Cada cita ha de estar en el
// fuente, salvo la que lleva una cifra, que la pantalla compone, y las que se
// nombran aquí: los ejemplos, las palabras del diseño, un título del propio
// manual y lo que la pantalla compone.
console.log('\n— Y los rótulos que citan los manuales están en el código —');
{
  const OTRAS = ['límite de votos', 'registro cronológico', 'Cuerda y percusión', 'Asamblea-general', 'Refugio y rutas, Secretaría', 'De acuerdo', 'nada aún',
    'Avisar a toda la casa', 'Para guardar, …', 'Para convocar, …', 'Volver al modo Gestor', 'Volver al modo Anfitrión', 'A vs. B', 'Gana A',
    'Emite código personal para Fulana de Tal', 'Releva de la anfitrionía a *Nombre*: *motivo*'];
  const llano = (texto) => deCorrido(texto.replace(/&nbsp;|\\u00a0/g, ' '));
  const fuente = enElFuente((texto) => [llano(texto), llano(texto.replace(/<[^>]+>/g, ''))]).map(([, texto]) => texto).join('\n');
  const citas = manuales.flatMap(([f, texto]) => [...deCorrido(texto).matchAll(/«([^«»\d]+)»/g)].map(([, cita]) => [f, cita]));
  const falta = (cita) => !fuente.includes(cita.replace(/:? …$/, ''));
  ninguno(citas.filter(([, cita]) => falta(cita) && !OTRAS.includes(cita)).map(([f, cita]) => `${f}, «${cita}»`),
          `las ${citas.length} citas sin cifras de los manuales están en el código, salvo ${OTRAS.length}, que son ejemplos, palabras del diseño, un título del propio manual o lo que la pantalla compone`, '; no: ');
  ninguno(OTRAS.filter((cita) => !falta(cita) || !citas.some(([, otra]) => otra === cita)),
          '  que el detector echa de menos y siguen en su manual', '; no: ');
}

// `CHANGELOG.md` lleva una sola entrada, la de la entrega, con su día, el que
// fecha la ficha de cita que GitHub ofrece para citar el repositorio. Con otro
// día en la ficha, una cita no diría qué DEMO es. El pie no dice versión: la
// DEMO publicada es la de su dirección.
console.log('\n— Y la versión es el día de la entrega, en el registro de cambios y en la ficha de cita —');
{
  const fechas = [...leer('..', 'CHANGELOG.md').matchAll(/^## (\d{4}-\d{2}-\d{2})\b/gm)].map((m) => m[1]);
  ok(fechas.length === 1, `\`CHANGELOG.md\` lleva una sola entrada, la de la entrega: ${fechas.join(', ') || 'ninguna'}`);
  const [version, publicada] = [fichaDeCita.version, fichaDeCita['date-released']].map((v) => v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? ''));
  ok(fechas.join() === version && version === publicada,
     `y la ficha de cita (\`CITATION.cff\`) lleva como versión y como fecha ese día: ${version || 'ninguna'} y ${publicada || 'ninguna'}`);
}

// Quien llega a GitHub pregunta qué calendario pide un comicio antes de
// recorrer la DEMO: el README lo dice en una frase, con la duración en letra y
// las fases por su orden, las de una semana y la que publica los resultados.
// Copiada a mano, envejecería sin que nada fallara si cambia el calendario.
console.log('\n— Y el README de la raíz cuenta el calendario de un comicio como la regla —');
{
  const frase = DE_LA_RAIZ.match(/Cada comicio dura ([a-zá-úñ]+ semanas), una por fase: ([^.]+)\. Después, la ([A-ZÁ-Ú][a-zá-úñ]+)/);
  const fases = (frase?.[2] ?? '').split(/, | y /).map((f) => f.replace(/^(?:el|la) /, ''));
  const ultima = FASES_DEL_CALENDARIO.filter((f) => !FASES_CON_SEMANA.includes(f));
  ok(frase?.[1] === SEMANAS_EN_LETRA && fases.join() === FASES_CON_SEMANA.join() && ultima.length === 1 && frase?.[3] === ultima[0],
     `el README de la raíz dice que un comicio dura ${SEMANAS_EN_LETRA}, una por fase (${FASES_CON_SEMANA.join(', ')}), y que después llega la ${ultima.join(', ')}`
     + (frase ? '' : '; no lo dice con esa frase'));
}

// Transparencia, «Tus comprobantes» y la metodología remiten a lo que fijan el
// README del proyecto y la guía de auditoría para rehacer fuera lo que
// enseñan (`EN_EL_REPOSITORIO`, en `en-el-repositorio.ts`). GitHub ancla cada
// título solo: si uno cambia, el enlace llevaría al principio del documento sin
// que nada lo dijera.
console.log('\n— Y los apartados de la documentación que enlazan las pantallas existen —');
{
  const documentos = new Map(['README.md', 'auditoria.md'].map((f) => [enElRepositorio(f, 'zovilop/'), anclasDe(leer(f))]));
  const sinTitulo = Object.entries(EN_EL_REPOSITORIO).filter(([, d]) => {
    const [camino, ancla] = d.split('#');
    return !documentos.has(camino) || (ancla !== undefined && !documentos.get(camino).has(decodeURIComponent(ancla)));
  }).map(([k, d]) => `${k} (${d})`);
  ok(Object.keys(EN_EL_REPOSITORIO).length >= 4 && sinTitulo.length === 0,
     `las ${Object.keys(EN_EL_REPOSITORIO).length} remisiones de las pantallas al README del proyecto y a la guía de auditoría llevan a un documento y a un título que existen${salvo(sinTitulo, '; no: ')}`);
}

// La ayuda da una pregunta por falta (`LO_QUE_LE_FALTA`, en
// `en-el-repositorio.ts`), cada una con el rótulo en negrita de la lista del
// README que contesta, en su orden, y remite al README, que explica cada una.
// Una falta nueva en el README, o una que se resuelve, ha de llegar también a
// la pantalla.
console.log('\n— Y lo que le falta a la DEMO, en la ayuda, es la lista del README —');
{
  const apartado = readme.split(/^## /m).find((t) => t.startsWith('Lo que le falta para un comicio real\n')) ?? '';
  const rotulos = [...apartado.matchAll(/^- \*\*(.+?)\*\*/gm)].map((m) => m[1]);
  const distintos = rotulos.length !== LO_QUE_LE_FALTA.length ? [`el README da ${rotulos.length} y la ayuda ${LO_QUE_LE_FALTA.length}`]
    : rotulos.flatMap((r, i) => r === LO_QUE_LE_FALTA[i].falta ? [] : [`«${r}» en el README, «${LO_QUE_LE_FALTA[i].falta}» en la ayuda`]);
  ok(rotulos.length >= 5 && distintos.length === 0,
     `las ${rotulos.length} faltas del README son las de la ayuda, en su orden${salvo(distintos, '; no: ', '; ')}`);
}

// Una pantalla lleva a una sección de un manual con su nombre en la dirección
// (`routerLink="/manual/<clave>"` y `[queryParams]="{ seccion: '…' }"`): el
// manifiesto, al precio del voto público; la ayuda, al vocabulario. El nombre
// sale del título (`idDeSeccion`): retitulada la sección, el enlace abriría el
// manual por el principio sin que nada lo dijera.
console.log('\n— Y las pantallas que abren un manual por una sección la abren en una que existe —');
{
  const PATRON = /routerLink="\/manual\/([a-z]+)"\s+\[queryParams\]="\{ seccion: '([^']+)' \}"/g;
  const secciones = (clave) => {
    const md = manuales.find(([f]) => f === MANUALES[clave]?.md)?.[1];
    return md === undefined ? [] : documentoDelManual(md, clave).secciones.map((s) => s.id);
  };
  const enlaces = ficheros.flatMap(([f, texto]) => [...sinProsa(texto).matchAll(PATRON)]
    .map(([, clave, seccion]) => ({ donde: desdeAqui(f), clave, seccion })));
  const rotos = enlaces.filter(({ clave, seccion }) => !secciones(clave).includes(seccion)).map((e) => `${e.donde}, ${e.clave}: ${e.seccion}`);
  ok(enlaces.length >= 2 && rotos.length === 0,
     `los ${enlaces.length} enlaces de las pantallas a una sección de un manual llevan a una que existe (${enlaces.map((e) => `${e.clave}: ${e.seccion}`).join(', ')})${salvo(rotos, '; no: ', '; ')}`);
  ok(secciones('participante').length > 5 && !secciones('participante').includes('no-existe-el-voto-secreto')
     && [...`<a routerLink="/manual/indice" [queryParams]="{ seccion: 'vocabulario' }">`.matchAll(PATRON)].length === 1,
     '  y el detector lee el enlace como se escribe, y solo da por sección un título de segundo nivel');
}
