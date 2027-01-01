// El censo del comicio, publicado una sola vez al abrirse la Votación, cuando
// se fija: solo con cuentas cotejadas, y desde entonces solo lo cambia un
// derecho al olvido.

import { RouterLink } from '@angular/router';
import { Component, ElementRef, inject, computed, viewChild } from '@angular/core';
import { BotonDirective } from '../ui/boton.directive';
import { IconoComponent } from '../ui/icono.component';
import { ReglasComponent } from './reglas.component';
import { PolivozService } from '../../services/polivoz.service';
import { HuellaComponent } from '../ui/huella.component';
import { CartelComponent } from '../ui/cartel.component';
import { MuestraComponent } from './muestra.component';
import { TablaParticipantesComponent } from './tabla-participantes.component';
import { coincide, noSale } from '../ui/busqueda';
import { BusquedaPorTramos } from './busqueda-por-tramos';
import { BuscadorComponent } from '../ui/buscador.component';
import { recuentoPorTramos } from '../ui/tramos';
import { ComoSeHaceComponent } from '../ui/como-se-hace.component';
import { MostrarMasComponent } from '../ui/mostrar-mas.component';
import { unidad } from '../../services/cifras';
import { tituloDelOlvido, DIAS_DE_OLVIDO } from '../../services/reglas';
import { TEXTO_RETIRADO } from '../../services/tipos';
import { EN_EL_REPOSITORIO } from '../ui/en-el-repositorio';
import { ComprobacionesPublicadas } from './comprobaciones';

// Por qué ningún olvido explica que el censo ya no dé su huella, según lo que
// falte (`porQueCambio`).
const SIN_EXPLICACION = {
  'sin-olvido': 'El registro administrativo no anota desde entonces ningún derecho al olvido, lo único que lo cambiaría.',
  'sin-rastro': 'El registro administrativo anota desde entonces algún derecho al olvido, pero este archivo no lleva su rastro: ninguna identidad olvidada, ni en un puesto ni dentro de un vínculo.',
  'sin-cuadrar': 'Sus identidades olvidadas no son las que anota el registro administrativo.',
  'numeros-movidos': 'Sus números no van de uno en uno, y un olvido no mueve ninguno.'
} as const;

@Component({
  selector: 'app-participantes',
  imports: [BotonDirective, RouterLink, IconoComponent, HuellaComponent, CartelComponent, MuestraComponent, TablaParticipantesComponent, BuscadorComponent, ComoSeHaceComponent, MostrarMasComponent, ReglasComponent],
  host: { class: 'block' },
  template: `
        <section>

            @if (!servicio.censoPublico()) {
            @if (servicio.documentosCaducados()) {
            <app-cartel sinAccion [titulo]="tituloDelOlvido(DIAS_DE_OLVIDO, 'El censo')">
                <app-icono icono nombre="candado" />
                {{ servicio.avisoDeOlvido().texto }}
            </app-cartel>
            } @else {
            <!-- Qué pasa, en el título; cuándo, en la primera frase. -->
            <app-cartel sinAccion titulo="El censo aún no se ha publicado">
                <app-icono icono nombre="candado" />
                Se publicará el {{ servicio.momentoDelHito('finPublicacion') }}, al abrirse la Votación, una sola vez y solo con cuentas cotejadas. Antes, en la Verificación,@if (servicio.quienCoteja().rol === 'Gestor') { los Gestores terminan de cotejar} @else { el Anfitrión termina de cotejar} las cuentas registradas a tiempo, sin altas nuevas por este comicio. Así, quien se dio de alta en plazo puede llegar cotejado a la Publicación.
            </app-cartel>
            }

            <!-- Ejemplo plegado de la tabla por llegar, salvo si el documento
                 ya caducó. -->
            @if (!servicio.documentosCaducados()) {
            <app-muestra tabla="participantes" />
            }
            } @else {
            <!-- La búsqueda y el atajo a la fila propia, cuyo número se
                 busca luego en Comparaciones. -->
            <div data-vista class="vista">
              <app-buscador class="max-w-formulario" idCampo="buscar-participantes" rotulo="Buscar en el censo por nombre, vínculo o identificador"
                  [(consulta)]="consulta" [resultado]="resultado()" [estorbo]="estorbo()" />
              @if (miNumero(); as n) {
                @if (consulta() !== '#' + n) {
                  <p data-no-imprimir class="text-pequeno text-texto-suave">
                    <span class="whitespace-nowrap"><button type="button" data-mi-fila (click)="consulta.set('#' + n); alBuscador('buscar-participantes')"
                      class="enlace font-semibold text-texto">Buscar mi fila</button>:</span> eres el número {{ n }} del censo.
                  </p>
                }
              }
            </div>

            <!-- La misma tabla que el ejemplo plegado. -->
            <app-tabla-participantes [filas]="mostradas()" [terminos]="terminos()" [conResultados]="servicio.resultadosPublicos()" [enlaza]="true"
                [vacio]="consulta().trim() ? noSaleEnElCenso() : 'No hay participantes en este censo.'" />
            @if (mostradas().length < visibles().length) {
            <!-- Por tramos, con la cuenta: un recorte callado parecería el
                 total. -->
            <div class="mt-4 text-center">
                <button type="button" data-ver-mas-censo (click)="verMas()"
                    zvBoton="secundario">
                    <app-mostrar-mas [van]="mostradas().length" [total]="visibles().length" />
                </button>
            </div>
            }
            <app-huella [sellado]="servicio.sellado('participantes')" consultable [datos]="[resumen()]">
                <!-- Al pie del sello, lo que se comprueba con el archivo. -->
                <app-reglas data-reglas-del-censo [reglas]="reglas()" />
            </app-huella>

            @if (servicio.sellado('participantes').alterado) {
            <!-- El documento cambia y la huella publicada no. El sello da las
                 dos; aquí, el porqué: un olvido, si el registro anota alguno
                 desde la congelación y el archivo lleva su rastro y cuadra con
                 sus actas, y si no, que nada lo explica. -->
            @if (porQueCambio() === 'olvido') {
            <div data-huella-cambiada class="mt-3 max-w-lectura space-y-2 text-pequeno text-aviso">
                <p>Tras publicarse el censo, alguien ejerció su derecho al olvido, como anota el registro administrativo. Donde figuraba su nombre, en su puesto o dentro de un vínculo, queda una identidad olvidada, así que este archivo ya no da la huella publicada.</p>
                <p>Esa sigue acreditando el censo que se congeló. Un olvido no mueve ningún número, pero su rastro no descarta una manipulación que lo imite: quien guardó el censo de entonces puede compararlo con este.</p>
            </div>
            } @else {
            <div data-huella-cambiada data-sin-explicacion class="mt-3 max-w-lectura space-y-2 text-pequeno text-peligro">
                <p><strong class="font-semibold">El censo ha cambiado desde que se publicó, y nada de lo que consta lo explica.</strong> {{ loQueFalta() }}</p>
                <p>Este archivo ya no da la huella publicada. Esa sigue acreditando el censo que se congeló, y quien la anotó puede reclamarlo ante quien dice <a routerLink="/ayuda" fragment="recurso" class="enlace">A quién acudir</a>, en el Centro de ayuda.</p>
            </div>
            }
            }
            @if (descuadres().length) {
            <!-- Dé o no su huella: quién sobra, falta o cambia ante el
                 registro, y las filas tachadas que no son las de sus olvidos. -->
            <div data-censo-sin-cuadrar data-sin-explicacion class="mt-3 max-w-lectura space-y-2 text-pequeno text-peligro">
                <p><strong class="font-semibold">El censo no cuadra con el registro administrativo:</strong></p>
                <ul class="list-disc pl-5 space-y-1.5">
                    @for (d of descuadres(); track d) {
                    <li>{{ d }}</li>
                    }
                </ul>
            </div>
            }
            <!-- Lo que explica el censo, al pie. -->
            <app-como-se-hace>
                <p class="max-w-lectura">El documento recoge solo las identidades del censo, congeladas al abrirse la Votación, y se compara con la huella de aquel día. El sello comprueba también que son las del registro administrativo: las cuentas cotejadas hasta entonces a las que alcanza el comicio, cada una con su último vínculo. No prueba que detrás de cada una haya alguien: eso solo lo avala quien firmó su cotejo.</p>
                <!-- Cómo sale el número que citan la firma de Contribuciones y el
                     votante de Comparaciones (nucleo.ts, «barajarConSemilla»). -->
                <p class="max-w-lectura">El número de cada persona no lo pone nadie: sale de barajar el censo, y así no dice quién se apuntó antes. Para barajarlo, se escribe como una lista con las columnas «ID», «Nombre y apellidos» y «Vínculo», ordenada por el nombre y numerada desde uno. El orden es el del código de cada carácter, sin reglas de idioma: la «Á» va tras la «z».</p>
                <p class="max-w-lectura">La huella SHA-256 de esa lista da la semilla que la baraja: sus ocho primeros dígitos, leídos en hexadecimal. El puesto de cada persona en el barajado es su número. El sello lo rehace con este documento, mientras sea el que se congeló: un olvido tacha un nombre, y con él cambian el orden y la semilla.</p>
                <p class="max-w-lectura">Cualquiera rehace la lista igual fuera del navegador, con el formato del documento: cada celda entre comillas, renglones separados por un salto de línea y ninguno tras el último. Lo fija, con un ejemplo, el README<span data-no-imprimir>, en <a [href]="EN_EL_REPOSITORIO.formato" target="_blank" rel="noopener" class="enlace">Formato de los <span class="whitespace-nowrap">documentos<app-icono nombre="flecha-fuera" clase="flecha hacia-fuera inline w-4 h-4 ml-0.5 align-[-0.125em]" /></span><span class="sr-only"> (se abre en otra pestaña)</span></a></span>.</p>
                <p class="max-w-lectura">En esa lista, como en el documento, un nombre o un vínculo que empiece por «=», «+», «-», «@» o un apóstrofo lleva delante un apóstrofo que lo desarma en una hoja de cálculo. Ese apóstrofo no cuenta para ordenar, pero sí para la huella.</p>
                @if (!servicio.resultadosPublicos()) {
                <p class="max-w-lectura">La actividad de cada participante, si ha publicado y cuántos votos ha emitido, se publicará junto con los resultados, al cerrarse la votación.</p>
                } @else {
                <p class="max-w-lectura">La actividad de la tabla la acreditan Contribuciones y Comparaciones.</p>
                }
            </app-como-se-hace>
            }
        </section>
  `
})
export class ParticipantesComponent {
  servicio = inject(PolivozService);
  readonly DIAS_DE_OLVIDO = DIAS_DE_OLVIDO;
  // El apartado del README que fija el formato de los documentos.
  readonly EN_EL_REPOSITORIO = EN_EL_REPOSITORIO;
  // Por qué ya no se publica, con las palabras de `reglas.ts`.
  readonly tituloDelOlvido = tituloDelOlvido;

  // Las reglas que se comprueban con el censo que se descarga, al pie del
  // sello, y lo que no cuadra con el registro (`ComprobacionesPublicadas`).
  private readonly comprobaciones = inject(ComprobacionesPublicadas);
  readonly reglas = this.comprobaciones.delCenso;
  readonly descuadres = this.comprobaciones.descuadresDelCenso;

  // Por qué el censo ya no da su huella publicada, y, si ningún olvido lo
  // explica, lo que falta, en palabras.
  readonly porQueCambio = computed(() => this.comprobaciones.porQueCambio('participantes'));
  readonly loQueFalta = computed(() => {
    const porque = this.porQueCambio();
    return porque === 'olvido' ? '' : SIN_EXPLICACION[porque];
  });

  // Buscado entero y por tramos (`BusquedaPorTramos`), para que un censo de
  // miles de filas se pinte rápido. Las otras tres tablas lo abren con
  // `?censo=18`, buscado como «#18», y «atrás» repone su búsqueda y su tramo.
  private readonly busqueda = new BusquedaPorTramos(
    () => this.servicio.censoPublico() ? this.comprobaciones.censo() : null,
    (terminos, persona) => coincide(terminos, [persona.nombre, persona.vinculo], persona.id), 'censo');
  readonly consulta = this.busqueda.consulta;
  readonly terminos = this.busqueda.terminos;
  readonly estorbo = this.busqueda.estorbo;
  readonly visibles = computed(() => {
    // La fila de quien mira, marcada: así sabe qué número buscar en
    // Comparaciones.
    const yo = this.servicio.haySesion() ? this.servicio.miNombre() : null;
    const suya = this.contribucionDe();
    return this.busqueda.responden()
      .map(persona => {
        // Solo se copia la fila que gana algo; las demás son las del censo.
        const contribucion = suya.get(persona.id);
        const propia = persona.nombre === yo;
        return contribucion || propia ? { ...persona, ...(contribucion ? { contribucion } : {}), ...(propia ? { propia: true } : {}) } : persona;
      });
  });

  // Contribución de cada número del censo (la columna «Firma» de
  // Contribuciones, al revés). Las retiradas no cuentan.
  private readonly contribucionDe = computed(() =>
    new Map(this.comprobaciones.lista().filter(c => c.texto !== TEXTO_RETIRADO).map(c => [Number(c.firma), c.id])));
  readonly mostradas = computed(() => this.busqueda.delTramo(this.visibles()));
  verMas() { this.busqueda.verMas(this.tabla()?.nativeElement, this.mostradas().length); }
  private readonly tabla = viewChild(TablaParticipantesComponent, { read: ElementRef });
  alBuscador(id: string) { this.busqueda.alBuscador(id); }

  // El número de quien mira, si está en el censo.
  readonly miNumero = this.comprobaciones.miNumeroPublicado;

  // El recuento de la búsqueda parte del resumen del sello. Que la descarga
  // va entera lo dice el sello (`LA_DESCARGA_VA_ENTERA`).
  readonly resultado = computed(() =>
    recuentoPorTramos(this.visibles().length, this.mostradas().length, this.resumen(), this.terminos().length > 0));
  readonly noSaleEnElCenso = computed(() => noSale(this.consulta(), 'en el censo'));

  // Resumen del documento, junto al botón de descarga.
  readonly resumen = computed(() => unidad(this.comprobaciones.censo().length, 'participante', 'participantes'));
}
