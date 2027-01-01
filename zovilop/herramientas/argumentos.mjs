// Los argumentos de una herramienta: las opciones que conoce, el valor de cada
// una, y los enteros y las listas cerradas que pide. Y cómo dice sus recuentos
// (`cuenta`). Lo comparten las herramientas y el ejecutor.
//
// No es una herramienta: no hace nada al cargarse.
import { parseArgs } from 'node:util';

// Detiene la orden y dice por qué. Sale con 2, el código de lo que no encaja,
// salvo que se dé otro.
export const parar = (frase, codigo = 2) => {
  console.error(frase);
  process.exit(codigo);
};

// Una o varias: «1 comprobación», no «1 comprobaciones».
export const cuenta = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;

// Un entero desde `minimo`, escrito como tal: con «0» o «x», la herramienta no
// haría nada y terminaría como si hubiera ido bien.
export function enteroDe(nombre, valor, minimo = 1) {
  const n = Number(valor);
  if (!/^\d+$/.test(valor ?? '') || !Number.isSafeInteger(n) || n < minimo) parar(`--${nombre} quiere un entero desde ${minimo}, y ha recibido «${valor ?? ''}».`);
  return n;
}

// Una lista para leerla: «a, b o c», con «u» delante de lo que suena «o».
const enumerados = (xs) => xs.length < 2 ? xs.join('')
  : `${xs.slice(0, -1).join(', ')} ${/^h?o/i.test(xs.at(-1)) ? 'u' : 'o'} ${xs.at(-1)}`;

// Uno de los valores que se admiten, escrito tal cual: «oscura» por «oscuro»
// haría otra cosa que la pedida, y la herramienta terminaría con 0.
export function unoDe(nombre, valor, admitidos) {
  if (!admitidos.includes(valor)) parar(`--${nombre} quiere ${enumerados(admitidos)}, y ha recibido «${valor ?? ''}».`);
  return valor;
}

// Uno o varios de los que se admiten, separados por comas, en una lista. Uno
// que no se conozca, o ninguno, detiene la orden.
export function variosDe(nombre, valor, admitidos) {
  const dados = String(valor ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  const desconocidos = dados.filter((d) => !admitidos.includes(d));
  if (!dados.length) parar(`--${nombre} pide al menos uno, separados por comas: ${enumerados(admitidos)}.`);
  if (desconocidos.length) parar(`--${nombre} no conoce ${desconocidos.map((d) => `«${d}»`).join(', ')}. Se puede: ${admitidos.join(', ')}.`);
  return dados;
}

// Las opciones de la orden, comparadas con las que se conocen:
//
//   conValor    las que llevan su valor detrás (`--semilla 7` o `--semilla=7`)
//   sinValor    las que van solas (`--tactil`)
//   cortas      la letra de alguna (`{ '-j': '--jobs' }`)
//   conSueltos  si admite argumentos sueltos, que devuelve en `sueltos`
//
// `parseArgs`, de Node, separa los argumentos sin `strict`, para que cada error
// se diga aquí y no en su mensaje en inglés. Lo que no encaja detiene la orden
// con 2 antes de empezar: una opción desconocida («--tema» por «--temas»),
// repetida o sin el valor que pide; un valor en la que va sola, y un argumento
// suelto donde no se admite (`--solo portada votar-espera`, con espacio en vez
// de coma). Si se ignorara, la herramienta haría otra cosa que la pedida y
// terminaría con 0.
export function leerArgumentos({ conValor = [], sinValor = [], cortas = {}, conSueltos = false }, argumentos = process.argv.slice(2)) {
  const conocidos = [...conValor, ...sinValor];
  // Lo que se puede dar, o que no se puede dar nada.
  const sePuede = conocidos.length ? `Se puede: ${conocidos.join(', ')}.` : 'No admite ninguna.';
  const { tokens } = parseArgs({
    args: argumentos, strict: false, allowPositionals: true, tokens: true,
    options: Object.fromEntries(conocidos.map((o) => {
      const letra = Object.keys(cortas).find((c) => cortas[c] === o);
      return [o.slice(2), { type: conValor.includes(o) ? 'string' : 'boolean', ...(letra ? { short: letra.slice(1) } : {}) }];
    }))
  });
  const dados = new Map();
  const sueltos = [];
  for (const t of tokens) {
    if (t.kind === 'option-terminator') continue;
    if (t.kind === 'positional') {
      if (conSueltos) {
        sueltos.push(t.value);
        continue;
      }
      parar(`No sé qué hacer con «${t.value}»: cada valor va detrás de su opción, y una lista, separada por comas y sin espacios. ${sePuede}`);
    }
    const a = '--' + t.name;
    if (!conocidos.includes(a)) parar(`No conozco ${t.rawName}. ${sePuede}`);
    if (dados.has(a)) parar(`${a} va una sola vez: de dos, solo valdría la primera.`);
    if (sinValor.includes(a)) {
      if (t.value !== undefined) parar(`${a} va sola, sin valor.`);
      dados.set(a, true);
      continue;
    }
    // Una opción con valor no vale sin él: lo que la seguía era otra opción, o
    // el valor llega en blanco (`--base "$ANTES"`, con la variable sin poner).
    if (!t.value?.trim() || (!t.inlineValue && t.value.startsWith('--'))) parar(`${a} pide un valor.`);
    dados.set(a, t.value);
  }

  // Preguntar por una opción no declarada es un error de la herramienta, no de
  // quien teclea la orden: se lanza antes de contestar `undefined` o el valor
  // por defecto.
  const declarada = (nombre, entre) => {
    if (!entre.includes('--' + nombre)) throw new Error(`--${nombre} no está entre las opciones declaradas (${entre.join(', ') || 'ninguna'}).`);
  };

  // Si la orden lleva la opción, con valor o sin él.
  const tiene = (nombre) => {
    declarada(nombre, conocidos);
    return dados.has('--' + nombre);
  };

  // El valor de una opción, o el de por defecto si no se da.
  const opcion = (nombre, porDefecto) => {
    declarada(nombre, conValor);
    return dados.has('--' + nombre) ? dados.get('--' + nombre) : porDefecto;
  };

  const entero = (nombre, porDefecto, minimo = 1) => enteroDe(nombre, opcion(nombre, String(porDefecto)), minimo);

  return { tiene, opcion, entero, sueltos };
}
