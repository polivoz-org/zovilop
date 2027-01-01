// Los comprobantes de una persona en un comicio, en un fichero propio, distinto
// del de la sesión. Lleva lo que guardó su dispositivo (acuse, justificantes,
// testigo del cierre, hoja de lo que firmó y testigo del registro, cada uno o
// null) y lo que lo sitúa en los documentos publicados: el comicio y la casa,
// como los nombra la primera línea del libro, y su nombre, como lo escribe el
// censo. Lo lee `herramientas/verificar.mjs`, sin la aplicación, y su forma la
// fija la guía de auditoría (`auditoria.md`, «Tus comprobantes»): si cambia,
// cambia la versión.
//
// Sin Angular, y fuera del servicio: solo lo usan las salas que los enseñan
// (`MisComprobantesComponent`), que se cargan aparte, y las unitarias.
import { comicioEnFichero } from './comicios.ts';
import type { Acuse, HojaFirmada, Justificante, Testigo, TestigoDelRegistro } from './sesion.ts';
import type { Fichero } from './tipos.ts';

const VERSION_DE_LOS_COMPROBANTES = 1;

interface Comprobantes {
  documento: 'comprobantes';
  version: typeof VERSION_DE_LOS_COMPROBANTES;
  comicio: string;
  casa: string;
  persona: string;
  acuse: Pick<Acuse, 'fila' | 'eslabon'> | null;
  justificantes: Pick<Justificante, 'previas' | 'filas'> | null;
  testigo: Pick<Testigo, 'filas' | 'eslabon'> | null;
  hoja: Pick<HojaFirmada, 'hoja' | 'sal' | 'texto'> | null;
  registro: Pick<TestigoDelRegistro, 'actas' | 'eslabon'> | null;
}

// Lo que guarda el dispositivo de quien mira en el comicio de la sesión.
interface PruebasGuardadas {
  acuse: Acuse | null;
  justificantes: Justificante | null;
  testigo: Testigo | null;
  hoja: HojaFirmada | null;
  registro: TestigoDelRegistro | null;
}

// Los comprobantes de quien mira, o null si su dispositivo no guarda ninguno.
// Cada uno con sus campos y nada más: de quién y de qué comicio, una vez.
export function comprobantesDe(donde: Pick<Comprobantes, 'comicio' | 'casa' | 'persona'>,
  { acuse, justificantes, testigo, hoja, registro }: PruebasGuardadas): Comprobantes | null {
  if (!acuse && !justificantes && !testigo && !hoja && !registro) return null;
  return {
    documento: 'comprobantes',
    version: VERSION_DE_LOS_COMPROBANTES,
    comicio: donde.comicio,
    casa: donde.casa,
    persona: donde.persona,
    acuse: acuse && { fila: acuse.fila, eslabon: acuse.eslabon },
    justificantes: justificantes && { previas: justificantes.previas,
      filas: justificantes.filas.map(({ fila, accion, eslabon }) => ({ fila, accion, eslabon })) },
    testigo: testigo && { filas: testigo.filas, eslabon: testigo.eslabon },
    hoja: hoja && { hoja: hoja.hoja, sal: hoja.sal, texto: hoja.texto },
    registro: registro && { actas: registro.actas, eslabon: registro.eslabon }
  };
}

// Su fichero, con el nombre del comicio como el de sus documentos
// (`ficheroDelDocumento`), que lo pone a su lado en la carpeta de descargas, y
// en JSON: no es un documento público, sino de quien lo guarda, porque dice
// cómo votó.
export const ficheroDeComprobantes = (comprobantes: Comprobantes): Fichero => ({
  contenido: JSON.stringify(comprobantes, null, 2),
  tipo: 'application/json',
  nombre: `comprobantes-${comicioEnFichero(comprobantes.comicio)}.json`
});
