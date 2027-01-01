// Lo que se comprueba con cada documento publicado, recontado en el navegador
// con el archivo que se ofrece descargar: cada documento lo pinta al pie de su
// sello, y la sala de Transparencia reúne bajo su título el veredicto de todos
// (`veredicto`). En un solo sitio, para que lo que dice la cabecera sea lo que
// dice cada sello, con las mismas condiciones. La sala lo da a sus documentos
// (`providers`): dura mientras está abierta, y se rehace al volver a ella.

import { Injectable, computed, inject, signal } from '@angular/core';
import { PolivozService } from '../../services/polivoz.service';
import { ESPERA_DEL_VOTO_EN_LETRA, cambiosEnElLibro } from '../../services/reglas';
import { cifraDe } from '../../services/cabecera';
import { conMillares, enLetra, unidad } from '../../services/cifras';
import { limiteDe, type Frontera } from '../../services/calendario';
import type { Regla } from './reglas.component';
import {
  acabaEnElTestigo, anulacionesDelLibro, autoriaDeLasContribuciones, censoPublicado, cotejarJustificantes, cuadraLaCadencia,
  duelosDelLibro, eslabonesRotos, fueraDeOrden, leerDocumento, leerLibro, libroDeEntonces, llevaElAcuse, nombresDelCenso, numeroEnElCensoPublicado,
  numerosDelCensoQueNoSalen, olvidosDelRegistro, olvidosEnElCenso, olvidosFueraDeSitio, reglasDelLibro, retiradasPorOlvido
} from './libro-publicado';
import type { LibroPublicado } from './libro-publicado';
import { cotejarLaListaCongelada, hojasQueNoSalen as hojasDeLaListaQueNoSalen, huellaDeLasHojas, leerLista, llevaLaHoja, numerosQueNoSalen, rastroDeUnOlvido } from './lista-publicada';
import { actasFueraDeOrden, censoAnteElRegistro, cotejarLaSemilla, cuadraElSello, eslabonesRotos as eslabonesDelRegistroRotos, hojasQueNoSalen as hojasDelRegistroQueNoSalen,
  leerRegistro } from './registro-publicado';
import { cotejarReferentes } from './referentes-publicados';
import { filaFueraDelSorteo } from './sorteo-publicado';
import { PESTANAS_DE_TRANSPARENCIA, REGISTRO_ADMINISTRATIVO } from './pestanas';
import { enumeracion, sha256 } from '../../services/nucleo';
import { IDENTIDAD_OLVIDADA } from '../../services/tipos';

// Lo que una regla dice a media frase, como oración propia. Y los nombres o los
// números que cita: hasta seis, todos; si no, los cinco primeros y cuántos más.
export const enFrase = (dicho: string): string => dicho.charAt(0).toLocaleUpperCase('es') + dicho.slice(1) + '.';
const algunos = (lista: readonly string[]): string => enumeracion(lista.length > 6 ? [...lista.slice(0, 5), `${conMillares(lista.length - 5)} más`] : lista);

@Injectable()
export class ComprobacionesPublicadas {
  private readonly servicio = inject(PolivozService);

  // El registro publicado, leído una vez, y sus actas del olvido
  // (`olvidosDelRegistro`): las que explican cada fila tachada, retirada o
  // anulada de los demás documentos.
  readonly registro = computed(() => leerRegistro(this.servicio.sellado('administracion').csv));
  readonly olvidos = computed(() => olvidosDelRegistro(this.servicio.sellado('administracion').csv));

  // ---- Lo que pintan las tablas ----
  //
  // Lo que lleva su archivo, y no otra respuesta del servicio, por lo que cuenta
  // `comparaciones.component.ts`. Si alguien firmó y cuántos votos dio, que no va
  // en el del censo, sale de Contribuciones y del libro; la materia de un acta,
  // que solo la agrupa, del servicio.
  readonly censo = computed(() => {
    const firmaron = new Set(this.lista().map(c => c.firma)), votos = new Map<string, number>();
    for (const f of this.libroLeido().filas) if (f.tipo === 'voto') votos.set(f.votante, (votos.get(f.votante) ?? 0) + 1);
    return leerDocumento(this.servicio.sellado('participantes').csv).filas.map(([id, nombre = '', vinculo = '']) =>
      ({ id: Number(id), nombre, vinculo, firmo: firmaron.has(id), votosDados: votos.get(id) ?? 0 }));
  });
  readonly actas = computed(() => this.registro().map(({ id, fila: [fecha, hora, actor, accion] }, i) =>
    ({ n: Number(id), fecha, hora, actor, accion, materia: this.servicio.registro()[i]?.materia })));

  // ---- Lo que cambió desde que se publicó ----
  //
  // Por qué el censo, Contribuciones o Referentes ya no dan la huella con que
  // se publicaron. Solo los cambia un olvido posterior: uno cuya acta va
  // después de las que contaba el sello del registro que se guardó entonces. Lo
  // dice su puesto y no su hora, que con el día de la DEMO movido atrás puede
  // ser anterior. Y solo lo explica el que deja su rastro en el documento:
  //   - en el censo, una identidad olvidada, en una fila o en un vínculo; cada
  //     fila tachada, con su acta (`olvidosEnElCenso`), y los números,
  //     seguidos: un olvido no mueve ninguno;
  //   - en Contribuciones, la que retiró o un nombre tachado
  //     (`rastroDeUnOlvido`);
  //   - en Referentes, lo mismo, o que fuera de alguien de este censo: anula
  //     sus votos, retira su contribución o le quita el voto.
  // Si no, dice qué falta.
  porQueCambio(documento: 'participantes' | 'contribuciones' | 'referentes'): 'olvido' | 'sin-olvido' | 'sin-rastro' | 'sin-cuadrar' | 'numeros-movidos' {
    const { votacion, cierre } = this.servicio.sellosDelRegistro(), sello = documento === 'participantes' ? votacion : cierre;
    const posteriores = this.posterioresA(sello);
    if (!posteriores.length) return 'sin-olvido';
    if (documento !== 'participantes') {
      return (documento === 'referentes' && posteriores.some(o => !!o.numero)) || rastroDeUnOlvido(this.lista(), posteriores) ? 'olvido' : 'sin-rastro';
    }
    const { rastro, sinActa, sinTachar } = this.tachasDelCenso();
    const seguidos = leerDocumento(this.servicio.sellado('participantes').csv).filas.every(([numero], k) => numero === String(k + 1));
    return !rastro ? 'sin-rastro' : sinActa.length || sinTachar.length ? 'sin-cuadrar' : seguidos ? 'olvido' : 'numeros-movidos';
  }

  private readonly posterioresA = (sello: { actas: number } | null) => this.olvidos().filter(o => !!sello && o.acta > sello.actas);

  // Por qué el libro ya no da su huella, con la regla que lee su cabecera
  // (`cambiosEnElLibro`): las filas que anuló un olvido, si su acta las explica
  // (`anulacionesDelLibro`), y los nombres de la casa y del comicio. Que un
  // olvido tachó alguno solo consta si el registro anota uno posterior y el
  // nombre lleva la marca. Vacío, si da su huella o si nada lo explica. Con
  // solo otros nombres, el libro de entonces se rehace, y ha de dar la huella
  // publicada (`libroDeEntonces`): si no, el cambio de nombre taparía otro.
  private readonly explicadas = computed(() => anulacionesDelLibro(this.libroLeido().filas, this.olvidos()).explicadas);
  private readonly selloDelLibro = computed(() => {
    const sello = this.servicio.selloComparaciones();
    return sello && { ...sello, nombreTachado: sello.nombreTachado && (sello.casa + sello.comicio).includes(IDENTIDAD_OLVIDADA)
      && this.posterioresA(this.servicio.sellosDelRegistro().cierre).length > 0 };
  });
  readonly soloNombresEnElLibro = computed(() => {
    const sello = this.selloDelLibro();
    return !!sello && !sello.nombreTachado && this.explicadas() <= sello.anonimizadas;
  });
  readonly cambiosDelLibro = computed(() => {
    const s = this.servicio, sello = this.selloDelLibro();
    if (sello && this.soloNombresEnElLibro() && sha256(libroDeEntonces(s.sellado('comparaciones').csv, sello)) !== sello.huella) return [];
    return cambiosEnElLibro(sello, { casa: s.nombreDeLaCasa(), comicio: s.nombreDelComicio(), anonimizadas: this.explicadas() });
  });

  // La regla de los cuatro documentos que se publicaron con su huella: la
  // siguen dando, o consta por qué ya no.
  private siguePublicado(documento: 'participantes' | 'contribuciones' | 'comparaciones' | 'referentes'): Regla {
    const { alterado } = this.servicio.sellado(documento);
    return { regla: alterado ? 'Cambió, y consta por qué' : 'Igual que se publicó', falla: 'Cambió sin explicación',
      cumple: !alterado || (documento === 'comparaciones' ? this.cambiosDelLibro().length > 0 : this.porQueCambio(documento) === 'olvido') };
  }

  // ---- Participantes ----
  //
  // Lo que dejan los olvidos en el censo que se descarga, ante las actas del
  // registro publicado (`olvidosEnElCenso`). Sin censo que descargar, nada.
  readonly tachasDelCenso = computed(() => {
    const censo = this.servicio.sellado('participantes').csv;
    return censo ? olvidosEnElCenso(censo, this.olvidos())
      : { tachadas: [], sinActa: [], sinTachar: [], rastro: false };
  });

  // Y quién no cuadra con las actas que llevaba el registro al abrirse la
  // Votación (`censoAnteElRegistro`).
  private readonly anteElRegistro = computed(() => censoAnteElRegistro(this.servicio.sellado('participantes').csv, this.registro(),
    this.servicio.sellosDelRegistro().votacion?.actas ?? 0));

  // Lo que no cuadra entre los dos, una oración por asunto.
  readonly descuadresDelCenso = computed(() => {
    const { sinActa, sinTachar } = this.tachasDelCenso(), { sobran, faltan, otroVinculo, repetidos } = this.anteElRegistro();
    const filas = (numeros: readonly string[]) => `${numeros.length === 1 ? 'la fila' : 'las filas'} ${algunos(numeros)}`;
    return [
      sobran.length ? `sin la cuenta cotejada al abrirse la Votación, o fuera del ámbito del comicio: ${algunos(sobran)}` : '',
      faltan.length ? `con la cuenta cotejada entonces y dentro del ámbito, pero sin su fila: ${algunos(faltan)}` : '',
      otroVinculo.length ? `con otro vínculo que el de su último cotejo: ${algunos(otroVinculo)}` : '',
      repetidos.length ? `en más de una fila: ${algunos(repetidos)}` : '',
      sinActa.length ? `${filas(sinActa)} ${sinActa.length === 1 ? 'lleva' : 'llevan'} una identidad olvidada sin el acta del olvido de su número` : '',
      sinTachar.length ? `el registro anota el olvido ${sinTachar.length === 1 ? 'del número' : 'de los números'} ${algunos(sinTachar)}, `
        + `y ${filas(sinTachar)} ${sinTachar.length === 1 ? 'conserva' : 'conservan'} un nombre` : ''
    ].filter(Boolean).map(enFrase);
  });

  // Lo que se comprueba con el archivo, al pie del sello: que su gente sea la
  // que da el registro; que cada persona lleve su número, mientras el censo sea
  // el que se congeló, y que cada fila tachada case con su olvido, si hay
  // alguna o falta la de algún olvido.
  readonly delCenso = computed<Regla[]>(() => {
    const { tachadas, sinActa, sinTachar } = this.tachasDelCenso();
    const censo = this.servicio.sellado('participantes');
    const mal = censo.alterado ? null : numerosDelCensoQueNoSalen(censo.csv);
    // La huella que enseña la sala ha de ser también la que cita el libro.
    const citada = !this.servicio.resultadosPublicos() || this.libroLeido().censo === censo.publicada;
    return [
      citada ? this.siguePublicado('participantes') : { regla: 'Igual que se publicó', falla: 'El libro cita otra huella del censo', cumple: false },
      { regla: 'El censo, el del registro', falla: 'El censo no es el del registro', cumple: Object.values(this.anteElRegistro()).every(quienes => !quienes.length) },
      ...(mal === null ? [] : [{ regla: 'Cada persona, con su número',
        falla: unidad(mal, 'número que no sale del barajado', 'números que no salen del barajado'), cumple: mal === 0 }]),
      ...(tachadas.length || sinTachar.length ? [{ regla: 'Cada fila tachada, con su olvido',
        falla: 'Las filas tachadas no cuadran con el registro', cumple: !sinActa.length && !sinTachar.length }] : [])
    ];
  });

  // ---- Contribuciones ----
  //
  // La lista congelada que se descarga mientras se vota, comparada con la
  // huella de la congelación y con la hoja que guardó este dispositivo
  // (`cotejarLaListaCongelada`); nula sin lista que descargar. Con los
  // resultados, el sello de Contribuciones dice lo mismo con el documento.
  readonly listaCongelada = computed(() => {
    const csv = this.servicio.listaCongeladaCSV();
    if (!csv || this.servicio.resultadosPublicos()) return null;
    const c = cotejarLaListaCongelada(csv, this.servicio.listaHuellaPublicada(), this.servicio.miHojaFirmada());
    // `sinMiHoja`, si la de quien firmó en este dispositivo falta: la sala le
    // dice qué hacer, bajo la regla.
    return { csv, sinMiHoja: c.lleva === false, reglas: [
      { regla: 'La lista da su huella', falla: 'La lista no da su huella', cumple: c.cuadra },
      // Solo a quien firmó en este dispositivo: la hoja es suya.
      ...(c.lleva === null ? [] : [{ regla: 'Tu hoja, en la lista', falla: 'Tu hoja no está', cumple: c.lleva }])
    ] satisfies Regla[] };
  });

  // El archivo que se ofrece descargar, leído en el navegador: con sus hojas
  // se rehace la lista congelada, y en él se busca la hoja que guardó quien
  // firmó en este dispositivo, a su número del censo publicado. Cada hoja se
  // rehace con el nombre que da el censo publicado a su firma, y las que cambió
  // un olvido se comparan con sus actas en el registro.
  readonly lista = computed(() => leerLista(this.servicio.sellado('contribuciones').csv));
  readonly deLaLista = computed(() => {
    const lista = this.lista(), libro = this.libroLeido(), censo = this.servicio.sellado('participantes').csv;
    const rotas = hojasDeLaListaQueNoSalen(lista, nombresDelCenso(censo), this.olvidos(),
      { tras: libro.actaDeLaSemilla, hasta: libro.sellos.votacion?.actas ?? 0 }), huella = huellaDeLasHojas(lista);
    // La huella rehecha ha de ser la que se publicó al abrirse la Votación y
    // también la que cita el libro, con la que se sorteó.
    const cuadra = huella === this.servicio.listaHuellaPublicada() && huella === libro.lista;
    // El número de cada una, con la semilla y la huella de la lista que dice
    // la cabecera del libro; sin ellas, o con otra lista, no se rehace.
    const mal = libro.semilla && huella === libro.lista ? numerosQueNoSalen(lista, libro.semilla, libro.lista) : null;
    const mia = this.servicio.miHojaFirmada();
    const firma = mia ? numeroEnElCensoPublicado(censo, this.servicio.miNombre()) : '';
    const lleva = mia ? llevaLaHoja(lista, mia, firma) : null;
    return {
      huella, cuadra, sinMiHoja: lleva === false,
      // Rótulos cortos, como los del libro: en el teléfono van de dos en dos.
      reglas: [
        this.siguePublicado('contribuciones'),
        { regla: 'Cada texto, con su firma', falla: unidad(rotas, 'texto cambiado o con otra firma', 'textos cambiados o con otra firma'), cumple: rotas === 0 },
        { regla: 'La lista da su huella', falla: 'La lista no da su huella', cumple: cuadra },
        ...(mal === null ? [] : [{ regla: 'Cada una, con su número',
          falla: unidad(mal, 'número que no sale del barajado', 'números que no salen del barajado'), cumple: mal === 0 }]),
        // Solo a quien firmó en este dispositivo: la hoja es suya.
        ...(lleva === null ? [] : [{ regla: 'Tu hoja, en la lista', falla: 'Tu hoja no está', cumple: lleva }])
      ] satisfies Regla[]
    };
  });

  // ---- Comparaciones ----
  //
  // El libro que se ofrece descargar y lo que dice, leído en el navegador
  // (`leerLibro`).
  readonly libroLeido = computed(() => leerLibro(this.servicio.sellado('comparaciones').csv));

  // El número de quien mira en el censo publicado (`numeroEnElCensoPublicado`),
  // con el que el libro firma sus votos, o vacío. No se le pregunta al servicio:
  // con decir que no tiene ninguno, sus justificantes no se compararían. Y quien
  // mira, como lo nombra el libro; sin número, no figura en él.
  readonly miNumeroPublicado = computed(() =>
    numeroEnElCensoPublicado(this.servicio.sellado('participantes').csv, this.servicio.miNombre()));
  readonly miVotante = computed(() => this.miNumeroPublicado() || null);

  // Las reglas, recontadas sobre los documentos publicados y no con los
  // invariantes del servicio, que no comprobarían nada:
  //   - ningún emparejamiento repetido (§9.1), nadie en causa propia
  //     (divergencia «propia»), el techo que dice la cabecera, un solo duelo
  //     abierto a la vez, cada voto tras su emparejamiento y su espera, todo
  //     dentro de la Votación y de alguien del censo (`reglasDelLibro`);
  //   - la cadencia que sale de sus cifras (`cuadraLaCadencia`);
  //   - cada anulada con su acta del olvido (`anulacionesDelLibro`), y cada
  //     olvido en su sitio (`olvidosFueraDeSitio`);
  //   - la cadena de eslabones (`eslabonesRotos`) y el orden de las filas
  //     (`fueraDeOrden`);
  //   - los dos sellos del registro que cita la cabecera (`cuadraElSello`), y
  //     que el del cierre no cuente menos actas: el registro solo crece.
  // Los demás documentos dan lo que el libro no dice: quién firmó cada
  // contribución (Contribuciones), cuándo se fue quien la retiró (el registro)
  // y quién vota (el censo). Si quien mira votó en este dispositivo, cuentan
  // también su acuse y sus justificantes, y si estaba en la sesión al
  // concluir, su testigo.
  readonly delLibro = computed(() => this.revisaElLibro(this.libroLeido()));

  // Separada de la señal para poder probarla con un libro fabricado.
  revisaElLibro(libro: Pick<LibroPublicado, 'filas' | 'techos' | 'lista' | 'votacion' | 'm' | 'encuentros' | 'sellos'>) {
    const contribuciones = this.servicio.sellado('contribuciones').csv, registro = this.servicio.sellado('administracion').csv;
    // El censo, si se publica a quien mira: sin él, no hay con qué comparar.
    const delCenso = this.servicio.sellado('participantes').csv;
    const censo = delCenso ? censoPublicado(delCenso) : null;
    const r = reglasDelLibro(libro, autoriaDeLasContribuciones(contribuciones), retiradasPorOlvido(registro, contribuciones),
      censo?.numeros ?? null);
    const anulaciones = anulacionesDelLibro(libro.filas, this.olvidos()), fueraDeSitio = olvidosFueraDeSitio(libro.filas, this.olvidos());
    const rotos = eslabonesRotos(libro), desordenadas = fueraDeOrden(libro.filas);
    const actas = this.registro();
    const { votacion, sellos: { votacion: apertura, cierre } } = libro;
    const citaElRegistro = !!apertura && !!cierre && cierre.actas >= apertura.actas
      && cuadraElSello(actas, apertura, votacion?.abre) && cuadraElSello(actas, cierre, votacion?.cierra);
    // Lo que guardó este dispositivo de quien mira, y si el libro lo lleva: lo
    // dicen las reglas y, con sus cifras, el método de Comparaciones.
    const suAcuse = this.servicio.miAcuse(), suTestigo = this.servicio.miTestigo();
    const suyos = this.servicio.misJustificantes(), yo = this.miNumeroPublicado();
    const acuse = suAcuse && { fila: suAcuse.fila, esta: llevaElAcuse(libro, suAcuse, yo) };
    const testigo = suTestigo && { filas: suTestigo.filas, esta: acabaEnElTestigo(libro, suTestigo) };
    const cotejo = suyos && cotejarJustificantes(libro, yo, suyos);
    const justificantes = suyos && cotejo && { ...cotejo, vistas: suyos.filas.length, previas: suyos.previas, cuadra: !cotejo.deMas && !cotejo.tocadas };
    const duelos = duelosDelLibro(libro.filas);
    // Las anuladas no tienen contendientes: se cuentan aparte. El
    // emparejamiento se anota al proponerse y no todos se votan: las reglas se
    // comprueban sobre todos; la cabecera cuenta los votos aparte.
    const vigentes = duelos.filter(v => !v.anulada);
    const emitidos = vigentes.filter(v => !!v.gana);
    return {
      votos: emitidos.length,
      sinVotar: vigentes.length - emitidos.length,
      anuladas: duelos.length - vigentes.length,
      votantes: new Set(emitidos.map(v => v.votante)).size,
      ...r,
      acuse, testigo, justificantes,
      // Rótulos cortos: en el teléfono, las que fallan van de dos en dos.
      reglas: [
        this.siguePublicado('comparaciones'),
        {
          regla: 'Ningún duelo repetido',
          falla: unidad(r.repetidos, 'duelo repetido', 'duelos repetidos'),
          cumple: r.repetidos === 0
        },
        {
          regla: 'Nadie juzgó la suya',
          falla: unidad(r.propias, 'duelo en causa propia', 'duelos en causa propia'),
          cumple: r.propias === 0
        },
        // Sin el techo en la cabecera no hay con qué comparar: no se da por
        // cumplida.
        {
          regla: 'Nadie pasó del techo',
          falla: !libro.techos.length ? 'El libro no dice su techo'
            : r.porEncimaDelTecho ? unidad(r.porEncimaDelTecho, 'voto por encima del techo', 'votos por encima del techo')
              : unidad(r.agotados, 'duelo servido con el techo agotado', 'duelos servidos con el techo agotado'),
          cumple: libro.techos.length > 0 && r.porEncimaDelTecho === 0 && r.agotados === 0
        },
        {
          regla: 'Un duelo abierto a la vez',
          falla: unidad(r.abiertosALaVez, 'duelo servido con otro abierto', 'duelos servidos con otro abierto'),
          cumple: r.abiertosALaVez === 0
        },
        // Cada voto, de quien recibió su emparejamiento, por una de las dos,
        // ninguna ya retirada, y pasada la espera.
        {
          regla: 'Cada voto cierra su duelo',
          falla: r.sinSuDuelo ? unidad(r.sinSuDuelo, 'voto sin su duelo', 'votos sin su duelo')
            : `${unidad(r.sinEspera, 'voto', 'votos')} antes de ${ESPERA_DEL_VOTO_EN_LETRA}`,
          cumple: r.sinSuDuelo === 0 && r.sinEspera === 0
        },
        // Sin la Votación en la cabecera no hay con qué comparar. Dentro,
        // también la espera de cada duelo: ninguno servido en sus últimos
        // treinta segundos.
        {
          regla: 'Todo dentro de la Votación',
          falla: !libro.votacion ? 'El libro no dice su Votación'
            : r.fueraDeLaVotacion ? unidad(r.fueraDeLaVotacion, 'fila fuera de la Votación', 'filas fuera de la Votación')
              : `${unidad(r.servidosTarde, 'duelo servido', 'duelos servidos')} a ${ESPERA_DEL_VOTO_EN_LETRA} o menos del cierre`,
          cumple: !!libro.votacion && r.fueraDeLaVotacion === 0 && r.servidosTarde === 0
        },
        // Solo si quien mira tiene el censo publicado.
        ...(censo ? [{
          regla: 'Cada votante, en el censo',
          falla: unidad(r.fueraDelCenso, 'fila firmada fuera del censo', 'filas firmadas fuera del censo'),
          cumple: r.fueraDelCenso === 0
        }] : []),
        {
          regla: 'Los pesos se rehicieron cuando tocaba',
          falla: 'Los pesos no se rehicieron cuando tocaba',
          cumple: cuadraLaCadencia(libro, censo?.filas ?? null)
        },
        // La cadena: cada eslabón sale del anterior y de su fila, que va en su
        // orden. Una anulada solo vale con el acta de su olvido, y el olvido ha
        // de anular todas las filas de su número y estar en su sitio.
        {
          regla: 'Cadena sin romper',
          falla: rotos ? unidad(rotos, 'eslabón roto', 'eslabones rotos')
            : desordenadas ? unidad(desordenadas, 'fila fuera de su orden', 'filas fuera de su orden')
              : anulaciones.sinOlvido ? unidad(anulaciones.sinOlvido, 'fila anulada sin su olvido', 'filas anuladas sin su olvido')
                : anulaciones.sinAnular ? unidad(anulaciones.sinAnular, 'fila sin anular tras su olvido', 'filas sin anular tras su olvido')
                  : unidad(fueraDeSitio, 'olvido fuera de su sitio', 'olvidos fuera de su sitio'),
          cumple: rotos === 0 && desordenadas === 0 && anulaciones.sinOlvido === 0 && anulaciones.sinAnular === 0 && fueraDeSitio === 0
        },
        // Los dos sellos de la cabecera, en el registro publicado y cada uno a
        // su hora.
        { regla: 'El registro que cita es el publicado', falla: 'El registro que cita no es el publicado', cumple: citaElRegistro },
        // Solo a quien votó en este dispositivo: el acuse es suyo.
        ...(acuse ? [{
          regla: 'Tu acuse, en su fila',
          falla: 'Tu acuse no está',
          cumple: acuse.esta
        }] : []),
        // Solo a quien votó en este dispositivo: las filas que vio son suyas.
        ...(justificantes ? [{
          regla: 'Nada tuyo que no vieras',
          falla: justificantes.deMas ? unidad(justificantes.deMas, 'fila tuya que no viste', 'filas tuyas que no viste')
            : unidad(justificantes.tocadas, 'fila tuya tocada', 'filas tuyas tocadas'),
          cumple: justificantes.cuadra
        }] : []),
        // Solo a quien vio cerrarse la votación en este dispositivo.
        ...(testigo ? [{
          regla: 'Acaba como lo anotó tu dispositivo',
          falla: 'No acaba como lo anotó tu dispositivo',
          cumple: testigo.esta
        }] : [])
      ] satisfies Regla[]
    };
  }

  // Lo que da por limpio el sorteo, con la semilla que publica el libro:
  //   - la semilla es la que se comprometió al convocar (`cotejarLaSemilla`);
  //   - cada emparejamiento sale de ella (`filaFueraDelSorteo`), o no se dice, si
  //     un olvido dejó demasiados sentidos que probar.
  // Rehacerlo cuesta más que todo lo demás: la sala lo deja para cuando ya se ha
  // pintado (`sinSorteo`), y aparte, para no recontar con él las otras reglas.
  readonly sinSorteo = signal(false);
  readonly semillaAnteElRegistro = computed(() => {
    const l = this.libroLeido();
    return cotejarLaSemilla(this.registro(), l.semilla, { ordinal: l.actaDeLaSemilla, instante: l.instanteDeLaSemilla, huella: l.huellaDeLaSemilla });
  });
  readonly fueraDelSorteo = computed(() => this.sinSorteo() ? undefined : filaFueraDelSorteo(this.libroLeido(), this.lista(), this.olvidos()));
  readonly sorteoSinDecidir = computed(() => this.fueraDelSorteo() === null);
  readonly delSorteo = computed<Regla[]>(() => {
    const semilla = this.semillaAnteElRegistro(), fila = this.fueraDelSorteo();
    return [
      { regla: 'La semilla se fijó al convocar', cumple: semilla === 'comprometida',
        falla: semilla === 'no-la-da' ? 'La semilla no es la que se fijó al convocar' : 'Nada prueba que la semilla se fijara al convocar' },
      ...(fila == null ? [] : [{ regla: 'Cada emparejamiento sale del sorteo', falla: `La fila ${fila} no sale del sorteo`, cumple: fila === 0 }])
    ];
  });

  // ---- Referentes ----
  //
  // El documento, rehecho con el libro de Comparaciones, Contribuciones y el
  // censo que se ofrecen descargar (`cotejarReferentes`): su clasificación, y
  // la participación y la visibilidad de su cabecera. Los rótulos son cortos,
  // como los del libro, y lo que no sale de él se dice en una lista, una oración
  // por asunto.
  readonly deReferentes = computed(() => {
    const c = cotejarReferentes(this.servicio.sellado('referentes').csv, this.libroLeido().filas,
      this.lista(), censoPublicado(this.servicio.sellado('participantes').csv).numeros);
    const p = c.participacion, v = c.visibilidad, esperada = c.esperadas[c.distinto];
    const descuadres = [
      c.distinto < 0 ? '' : esperada && c.distinto < c.publicadas
        ? `el puesto ${c.distinto + 1} no es el que sale de él, que da la ${esperada[3]}, con ${esperada[1]} de puntuación y ${unidad(cifraDe(esperada[2]), 'visualización', 'visualizaciones')}`
        : `publica ${unidad(c.publicadas, 'referente', 'referentes')}, y de él ${c.esperadas.length === 1 ? 'sale uno' : `salen ${c.esperadas.length}`}`,
      !p ? 'su cabecera no dice la participación' : p.cifras ? ''
        : `del libro sale que votaron ${p.votantes} de ${unidad(p.verificados, 'cuenta con voto', 'cuentas con voto')}, el ${p.pct}\u00a0%, que ${p.alcanzado ? 'alcanza' : 'no alcanza'} el umbral`,
      p?.fueraDelCenso ? `${unidad(p.fueraDelCenso, 'cuenta con voto no está', 'cuentas con voto no están')} en el censo publicado` : '',
      p?.sinVoto.length ? `votaron en él sin estar entre las cuentas con voto: ${algunos(p.sinVoto)}` : '',
      v.cuadra ? '' : !v.dicha ? 'su cabecera no dice la visibilidad'
        : `del libro sale que el 95\u00a0% de las ${v.vigentes} vigentes han recibido al menos ${unidad(v.suelo, 'visualización', 'visualizaciones')}, `
          + `con ${unidad(v.apartadas, 'apartada', 'apartadas')}, y la menos vista, ${unidad(v.minimo, 'visualización', 'visualizaciones')}`
    ].filter(Boolean).map(enFrase);
    return {
      ...c, descuadres,
      reglas: [
        this.siguePublicado('referentes'),
        { regla: 'La clasificación sale del libro', falla: 'La clasificación no sale del libro', cumple: c.distinto < 0 },
        { regla: 'La participación sale del libro', falla: 'La participación no sale del libro', cumple: !!p?.cuadra },
        { regla: 'La visibilidad sale del libro', falla: 'La visibilidad no sale del libro', cumple: v.cuadra }
      ] satisfies Regla[]
    };
  });

  // ---- Registro administrativo ----
  //
  // El archivo que se ofrece descargar, leído en el navegador
  // (`registro-publicado.ts`): con él se rehacen las hojas y la cadena, y se
  // comparan los sellos que escribieron la congelación y el cierre.
  readonly delRegistro = computed(() => {
    const actas = this.registro();
    const rotas = hojasDelRegistroQueNoSalen(actas), rotos = eslabonesDelRegistroRotos(actas), desordenadas = actasFueraDeOrden(actas);
    // Los dos sellos, cada uno anterior a su hora: con uno de después, el censo
    // de la apertura admitiría a quien se cotejó con la Votación abierta.
    const { votacion, cierre } = this.servicio.sellosDelRegistro(), calendario = this.servicio.calendario();
    const hora = (frontera: Frontera) => calendario ? limiteDe(calendario, frontera) : Infinity;
    // El testigo de este dispositivo, si lo hay: si el servicio rehiciera la
    // cadena y sus dos sellos, solo él lo notaría.
    const suyo = this.servicio.miTestigoDelRegistro();
    const testigo = suyo && { cuantas: unidad(suyo.actas, 'acta', 'actas'), pasa: cuadraElSello(actas, suyo) };
    const sellos = [
      ...(votacion ? [{ cuando: 'al abrirse la Votación', sello: votacion, cuadra: cuadraElSello(actas, votacion, hora('finPublicacion')),
        regla: 'Igual desde la Votación', falla: 'Cambió tras abrirse la Votación' }] : []),
      ...(cierre ? [{ cuando: 'al cerrarse la votación', sello: cierre,
        cuadra: cierre.actas >= (votacion?.actas ?? 0) && cuadraElSello(actas, cierre, hora('finVotacion')),
        regla: 'Igual desde el cierre', falla: 'Cambió tras cerrarse la votación' }] : [])
    ];
    return {
      sellos, testigo,
      // Rótulos cortos, como los del libro: en el teléfono van de dos en dos,
      // y el sello no crece con ellos. Lo que falla se dice entero: entonces
      // importa más que lo demás.
      reglas: [
        { regla: 'Ninguna acta cambió', falla: unidad(rotas, 'acta que cambió por dentro', 'actas que cambiaron por dentro'),
          cumple: rotas === 0 },
        { regla: 'Cadena sin romper', falla: rotos ? unidad(rotos, 'eslabón roto', 'eslabones rotos')
          : unidad(desordenadas, 'acta fuera de su orden', 'actas fuera de su orden'), cumple: rotos === 0 && desordenadas === 0 },
        ...sellos.map(s => ({ regla: s.regla, falla: s.falla, cumple: s.cuadra })),
        ...(testigo ? [{ regla: 'Igual que lo anotó tu dispositivo', falla: 'No sigue como lo anotó tu dispositivo', cumple: testigo.pasa }] : [])
      ] satisfies Regla[]
    };
  });

  // ---- El veredicto ----
  //
  // Las reglas que cada documento enseña a quien mira al pie de su sello, con
  // las mismas condiciones que su pestaña: el censo, desde que se publica;
  // Contribuciones, con su lista congelada mientras no hay resultados y con
  // su documento después; Comparaciones y Referentes, con los resultados, y el
  // registro, siempre.
  readonly veredicto = computed(() => {
    const s = this.servicio, resultados = s.resultadosPublicos();
    const [participantes, contribuciones, comparaciones, referentes] = PESTANAS_DE_TRANSPARENCIA;
    const documentos = [
      { ...participantes, reglas: s.censoPublico() ? this.delCenso() : [] },
      { ...contribuciones, reglas: resultados ? this.deLaLista().reglas : this.listaCongelada()?.reglas ?? [] },
      { ...comparaciones, reglas: resultados ? [...this.delLibro().reglas, ...this.delSorteo()] : [] },
      { ...referentes, reglas: resultados ? this.deReferentes().reglas : [] },
      { ...REGISTRO_ADMINISTRATIVO, reglas: this.delRegistro().reglas }
    ].filter(d => d.reglas.length > 0);
    const reglas = documentos.reduce((n, d) => n + d.reglas.length, 0);
    // Lo que falla, por documento, con las frases de su sello en minúscula,
    // tras su nombre («Comparaciones, 2 duelos repetidos»).
    const enMinuscula = (t: string) => t.charAt(0).toLocaleLowerCase('es') + t.slice(1);
    const fallan = documentos.map(d => ({ fragmento: d.fragmento, rotulo: d.rotulo,
      fallas: d.reglas.filter(r => !r.cumple).map(r => enMinuscula(r.falla)) })).filter(d => d.fallas.length > 0);
    const fallidas = fallan.reduce((n, d) => n + d.fallas.length, 0);
    // Sin decidir el sorteo, nada falla, pero la cabecera no da por bueno lo que
    // la sala no ha comprobado.
    const sorteoSinDecidir = resultados && this.sorteoSinDecidir(), cumplen = `cumplen las ${reglas} reglas que se recuentan en sus sellos`;
    const cuantos = documentos.length;
    // Mientras se vota se nombran: la lista congelada se comprueba, pero
    // Contribuciones no se ha publicado.
    const cuales = cuantos === 1 ? `El único documento publicado, ${documentos[0].rotulo},`
      : resultados ? `Los ${enLetra(cuantos)} documentos `
      : `El censo${cuantos > 2 ? ', la lista congelada' : ''} y el registro administrativo `;
    return {
      cuadra: fallidas === 0,
      sorteoSinDecidir,
      // En el teléfono, si todo cuadra, solo eso, en un renglón: la primera
      // fila de la tabla ha de asomar al llegar, y cada sello ya lleva sus
      // reglas. No basta con callar: que no haya alarma no dice que se
      // haya comprobado.
      corto: sorteoSinDecidir ? 'Falta rehacer el sorteo, con el verificador.' : cuantos === 1 ? `${cuales} cuadra.`
        : resultados ? `${cuales}cuadran.` : 'Lo publicado cuadra.',
      titular: fallidas
        ? `${fallidas === 1 ? 'Falla' : 'Fallan'} ${fallidas} de las ${reglas} reglas recontadas${sorteoSinDecidir ? ', con el sorteo sin rehacer' : ''}:`
        : sorteoSinDecidir ? `${cuales}${cumplen}, pero falta rehacer el sorteo: con tantos votos anulados, lo intenta el verificador.`
        // Si es uno solo, se nombra: bajo el título de otra pestaña, «el
        // documento publicado» se leería como el que se mira.
        : cuantos === 1 ? `${cuales} cuadra: cumple las ${reglas} reglas que se recuentan en su sello.`
        : `${cuales}cuadran: ${cumplen}.`,
      fallan: fallan.map(d => ({ fragmento: d.fragmento, rotulo: d.rotulo, dicho: enumeracion(d.fallas) }))
    };
  });
}
