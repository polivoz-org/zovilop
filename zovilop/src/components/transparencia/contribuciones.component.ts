// Las contribuciones del comicio. Están selladas hasta el fin de la votación:
// una lista pública antes dejaría coordinar el voto. La congelación se acredita
// con su huella SHA-256, que se publica al abrir la Votación con la lista
// congelada. Esa lista lleva solo las hojas, que no dicen ningún texto, y en
// ella quien firmó busca la suya sin esperar a los resultados. Al concluir, la
// pantalla rehace la huella con las hojas del archivo que ofrece descargar
// (`lista-publicada.ts`), no con otra respuesta del servicio.

import { RouterLink } from '@angular/router';
import { Component, ElementRef, inject, computed, signal, viewChild } from '@angular/core';
import { BotonDirective } from '../ui/boton.directive';
import { IconoComponent } from '../ui/icono.component';
import { ReglasComponent } from './reglas.component';
import { NgTemplateOutlet } from '@angular/common';
import { PolivozService } from '../../services/polivoz.service';
import { HuellaComponent } from '../ui/huella.component';
import { EnGruposComponent } from '../ui/en-grupos.component';
import { CartelComponent } from '../ui/cartel.component';
import { MuestraComponent } from './muestra.component';
import { TablaContribucionesComponent } from './tabla-contribuciones.component';
import { coincide, noSale } from '../ui/busqueda';
import { BusquedaPorTramos } from './busqueda-por-tramos';
import { BuscadorComponent } from '../ui/buscador.component';
import { recuentoPorTramos } from '../ui/tramos';
import { MostrarMasComponent } from '../ui/mostrar-mas.component';
import { ComoSeHaceComponent } from '../ui/como-se-hace.component';
import { OtraVezDirective } from '../ui/otra-vez.directive';
import { descargarFichero, sinDescarga } from '../ui/descarga';
import { unidad } from '../../services/cifras';
import { ComprobacionesPublicadas } from './comprobaciones';

@Component({
  selector: 'app-contribuciones',
  imports: [BotonDirective, RouterLink, IconoComponent, NgTemplateOutlet, HuellaComponent, EnGruposComponent, CartelComponent, MuestraComponent, TablaContribucionesComponent, BuscadorComponent, MostrarMasComponent, ComoSeHaceComponent, OtraVezDirective, ReglasComponent],
  host: { class: 'block' },
  template: `
        <section>

            @if (!servicio.resultadosPublicos()) {
            @if (servicio.documentosCaducados()) {
            <app-cartel sinAccion [titulo]="servicio.avisoDeOlvido().titulo">
                <app-icono icono nombre="candado" />
                {{ servicio.avisoDeOlvido().texto }}
                @if (congelada()) {
                <div nota><ng-container *ngTemplateOutlet="congelacion" /></div>
                }
            </app-cartel>
            } @else {
            <app-cartel sinAccion titulo="La lista de contribuciones aún no se ha publicado">
                <app-icono icono nombre="candado" />
                <!-- El tiempo verbal depende de la fase: la lista solo está
                     congelada en la Votación, la última sin resultados. -->
                Se publicará el {{ servicio.momentoDelHito('finVotacion') }}, al cerrarse la votación.
                Durante la votación, cada votante ve solo los duelos que le tocan: una lista pública a mitad de comicio dejaría elegir favorito de antemano y coordinar el voto.
                @if (congelada()) { La lista quedó congelada al abrirse la Votación, y su huella acredita que no se altera. } @else { Al abrirse la Votación, la lista se congelará y su huella acreditará que no se altera. }
                @if (congelada()) {
                <div nota><ng-container *ngTemplateOutlet="congelacion" /></div>
                }
            </app-cartel>
            }
            <!-- La huella de la congelación, al pie de cualquiera de los dos
                 carteles. Va sola, porque la de la lista de hoy se calcula del
                 documento, y con ninguno de los dos está publicado. -->
            <ng-template #congelacion>
                <!-- La huella baja entera de renglón si no cabe tras el
                     rótulo, y solo entonces se parte por grupos de ocho. El
                     espacio va dentro del rótulo porque Angular quita el de
                     entre elementos. -->
                <p class="mt-6 text-micro text-texto-suave sello"><span class="font-sans font-medium">Huella SHA-256 de la congelación: </span><app-en-grupos class="inline-block" [texto]="servicio.listaHuellaPublicada()" /></p>
                <!-- La lista congelada, para descargar, y al lado lo que se
                     comprueba con ella: que dé esa huella y, a quien firmó en
                     este dispositivo, que lleve su hoja. -->
                @if (listaCongelada(); as l) {
                <div data-lista-congelada class="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-micro">
                    <button type="button" data-descargar-lista data-no-imprimir (click)="descargarLista()" zvBoton="secundario" [tamano]="36" class="wrap-anywhere">
                        <app-icono nombre="descargar" [tamano]="16" />
                        {{ DESCARGAR_LISTA }}
                    </button>
                    <app-reglas [reglas]="l.reglas" />
                </div>
                <p class="mt-2 text-pequeno text-texto-suave max-w-lectura">La lista lleva solo la hoja de cada contribución, un resumen del que no se sacan ni el texto ni la firma. Quien firmó encuentra en ella la suya.</p>
                @if (l.sinMiHoja) {
                <p data-reclamar class="mt-2 max-w-lectura text-pequeno font-semibold text-peligro">Este dispositivo guardó la hoja de lo que firmaste, y la lista no la lleva. Tus comprobantes lo prueban: descárgalos en Comparaciones y reclámalo ante quien dice <a routerLink="/ayuda" fragment="recurso" class="enlace">A quién acudir</a>, en el Centro de ayuda.</p>
                }
                @if (fallosDeLaLista(); as veces) {
                <p *zvOtraVez="veces" role="alert" data-lista-fallida class="mt-2 text-pequeno font-semibold text-peligro">{{ sinDescarga(DESCARGAR_LISTA) }}</p>
                }
                }
            </ng-template>

            <!-- Ejemplo plegado de la tabla por llegar, salvo si el documento
                 ya caducó. -->
            @if (!servicio.documentosCaducados()) {
            <app-muestra tabla="contribuciones" />
            }
            } @else {
            <!-- Como en el censo: la búsqueda y el atajo a la propia. -->
            <div data-vista class="vista">
              <app-buscador class="max-w-formulario" idCampo="buscar-contribuciones" rotulo="Buscar una contribución por su texto o su identificador"
                  [(consulta)]="consulta" [resultado]="resultado()" [estorbo]="estorbo()" />
              @if (miContribucion(); as id) {
                @if (consulta() !== '#' + id) {
                  <p data-no-imprimir class="text-pequeno text-texto-suave">
                    <span class="whitespace-nowrap"><button type="button" data-mi-fila (click)="consulta.set('#' + id); alBuscador()"
                      class="enlace font-semibold text-texto">Buscar la mía</button>:</span> tu contribución es la {{ id }}.
                  </p>
                }
              }
            </div>

            <!-- La misma pieza que el ejemplo plegado, como en el censo. -->
            <app-tabla-contribuciones [filas]="filasVisibles()" [terminos]="terminos()" [enlaza]="true"
                [vacio]="consulta().trim() ? noSaleEnLasContribuciones() : 'Este comicio concluyó sin contribuciones.'" />
            @if (filasVisibles().length < visibles().length) {
            <!-- Por tramos, como el censo. -->
            <div class="mt-4 text-center">
                <button type="button" data-ver-mas-contribuciones (click)="verMas()"
                    zvBoton="secundario">
                    <app-mostrar-mas [van]="filasVisibles().length" [total]="visibles().length" />
                </button>
            </div>
            }
            <!-- El sello y, al pie, lo que se comprueba con sus hojas: que
                 cada una salga de quien la firma y de su texto, que juntas den
                 la huella de la congelación, que cada número cuadre y, a quien
                 firmó en este dispositivo, que la suya esté. -->
            <app-huella [sellado]="servicio.sellado('contribuciones')" consultable [datos]="[resumen()]">
                <app-reglas data-reglas-de-la-lista [reglas]="comprobacion().reglas" />
            </app-huella>
            @if (comprobacion().sinMiHoja) {
            <p data-reclamar class="mt-3 max-w-lectura text-pequeno font-semibold text-peligro">Este dispositivo guardó la hoja de lo que firmaste, y el documento no la lleva. Tus comprobantes lo prueban: descárgalos en Comparaciones y reclámalo ante quien dice <a routerLink="/ayuda" fragment="recurso" class="enlace">A quién acudir</a>, en el Centro de ayuda.</p>
            }

            @if (servicio.sellado('contribuciones').alterado) {
            <!-- El sello da la huella publicada y la de este archivo; aquí, el
                 porqué: un olvido tras el cierre, si el registro lo anota y
                 deja su rastro en el archivo, y si no, que nada lo explica. -->
            @if (porQueCambio() === 'olvido') {
            <div data-huella-cambiada class="mt-3 max-w-lectura space-y-2 text-pequeno text-aviso">
                <p>Tras publicarse el documento, alguien ejerció su derecho al olvido, como anota el registro administrativo. El olvido retira su contribución y tacha su nombre en las de los demás, así que este archivo ya no da la huella publicada.</p>
                <p>Esa sigue acreditando el que salió al cerrarse la votación. El rastro de un olvido no descarta una manipulación que lo imite: quien guardó el documento de entonces puede compararlo con este.</p>
            </div>
            } @else {
            <div data-huella-cambiada data-sin-explicacion class="mt-3 max-w-lectura space-y-2 text-pequeno text-peligro">
                <p><strong class="font-semibold">El documento ha cambiado desde que se publicó, y nada de lo que consta lo explica.</strong>&ngsp;@if (porQueCambio() === 'sin-olvido') {El registro administrativo no anota desde entonces ningún derecho al olvido, lo único que lo cambiaría.} @else {El registro administrativo anota desde entonces algún derecho al olvido, pero este archivo no lleva su rastro: ni una contribución retirada con el número de su acta, ni un nombre tachado.}</p>
                <p>Este archivo ya no da la huella publicada. Esa sigue acreditando el que salió al cerrarse la votación, y quien la anotó puede reclamarlo ante quien dice <a routerLink="/ayuda" fragment="recurso" class="enlace">A quién acudir</a>, en el Centro de ayuda.</p>
            </div>
            }
            }
            <!-- La huella de la congelación, con el rótulo del cartel que la
                 publicó. Qué resume lo cuenta el método, al pie. -->
            <p class="mt-3 text-micro text-texto-suave sello"><span class="font-sans font-medium">Huella SHA-256 de la congelación: </span><app-en-grupos class="inline-block" [texto]="servicio.listaHuellaPublicada()" /></p>
            @if (!comprobacion().cuadra) {
            <!-- La de la lista de hojas, que no es la del documento de arriba:
                 no se mezclan. Ningún olvido la explica, porque conserva las
                 hojas. A la medida de lectura, como el porqué de arriba. -->
            <p data-lista-cambiada data-sin-explicacion class="mt-2 max-w-lectura text-pequeno text-peligro"><strong class="font-semibold">La lista ha cambiado desde que se congeló.</strong> Las hojas de este documento dan <app-en-grupos class="sello" [texto]="comprobacion().huella" />, que habría de ser la de la congelación y la que cita el libro de Comparaciones. Ni un derecho al olvido la cambiaría: conserva la hoja de lo que retira o tacha.</p>
            }
            <!-- Al pie, de qué es cada huella y de dónde sale el número de
                 cada contribución. -->
            <app-como-se-hace>
                <p class="max-w-lectura">
                    El documento descargable recoge cada contribución con su número, su sal, su hoja y su firma, que es el número del censo de quien la escribió.
                </p>
                <p class="max-w-lectura">
                    <strong class="text-texto">La huella de la congelación es la de su lista de hojas.</strong>
                    La hoja de cada contribución es el SHA-256 de su sal, dos puntos y dos celdas escritas como en el documento: el nombre de quien la firma, que da el censo, y su texto.
                </p>
                <p class="max-w-lectura">
                    La sal son 32 dígitos al azar que sacó, al firmar, el dispositivo de quien la escribió. Las hojas, de menor a mayor, van numeradas en un CSV de dos columnas, «ID» y «Hoja».
                </p>
                <p class="max-w-lectura">
                    Su huella se publicó al abrirse la Votación, cuando la lista aún no se enseñaba, y ata lo que hoy se lee a lo que entonces se votó. El sello rehace la huella con las hojas de este documento, y cada hoja, con su sal, su texto y el nombre de quien la firma: con otro texto u otra firma, ya no saldría. Quien firmó guardó en su dispositivo la hoja de lo que firmó, y aquí se busca.
                </p>
                <p class="max-w-lectura">
                    La huella prueba que la lista no cambió desde que se congeló, no que estuviera completa: si le faltara una contribución, lo delataría la hoja que guardó quien la firmó.
                </p>
                <p class="max-w-lectura">
                    <strong class="text-texto">De la lista de hojas sale también el número de cada contribución.</strong>
                    Esa lista se baraja con la huella de la congelación y con la semilla del sorteo, publicada en la cabecera del libro de Comparaciones. El puesto de cada hoja en el barajado es su número, y el sello lo rehace con la semilla y la huella que dice el libro.
                </p>
                <p class="max-w-lectura">
                    Así, no lo pone nadie, ni el orden de llegada ni el alfabeto, que haría leer más las primeras. Y ningún votante podía deshacer el barajado mientras se votaba, porque la semilla era secreta.
                </p>
                <p class="max-w-lectura">
                    Un derecho al olvido que retira un texto o tacha un nombre en él conserva su hoja, pero no la sal con que se firmó. Así, la lista se sigue comprobando entera, y la hoja no confirma a quien adivine lo que decía.
                </p>
                <p class="max-w-lectura">
                    Ese cambio solo se da por bueno si el registro administrativo anota el olvido que lo explica. La contribución retirada se queda sin sal, y firma con el número del censo de quien se fue, el que dice su acta del olvido.
                </p>
                <p class="max-w-lectura">
                    La que perdió un nombre lleva «Identidad olvidada» donde estaba. Si ya tenía número, recibe otra sal, y el acta del olvido cita la contribución con la huella que da desde entonces: si alguien la cambiara después, ya no daría esa huella. Quien la firmó confirma, con sus comprobantes, que solo cambió el nombre.
                </p>
            </app-como-se-hace>
            }
        </section>
  `
})
export class ContribucionesComponent {
  servicio = inject(PolivozService);
  // Si la lista ya está congelada, con la fase que se pinta: vencido el fin de
  // la Publicación, lo está.
  readonly congelada = this.servicio.listaCongelada;

  // La lista congelada que se descarga mientras se vota, con sus reglas
  // (`ComprobacionesPublicadas`); nula sin lista que descargar.
  private readonly comprobaciones = inject(ComprobacionesPublicadas);
  readonly listaCongelada = this.comprobaciones.listaCongelada;
  readonly DESCARGAR_LISTA = 'Descargar la lista congelada';
  // Si el navegador no deja descargarla, se dice, en cada intento fallido.
  readonly fallosDeLaLista = signal(0);
  readonly sinDescarga = sinDescarga;
  descargarLista() {
    const csv = this.listaCongelada()?.csv;
    if (csv && descargarFichero({ contenido: csv, tipo: 'text/csv;charset=utf-8;', nombre: this.servicio.ficheroDeLaListaCongelada() })) {
      this.fallosDeLaLista.set(0);
    } else this.fallosDeLaLista.update(n => n + 1);
  }

  // Buscada entera y por tramos, como el censo (`BusquedaPorTramos`): llega con
  // `?contribucion=7` buscada como «#7», y vuelve con su búsqueda y su tramo.
  private readonly busqueda = new BusquedaPorTramos(
    () => this.servicio.resultadosPublicos() ? this.comprobaciones.lista() : null,
    (terminos, contribucion) => coincide(terminos, [contribucion.texto], contribucion.id), 'contribucion');
  readonly consulta = this.busqueda.consulta;
  readonly terminos = this.busqueda.terminos;
  readonly visibles = this.busqueda.responden;
  readonly estorbo = this.busqueda.estorbo;
  verMas() { this.busqueda.verMas(this.tabla()?.nativeElement, this.filasVisibles().length); }
  private readonly tabla = viewChild(TablaContribucionesComponent, { read: ElementRef });

  // Filas del tramo para la tabla, que no tiene el servicio: autor como número
  // del censo, la de quien mira, marcada, y si el sorteo la sacó en algún duelo.
  readonly filasVisibles = computed(() => {
    const enElLibro = new Set(this.comprobaciones.libroLeido().filas.flatMap(f => f.tipo === 'emparejamiento' ? f.contendientes : []));
    return this.busqueda.delTramo(this.visibles()).map(({ id, texto, firma }) =>
      ({ id, texto, autor: firma, propia: id === this.miContribucion(), enElLibro: enElLibro.has(id) }));
  });

  alBuscador() { this.busqueda.alBuscador('buscar-contribuciones'); }

  readonly miContribucion = computed(() => {
    if (!this.servicio.resultadosPublicos() || !this.servicio.haySesion()) return null;
    return this.servicio.miContribucion()?.id ?? null;
  });

  // Quien busca a una persona no la encuentra aquí, donde cada contribución va
  // firmada con un número: se dice, para que no parezca que no firmó ninguna.
  private readonly esUnNombre = computed(() => this.terminos().length > 0 && !this.visibles().length
    && this.comprobaciones.censo().some(p => coincide(this.terminos(), [p.nombre])));

  // El recuento de la búsqueda parte del resumen del sello. Que la descarga
  // va entera lo dice el sello (`LA_DESCARGA_VA_ENTERA`).
  readonly resultado = computed(() =>
    recuentoPorTramos(this.visibles().length, this.filasVisibles().length, this.resumen(), this.terminos().length > 0)
      + (this.esUnNombre() ? ' Cada una va firmada con un número del censo: busca ese nombre en Participantes.' : ''));
  readonly noSaleEnLasContribuciones = computed(() => noSale(this.consulta(), 'en las contribuciones'));

  readonly resumen = computed(() => unidad(this.comprobaciones.lista().length, 'contribución', 'contribuciones'));

  // Por qué el documento ya no da la huella que se publicó al cierre: un olvido
  // posterior, o lo que falta.
  readonly porQueCambio = computed(() => this.comprobaciones.porQueCambio('contribuciones'));

  // Las reglas, al pie del sello (`ComprobacionesPublicadas`).
  readonly comprobacion = this.comprobaciones.deLaLista;
}
