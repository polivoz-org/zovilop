// Las tres vistas de Comunicación y el fragmento que abre cada una. Solo datos:
// las rutas lo leen para el título de la pestaña sin cargar la sala.
//
// Sin fragmento se abre el buzón; con `#directorio`, el directorio, y con el de
// un grupo (`#gestores`), en ese grupo, que es como lo enlaza la ayuda; y con
// `#avisos`, los avisos de la casa.
import { esGrupo, type GrupoDelDirectorio } from '../services/tipos';

type VistaDeComunicacion = 'buzon' | 'directorio' | 'avisos';

export const vistaDeComunicacion = (f: string | null | undefined): VistaDeComunicacion =>
  f === 'avisos' ? 'avisos' : f === 'directorio' || esGrupo(f) ? 'directorio' : 'buzon';

// El rótulo de cada vista: el de su pestaña, que encabeza también el título de
// la pestaña del navegador.
export const ROTULO_DE_LA_VISTA: Readonly<Record<VistaDeComunicacion, string>> = {
  buzon: 'Buzón',
  directorio: 'Directorio',
  avisos: 'Avisos de la casa'
};

export const rotuloDeLaVista = (f: string | null): string => ROTULO_DE_LA_VISTA[vistaDeComunicacion(f)];

// El acto de escribir a cada grupo, dicho igual en la ayuda y en el buzón
// vacío. Una casa tiene un solo Anfitrión: desde ella se le escribe a él; el
// personal del servicio, que las abarca todas, escribe a los Anfitriones.
export const escribirA = (grupo: GrupoDelDirectorio, aTodasLasCasas = false): string => ({
  propietario: 'Escribir a la Dirección',
  tecnicos: 'Escribir a los Técnicos',
  anfitrion: aTodasLasCasas ? 'Escribir a los Anfitriones' : 'Escribir al Anfitrión',
  gestores: 'Escribir a los Gestores',
  participantes: 'Escribir a los Participantes'
} satisfies Record<GrupoDelDirectorio, string>)[grupo];
