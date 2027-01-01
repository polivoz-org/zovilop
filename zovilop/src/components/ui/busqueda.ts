// Cómo se busca en la aplicación: sin distinguir mayúsculas ni tildes, y cada
// palabra por su lado. La eñe cuenta como ene: «Nunez» encuentra a Núñez;
// mejor encontrar de más que de menos.

import { sinTildes } from '../../services/texto';
import { citaCorta } from '../../services/nucleo';

// Las palabras de una consulta, sin tildes ni mayúsculas, con la regla de los
// nombres del servicio (`sinTildes`). Sin ninguna, todo coincide.
export function terminosDe(consulta: string): string[] {
  return sinTildes(consulta).trim().split(/\s+/).filter(Boolean);
}

// Si dos consultas dicen lo mismo: un espacio de más no es otra búsqueda. Es
// la igualdad de la derivada de los términos (`computed(…, { equal })`): sin
// ella, cada tecla daría unos términos nuevos, y lo que se deriva de ellos (el
// tramo, que una búsqueda nueva devuelve al primero) se reharía.
export function mismosTerminos(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((t, i) => t === b[i]);
}

// Si un registro contesta a la consulta: cada palabra ha de estar en alguno de
// sus campos o ser exactamente su identificador (el «2» no encuentra al 12).
// Donde lo hay, «#3» es solo el identificador 3 (un 3 suelto encuentra también
// «Escalera 3»); así abre el censo el número de quien firma. Donde no, es
// texto.
export function coincide(terminos: readonly string[], campos: readonly (string | null | undefined)[], id?: string | number): boolean {
  if (!terminos.length) return true;
  const texto = sinTildes(campos.filter(Boolean).join(' '));
  return terminos.every(t => id !== undefined && t.length > 1 && t.startsWith('#')
    ? String(id) === t.slice(1)
    : texto.includes(t) || (id !== undefined && String(id) === t));
}

// El texto en trozos, con los coincidentes marcados. Se normaliza letra a
// letra, con sus marcas combinantes («é» en dos caracteres), apuntando de qué
// letra sale cada carácter: lo marcado conserva tildes y mayúsculas.
interface Trozo { texto: string; marca: boolean; }
export function resaltar(texto: string, terminos: readonly string[]): Trozo[] {
  const palabras = terminos.filter(t => !t.startsWith('#') && t.length > 1);
  if (!palabras.length) return [{ texto, marca: false }];
  const letras = texto.match(/[^\u0300-\u036f][\u0300-\u036f]*|[\u0300-\u036f]+/gu) ?? [];
  let plano = '';
  const deLetra: number[] = [];
  letras.forEach((letra, i) => {
    const normal = sinTildes(letra);
    plano += normal;
    for (let k = 0; k < normal.length; k++) deLetra.push(i);
  });
  const marcada = new Array<boolean>(letras.length).fill(false);
  for (const p of palabras) {
    for (let i = plano.indexOf(p); i !== -1; i = plano.indexOf(p, i + p.length)) {
      for (let k = i; k < i + p.length; k++) marcada[deLetra[k]] = true;
    }
  }
  const trozos: Trozo[] = [];
  letras.forEach((letra, i) => {
    const ultimo = trozos[trozos.length - 1];
    if (ultimo && ultimo.marca === marcada[i]) ultimo.texto += letra;
    else trozos.push({ texto: letra, marca: marcada[i] });
  });
  return trozos;
}

// Lo buscado, citado como los demás textos: sin los espacios de más y, si es
// largo, por su principio (`citaCorta`).
function citaDeLaConsulta(consulta: string): string {
  return citaCorta(consulta.trim().replace(/\s+/g, ' '));
}

// La frase de la lista en la que no sale nada de lo buscado, la misma en todas:
// qué se buscó y dónde, como en el manual («… no sale en ningún manual»). Quien
// busca a alguien en un grupo y no lo encuentra sabe así que buscó solo en ese.
// `donde` lleva su preposición: «en el censo», «entre los Gestores».
export function noSale(consulta: string, donde: string): string {
  return `«${citaDeLaConsulta(consulta)}» no sale ${donde}.`;
}

// Cuántos saldrían, como lo dice el buscador: «saldría 1», «saldrían 3».
export const saldrian = (n: number): string => n === 1 ? 'saldría 1' : `saldrían ${n}`;

// La otra parte en la que sí sale lo buscado, entero: otro grupo del
// directorio, el otro buzón, la lista sin su filtro. El buscador la dice tras
// su recuento («En Anfitrión saldría 1.») y la ofrece en un botón («Buscar en
// Anfitrión»), antes que la palabra que sobra: así no se pierde nada de lo
// escrito. La busca y la abre la sala, que sabe qué partes tiene.
export interface OtraParte { dicho: string; boton: string; }

// Lo que saldría quitando los filtros puestos (`filtros`, cuántos son), si con
// ellos no se ve nada (`vistos`): cuántos de la lista responden a lo buscado
// sin ellos (`coinciden`), dicho tras el recuento y ofrecido en un botón. Sin
// filtros, sin búsqueda o con algo a la vista, nada.
export function sinLosFiltros<T>(filtros: number, vistos: number, lista: readonly T[], terminos: readonly string[],
                                 coinciden: (terminos: readonly string[], x: T) => boolean): OtraParte | null {
  if (!filtros || !terminos.length || vistos) return null;
  const n = lista.filter(x => coinciden(terminos, x)).length;
  const cuales = filtros === 1 ? 'el filtro' : 'los filtros';
  return n ? { dicho: `Sin ${cuales} ${saldrian(n)}.`, boton: `Buscar sin ${cuales}` } : null;
}

// La palabra que deja la búsqueda vacía (una errata, por ejemplo) y cuántos
// saldrían sin ella. Solo con dos palabras o más; gana la que más devuelve.
export interface Estorbo { termino: string; n: number; }
export function estorbo<T>(lista: readonly T[], terminos: readonly string[],
                           cumple: (terminos: readonly string[], x: T) => boolean): Estorbo | null {
  if (terminos.length < 2 || lista.some(x => cumple(terminos, x))) return null;
  let mejor: Estorbo | null = null;
  terminos.forEach((termino, i) => {
    const resto = terminos.filter((_, j) => j !== i);
    const n = lista.filter(x => cumple(resto, x)).length;
    if (n > 0 && (!mejor || n > mejor.n)) mejor = { termino, n };
  });
  return mejor;
}
