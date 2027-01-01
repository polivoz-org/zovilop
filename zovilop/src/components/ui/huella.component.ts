import { Component, booleanAttribute, computed, input, signal } from '@angular/core';
import { BotonDirective } from './boton.directive';
import { IconoComponent } from './icono.component';
import { EnGruposComponent } from './en-grupos.component';
import { descargarFichero, sinDescarga } from './descarga';
import { OtraVezDirective } from './otra-vez.directive';
import type { DocumentoSellado } from '../../services/comicios';
import { LA_DESCARGA_VA_ENTERA } from './rotulos';

/**
 * El sello de un documento público, igual en los cinco y bajo su tabla: un
 * cajetín de doble filete (`cajetin`, styles.css), como el de un sello de
 * registro, con los datos del archivo, su huella entera y seleccionable y las
 * dos acciones juntas. Va tras lo que quien mira busca antes, su fila y la
 * tabla. El rótulo «SHA-256:» lo leen las comprobaciones.
 *
 * La huella es siempre la de este archivo. Si la publicada ya no lo es (un
 * olvido o un renombrado cambiaron el documento después), va encima con su
 * rótulo, y la del archivo lleva el suyo: cada dato del sello es cierto. El
 * porqué lo dice cada sala bajo su tabla.
 *
 * Las acciones van en el renglón de los datos si caben y, si no, bajo la
 * huella; nunca a su lado: la huella no cede su renglón (`sello-documento`,
 * styles.css). Debajo, siempre a la vista y junto a las acciones, se dice que
 * el olvido no alcanza las copias y, si la sala deja buscar el documento o
 * verlo por tramos, que la descarga va entera (`LA_DESCARGA_VA_ENTERA`). Con
 * qué orden se comprueba la huella en cada sistema lo cuentan el Centro de
 * ayuda y la guía de auditoría, a la que lleva Transparencia: en cada sello se
 * leería cinco veces y, en el teléfono, pediría un botón más para plegarlo.
 *
 * Lo que el documento cuente de sí mismo va dentro, al pie y bajo un filete:
 * las reglas que su sala recuenta con él.
 *
 * El documento llega de una pieza, como lo sirve el servicio (`sellado`): el
 * archivo, su contenido, su huella y la publicada salen del mismo sitio.
 */
@Component({
  selector: 'app-huella',
  imports: [OtraVezDirective, BotonDirective, IconoComponent, EnGruposComponent],
  host: { class: 'block' },
  template: `
    <div class="@container cajetin mt-6 px-4 py-3.5 sm:px-6 sm:py-5">
      <div class="sello-documento">
        <!-- Archivo, contenido y fecha de sellado. Cada punto va dentro de la
             caja del dato que lo precede, para no abrir renglón. Cada dato va
             de una pieza mientras quepa en su renglón y, si no, se parte entre
             sus palabras, para no desplazar la página en un teléfono estrecho
             con la letra grande; la fecha, en cajas que se parten igual, cada
             una tras su espacio, que va dentro del bucle porque Angular quita
             el que sigue a un bloque. Con la medida de lectura, porque el
             archivo lleva el nombre del comicio. -->
        <p data-datos class="min-w-0 max-w-lectura text-micro text-texto-suave">
          <span class="sello font-semibold text-texto">{{ archivo() }}</span>
          <span aria-hidden="true" class="ml-1.5 mr-0.5 text-borde-control">·</span>&ngsp;@for (dato of datos(); track $index) {@if (!$first) {&ngsp;}<span class="inline-block max-w-full">{{ dato }}@if (!$last) {&nbsp;·} @else {<span aria-hidden="true" class="ml-1.5 mr-0.5 text-borde-control">·</span>}</span>}
          @for (trozo of publicado(); track $index) {&ngsp;<span class="inline-block max-w-full">{{ trozo }}</span>}
        </p>

        <!-- Rótulo y huella sin recortar, en grupos de ocho. La publicada,
             si ya no es la del archivo, encima. -->
        @if (publicadaDistinta()) {
        <p data-sello-publicada class="epigrafe min-w-0">
          SHA-256 publicada:
          <span data-huella-publicada class="ml-1 sello text-pequeno font-semibold normal-case tracking-normal text-texto select-all"><app-en-grupos [texto]="publicada()" /></span>
        </p>
        }
        <p data-sello-huella class="epigrafe min-w-0" [id]="'huella-' + clave()">
          {{ publicadaDistinta() ? 'SHA-256 de este archivo:' : 'SHA-256:' }}
          <span data-huella class="ml-1 sello text-pequeno font-semibold normal-case tracking-normal text-texto select-all"><app-en-grupos [texto]="huella()" /></span>
        </p>

        <!-- Si «Descargar» no cabe ni solo en su renglón, el botón se parte
             dentro de la palabra: sin partir, con la letra grande se saldría
             de la tarjeta. -->
        <div data-acciones data-no-imprimir class="flex flex-wrap items-center gap-x-5 gap-y-2">
          <button type="button" [attr.aria-label]="'Descargar .csv: ' + archivo()" (click)="descargar()" [id]="'boton-descargar-' + clave()"
            [attr.aria-describedby]="consultable() ? 'entera-' + clave() : null"
            zvBoton="secundario" [tamano]="36" class="wrap-anywhere">
            <app-icono nombre="descargar" [tamano]="16" />
            Descargar .csv
          </button>
          <button type="button" (click)="copiarHuella()" [attr.aria-disabled]="copiando() ? 'true' : null"
            class="enlace text-pequeno font-semibold text-texto dedo:min-h-diana">
            <!-- «aria-disabled» y no «disabled» mientras copia: inhabilitarlo
                 le quitaría el foco. «copiarHuella» ignora la doble
                 pulsación. -->
            {{ copiando() ? 'Copiando…' : 'Copiar huella' }}
          </button>
        </div>
        <div data-notas-descarga class="min-w-0">
          <!-- Si el documento se busca, se filtra o se ve por tramos, se dice
               que la descarga va entera: junto a ella y a la vista, también en
               el teléfono, donde un filtro haría creer que se descarga solo lo
               filtrado. Es también la descripción del botón, que se oye al
               llegar a él. En papel no hay nada que buscar. -->
          @if (consultable()) {
            <p data-descarga-entera data-no-imprimir [id]="'entera-' + clave()" class="max-w-lectura text-left text-pequeno text-texto-suave">{{ LA_DESCARGA_VA_ENTERA }}</p>
          }
          <!-- Lo que se descarga ya no lo alcanza el olvido de nadie: se dice
               junto a la descarga, sin interrumpirla, y a la vista. -->
          <p data-copias-sin-olvido class="text-left text-pequeno text-texto-suave" [class.mt-1]="consultable()">El derecho al olvido no alcanza las copias descargadas.</p>
        </div>
      </div>
      <p role="status" aria-live="polite" class="mt-1 empty:mt-0 text-pequeno text-texto-suave">{{ avisoCopia() }}</p>
      <!-- Cada intento fallido se anuncia, como el de la agenda. -->
      @if (errorDescarga(); as error) {
        <p *zvOtraVez="descargasFallidas()" role="alert" data-descarga-fallida class="mt-2 text-pequeno text-peligro">{{ error }}</p>
      }
      <div class="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-borde pt-3 text-micro"><ng-content /></div>
    </div>
  `
})
export class HuellaComponent {
  /** El documento sellado, entero (`DocumentoSellado`). */
  readonly sellado = input.required<DocumentoSellado>();
  /** Lo que lleva el documento, dicho por cada sala, un dato por pieza:
   * «44 duelos», «88 filas»; «7 participantes». */
  readonly datos = input.required<readonly string[]>();
  /** Si la sala deja buscarlo, filtrarlo o verlo por tramos: entonces el
   * sello dice que la descarga va entera (`LA_DESCARGA_VA_ENTERA`). */
  readonly consultable = input(false, { transform: booleanAttribute });
  readonly LA_DESCARGA_VA_ENTERA = LA_DESCARGA_VA_ENTERA;

  // El nombre del archivo, con su comicio; la huella de su contenido; y la que
  // se publicó, si ya no es esa: el sello enseña las dos.
  readonly archivo = computed(() => this.sellado().fichero);
  readonly huella = computed(() => this.sellado().huella);
  readonly publicada = computed(() => this.sellado().publicada);
  readonly publicadaDistinta = computed(() => this.sellado().alterado);

  // Fecha de sellado, la que acredita la huella, y hasta cuándo, en trozos que
  // no se parten: «publicado el 23/10/2026», «a las 12:00,», «hasta el
  // 21/04/2027», «a las 12:00», cada hora con la zona del comicio detrás si
  // quien lee está en otra. El registro, al día.
  readonly publicado = computed(() => {
    const cuando = this.sellado().publicado;
    return cuando ? [`publicado el ${cuando.el.fecha}`, `a las ${cuando.el.hora},`, `hasta el ${cuando.hasta.fecha}`, `a las ${cuando.hasta.hora}`]
      : ['al día: cada acta, en el momento en que se firma'];
  });

  // Identificador estable por documento («participantes»), para poder
  // señalarlo desde fuera: el archivo cambia con el nombre del comicio.
  readonly clave = computed(() => this.sellado().documento);

  readonly copiando = signal(false);
  readonly avisoCopia = signal('');
  readonly errorDescarga = signal('');
  readonly descargasFallidas = signal(0);

  async copiarHuella() {
    if (this.copiando()) return;
    const copiada = this.huella();
    this.copiando.set(true);
    this.avisoCopia.set('');
    try {
      await navigator.clipboard.writeText(copiada);
      this.avisoCopia.set(this.huella() === copiada
        ? 'Huella copiada.'
        : 'El documento cambió mientras se copiaba. Vuelve a copiar la huella actual.');
    } catch {
      this.avisoCopia.set('No se ha podido copiar: selecciona la huella y cópiala a mano.');
    } finally {
      this.copiando.set(false);
    }
  }

  descargar() {
    const iniciada = descargarFichero({ contenido: this.sellado().csv, tipo: 'text/csv;charset=utf-8;', nombre: this.archivo() });
    this.errorDescarga.set(iniciada ? '' : sinDescarga('Descargar .csv'));
    if (!iniciada) this.descargasFallidas.update(n => n + 1);
  }
}
