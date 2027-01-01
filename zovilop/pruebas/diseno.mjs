// La aplicación reproduce las cifras que el diseño predice.
//
// El resto de la carpeta pregunta si el servicio se niega cuando toca; esta, si
// el algoritmo (`sortearPar` ponderado por `puntuacion`, con actualización por
// bloques de `tamanoDeBloque`) se comporta como el del diseño de origen. Las tres
// piezas son las del servicio, importadas: una copia aquí no vería sus cambios.
// A diferencia de `nucleo`, el oráculo es externo: las cifras del Apéndice B
// del PDF, de otro simulador en R y C++ del autor del diseño, para los seis
// índices del §9.3, calculados como los calcula su guion (`polivoz-org.R`).
// Vigila el sorteo: sortear sin la regla de mérito saca de su holgura el
// liderazgo y la visibilidad mínima (el control negativo, más abajo). La regla
// con que se ordena la clasificación, en cambio, apenas los mueve, y la fija
// `nucleo` (1-1 puntúa como 9-9).
//
// Se contrastan las dos variantes: la del diseño, cuyo sorteo no mira quién
// vota, y la de la DEMO, que no le propone a nadie la suya. Con
// `ZOVILOP_MIL=1`, también la fila de mil contribuciones y las cifras de la
// divergencia «propia» del README (al final). Y las cifras de acierto que da la
// Metodología.
//
// Y el comicio de ejemplo de la portada, que es uno de esos y sale de las
// mismas piezas, se recuenta voto a voto: lo que la portada pinta y afirma de
// él es lo que dicen sus votos.
//
// El azar sale de `azarSembrado(19)`, como en la DEMO: en una máquina, dos
// ejecuciones coinciden del todo. Entre máquinas no necesariamente: Box-Muller
// usa `Math.log` y `Math.cos`, cuyo último bit la norma no fija.
//
// La holgura se sacó del error típico antes de mirar los resultados: con 1500
// repeticiones, el de una proporción del 75 % es 1,1 puntos, y el margen de
// cinco son cuatro desviaciones y media. Las de los otros cuatro índices,
// igual: cuatro errores típicos y medio, sacados de una proporción en el
// perdedor desconocido y, en los demás, de los intervalos de predicción del
// §9.3 para diez contribuciones, más el redondeo de la cifra publicada. La de
// la visibilidad mínima, de tres, es más ancha.
import { sortearPar, puntuacion, comparaPuntuacion, azarSembrado, cuartoDeMayorConsenso, tamanoDeBloque } from '../src/services/nucleo.ts';
import { MOMENTOS_DEL_EJEMPLO, PERSONAS_DEL_EJEMPLO, VOTOS_DEL_EJEMPLO, VOTOS_POR_PERSONA_DEL_EJEMPLO, clasificacionDelEjemplo, votosDelEjemplo } from '../src/components/comicio-de-ejemplo.ts';
import { tiempoDeVotar } from '../src/services/reglas.ts';
import { banco } from './comun.mjs';
import { readFileSync } from 'node:fs';

const { ok, fin } = banco();

// El modelo del diseño (§9.2 y Apéndice D): la calidad se distribuye normal,
// y su desviación sale de la asimetría objetivo pasando por la escala Elo.
const dElo = (P) => 400 * Math.log10(P / (1 - P));
const sigmaDe = (P) => dElo(P) * Math.sqrt(Math.PI) / 2;
const ganaElFavorito = (d) => 1 / (1 + 10 ** (-d / 400));

const normal = (azar, mu, sigma) => {
  const u = Math.max(azar(), 1e-12), v = azar();
  return mu + sigma * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

// Un comicio entero con el emparejamiento y la puntuación del proyecto. Con
// `propia`, el sorteo no mira quién vota, como en el diseño; sin ella, a nadie
// se le propone la suya, como en la DEMO. Para los controles negativos,
// `sorteo: 'uniforme'` sortea sin mérito.
function comicio({ n, r, P, azar, propia, sorteo = 'merito' }) {
  const sigma = sigmaDe(P);
  const elo = Array.from({ length: n }, () => normal(azar, 1500, sigma));
  const v = Array.from({ length: n }, () => ({ f: 0, c: 0 }));
  const bloque = v.map(() => ({ f: 0, c: 0 }));
  // La m del §9.1, con la regla del servicio y de la siembra: si se escribiera
  // aparte, un cambio de la del servicio no se contrastaría con el Apéndice B.
  const m = tamanoDeBloque(n, n * r);
  const juzgados = Array.from({ length: n }, () => new Set());
  const clave = (i, j) => i < j ? `${i}|${j}` : `${j}|${i}`;

  const total = n * r;
  let emitidos = 0, desdeBloque = 0;
  // Para la meritocracia y el duelo natural: la calidad de los emparejados y su
  // diferencia, sumadas por voto.
  let sumaElo = 0, sumaDiferencia = 0;
  // Por turnos, para que ningún votante agote su reparto antes que los demás.
  for (let vuelta = 0; vuelta < r && emitidos < total; vuelta++) {
    for (let votante = 0; votante < n && emitidos < total; votante++) {
      const pesos = bloque.map((b, i) => (!propia && i === votante) ? 0 : sorteo === 'uniforme' ? 1 : puntuacion(b.f, b.c));
      const par = sortearPar(pesos, (i, j) => juzgados[votante].has(clave(i, j)), azar);
      if (!par) continue;
      const [a, b] = par;
      juzgados[votante].add(clave(a, b));
      const ganaA = azar() < ganaElFavorito(elo[a] - elo[b]);
      v[ganaA ? a : b].f++; v[ganaA ? b : a].c++;
      sumaElo += elo[a] + elo[b]; sumaDiferencia += Math.abs(elo[a] - elo[b]);
      emitidos++; desdeBloque++;
      // Los votos del bloque en curso no pesan aún, igual que en el servicio.
      if (desdeBloque >= m) {
        for (let i = 0; i < n; i++) { bloque[i].f = v[i].f; bloque[i].c = v[i].c; }
        desdeBloque = 0;
      }
    }
  }

  const mejor = elo.indexOf(Math.max(...elo));
  const peor = elo.indexOf(Math.min(...elo));
  const orden = v.map((_, i) => i).sort((x, y) => comparaPuntuacion(v[x].f, v[x].c, v[y].f, v[y].c) || x - y);
  const vistas = v.map(x => x.f + x.c);
  // Los otros cuatro índices del §9.3, como en `polivoz-org.R`:
  //   - la democracia, la correlación entre el logaritmo de la puntuación y la
  //     calidad;
  //   - la meritocracia, lo que ganaría el emparejado medio contra uno de
  //     calidad media (1500);
  //   - el duelo natural, cuánto se parece la asimetría del duelo medio a la
  //     buscada, P;
  //   - el perdedor desconocido, que la peor no acabe última.
  const mediaEmparejada = sumaElo / (2 * emitidos);
  const duelo = 1 / (1 + 10 ** (-(sumaDiferencia / emitidos) / 400));
  return {
    lidera: orden[0] === mejor,
    enElCuarto: orden.indexOf(mejor) < cuartoDeMayorConsenso(n),
    minimo: Math.min(...vistas),
    democracia: pearson(v.map(x => Math.log(puntuacion(x.f, x.c))), elo),
    meritocracia: 100 / (1 + 10 ** ((1500 - mediaEmparejada) / 400)),
    dueloNatural: 100 * Math.min(duelo, P) / Math.max(duelo, P),
    seLibraLaPeor: orden[n - 1] !== peor
  };
}

// La correlación de Pearson, como `cor` en R. Sin varianza no hay correlación
// (NaN), y la media la deja fuera, como el guion.
function pearson(x, y) {
  const media = (z) => z.reduce((s, a) => s + a, 0) / z.length;
  const mx = media(x), my = media(y);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < x.length; i++) {
    sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2;
  }
  return sxy / Math.sqrt(sxx * syy);
}

function tanda({ reps, ...comoEs }) {
  const azar = azarSembrado(19);
  let aciertos = 0, enElCuarto = 0, suma = 0, sumaD = 0, conD = 0, sumaM = 0, sumaDN = 0, seLibra = 0;
  for (let k = 0; k < reps; k++) {
    const x = comicio({ ...comoEs, azar });
    if (x.lidera) aciertos++;
    if (x.enElCuarto) enElCuarto++;
    suma += x.minimo;
    if (Number.isFinite(x.democracia)) { sumaD += x.democracia; conD++; }
    sumaM += x.meritocracia; sumaDN += x.dueloNatural;
    if (x.seLibraLaPeor) seLibra++;
  }
  return { L: 100 * aciertos / reps, cuarto: 100 * enElCuarto / reps, LE: suma / reps, D: sumaD / conD, M: sumaM / reps, DN: sumaDN / reps, PD: 100 * seLibra / reps };
}

// Mil quinientas repeticiones: con más, en la batería junto a los navegadores,
// se agotaría el tiempo de espera.
const REPS = 1500;

// Apéndice B del PDF, fila de n = 10 con P = 75 %: los seis índices para las
// tres ratios. A mano: un oráculo calculado con este código no comprobaría nada.
const APENDICE_B = {
  10: { D: 0.84, M: 60, L: 71, LE: 7, DN: 93, PD: 58 },
  15: { D: 0.89, M: 59, L: 75, LE: 11, DN: 93, PD: 50 },
  20: { D: 0.91, M: 58, L: 78, LE: 17, DN: 94, PD: 44 }
};

// Las holguras, calculadas antes de mirar, como cuenta la cabecera.
const HOLGURA = { D: 0.02, M: 2, L: 5, LE: 3, DN: 1.5, PD: 6.5 };

// Que los índices de una tanda caigan en la holgura de los de su fila del
// Apéndice B: cómo se llama cada uno y en qué se mide.
const INDICES = {
  D: ['la democracia', ''], M: ['la meritocracia', ' %'], L: ['el liderazgo', ' %'], LE: ['la visibilidad del autor menos afortunado', ' visualizaciones'],
  DN: ['el duelo natural', ' %'], PD: ['el perdedor desconocido', ' %']
};
const contrastar = (r, medido, fila, holgura) => {
  // Los de las dos listas: el que falte en una cae, y no se calla.
  for (const indice of Object.keys({ ...holgura, ...fila })) {
    const [nombre, unidad] = INDICES[indice], dice = fila[indice];
    ok(Math.abs(medido[indice] - dice) <= holgura[indice],
       `con ratio ${r}, ${nombre}: el Apéndice B dice ${dice}${unidad} y este algoritmo da ${medido[indice].toFixed(unidad ? 1 : 3)}${unidad}`);
  }
};

// La tanda del diseño de cada ratio se simula una vez y la leen todos los
// bloques: con la misma semilla saldría la misma.
const delDiseno = new Map();
const conLaPropia = (r) => {
  if (!delDiseno.has(r)) delDiseno.set(r, tanda({ n: 10, r, P: 0.75, propia: true, reps: REPS }));
  return delDiseno.get(r);
};

console.log('\n— Los seis índices que el diseño predice son los que este algoritmo da —');
for (const r of [10, 15, 20]) contrastar(r, conLaPropia(r), APENDICE_B[r], HOLGURA);

// La variante de la DEMO: a nadie se le propone su propia contribución
// (divergencia «propia» del README). Ha de caer en las mismas holguras, y la
// visibilidad mínima no baja. Lo que cuesta en liderazgo, alrededor de un
// punto, es del orden del error típico con estas repeticiones: se mide y no se
// afirma. La cifra del README sale de veinte mil, y la rehace y la exige la
// tanda larga (`ZOVILOP_MIL=1`, al final).
console.log('\n— Y sin proponerle a nadie la suya, como hace la DEMO, también —');
for (const r of [10, 15, 20]) {
  const con = conLaPropia(r), sin = tanda({ n: 10, r, P: 0.75, propia: false, reps: REPS });
  contrastar(r, sin, APENDICE_B[r], HOLGURA);
  ok(sin.LE >= con.LE,
     `  y la visibilidad mínima no baja: ${con.LE.toFixed(1)} → ${sin.LE.toFixed(1)}; el liderazgo, ${con.L.toFixed(1)} % → ${sin.L.toFixed(1)} %, se mide y no se vigila`);
}

// Lo que la Metodología dice de cuánto se acierta (`ACIERTO` y el párrafo que
// sigue a su tabla):
//   - con diez contribuciones, los dos extremos del Apéndice A, que repite la
//     portada: el de menos comparaciones y calidades más parejas, y el
//     contrario. Con la holgura del liderazgo;
//   - con veinte, el primer cuarto en esas dos asimetrías, con la variante de la
//     DEMO. La holgura son cuatro errores típicos y medio de 600 repeticiones:
//     3,6 puntos con el 96 %, más el redondeo, y 1,8 con el 99 %.
console.log('\n— Y la Metodología dice cuánto se acierta con las cifras que salen —');
{
  const metodologia = readFileSync(new globalThis.URL('../src/components/metodologia.component.ts', import.meta.url), 'utf8').replace(/&nbsp;|\\u00a0/g, ' ');
  const extremos = /contribuciones: '10', [^}]*acierto: 'del (\d+) % al (\d+) %'/.exec(metodologia)?.slice(1).map(Number) ?? [];
  const cuarto = /con veinte contribuciones, otras tantas personas y 20 votos de cada una, del (\d+) % a más del (\d+) % de las veces/.exec(metodologia)?.slice(1).map(Number) ?? [];
  const liderazgo = [[0.67, 10], [0.8, 20]].map(([P, r]) => tanda({ n: 10, r, P, propia: true, reps: REPS }).L);
  const enElCuarto = [0.67, 0.8].map((P) => tanda({ n: 20, r: 20, P, propia: false, reps: 600 }).cuarto);
  ok(extremos.join() === '59,82' && extremos.every((dice, i) => Math.abs(liderazgo[i] - dice) <= HOLGURA.L),
     `con diez, la de mayor consenso queda primera del ${extremos.join(' % al ')} % de las veces, y aquí, del ${liderazgo.map((x) => x.toFixed(1)).join(' % al ')} %`);
  ok(cuarto.length === 2 && Math.abs(enElCuarto[0] - cuarto[0]) <= 4 && enElCuarto[1] > cuarto[1] - 1.8,
     `con veinte, está en el cuarto que se publica del ${cuarto.join(' % a más del ')} % de las veces, y aquí, del ${enElCuarto.map((x) => x.toFixed(1)).join(' % al ')} %`);
  // Y el manual del Anfitrión, lo que gana y lo que cuesta cada ratio.
  const manual = readFileSync(new globalThis.URL('../manuales/anfitrion.md', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  ok(manual.includes(`el ${APENDICE_B[10].L} % de las veces con una ratio de 10, el ${APENDICE_B[15].L} % con 15 y el ${APENDICE_B[20].L} % con 20. Votar 10 veces lleva ${tiempoDeVotar(10)}`),
     'y el manual del Anfitrión da las del Apéndice B para cada ratio, con lo que lleva votar');
}

// El control negativo, con mil comicios de ratio 20: el oráculo vigila el
// sorteo, porque sin mérito los números salen de la holgura que se da al
// algoritmo de verdad. Si cupieran, los contrastes no distinguirían una regla
// de la otra.
console.log('\n— Y sorteando sin mérito, los números se van —');
{
  const dice = APENDICE_B[20], sinMerito = tanda({ n: 10, r: 20, P: 0.75, propia: true, reps: 1000, sorteo: 'uniforme' });
  ok(Math.abs(sinMerito.L - dice.L) > HOLGURA.L && Math.abs(sinMerito.LE - dice.LE) > HOLGURA.LE,
     `liderazgo del ${sinMerito.L.toFixed(1)} % y visibilidad mínima de ${sinMerito.LE.toFixed(1)}, fuera de las holguras del ${dice.L} % y de ${dice.LE} visualizaciones`);
}

// El comicio de ejemplo de la portada (`comicio-de-ejemplo.ts`) es uno de
// esos: diez contribuciones con ratio 20, la fila de arriba, sorteado con las
// mismas tres piezas. La portada enseña en cuántos duelos ha salido cada una
// en tres momentos, y lo dice con frases («ninguna ha dejado de leerse»). Aquí
// se recuenta voto a voto, sin su contador: que sus votos caben en las reglas
// de la sala, que la cuenta que pinta la portada es la de esos votos, y que
// lo que afirman sus frases es cierto.
console.log('\n— Y el comicio de ejemplo de la portada se recuenta voto a voto —');
{
  const votos = votosDelEjemplo();
  const personas = Array.from({ length: PERSONAS_DEL_EJEMPLO }, (_, i) => i + 1);
  const deCada = personas.map((p) => votos.filter((v) => v.votante === p));
  ok(votos.length === VOTOS_DEL_EJEMPLO && deCada.every((suyos) => suyos.length === VOTOS_POR_PERSONA_DEL_EJEMPLO),
     `son ${votos.length} votos: ${PERSONAS_DEL_EJEMPLO} personas, y ${VOTOS_POR_PERSONA_DEL_EJEMPLO} de cada una (${deCada.map((s) => s.length).join(', ')})`);
  const pareja = (v) => [...v.par].sort((a, b) => a - b).join('-');
  const deOtras = votos.every((v) => v.par.length === 2 && v.par[0] !== v.par[1] && v.par.every((c) => personas.includes(c) && c !== v.votante));
  const repetidas = deCada.filter((suyos) => new Set(suyos.map(pareja)).size !== suyos.length).length;
  ok(deOtras && repetidas === 0 && votos.every((v) => v.par.includes(v.gana)),
     'nadie juzga la suya ni repite pareja, y en cada duelo gana una de las dos');

  // La cuenta, rehecha aquí: los votos a favor y en contra de cada una tras
  // los primeros `hasta`, y su orden, con el comparador de la clasificación.
  const recuento = (hasta) => personas.map((numero) => {
    const suyos = votos.slice(0, hasta).filter((v) => v.par.includes(numero));
    const favor = suyos.filter((v) => v.gana === numero).length;
    return { numero, favor, contra: suyos.length - favor, duelos: suyos.length };
  }).sort((a, b) => comparaPuntuacion(a.favor, a.contra, b.favor, b.contra) || a.numero - b.numero);
  const distintos = MOMENTOS_DEL_EJEMPLO.filter((hasta) => JSON.stringify(clasificacionDelEjemplo(votos, hasta)) !== JSON.stringify(recuento(hasta)));
  ok(MOMENTOS_DEL_EJEMPLO.join() === [2 * PERSONAS_DEL_EJEMPLO, VOTOS_DEL_EJEMPLO / 2, VOTOS_DEL_EJEMPLO].join() && distintos.length === 0,
     `en sus tres momentos (con ${MOMENTOS_DEL_EJEMPLO.join(', ')} votos), la clasificación que pinta la portada es la de esos votos, de más a menos puntuación`
     + (distintos.length ? `; no con ${distintos.join(', ')}` : ''));

  // Lo que dicen sus frases. Al cierre: que ninguna ha dejado de leerse, y que
  // la primera ha salido más que la última. Con un sorteo sin mérito saldrían
  // todas parecido, en unos cuarenta duelos: aquí la primera pasa del doble de
  // la última.
  const [alEmpezar, , alCierre] = MOMENTOS_DEL_EJEMPLO.map(recuento);
  const duelos = alCierre.map((f) => f.duelos);
  ok(Math.min(...duelos) > 0 && duelos[0] === Math.max(...duelos) && duelos.at(-1) === Math.min(...duelos) && duelos[0] > 2 * duelos.at(-1),
     `al cierre, ninguna ha dejado de leerse, y lo que más convence se lee más: la primera, la ${alCierre[0].numero}, ha salido en ${duelos[0]} duelos, más que ninguna, y la última, la ${alCierre.at(-1).numero}, en ${duelos.at(-1)}, menos que ninguna`);
  // Y al empezar aún manda el azar: la que menos ha salido entonces no acaba
  // la última.
  const rezagada = [...alEmpezar].sort((a, b) => a.duelos - b.duelos || a.numero - b.numero)[0];
  const acaba = alCierre.findIndex((f) => f.numero === rezagada.numero) + 1;
  ok(acaba < alCierre.length,
     `y nada deja de sortearse: la que menos había salido con los primeros ${MOMENTOS_DEL_EJEMPLO[0]} votos, la ${rezagada.numero}, con ${rezagada.duelos}, acaba en el puesto ${acaba} de ${alCierre.length}`);
}

// Con mil contribuciones: Apéndice B, fila de n = 1000 con P = 75 %, que da
// otras tres ratios. Solo con `ZOVILOP_MIL=1`, que la CI pone al avanzar `main`
// y a mano: cada comicio tarda alrededor de un segundo, porque cada voto sortea
// entre las mil, y el bloque entero, unos cuarenta, más de diez veces lo que
// tarda el resto del fichero.
//
// A esa escala, los cuatro índices que se miden en cada comicio apenas varían
// de una simulación a otra (con ratio 20, el Apéndice A da la democracia entre
// 0,85 y 0,88), y bastan diez repeticiones por ratio. El liderazgo y el
// perdedor desconocido no: son proporciones entre comicios, y con diez
// repeticiones avanzan de diez en diez puntos. Las holguras siguen la regla de
// arriba: cuatro errores típicos y medio de la media de diez, sacados del
// intervalo de predicción más ancho que da el Apéndice A para mil
// contribuciones en las tres ratios, más el redondeo de la cifra publicada.
// Salen 0,0195 en la democracia, 1,95 en la meritocracia y en el duelo natural
// y 1,59 en la visibilidad mínima, y se redondean hacia arriba. Se contrasta la
// variante de la DEMO, la que aplica el servicio: con mil, excluir la propia le
// quita a cada votante una de mil.
const APENDICE_B_MIL = {
  15: { D: 0.84, M: 65, LE: 4, DN: 99 },
  20: { D: 0.87, M: 66, LE: 5, DN: 99 },
  25: { D: 0.89, M: 66, LE: 6, DN: 99 }
};
const HOLGURA_MIL = { D: 0.02, M: 2, LE: 2, DN: 2 };
const REPS_MIL = 10;

if (process.env.ZOVILOP_MIL) {
  console.log('\n— Con mil contribuciones, los cuatro índices que se miden en cada comicio, también —');
  for (const r of [15, 20, 25]) contrastar(r, tanda({ n: 1000, r, P: 0.75, propia: false, reps: REPS_MIL }), APENDICE_B_MIL[r], HOLGURA_MIL);
  // El control negativo de esta escala: si se sortea sin mérito, la
  // meritocracia y la visibilidad mínima salen de sus holguras. La regla de la
  // clasificación no se prueba aquí: solo mueve el liderazgo y el perdedor
  // desconocido, que con mil no se contrastan.
  const dice = APENDICE_B_MIL[20];
  const sinMerito = tanda({ n: 1000, r: 20, P: 0.75, propia: false, reps: REPS_MIL, sorteo: 'uniforme' });
  ok(Math.abs(sinMerito.M - dice.M) > HOLGURA_MIL.M && Math.abs(sinMerito.LE - dice.LE) > HOLGURA_MIL.LE,
     `  y sorteando sin mérito se van, con ratio 20: meritocracia del ${sinMerito.M.toFixed(1)} % y visibilidad mínima de ${sinMerito.LE.toFixed(1)}, fuera de las holguras del ${dice.M} % y de ${dice.LE} visualizaciones`);

  // Y lo que cuesta la divergencia «propia», como lo da el README: con veinte
  // mil repeticiones y ratio 20, el liderazgo, la visibilidad mínima, el
  // perdedor desconocido y la meritocracia con la propia en el sorteo y sin
  // ella. Cada cifra, a la precisión con que se escribe: si cambia el sorteo,
  // el README no se queda atrás.
  console.log('\n— Y las cifras de la divergencia «propia» del README, con veinte mil repeticiones —');
  const readme = readFileSync(new globalThis.URL('../README.md', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  const cita = /con veinte mil repeticiones y ratio 20, el liderazgo baja del (\d+) % al (\d+) %, y la visibilidad mínima sube de (\d+,\d) a (\d+,\d)\./.exec(readme);
  const [conL, sinL, conLE, sinLE] = (cita ?? []).slice(1).map((x) => Number(x.replace(',', '.')));
  const conLa = tanda({ n: 10, r: 20, P: 0.75, propia: true, reps: 20_000 });
  const sinLa = tanda({ n: 10, r: 20, P: 0.75, propia: false, reps: 20_000 });
  ok(!!cita && Math.abs(conLa.L - conL) <= 0.5 && Math.abs(sinLa.L - sinL) <= 0.5
     && Math.abs(conLa.LE - conLE) <= 0.05 && Math.abs(sinLa.LE - sinLE) <= 0.05,
     `el liderazgo baja del ${conLa.L.toFixed(1)} % al ${sinLa.L.toFixed(1)} %, y la visibilidad mínima sube de ${conLa.LE.toFixed(1)} a ${sinLa.LE.toFixed(1)}, como dice el README`
     + (cita ? `: del ${conL} % al ${sinL} %, de ${cita[3]} a ${cita[4]}` : ', que no lo dice con esas palabras'));
  const otra = /el índice de perdedor desconocido, del (\d+,\d) % al (\d+,\d) % \([^)]*\), y el de meritocracia, del (\d+,\d) % al (\d+,\d) %\./.exec(readme);
  const dichas = (otra ?? []).slice(1).map((x) => Number(x.replace(',', '.')));
  const medidas = [conLa.PD, sinLa.PD, conLa.M, sinLa.M];
  ok(!!otra && medidas.every((x, i) => Math.abs(x - dichas[i]) <= 0.05),
     `y el perdedor desconocido baja del ${conLa.PD.toFixed(1)} % al ${sinLa.PD.toFixed(1)} %, y la meritocracia, del ${conLa.M.toFixed(1)} % al ${sinLa.M.toFixed(1)} %, como dice el README`
     + (otra ? `: del ${otra[1]} % al ${otra[2]} %, y del ${otra[3]} % al ${otra[4]} %` : ', que no lo dice con esas palabras'));
} else {
  console.log('\n(Con mil contribuciones solo se contrasta con ZOVILOP_MIL=1, que la alarga.)');
}

fin();
