import { AfterViewInit, Component, ElementRef, computed, effect, inject, input, model, output, signal, viewChild } from '@angular/core';
import { Aviso } from './aviso.component';
import { atajosActivos, componiendo, esAtajo, irAlCampo } from './atajo';
import { BotonDirective } from './boton.directive';
import { Estorbo, OtraParte, saldrian } from './busqueda';
import { sinTildes } from '../../services/texto';
import { citaCorta } from '../../services/nucleo';
import { IconoComponent } from './icono.component';
import { PISTA_DEL_BUSCADOR } from './rotulos';

// El buscador de una lista: rótulo, campo, cruz que lo vacía y renglón con el
// resultado. Cómo se busca está en `busqueda.ts`. Cada sala decide qué se busca,
// redacta el resultado y da el id del campo, que usan enlaces y comprobaciones;
// y, si no sale nada, la otra parte en la que sí saldría.
//
// El campo no lleva texto de muestra, que se iría al escribir: por qué datos se
// busca lo dice el rótulo («Buscar en el censo por nombre…»), y un ejemplo, la
// nota de debajo (`nota`), que se queda.
@Component({
  selector: 'app-buscador',
  imports: [BotonDirective, IconoComponent],
  host: { class: 'block', '(document:keydown)': 'atajo($event)' },
  template: `
    <label data-no-imprimir [for]="idCampo()" class="block mb-2 text-pequeno font-semibold">{{ rotulo() }}</label>
    <!-- La cruz va dentro del campo, al final, en el sitio de la tecla «/»,
         para no estrecharlo al aparecer: un botón cuadrado de un signo, con
         su sitio reservado en el campo. Con el dedo no crece: su diana
         sobresale, y a 8 px del borde queda dentro del relleno. -->
    <div data-no-imprimir class="grid grid-cols-1 items-center">
      <input #campo [id]="idCampo()" type="search" [value]="consulta()" (input)="consulta.set(campo.value)" (keydown.escape)="alEscape($event)" (keydown.enter)="alIntro($event)"
        [attr.aria-describedby]="nota() ? idCampo() + '-nota' : null" [attr.aria-keyshortcuts]="primero() && atajos() ? '/' : null"
        class="entrada w-full p-3 col-start-1 row-start-1" [class.pe-10]="primero() && atajos() && !consulta()" [class.pe-12]="consulta()">
      @if (consulta()) {
        <button type="button" (click)="limpiar()" zvBoton="sutil" [tamano]="36" [attr.aria-label]="rotuloLimpiar()" data-pista="Limpiar&#10;búsqueda"
          class="boton-signo dentro-del-campo diana col-start-1 row-start-1 justify-self-end me-1.5 dedo:me-2 pista pista-frase">
          <app-icono nombre="cerrar" [tamano]="20" />
        </button>
      } @else if (primero()) {
        <kbd class="atajo col-start-1 row-start-1 justify-self-end me-3" aria-hidden="true" [title]="PISTA_DEL_BUSCADOR">/</kbd>
      }
    </div>
    @if (nota()) {
      <p data-no-imprimir [id]="idCampo() + '-nota'" class="nota-campo">{{ nota() }}</p>
    }
    @if (consulta().trim()) {
      <!-- Al imprimir se dice lo buscado: sin ello, la tabla parecería
           entera. -->
      <p class="hidden print:block text-pequeno">Búsqueda: «{{ consulta().trim() }}».</p>
    }
    <!-- Si lo buscado sale entero en otra parte (otro grupo, el otro
         buzón, la lista sin su filtro), se dice y se ofrece ir; si no, la
         palabra que sobra. La palabra se cita corta, y el botón, que se
         ensancha con lo que lleva, la parte donde haga falta. No describe
         el campo: lo anuncia la región de debajo, y un lector de pantalla
         que vuelve a decir la descripción que cambia lo diría dos veces. -->
    <p [id]="idCampo() + '-resultado'" class="mt-2 text-pequeno text-texto-suave wrap-anywhere">{{ dicho() }}</p>
    <div role="status" class="sr-only">{{ anuncio.texto() }}</div>
    @if (otraParte(); as o) {
      <button type="button" data-otra-parte data-no-imprimir (click)="irAOtraParte()" class="enlace diana mt-1 text-pequeno font-semibold text-left wrap-anywhere">{{ o.boton }}</button>
    } @else if (sobra(); as s) {
      <button type="button" data-sin-palabra data-no-imprimir (click)="quitarSobrante()" class="enlace diana mt-1 text-pequeno font-semibold text-left wrap-anywhere">Buscar sin «{{ s.citada }}»</button>
    }
  `
})
export class BuscadorComponent implements AfterViewInit {
  protected readonly PISTA_DEL_BUSCADOR = PISTA_DEL_BUSCADOR;
  readonly idCampo = input.required<string>();
  readonly rotulo = input.required<string>();
  readonly nota = input('');
  // Lo redacta la sala: «Se ven 3 de 60 cuentas de la casa».
  readonly resultado = input.required<string>();
  // El nombre de la cruz: dos buscadores en una pantalla necesitan nombres
  // distintos. El globo, común, va en dos renglones para no salirse de la
  // ventana.
  readonly rotuloLimpiar = input('Limpiar búsqueda');
  readonly consulta = model('');
  // La palabra que deja la lista vacía, si la sala la ha encontrado.
  readonly estorbo = input<Estorbo | null>(null);
  // La otra parte en la que sí sale lo buscado, si la sala la ha encontrado;
  // al pulsar su botón, la sala la abre (`aOtraParte`).
  readonly otraParte = input<OtraParte | null>(null);
  readonly aOtraParte = output<void>();
  // Tal como se tecleó; el término llega normalizado.
  readonly sobra = computed(() => {
    const e = this.estorbo();
    const palabra = e && this.consulta().trim().split(/\s+/).find(w => sinTildes(w) === e.termino);
    return e && palabra ? { palabra, citada: citaCorta(palabra), n: e.n } : null;
  });
  readonly dicho = computed(() => {
    const o = this.otraParte(), s = this.sobra();
    return this.resultado() + (o ? ` ${o.dicho}` : s ? ` Sin «${s.citada}» ${saldrian(s.n)}.` : '');
  });

  // Se anuncia un segundo después de la última letra: con cada una, quien busca
  // de oído oiría recuentos a medias encima de lo que escribe. Al llegar, o si
  // el recuento no cambia, nada.
  readonly anuncio = new Aviso();
  constructor() {
    let anunciado: string | null = null;
    effect((alRepetir) => {
      this.consulta();
      const dicho = this.dicho();
      anunciado ??= dicho;
      if (dicho === anunciado) return;
      const espera = setTimeout(() => this.anuncio.di(anunciado = dicho), 1000);
      alRepetir(() => clearTimeout(espera));
    });
  }

  private readonly campo = viewChild.required<ElementRef<HTMLInputElement>>('campo');

  // Escape vacía el campo (Firefox no lo hace solo). Con el campo vacío, la
  // tecla sigue su camino.
  alEscape(evento: Event) {
    if (componiendo(evento) || !this.consulta()) return;
    evento.preventDefault();
    evento.stopPropagation();
    this.limpiar();
  }

  // En el teléfono, la tecla de buscar baja el teclado, que taparía lo
  // encontrado. Con ratón, Intro no hace nada.
  alIntro(evento: Event) {
    if (componiendo(evento) || !matchMedia('(pointer: coarse)').matches) return;
    this.campo().nativeElement.blur();
  }

  // La sala abre la otra parte, con lo buscado entero. El botón desaparece,
  // porque allí sí sale: el foco vuelve al campo, como al quitar una palabra.
  irAOtraParte() {
    this.aOtraParte.emit();
    this.campo().nativeElement.focus();
  }

  // Quita esa palabra. El botón desaparece con ella: el foco vuelve al campo.
  quitarSobrante() {
    const s = this.sobra();
    if (!s) return;
    const palabras = this.consulta().trim().split(/\s+/);
    palabras.splice(palabras.indexOf(s.palabra), 1);
    this.consulta.set(palabras.join(' '));
    this.campo().nativeElement.focus();
  }

  // Con dos buscadores, «/» lleva al primero, el de la lista principal, que se
  // decide al montarse; solo él lo anuncia y lo pinta, si los atajos de una
  // tecla están encendidos. La tecla pintada la esconde la hoja de estilos, con
  // `data-sin-atajos` en la raíz, como en el manual.
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly primero = signal(false);
  readonly atajos = atajosActivos;

  ngAfterViewInit() {
    queueMicrotask(() => this.primero.set(document.querySelector('app-buscador') === this.raiz.nativeElement));
  }

  // Se vuelve a mirar al pulsar, por si el primero se ha ido (otra pestaña).
  atajo(evento: KeyboardEvent) {
    if (!esAtajo('/', evento)) return;
    this.primero.set(document.querySelector('app-buscador') === this.raiz.nativeElement);
    if (this.primero()) irAlCampo(evento, this.campo().nativeElement);
  }

  // Vacía y devuelve el foco al campo.
  limpiar() {
    this.consulta.set('');
    this.campo().nativeElement.focus();
  }
}
