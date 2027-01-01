// El comicio de ejemplo de la portada, el de «Quién te lee»: diez personas,
// diez contribuciones y veinte votos por persona, el de menos contribuciones
// que simula el diseño (Apéndice A). No es el de la sala de Transparencia
// (`transparencia/muestra.ts`), que va congelado y se carga con ella: este se
// genera al abrir la portada, y en el paquete inicial solo pesa su cálculo.
//
// Usa el sorteo del servicio (`sortearPar`), con los pesos del último bloque
// cerrado (`tamanoDeBloque`) y un azar sembrado (`azarSembrado`): sale siempre
// igual. Nadie juzga la suya ni repite pareja. Quién gana cada duelo lo decide
// una preferencia fija, con sorpresas periódicas, como en los votos de la
// siembra (`datos-demo.ts`).
//
// Sin Angular, como el núcleo, para cargarse en Node: `diseno` recuenta sus
// votos uno a uno, y las comprobaciones con navegador comparan con él lo que
// pinta la portada.
import { azarSembrado, ordenDeLaClasificacion, puntuacion, sortearPar, tamanoDeBloque } from '../services/nucleo.ts';

export const PERSONAS_DEL_EJEMPLO = 10;
export const VOTOS_POR_PERSONA_DEL_EJEMPLO = 20;
export const VOTOS_DEL_EJEMPLO = PERSONAS_DEL_EJEMPLO * VOTOS_POR_PERSONA_DEL_EJEMPLO;

// Los tres momentos en que la portada lo enseña, en votos emitidos: cuando cada
// cual ha votado dos veces, a mitad y al cierre.
export const MOMENTOS_DEL_EJEMPLO = [2 * PERSONAS_DEL_EJEMPLO, VOTOS_DEL_EJEMPLO / 2, VOTOS_DEL_EJEMPLO] as const;

// Lo que convence cada contribución, de la 1 a la 10: en un duelo gana la de
// más fuerza, salvo sorpresa. Las dos más fuertes, la 8 y la 3, son las del
// duelo de muestra de la portada.
const FUERZA = [6, 3, 9, 1, 7, 2, 8, 10, 4, 5];

// La semilla del azar, la del simulador del diseño (`azarSembrado`).
const SEMILLA = 19;

/** Un voto del ejemplo, con los números del 1 al 10: quién vota, las dos del duelo en el orden en que salieron, y la que gana. */
interface VotoDeEjemplo {
  readonly votante: number;
  readonly par: readonly [number, number];
  readonly gana: number;
}

/** Una contribución del ejemplo tras unos votos: sus votos a favor y en contra, y los duelos en que ha salido, que son su suma. */
interface FilaDeEjemplo {
  readonly numero: number;
  readonly favor: number;
  readonly contra: number;
  readonly duelos: number;
}

// Los doscientos votos, en el orden en que se emiten: veinte rondas, y en cada
// una vota cada persona una vez. La contribución de cada cual lleva su número.
export function votosDelEjemplo(): VotoDeEjemplo[] {
  const azar = azarSembrado(SEMILLA);
  const favor = Array<number>(PERSONAS_DEL_EJEMPLO).fill(0), contra = Array<number>(PERSONAS_DEL_EJEMPLO).fill(0);
  const juzgados = favor.map(() => new Set<string>());
  const pareja = (a: number, b: number) => a < b ? `${a}-${b}` : `${b}-${a}`;
  const bloque = tamanoDeBloque(PERSONAS_DEL_EJEMPLO, VOTOS_DEL_EJEMPLO);
  const pesar = () => favor.map((f, i) => puntuacion(f, contra[i]));
  let pesos = pesar();
  const votos: VotoDeEjemplo[] = [];
  for (let ronda = 0; ronda < VOTOS_POR_PERSONA_DEL_EJEMPLO; ronda++) {
    for (let votante = 0; votante < PERSONAS_DEL_EJEMPLO; votante++) {
      // El bombo de cada cual, sin la suya.
      const bombo = [...favor.keys()].filter(i => i !== votante);
      const par = sortearPar(bombo.map(i => pesos[i]), (i, j) => juzgados[votante].has(pareja(bombo[i], bombo[j])), azar);
      if (!par) continue;
      const a = bombo[par[0]], b = bombo[par[1]];
      juzgados[votante].add(pareja(a, b));
      // Gana la favorita, salvo sorpresas periódicas.
      const favorita = FUERZA[a] >= FUERZA[b] ? a : b;
      const gana = votos.length % 7 === 3 ? (favorita === a ? b : a) : favorita;
      favor[gana]++;
      contra[gana === a ? b : a]++;
      votos.push({ votante: votante + 1, par: [a + 1, b + 1], gana: gana + 1 });
      // Los pesos se rehacen al cerrarse cada bloque, como en la sala.
      if (votos.length % bloque === 0) pesos = pesar();
    }
  }
  return votos;
}

// Las diez contribuciones tras los primeros `hasta` votos, en el orden de la
// clasificación: de más a menos puntuación y, a igual puntuación, por su número.
export function clasificacionDelEjemplo(votos: readonly VotoDeEjemplo[], hasta: number = votos.length): FilaDeEjemplo[] {
  const filas = Array.from({ length: PERSONAS_DEL_EJEMPLO }, (_, i) => ({ numero: i + 1, favor: 0, contra: 0, duelos: 0 }));
  for (const { par, gana } of votos.slice(0, hasta)) {
    for (const numero of par) {
      const fila = filas[numero - 1];
      fila.duelos++;
      if (numero === gana) fila.favor++; else fila.contra++;
    }
  }
  const enLaClasificacion = (f: FilaDeEjemplo) => ({ aFavor: f.favor, enContra: f.contra, id: f.numero });
  return filas.sort((a, b) => ordenDeLaClasificacion(enLaClasificacion(a), enLaClasificacion(b)));
}
