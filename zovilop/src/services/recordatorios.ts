// Los recordatorios por correo de cada cuenta, dichos uno a uno bajo su
// interruptor, en Mi perfil: «recordatorios», sin más, no dice qué se enciende
// ni qué se apaga. Los de las fases son los avisos de su calendario
// (`fasesQueAvisan`): el correo y la agenda avisan de lo mismo y el mismo
// día. A quien coteja, además, las altas que esperan; a todos, lo que
// tienen sin leer. Al personal del servicio, que no es de ninguna casa, solo
// sus mensajes. La DEMO no envía ninguno: el perfil lo dice.
import { coteja } from './alta.ts';
import { TRAMOS } from './calendario.ts';
import { AL_ABRIRSE, LA_VISPERA, puestoDe } from './ics.ts';
import { enumeracion } from './nucleo.ts';
import { esDelServicio } from './roles.ts';
import type { FaseDelCalendario } from './calendario.ts';
import type { Rol } from './tipos.ts';

// Las fases en que avisa la agenda de cada cual (`ics.ts`), al abrirse y la
// víspera de su cierre: las mismas en que avisa su correo. Al personal del
// servicio, que no es de la casa, ninguna.
export function fasesQueAvisan(rol: Rol | null): { alAbrirse: FaseDelCalendario[]; laVispera: FaseDelCalendario[] } {
  if (esDelServicio(rol)) return { alAbrirse: [], laVispera: [] };
  const puesto = puestoDe(rol ?? undefined), fases = TRAMOS.map(t => t.fase);
  return { alAbrirse: fases.filter(f => AL_ABRIRSE[puesto][f]), laVispera: fases.filter(f => LA_VISPERA[puesto][f]) };
}

const LA_FASE: Readonly<Record<FaseDelCalendario, string>> = {
  'Registro': 'el Registro', 'Verificación': 'la Verificación', 'Publicación': 'la Publicación', 'Votación': 'la Votación', 'Clasificación': 'la Clasificación'
};
const lasFases = (fases: readonly FaseDelCalendario[]) => enumeracion(fases.map(f => LA_FASE[f]));

export function recordatoriosPorCorreo(rol: Rol | null): string[] {
  if (esDelServicio(rol)) return ['Cuando tienes mensajes sin leer.'];
  const { alAbrirse, laVispera } = fasesQueAvisan(rol);
  const cuales = coteja(rol) ? 'de cada comicio de tu casa' : 'de cada comicio en que participas';
  const vispera = lasFases(alAbrirse) === lasFases(laVispera) ? 'la víspera de su cierre' : `la víspera del cierre de ${lasFases(laVispera)}`;
  return [
    `Al abrirse ${lasFases(alAbrirse)} ${cuales}, y ${vispera}: los mismos avisos que el calendario de tu Inicio.`
      + (coteja(rol) ? ' De un comicio en que no participas, solo los del cotejo.' : ''),
    ...(coteja(rol) ? ['Cuando hay altas que esperan cotejo.'] : []),
    'Cuando tienes mensajes o avisos de la casa sin leer.'
  ];
}
