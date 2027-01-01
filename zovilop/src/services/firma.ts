// Reglas de la sala de publicación: quién puede firmar ahora, cuándo se guarda
// una contribución, qué queda sin firmar y cómo corre el reloj de la sala.
//
// Sin Angular: el servicio reúne los hechos y guarda las horas, y este módulo
// decide. La espera vale igual para quien llame al servicio sin pasar por la
// sala. Lo comprueba `reglas`, sin navegador.
import { ESPERA_FIRMA_MS, esSuFirma, esperaCumplida, esperaRestanteMs, textoAlFirmar } from './reglas.ts';
import type { Fase, Instante, MotivoTextoInadmisible } from './reglas.ts';
import type { MotivoSinParticipar } from './tipos.ts';

// Cuándo abrió cada cual la sala de publicación de un comicio, por persona. Se
// guardan con el comicio (`Comicio.salasDeFirma`), para que recargar no salte
// la espera y para que se vayan con él.
export type SalasDeFirma = Readonly<Record<string, Instante>>;

// Lo que responde `motivoSinFirmar`.
export type MotivoSinFirmar =
  | 'ajeno'            // la firma declarada no es la de la sesión
  | MotivoSinParticipar
  | 'fuera-de-plazo';  // la Publicación no está abierta

// Por qué no se retira una contribución: se ha nombrado otra, no hay ninguna
// propia vigente o la Publicación no está abierta.
export type MotivoSinRetirar = 'ajena' | 'sin-contribucion' | 'fuera-de-plazo';

// Los motivos, mirados en ese orden, o `null` si se retira. Solo se retira la
// propia, y sin nombrarla: cualquier argumento nombraría otra.
export function motivoSinRetirar(nombraOtra: boolean, tieneLaSuya: boolean, fase: Fase | null): MotivoSinRetirar | null {
  if (nombraOtra) return 'ajena';
  if (!tieneLaSuya) return 'sin-contribucion';
  if (fase !== 'Publicación') return 'fuera-de-plazo';
  return null;
}

// Lo que responde `motivoSinPublicar`: a los motivos de la firma se añaden el
// texto y la espera.
export type MotivoSinPublicar =
  | MotivoSinFirmar
  | MotivoTextoInadmisible  // vacía, más corta que el mínimo, más larga de lo que la casa admite o reservada
  | 'espera'                // la sala no lleva cinco minutos abierta
  | 'sin-tiempo';           // a la Publicación ya no le caben esos minutos

// Por qué no cabe firmar ahora, sea cual sea el texto. Nadie firma por otro:
// la firma la pone el servicio, porque la autoría pública es la defensa central
// del diseño. Después se mira quién participa y cuándo: con la lista congelada
// ya no se firma.
export function motivoSinFirmar(autorDeclarado: string | undefined, yo: string,
  sinParticipar: MotivoSinParticipar | null, fase: Fase | null): MotivoSinFirmar | null {
  if (autorDeclarado !== undefined && !esSuFirma(autorDeclarado, yo)) return 'ajeno';
  if (sinParticipar) return sinParticipar;
  if (fase !== 'Publicación') return 'fuera-de-plazo';
  return null;
}

// Por qué no se guardaría esta contribución: por la persona, por el texto o por
// la espera. Sin sala abierta, guardar la abre y la firma espera; si la espera
// ya no cabe en la Publicación, 'sin-tiempo'.
export function motivoSinPublicar(quien: MotivoSinFirmar | null, texto: MotivoTextoInadmisible | null,
  abierta: Instante | undefined, cabe: boolean, ahora: Instante): MotivoSinPublicar | null {
  if (quien) return quien;
  if (texto) return texto;
  if (abierta === undefined) return cabe ? 'espera' : 'sin-tiempo';
  return esperaCumplida(abierta, ahora, ESPERA_FIRMA_MS) ? null : 'espera';
}

// Lo que alguien tiene escrito sin firmar en un comicio: un borrador, si no
// tiene ninguna firmada, o cambios, si la tiene y lo escrito dice otro texto.
// Se compara lo que se firmaría (`textoAlFirmar`): ni lo vacío ni lo que repite
// lo firmado está pendiente. De aquí sale lo que dicen los botones que llevan a
// la sala de publicación, «Comicios de la casa» y el aviso de cerrar la sesión.
export type LoSinFirmar = 'nada' | 'borrador' | 'cambios';
export function loSinFirmar(escrito: string | null | undefined, firmado: string | null): LoSinFirmar {
  const texto = textoAlFirmar(escrito);
  if (!texto || texto === firmado) return 'nada';
  return firmado === null ? 'borrador' : 'cambios';
}

// Lo que falta para firmar, que la sala muestra. Sin sala abierta, la espera
// entera para quien podría firmar; cero para quien no, o si ya no cabe.
export function esperaDeFirmaRestanteMs(abierta: Instante | undefined, ahora: Instante,
  puedeFirmar: boolean, cabe: boolean): number {
  if (abierta !== undefined) return esperaRestanteMs(abierta, ahora, ESPERA_FIRMA_MS);
  return puedeFirmar && cabe ? ESPERA_FIRMA_MS : 0;
}

// El reloj vuelve a cero al entrar, firmar y retirar, si cabe una espera
// entera. Si no cabe, se borra la hora de apertura de esa persona: una espera
// ya cumplida no sirve para otra firma, y la sala dice que no admite más.
// Devuelve las mismas salas si nada cambia.
export function salasRearmadas(salas: SalasDeFirma, persona: string, ahora: Instante, cabe: boolean): SalasDeFirma {
  if (cabe) return { ...salas, [persona]: ahora };
  return salasSin(salas, persona);
}

// Atajo de la DEMO: no apaga la regla; adelanta la apertura de la sala lo justo
// para cumplir la espera. Devuelve null si no hay espera en curso.
export function conEsperaCumplida(salas: SalasDeFirma, persona: string, ahora: Instante): SalasDeFirma | null {
  const abierta = Object.hasOwn(salas, persona) ? salas[persona] : undefined;
  if (abierta === undefined || esperaCumplida(abierta, ahora, ESPERA_FIRMA_MS)) return null;
  return { ...salas, [persona]: ahora - ESPERA_FIRMA_MS };
}

// Las salas de un comicio sin la de esa persona. Sirve para la que no cabe
// rearmar y para las que se lleva el derecho al olvido en cada comicio de su
// casa; las de otra casa son de otra cuenta y se quedan (`olvido.ts`).
// Devuelve las mismas salas si no tenía ninguna.
export function salasSin(salas: SalasDeFirma, persona: string): SalasDeFirma {
  if (!Object.hasOwn(salas, persona)) return salas;
  const { [persona]: _suya, ...quedan } = salas;
  return quedan;
}
