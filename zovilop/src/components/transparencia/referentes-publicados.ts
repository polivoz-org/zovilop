// Referentes como lo lee quien lo descarga, comparado con los otros documentos
// publicados y sin preguntar al servicio:
//   - la clasificación sale del libro de Comparaciones y de Contribuciones:
//     cada voto da uno a favor a la que gana y uno en contra a la que pierde, y
//     cada emparejamiento, una visualización a las dos. Las vigentes se ordenan
//     por su puntuación, (F + 1)/(C + 1), y a igual puntuación por su número, y
//     se publica el primer cuarto, cada una con su «Pts», su «Vis», su número,
//     su texto y su firma, como los da Contribuciones;
//   - la participación de su cabecera sale de las cuentas que tenían voto, que
//     dice ella misma por su número del censo, y de quién votó, que dice el
//     libro; cada una de esas cuentas está en el censo publicado, y quien votó,
//     entre ellas;
//   - y su índice de libertad de expresión, de las visualizaciones de todas
//     las vigentes.
//
// Sin Angular: lo leen también las unitarias.
import { cuartoDeMayorConsenso, ordenDeLaClasificacion, puntuacion } from '../../services/nucleo.ts';
import { conMillares, dosDecimales } from '../../services/cifras.ts';
import { ALCANZADO, cifraDe, EN_REFERENTES } from '../../services/cabecera.ts';
import { apartadasDelSuelo, minimoDeVisibilidad, participacionDe, sueloDel95, umbralAlcanzado, type Participacion } from '../../services/reglas.ts';
import { TEXTO_RETIRADO } from '../../services/tipos.ts';
import { leerDocumento, type FilaPublicada } from './libro-publicado.ts';
import type { ContribucionPublicada } from './lista-publicada.ts';

// Las columnas de Referentes, en el orden en que las escribe el servicio.
const COLUMNAS = ['#', 'Pts', 'Vis', 'ID', 'Contribución', 'Firma'];

// Las vigentes, con su recuento del libro y en el orden de la clasificación.
// El voto cuenta con el emparejamiento de su par que aún no cerró otro voto,
// como lo cuenta el servicio (`contarVotos`); las filas anuladas no cuentan.
function vigentesDelLibro(filas: readonly FilaPublicada[], lista: readonly ContribucionPublicada[]) {
  const recuento = new Map(lista.map(c => [c.id, { aFavor: 0, enContra: 0, vistas: 0 }]));
  const abiertos = new Map<string, readonly string[]>();
  for (const f of filas) {
    if (f.tipo === 'emparejamiento') {
      abiertos.set(f.par, f.contendientes);
      for (const c of f.contendientes) { const r = recuento.get(c); if (r) r.vistas++; }
    } else if (f.tipo === 'voto') {
      const par = abiertos.get(f.par);
      if (!par?.includes(f.gana)) continue;
      const gana = recuento.get(f.gana), pierde = recuento.get(par.find(c => c !== f.gana) ?? '');
      if (gana && pierde) { gana.aFavor++; pierde.enContra++; }
      abiertos.delete(f.par);
    }
  }
  return lista.filter(c => c.texto !== TEXTO_RETIRADO).map(c => ({ ...c, ...recuento.get(c.id)! })).sort(ordenDeLaClasificacion);
}

// La clasificación que sale del libro: las filas que Referentes ha de publicar.
const cuartoPublicado = (vigentes: ReturnType<typeof vigentesDelLibro>): string[][] =>
  vigentes.slice(0, cuartoDeMayorConsenso(vigentes.length)).map((c, k) =>
    [String(k + 1), dosDecimales(puntuacion(c.aFavor, c.enContra)), conMillares(c.vistas), c.id, c.texto, c.firma]);

// Lo que publica Referentes: sus filas, en el orden de sus columnas, y lo que
// dice su cabecera de la participación (nula si le falta alguna de sus tres
// líneas) y de la visibilidad (nula sin su línea).
interface ParticipacionDicha extends Participacion { umbral: number; alcanzado: boolean; conVoto: string[] }
interface Visibilidad { vigentes: number; suelo: number; apartadas: number; minimo: number }
export function leerReferentes(csv: string): { filas: string[][]; participacion: ParticipacionDicha | null; visibilidad: Visibilidad | null } {
  const { cabecera, columnas, filas } = leerDocumento(csv);
  const lee = (frase: RegExp) => cabecera.map(l => frase.exec(l)).find(Boolean) ?? null;
  const p = lee(EN_REFERENTES.participacion), u = lee(EN_REFERENTES.umbral), c = lee(EN_REFERENTES.conVoto), v = lee(EN_REFERENTES.visibilidad);
  return {
    filas: filas.map(f => COLUMNAS.map(col => f[columnas.indexOf(col)] ?? '')),
    participacion: p && u && c ? { votantes: cifraDe(p[1]), verificados: cifraDe(p[2]), pct: Number(p[3]),
      umbral: Number(u[1]), alcanzado: u[2] === ALCANZADO, conVoto: c[1] === 'ninguna' ? [] : c[1].split(', ') } : null,
    visibilidad: v ? { vigentes: cifraDe(v[1]), suelo: cifraDe(v[2]), apartadas: cifraDe(v[3]), minimo: cifraDe(v[4]) } : null
  };
}

// Referentes, comparado:
//   - clasificacion: las vigentes que salen del libro, con su recuento;
//   - distinto: el primer puesto que no es el que sale del libro (-1 si todos
//     lo son y no sobra ni falta ninguno), con lo que sale de él (esperadas);
//   - participacion: la que sale del libro, con su veredicto y si son los que
//     dice la cabecera (cifras), cuántas de las cuentas con voto no están en
//     el censo publicado (sin él, ninguna), quién votó sin estar entre ellas
//     (sinVoto) y si cuadra todo; nula si la cabecera no la dice;
//   - visibilidad: la que sale del libro, si la cabecera la dice y si es esa.
interface ReferentesCotejados {
  clasificacion: ReturnType<typeof vigentesDelLibro>;
  publicadas: number; esperadas: string[][]; distinto: number;
  participacion: (Participacion & { umbral: number; alcanzado: boolean; cifras: boolean; fueraDelCenso: number; sinVoto: string[]; cuadra: boolean }) | null;
  visibilidad: Visibilidad & { dicha: boolean; cuadra: boolean };
}
export function cotejarReferentes(referentesCSV: string, filas: readonly FilaPublicada[],
  lista: readonly ContribucionPublicada[], censo: ReadonlySet<string> | null): ReferentesCotejados {
  const publicado = leerReferentes(referentesCSV), vigentes = vigentesDelLibro(filas, lista), esperadas = cuartoPublicado(vigentes);
  const vistas = vigentes.map(c => c.vistas), dichas = publicado.visibilidad;
  const visibilidad = { vigentes: vistas.length, suelo: sueloDel95(vistas), apartadas: apartadasDelSuelo(vistas.length), minimo: minimoDeVisibilidad(vistas) };
  const largo = Math.max(esperadas.length, publicado.filas.length);
  const distinto = Array.from({ length: largo }, (_, k) => k)
    .find(k => esperadas[k]?.join('\u0000') !== publicado.filas[k]?.join('\u0000')) ?? -1;
  const dicha = publicado.participacion;
  let participacion: ReferentesCotejados['participacion'] = null;
  if (dicha) {
    const votaron = new Set(filas.flatMap(f => f.tipo === 'voto' ? [f.votante] : []));
    const p = participacionDe(dicha.conVoto.length, dicha.conVoto.filter(n => votaron.has(n)).length);
    const alcanzado = umbralAlcanzado(p, dicha.umbral);
    const fueraDelCenso = censo ? dicha.conVoto.filter(n => !censo.has(n)).length : 0;
    const sinVoto = [...votaron].filter(n => !dicha.conVoto.includes(n));
    const cifras = p.votantes === dicha.votantes && p.verificados === dicha.verificados && p.pct === dicha.pct
      && alcanzado === dicha.alcanzado;
    participacion = { ...p, umbral: dicha.umbral, alcanzado, cifras, fueraDelCenso, sinVoto, cuadra: cifras && !fueraDelCenso && !sinVoto.length };
  }
  const cuadra = !!dichas && (Object.keys(visibilidad) as (keyof Visibilidad)[]).every(k => dichas[k] === visibilidad[k]);
  return { clasificacion: vigentes, publicadas: publicado.filas.length, esperadas, distinto, participacion, visibilidad: { ...visibilidad, dicha: !!dichas, cuadra } };
}
