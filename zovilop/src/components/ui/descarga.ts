// Descarga un fichero hecho en el navegador. Devuelve si se pudo iniciar: un
// navegador que no deja crear el blob o el enlace, o pulsarlo, no descarga
// nada, y la pantalla ha de decirlo, porque lo que se quería descargar sigue
// ahí para reintentarlo.
import type { Fichero } from '../../services/tipos';

export function descargarFichero({ contenido, tipo, nombre }: Fichero): boolean {
  let url: string | undefined;
  let enlace: HTMLAnchorElement | undefined;
  try {
    url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
    enlace = document.createElement('a');
    enlace.href = url;
    enlace.setAttribute('download', nombre);
    document.body.appendChild(enlace);
    enlace.click();
    return true;
  } catch {
    return false;
  } finally {
    enlace?.remove();
    // El navegador puede leer el blob después del clic, y el que antes pide
    // confirmar la descarga, bastante después: se revoca a los 40 segundos.
    if (url !== undefined) {
      const pendiente = url;
      setTimeout(() => URL.revokeObjectURL(pendiente), 40_000);
    }
  }
}

// Lo que dice la pantalla si no arranca, con el botón que lo reintenta.
export const sinDescarga = (boton: string): string =>
  `No se ha podido iniciar la descarga. Vuelve a pulsar «${boton}».`;
