import { Component, ElementRef, Injector, input, computed, inject, viewChild } from '@angular/core';
import { RecuadroComponent } from '../ui/recuadro.component';
import { IconoComponent } from '../ui/icono.component';
import { FichaDirective } from '../ui/ficha.directive';
import { BotonDirective } from '../ui/boton.directive';
import { puntuacion, ordenDeLaClasificacion, cuartoDeMayorConsenso } from '../../services/nucleo';
import {
  MUESTRA_PARTICIPANTES, MUESTRA_CONTRIBUCIONES, MUESTRA_COMPARACIONES, MUESTRA_RATIO,
  recuentoDeMuestra, votosDeMuestra, firmantesDeMuestra
} from './muestra';
import { TablaParticipantesComponent } from './tabla-participantes.component';
import { TablaContribucionesComponent } from './tabla-contribuciones.component';
import { TablaComparacionesComponent, medidasDelLibro } from './tabla-comparaciones.component';
import type { FilaLibro } from './tabla-comparaciones.component';
import { TablaReferentesComponent } from './tabla-referentes.component';
import { enfocarFila } from '../ui/tramos';
import { seguirAlBoton } from '../ui/vista';
import { LibroPorTramos } from './libro-por-tramos';
import { MostrarMasComponent } from '../ui/mostrar-mas.component';
import { unidad } from '../../services/cifras';

// El ejemplo de un documento que aún no toca. Va plegado bajo el aviso: si se
// viera desplegado, la pestaña parecería tener contenido. Es un <details>, al
// que el navegador da rol, teclado, anuncio y Ctrl+F. Sin huella ni descarga:
// sería una huella inventada.
//
// Las tablas son las del documento; aquí solo se ponen las filas (`compila`
// prohíbe aquí `<table>` y `celda-cabecera`). El libro trae también el tramo y
// el filtro del documento.
@Component({
  selector: 'app-muestra',
  imports: [
    RecuadroComponent, IconoComponent, FichaDirective, BotonDirective,
    TablaParticipantesComponent, TablaContribucionesComponent,
    TablaComparacionesComponent, TablaReferentesComponent, MostrarMasComponent],
  host: { class: 'block' },
  template: `
    <details #caja class="mt-6 group rounded-tarjeta border border-borde-control bg-superficie lienzo-superficie overflow-hidden">
      <!-- La flecha de la ayuda en lugar del triángulo del navegador. -->
      <summary (click)="alAbrir(caja)" class="fila-pulsable select-none flex items-center justify-between gap-4 px-5 py-4 text-pequeno font-semibold text-texto">
        Ver un ejemplo de cómo será esta lista
        <app-icono nombre="angulo-abajo" [tamano]="16" clase="text-texto-suave shrink-0 giro group-open:rotate-180" />
      </summary>

      <div class="px-5 pb-5 border-t border-borde pt-5">

        <app-recuadro tono="aviso" titulo="Ejemplo ilustrativo" class="mb-5 max-w-lectura">
          <p>
            No es el documento de este comicio ni un adelanto: es otro comicio, inventado, con
            {{ censados }} participantes y {{ contribuciones.length }} contribuciones, con nombres que no están en ningún censo de esta DEMO.
            Sus {{ votos }} votos salieron del mecanismo real, con el mismo sorteo ponderado y los mismos
            bloques. No lleva huella ni descarga, porque no es un documento.
          </p>
        </app-recuadro>

        @switch (tabla()) {

          @case ('participantes') {
            <app-tabla-participantes nombre="Participantes de ejemplo" [filas]="censo()" [conResultados]="true" />
            <p class="mt-3 max-w-lectura text-pequeno text-texto">
              El censo lleva a cada persona con el número que le toca al barajarlo y el vínculo que le cotejó un Gestor o el Anfitrión.
            </p>
            <p class="mt-2 max-w-lectura text-pequeno text-texto">
              Las dos últimas columnas, si publicó y cuántos votos
              emitió, no salen con el censo, sino al cerrarse la votación. Aquí van para que se vea la tabla
              entera. De los {{ censados }}, {{ sinPublicar }} no publicaron nada y aun así
              votaron: el techo de votos es común a todos.
            </p>
          }

          @case ('contribuciones') {
            <app-tabla-contribuciones nombre="Contribuciones de ejemplo" [filas]="contribuciones" />
            <p class="mt-3 max-w-lectura text-pequeno text-texto">
              Una contribución por persona, con el número del censo de quien la firma. Ese número sale de
              barajar el censo, y el de la contribución, de barajar la lista. La lista se congela al abrirse la
              Votación y ya no se mueve, ni de número: una contribución retirada conserva su hueco.
            </p>
          }

          @case ('comparaciones') {
            @if (filtro(); as f) {
            <!-- El filtro puesto, como en el documento: un renglón sin caja
                 sobre el libro. -->
            <div class="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
                <span class="text-micro font-semibold text-texto-suave">
                    {{ f.tipo === 'contribucion' ? 'Contribución' : 'Votante' }}
                </span>
                <span [zvFicha]="f.tipo === 'contribucion' ? 'contribucion' : 'persona'">{{ f.valor }}</span>
                <span class="text-pequeno text-texto">{{ resumenFiltro() }}</span>
                <button type="button" data-no-imprimir (click)="quitarFiltro()"
                    zvBoton="secundario" [tamano]="36">
                    Ver el libro entero
                </button>
            </div>
            }

            <app-tabla-comparaciones nombre="Comparaciones de ejemplo" [filas]="libroPintado()" [medidas]="medidas()" [filtro]="filtro()"
                (filtrarContribucion)="filtrarPorContribucion($event)"
                (filtrarVotante)="filtrarPorVotante($event)" />

            @if (hayMas()) {
            <div class="mt-4 text-center">
                <button type="button" (click)="verMas()"
                    zvBoton="secundario">
                    <app-mostrar-mas [van]="libroVisible().length" [total]="libroFiltrado().length" />
                </button>
            </div>
            }

            <p class="mt-3 max-w-lectura text-pequeno text-texto">
              Son {{ votos }} votos, uno por fila, en el orden en que se emitieron. Con {{ contribuciones.length }} contribuciones, quien firma
              vota entre las otras {{ contribuciones.length - 1 }} y tiene muchas más parejas posibles de las que juzgará.
              Por eso, el techo lo pone la ratio del comicio: {{ ratio }} votos para todos, sin obligación de agotarlos.
            </p>
            <p class="mt-2 max-w-lectura text-pequeno text-texto">
              Pulsa un número para ver los duelos de esa contribución o los votos de esa persona, y comprueba
              que nadie juzga un duelo con su propia contribución ni repite pareja. Cada duelo va en el
              orden en que lo vio quien votó, echado a cara o cruz.
            </p>
          }

          @case ('referentes') {
            <app-tabla-referentes nombre="Referentes de ejemplo" [filas]="clasificacion()" />
            <p class="mt-3 max-w-lectura text-pequeno text-texto">
              Esta tabla se calcula: la puntuación es (favorables + 1) entre (contrarias + 1) sobre las
              {{ votos }} filas del libro, y se publica el primer cuarto, {{ clasificacion().length }} de {{ contribuciones.length }}.
              «Vis» son las veces que salió en un duelo, lo ganara o no: mide la visibilidad, no el
              apoyo. En esta tabla, van de {{ menosVista() }} a {{ masVista() }} visualizaciones: el sorteo saca más lo que va ganando,
              un efecto que el diseño vigila, así que se publica.
            </p>
          }
        }
      </div>
    </details>
  `
})
export class MuestraComponent {
  readonly tabla = input.required<'participantes' | 'contribuciones' | 'comparaciones' | 'referentes'>();

  // Al abrirlo, se ve desde su título: con él al pie de la ventana, el ejemplo
  // quedaría debajo. El clic llega antes de que el navegador lo abra.
  private readonly inyector = inject(Injector);
  alAbrir(caja: HTMLDetailsElement) { if (!caja.open) seguirAlBoton(caja, this.inyector); }

  readonly censados = MUESTRA_PARTICIPANTES.length;
  readonly votos = MUESTRA_COMPARACIONES.length;
  readonly ratio = MUESTRA_RATIO;
  // Cuántas personas no publicaron nada y aun así votaron.
  readonly sinPublicar = (() => {
    const firman = firmantesDeMuestra(), votos = votosDeMuestra();
    return MUESTRA_PARTICIPANTES.filter(p => !firman.has(p.id) && (votos.get(p.id) ?? 0) > 0).length;
  })();

  // Publicación y votos se cuentan de sus tablas, para que no se desfasen.
  readonly censo = computed(() => {
    const votos = votosDeMuestra();
    const firman = firmantesDeMuestra();
    return MUESTRA_PARTICIPANTES.map(p => ({
      id: p.id, nombre: p.nombre, vinculo: p.vinculo,
      firmo: firman.has(p.id),
      votosDados: votos.get(p.id) ?? 0
    }));
  });

  readonly contribuciones = MUESTRA_CONTRIBUCIONES.map(c => ({ id: c.id, texto: c.texto, autor: c.autor }));

  // Puntuación, orden y corte con las reglas de `nucleo.ts`, las del servicio.
  readonly clasificacion = computed(() => {
    const orden = recuentoDeMuestra().sort(ordenDeLaClasificacion);
    return orden.slice(0, cuartoDeMayorConsenso(orden.length)).map((r, i) => ({
      id: r.id, puesto: i + 1, puntos: puntuacion(r.aFavor, r.enContra),
      vistas: r.vistas, texto: r.texto, autor: r.autor
    }));
  });

  // Sobre las filas de la tabla, que es lo que el texto describe: las de todas
  // las contribuciones irían más allá de la columna «Vis» que se ve.
  readonly menosVista = computed(() => Math.min(...this.clasificacion().map(r => r.vistas)));
  readonly masVista = computed(() => Math.max(...this.clasificacion().map(r => r.vistas)));

  // El libro, con la misma interfaz que el documento: por tramos y filtrable
  // (`LibroPorTramos`).
  private readonly porTramos = new LibroPorTramos<FilaLibro>(() => this.libro, () => this.libroDeMuestra()?.nativeElement);
  readonly filtro = this.porTramos.filtro;
  readonly limite = this.porTramos.limite;
  readonly libroFiltrado = this.porTramos.filtradas;
  readonly libroVisible = this.porTramos.visibles;
  readonly libroPintado = this.porTramos.pintadas;
  readonly hayMas = this.porTramos.hayMas;

  // Cada duelo de la muestra, emparejamiento y voto: el ID del emparejamiento
  // es el que tendría en un libro real.
  private readonly libro: FilaLibro[] = MUESTRA_COMPARACIONES.map(v => ({
    n: 2 * v.n - 1,
    par: String(v.n),
    // La muestra escribe la hora en UTC, como el libro: con la «Z», la tabla la
    // pinta tal cual bajo «Hora (UTC)», y no la de quien lee.
    fechada: Date.parse(v.cuando + 'Z'),
    contendientes: v.contendientes.map(String),
    gana: String(v.gana),
    votante: String(v.votante)
  }));

  // Las columnas, con lo más ancho de lo filtrado (`MedidasDelLibro`).
  readonly medidas = computed(() => medidasDelLibro(this.libroFiltrado()));

  readonly resumenFiltro = computed(() => {
    const f = this.filtro();
    if (!f) return '';
    const filas = this.libroFiltrado();
    if (f.tipo === 'votante') {
      return unidad(filas.length, 'voto emitido', 'votos emitidos');
    }
    const gano = filas.filter(v => v.gana === f.valor).length;
    const perdio = filas.length - gano;
    return `ganó ${gano} y perdió ${perdio} de ${unidad(filas.length, 'duelo', 'duelos')}`;
  });

  filtrarPorContribucion(valor: string) { this.porTramos.filtrar({ tipo: 'contribucion', valor }); }
  filtrarPorVotante(valor: string) { this.porTramos.filtrar({ tipo: 'votante', valor }); }
  // Si no se filtró desde el libro, el foco va a su primera fila.
  quitarFiltro() { this.porTramos.quitarFiltro(() => enfocarFila(this.libroDeMuestra()?.nativeElement, 0)); }
  verMas() { this.porTramos.verMas(); }
  private readonly libroDeMuestra = viewChild(TablaComparacionesComponent, { read: ElementRef });
}
