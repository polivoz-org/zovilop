// El registro administrativo de la casa: gobernanza, no comicio, y público para
// toda ella. Se busca por texto (el afectado va en la frase) y se filtra por
// materia y por actor, este desde su fila. El número de cada acta es su
// posición en el registro, no entre las filas pintadas.

import { Component, DestroyRef, ElementRef, inject, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FichaDirective } from '../ui/ficha.directive';
import { BotonDirective } from '../ui/boton.directive';
import { NgTemplateOutlet } from '@angular/common';
import { PolivozService } from '../../services/polivoz.service';
import type { MateriaDeActa } from '../../services/polivoz.service';
import { HuellaComponent } from '../ui/huella.component';
import { CarrilDirective } from '../ui/carril.directive';
import { coincide, estorbo, mismosTerminos, noSale, sinLosFiltros, terminosDe } from '../ui/busqueda';
import { MarcadoComponent } from '../ui/marcado.component';
import { EnGruposComponent } from '../ui/en-grupos.component';
import { BuscadorComponent } from '../ui/buscador.component';
import { MarcaPropiaComponent, FILA_PROPIA } from '../ui/marca-propia.component';
import { enfocarTabla } from '../ui/foco';
import { masAnchas, palabraMasLarga } from '../ui/tramos';
import { horasEnUTC } from './horas-en-utc';
import { ListaPorTramos } from './libro-por-tramos';
import { ComoSeHaceComponent } from '../ui/como-se-hace.component';
import { ReglasComponent } from './reglas.component';
import { MostrarMasComponent } from '../ui/mostrar-mas.component';
import { ConMillaresPipe } from '../ui/con-millares.pipe';
import { UnidadPipe } from '../ui/unidad.pipe';
import { conMillares, unidad } from '../../services/cifras';
import { MATERIAS_DE_ACTA } from '../../services/actas';
import { Historial, delRetrato, esBusqueda, esTramo } from '../ui/historial';
import { ComprobacionesPublicadas } from './comprobaciones';

// Cada huella SHA-256 dentro de una acción, como la que escribe el acta de la
// semilla o las que cita la de un olvido, con los signos que la cierran.
const HUELLA = /\b([0-9a-f]{64}\b[),]*)/g;

type ActaPintada = ReturnType<ComprobacionesPublicadas['actas']>[number];

// Las materias del registro, para revisar la que vuelve guardada.
const esMateria = (v: unknown): v is MateriaDeActa => (MATERIAS_DE_ACTA as readonly unknown[]).includes(v);
const esActor = (v: unknown): v is string | null => v === null || esBusqueda(v);

@Component({
  selector: 'app-administracion',
  imports: [FichaDirective, BotonDirective, RouterLink, NgTemplateOutlet, HuellaComponent, MarcaPropiaComponent, BuscadorComponent, MarcadoComponent, EnGruposComponent, CarrilDirective, ComoSeHaceComponent, MostrarMasComponent, ReglasComponent, ConMillaresPipe, UnidadPipe],
  host: { class: 'block' },
  template: `
        <section>
            <!-- La vista del registro: búsqueda, materias y actor. La materia
                 de cada acta la da su tipo, y el servicio la sirve con ella. -->
            <div data-vista class="vista">
              <app-buscador class="max-w-formulario" idCampo="buscar-actas" rotulo="Buscar en el registro por persona, casa, acto o identificador"
                [consulta]="buscaActa()" (consultaChange)="buscaActa.set($event); limiteActas.set(TRAMO)" [resultado]="resultado()" [estorbo]="estorbo()"
                [otraParte]="sinLosFiltros()" (aOtraParte)="quitarLosFiltros()" />
              <!-- «aria-pressed»: el relleno no llega al lector de pantalla. -->
              <div role="group" aria-labelledby="actas-por-materia" class="flex flex-wrap items-center gap-1.5">
                <span id="actas-por-materia" class="mr-1 text-micro font-semibold text-texto-suave">Actas por materia</span>
                @for (t of tiposDeActa(); track t.tipo) {
                  <button type="button" (click)="alternarTipo(t.tipo)" class="filtro" [attr.aria-pressed]="tipoActivo() === t.tipo">
                    {{ t.tipo }} <span class="ml-1 tabular-nums">{{ t.n | conMillares }}</span>
                  </button>
                }
              </div>

              @if (filtroActas(); as f) {
              <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span class="text-micro font-semibold text-texto-suave">Actos de</span>
                <!-- La cuenta, junto al nombre: en el teléfono, el punto no
                     abre renglón. -->
                <span class="text-pequeno"><span class="font-semibold text-texto">{{ f }}</span><span class="text-texto-suave"> · {{ actasFiltradas().length | conMillares }} de {{ registro().length | conMillares }}</span></span>
                <button type="button" data-no-imprimir (click)="quitarFiltroActor()"
                  zvBoton="secundario" [tamano]="36">
                  Ver el registro entero
                </button>
              </div>
              }
            </div>

            <div class="marco-tabla tabla-en-fichas" appCarril>
                <table role="table" aria-label="Registro administrativo">
                <thead role="rowgroup">
                    <tr role="row" class="fila-cabecera">
                        <!-- Cada cabecera lleva debajo, sin verse, lo más
                             ancho de su columna («medidas»); fecha y hora
                             miden siempre igual. -->
                        <th role="columnheader" aria-label="Identificador" data-pista="Identificador" class="pista celda-cabecera text-center">ID@if (medidas(); as m) {<div class="medida" aria-hidden="true"><span zvFicha="orden">{{ m.n }}</span></div>}</th>
                        <!-- Con su huso, de una pieza si la tabla tiene sitio
                             («con-huso», styles.css). -->
                        <th role="columnheader" class="celda-cabecera text-center con-huso">Fecha (UTC)</th>
                        <th role="columnheader" class="celda-cabecera text-center con-huso">Hora (UTC)</th>
                        <th role="columnheader" class="celda-cabecera">Actor@if (medidas(); as m) {<div class="medida" aria-hidden="true">@for (acta of m.actores; track $index) {<div><ng-container *ngTemplateOutlet="actor; context: { $implicit: acta, pulsable: false }" /></div>}</div>}</th>
                        <th role="columnheader" class="celda-cabecera">Acción@if (medidas(); as m) {<div class="medida" aria-hidden="true">@for (acta of m.acciones; track $index) {<div><ng-container *ngTemplateOutlet="accion; context: { $implicit: acta.accion }" /></div>}</div>}</th>
                    </tr>
                </thead>
                <tbody role="rowgroup" class="filas-separadas">
                    @for (acta of actasPintadas(); track acta.n) {
                    <tr role="row" class="fila-cuerpo" [attr.data-acta]="acta.n" [class]="esMia(acta) ? FILA_PROPIA : ''">
                        <td role="rowheader" class="text-center">
                            <span zvFicha="orden">{{ acta.n }}</span>
                        </td>
                        <td role="cell" data-en-linea class="text-center text-texto-suave tabular-nums text-micro">
                            {{ acta.fecha }}
                        </td>
                        <!-- En la ficha, con su huso detrás, como en el libro. -->
                        <td role="cell" data-en-linea data-huso="UTC" class="text-center text-texto-suave tabular-nums text-micro">{{ acta.hora }}</td>
                        <!-- El actor filtra sus actos; los de quien mira van
                             marcados. Nombre y marca van de una pieza hasta su
                             tope; si no caben, se parten entre palabras con la
                             marca tras la última. -->
                        <td role="cell" data-en-linea>
                            <ng-container *ngTemplateOutlet="actor; context: { $implicit: acta, pulsable: true }" />
                        </td>
                        <td role="cell" class="text-texto-suave"><ng-container *ngTemplateOutlet="accion; context: { $implicit: acta.accion }" /></td>
                    </tr>
                    } @empty {
                    <tr role="row">
                        <td role="cell" colspan="5" data-sin-filas><p class="ancho-del-carril">{{ sinActas() }}</p></td>
                    </tr>
                    }
                </tbody>
                </table>
            </div>

            <!-- La acción de un acta, también para medir su columna. Cada huella
                 que lleva (la de la semilla, las que cita un olvido) va en
                 grupos de ocho, que parten renglón entre ellos: de una pieza,
                 sacaría la tabla de lado. Se copia entera y, si cabe, baja
                 entera, con los signos que la cierran. -->
            <ng-template #accion let-texto>
                @for (t of trozos(texto); track $index) {@if ($odd) {<span class="inline-block"><app-en-grupos class="sello" [texto]="t.slice(0, 64)" />{{ t.slice(64) }}</span>} @else {<app-marcado [texto]="t" [terminos]="terminos()" />}}
            </ng-template>

            <!-- El actor de un acta, también para medir su columna. -->
            <ng-template #actor let-acta let-pulsable="pulsable">
                <span class="de-una-pieza">@if (pulsable) {<button type="button" (click)="filtrarPorActor(acta.actor)" [attr.aria-pressed]="filtroActas() === acta.actor" [attr.aria-label]="acta.actor + ': ver sus actos'"
                  class="enlace diana text-texto font-normal decoration-borde-control decoration-dotted"><app-marcado [texto]="acta.actor" [terminos]="terminos()" /></button>} @else {<span class="enlace text-texto font-normal decoration-borde-control decoration-dotted"><app-marcado [texto]="acta.actor" [terminos]="terminos()" /></span>}@if (esMia(acta)) { <app-marca-propia /> }</span>
            </ng-template>

            @if (hayMasActas()) {
            <div class="mt-4 text-center">
                <button type="button" (click)="verMasActas()"
                    zvBoton="secundario">
                    <app-mostrar-mas [van]="actasVisibles().length" [total]="actasFiltradas().length" />
                </button>
            </div>
            }

            <!-- El sello y, al pie, lo que se comprueba con el archivo: que
                 cada hoja salga de su acta, que la cadena no se rompa y que
                 los sellos de la congelación y del cierre sigan en ella; y,
                 a quien lo tiene, que pase por su testigo. -->
            <app-huella [sellado]="servicio.sellado('administracion')" consultable [datos]="[resumen()]">
                <app-reglas data-reglas-del-registro [reglas]="comprobacion().reglas" />
            </app-huella>

            <!-- Los sellos del registro, como el de la congelación en
                 Contribuciones: tras las actas, con su rótulo. -->
            @for (s of comprobacion().sellos; track s.cuando) {
            <p data-sello-del-registro class="mt-3 text-micro text-texto-suave sello"><span class="font-sans font-medium">Sellado {{ s.cuando }}, con {{ s.sello.actas | unidad:'acta':'actas' }}. Eslabón de la última: </span><app-en-grupos class="inline-block" [texto]="s.sello.eslabon" /></p>
            }
            <!-- Y el testigo que anotó este dispositivo («TestigoDelRegistro»),
                 solo a quien lo tiene: dice qué guardó y si el registro
                 publicado sigue como lo anotó, con las palabras de la regla
                 de Transparencia y del verificador, y si no sigue, qué hacer
                 con ello. -->
            @if (comprobacion().testigo; as t) {
            <p data-mi-testigo-del-registro class="mt-3 max-w-lectura text-pequeno" [class]="t.pasa ? 'text-texto-suave' : 'font-semibold text-peligro'">Tu testigo del registro: {{ t.cuantas }}, como las vio este dispositivo al firmar tú un acta, al abrirse la Votación o al concluir.@if (t.pasa) { El registro publicado sigue igual que lo anotó tu dispositivo.} @else { El registro publicado ya no sigue como lo anotó tu dispositivo: se cambió algo de antes. Tus comprobantes lo prueban: descárgalos en Comparaciones y reclámalo ante quien dice <a routerLink="/ayuda" fragment="recurso" class="enlace">A quién acudir</a>, en el Centro de ayuda.}</p>
            }

            <!-- Lo que explica el registro, al pie y tras sus actas. -->
            <app-como-se-hace>
                <p class="max-w-lectura">
                    La transparencia alcanza también a quienes administran el proceso: cada cotejo, nombramiento, cambio de configuración o acceso a distancia queda registrado con su actor y su fecha. Ese actor lo anota el servicio: es una atribución, no una firma de la persona. Los códigos personales no se registran, solo su emisión: son secretos entre quien coteja y quien los recibe.
                </p>
                <p class="max-w-lectura">
                    El registro es de la casa. Un comicio convocado después nace con las actas que la casa firmó hasta entonces, como las altas, las emisiones de código y las activaciones de su censo, y tras ellas van las suyas. Así se comprueba con sus propios documentos de dónde sale cada persona de su censo.
                </p>
                <p class="max-w-lectura">
                    Al buscar o acotar por materia, cada acta conserva su número del registro. En el documento, un nombre que empiece por «=», «+», «-», «@» o un apóstrofo lleva delante un apóstrofo que lo desarma en una hoja de cálculo.
                </p>
                <p class="max-w-lectura">
                    <strong class="text-texto">Y cada acta encadena las anteriores.</strong>
                    El documento da de cada una su sal, de 32 dígitos al azar, su hoja y su eslabón. La hoja es el SHA-256 de la sal, dos puntos y la fila como se publica, sin su ID ni lo que la encadena.
                </p>
                <p class="max-w-lectura">
                    El eslabón es el SHA-256 del eslabón anterior, dos puntos y la hoja. Para la primera acta, el eslabón anterior es el texto vacío.
                </p>
                <p class="max-w-lectura">
                    Quien anote el último eslabón comprueba después con él todo lo que había. El dispositivo de cada cual lo anota por sí solo, como su testigo del registro, cuando firma un acta y cuando, con su sesión abierta, se abre o se cierra la Votación.
                </p>
                <p class="max-w-lectura">
                    El servicio sella también el registro al abrirse la Votación y al concluir. La cabecera del libro de Comparaciones repite los dos sellos, que se comparan con este documento en su sello y en Comparaciones.
                </p>
                <p class="max-w-lectura">
                    Un derecho al olvido que tacha un nombre en un acta le deja la hoja que tenía y le da otra sal. Así, la cadena sigue entera, y la hoja no confirma a quien adivine el nombre.
                </p>
                <p class="max-w-lectura">
                    Esa acta lleva «Identidad olvidada» donde estaba el nombre, y la del olvido, que va después, la cita por su número: «cambia el acta 7 (queda con la huella …)». Esa huella es la hoja que da con su sal nueva: si alguien reescribiera el acta después, ya no la daría. Quien guardó el registro de antes confirma si el olvido solo cambió el nombre.
                </p>
            </app-como-se-hace>
        </section>
  `
})
export class AdministracionComponent {
  servicio = inject(PolivozService);

  // Las actas del archivo que se ofrece descargar, y lo que se comprueba con
  // él: las hojas, la cadena, los sellos y el testigo de quien mira.
  private readonly comprobaciones = inject(ComprobacionesPublicadas);
  readonly registro = this.comprobaciones.actas;
  readonly comprobacion = this.comprobaciones.delRegistro;

  readonly resumen = computed(() => unidad(this.registro().length, 'acta', 'actas'));

  readonly buscaActa = signal('');
  readonly filtroActas = signal<string | null>(null);   // actor
  readonly tipoActivo = signal<MateriaDeActa | null>(null);
  // Las actas, por tramos y filtrables desde su fila por quien las firma, como
  // el libro de Comparaciones, pero por su `data-acta` (`ListaPorTramos`).
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly porTramos = new ListaPorTramos(() => this.actasFiltradas(), a => String(a.n),
    () => this.raiz.nativeElement.querySelector<HTMLElement>('table') ?? undefined, 'acta');
  protected readonly TRAMO = ListaPorTramos.TRAMO;
  readonly limiteActas = this.porTramos.limite;
  readonly actasVisibles = this.porTramos.visibles;
  readonly actasPintadas = this.porTramos.pintadas;
  readonly hayMasActas = this.porTramos.hayMas;

  // Con «atrás», «adelante» o al recargar vuelve como se dejó, igual que sus
  // vecinas de Transparencia (`Historial`): la búsqueda, la materia, quién
  // firma y el tramo, para que el sitio guardado caiga en las mismas actas.
  private readonly dejado = inject(Historial).retratarse(
    () => ({ busqueda: this.buscaActa(), actor: this.filtroActas(), materia: this.tipoActivo(), tramo: this.limiteActas() }),
    inject(DestroyRef));
  constructor() {
    const busqueda = delRetrato(this.dejado, 'busqueda', esBusqueda);
    if (busqueda !== undefined) this.buscaActa.set(busqueda);
    // Quien firmaba, si aún firma alguna: un olvido pudo tachar su nombre.
    const actor = delRetrato(this.dejado, 'actor', esActor);
    if (actor && this.registro().some(a => a.actor === actor)) this.filtroActas.set(actor);
    // Y la materia, si el registro aún tiene actas de ella: al volver con otro
    // comicio activo puede no tenerlas, y el filtro quedaría puesto sin su
    // botón, que solo se pinta para las presentes (`tiposDeActa`).
    const materia = delRetrato(this.dejado, 'materia', (v): v is MateriaDeActa | null => v === null || esMateria(v));
    if (materia && this.tiposDeActa().some(t => t.tipo === materia)) this.tipoActivo.set(materia);
    const tramo = delRetrato(this.dejado, 'tramo', esTramo);
    if (tramo) this.limiteActas.set(tramo);
  }

  // Quitar el filtro retira el botón con el foco: el foco vuelve al nombre que
  // lo pidió, con su tramo a la vista, o, si ya no está, a la tabla.
  quitarFiltroActor() {
    this.porTramos.quitarFiltroDesdeLaFila(() => this.filtroActas.set(null), () => enfocarTabla(this.raiz.nativeElement));
  }

  // Pulsar a alguien filtra sus actas, y volver a pulsarlo lo deshace. Su fila
  // sigue a la vista con el foco: el acta pulsada podría quedar fuera del
  // primer tramo de la lista filtrada, de sesenta filas (`TRAMO`), y el foco
  // caería al principio de la página.
  filtrarPorActor(actor: string) {
    this.porTramos.filtrarDesdeLaFila(() => this.filtroActas.set(this.filtroActas() === actor ? null : actor));
  }

  verMasActas() { this.porTramos.verMas(); }

  alternarTipo(t: MateriaDeActa) {
    this.limiteActas.set(this.TRAMO);
    this.tipoActivo.set(this.tipoActivo() === t ? null : t);
  }

  // Solo las materias presentes en el registro, con su cuenta.
  readonly tiposDeActa = computed(() => {
    const cuenta = new Map<MateriaDeActa, number>();
    for (const a of this.registro()) {
      cuenta.set(a.materia, (cuenta.get(a.materia) ?? 0) + 1);
    }
    return MATERIAS_DE_ACTA.filter(t => cuenta.has(t)).map(t => ({ tipo: t, n: cuenta.get(t)! }));
  });

  readonly terminos = computed(() => terminosDe(this.buscaActa()), { equal: mismosTerminos });
  // Si un acta responde a unos términos, sin los filtros y con ellos. Lo usan,
  // como en Permisos, la lista, la palabra que la vacía (`estorbo`) y lo que
  // saldría sin los filtros (`sinLosFiltros`): con dos copias, si cambiaran los
  // campos de una, la otra señalaría una palabra que no estorba.
  private readonly coinciden = (terminos: readonly string[], a: ActaPintada): boolean =>
    coincide(terminos, [a.actor, a.accion], a.n);
  private readonly responde = (terminos: readonly string[], a: ActaPintada): boolean => {
    const actor = this.filtroActas();
    const tipo = this.tipoActivo();
    return (!actor || a.actor === actor) && (!tipo || a.materia === tipo) && this.coinciden(terminos, a);
  };
  readonly actasFiltradas = computed(() => {
    const terminos = this.terminos();
    return this.registro().filter(a => this.responde(terminos, a));
  });
  readonly estorbo = computed(() => estorbo(this.registro(), this.terminos(), this.responde));

  // Por qué no sale ningún acta: lo buscado, dicho con dónde se buscó (en el
  // registro o entre lo que dejan ver los filtros) o, sin búsqueda, los dos
  // filtros, si no comparten ningún acta (una persona sin actos en esa
  // materia).
  readonly sinActas = computed(() => {
    const actor = this.filtroActas();
    const tipo = this.tipoActivo();
    if (this.terminos().length) return noSale(this.buscaActa(), actor || tipo ? 'entre las actas filtradas' : 'en el registro');
    return actor && tipo ? `${actor} no tiene actos en ${tipo}.` : 'Aún no hay actas.';
  });

  // Si con los filtros no sale ningún acta y sin ellos sí, el buscador lo dice
  // y ofrece quitarlos, sin tocar lo buscado.
  readonly sinLosFiltros = computed(() => sinLosFiltros((this.filtroActas() ? 1 : 0) + (this.tipoActivo() ? 1 : 0),
    this.actasFiltradas().length, this.registro(), this.terminos(), this.coinciden));
  quitarLosFiltros() {
    this.porTramos.olvidarElOrigen();
    this.filtroActas.set(null);
    this.tipoActivo.set(null);
    this.limiteActas.set(this.TRAMO);
  }


  // Lo más ancho de cada columna en todo lo que responde, pintado o no: la
  // tabla reparte el ancho por lo que lleva, y sin ello movería de lado sus
  // columnas a cada tramo, hasta 140 px al deshacer un filtro desde un acta
  // lejana. El mayor número, de cifras de ancho fijo; los actores más largos,
  // con su marca, que la ficha corta en su tope; y las acciones más largas y
  // de palabra más larga (`masAnchas`).
  readonly medidas = computed(() => {
    const actas = this.actasFiltradas();
    return {
      n: actas.reduce((m, a) => Math.max(m, a.n), 0),
      actores: masAnchas(actas, a => a.actor.length + (this.esMia(a) ? 3 : 0)),
      acciones: masAnchas(actas, a => a.accion.length, a => palabraMasLarga(a.accion.replace(HUELLA, h => h.replace(/.{8}/g, '$& '))))
    };
  });

  // Lo que separa las horas del registro, en UTC, de la del comicio, medido en
  // las de sus actas (`horasEnUTC`): el registro lleva las de la casa desde su
  // despliegue, y puede cruzar cambios de hora que el calendario del comicio
  // no cruza. Aparte, para no medirlo a cada tecla.
  private readonly enUTC = computed(() => horasEnUTC(this.servicio.calendario(), this.servicio.registro().map(a => a.fechada)));

  // Cuántas responden a los filtros, o cuántas hay sin ellos, y lo que separa
  // sus horas de la del comicio (`enUTC`). El total lo da también el sello,
  // pero al quitar un filtro es esta región la que habla. No dice cuántas se
  // ven: el botón de los tramos ya cuenta las visibles.
  readonly resultado = computed(() => {
    const quedan = this.actasFiltradas().length;
    const acotado = !!this.buscaActa().trim() || !!this.tipoActivo() || !!this.filtroActas();
    return (acotado ? `Responde${quedan === 1 ? '' : 'n'} ${conMillares(quedan)} de ${this.resumen()}.` : `${this.resumen()} en el registro.`) + this.enUTC();
  });

  // Una acción, partida por sus huellas: los trozos impares lo son.
  trozos(texto: string): string[] { return texto.split(HUELLA); }

  readonly FILA_PROPIA = FILA_PROPIA;
  esMia(acta: { actor: string }): boolean {
    return this.servicio.haySesion() && acta.actor === this.servicio.miNombre();
  }
}
