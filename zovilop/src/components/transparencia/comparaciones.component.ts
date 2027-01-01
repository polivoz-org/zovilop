// El libro de Comparaciones. Cada voto deja dos filas en él («A vs. B» y
// «Gana X»), unidas por el par; el documento y su huella las conservan así, y
// aquí se leen juntas. Filtros y tramos acotan la lectura, no el documento,
// que se descarga entero y en su orden.
//
// Lo que la pantalla enseña del libro sale del archivo que ofrece descargar
// (`libro-publicado.ts`): sus filas, los votos de quien mira, el recuento de
// las reglas y la semilla; y el sello, del mismo documento con su huella. Con
// una respuesta del servicio para la tabla y otra para el archivo, quien
// comprobara sus votos en la pantalla y anotara la huella daría por bueno un
// documento que no ha leído.

import { Component, DestroyRef, ElementRef, Injector, afterNextRender, inject, computed, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Historial, delRetrato, esTramo } from '../ui/historial';
import { FichaDirective } from '../ui/ficha.directive';
import { BotonDirective } from '../ui/boton.directive';
import { IconoComponent } from '../ui/icono.component';
import { ReglasComponent } from './reglas.component';
import { citaCorta, enumeracion } from '../../services/nucleo';
import { conMillares, unidad } from '../../services/cifras';
import { desgloseDelLibro } from '../../services/cabecera';
import { cuentaDelLibro } from '../../services/reglas';
import { TEXTO_RETIRADO } from '../../services/tipos';
import { PolivozService } from '../../services/polivoz.service';
import { duelosDelLibro } from './libro-publicado';
import type { DueloPublicado } from './libro-publicado';
import { HuellaComponent } from '../ui/huella.component';
import { EnGruposComponent } from '../ui/en-grupos.component';
import { CartelComponent } from '../ui/cartel.component';
import { MuestraComponent } from './muestra.component';
import { TablaComparacionesComponent, medidasDelLibro } from './tabla-comparaciones.component';
import { enfocador, enfocarTabla } from '../ui/foco';
import { asoma } from '../ui/vista';
import { Aviso, AvisoComponent } from '../ui/aviso.component';
import { cuantasSeVen, recuentoPorTramos } from '../ui/tramos';
import { horasEnUTC } from './horas-en-utc';
import { LibroPorTramos, type FiltroDelLibro } from './libro-por-tramos';
import { ComoSeHaceComponent } from '../ui/como-se-hace.component';
import { MisComprobantesComponent } from '../ui/mis-comprobantes.component';
import { MostrarMasComponent } from '../ui/mostrar-mas.component';
import { ConMillaresPipe } from '../ui/con-millares.pipe';
import { UnidadPipe } from '../ui/unidad.pipe';
import { objeto } from '../../services/sesion';
import { ComprobacionesPublicadas, enFrase } from './comprobaciones';
import { EN_EL_REPOSITORIO } from '../ui/en-el-repositorio';

// El filtro del libro (por una contribución o por un votante, por su número
// del censo), con la etiqueta que pinta su barra.
type FiltroRotulado = FiltroDelLibro & { etiqueta: string };
const esFiltroDelLibro = (v: unknown): v is FiltroRotulado | null => {
  if (v === null) return true;
  if (!objeto(v)) return false;
  const { tipo, valor, etiqueta } = v;
  return (tipo === 'contribucion' || tipo === 'votante') && typeof valor === 'string' && typeof etiqueta === 'string';
};

// Lo que se cuenta aparte de los votos, si lo hay: los duelos sin votar y los
// anulados.
const aparteDeLosVotos = (sinVotar: number, anuladas = 0) => [
  sinVotar ? unidad(sinVotar, 'emparejamiento propuesto sin votar', 'emparejamientos propuestos sin votar') : '',
  anuladas ? unidad(anuladas, 'duelo anulado por derecho al olvido', 'duelos anulados por derecho al olvido') : ''];

@Component({
  selector: 'app-comparaciones',
  imports: [RouterLink, FichaDirective, BotonDirective, IconoComponent, HuellaComponent, EnGruposComponent, CartelComponent, MuestraComponent, TablaComparacionesComponent, ComoSeHaceComponent, MostrarMasComponent, MisComprobantesComponent, ConMillaresPipe, UnidadPipe, ReglasComponent, AvisoComponent],
  host: { class: 'block' },
  template: `
        <section>

            @if (!servicio.resultadosPublicos()) {
            @if (servicio.documentosCaducados()) {
            <app-cartel sinAccion [titulo]="servicio.avisoDeOlvido().titulo">
                <app-icono icono nombre="candado" />
                {{ servicio.avisoDeOlvido().texto }}
                <!-- Los comprobantes, también ahora: el registro se sigue
                     publicando, y si ya no es como lo anotó este dispositivo,
                     manda a descargarlos aquí. -->
                <app-mis-comprobantes nota clase="mt-4" />
            </app-cartel>
            } @else {
            <app-cartel sinAccion titulo="El libro de Comparaciones aún no se ha publicado">
                <app-icono icono nombre="candado" />
                Se publicará el {{ servicio.momentoDelHito('finVotacion') }}, al cerrarse la votación.
                Cada voto queda registrado con su autoría y su hora exacta, pero todos se publican al final: conocer los ajenos a mitad de proceso influiría en quienes aún no han votado.
                <!-- El compromiso de la semilla, como el de la congelación en
                     Contribuciones: baja entero de renglón si no cabe tras el
                     rótulo. -->
                <div nota>
                    <p class="mt-4 text-pequeno text-texto-suave max-w-lectura">Con el libro, se publicará la semilla del sorteo, secreta hasta entonces para que nadie calcule qué pareja le saldrá. Su huella quedó escrita en el registro administrativo al convocarse el comicio, para que nadie pueda cambiarla después.</p>
                    <p class="mt-3 text-micro text-texto-suave sello"><span class="font-sans font-medium">Huella SHA-256 de la semilla del sorteo: </span><app-en-grupos class="inline-block" [texto]="servicio.huellaSemilla()" /></p>
                    <!-- Lo que ya guardó este dispositivo de quien mira, para
                         llevárselo antes de que se publique. -->
                    <app-mis-comprobantes clase="mt-4" />
                </div>
            </app-cartel>
            }

            <!-- Ejemplo plegado de la tabla por llegar, salvo si el documento
                 ya caducó. -->
            @if (!servicio.documentosCaducados()) {
            <app-muestra tabla="comparaciones" />
            }
            } @else {

            <!-- La vista del libro: lo que se ve y lo que se descarga, y el
                 filtro activo o, sin él, el atajo a los votos propios, que no
                 se imprime. -->
            <div data-vista class="vista">
              <!-- Que la descarga va entera lo dice el sello. -->
              <p role="status" class="text-pequeno text-texto-suave">{{ resultado() }}</p>
              @if (!filtro() && sinDuelos(); as id) {
                <!-- Una fila anulada por derecho al olvido ya no nombra a sus
                     contendientes: si el libro tiene alguna, puede que los
                     duelos de esta fueran esos, y no se afirma que el sorteo
                     no la sacara. Con las palabras de su sala de publicación. -->
                @if (cadena().anonimizadas) {
                  <p data-sin-duelos class="text-pequeno text-texto">La contribución {{ id }} no aparece en ningún duelo: o el sorteo no la sacó en ninguno, o quien la juzgó ejerció después su derecho al olvido. La fila anulada ya no nombra a sus contendientes.</p>
                } @else {
                  <p data-sin-duelos class="text-pequeno text-texto">La contribución {{ id }} no aparece en ningún duelo: el sorteo no la sacó en ninguno.</p>
                }
              }
              @if (filtro(); as f) {
              <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <span class="text-micro font-semibold text-texto-suave">
                      {{ f.tipo === 'contribucion' ? 'Contribución' : (filtroPropio() ? 'Tus votos' : 'Votante') }}
                  </span>
                  <span [zvFicha]="f.tipo === 'contribucion' ? 'contribucion' : 'persona'">{{ f.etiqueta }}</span>
                  <span class="text-pequeno text-texto">{{ resumenFiltro() }}</span>
                  <!-- De una contribución se lee su texto, debajo. De un
                       votante, quién es lo dice el censo: el enlace lleva a su
                       fila, como la firma de las otras dos tablas. -->
                  @if (f.tipo === 'votante' && !filtroPropio()) {
                  <a data-quien-es data-no-imprimir routerLink="/auditoria" [queryParams]="{ censo: f.valor }" fragment="participantes"
                      class="enlace diana text-pequeno font-semibold text-texto">Ver quién es<span class="sr-only"> el {{ f.etiqueta }}, en el censo</span></a>
                  }
                  <button type="button" data-ver-libro data-no-imprimir (click)="quitarFiltro()"
                      zvBoton="secundario" [tamano]="36">
                      Ver el libro entero
                  </button>
                  @if (textoFiltrado(); as texto) {
                    <p data-texto-filtrado class="basis-full text-pequeno font-serif italic text-texto-suave wrap-anywhere">«{{ texto }}»</p>
                  }
              </div>
              } @else if (misVotos(); as mios) {
              <div data-no-imprimir class="text-pequeno text-texto">
                  En este libro figuras por tu número del censo,
                  <span class="whitespace-nowrap"><span zvFicha="persona" propia>{{ miNumero() }}</span>:</span>&ngsp;<button type="button" data-ver-mis-votos (click)="verMisVotos()"
                      class="enlace diana font-semibold text-texto">Ver solo {{ mios === 1 ? 'mi voto' : 'mis ' + mios + ' votos' }}</button>
              </div>
              }
            </div>

            <!-- Lo que se ve tras pulsar un distintivo, si su barra ha quedado
                 fuera de la vista («decirElFiltro»). -->
            <app-aviso [texto]="aviso.texto()" />

            <!-- Un duelo por fila, con la misma tabla que el ejemplo
                 plegado. -->
            <app-tabla-comparaciones [filas]="filasVisibles()" [medidas]="medidas()" [filtro]="filtro()"
                vacio="En este comicio, no se emitió ningún voto."
                (filtrarContribucion)="filtrarPorContribucion($event); decirElFiltro()"
                (filtrarVotante)="filtrarPorVotante($event); decirElFiltro()" />

            @if (hayMas()) {
            <!-- Por tramos, con la cuenta: un recorte callado parecería el
                 total. -->
            <div class="mt-4 text-center">
                <button type="button" (click)="verMas()"
                    zvBoton="secundario">
                    <app-mostrar-mas [van]="comparacionesVisibles().length" [total]="comparacionesFiltradas().length" />
                </button>
            </div>
            }

            <!-- El sello, tras la tabla, y al pie, las reglas recontadas
                 sobre el documento descargable («ComprobacionesPublicadas»);
                 y, a quien votó en este dispositivo, si el libro lleva su
                 acuse. En el teléfono, las que se cumplen se pliegan tras un
                 botón que las cuenta, para que el sello no crezca con cada
                 regla; las que fallan, siempre a la vista. En papel, las que
                 se cumplen van contadas en una línea, por lo mismo. -->
            <app-huella [sellado]="servicio.sellado('comparaciones')" consultable [datos]="resumen()">
                <span class="font-semibold text-texto">{{ cuentaDelLibro() }}</span>
                @if (enVerde(); as enVerde) {
                <button type="button" data-plegar-reglas data-no-imprimir class="desplegable-nota sm:hidden max-w-full wrap-anywhere"
                  [attr.aria-expanded]="verReglas()" aria-controls="reglas-del-libro" (click)="verReglas.set(!verReglas())">
                    <app-icono nombre="angulo-derecha" [tamano]="16" [clase]="verReglas() ? 'shrink-0 rotate-90 giro' : 'shrink-0 giro'" />
                    {{ enVerde | unidad: 'regla cumplida' : 'reglas cumplidas' }}
                </button>
                <span data-reglas-en-papel class="hidden print:inline"><span class="icono-delante gap-1.5 text-exito">
                    <app-icono nombre="visto" [tamano]="14" clase="shrink-0" />
                    {{ enVerde | unidad: 'regla recontada y cumplida' : 'reglas recontadas y cumplidas' }}
                </span></span>
                }
                <span id="reglas-del-libro" class="contents">
                    <app-reglas [reglas]="reglas()" [plegables]="true" [abiertas]="verReglas()" />
                </span>
            </app-huella>

            <!-- Lo que guardó este dispositivo de quien mira, con lo que las
                 reglas de arriba comprueban de ello, para llevárselo: es
                 dato que se compara, no método, y va a la vista. -->
            <app-mis-comprobantes clase="mt-6" />

            <!-- Que la huella publicada ya no coincide es un dato que se
                 compara, no método: va a la vista, al pie de la tabla, en el
                 color del aviso y sin caja, como en los otros tres
                 documentos. El sello da las dos; aquí, el porqué. -->
            @if (servicio.sellado('comparaciones').alterado) {
            @if (cambios().length) {
            <div data-huella-cambiada class="mt-3 max-w-lectura space-y-2 text-pequeno text-aviso">
                <p>
                    <strong class="font-semibold">Este archivo ya no da la huella publicada, pero la lleva en su cabecera.</strong>
                    Esto ha cambiado desde que el libro se publicó:
                </p>
                <ul class="list-disc pl-5 space-y-1.5">
                    @for (cambio of cambios(); track cambio) {
                    <li>{{ cambio }}</li>
                    }
                </ul>
                <p>
                    Aquella huella se conserva en el sello para que quien la anotara pueda reconocerla.
                    @if (soloNombres()) { Con los nombres de entonces, el libro la da: no ha cambiado nada más. } @else { El rastro de un olvido no descarta una manipulación que lo imite: quien guardó el libro de entonces puede compararlo con este. }
                </p>
            </div>
            } @else {
            <!-- Que el archivo lleve dentro la huella anterior es consecuencia,
                 no causa: sin filas anuladas ni nombres cambiados, nada
                 explica el cambio. -->
            <p data-huella-cambiada data-sin-explicacion class="mt-3 max-w-lectura text-pequeno text-peligro">
                <strong class="font-semibold">El libro ha cambiado desde que se publicó, y nada de lo que consta lo explica:
                ni filas anuladas por un derecho al olvido ni un cambio de nombre.</strong> La huella publicada, que este archivo lleva ahora dentro, sigue acreditando el que salió al cerrarse la votación, y quien la anotó puede reclamarlo ante quien dice <a routerLink="/ayuda" fragment="recurso" class="enlace">A quién acudir</a>, en el Centro de ayuda.
            </p>
            }
            }

            <!-- Al pie, qué hay en el libro, su cadena, el sorteo y sus
                 pesos. La huella del archivo acredita lo publicado al cierre;
                 la cadena y los acuses, lo que había al votar. -->
            <app-como-se-hace>
                @let c = cadena();
                @if (c.filas > 0) {
                <p class="max-w-lectura">
                    <strong class="text-texto">Qué hay en el libro.</strong>
                    Hay {{ c.filas | unidad:'acción ordenada':'acciones ordenadas' }} cronológicamente, con su ordinal: {{ desgloseDelLibro(c) }}.
                    @if (c.sinVotar > 0) {
                    {{ c.sinVotar === 1 ? 'Un emparejamiento quedó sin votar: consta igual, porque se enseñó' : (c.sinVotar | conMillares) + ' de esos emparejamientos quedaron sin votar: constan igual, porque se enseñaron' }}.
                    }
                </p>
                }
                <p class="max-w-lectura">
                    El documento lleva una fila por acto, con su hora: el emparejamiento al proponerse y el voto al emitirse. Esta tabla los junta, con la hora del emparejamiento, así que salta números. Quién votó lo anota el servicio: es una atribución, no una firma de la persona.
                </p>
                @if (c.filas > 0) {
                <p class="max-w-lectura">
                    <strong class="text-texto">Y cada fila encadena las anteriores.</strong>
                    Su hoja es el SHA-256 de su sal, 128 bits al azar, su acción y su par. Su eslabón es el SHA-256 del eslabón anterior, su fecha, su hora, su votante y su hoja, y el primero sale de la huella de la lista congelada.
                </p>
                <p class="max-w-lectura">
                    Al votar, el dispositivo de cada votante guardó el eslabón de su voto, su acuse. Si alguien tocara después cualquier fila de antes, aunque rehiciera la cadena entera, ese acuse ya no estaría en el libro. La huella del archivo acredita lo que se publicó al cierre, y los acuses, lo que había cuando cada cual votó.
                </p>
                <!-- Lo que guardó este dispositivo, si guardó algo: el acuse,
                     el testigo y los justificantes, cada uno en su párrafo y
                     solo a quien lo tiene. Si alguno no cuadra, qué hacer:
                     es la prueba más fuerte que tiene quien votó. -->
                @if (acuse(); as a) {
                <p data-mi-acuse class="max-w-lectura" [class]="a.esta ? '' : 'font-semibold text-peligro'">@if (a.esta) {El acuse de tu último voto, el de la fila {{ a.fila }}, está en el libro.} @else {El acuse de tu último voto no está en el libro: la fila {{ a.fila }} no lleva el eslabón que guardó este dispositivo al votar, así que lo publicado no es lo que había entonces.}</p>
                }
                @if (testigo(); as t) {
                <p data-mi-testigo class="max-w-lectura" [class]="t.esta ? '' : 'font-semibold text-peligro'">Al cerrarse la votación, este dispositivo anotó cómo acababa el libro, su testigo del cierre: {{ t.filas | unidad:'fila':'filas' }}@if (t.esta) {, y así acaba el libro publicado.} @else {. El libro publicado ya no acaba así, así que se añadió o se cambió algo después.}</p>
                }
                @if (justificantes(); as j) {
                <p data-mis-filas class="max-w-lectura" [class]="j.cuadra ? '' : 'font-semibold text-peligro'">Este dispositivo guardó también el justificante de cada duelo y voto tuyo, con lo que viste en él.@if (j.cuadra) { El libro te atribuye {{ j.vistas === 1 ? 'la fila' : 'las ' + j.vistas + ' filas' }} que viste@if (j.previas) {, más {{ j.previas }} de antes,} y ninguna más.} @else {@if (j.deMas) { El libro te atribuye {{ j.deMas | unidad:'fila':'filas' }} que no viste: un duelo que no se te sirvió o un voto que no emitiste.}@if (j.tocadas) { {{ j.tocadas === 1 ? 'Una fila de las que viste ya no está como la viste' : j.tocadas + ' filas de las que viste ya no están como las viste' }}.}}</p>
                }
                @if (acuse()?.esta === false || testigo()?.esta === false || justificantes()?.cuadra === false) {
                <p data-reclamar class="max-w-lectura font-semibold text-peligro">Tus comprobantes lo prueban: descárgalos y reclámalo ante quien dice <a routerLink="/ayuda" fragment="recurso" class="enlace">A quién acudir</a>, en el Centro de ayuda.</p>
                }
                @if (c.anonimizadas) {
                <p class="max-w-lectura">
                    Una fila anulada por derecho al olvido pierde su sal, para que nadie adivine lo que decía, y conserva su hoja, para que la cadena siga entera. Como esa hoja ya no se puede rehacer, la fila solo se da por buena si el registro administrativo anota después el olvido de su número del censo. Y ese olvido ha de anular todas las filas de ese número, no solo algunas.
                </p>
                }
                <p class="max-w-lectura">
                    <strong class="text-texto">Y el sorteo se puede rehacer</strong> con la semilla de este comicio, <span class="inline-block"><app-en-grupos class="sello" [texto]="semilla()" />.</span> Con ella, con este documento y con la lista de contribuciones publicada, cualquiera repite el reparto entero, hasta el lado en que salió cada una, y el número de cada contribución. El bombo de cada votante es esa lista en su orden, sin la contribución que firmó, y los pesos de cada bloque salen de los votos anteriores, que están aquí.
                </p>
                @if (c.anonimizadas) {
                <p class="max-w-lectura">
                    Las filas anuladas por derecho al olvido cuentan como lo que eran hasta la fila que dice su acta, en el registro administrativo. Desde la siguiente, la contribución de quien se fue sale del bombo, y dejan de pesar los votos que emitió, pero no los que otros dieron en duelos con ella. Qué ganó en cada voto anulado ya no consta: se prueban los dos sentidos, y vale el que reproduce el resto del libro.
                </p>
                }
                <p class="max-w-lectura">
                    Auditar no es solo comprobar que las cuentas cuadran: también es rehacer el sorteo. @if (sorteoSinDecidir()) {Esta página no ha podido, porque los sentidos posibles de los votos anulados son demasiados.} @else {El sello lo rehace con el código de esta aplicación.} El verificador, que se descarga en «Sin esta aplicación», lo {{ sorteoSinDecidir() ? 'intenta' : 'hace' }} sin ella, con los cinco documentos descargados<span data-no-imprimir>, como cuenta la <a [href]="EN_EL_REPOSITORIO.guia" target="_blank" rel="noopener" class="enlace">guía de <span class="whitespace-nowrap">auditoría<app-icono nombre="flecha-fuera" clase="flecha hacia-fuera inline w-4 h-4 ml-0.5 align-[-0.125em]" /></span><span class="sr-only"> (se abre en otra pestaña)</span></a></span>.
                </p>
                <p class="max-w-lectura">
                    <strong class="text-texto">Y ningún votante conocía la semilla mientras se votaba</strong>, porque se sacó al azar al convocarse el comicio y se guardó en secreto hasta el cierre. Así, ninguno pudo calcular de antemano qué pareja le saldría, ni rehacer el libro a medias para leer votos ajenos. Y cada votante sorteó con su propio flujo, el de su número del censo: lo que le salió no dependía de cuántos duelos ajenos se sirvieran antes que el suyo.
                </p>
                <p class="max-w-lectura">
                    La huella de la semilla, <span class="inline-block"><app-en-grupos class="sello" [texto]="libroLeido().huellaDeLaSemilla" />,</span> quedó escrita en el registro administrativo al convocarse el comicio, antes de que hubiera lista o votos. @switch (semillaAnteElRegistro()) {@case ('comprometida') {La semilla publicada la da: no se escogió después.} @case ('no-la-da') {<strong data-semilla-sin-compromiso class="text-peligro">La semilla publicada no la da: no es la que se comprometió.</strong>} @default {<strong data-semilla-sin-compromiso class="text-peligro">Pero el registro publicado no lo respalda: nada asegura que la semilla no se escogiera después.</strong>}}
                </p>
                @if (semillaAnteElRegistro() === 'sin-acta') {
                <p class="max-w-lectura text-peligro">
                    Ha de haber un acta, y solo una, que comprometa esa huella: la que cita el archivo. Ha de firmarla el servicio a esa hora y antes del inicio, junto a la del calendario y con su hoja.
                </p>
                }
                <p class="max-w-lectura">
                    La semilla, su huella y la cuenta de cada eslabón van también en las primeras líneas del archivo. Empiezan por «#»: si lo abres en una hoja de cálculo, sáltalas.
                </p>
                }
            </app-como-se-hace>
            }
        </section>
  `
})
export class ComparacionesComponent {
  // La guía de auditoría, que cuenta cómo se rehace fuera.
  readonly EN_EL_REPOSITORIO = EN_EL_REPOSITORIO;

  servicio = inject(PolivozService);
  private readonly comprobaciones = inject(ComprobacionesPublicadas);

  // Lo que dice el archivo que se ofrece descargar, leído en el navegador
  // (`leerLibro`, en `ComprobacionesPublicadas`). De aquí sale todo lo que la
  // pantalla enseña del libro.
  readonly libroLeido = this.comprobaciones.libroLeido;

  // Un duelo por fila, del archivo (`duelosDelLibro`). Quien votó va por el
  // número del censo que publica el libro, también si se fue.
  readonly comparacionesLeidas = computed<DueloPublicado[]>(() => duelosDelLibro(this.libroLeido().filas));

  // Lo que lleva el libro, para su sello, un dato por pieza. Duelos, y no
  // comparaciones, que son los votos: hay duelos que nadie votó.
  readonly resumen = computed(() =>
    [unidad(this.comparacionesLeidas().length, 'duelo', 'duelos'), unidad(this.libroLeido().filas.length, 'fila', 'filas')]);

  // ---- El libro, consultable ----
  //
  // Por tramos y filtrable por contribución o por votante (`LibroPorTramos`),
  // como su ejemplo plegado. A un votante se le filtra por su número del censo.
  private readonly porTramos = new LibroPorTramos<DueloPublicado, FiltroRotulado>(
    () => this.comparacionesLeidas(), () => this.tabla()?.nativeElement);
  readonly filtro = this.porTramos.filtro;
  readonly limite = this.porTramos.limite;
  readonly comparacionesFiltradas = this.porTramos.filtradas;
  readonly comparacionesVisibles = this.porTramos.visibles;
  readonly hayMas = this.porTramos.hayMas;

  // Con «atrás», «adelante» o al recargar vuelve como se dejó (`Historial`): el
  // filtro, aunque la dirección traiga otro; el tramo, para que el sitio
  // guardado caiga donde estaba.
  private readonly dejado = inject(Historial).retratarse(
    () => ({ filtro: this.filtro(), tramo: this.limite() }), inject(DestroyRef));

  // `?duelos=3` (solo si está en el libro) y `?votante=7` (por su número del
  // censo) llegan filtrados desde las otras tablas, las salas, el Inicio y el
  // perfil. Se leen una vez. Una contribución que existe y no tiene duelos lo
  // dice, en vez de enseñar el libro entero como si fueran los suyos.
  private readonly ruta = inject(ActivatedRoute);
  readonly sinDuelos = signal<string | null>(null);
  constructor() {
    if (!this.servicio.resultadosPublicos()) return;
    const parametros = this.ruta.snapshot.queryParamMap, pedida = parametros.get('duelos');
    const conDuelos = !!pedida && this.comparacionesLeidas().some(v => v.contendientes.includes(pedida));
    // El aviso sale de la dirección, no de lo que se dejó: también al volver.
    if (!conDuelos && this.comprobaciones.lista().some(c => c.id === pedida)) this.sinDuelos.set(pedida);
    const filtro = delRetrato(this.dejado, 'filtro', esFiltroDelLibro);
    if (filtro !== undefined) {
      // El que se dejó, si aún casa con alguna fila (un olvido pudo anularlas).
      if (filtro && this.comparacionesLeidas().some(v => filtro.tipo === 'votante' ? v.votante === filtro.valor : v.contendientes.includes(filtro.valor))) {
        this.filtro.set(filtro);
      }
      const tramo = delRetrato(this.dejado, 'tramo', esTramo);
      if (tramo) this.limite.set(tramo);
      return;
    }
    if (conDuelos) {
      this.filtrarPorContribucion(pedida);
      return;
    }
    const votante = parametros.get('votante');
    if (votante && this.comparacionesLeidas().some(v => v.votante === votante)) this.filtrarPorVotante(votante);
  }
  filtrarPorContribucion(id: string) {
    this.porTramos.filtrar({ tipo: 'contribucion', valor: id, etiqueta: id });
  }

  filtrarPorVotante(numero: string) {
    this.porTramos.filtrar({ tipo: 'votante', valor: numero, etiqueta: numero });
  }

  verMas() { this.porTramos.verMas(); }
  private readonly tabla = viewChild(TablaComparacionesComponent, { read: ElementRef });

  // Las filas pintadas, para la tabla, con las de quien mira marcadas.
  readonly filasVisibles = computed(() => {
    const yo = this.miVotante();
    return this.porTramos.pintadas().map(v => ({ ...v, propia: v.votante === yo }));
  });

  // Lo más ancho de cada columna en todo lo que responde al filtro, pintado o
  // no: las columnas no se mueven al llegar los tramos (`MedidasDelLibro`).
  readonly medidas = computed(() => {
    const yo = this.miVotante();
    return medidasDelLibro(this.comparacionesFiltradas().map(v => ({ ...v, propia: v.votante === yo })));
  });

  // ---- Lo de quien mira, por su número del censo ----
  private readonly miVotante = this.comprobaciones.miVotante;

  // Solo votos emitidos: un emparejamiento sin votar lleva su número, pero no
  // cuenta.
  readonly misVotos = computed(() => {
    const yo = this.miVotante();
    return yo === null ? 0 : this.comparacionesLeidas().filter(v => v.votante === yo && !!v.gana).length;
  });

  readonly miNumero = this.comprobaciones.miNumeroPublicado;

  readonly filtroPropio = computed(() => {
    const f = this.filtro();
    return f?.tipo === 'votante' && f.valor === this.miVotante();
  });

  // Abrir el filtro lleva el foco a «Ver el libro entero»; quitarlo, a donde
  // se pidió o al botón de tus votos.
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly enfocar = enfocador();

  verMisVotos() {
    const yo = this.miVotante();
    if (yo === null) return;
    this.filtrarPorVotante(yo);
    this.porTramos.olvidarElOrigen();
    this.enfocar('[data-ver-libro]');
  }

  quitarFiltro() {
    this.aviso.calla();
    this.porTramos.quitarFiltro(() => {
      const mios = this.raiz.nativeElement.querySelector<HTMLElement>('[data-ver-mis-votos]');
      if (mios) mios.focus();
      else enfocarTabla(this.raiz.nativeElement);
    });
  }

  // Pulsado un distintivo, su fila se queda donde está, y qué se ve lo dice la
  // barra del filtro, encima de la tabla. Lejos del principio, como en «Tus
  // votos», que van al final del libro, la barra queda más arriba de lo que se
  // ve: cambiarían las filas de alrededor sin decir por qué, ni qué texto lleva
  // ese número. Entonces lo dice un aviso.
  readonly aviso = new Aviso();
  private readonly inyector = inject(Injector);
  protected decirElFiltro() {
    this.aviso.calla();
    afterNextRender(() => {
      const barra = this.raiz.nativeElement.querySelector('[data-ver-libro]')?.parentElement;
      if (!barra || asoma(barra)) return;
      const f = this.filtro(), texto = this.textoFiltrado();
      const cuales = this.filtroPropio() ? 'tus votos' : `los duelos ${f?.tipo === 'votante' ? 'del votante' : 'de la contribución'} ${f?.valor}`;
      this.aviso.di(`Se ven solo ${cuales}${texto ? `: «${citaCorta(texto)}»` : ''}.`);
    }, { injector: this.inyector });
  }

  // Cuántos duelos se ven, y la diferencia entre sus horas, que van en UTC, y
  // la del comicio (`horasEnUTC`). Que la descarga va entera lo dice el sello.
  readonly resultado = computed(() => {
    const total = unidad(this.comparacionesLeidas().length, 'duelo', 'duelos');
    const responden = this.comparacionesFiltradas().length, seVen = this.comparacionesVisibles().length;
    const vista = this.filtro()
      ? recuentoPorTramos(responden, seVen, total, true)
      : `${total} en el libro.${cuantasSeVen(responden, seVen)}`;
    return vista + horasEnUTC(this.servicio.calendario());
  });

  // Resume los votos de un votante o lo que ganó y perdió una contribución.
  readonly resumenFiltro = computed(() => {
    const f = this.filtro();
    if (!f) return '';
    const filas = this.comparacionesFiltradas();
    if (f.tipo === 'votante') {
      // Sin votar y anulado se cuentan aparte de los votos emitidos.
      const anuladas = filas.filter(v => v.anulada).length;
      const emitidos = filas.filter(v => !!v.gana).length;
      const sinVotar = filas.length - emitidos - anuladas;
      return enumeracion([unidad(emitidos, 'voto emitido', 'votos emitidos'), ...aparteDeLosVotos(sinVotar, anuladas)]);
    }
    // Un emparejamiento sin votar no es una derrota.
    const gano = filas.filter(v => v.gana === f.valor).length;
    const perdio = filas.filter(v => !!v.gana && v.gana !== f.valor).length;
    const sinVotar = filas.length - gano - perdio;
    return `ganó ${conMillares(gano)} y perdió ${conMillares(perdio)} de ${unidad(gano + perdio, 'duelo votado', 'duelos votados')}`
      + (sinVotar ? `, y ${aparteDeLosVotos(sinVotar)[0]}` : '');
  });

  // El texto de la contribución filtrada, para quien no sabe cuál es por su
  // número. Una retirada no tiene texto.
  readonly textoFiltrado = computed(() => {
    const f = this.filtro();
    if (f?.tipo !== 'contribucion') return '';
    const texto = this.comprobaciones.lista().find(c => c.id === f.valor)?.texto ?? '';
    return texto === TEXTO_RETIRADO ? '' : texto;
  });

  // Cabecera de las reglas: votos, votantes y, si hay, sin votar y anulados.
  readonly cuentaDelLibro = computed(() => {
    const l = this.libro();
    return enumeracion([`${unidad(l.votos, 'voto', 'votos')} de ${unidad(l.votantes, 'votante', 'votantes')}`,
      ...aparteDeLosVotos(l.sinVotar, l.anuladas)]);
  });

  // En el teléfono, las reglas que se cumplen, plegadas tras el botón que las
  // cuenta.
  readonly verReglas = signal(false);
  readonly enVerde = computed(() => this.reglas().filter(c => c.cumple).length);

  // Contado sobre el archivo entero, sin filtros ni tramos, y dicho como en su
  // cabecera.
  readonly cadena = computed(() => cuentaDelLibro(this.libroLeido().filas));
  readonly desgloseDelLibro = desgloseDelLibro;

  // Lo que ha cambiado desde que se publicó, una oración por cambio, si algo
  // lo explica (`ComprobacionesPublicadas`).
  readonly cambios = computed(() => this.comprobaciones.cambiosDelLibro().map(enFrase));
  readonly soloNombres = this.comprobaciones.soloNombresEnElLibro;

  // La semilla del comicio, que se publica con el libro y permite rehacer el
  // reparto, y si es la que se comprometió al convocar.
  readonly semilla = computed(() => this.libroLeido().semilla);
  readonly semillaAnteElRegistro = this.comprobaciones.semillaAnteElRegistro;

  // Lo que guardó este dispositivo de quien mira, y si el libro publicado lo
  // lleva: el acuse de su último voto (`llevaElAcuse`), el testigo del cierre
  // (`acabaEnElTestigo`) y sus justificantes (`cotejarJustificantes`).
  readonly acuse = computed(() => this.libro().acuse);
  readonly testigo = computed(() => this.libro().testigo);
  readonly justificantes = computed(() => this.libro().justificantes);

  // Las reglas, recontadas sobre los documentos publicados: las cuenta
  // `ComprobacionesPublicadas`, que da con ellas el veredicto de la sala. El
  // sorteo se queda sin decidir si hay demasiadas filas anuladas.
  readonly libro = this.comprobaciones.delLibro;
  readonly reglas = computed(() => [...this.libro().reglas, ...this.comprobaciones.delSorteo()]);
  readonly sorteoSinDecidir = this.comprobaciones.sorteoSinDecidir;
}
