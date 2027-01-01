// El núcleo calculable da lo que debe, comprobado sin navegador.
//
// La huella, el CSV, el barajado de los números públicos y el sorteo ponderado
// están en `nucleo.ts`, fuera del servicio, porque Node carga TypeScript
// borrando tipos y el decorador `@Injectable` no es un tipo. Se comprueban en
// segundos en cada subida, como el reglamento en `reglas`.
import { readFileSync } from 'node:fs';
import { banco, enCifras, huellaHex, extraccionRehecha, salvo } from './comun.mjs';
import {
  MUESTRA_PARTICIPANTES, MUESTRA_CONTRIBUCIONES, MUESTRA_COMPARACIONES, MUESTRA_RATIO, recuentoDeMuestra, votosDeMuestra, firmantesDeMuestra
} from '../src/components/transparencia/muestra.ts';
import {
  sha256, csvDe, lineaDeCabecera, celdaLeida, barajarConSemilla, barajadoDeLaLista, parPublicado,
  sortearPar, azarSembrado, semillaNueva, esSemilla, huellaDeLaSemilla, extraccionDelSorteo, extraccionDeLaNumeracion, LARGO_DE_LA_SEMILLA,
  ordenReproducible, ordenLegible,
  puntuacion, comparaPuntuacion, ordenDeLaClasificacion, cuartoDeMayorConsenso,
  fechaDelDocumento, horaDelDocumento, hexAlAzar, indiceAlAzar, bloqueDelSorteo, tamanoDeBloque,
  listaCongeladaDe, semillaDeHuella, siguienteOrdinal, enumeracion,
  citaCorta, LARGO_DE_UNA_CITA, hojaDeLaFila, eslabonDeLaHoja, eslabonDe
} from '../src/services/nucleo.ts';
import { numerarElCenso, numerarLaLista } from '../src/services/congelacion.ts';
import {
  lineaDelLibro, lineaDeLasFilas, lineaDeLaVotacion, lineaDeLaSemilla, lineaDelCompromiso, lineaDeLaLista, lineaDelCenso, lineaDeLaCadencia,
  lineaDeLosEncuentros, lineaDelTecho, lineaDeLaBaja, lineaDeLosSinVotar, lineaDelSello,
  lineaDeLaParticipacion, lineaDelUmbral, lineaDeLasCuentasConVoto, lineaDeLaVisibilidad
} from '../src/services/cabecera.ts';
import { MARCO_POR_DEFECTO, apartadasDelSuelo, cambiosDeConfig, cambiosDelMarco, cifrasDeConfig, techoDeVotos } from '../src/services/reglas.ts';
import { actaDelCalendario, crearCalendario } from '../src/services/calendario.ts';
import { eslabonesRotos, leerLibro } from '../src/components/transparencia/libro-publicado.ts';
import { conMillares, dosDecimales, duracionEnLetra, enLetra, unidadEnLetra } from '../src/services/cifras.ts';
import { CUENTA_DEMO, IDENTIDAD_OLVIDADA } from '../src/services/tipos.ts';
import { ACTA_DEL_ALTA, ACTA_DEL_OLVIDO, MATERIA_DEL_ACTA, actaDelDespliegue, actaDelOlvido, fraseDelActa } from '../src/services/actas.ts';
import { VINCULO_OLVIDADO } from '../src/services/miembros.ts';

const { ok, ninguno, fin } = banco();

// Una semilla de comicio para las pruebas, la del ejemplo del README.
const SEMILLA = '0123456789abcdef'.repeat(4);
const ORDINALES = ['primera', 'segunda', 'tercera', 'cuarta', 'quinta', 'sexta', 'séptima', 'octava', 'novena', 'décima'];
const NUCLEO = readFileSync(new URL('../src/services/nucleo.ts', import.meta.url), 'utf8');
// El servicio, con cada frase que escribe en varios trozos, seguida.
const SERVICIO = readFileSync(new URL('../src/services/polivoz.service.ts', import.meta.url), 'utf8').replace(/'\s*\+ '/g, '');
// Un apartado del README: tal cual y en un solo renglón.
const apartado = (titulo) => {
  const crudo = (readFileSync(new URL('../README.md', import.meta.url), 'utf8').split(`\n## ${titulo}\n`)[1] ?? '').split(/^## /m)[0];
  return { crudo, llano: crudo.replace(/\s+/g, ' ') };
};
// Una pareja, sin su orden.
const pareja = (i, j) => i < j ? `${i}-${j}` : `${j}-${i}`;
// La ley exacta del sorteo: el primero sale ∝ w sobre el bombo y el segundo ∝ w
// sobre el resto, de modo que
//   P({i,j}) = (w_i·w_j / W) · [ 1/(W−w_i) + 1/(W−w_j) ]
const leyDelPar = (pesos, i, j) => {
  const W = pesos.reduce((s, w) => s + w, 0);
  return pesos[i] * pesos[j] / W * (1 / (W - pesos[i]) + 1 / (W - pesos[j]));
};
// De esas parejas, la que más se aparta de su cuota en lo contado.
const peorDesvio = (pesos, parejas, cuenta) => {
  const ley = parejas.map(([i, j]) => leyDelPar(pesos, i, j)), suma = ley.reduce((s, p) => s + p, 0);
  const sorteos = [...cuenta.values()].reduce((s, n) => s + n, 0);
  return parejas.map(([i, j], k) => ({ clave: pareja(i, j), desvio: Math.abs((cuenta.get(pareja(i, j)) || 0) / sorteos / (ley[k] / suma) - 1) }))
    .reduce((a, b) => b.desvio > a.desvio ? b : a);
};

// La huella se compara con la de referencia que trae Node (`huellaHex`).
console.log('\n— La huella es la de la norma, y no una parecida —');
{
  // Las implementaciones a mano fallan en los bordes del relleno (bloques de
  // 512 bits): se barren longitudes hasta 300, desde la cadena vacía, con
  // caracteres de 1, 2 y 4 bytes, que cubren todos los restos módulo 64.
  let discrepan = 0, probadas = 0;
  for (let n = 0; n <= 300; n++) {
    for (const letra of ['a', 'ñ', '👍']) {
      const t = letra.repeat(n);
      probadas++;
      if (sha256(t) !== huellaHex(t)) discrepan++;
    }
  }
  ok(discrepan === 0,
     `ninguna de las ${probadas} cadenas de 0 a 300 caracteres de uno, dos y cuatro bytes discrepa de la de referencia${discrepan ? ` (${discrepan})` : ''}`);

  // Un documento de más de un megabyte, como el libro de un comicio grande.
  const grande = Array.from({ length: 30_000 }, (_, i) => `"${i + 1}","01/10/2026","12:00:${String(i % 60).padStart(2, '0')}","${i} vs. ${i + 1}","${i % 997}"`).join('\n');
  ok(grande.length > 1_000_000 && sha256(grande) === huellaHex(grande),
     `un documento de ${(grande.length / 1e6).toFixed(1)} MB da la misma huella que la de referencia`);

  const delCenso = ['María González', 'Asociación Vecinal Puente Verde', 'Julián Bravo',
                    'Ateneo de Valdebruma', '«Comparaciones» — el libro'];
  ok(delCenso.every(t => sha256(t) === huellaHex(t)),
     'y los nombres acentuados del censo dan la misma huella que la de referencia');
}

console.log('\n— El CSV entrecomilla todo, y lo de dentro lo duplica —');
{
  ok(csvDe(['A', 'B'], [['1', '2']]) === '"A","B"\n"1","2"',
     'cabecera y fila, cada celda entre comillas');
  ok(csvDe(['A'], [['di "hola"']]) === '"A"\n"di ""hola"""',
     'una comilla dentro sale duplicada, que es como se escapa en CSV');
  ok(csvDe(['A'], [['con, coma']]) === '"A"\n"con, coma"',
     'una coma dentro no parte la celda');
  ok(csvDe(['A'], [['dos\nrenglones']]) === '"A"\n"dos\nrenglones"',
     'y un salto de línea tampoco parte la fila');
  ok(csvDe(['A'], [['']]) === '"A"\n""', 'la celda vacía sale vacía y entrecomillada');
  ok(csvDe(['A'], []) === '"A"', 'sin filas, solo la cabecera y sin salto al final');
}

console.log('\n— Y la celda que una hoja de cálculo ejecutaría sale desarmada —');
{
  // Las hojas de cálculo ejecutan como fórmula la celda que empieza por `=`,
  // `+`, `-` o `@`. Se antepone un apóstrofo, que leen como texto y no pintan.
  for (const inicial of ['=', '+', '-', '@', '\t', '\r']) {
    ok(csvDe(['A'], [[`${inicial}1+1`]]) === `"A"\n"'${inicial}1+1"`,
       `una celda que empieza por ${JSON.stringify(inicial)} sale con su apóstrofo delante`);
  }
  // La que separa por el punto y coma parte ahí el texto, y toma por un campo
  // vacío las comillas, dobladas, con que empiece el trozo.
  ok(csvDe(['A'], [['Más bancos;=1+1']]) === `"A"\n"Más bancos;'=1+1"` && csvDe(['A'], [['Más bancos;"=1+1']]) === `"A"\n"Más bancos;'""=1+1"`,
     'y también tras un punto y coma, aunque lleve comillas delante');
  ok(csvDe(['A'], [['1+1; o 2']]) === '"A"\n"1+1; o 2"',
     'y el mismo signo en medio no toca nada: lo peligroso es la inicial');
  ok(csvDe(['A'], [['Propongo un banco a la sombra.']]) === '"A"\n"Propongo un banco a la sombra."',
     'una contribución corriente sale tal cual');

  // El texto firmado se recupera quitando los apóstrofos iniciales; por eso
  // también se neutraliza el apóstrofo.
  const celda = (texto) => csvDe(['A'], [[texto]]).split('\n')[1].slice(1, -1).replace(/""/g, '"');
  const ida = ['=SUMA(A1)', "'ya iba entrecomillado", '-3 grados', 'texto normal', '@nadie', '', 'una;=2', `una;"-2";'tres'; y ;`];
  ninguno(ida.filter(t => celdaLeida(celda(t)) !== t), `el texto firmado se recupera quitando sus apóstrofos, en los ${ida.length} casos`, '; no: ');
  ok(celdaLeida("'=1") === '=1' && celdaLeida('=1') === '=1',
     'y quitar es quitar UNO: la celda ya limpia se queda como está');
}

console.log('\n— La cabecera del libro es de dos celdas: la almohadilla y su frase —');
{
  // Empieza por «#», que es como la salta quien lee el CSV, y la frase va en
  // su celda, desarmada como cualquier otra: suelta, con un nombre que lleva
  // coma, la línea se partiría, y lo que sigue a la coma se ejecutaría.
  ok(lineaDeCabecera('comparaciones · Prioridades · Puente Verde') === '#,"comparaciones · Prioridades · Puente Verde"',
     'la almohadilla sola y, tras la coma, la frase entre comillas');
  ok(lineaDeCabecera('casa · Puente,=HYPERLINK("x")') === '#,"casa · Puente,=HYPERLINK(""x"")"',
     'una coma y unas comillas dentro de la frase no la parten');
  ok(lineaDeCabecera('-1+1') === `#,"'-1+1"`,
     'y la frase que empieza por lo que se ejecuta sale con su apóstrofo, como cualquier celda');
}

console.log('\n— El barajado reparte los identificadores sin favorecer a nadie —');
{
  // Fisher-Yates reparte las m! ordenaciones por igual; la variante más obvia
  // (cada posición entre todas) sesga, pero no en todas las posiciones: con el
  // recorrido hacia atrás del servicio, deja la primera exactamente uniforme y
  // desvía las demás hasta un 23,5 %. Por eso se cuenta la matriz entera, cada
  // número en cada posición: diez mil por casilla, y el 5 % queda lejos del
  // ruido y de ese 23,5 %.
  const m = 6, N = 60000;
  const semillas = azarSembrado(19);
  const casillas = Array.from({ length: m }, () => new Array(m).fill(0));
  for (let k = 0; k < N; k++) {
    barajarConSemilla(m, Math.floor(semillas() * 4294967296)).forEach((v, posicion) => casillas[posicion][v - 1]++);
  }
  let peor = 0, donde = '';
  casillas.forEach((fila, posicion) => fila.forEach((c, i) => {
    const desvio = Math.abs(c - N / m) / (N / m);
    if (desvio > peor) { peor = desvio; donde = `el ${i + 1} en la posición ${posicion + 1}`; }
  }));
  ok(peor < 0.05,
     `en ${N} barajados de ${m}, ningún número sale en ninguna posición más de un 5 % lejos de su cuota (peor: ${(peor * 100).toFixed(2)} %, ${donde})`);
}

// El orden del censo decide la semilla de su barajado y el número de cada
// persona: no puede depender del idioma del entorno. `localeCompare` sin
// idioma usa el del entorno, y solo en español la ñ es letra aparte.
console.log('\n— El orden de lo que se sella no depende del idioma de quien lo ejecuta —');
{
  // Por punto de código la Z va antes que la a, y ningún idioma ordena así:
  // falla en cualquier máquina si `localeCompare` vuelve al censo. Fuera del
  // plano básico, la unidad UTF-16 y el punto de código discrepan: un emoji va
  // después de «ﬁ» por punto de código, como en los octetos UTF-8, y antes por
  // unidades. Quien rehaga la lista con `sorted()` de Python ordena por punto
  // de código.
  const muestra = ['', 'a', 'b', 'ab', 'A', 'alfa', 'Zeta', 'Inés', 'Iñaki', 'Nube', 'Ñu', 'aﬁ', 'a\u{1F600}', 'Ａ', '\u{1F600}',
    'Te quiero \u{2764}\u{FE0F}', 'Te quiero \u{2764}\u{1F496}'];
  const porOctetos = (x, y) => Buffer.compare(Buffer.from(x, 'utf8'), Buffer.from(y, 'utf8'));
  const torcidos = muestra.flatMap(x => muestra.filter(y => Math.sign(ordenReproducible(x, y)) !== porOctetos(x, y)).map(y => `«${x}» y «${y}»`));
  ninguno(torcidos.slice(0, 3), `el orden de lo que se sella va por punto de código en los ${muestra.length ** 2} pares probados, cada uno consigo mismo y en los dos sentidos`, '; no en ');

  // El comparador del censo publicado es el contrario a propósito («Álvaro» no
  // va tras la zeta); lleva el idioma escrito, así que tampoco depende del
  // entorno.
  ok(ordenLegible('Ñu', 'Nube') > 0,
     'el orden de lo que se lee va en español: la ñ detrás de la n');
  ok(ordenLegible('Álvaro', 'Zoe') < 0,
     'y la A con tilde es una A, no algo que va después de la zeta');
}

// La huella del censo da la semilla de su congruencial. La de la lista, que con
// la semilla del comicio baraja su número a cada contribución, la comprueba
// `reglas`, con la congelación (`congelacion.ts`), y también que una retirada
// no mueva a las demás.
console.log('\n— La huella del censo siembra su barajado —');
{
  ok(semillaDeHuella('f'.repeat(64)) === 0xffffffff && semillaDeHuella('0'.repeat(64)) === 0,
     'la semilla del censo son los ocho primeros dígitos de su huella: del 0 al 2³² − 1');
  ok(semillaDeHuella('0000002a' + 'f'.repeat(56)) === 42 && semillaDeHuella('0000002a' + '0'.repeat(56)) === 42,
     'y lo que viene detrás de ellos no la mueve');

  // La DEMO y la congelación del servicio siembran con las mismas piezas: dos
  // copias de la fórmula podrían divergir sin que ninguna huella lo dijera.
  const fuentes = ['polivoz.service.ts', 'congelacion.ts'].map(f => readFileSync(new URL('../src/services/' + f, import.meta.url), 'utf8'));
  ok(fuentes.every(f => !/slice\(0,\s*(8|13)\)/.test(f)) && /listaCongeladaDe\(/.test(fuentes[1]) && /semillaDeHuella\(/.test(fuentes[1])
     && /numerarPorBarajado\(/.test(fuentes[1]) && /barajadoDeLaLista\(/.test(fuentes[1]) && /extraccionDelSorteo\(/.test(fuentes[0]),
     'y el servicio congela y sortea con estas mismas piezas, no con una copia suya');
}

console.log('\n— El sorteo empareja por mérito, y el lado lo echa a suertes —');
{
  ok(sortearPar([], () => false, () => 0.5) === null, 'sin contribuciones no hay duelo');
  ok(sortearPar([3], () => false, () => 0.5) === null, 'con una sola tampoco: nadie arbitra en causa propia');
  for (const pesos of [[0, 0], [0, 1], [-1, 2, 3], [NaN, 1, 1], [Infinity, 1, 1], [1e308, 1e308]]) {
    let extracciones = 0;
    const par = sortearPar(pesos, () => false, () => { extracciones++; return 0; });
    ok(par === null && extracciones === 0, 'un bombo inválido o sin dos pesos positivos no consume azar: ' + pesos);
  }
  const sinPeso = sortearPar([0, 1, 1], () => false, () => 0);
  ok(sinPeso && sinPeso.every(i => i > 0), 'un cero exacto del generador no elige una contribución de peso cero');
  ok(sortearPar([0, 1, 1], (i, j) => i > 0 && j > 0, () => 0) === null,
    'la reserva tampoco propone pares de peso cero cuando se agotan los positivos');

  // Con estos pesos, el producto w_i·w_j se aparta de la ley hasta un 21 %.
  const pesos = [1, 2, 3, 4];
  const N = 200000;
  const azar = azarSembrado(19);
  const cuenta = new Map(), ladoIzquierdo = new Map();
  for (let k = 0; k < N; k++) {
    const p = sortearPar(pesos, () => false, azar), clave = pareja(...p);
    cuenta.set(clave, (cuenta.get(clave) || 0) + 1);
    if (pesos[p[0]] > pesos[p[1]]) ladoIzquierdo.set(clave, (ladoIzquierdo.get(clave) || 0) + 1);
  }
  const peor = peorDesvio(pesos, [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]], cuenta);
  ok(peor.desvio < 0.02,
     `en ${N} sorteos, cada pareja sale con su cuota de mérito (peor desvío ${(peor.desvio * 100).toFixed(2)} % en ${peor.clave})`);

  // El lado. Sin moneda, la mejor puntuada tiraría a la izquierda (para wx > wy,
  // «x primero» frente a «y primero» es (W−wy)/(W−wx)): el efecto Mateo.
  let peorLado = 0, claveLado = '';
  for (const [clave, total] of cuenta) {
    const d = Math.abs((ladoIzquierdo.get(clave) || 0) / total - 0.5);
    if (d > peorLado) { peorLado = d; claveLado = clave; }
  }
  ok(peorLado < 0.02,
     `y la mejor puntuada cae a la izquierda la mitad de las veces, y no las que le tocarían por peso (peor: ${((0.5 + peorLado) * 100).toFixed(1)} % en ${claveLado})`);
}

// La rama de reserva, que actúa cuando los pares libres pesan poco, no entrega
// el primero de la lista sin ponderar.
console.log('\n— Y la cola del reparto sigue la ley del reparto, no el orden de la lista —');
{
  // Para llegar a la reserva, los pares libres son los de menos peso: los cien
  // intentos ponderados fallan el 99,8 % de las veces.
  const pesos = [1, 2, 3, 500, 600];
  const libres = [[0, 1], [0, 2], [1, 2]];
  const juzgado = (i, j) => !libres.some(libre => pareja(...libre) === pareja(i, j));
  const base = azarSembrado(19);
  let consumo = 0;
  const azar = () => { consumo++; return base(); };

  const N = 20000;
  const cuenta = new Map();
  let porLaReserva = 0;
  for (let k = 0; k < N; k++) {
    consumo = 0;
    const clave = pareja(...sortearPar(pesos, juzgado, azar));
    // Cien intentos de dos extracciones, más selección y moneda: doscientos dos
    // números son la firma de la reserva.
    if (consumo >= 200) porLaReserva++;
    cuenta.set(clave, (cuenta.get(clave) || 0) + 1);
  }
  ok(porLaReserva / N > 0.95,
     `el ${(porLaReserva / N * 100).toFixed(1)} % de los sorteos ha salido por la reserva, que es la rama que se quiere mirar`);

  const peor = peorDesvio(pesos, libres, cuenta);
  ok(peor.desvio < 0.05,
     `y sigue la probabilidad de las dos extracciones, sin que la primera pareja de la lista se lleve el reparto (peor desvío ${(peor.desvio * 100).toFixed(2)} % en ${peor.clave})`);
}

// Una pareja con producto 1 compite contra otra de producto 1, pero sus
// probabilidades secuenciales son muy distintas. Este caso separa las dos leyes.
//
// Y en espejo: la reserva recorre los pares con i < j, y con el peso grande en
// el primer índice de su pareja solo cuenta el primer término de la fórmula,
// w_i·w_j·(1/(W − w_i) + 1/(W − w_j)). Torcido el segundo (1/(W + w_j)), el
// caso de siempre seguiría en verde; con el peso grande en el segundo índice,
// no.
for (const [pesos, grande, etiqueta] of [[[100, 0.01, 1, 1], 0, 'el caso desigual'],
                                         [[0.01, 100, 1, 1], 1, 'y en espejo, con el peso grande en el segundo índice de su pareja,']]) {
  const esperada = leyDelPar(pesos, 0, 1) / (leyDelPar(pesos, 0, 1) + leyDelPar(pesos, 2, 3));
  const azar = azarSembrado(19), N = 100000;
  let primera = 0, reservas = 0;
  for (let k = 0; k < N; k++) {
    let consumo = 0;
    const p = sortearPar(pesos, (i, j) => !['0-1', '2-3'].includes(pareja(i, j)), () => { consumo++; return azar(); });
    if (p.includes(grande)) primera++;
    if (consumo === 202) reservas++;
  }
  ok(reservas > N / 2, `${etiqueta} recorre la reserva en más de la mitad de los sorteos`);
  ok(Math.abs(primera / N - esperada) < 0.005,
    `  y principal y reserva mantienen la misma ley: la pareja del peso grande sale el ${(primera / N * 100).toFixed(2)} %, esperado ${(esperada * 100).toFixed(2)} %`);

  // Y un sorteo contado a mano. Cien intentos en vano gastan doscientas
  // extracciones en 0,5, y la siguiente, en 0,7, cae en la pareja del peso
  // grande. Con el producto de los dos pesos o con un solo orden caería en la
  // otra. La unitaria del verificador prueba su copia con los mismos vectores.
  let extracciones = 0;
  const contado = sortearPar(pesos, (i, j) => !['0-1', '2-3'].includes(pareja(i, j)), () => (++extracciones === 201 ? 0.7 : 0.5));
  ok(contado?.join() === '1,0' && extracciones === 202,
     `  y con la extracción 201 en 0,7 y las demás en 0,5, la reserva da la pareja 1,0 en 202 extracciones: ${contado} en ${extracciones}`);
}

// En coma flotante, restar los pesos puede dejar un resto sin llegar a cero
// (con el mayor valor de azar por debajo de uno). Entonces manda «el último
// admisible», en la extracción y en la enumeración: con peso, distinto del ya
// extraído y sin juzgar. Estos pesos dejan ese resto.
console.log('\n— Y si el redondeo deja un resto en el bombo, sale un par admisible —');
{
  const casiUno = () => 1 - 2 ** -53;
  const admisible = (pesos, juzgado, p) => p !== null && p[0] !== p[1]
    && pesos[p[0]] > 0 && pesos[p[1]] > 0 && !juzgado(p[0], p[1]);
  // Al extraer la segunda, sin la de 0,3, sobra un resto; detrás, una sin peso.
  const conCola = [0.1, 0.2, 0.3, 0];
  ok(admisible(conCola, () => false, sortearPar(conCola, () => false, casiUno)),
     'con un resto en el bombo sale la última que podía salir: ni la que no tiene peso ni la ya extraída');
  // Con dos, el último recurso al extraer la segunda es la primera de la lista.
  ok(admisible([0.1, 0.2], () => false, sortearPar([0.1, 0.2], () => false, casiUno)),
     'y con dos, la otra, aunque sea la primera de la lista');
  // Cien intentos contra el par juzgado llevan a enumerar, donde el resto
  // también aparece.
  const pesos = [0.1, 0.4, 0.9, 0.1];
  const juzgado = (i, j) => pareja(i, j) === '2-3';
  ok(admisible(pesos, juzgado, sortearPar(pesos, juzgado, casiUno)),
     'y entre los libres, el último de la lista, no uno que no existe');
}

// La regla del README: sale la primera con la que el resto queda en cero o por
// debajo. Con todas las extracciones en 0,5, el resto llega justo a cero a
// mitad del bombo, en la extracción y en la reserva; con «por debajo» solo,
// saldría la siguiente. La unitaria del verificador prueba su copia con los
// mismos vectores.
console.log('\n— Con el resto justo en cero, sale la que lo deja así —');
{
  const mitad = () => 0.5;
  const par = sortearPar([1, 1], () => false, mitad);
  ok(par?.join() === '1,0', `con pesos 1 y 1, la primera deja el resto en cero y sale, y la moneda la pone a la derecha: ${par}`);
  const reserva = sortearPar([1, 1, 1], (i, j) => pareja(i, j) === '0-1', mitad);
  ok(reserva?.join() === '2,0', `y en la reserva, con el par de las dos primeras ya juzgado, sale el de la primera y la tercera: ${reserva}`);
}

console.log('\n— Nadie juzga dos veces el mismo par, y el bombo se agota —');
{
  const pesos = [5, 3, 8, 2, 7, 4];
  const juzgados = new Set();
  const azar = azarSembrado(19);
  let repetidos = 0, sacados = 0;
  for (let k = 0; k < 100; k++) {
    const p = sortearPar(pesos, (i, j) => juzgados.has(pareja(i, j)), azar);
    if (p === null) break;
    if (juzgados.has(pareja(...p))) repetidos++;
    juzgados.add(pareja(...p));
    sacados++;
  }
  ok(repetidos === 0, 'ningún par sale dos veces');
  ok(sacados === 15, `salen los 15 pares de seis contribuciones, ni uno menos (${sacados})`);
  ok(sortearPar(pesos, () => true, azar) === null,
     'y con todo juzgado devuelve que no hay nada que proponer, en vez de repetir');
}

// Cuánto flujo gasta cada extracción. Según el §9.1, un tercero rehace el
// reparto con el CSV y la semilla: tres llamadas por par (los dos y la moneda),
// dos más por intento en un par juzgado, y dos de la reserva. Una de más
// dejaría irreproducible cada libro publicado.
console.log('\n— Y cada extracción gasta el flujo en una cantidad que se puede escribir —');
{
  const contando = (semilla) => {
    const f = azarSembrado(semilla);
    let n = 0;
    return { azar: () => { n++; return f(); }, cuenta: () => n };
  };
  const pesos = [3, 1, 2, 5, 1, 4, 2];

  const limpio = contando(19);
  sortearPar(pesos, () => false, limpio.azar);
  ok(limpio.cuenta() === 3, 'un par entregado a la primera gasta tres: los dos contendientes y la moneda del lado');

  let rechazos = 0;
  const conRechazos = contando(19);
  sortearPar(pesos, () => rechazos++ < 3, conRechazos.azar);
  ok(conRechazos.cuenta() === 3 + 3 * 2, 'y cada intento que cae en un par ya juzgado cuesta dos más');

  // Con un único par libre, los cien intentos fallan y entra la enumeración:
  // cien a dos, más dos.
  const soloUnLibre = contando(19);
  const veinte = Array.from({ length: 20 }, (_, i) => 1 + (i % 5));
  const par = sortearPar(veinte, (i, j) => pareja(i, j) !== '0-19', soloUnLibre.azar);
  ok(soloUnLibre.cuenta() === 100 * 2 + 2, 'y agotar los cien intentos para caer en la reserva gasta doscientos dos');
  ok(par !== null && pareja(...par) === '0-19', 'sin dejar de entregar el único par que quedaba libre');
}

// La especificación escrita, «El sorteo, paso a paso» en el README, da vectores
// para rehacer el sorteo fuera. Si el generador o el barajado cambian, el
// README deja de decir la verdad, y esto lo nota.
console.log('\n— Y los vectores del README son los del sorteo —');
{
  const seccion = apartado('El sorteo, paso a paso').llano;
  ok(seccion.length > 0, 'el README especifica el sorteo en «El sorteo, paso a paso»');

  // La semilla y la lista del ejemplo, como las dice: la semilla, un trozo
  // repetido, con el principio de su huella; la lista, la del texto vacío.
  const trozo = seccion.match(/Con la semilla «([0-9a-f]+)» cuatro veces seguidas \(su huella empieza por ([0-9a-f]{8})\) y la lista de huella ([0-9a-f]{8})… \(la del texto vacío\)/);
  const semilla = trozo ? trozo[1].repeat(4) : '', lista = sha256('');
  ok(!!trozo && semilla === SEMILLA && huellaDeLaSemilla(semilla).startsWith(trozo[2]) && lista.startsWith(trozo[3]),
     `con la semilla y la lista que da, y el principio de sus huellas: ${trozo ? trozo[2] + ', ' + trozo[3] : 'no las da'}`);

  // Las primeras extracciones del sorteo del votante que dice, con diez
  // decimales, y la receta en Python, que es la del código.
  const votante = Number((seccion.match(/las seis primeras extracciones del sorteo del número (\d+) del censo son/) || [])[1]);
  const dichas = [...seccion.matchAll(/\b0,(\d{10})\b/g)].map(m => '0.' + m[1]);
  const dadas = dichas.map((_, i) => extraccionDelSorteo(semilla, lista, votante, i + 1).toFixed(10));
  ok(votante > 0 && dichas.length === 6 && dichas.every((d, i) => d === dadas[i]),
     `y las ${dichas.length} primeras extracciones del sorteo del número ${votante} del censo son las del generador: ${dadas.join(' ')}`);
  const python = seccion.match(/int\(hashlib\.sha256\(f"sorteo:\{semilla\}:\{lista\}:\{c\}:\{k\}"\.encode\(\)\)\.hexdigest\(\)\[:13\], 16\) \/ 2\*\*52/);
  ok(!!python && [1, 2, 3, 4, 5, 6].every(k => extraccionRehecha('sorteo', semilla, lista, votante, k) === extraccionDelSorteo(semilla, lista, votante, k)),
     'y la receta en Python que da, rehecha con el SHA-256 de Node, saca las mismas');
  ok(/«numeracion:semilla:lista:\*k\*»/.test(seccion) && [1, 2, 3].every(k => extraccionRehecha('numeracion', semilla, lista, k) === extraccionDeLaNumeracion(semilla, lista, k)),
     'y el flujo de la numeración, con su texto, «numeracion:semilla:lista:k»');

  // Restar los pesos no da lo mismo que acumularlos: con los del ejemplo, el
  // sorteo del código saca la que dice el README, y acumulando saldría la
  // anterior. Quien lo rehaga ha de restar, como dice.
  const ejemplo = seccion.match(/Con los pesos (\d+(?:\/\d+)?(?:, \d+(?:\/\d+)?)* y \d+(?:\/\d+)?), \*W\* es (\d+,\d+), y con \*u\* = (0,\d+), \*u\*·\*W\* es (\d+,\d+)\. Si se restan, tras la cuarta queda un resto de (\d,\d·10⁻[⁰¹²³⁴⁵⁶⁷⁸⁹]+), y sale la quinta; si se acumulan, la cuarta llega justo a \4, y saldría ella\./);
  const decimal = (t) => Number(t.replace(',', '.'));
  const delEjemplo = ejemplo ? ejemplo[1].split(/, | y /).map(f => { const [a, b = '1'] = f.split('/'); return Number(a) / Number(b); }) : [];
  const u = ejemplo ? decimal(ejemplo[3]) : NaN, W = delEjemplo.reduce((s, w) => s + w, 0);
  const extracciones = [u, 0, 0];
  const sacado = ejemplo ? sortearPar(delEjemplo, () => false, () => extracciones.shift()) : null;
  let acumulado = 0;
  const acumulando = delEjemplo.findIndex(w => (acumulado += w) >= u * W);
  // Lo que queda de `desde` tras restar los pesos que van antes de `hasta`,
  // salvo el del que ya salió (`sin`).
  const queda = (desde, hasta, sin) => delEjemplo.slice(0, hasta).reduce((r, w, i) => i === sin ? r : r - w, desde);
  const resto = queda(u * W, 4).toExponential(1).replace('.', ',').replace(/e-(\d+)$/, (_, e) => `·10⁻${[...e].map(d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]).join('')}`);
  ok(!!ejemplo && W === decimal(ejemplo[2]) && u * W === decimal(ejemplo[4]) && ejemplo[5] === resto && sacado?.[0] === 4 && acumulando === 3,
     'y restando los pesos del ejemplo el sorteo saca la quinta, como dice; acumulando, saldría la cuarta');

  // Y un duelo de principio a fin, con esos pesos y el flujo del votante de
  // las extracciones: lo que da cada producto, truncado a cuatro decimales, y
  // el par que el libro anota, en el orden en que se enseña.
  const duelo = seccion.match(/\*\*Un duelo, de principio a fin\.\*\* Con la semilla y la lista del ejemplo de las extracciones, el número (\d+) del censo pide su primer duelo a un bombo de (\S+) contribuciones, ninguna suya, de números públicos 1 a (\d+) y con los pesos del ejemplo del redondeo, que suman \*W\* = (\d+,\d+): 1\. La primera extracción por \*W\* da (\d+,\d{4})…[^]*?2\. Sin la (\d+), \*W\* − \*w.\* es (\d+,\d+)\. La segunda extracción por \7 da (\d+,\d{4})…[^]*?El libro anota «(\d+) vs\. (\d+)»/);
  const cuatro = (x) => (Math.trunc(x * 1e4) / 1e4).toFixed(4).replace('.', ',');
  const extraccion = (k) => extraccionDelSorteo(semilla, lista, Number(duelo?.[1] ?? 0), k), [u1, u2] = [1, 2].map(extraccion);
  let k = 0;
  const par = duelo ? sortearPar(delEjemplo, () => false, () => extraccion(++k)) : null;
  ok(!!duelo && enCifras(duelo[2]) === delEjemplo.length && Number(duelo[3]) === delEjemplo.length && decimal(duelo[4]) === W
     && duelo[5] === cuatro(u1 * W) && Number(duelo[6]) === par?.[0] + 1 && decimal(duelo[7]) === W - delEjemplo[par[0]]
     && duelo[8] === cuatro(u2 * (W - delEjemplo[par[0]])) && `${duelo[9]} vs. ${duelo[10]}` === `${par[0] + 1} vs. ${par[1] + 1}`,
     `y el duelo de principio a fin es el del sorteo: «${par ? `${par[0] + 1} vs. ${par[1] + 1}` : 'ninguno'}», con sus productos`);
  // Y lo que queda antes y después de restar la que sale en cada extracción,
  // que es lo que compara paso a paso quien escribe su propio sorteo.
  const restos = [...(duelo?.[0] ?? '').matchAll(/quedan (\d,\d{4})…: la \S+ lo deja en −(\d,\d{4})…, y sale la (\d+)\./g)].map(m => m.slice(1).join(' '));
  const debidos = par ? [[u1 * W, par[0]], [u2 * (W - delEjemplo[par[0]]), par[1], par[0]]]
    .map(([desde, i, sin]) => [cuatro(queda(desde, i, sin)), cuatro(-queda(desde, i + 1, sin)), i + 1].join(' ')) : [];
  ok(debidos.length === 2 && restos.join() === debidos.join(), `y con sus restos, antes y después de la que sale: ${debidos.join('; ')}${salvo(restos.filter(r => !debidos.includes(r)), '; el README dice ')}`);

  const constantes = ['1664525', '1013904223'];
  ok(constantes.every(c => seccion.includes(c) && NUCLEO.includes(c)), `con las constantes del congruencial del censo, las del código: ${constantes.join(', ')}`);

  // El barajado de ejemplo de la lista: el de su flujo, con esa semilla y esa
  // lista, y quién recibe el número 2.
  const deLaLista = seccion.match(/Con la semilla y la\s+lista del ejemplo de las extracciones y \S+ contribuciones, el barajado da ([\d, ]+\d): el número público 2 es la (\S+) hoja de la lista congelada/);
  const dichaLista = deLaLista ? deLaLista[1].split(', ').map(Number) : [];
  const barajadaLista = barajadoDeLaLista(dichaLista.length, semilla, lista);
  ok(dichaLista.length > 1 && dichaLista.join(' ') === barajadaLista.join(' ') && ORDINALES.indexOf(deLaLista[2]) + 1 === barajadaLista[1],
     `y el barajado de ejemplo de la lista es el del servicio: ${barajadaLista.join(' ')}, y el número 2 es la ${ORDINALES[barajadaLista[1] - 1]}`);

  // El del censo: la semilla del congruencial, en hexadecimal, lo que da y
  // quién recibe el número 1.
  const delCenso = seccion.match(/Con la semilla ([0-9a-f]{8}) y \S+ personas, el barajado da ([\d, ]+\d): el número 1 es la (\S+) del censo alfabético/);
  const dichoCenso = delCenso ? delCenso[2].split(', ').map(Number) : [];
  const barajadoCenso = delCenso ? barajarConSemilla(dichoCenso.length, semillaDeHuella(delCenso[1])) : [];
  ok(dichoCenso.length > 1 && dichoCenso.join(' ') === barajadoCenso.join(' ') && ORDINALES.indexOf(delCenso[3]) + 1 === barajadoCenso[0],
     `y el del censo, el del congruencial: ${barajadoCenso.join(' ')}, y el número 1 es la ${ORDINALES[barajadoCenso[0] - 1]}`);

  // El acta de un olvido, con el número de quien se va y sin él, como la
  // escribe el servicio.
  const conNumero = actaDelOlvido(7, 85).replace('7', '*k*').replace('85', '*f*'), sinNumero = actaDelOlvido(0, 0);
  ok(seccion.includes(`empieza por «${conNumero}»`) && seccion.includes(`empieza solo por «${sinNumero}»`),
     `y el acta de un olvido, las dos que escribe el servicio: «${conNumero}» y «${sinNumero}»`);
}

// «Formato de los documentos», en el README: los octetos que se resumen, con
// un vector de extremo a extremo por huella. Cada uno se rehace con el SHA-256
// de Node sobre el texto que da el README, y con las piezas del servicio.
console.log('\n— Y los vectores de «Formato de los documentos» son los del servicio —');
{
  const { crudo: cruda, llano: seccion } = apartado('Formato de los documentos');
  ok(seccion.length > 0, 'el README fija el formato en «Formato de los documentos»');
  // Los bloques de código, tal cual: lo que se resume, octeto a octeto.
  const bloques = [...cruda.matchAll(/^```\w*\n([\s\S]*?)\n```$/gm)].map(m => m[1]);
  const dice = (texto) => seccion.includes(texto.replace(/\s+/g, ' '));

  // El CSV: comillas, comilla doblada, apóstrofo, LF y sin salto final.
  const csv = csvDe(['ID', 'Texto'], [['1', 'Dijo "sí"'], ['2', '=1+1'], ['3', '👩‍💻 ok'], ['4', 'Uno;"-2"']]);
  const suHuella = seccion.match(/Su SHA-256 es ([0-9a-f]{64})\. El `csv\.writer`/)?.[1];
  ok(bloques.includes(csv) && !csv.includes('\r') && !csv.endsWith('\n') && suHuella === huellaHex(csv) && suHuella === sha256(csv),
     `el documento de ejemplo es el que escribe el servicio, con su huella: ${huellaHex(csv).slice(0, 16)}…`);
  const linea = lineaDeCabecera('semilla del sorteo: …');
  ok(linea === '#,"semilla del sorteo: …"' && dice('(`' + linea + '`)'),
     `y la línea de la cabecera, con su almohadilla en su celda: ${linea}`);

  // Las hojas de la tabla, la lista congelada, su huella y su barajado. La de
  // la última, con las celdas que resume, octeto a octeto: su texto lleva
  // apóstrofo.
  const filas = [...cruda.matchAll(/^\| ([0-9a-f]{32}) \| (.+?) \| (.+?) \| ([0-9a-f]{64}) \|$/gm)].map(m => ({ sal: m[1], firma: m[2], texto: m[3], hoja: m[4] }));
  ok(filas.length === 3 && filas.every(f => f.hoja === hojaDeLaFila(f.sal, [f.firma, f.texto])),
     'cada hoja de la tabla es la de su sal, quien la firma y su texto');
  const ultima = filas.at(-1), deLaUltima = bloques.find(b => b.startsWith(`${ultima?.sal}:"`)) ?? '';
  ok(deLaUltima === `${ultima?.sal}:"${ultima?.firma}","'${ultima?.texto}"` && huellaHex(deLaUltima) === ultima.hoja
     && seccion.includes(`en la hoja ${ultima.hoja}.`), `la última resume «${deLaUltima}»`);
  const lista = listaCongeladaDe(filas.map(f => f.hoja));
  const huellaDeLista = seccion.match(/y su huella, ([0-9a-f]{64})\./)?.[1] ?? '';
  ok(filas.length === 3 && bloques.includes(lista) && huellaDeLista === huellaHex(lista),
     `la lista congelada es la que escribe el servicio, con su huella: ${huellaHex(lista).slice(0, 16)}…`);
  const barajadoDicho = seccion.match(/Con la semilla del ejemplo de «El sorteo, paso a paso», el barajado da ([\d, ]+\d): el número público 1 es la (\S+) hoja de la lista, la de ([^;]+); el 2, la de ([^,]+), y el 3, la de ([^.]+)\./);
  const barajado = barajadoDeLaLista(filas.length, SEMILLA, huellaDeLista);
  const publicas = numerarLaLista(filas.map(f => ({ id: f.firma, hoja: f.hoja })), SEMILLA).orden;
  ok(!!barajadoDicho && barajadoDicho[1] === barajado.join(', ') && ORDINALES.indexOf(barajadoDicho[2]) + 1 === barajado[0]
     && barajadoDicho.slice(3).join() === publicas.join(),
     `y con la semilla del sorteo la baraja: ${barajado.join(', ')}, y las tres son las de ${publicas.join(', ')}`);

  // El censo alfabético: orden por punto de código, numerado desde uno, su
  // huella, la semilla del congruencial y los números.
  const delCenso = bloques.find(b => b.startsWith('"ID","Nombre y apellidos","Vínculo"')) ?? '';
  const personas = delCenso.split('\n').slice(1).map(l => JSON.parse(`[${l}]`)).map(([, nombre, vinculo], i) => ({ id: i + 1, nombre, vinculo }));
  const alfabetico = [...personas].sort((a, b) => ordenReproducible(a.nombre, b.nombre));
  const censoDicho = seccion.match(/Su huella es ([0-9a-f]{64}), así que la semilla del congruencial es ([0-9a-f]{8})\. Con ella, el barajado da ([\d, ]+\d): el número 1 del censo es ([^;]+); el 2, ([^,]+), y el 3, ([^.]+)\./);
  const numerados = numerarElCenso(personas);
  ok(personas.length === 3 && alfabetico.every((u, i) => u === personas[i]) && !!censoDicho
     && censoDicho[1] === huellaHex(delCenso) && censoDicho[2] === huellaHex(delCenso).slice(0, 8)
     && censoDicho[3] === barajarConSemilla(3, semillaDeHuella(censoDicho[1])).join(', ')
     && [4, 5, 6].every((g, i) => numerados.find(u => u.numero === i + 1)?.nombre === censoDicho[g]),
     `el censo alfabético va por punto de código, y su huella siembra los números: ${numerados.map(u => `${u.numero} ${u.nombre}`).join(', ')}`);
  ok(dice(`con «${IDENTIDAD_OLVIDADA}» y una raya («${VINCULO_OLVIDADO}») en la fila de quien se fue`),
     `y la fila que deja un olvido dice «${IDENTIDAD_OLVIDADA}» y «${VINCULO_OLVIDADO}», como la escribe el servicio`);

  // El acta del registro: su hoja sobre fecha, hora, actor y acción, y su
  // eslabón desde el texto vacío. Es la primera de un registro, así que su
  // acción es la que escribe el servicio al desplegar la casa
  // (`actaDelDespliegue`), y no un resumen suyo.
  const delActa = bloques.find(b => /^[0-9a-f]{32}:"\d\d\//.test(b)) ?? '';
  const [salActa, celdasActa] = [delActa.slice(0, 32), JSON.parse(`[${delActa.slice(33)}]`)];
  const actaDicha = seccion.match(/en la hoja ([0-9a-f]{64}), y su eslabón es el SHA-256 de «:» y esa hoja: ([0-9a-f]{64})\./);
  ok(celdasActa.length === 4 && !!actaDicha && actaDicha[1] === huellaHex(delActa) && actaDicha[1] === hojaDeLaFila(salActa, celdasActa)
     && actaDicha[2] === huellaHex(':' + actaDicha[1]) && actaDicha[2] === eslabonDeLaHoja('', actaDicha[1]),
     'la hoja y el eslabón del acta de ejemplo son los del registro');
  const desplegada = /^Despliega la casa «(.+?)» y asigna el rol Anfitrión a (.+)$/.exec(celdasActa[3] ?? '');
  ok(!!desplegada && celdasActa[3] === actaDelDespliegue(desplegada[1], desplegada[2]),
     `y su acción, la frase con que el servicio despliega una casa: ${celdasActa[3]}`);
  // Las actas, que leerá quien rehaga el censo y las cuentas con voto: una de
  // cada forma que escribe el servicio, letra a letra, con puntos suspensivos
  // donde va un dato y, en las que llevan cifras o fechas, con las del ejemplo.
  // Un tipo nuevo pide su fila.
  const alNacer = { votosPorParticipante: 20, maxCaracteres: 500, umbralParticipacion: 60 };
  const compromiso = actaDelCalendario(crearCalendario({ fecha: '2026-03-08', huso: 'Europe/Madrid', diaDeCierre: 0 }));
  const actas = [
    { tipo: 'despliegue', casa: '…', fundador: '…' }, { tipo: 'alta' }, { tipo: 'cotejo', sujeto: '…', vinculo: '…' },
    { tipo: 'cotejo', sujeto: '…', anterior: '…', vinculo: '…' }, { tipo: 'codigo', sujeto: '…' }, { tipo: 'activacion' }, { tipo: 'codigo-agotado' },
    { tipo: 'declinacion', sujeto: '…', motivo: '…' }, { tipo: 'vuelta-a-la-cola', sujeto: '…' }, { tipo: 'cargo', rol: '…', sujeto: '…' },
    { tipo: 'relevo', sujeto: '…', motivo: '…' }, { tipo: 'convocatoria', nombre: '…' }, { tipo: 'ambito', descripcion: '…' },
    { tipo: 'ambito', nombre: '…', descripcion: '…' }, { tipo: 'calendario' }, { tipo: 'semilla', huella: '…' },
    { tipo: 'configuracion-al-nacer', cifras: cifrasDeConfig(alNacer) },
    { tipo: 'configuracion', cambios: cambiosDeConfig(alNacer, { votosPorParticipante: 15, maxCaracteres: 400, umbralParticipacion: 55 }) },
    { tipo: 'enunciado', texto: '…' }, { tipo: 'enunciado', texto: '' }, { tipo: 'nombre-del-comicio', antes: '…', ahora: '…' },
    { tipo: 'nombre-de-la-casa', antes: '…', ahora: '…' }, { tipo: 'clave' }, { tipo: 'visita', casa: '…', motivo: '…' }, { tipo: 'visita' },
    { tipo: 'marco', cambios: '…' }
  ];
  const frases = [...actas.map(a => fraseDelActa(a, { comicio: '', compromiso })), `${ACTA_DEL_OLVIDO}…`];
  ninguno(frases.filter(f => !dice('`' + f + '`')), `y las ${frases.length} formas de acta están en «Las actas», como las escribe el servicio`, '; no: ');
  ninguno(Object.keys(MATERIA_DEL_ACTA).filter(t => t !== 'olvido' && !actas.some(a => a.tipo === t)), '  sin que falte ningún tipo', '; no: ');
  const delMarco = cambiosDelMarco(MARCO_POR_DEFECTO, { ...MARCO_POR_DEFECTO, votosMax: 25 });
  ok(dice(`«${delMarco}»`), `  y la del marco, con un cambio como los que lleva: «${delMarco}»`);
  // Las huellas con que un olvido cita el acta que tacha y la contribución que
  // nombra a quien se fue: la hoja de cómo queda cada una, con su sal nueva.
  const quienSeFue = seccion.match(/Si ([^.]+?) se fuera, el acta en que creó su cuenta,/)?.[1] ?? '';
  const citada = (como) => {
    const [, conSal, huella] = seccion.match(new RegExp(`${como} con la sal nueva ([0-9a-f]{32}), .*? que es ([0-9a-f]{64})\\.`)) ?? [];
    const bloque = bloques.find(b => b.startsWith(`${conSal}:"`)) ?? '', celdas = bloque ? JSON.parse(`[${bloque.slice(33)}]`) : [];
    return { huella, celdas, cuadra: huella === huellaHex(bloque) && huella === hojaDeLaFila(conSal, celdas) };
  };
  const delActaTachada = citada('conservaría su hoja, y'), firmante = seccion.match(/la contribución 1, que la nombra y firma (.+?),/)?.[1];
  ok(delActaTachada.cuadra && delActaTachada.celdas.length === 4 && delActaTachada.celdas[2] === IDENTIDAD_OLVIDADA && delActaTachada.celdas[3] === ACTA_DEL_ALTA
     && personas.some(u => u.nombre === quienSeFue),
     `y la huella con que el olvido cita el acta que tacha, la hoja que da con su sal nueva: ${delActaTachada.huella?.slice(0, 16)}…`);
  const deLaTachada = citada(`firma ${firmante},`), suya = filas.find(f => f.firma === firmante);
  ok(deLaTachada.cuadra && publicas[0] === firmante && deLaTachada.celdas.join('|') === [firmante, suya?.texto.replace(quienSeFue, IDENTIDAD_OLVIDADA)].join('|'),
     `y la de la contribución que la nombra, con quien la firma y su texto como queda: ${deLaTachada.huella?.slice(0, 16)}…`);
  // Las dos cabeceras, frase a frase y en su orden: las de un comicio en que un
  // olvido anuló filas y bajó el techo, y en que quedaron duelos sin votar. La
  // última del libro no lleva datos, y se busca en el servicio, que la escribe
  // en varios trozos.
  const H = '…', CENSO = 12, VIGENTES = 7, RATIO = 20, TECHO = techoDeVotos(RATIO, VIGENTES);
  const delLibro = [
    lineaDelLibro('Asamblea general', 'Ateneo'), lineaDeLasFilas({ filas: 261, emparejamientos: 124, votos: 121, anonimizadas: 16 }),
    lineaDeLaVotacion({ fecha: '29/03/2026', hora: '10:00:00' }, { fecha: '05/04/2026', hora: '10:00:00' }),
    lineaDeLaSemilla(H), lineaDelCompromiso(5, '01/03/2026', '10:00:00', H), lineaDeLaLista(H), lineaDelCenso(H),
    lineaDeLaCadencia(tamanoDeBloque(VIGENTES, CENSO * TECHO)), lineaDeLosEncuentros(VIGENTES, CENSO, TECHO),
    lineaDelTecho(TECHO, RATIO, VIGENTES), lineaDeLaBaja(61, '01/04/2026', '18:05:12', VIGENTES - 1, techoDeVotos(RATIO, VIGENTES - 1)), lineaDeLosSinVotar(124 - 121),
    lineaDelSello('al abrirse la Votación', { actas: 60, eslabon: H }), lineaDelSello('al cerrarse la votación', { actas: 61, eslabon: H })
  ];
  const libroDicho = (bloques.find(b => b.startsWith('comparaciones · ')) ?? '').split('\n'), ultimaFrase = libroDicho.pop();
  ok(libroDicho.join('\n') === delLibro.join('\n') && !!ultimaFrase && SERVICIO.includes(ultimaFrase),
     `las ${delLibro.length + 1} frases de la cabecera del libro son las del servicio, en su orden, hasta «${ultimaFrase.slice(0, 40)}…»`);
  const deReferentes = [lineaDeLaParticipacion(9, 11, 81), lineaDelUmbral(60, true), lineaDeLasCuentasConVoto([1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12]),
    lineaDeLaVisibilidad(VIGENTES - 1, 31, apartadasDelSuelo(VIGENTES - 1), 31)];
  ok(bloques.includes(deReferentes.join('\n')) && lineaDelUmbral(60, false).endsWith('que la participación no alcanza') && dice('«que la participación no alcanza»'),
     `y las ${deReferentes.length} de la de Referentes, con el veredicto de no llegar al umbral`);

  // Y la que cuenta un cambio posterior al cierre, tras el signo que nombra el
  // README: una raya y una semirraya se confunden a la vista.
  const cambio = bloques.find(b => b.includes('lo que ha cambiado desde entonces:'))?.split('\n').at(-1) ?? '';
  ok(cambio.startsWith('\u2013 ') && dice('un cambio por línea tras una semirraya («\u2013»)'), `y la de cada cambio posterior al cierre, tras una semirraya: «${cambio}»`);

  // La fila del libro: su par, su hoja y su eslabón, tras la lista de arriba.
  // Sus celdas las dan dos bloques: el de la hoja, su acción y su par, y el del
  // eslabón, su fecha, su hora, su votante y su hoja.
  const salDelLibro = seccion.match(/Con la sal ([0-9a-f]{32}), esa fila resume/)?.[1] ?? '';
  const deLaHoja = bloques.find(b => b.startsWith(`${salDelLibro}:"`)) ?? '', delEslabon = bloques.find(b => b.startsWith(huellaDeLista + ':')) ?? '';
  const [accion = '', par = ''] = deLaHoja ? JSON.parse(`[${deLaHoja.slice(33)}]`) : [];
  const [fecha = '', hora = '', votante = '', suHoja = ''] = delEslabon ? JSON.parse(`[${delEslabon.slice(65)}]`) : [];
  const parDicho = seccion.match(/lleva el par de «([^»]+)», ([0-9a-f]{15})\./);
  const eslabonDicho = seccion.match(/en el eslabón ([0-9a-f]{64})\./)?.[1];
  ok(!!parDicho && parDicho[1] === `1:${votante}|7:${accion}|19:${fecha} ${hora}` && parDicho[2] === huellaHex(parDicho[1]).slice(0, 15)
     && parDicho[2] === parPublicado(votante, accion, fecha, hora) && parDicho[2] === par,
     `el par de la fila de ejemplo es el del libro: ${parDicho?.[2]}`);
  ok(!!suHoja && suHoja === huellaHex(deLaHoja) && suHoja === hojaDeLaFila(salDelLibro, [accion, par]) && seccion.includes(`en la hoja ${suHoja}.`),
     `su hoja, la de su sal, su acción y su par: ${suHoja.slice(0, 16)}…`);
  ok(!!eslabonDicho && eslabonDicho === huellaHex(delEslabon) && eslabonDicho === eslabonDe(huellaDeLista, [fecha, hora, votante, suHoja]),
     'y su eslabón, el que encadena el libro desde la huella de la lista');
  // Y en un libro que solo lleva esa fila, Transparencia no encuentra nada
  // roto: rehace la cadena con la misma cuenta que da el README, y no con otra.
  const publicado = (hoja) => `${lineaDeCabecera(lineaDeLaLista(huellaDeLista))}\n${csvDe(['ID', 'Fecha (UTC)', 'Hora (UTC)', 'Acción', 'Votante', 'Par', 'Sal', 'Hoja', 'Eslabón'],
    [['1', fecha, hora, accion, votante, par, salDelLibro, hoja, eslabonDicho ?? '']])}`;
  ok(eslabonesRotos(leerLibro(publicado(suHoja))) === 0 && eslabonesRotos(leerLibro(publicado('0'.repeat(64)))) === 1,
     'y es la cuenta con que Transparencia rehace la cadena: con otra hoja, la fila la rompe');

  // La cadencia, con sus entradas.
  const cadencia = seccion.match(/Con (\d+) vigentes, (\d+) personas y un techo de (\d+), \*m\* = \1 \/ ln\((\d+)\) = (\d+),(\d\d)…, que da (\d+)\./);
  ok(!!cadencia && Number(cadencia[4]) === cadencia[2] * cadencia[3]
     && (cadencia[1] / Math.log(cadencia[4])).toFixed(3).startsWith(`${cadencia[5]}.${cadencia[6]}`)
     && tamanoDeBloque(Number(cadencia[1]), Number(cadencia[4])) === Number(cadencia[7]),
     `la cadencia del ejemplo es la del servicio: ${cadencia?.[7]}`);

  // «Pts»: el decimal más corto, a dos decimales con las mitades hacia
  // arriba, con coma y millares desde las cinco cifras. La regla escrita se
  // rehace aparte y se compara con la del servicio en todas las puntuaciones
  // de hasta 300 votos a favor y en contra.
  const regla = (x) => {
    const [ent, dec = ''] = String(x).split('.');
    const tres = (dec + '000').slice(0, 3);
    const n = BigInt(ent + tres.slice(0, 2)) + (Number(tres[2]) >= 5 ? 1n : 0n);
    const t = n.toString().padStart(3, '0'), e = t.slice(0, -2);
    return `${e.length >= 5 ? e.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : e},${t.slice(-2)}`;
  };
  let distintas = 0;
  for (let f = 0; f <= 300; f++) for (let c = 0; c <= 300; c++) if (regla(puntuacion(f, c)) !== dosDecimales(puntuacion(f, c))) distintas++;
  ok(distintas === 0 && dice('5/8 sale «0,63» y 3/40, «0,08»') && dosDecimales(5 / 8) === '0,63' && dosDecimales(3 / 40) === '0,08'
     && regla(12345.5) === dosDecimales(12345.5) && dice('`Decimal(repr(x)).quantize(Decimal("0.01"), ROUND_HALF_UP)`'),
     'y «Pts» sigue la regla escrita en las 90.601 puntuaciones de hasta 300 votos a favor y en contra');
}

// La semilla de cada comicio: 256 bits al azar, que nadie deduce de lo que se
// ve. El flujo que sale de ella lo fijan los vectores del README.
console.log('\n— La semilla de cada comicio es suya —');
{
  const semillas = Array.from({ length: 200 }, () => semillaNueva());
  ok(semillas.every(esSemilla) && semillas.every(x => x.length === LARGO_DE_LA_SEMILLA) && new Set(semillas).size === semillas.length,
     `cada comicio saca la suya: ${LARGO_DE_LA_SEMILLA} dígitos hexadecimales, y doscientas salen distintas`);
  ok(!esSemilla('19') && !esSemilla('F'.repeat(64)) && !esSemilla('0'.repeat(63)) && !esSemilla(null) && esSemilla('0'.repeat(64)),
     'y una semilla es eso y nada más: ni un número corto, ni mayúsculas, ni un dígito de menos');
  ok(huellaDeLaSemilla(SEMILLA) === huellaHex(SEMILLA),
     'su huella es el SHA-256 del texto de la semilla, el de `sha256sum`');
}

// Por qué un recorrido lineal y no una tabla de alias: la construcción de Vose
// no es canónica (sus listas se vacían por un extremo u otro), y con la misma
// semilla da repartos distintos. La semilla publicada no determinaría el libro.
console.log('\n— Y una tabla de alias no habría servido: la semilla no la determina —');
{
  const alias = (pesos, porElFinal) => {
    const n = pesos.length;
    const total = pesos.reduce((a, b) => a + b, 0);
    const prob = new Array(n).fill(0), destino = new Array(n).fill(0);
    const p = pesos.map(w => (w * n) / total);
    const pequenos = [], grandes = [];
    for (let i = 0; i < n; i++) (p[i] < 1 ? pequenos : grandes).push(i);
    const saca = (a) => porElFinal ? a.pop() : a.shift();
    while (pequenos.length && grandes.length) {
      const l = saca(pequenos), g = saca(grandes);
      prob[l] = p[l]; destino[l] = g;
      p[g] = p[g] + p[l] - 1;
      (p[g] < 1 ? pequenos : grandes).push(g);
    }
    while (grandes.length) prob[saca(grandes)] = 1;
    while (pequenos.length) prob[saca(pequenos)] = 1;
    return { prob, destino, n };
  };
  const extraer = (t, azar) => {
    const i = Math.floor(azar() * t.n);
    return azar() < t.prob[i] ? i : t.destino[i];
  };

  const pesos = [3, 1, 2, 5, 1, 4, 2];
  const porElFinal = alias(pesos, true), porElPrincipio = alias(pesos, false);

  // Las dos son correctas: reproducen la ley de pesos.
  const total = pesos.reduce((a, b) => a + b, 0);
  const desvio = (t) => {
    const azar = azarSembrado(7), visto = new Array(t.n).fill(0), tiradas = 200_000;
    for (let k = 0; k < tiradas; k++) visto[extraer(t, azar)]++;
    return Math.max(...visto.map((v, i) => Math.abs(v / tiradas - pesos[i] / total)));
  };
  const dA = desvio(porElFinal), dB = desvio(porElPrincipio);
  ok(dA < 0.005 && dB < 0.005,
     `las dos construcciones reproducen la ley de pesos (desvíos de ${(dA * 100).toFixed(2)} y ${(dB * 100).toFixed(2)} puntos)`);

  const tabla = (t) => t.prob.map(x => x.toFixed(6)).join(',') + '|' + t.destino.join(',');
  ok(tabla(porElFinal) !== tabla(porElPrincipio),
     'y aun así sus tablas no son la misma');

  const tirada = (t) => {
    const azar = azarSembrado(19);
    return Array.from({ length: 14 }, () => extraer(t, azar)).join('');
  };
  ok(tirada(porElFinal) !== tirada(porElPrincipio),
     'de modo que la misma semilla les da repartos distintos: publicarla no bastaría para rehacer el libro');
}

// El comicio de ejemplo que Transparencia ofrece plegado mientras un documento
// no toca. Es un libro congelado que no pasa por las defensas del servicio:
// como `escenario` con la siembra, aquí se vigilan las reglas que dice cumplir.
// Quién firma, quién vota y cuándo, que nadie juzgue la suya ni repita pareja y
// que gane una de las dos lo dice la sección siguiente, que rehace el libro.
console.log('\n— Y el comicio de ejemplo cumple las reglas que su propio texto dice cumplir —');
{
  // El techo es común al censo y lo pone la ratio: nadie alcanza el reparto de
  // quien firma, C(n−1,2).
  const reparto = ((MUESTRA_CONTRIBUCIONES.length - 1) * (MUESTRA_CONTRIBUCIONES.length - 2)) / 2;
  const votos = [...votosDeMuestra().values()];
  ok(MUESTRA_RATIO < reparto,
     `el techo lo pone la ratio (${MUESTRA_RATIO}) y no el reparto de quien firma, que da para C(${MUESTRA_CONTRIBUCIONES.length - 1},2) = ${reparto}`);
  ok(votos.every(v => v <= MUESTRA_RATIO) && votos.includes(MUESTRA_RATIO),
     `y nadie lo pasa mientras alguno lo agota: ${Math.min(...votos)} a ${Math.max(...votos)} votos por cabeza`);
  ok(votos.reduce((a, b) => a + b, 0) === MUESTRA_COMPARACIONES.length,
     'y la suma de lo que emitió cada cual son las filas del libro, ni una más');

  const firmantes = firmantesDeMuestra();
  const mudos = MUESTRA_PARTICIPANTES.filter(p => !firmantes.has(p.id));
  ok(firmantes.size === MUESTRA_CONTRIBUCIONES.length && mudos.length > 0,
     `y ${mudos.length} de los ${MUESTRA_PARTICIPANTES.length} censados no publicaron nada, así que el censo no es la lista de contribuciones`);

  // Un censo solo lleva cuentas cotejadas, y su número es el del barajado.
  const numero = new Map(numerarElCenso(MUESTRA_PARTICIPANTES).map(f => [f.fila, f.numero]));
  ok(MUESTRA_PARTICIPANTES.every((p, i) => p.vinculo && p.id === i + 1 && numero.get(p.id) === p.id),
     'y todos llevan su vínculo cotejado y el número que les daría el servicio');

  // Lo que cuentan las tablas sale del libro.
  const recuento = recuentoDeMuestra();
  ok(recuento.every(r => r.aFavor + r.enContra === r.vistas),
     'cada contribución suma tantas apariciones como duelos disputó');
  ok(recuento.reduce((s, r) => s + r.aFavor, 0) === MUESTRA_COMPARACIONES.length
     && recuento.reduce((s, r) => s + r.enContra, 0) === MUESTRA_COMPARACIONES.length,
     `y las favorables y las contrarias suman ${MUESTRA_COMPARACIONES.length} cada una: una por voto`);

  // El bombo repartió muy desigual, y la muestra lo dice: es el efecto Mateo.
  const vistas = recuento.map(r => r.vistas);
  ok(Math.max(...vistas) > 3 * Math.min(...vistas),
     `y la visibilidad sale desigual (de ${Math.min(...vistas)} a ${Math.max(...vistas)} apariciones), que es lo que hace un sorteo ponderado`);

  // El bloque de actualización, con la misma cuenta que el servicio.
  const bloque = bloqueDelSorteo(MUESTRA_CONTRIBUCIONES.length, MUESTRA_PARTICIPANTES.length * MUESTRA_RATIO, MUESTRA_COMPARACIONES.length);
  ok(bloque.corte === bloque.cerrados * bloque.m && bloque.enCurso === bloque.emitidos - bloque.corte
     && bloque.enCurso >= 0 && bloque.enCurso < bloque.m,
     `los pesos se rehacen cada m = ${bloque.candidatos} ÷ ln(${bloque.encuentros}) = ${bloque.m} votos: de los ${bloque.emitidos} emitidos pesan los ${bloque.corte} de los bloques cerrados, y ${bloque.enCurso} quedan fuera`);
  // El bloque es candidatos ÷ ln(encuentros) redondeado (§9.1), nunca menos de
  // uno.
  const lejos = [];
  for (const c of [1, 2, 5, 19, 40, 77, 120, 500]) for (const e of [2, 3, 10, 57, 300, 4000, 1e6]) {
    const m = tamanoDeBloque(c, e), exacto = c / Math.log(e);
    if (!Number.isInteger(m) || m < 1 || Math.abs(m - Math.max(1, exacto)) > 0.5) lejos.push(`${c}/${e}→${m}`);
  }
  ninguno(lejos, 'y el bloque es el entero más cercano al cociente, no menos de uno', '; no en ');

  // El primer cuarto de la clasificación: con ella hay al menos un referente;
  // cero clasificadas dan cero.
  const cortes = [0, 1, 2, 3, 4, 7, 8, 21, 37, 38, 40, 100].map(n => `${n}→${cuartoDeMayorConsenso(n)}`);
  ok(cortes.join(' ') === '0→0 1→1 2→1 3→1 4→1 7→1 8→2 21→5 37→9 38→9 40→10 100→25',
     `el primer cuarto de la clasificación, ⌊n/4⌋ y al menos una, por tamaño de lista: ${cortes.join(' ')}`);
  ok(cuartoDeMayorConsenso(-3) === 0 && cuartoDeMayorConsenso(4.9) === 1,
     'un tamaño imposible da cero y uno con decimales no redondea hacia arriba');
  // Y su orden, con el desempate del servicio. Se parte del revés: el recuento
  // ya viene por su número, y sin desempate saldría igual.
  const orden = [...recuento].reverse().sort(ordenDeLaClasificacion);
  const seguidas = orden.slice(1).map((r, i) => [comparaPuntuacion(orden[i].aFavor, orden[i].enContra, r.aFavor, r.enContra), orden[i].id - r.id]);
  const empates = seguidas.filter(([puntos]) => puntos === 0).length;
  ok(empates > 0 && seguidas.every(([puntos, numero]) => (puntos || numero) < 0),
     `y la clasificación va de mayor a menor puntuación y, a igual puntuación (${empates} veces), por el número menor`);

  // Las cifras de su encabezado: editar el libro podría dejarlas desfasadas.
  const fuente = readFileSync(new URL('../src/components/transparencia/muestra.ts', import.meta.url), 'utf8');
  const cabecera = fuente.slice(0, fuente.indexOf('export interface'));
  const citas = [
    [`Estas ${MUESTRA_COMPARACIONES.length} filas`, 'las filas que dice tener'],
    [`m = ${bloque.m} votos`, 'el tamaño del bloque'],
    [`los ${MUESTRA_COMPARACIONES.length} votos`, 'los votos que dice que se moverían']
  ];
  ninguno(citas.filter(([t]) => !cabecera.includes(t)).map(([, q]) => q), 'y lo que su encabezado cuenta de sí mismo es lo que hay', ', salvo ', ' y ');

  // Los nombres no coinciden con los de la DEMO: se buscan en el fichero de
  // siembra entero y en la cuenta de quien la visita, que la siembra nombra por
  // su constante.
  const siembra = readFileSync(new URL('../src/services/datos-demo.ts', import.meta.url), 'utf8') + '\n' + CUENTA_DEMO;
  ninguno(MUESTRA_PARTICIPANTES.map(p => p.nombre).filter(nombre => siembra.includes(nombre)),
          `y ninguno de los ${MUESTRA_PARTICIPANTES.length} nombres del ejemplo está en el censo de la DEMO`);
}

// El comicio de ejemplo salió del mecanismo: se ejecuta la receta (mismas
// semillas, reparto de firmas y reloj) y debe dar, fila por fila, lo congelado
// en `muestra.ts`. Para otro ejemplo: cambiar una constante, ejecutar esto y
// copiar lo que diga.
console.log('\n— Y el libro del ejemplo es el que produce el mecanismo, no uno escrito a mano —');
{
  const NO_PUBLICAN = new Set([21, 34, 40, 41]);
  // Cuántos votos emite cada cual: seis personas, ocho; nueve, siete…
  const VOTOS = [[8, 6], [7, 9], [6, 8], [5, 6], [4, 4], [3, 3], [2, 2], [1, 1], [0, 2]].flatMap(([votos, personas]) => new Array(personas).fill(votos));
  const barajar = (lista, azar) => {
    for (let i = lista.length - 1; i > 0; i--) {
      const j = Math.floor(azar() * (i + 1));
      [lista[i], lista[j]] = [lista[j], lista[i]];
    }
    return lista;
  };
  const N = MUESTRA_CONTRIBUCIONES.length;
  const m = Math.max(1, Math.round(N / Math.log(MUESTRA_PARTICIPANTES.length * MUESTRA_RATIO)));

  // Quién firma cada contribución: un barajado, como los números del censo.
  const firmantes = barajar(MUESTRA_PARTICIPANTES.map((_, i) => i + 1).filter(id => !NO_PUBLICAN.has(id)), azarSembrado(313));
  const contribucionDe = new Map(firmantes.map((censado, k) => [censado, k + 1]));
  ok(MUESTRA_CONTRIBUCIONES.every(c => contribucionDe.get(c.autor) === c.id),
     'el reparto de firmas es el que da el barajado, y no uno escrito a mano');

  // Calidad latente de cada contribución: el votante simulado elige en
  // proporción a ella.
  const azarQ = azarSembrado(101);
  const CALIDAD = Array.from({ length: N }, () => 0.35 + azarQ() * azarQ() * 2.6);

  const azar = azarSembrado(19);
  const azarVoto = azarSembrado(7717);

  const ranuras = barajar(VOTOS.flatMap((n, i) => new Array(n).fill(i + 1)), azarVoto);

  let t = new Date(2026, 2, 9, 17, 2, 0).getTime();
  const avanzar = () => {
    t += Math.round((30 + azarVoto() * 900) * 1000);
    let d = new Date(t);
    if (d.getHours() >= 23) { d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 17, 1, 0); t = d.getTime(); }
    return d;
  };
  const dd = (n) => String(n).padStart(2, '0');
  const sello = (d) => `${d.getFullYear()}-${dd(d.getMonth() + 1)}-${dd(d.getDate())}T${dd(d.getHours())}:${dd(d.getMinutes())}:${dd(d.getSeconds())}`;
  const historial = [];
  const juzgados = new Map();
  const rehecho = [];
  for (const votante of ranuras) {
    const corte = Math.floor(historial.length / m) * m;
    const cuenta = new Map();
    for (let k = 0; k < corte; k++) {
      const h = historial[k];
      const g = cuenta.get(h.gana) || { f: 0, c: 0 };  g.f++;  cuenta.set(h.gana, g);
      const p = cuenta.get(h.pierde) || { f: 0, c: 0 }; p.c++; cuenta.set(h.pierde, p);
    }
    const propia = contribucionDe.get(votante);
    const pool = [];
    for (let id = 1; id <= N; id++) if (id !== propia) pool.push(id);
    const pesos = pool.map(id => { const v = cuenta.get(id) || { f: 0, c: 0 }; return puntuacion(v.f, v.c); });
    if (!juzgados.has(votante)) juzgados.set(votante, new Set());
    const mios = juzgados.get(votante);
    const par = sortearPar(pesos, (i, j) => mios.has(pareja(pool[i], pool[j])), azar);
    const [a, b] = [pool[par[0]], pool[par[1]]];
    mios.add(pareja(a, b));
    const gana = azarVoto() * (CALIDAD[a - 1] + CALIDAD[b - 1]) < CALIDAD[a - 1] ? a : b;
    historial.push({ gana, pierde: gana === a ? b : a });
    rehecho.push({ n: rehecho.length + 1, cuando: sello(avanzar()), contendientes: [a, b], gana, votante });
  }

  ok(rehecho.length === MUESTRA_COMPARACIONES.length,
     `rehecho el comicio desde sus semillas salen ${rehecho.length} votos, los mismos que hay congelados`);
  const comoTexto = (f) => `${f.n}|${f.cuando}|${f.contendientes.join('-')}|${f.gana}|${f.votante}`;
  const distintas = MUESTRA_COMPARACIONES.flatMap((f, i) => comoTexto(f) === comoTexto(rehecho[i]) ? [] : [f.n]);
  ninguno(distintas.slice(0, 5), 'y coinciden fila por fila: el emparejamiento, el ganador, quien votó y la hora', '; no la ');
}

// La regla de mérito, (F+1)/(C+1), por sus propiedades: el más uno, y que el
// comparador, con su forma entera, ordene como la división.
console.log('\n— La regla de mérito, (F+1)/(C+1) —');
{
  ok(puntuacion(0, 0) === 1,
     'sin votos se puntúa 1, no se divide entre cero: eso es lo que compra el más uno');
  ok(puntuacion(3, 0) === 4 && puntuacion(0, 3) === 0.25,
     'tres a favor puntúan 4 y tres en contra 0,25');
  ok(puntuacion(1, 1) === puntuacion(9, 9),
     'y lo que cuenta es la proporción: 1-1 puntúa como 9-9');

  // El comparador, con el que ordena `clasificacion`, pone primero al que más
  // puntúa, y un empate da cero exacto, porque se desempata con `||`. La
  // división que se enseña y el producto cruzado que ordena coinciden: IEEE-754
  // da el mismo doble para fracciones iguales, 2/6 y 1/3.
  let discrepan = 0, n = 0;
  for (let fa = 0; fa <= 24; fa++) for (let ca = 0; ca <= 24; ca++)
  for (let fb = 0; fb <= 24; fb++) for (let cb = 0; cb <= 24; cb++) {
    n++;
    const pa = puntuacion(fa, ca), pb = puntuacion(fb, cb);
    if ((pa < pb ? 1 : pa > pb ? -1 : 0) !== Math.sign(comparaPuntuacion(fa, ca, fb, cb))) discrepan++;
  }
  ok(discrepan === 0,
     `el comparador pone primero al que más puntúa, y empata a los que puntúan igual, en las ${n.toLocaleString('es')} combinaciones probadas`);
}

// La fecha y la hora de un documento sellado no se mueven con quien lo abre.
// `husos` lo comprueba en la aplicación; esto, en la función, cambiando el huso
// del proceso entre llamadas.
console.log('\n— La fecha de un documento sellado no la escribe quien lo abre —');
{
  const original = process.env.TZ;
  const devolver = () => { if (original === undefined) delete process.env.TZ; else process.env.TZ = original; };
  // Las 23:41 UTC cruzan la medianoche en Kiritimati (+14) y no en Midway (−11):
  // un formateador local cambiaría de día.
  const instante = Date.UTC(2026, 7, 15, 23, 41, 11);
  const HUSOS = ['UTC', 'Europe/Madrid', 'Asia/Tokyo', 'Pacific/Kiritimati', 'Pacific/Midway', 'America/Sao_Paulo'];

  // Control positivo: que Node atienda a `TZ`.
  const localDe = (huso) => {
    process.env.TZ = huso;
    const d = new Date(instante);
    return `${d.getDate()}/${d.getMonth() + 1} ${d.getHours()}h`;
  };
  const locales = new Set(HUSOS.map(localDe));
  ok(locales.size >= 5,
     `el huso del proceso se mueve: los getters locales dan ${locales.size} respuestas para el mismo instante, y hasta otro día (${[...locales].join(', ')})`);

  const escritas = new Set(HUSOS.map(huso => {
    process.env.TZ = huso;
    return `${fechaDelDocumento(instante)} ${horaDelDocumento(instante)}`;
  }));
  ok([...escritas].join(' · ') === '15/08/2026 23:41:11',
     `y el documento escribe igual desde los ${HUSOS.length} el instante en UTC, no el de nadie: ${[...escritas].join(' · ')}`);
  devolver();
}

// Las puntuaciones y el cociente del sorteo salen en pantallas y en el
// documento de Referentes: una sola manera de escribirlos, o tabla y documento
// dirían cosas distintas.
console.log('\n— Una cifra con dos decimales se escribe de una sola manera —');
{
  // Sin `Intl`, para que la huella no dependa del navegador: la regla, en sus
  // casos límite, y, como contraste, lo que escribe hoy el `Intl` de este
  // Node, que ha de coincidir en todas las cifras que cuentan algo. El último
  // es 2,67499… en coma flotante, y `toFixed` lo baja.
  const casos = [[99999.995, '99.999,995', '100.000,00'], [999.9995, '1000', '1000,00'], [0.0005, '0,001', '0,00'],
    [1.5e-7, '0', '0,00'], [1e21, '1.000.000.000.000.000.000.000', '1.000.000.000.000.000.000.000,00'],
    [-1234.5, '-1234,5', '-1234,50'], [-0.004, '-0,004', '-0,00'], [12345, '12.345', '12.345,00'], [2.675, '2,675', '2,68']];
  const fallan = casos.filter(([x, uno, dos]) => conMillares(x) !== uno || dosDecimales(x) !== dos);
  ok(fallan.length === 0, `con coma, dos cifras y millares desde las cinco, también en los bordes: ${casos.map(([x]) => `${conMillares(x)} y ${dosDecimales(x)}`).slice(0, 3).join('; ')}…`
     + (fallan.length ? `; no: ${fallan.map(([x]) => x).join(', ')}` : ''));
  const intl = new Intl.NumberFormat('es-ES'), intl2 = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  let probadas = 0, distintas = 0, azar = 7;
  const otra = (x) => { probadas++; if (conMillares(x) !== intl.format(x) || dosDecimales(x) !== intl2.format(x)) distintas++; };
  for (let i = 0; i <= 120000; i++) otra(i);
  for (let i = 0; i < 100000; i++) {
    azar = (azar * 1103515245 + 12345) % 2147483648;
    otra(Math.round(azar / 2147483648 * 1e7) / 10 ** (i % 7));
  }
  ok(distintas === 0, `y escriben lo mismo que \`Intl.NumberFormat('es-ES')\` en las ${conMillares(probadas)} cifras probadas, sin depender de él`);
}

// Las cifras de las reglas que las pantallas cuentan en una frase se escriben en
// letra desde su constante (`enLetra`): cada letra ha de decir su cifra, con el
// género de su nombre. La relee `enCifras`, el lector de las comprobaciones,
// que la buscan en los README y los manuales.
console.log('\n— Una cifra en letra dice la que es —');
{
  const torcidas = [];
  for (let n = 0; n <= 100; n++) for (const genero of ['masculino', 'femenino']) {
    if (enCifras(enLetra(n, genero)) !== n) torcidas.push(`${n} (${genero}): «${enLetra(n, genero)}»`);
  }
  ninguno(torcidas, 'del cero al cien, en los dos géneros, cada letra dice su cifra', '; no ');
  ok(unidadEnLetra(1, 'minuto', 'minutos') === 'un minuto' && unidadEnLetra(1, 'semana', 'semanas', 'femenino') === 'una semana'
     && unidadEnLetra(21, 'día', 'días') === 'veintiún días' && unidadEnLetra(31, 'casa', 'casas', 'femenino') === 'treinta y una casas'
     && unidadEnLetra(4, 'semana', 'semanas', 'femenino') === 'cuatro semanas',
     'delante de su nombre, con su género y su número: «un minuto», «una semana», «veintiún días», «treinta y una casas»');
  ok(enLetra(101) === '101' && enLetra(12345) === '12.345' && enLetra(2.5) === '2,5',
     'y la que pasa de cien, o no es entera, en cifra');
  ok(duracionEnLetra(30_000) === 'treinta segundos' && duracionEnLetra(300_000) === 'cinco minutos'
     && duracionEnLetra(60_000) === 'un minuto' && duracionEnLetra(90_000) === 'noventa segundos',
     'y una duración, en minutos si son enteros y si no en segundos');
}

// El ordinal de cada fila es parte del documento: no se repite, y no se ordena
// como texto («10» antes de «9»).
console.log('\n— Un registro numera sin repetir —');
{
  ok(siguienteOrdinal([]) === 1, 'la primera fila es la uno');
  ok(siguienteOrdinal(['1', '10', '9']) === 11, 'tras una baja que deja huecos, uno más que el mayor, no que la longitud ni que el último');
  ok(siguienteOrdinal([3, 1, 2]) === 4, 'y vale igual con números que con su texto');
  ok(siguienteOrdinal(['2', 'x', '']) === 3, 'lo que no se lee como número no cuenta');
}

// El azar sin semilla (identificadores y claves de alta) sale de
// `crypto.getRandomValues` y reparte por igual, también cuando el tamaño no
// divide a 256 (las claves usan treinta y un signos).
console.log('\n— El azar sin semilla reparte por igual, y no es el predecible —');
{
  ok([1, 2, 7, 16, 31].every(n => hexAlAzar(n).length === n), 'un identificador sale del largo que se pide, par o impar');
  // Con bytes conocidos, cada byte da sus dos dígitos, en orden: si diera más,
  // el identificador bajaría de sesenta bits a treinta y dos. Y con un largo
  // impar, el último dígito sale de un byte más; sin pedirlo, sería siempre
  // «0».
  let conocidos;
  try {
    crypto.getRandomValues = (a) => { a.set([0x01, 0x23, 0x45, 0x67, 0x89, 0xab, 0xcd, 0xef].slice(0, a.length)); return a; };
    conocidos = [hexAlAzar(), hexAlAzar(16), hexAlAzar(3)];
  } finally {
    delete crypto.getRandomValues;
  }
  ok(conocidos.join() === '0123456789abcde,0123456789abcdef,012',
     `y con los bytes 01 23 45 67 89 ab cd ef salen sus dígitos en orden, quince si no se dice cuántos: ${conocidos.join(', ')}`);

  let rechazado = 0;
  for (const malo of [0, 257, 1.5]) { try { indiceAlAzar(malo); } catch { rechazado++; } }
  ok(rechazado === 3, 'el índice rechaza un tamaño que no sabe repartir');

  // Cuenta exacta: una vuelta entera de bytes, cada valor una vez. Cada índice
  // sale igual, y lo descartado (el último tramo incompleto) es menos de un
  // tramo.
  const desiguales = [];
  try {
    for (const n of [1, 2, 3, 7, 31, 100, 255, 256]) {
      let byte = 0;
      crypto.getRandomValues = (a) => {
        if (byte > 255) throw new Error('fin de la vuelta');
        a[0] = byte++;
        return a;
      };
      const cuenta = new Array(n).fill(0);
      for (;;) { try { cuenta[indiceAlAzar(n)]++; } catch { break; } }
      const salen = cuenta.reduce((a, b) => a + b, 0);
      if (!cuenta.every(c => c === cuenta[0]) || 256 - salen >= n) desiguales.push(n);
    }
  } finally {
    delete crypto.getRandomValues;
  }
  ninguno(desiguales, 'y en una vuelta de la rueda cada índice sale las mismas veces, en todos los tamaños', '; no con ');

  const cuerpo = NUCLEO.slice(NUCLEO.indexOf('export function hexAlAzar'), NUCLEO.indexOf('export function sha256'));
  ok(/crypto\.getRandomValues/.test(cuerpo) && !/Math\.random\(/.test(cuerpo),
     'y los dos beben de crypto.getRandomValues, no de Math.random');
}

console.log('\n— Una enumeración dicha, sin partes vacías —');
{
  ok(enumeracion([]) === '' && enumeracion(['a']) === 'a' && enumeracion(['a', 'b']) === 'a y b'
     && enumeracion(['a', 'b', 'c']) === 'a, b y c',
     '«a», «a y b», «a, b y c»');
  const conE = ['Irene', 'Íñigo', 'Hilario', 'Yvonne', '«Ideas para la gira»'].map((n) => enumeracion(['Ana', n]));
  const conY = ['Yolanda', 'hielo', 'Iago', '«Repertorio»'].map((n) => enumeracion(['Ana', n]));
  const conU = ['Oficina técnica', '«Hostelería»', '«8.º B»', '80', '11', '11.500'].map((n) => enumeracion(['Archivo', n], 'o'));
  const conO = ['Biblioteca', '«7.º A»', '11.º A', '18', '1100'].map((n) => enumeracion(['Archivo', n], 'o'));
  ok(conE.every((t) => t.startsWith('Ana e ')) && conY.every((t) => t.startsWith('Ana y ')) && conU.every((t) => t.startsWith('Archivo u ')) && conO.every((t) => t.startsWith('Archivo o ')),
     `la conjunción es la que pide lo que sigue, también entre comillas o en cifras: ${[...conE, ...conY, ...conU, ...conO].join('; ')}`);
  ok(enumeracion(['4 votos emitidos', '', 'ninguno anulado']) === '4 votos emitidos y ninguno anulado'
     && enumeracion(['', 'solo esta', '']) === 'solo esta' && enumeracion(['', '']) === '',
     'y las partes vacías se omiten: nunca «4 votos emitidos,  y »');
}

console.log('\n— Lo escrito, citado entero o por su principio —');
{
  const justa = 'a'.repeat(LARGO_DE_UNA_CITA);
  ok(citaCorta('Europe/Madrid') === 'Europe/Madrid' && citaCorta(justa) === justa && citaCorta('') === '',
     `hasta ${LARGO_DE_UNA_CITA} caracteres se cita entero, sin puntos suspensivos`);
  ok(citaCorta(justa + 'b') === justa + '…' && citaCorta('x'.repeat(5000)) === 'x'.repeat(LARGO_DE_UNA_CITA) + '…',
     'y lo que pasa, por su principio y con puntos suspensivos, por largo que sea');
  ok(citaCorta(justa.slice(1) + ' bb') === justa.slice(1) + '…', 'el corte no deja un blanco delante de los puntos suspensivos');
  const emojis = '👍'.repeat(LARGO_DE_UNA_CITA + 5);
  ok(citaCorta(emojis) === '👍'.repeat(LARGO_DE_UNA_CITA) + '…' && !/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/.test(citaCorta('a' + emojis)),
     'se cuenta por signos, no por unidades de UTF-16: ningún emoji queda partido en dos mitades');
  // Lo que se ve como un signo y se escribe con varios: una bandera (dos), una
  // familia (siete, con sus uniones), un pulgar con tono de piel y una eñe con
  // la tilde aparte. En el borde del corte, entero o fuera, nunca a medias.
  const familia = '\u{1F469}\u200D\u{1F469}\u200D\u{1F467}\u200D\u{1F466}';
  const compuestos = ['🇪🇸', familia, '👍🏽', 'n\u0303'];
  const partidos = compuestos.filter((s) => {
    const cita = citaCorta('a'.repeat(LARGO_DE_UNA_CITA - 1) + s + 'zzz');
    return cita !== 'a'.repeat(LARGO_DE_UNA_CITA - 1) + s + '…';
  });
  ok(partidos.length === 0 && citaCorta(familia.repeat(LARGO_DE_UNA_CITA)) === familia.repeat(LARGO_DE_UNA_CITA),
     `una bandera, una familia, un tono de piel o una tilde escrita aparte cuentan uno y no se parten${partidos.length ? ': ' + partidos.join(' ') : ''}`);
  // Un navegador sin `Intl.Segmenter` (Firefox antes de la 125) carga el
  // núcleo, y la aplicación con él: se cita por puntos de código.
  const segmentador = Intl.Segmenter;
  delete Intl.Segmenter;
  let sinSegmentador;
  try {
    sinSegmentador = await import('../src/services/nucleo.ts?sin-segmentador');
  } catch (e) {
    sinSegmentador = e;
  } finally {
    Intl.Segmenter = segmentador;
  }
  ok(typeof sinSegmentador?.citaCorta === 'function' && sinSegmentador.citaCorta(emojis) === '👍'.repeat(LARGO_DE_UNA_CITA) + '…'
     && sinSegmentador.grafemasDe('ñ🇪🇸').length === 3,
     `sin \`Intl.Segmenter\` el núcleo se carga y cita por puntos de código, sin partir un emoji sencillo${sinSegmentador instanceof Error ? ': ' + sinSegmentador.message : ''}`);
}

fin();
