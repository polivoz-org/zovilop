// Los miembros de una casa. De cada persona se guarda un solo registro
// (`Miembro`), con su fila del censo y su cuenta.
//
// Sin Angular. Las reglas del censo, del alta y de los roles leen dos vistas de
// ellos: el censo de la casa (`Censado`), donde la fila que deja un olvido
// lleva su rótulo, y las cuentas por nombre (`Cuenta`), donde esa fila no
// está. Lo comprueba `reglas`, sin navegador.
import type { Censado } from './reglas.ts';
import { IDENTIDAD_OLVIDADA } from './tipos.ts';
import type { Cuenta, Miembro, MiembroInscrito } from './tipos.ts';

// Quien sigue en la casa, con su nombre y su cuenta; no la fila que deja un
// olvido.
export const estaInscrito = (miembro: Miembro): miembro is MiembroInscrito => !('olvidado' in miembro);

// El vínculo que muestra la fila de quien ejerce el olvido. No está reservado:
// «—» es un vínculo admisible, y quien lo tiene no se confunde con esa fila,
// que no tiene nombre.
export const VINCULO_OLVIDADO = '—';

// La fila de un miembro en el censo de su casa. La de quien ejerció el olvido
// lleva el rótulo y el vínculo que escriben los documentos, porque los censos
// publicados la siguen citando por su número.
const filaDelMiembro = (miembro: Miembro): Censado => estaInscrito(miembro)
  ? {
      id: miembro.id, nombre: miembro.nombre, vinculo: miembro.vinculo,
      ...(miembro.vinculoDeclarado === undefined ? {} : { vinculoDeclarado: miembro.vinculoDeclarado })
    }
  : { id: miembro.id, nombre: IDENTIDAD_OLVIDADA, vinculo: VINCULO_OLVIDADO };

// El censo de la casa: una fila por miembro, en su orden.
export const filasDeLaCasa = (miembros: readonly Miembro[]): Censado[] => miembros.map(filaDelMiembro);

// La cuenta de un miembro: su rol y su alta.
export const cuentaDelMiembro = (miembro: MiembroInscrito): Cuenta => ({ rol: miembro.rol, ...miembro.alta });

// Las cuentas de la casa, por nombre. La fila que deja un olvido no tiene.
export const cuentasDeLaCasa = (miembros: readonly Miembro[]): Record<string, Cuenta> =>
  Object.fromEntries(miembros.filter(estaInscrito).map(m => [m.nombre, cuentaDelMiembro(m)]));
