import { Component, input, output, signal, ElementRef, AfterViewInit, OnDestroy, inject, computed } from '@angular/core';
import { IconoComponent } from './icono.component';

// Cada barra, con su propio identificador para su instrucción.
let deslizadores = 0;

@Component({
  selector: 'app-deslizador',
  imports: [IconoComponent],
  template: `
    <!-- Barra que se desliza entera para confirmar un acto firmado. El
         recorrido y el pulgar van en el color del acto: el acento, que es el
         azul de una firma a pluma, porque deslizarla es firmar, y el del
         peligro si destruye. Sin «overflow-hidden», que aplanaría un lado del
         pulgar. Su alto es el ancho del pulgar, y si el rótulo pide más, por la
         letra o el espaciado de quien lee, crece, y el pulgar con ella.
         Teclado (decálogo E.2): flechas, End confirma, Home o Escape sueltan.
         Sin arrastrar (WCAG 2.5.7): un toque arma y otro confirma. -->
    <div
      class="barra-esquinas relative grid grid-cols-1 w-full select-none touch-none bg-primario" style="transform: translateZ(0); will-change: transform;" [style.min-height.px]="pulgar" [style.--pulgar.px]="pulgar" tabindex="0" role="slider" [attr.aria-label]="acto()" [attr.aria-describedby]="descripcion()" [attr.aria-disabled]="bloqueado() ? 'true' : null" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="avance()" [attr.aria-valuetext]="textoAccesible()" (keydown)="alPulsarTecla($event)" (pointerdown)="alApretar()" (click)="alTocarBarra($event)" (pointermove)="alArrastrar($event)" (pointerup)="acabarArrastre($event)" (pointercancel)="cancelarArrastre($event)" (lostpointercapture)="cancelarArrastre($event)" (blur)="cancelarArrastre()">

      <!-- Recorrido: 2 px más ancho y desplazado a la izquierda, para que su
           borde redondeado quede bajo el pulgar. -->
      <div
        class="barra-relleno barra-esquinas absolute inset-y-0 -left-[2px] pointer-events-none z-0" [class.bg-peligro]="!bloqueado() && tono() === 'peligro'" [class.bg-acento]="!bloqueado() && tono() === 'firma'" [class.bg-borde-control]="bloqueado()" [class.snap-transition]="!arrastrando" [style.width.px]="anchoDelRelleno() + 2"></div>

      <!-- Rótulo centrado en la barra, como la pista y la cuenta del duelo. Su
           caja («barra-rotulo») deja a la izquierda el sitio del pulgar, para
           que este no lo tape, y a la derecha otro igual, que cede si el rótulo
           no cabe; si ni así, parte renglón. -->
      <div class="barra-rotulo relative flex items-center justify-center pointer-events-none z-10">
        <span class="text-pequeno md:text-base font-semibold text-sobre-primario text-center text-balance">
          {{ rotulo() }}
        </span>
      </div>

      <!-- El rótulo de la barra armada, que es el más largo, sin verse: le
           reserva su alto, para que no salte entre los dos toques. -->
      <div aria-hidden="true" class="barra-rotulo invisible flex">
        <div class="text-pequeno md:text-base font-semibold text-center text-balance">{{ rotuloArmado() }}</div>
      </div>

      <!-- Copia visual del rótulo recortada al recorrido, con el ancho de la
           barra para que no se reajuste al avanzar. -->
      <div aria-hidden="true" class="absolute inset-y-0 left-0 overflow-hidden pointer-events-none z-20" [class.snap-transition]="!arrastrando" [style.width.px]="anchoDelRelleno()">
        <div class="barra-rotulo absolute inset-y-0 left-0 flex items-center justify-center"
             [style.width.px]="ancho()">
          <span class="barra-copia text-pequeno md:text-base font-semibold text-sobre-primario text-center text-balance">
            {{ rotulo() }}
          </span>
        </div>
      </div>

      <!-- Cómo confirmar: la descripción de la barra, que se oye tras su
           nombre, con una pausa, y no un inciso en él. Oculta: solo la lee
           quien la cita. -->
      <span [id]="idDeLaInstruccion" hidden>Para confirmar con el teclado, desliza con las flechas hasta el final o pulsa Fin. Con el dedo o el ratón, pulsa y vuelve a pulsar.</span>

      <!-- Pulgar en la capa más alta, para que el arrastre no empiece sobre el
           rótulo. -->
      <div
        class="barra-pulgar barra-esquinas absolute inset-y-0 flex items-center justify-center z-30" [style.width.px]="pulgar" [class.cursor-grab]="!bloqueado()" [class.active:cursor-grabbing]="!bloqueado()" [class.cursor-not-allowed]="bloqueado()" [class.bg-peligro]="!bloqueado() && tono() === 'peligro'" [class.bg-acento]="!bloqueado() && tono() === 'firma'" [class.bg-borde-control]="bloqueado()" [class.snap-transition]="!arrastrando" [style.left.px]="posicion() - 2" (pointerdown)="empezarArrastre($event)" (touchend)="callarElClic($event)">
        @if (bloqueado()) {
          <!-- Reloj durante la espera, para que no parezca una avería. -->
          <app-icono nombre="reloj" clase="text-sobre-primario" />
        } @else {
          <app-icono nombre="flecha-derecha" clase="text-sobre-primario" />
        }
      </div>
    </div>
  `,
  // La transición va aquí porque en la hoja global perdería por especificidad.
  // Las reglas de colores forzados de recorrido, rótulo y pulgar sí van en la
  // hoja global.
  //
  // Las esquinas de la barra, del recorrido y del pulgar miden medio ancho de
  // este, y no medio alto, para que casen también cuando la barra crece.
  //
  // La caja del rótulo es también la de su copia y la del que reserva el alto,
  // para que los tres se partan por el mismo sitio. El hueco de la derecha mide
  // lo que el pulgar, y cede hasta 8 px antes de que el rótulo, que no encoge,
  // parta renglón. Arriba y abajo deja 1 px, como el borde de la pista del
  // duelo, para que las dos midan lo mismo.
  styles: [`
    .snap-transition {
      transition: left var(--paso-largo) var(--curva), width var(--paso-largo) var(--curva);
    }
    .barra-esquinas { border-radius: calc(var(--pulgar) / 2); }
    .barra-rotulo { grid-area: 1 / 1; padding: 1px 8px 1px var(--pulgar); overflow-wrap: anywhere; }
    .barra-rotulo::after { content: ''; flex: 0 1 calc(var(--pulgar) - 8px); }
    .barra-rotulo > * { flex: none; max-width: 100%; }
  `]
})
export class DeslizadorComponent implements AfterViewInit, OnDestroy {
  acto = input.required<string>();
  // Peligro si destruye (olvidar, retirar); si no, firma (votar, firmar,
  // editar), en el acento.
  tono = input<'peligro' | 'firma'>('firma');
  confirmada = output<void>();

  // Bloqueada (salas con espera obligatoria): sin gesto, en gris y con reloj.
  // No se atenúa entera, para no bajar el contraste del rótulo.
  bloqueado = input<boolean>(false);
  // Qué se está esperando, para quien no la ve.
  motivoBloqueo = input<string>('');

  // Id de un texto que describe el acto (por ejemplo, el mensaje final de la
  // sala de publicación, que con el tabulador no se oiría).
  descritoPor = input<string | null>(null);

  arrastrando = false;
  origenX = 0;
  // Inicio del gesto: toque y arrastre se distinguen por el desplazamiento del
  // dedo, no por la posición del pulgar, que armado ya ha avanzado.
  private inicioX = 0;
  private inicioY = 0;
  // El ancho del pulgar, en píxeles, que es también el alto mínimo de la barra:
  // lo pinta la plantilla, y lo descuentan el recorrido, su relleno y la caja
  // del rótulo (`--pulgar`).
  readonly pulgar = 56;
  // Sin margen inicial: el recorrido es la barra entera, menos el pulgar.
  posicion = signal(0);
  get recorrido() { return Math.max(0, this.ancho() - this.pulgar); }
  ancho = signal(0);

  // El recorrido llega al borde delantero del pulgar (su posición más su lado)
  // para que no asome un hueco entre los dos.
  anchoDelRelleno = computed(() => this.posicion() + this.pulgar);

  // Confirmar sin arrastrar (WCAG 2.5.7): el primer toque, o un arrastre
  // mínimo, la arma (empuja el pulgar y lo devuelve); el segundo confirma si
  // llega tras `PAUSA_ENTRE_TOQUES`, para que un doble clic no baste. No
  // caduca; se desarma al salir de la barra, con Escape, Home, flechas o un
  // arrastre real.
  readonly armada = signal(false);
  private armadaEn = 0;
  private static readonly PAUSA_ENTRE_TOQUES = 400;
  // Con la barra armada, el rótulo sigue nombrando el acto.
  readonly rotuloArmado = computed(() => `Pulsa otra vez: ${this.acto()}`);
  readonly rotulo = computed(() => this.armada() && !this.bloqueado() ? this.rotuloArmado() : this.acto());
  private temporizadorDelEmpuje?: ReturnType<typeof setTimeout>;

  // Toque fuera del pulgar; el del pulgar lo atiende `acabarArrastre`. El clic
  // que el navegador manda al soltar un arrastre cortado con Escape no cuenta:
  // la armaría. Si ese clic no llega a la barra, la marca se olvida al apretar.
  private gestoCortado = false;
  alApretar() { this.gestoCortado = false; }
  alTocarBarra(evento: Event) {
    if (this.gestoCortado) { this.gestoCortado = false; return; }
    if ((evento.target as Element | null)?.closest?.('.barra-pulgar')) return;
    this.alTocar(evento.timeStamp);
  }

  private alTocar(instante: number) {
    if (this.arrastrando || this.bloqueado() || this.confirmando) return;
    this.medir();
    if (this.recorrido <= 0) return;
    if (!this.armada()) {
      this.armada.set(true);
      this.armadaEn = instante;
      clearTimeout(this.temporizadorDelEmpuje);
      this.posicion.set(Math.min(this.recorrido * 0.25, 72));
      this.temporizadorDelEmpuje = setTimeout(() => { if (!this.arrastrando && !this.confirmando) this.posicion.set(0); }, 350);
      return;
    }
    if (instante - this.armadaEn < DeslizadorComponent.PAUSA_ENTRE_TOQUES) return;
    this.confirmar();
  }

  private desarmar() {
    this.armada.set(false);
    clearTimeout(this.temporizadorDelEmpuje);
  }

  avance = computed(() => this.recorrido > 0 ? Math.round((this.posicion() / this.recorrido) * 100) : 0);

  // El nombre es el acto, que empieza por el rótulo visible, como pide el
  // control por voz; cómo confirmar va en la descripción, delante de la que
  // pase quien la usa. Con la barra bloqueada, la instrucción de deslizar no
  // funcionaría (decálogo E.2) y no se dice: el motivo, una vez, en el valor.
  readonly idDeLaInstruccion = `instruccion-del-deslizador-${++deslizadores}`;
  descripcion = computed(() => [this.bloqueado() ? null : this.idDeLaInstruccion, this.descritoPor()].filter(Boolean).join(' ') || null);

  // El motivo del bloqueo y el estado armado van en el valor, que es lo que se
  // anuncia con el foco en la barra; el rótulo visible no se lee.
  textoAccesible = computed(() =>
    this.bloqueado() && this.motivoBloqueo() ? this.motivoBloqueo()
      : this.armada() ? 'Pulsa otra vez para confirmar' : null);

  private raiz = inject(ElementRef);
  private observador?: ResizeObserver;
  private temporizadorDeLaVuelta?: ReturnType<typeof setTimeout>;
  private punteroActivo: number | null = null;
  private conLaCaptura: HTMLElement | null = null;
  private confirmando = false;
  private destruida = false;

  ngAfterViewInit() {
    this.medir();
    this.observador = new ResizeObserver(() => this.medir());
    this.observador.observe(this.raiz.nativeElement.querySelector('[role="slider"]'));
  }

  ngOnDestroy() {
    this.destruida = true;
    this.observador?.disconnect();
    clearTimeout(this.temporizadorDeLaVuelta);
    clearTimeout(this.temporizadorDelEmpuje);
    this.soltarPuntero();
  }

  medir(): boolean {
    const contenedor = this.raiz.nativeElement.querySelector('[role="slider"]');
    if (!contenedor || contenedor.clientWidth === this.ancho()) return false;
    // Un cambio de ancho cancela el gesto, para que no se confirme porque el
    // final se haya acercado al dedo.
    this.cancelarArrastre();
    this.ancho.set(contenedor.clientWidth);
    return true;
  }

  empezarArrastre(evento: PointerEvent) {
    if (this.bloqueado()) return;
    if (!evento.isPrimary || evento.button !== 0 || this.confirmando || this.arrastrando) return;
    this.medir();
    if (this.recorrido <= 0) return;
    evento.preventDefault();
    const destino = evento.currentTarget as HTMLElement;
    destino.closest<HTMLElement>('[role="slider"]')?.focus({ preventScroll: true });
    clearTimeout(this.temporizadorDelEmpuje);
    this.arrastrando = true;
    this.punteroActivo = evento.pointerId;
    this.conLaCaptura = destino;
    this.inicioX = evento.clientX;
    this.inicioY = evento.clientY;
    this.origenX = evento.clientX - this.posicion();
    destino.setPointerCapture(evento.pointerId);
  }

  alArrastrar(evento: PointerEvent) {
    if (!this.arrastrando || evento.pointerId !== this.punteroActivo) return;
    // Un evento puede llegar antes que ResizeObserver: se comprueba el ancho
    // real para no completar un gesto obsoleto.
    if (this.medir()) return;
    // El bloqueo puede cambiar durante el gesto.
    if (this.bloqueado()) { this.cancelarArrastre(); return; }
    evento.preventDefault();
    this.moverA(evento.clientX);
  }

  moverA(clientX: number) {
    this.posicion.set(Math.max(0, Math.min(this.recorrido, clientX - this.origenX)));
  }

  acabarArrastre(evento: PointerEvent) {
    if (!this.arrastrando || evento.pointerId !== this.punteroActivo) return;
    if (this.medir()) return;
    // El bloqueo puede cambiar durante el gesto.
    if (this.bloqueado()) { this.cancelarArrastre(); return; }
    this.moverA(evento.clientX);
    const llegoAlFinal = this.recorrido > 0 && this.posicion() >= this.recorrido * 0.90;
    // Un arrastre mínimo cuenta como toque. Uno de arriba abajo, no: así
    // empieza quien quiere mover la página, que ahí no se mueve, y al repetirlo
    // confirmaría sin querer.
    const casiNada = Math.abs(evento.clientX - this.inicioX) < Math.min(this.recorrido * 0.15, 40) && Math.abs(evento.clientY - this.inicioY) < 40;
    this.soltarPuntero();
    if (llegoAlFinal) this.confirmar();
    else if (casiNada) {
      this.posicion.set(0);
      this.alTocar(evento.timeStamp ?? 0);
    } else {
      this.desarmar();
      this.posicion.set(0);
    }
  }

  // El toque en el pulgar confirma al levantar el dedo, y el navegador manda
  // después su clic, con la pantalla ya cambiada: caería en lo que quede
  // debajo, como una tarjeta del duelo siguiente, que saldría elegida. Un
  // arrastre no lo manda, y su final no siempre se deja cancelar.
  callarElClic(evento: Event) {
    if (evento.cancelable) evento.preventDefault();
  }

  cancelarArrastre(evento?: PointerEvent) {
    // Solo cancela el puntero que inició el gesto, para no borrar un recorrido
    // nuevo. Sin evento (blur, Escape, cambio de tamaño) cancela y desarma.
    if (evento && evento.pointerId !== this.punteroActivo) return;
    this.soltarPuntero();
    if (!evento) this.desarmar();
    if (!this.confirmando) this.posicion.set(0);
  }

  private soltarPuntero() {
    const puntero = this.punteroActivo;
    const destino = this.conLaCaptura;
    this.arrastrando = false;
    this.punteroActivo = null;
    this.conLaCaptura = null;
    if (puntero !== null && destino?.hasPointerCapture(puntero)) destino.releasePointerCapture(puntero);
  }

  // Flechas por décimas; End confirma; Home y Escape cancelan, también un
  // arrastre. Una tecla mantenida no repite la confirmación.
  alPulsarTecla(evento: KeyboardEvent) {
    // Se ignoran atajos con modificadores y la composición: Ctrl+End no debe
    // ejecutar el acto.
    if (evento.ctrlKey || evento.altKey || evento.metaKey || evento.shiftKey || evento.isComposing) return;
    if (!['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'End', 'Home', 'Escape'].includes(evento.key)) return;
    // Con la barra bloqueada, el teclado no confirma. Se sale antes de
    // `preventDefault` para no quitarle a la página su End.
    if (this.bloqueado()) return;
    evento.preventDefault();
    if (evento.key === 'Home' || evento.key === 'Escape') {
      // Si suelta un arrastre, desarma o devuelve el pulgar que movieron las
      // flechas, Escape no se propaga: en la sala desharía además la elección.
      // Si no, sigue y la deshace.
      if (evento.key === 'Escape' && (this.arrastrando || this.armada() || this.posicion() > 0)) evento.stopPropagation();
      if (this.arrastrando) this.gestoCortado = true;
      this.cancelarArrastre();
      return;
    }
    // Pasar a las flechas desarma y devuelve el pulgar al inicio.
    if (this.armada()) { this.desarmar(); this.posicion.set(0); }
    if (this.confirmando || this.arrastrando || evento.repeat) return;
    if (this.medir() || this.recorrido <= 0) return;
    const actual = this.avance();
    switch (evento.key) {
      case 'ArrowRight':
      case 'ArrowUp': {
        const siguiente = Math.min(100, actual + 10);
        this.posicion.set(this.recorrido * siguiente / 100);
        if (siguiente === 100) this.confirmar();
        break;
      }
      case 'ArrowLeft':
      case 'ArrowDown':
        this.posicion.set(this.recorrido * Math.max(0, actual - 10) / 100);
        break;
      case 'End':
        this.confirmar();
        break;
    }
  }

  private confirmar() {
    if (this.bloqueado() || this.confirmando || this.destruida || this.recorrido <= 0) return;
    this.desarmar();
    this.confirmando = true;
    this.posicion.set(this.recorrido);
    // Antes de emitir: el receptor puede destruir el componente y ngOnDestroy
    // ha de poder cancelar el temporizador.
    this.temporizadorDeLaVuelta = setTimeout(() => {
      this.confirmando = false;
      this.posicion.set(0);
      this.temporizadorDeLaVuelta = undefined;
    }, 400);
    this.confirmada.emit();
  }
}
