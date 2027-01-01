// Pestañas de la sala de Transparencia: fragmento y rótulo de cada documento, y
// qué es y para qué sirve, en una frase que va encima de todo para quien no
// sabe qué es una huella. `app.routes.ts` las lee para el título antes de
// descargar la sala: por eso este fichero no importa nada.
export const PESTANAS_DE_TRANSPARENCIA = [
  { fragmento: 'participantes', rotulo: 'Participantes',
    queEs: 'Quién está en el censo de este comicio, con el número que firma sus votos en Comparaciones.' },
  { fragmento: 'contribuciones', rotulo: 'Contribuciones',
    queEs: 'Lo que propuso cada cual y la prueba de que nadie lo ha cambiado, con su número en Comparaciones.' },
  { fragmento: 'comparaciones', rotulo: 'Comparaciones',
    queEs: 'Cada duelo y cada voto: quién votó, qué eligió y cuándo. De aquí sale la clasificación.' },
  { fragmento: 'referentes', rotulo: 'Referentes',
    queEs: 'La clasificación que sale de Comparaciones: se publica su primer cuarto.' }
] as const;

// El documento de la casa, no del comicio: quinta pestaña, tras un filete.
export const REGISTRO_ADMINISTRATIVO = { fragmento: 'administracion', rotulo: 'Registro administrativo',
  queEs: 'Lo que firmó cada cual en la casa: altas, cotejos, cargos y cambios. Con él se comprueba quién entró en el censo y quién cotejó su identidad.' } as const;

// Lo publicado del comicio de la sesión: si ya lo están sus resultados, que
// salen al concluir, y su censo, que sale al abrirse la Votación. Pasados los
// días del olvido programado, ninguno de los dos.
interface LoPublicado {
  resultados: boolean;
  censo: boolean;
}
// Leído de la fachada, que este fichero no importa.
export const loPublicadoDe = (s: { resultadosPublicos(): boolean; censoPublico(): boolean }): LoPublicado =>
  ({ resultados: s.resultadosPublicos(), censo: s.censoPublico() });

// Sin un documento pedido, la sala abre por el último publicado: tras el
// cierre, Referentes, la clasificación; durante la Votación, Participantes, el
// censo con que se vota; antes, y cuando los del comicio ya no se publican, el
// registro administrativo, que es de la casa y se publica siempre. Un
// fragmento desconocido (`#Referentes`, con mayúscula) lleva al mismo. Lo usan
// la sala y el título, para que coincidan.
export function fragmentoDeTransparencia(fragmento: string | null | undefined, publicado: LoPublicado): string {
  if ([...PESTANAS_DE_TRANSPARENCIA, REGISTRO_ADMINISTRATIVO].some(d => d.fragmento === fragmento)) return fragmento as string;
  return publicado.resultados ? 'referentes' : publicado.censo ? 'participantes' : REGISTRO_ADMINISTRATIVO.fragmento;
}

// El nombre del documento que abre un fragmento.
export function documentoDeTransparencia(fragmento: string | null, publicado: LoPublicado): string {
  const pedido = fragmentoDeTransparencia(fragmento, publicado);
  return [...PESTANAS_DE_TRANSPARENCIA, REGISTRO_ADMINISTRATIVO].find(d => d.fragmento === pedido)!.rotulo;
}

// Y qué es y para qué sirve.
export function queEsElDocumento(fragmento: string | null, publicado: LoPublicado): string {
  const pedido = fragmentoDeTransparencia(fragmento, publicado);
  return [...PESTANAS_DE_TRANSPARENCIA, REGISTRO_ADMINISTRATIVO].find(d => d.fragmento === pedido)!.queEs;
}
