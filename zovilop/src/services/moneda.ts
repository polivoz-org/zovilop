// La moneda del servicio: las que se ofrecen y cómo se escribe un importe, o
// una cifra a su lado, en las pantallas y en las actas. Con las cifras de
// `cifras.ts` y la tabla de aquí, sin `Intl`: cuántos decimales lleva cada
// moneda cambia de un navegador a otro, y el mismo importe ha de cobrarse y
// leerse igual en todos.

import { conDecimales } from './cifras.ts';

// Las monedas de los países de habla hispana, con el símbolo y los decimales
// que les da el español de España («2,50 €», «2,50 US$», «3 CLP»).
//
// El euro abre la tabla porque es la de fábrica, a la que se recurre ante un
// código desconocido; las demás van por su nombre.
//
// Sin tipos de cambio: hay una sola moneda, y al cambiarla se conserva la cifra
// (1,00 US$ pasa a 1,00 €).
export const MONEDAS = [
  { codigo: 'EUR', nombre: 'Euro', simbolo: '€', decimales: 2 },
  { codigo: 'PAB', nombre: 'Balboa panameño', simbolo: 'PAB', decimales: 2 },
  { codigo: 'VES', nombre: 'Bolívar venezolano', simbolo: 'VES', decimales: 2 },
  { codigo: 'BOB', nombre: 'Boliviano', simbolo: 'BOB', decimales: 2 },
  { codigo: 'CRC', nombre: 'Colón costarricense', simbolo: 'CRC', decimales: 2 },
  { codigo: 'NIO', nombre: 'Córdoba nicaragüense', simbolo: 'NIO', decimales: 2 },
  { codigo: 'USD', nombre: 'Dólar estadounidense', simbolo: 'US$', decimales: 2 },
  { codigo: 'XAF', nombre: 'Franco CFA de África Central', simbolo: 'XAF', decimales: 0 },
  { codigo: 'PYG', nombre: 'Guaraní paraguayo', simbolo: 'PYG', decimales: 0 },
  { codigo: 'HNL', nombre: 'Lempira hondureño', simbolo: 'HNL', decimales: 2 },
  { codigo: 'ARS', nombre: 'Peso argentino', simbolo: 'ARS', decimales: 2 },
  { codigo: 'CLP', nombre: 'Peso chileno', simbolo: 'CLP', decimales: 0 },
  { codigo: 'COP', nombre: 'Peso colombiano', simbolo: 'COP', decimales: 0 },
  { codigo: 'CUP', nombre: 'Peso cubano', simbolo: 'CUP', decimales: 2 },
  { codigo: 'DOP', nombre: 'Peso dominicano', simbolo: 'DOP', decimales: 2 },
  { codigo: 'MXN', nombre: 'Peso mexicano', simbolo: 'MXN', decimales: 2 },
  { codigo: 'UYU', nombre: 'Peso uruguayo', simbolo: 'UYU', decimales: 2 },
  { codigo: 'GTQ', nombre: 'Quetzal guatemalteco', simbolo: 'GTQ', decimales: 2 },
  { codigo: 'PEN', nombre: 'Sol peruano', simbolo: 'PEN', decimales: 2 }
] as const satisfies readonly { codigo: string; nombre: string; simbolo: string; decimales: number }[];

export type CodigoMoneda = typeof MONEDAS[number]['codigo'];

export const esMoneda = (v: unknown): v is CodigoMoneda =>
  typeof v === 'string' && MONEDAS.some(m => m.codigo === v);

const monedaDe = (codigo: CodigoMoneda) => MONEDAS.find(m => m.codigo === codigo) ?? MONEDAS[0];
const finita = (cantidad: number): number => Number.isFinite(cantidad) ? cantidad : 0;

// Una cifra sin moneda, con los decimales que se pidan: la pantalla del precio
// mezcla números y dinero, y los escribe igual.
export const cifraEn = (cantidad: number, decimales: number): string =>
  conDecimales(finita(cantidad), decimales, decimales);

// Un importe con los decimales de la moneda. No convierte.
export function importeEn(cantidad: number, codigo: CodigoMoneda): string {
  const { simbolo, decimales } = monedaDe(codigo);
  return `${cifraEn(cantidad, decimales)}\u00a0${simbolo}`;
}

// Los decimales de la unidad mínima de una moneda (2 en el euro, 0 en el peso
// chileno): a ellos se redondea cada importe que se enseña.
export const decimalesDeLaMoneda = (codigo: CodigoMoneda): number => monedaDe(codigo).decimales;

// Un parámetro con moneda, no un cobro, como el precio máximo en la pantalla y
// en su acta: la moneda pone el mínimo de decimales y el número, el resto («1,5
// CLP»). Redondear como `importeEn` haría que la cuenta mostrada no cuadrara.
export function importeExactoEn(cantidad: number, codigo: CodigoMoneda): string {
  const { simbolo, decimales } = monedaDe(codigo), valor = finita(cantidad);
  return `${conDecimales(valor, decimales, decimalesDelImporteExacto(valor, decimales))}\u00a0${simbolo}`;
}

// Los decimales con que se escribe un importe exacto: los de la moneda, o los
// suyos si lleva más, con un tope de cuatro por la coma flotante (0,1 + 0,2).
// La cuenta del servicio multiplica con ellos (`decimalesDeLaCuenta`).
export const decimalesDelImporteExacto = (cantidad: number, deLaMoneda: number): number =>
  Math.max(deLaMoneda, Math.min((String(finita(cantidad)).split('.')[1] ?? '').length, 4));
