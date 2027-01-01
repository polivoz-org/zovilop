import type { PolivozService } from '../../services/polivoz.service';
import { rotuloDeReferentes } from './rotulos';

// Adónde seguir desde la barra pública y desde el Centro de ayuda. Sin sesión,
// al acceso. Con ella, a la sala que la fase tiene abierta para quien participa
// o, si no hay ninguna, al Inicio, que explica por qué. Lleva hacia delante, así
// que dice «Ir», también a Inicio.
//
// Una función y no una pieza, porque cada sitio la pinta a su manera. El Inicio
// lo da el armazón (`Armazon.inicio`), que lo lee de la tabla de rutas.
export interface Salida {
  texto: string;
  ruta: string;
  fragmento?: string;
  // Lo que la sala de destino lee de la dirección, como el alcance de un
  // aviso (`?sobre=referentes`).
  consulta?: Readonly<Record<string, string>>;
}

// La salida a los Referentes publicados.
export const A_LOS_REFERENTES: Salida = { texto: rotuloDeReferentes(false), ruta: '/auditoria', fragmento: 'referentes' };

export function salidaDeLaSesion(servicio: PolivozService, inicio: string): Salida {
  if (!servicio.haySesion()) return { texto: 'Acceder', ruta: '/login' };
  switch (servicio.salaDeLaFase()) {
    case 'publicar': return { texto: 'Ir a publicar', ruta: '/publicar' };
    case 'votar': return { texto: 'Ir a votar', ruta: '/votar' };
    case 'referentes': return A_LOS_REFERENTES;
    default: return { texto: 'Ir a Inicio', ruta: inicio };
  }
}
