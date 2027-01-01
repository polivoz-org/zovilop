import { Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, inject, input, output, signal } from '@angular/core';
import type { Signal } from '@angular/core';
import { BotonDirective } from './boton.directive';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PolivozService } from '../../services/polivoz.service';
import { CODIGO_EN_LETRA, LARGO_DEL_CODIGO, INTENTOS_DEL_CODIGO } from '../../services/alta';
import { enLetra } from '../../services/cifras';
import { conListaCongelada } from '../../services/reglas';
import { IconoComponent } from './icono.component';
import { RecuadroComponent } from './recuadro.component';
import { Aviso, AvisoComponent } from './aviso.component';
import type { GrupoDelDirectorio } from '../../services/tipos';
import { escribirA } from '../vistas-de-comunicacion';
import { enfocador, enfocarTrasPintar } from './foco';
import { alguienQueCoteja, noSeGuardo } from './rotulos';
import { PorRevisarComponent } from './por-revisar.component';
import { OtraVezDirective } from './otra-vez.directive';

// Tercer paso del alta: el titular activa su cuenta con el código personal
// recibido tras el cotejo. Va en los Inicios de la casa y en las salas que
// exigen la cuenta activada.

// La confirmación va en el aviso flotante, que no ocupa sitio en la página y
// no desplaza lo de debajo al irse. Las salas mantienen la tarjeta ese tiempo
// antes de retirarla.
const CUENTA_VERIFICADA = 'Cuenta activada.';

// Lo que la sala de publicación y la de votación hacen con su tarjeta al
// activarse la cuenta en ella: la mantienen a la vista lo que dura su aviso,
// medido con otro sin pintar. La señal dice si dura, y `encender()` se llama al
// activarse. Se crea al construir la sala (pide `inject`), y se calla con ella.
export function trasActivarse(): Signal<boolean> & { encender(): void } {
  const aviso = new Aviso();
  inject(DestroyRef).onDestroy(() => aviso.calla());
  return Object.assign(computed(() => !!aviso.texto()), { encender: () => aviso.di(CUENTA_VERIFICADA) });
}

let tarjetas = 0;

// Con la cuenta activada, no genera caja: solo le queda el aviso, que flota.
// Así no deja margen en la pila del Inicio y el «Ahora» que la releva ocupa su
// sitio.
@Component({
  selector: 'app-activar-cuenta',
  imports: [OtraVezDirective, AvisoComponent, BotonDirective, FormsModule, RouterLink, IconoComponent, RecuadroComponent, PorRevisarComponent],
  host: { class: 'block', '[style.display]': "estado().estado === 'VERIFICADA' ? 'contents' : null" },
  template: `
    @if (estado().estado !== 'VERIFICADA') {
      <!-- En Inicio, como «Ahora»; en las salas, como el cartel de una puerta
           cerrada (app-cartel), al ancho de lectura y sin caja: el sello junto
           al título, y debajo, a lo ancho, qué pasa y qué hacer. -->
      <section [attr.data-ahora]="enAhora() ? '' : null" [attr.data-acto]="enAhora() && acto() ? '' : null"
        [attr.aria-labelledby]="id" [class]="caja()">
        @if (enAhora()) {
          <p class="epigrafe flex items-center gap-2 mb-2">Ahora</p>
          <h2 [id]="id" class="text-titulo-3 text-texto mb-1.5">{{ titulo() }}</h2>
        } @else {
          <div class="flex flex-wrap items-start gap-3 mb-3">
            <div data-sello class="w-10 h-10 shrink-0 rounded-control flex items-center justify-center bg-superficie-hundida text-texto">
              <app-icono nombre="llave" />
            </div>
            <h2 [id]="id" class="min-w-0 flex-[1_1_11.5rem] mt-[calc((2.5rem_-_1lh)/2)] text-titulo-3 text-texto">{{ titulo() }}</h2>
          </div>
        }
        <div class="min-w-0">
          @if (estado().estado === 'CODIGO_EMITIDO') {
            <p class="mb-4" [class]="claseTexto()">
              {{ estado().emitidoPor }} cotejó tu identidad y te entregó en mano tu código personal, de {{ CODIGO_EN_LETRA }}. Introdúcelo {{ proposito() }}.
            </p>
            <!-- En uso real, el código llega en mano, y ninguna pantalla se lo
                 enseña a su titular: aquí va en el recuadro de la DEMO, como la
                 clave de alta en el acceso. Se lee del estado de la cuenta: se
                 genera al azar, y uno fijo, el sembrado, no la activaría. El
                 enlace solo lo escribe en el campo (activar lo sigue haciendo
                 quien pulsa) y lleva el foco al botón, para que baste Intro. -->
            <app-recuadro tono="demo" class="mb-4">
              Sin entrega en mano, la DEMO te dice tu código personal: <span class="sello font-semibold">{{ estado().codigo }}</span>.
              <!-- El punto, dentro del botón y pegado a su última palabra: si el
                   botón se parte, no se queda solo al otro lado. -->
              <button type="button" data-escribir-codigo (click)="escribirCodigo(boton)" class="enlace font-semibold text-left">Escribirlo en el <span class="whitespace-nowrap">campo<span class="inline-block" aria-hidden="true">.</span></span></button>
            </app-recuadro>
            <!-- Con rótulo visible: el texto de ejemplo desaparece al
                 escribir. En papel, ni el campo ni su rótulo: el código ya
                 va en la frase de encima. -->
            <label data-no-imprimir [for]="id + '-codigo'" class="rotulo-campo">Código personal</label>
            <!-- El campo y su acto, en un renglón si caben, y si no, uno bajo
                 otro: se mide el formulario («@container»), y con la letra
                 grande apila antes. El error va debajo del campo, como en
                 todos, y no del botón: apilados, entre los dos; en un
                 renglón, en uno propio bajo la fila («order-last»). Igual que
                 el nombre de la casa y «Renombrar». -->
            <form data-no-imprimir (ngSubmit)="activar()" class="@container flex flex-wrap gap-x-3">
              <input #campoCodigo [id]="id + '-codigo'" aria-required="true" type="text" name="codigo" [attr.aria-invalid]="error() ? true : null" [attr.aria-describedby]="error() ? id + '-error' : null" [ngModel]="codigo" (ngModelChange)="alEscribir($event, campoCodigo)" inputmode="numeric" autocomplete="one-time-code" spellcheck="false"
                class="entrada sello basis-full @sm:basis-44 p-3 text-center text-entradilla">
              @if (error()) {
                <p *zvOtraVez="error()" [id]="id + '-error'" role="alert" class="basis-full @sm:order-last error-campo">{{ error() }}</p>
              }
              <!-- Apagado sin soltar el foco, como «Convocar»: el tabulador y el
                   lector de pantalla lo alcanzan, y debajo se dice lo que
                   falta, con el enlace al campo. -->
              <button #boton type="submit" zvBoton [tamano]="52" class="basis-full @sm:basis-auto mt-3 @sm:mt-0"
                [attr.aria-disabled]="codigoCompleto() ? null : 'true'" [attr.aria-describedby]="codigoCompleto() ? null : id + '-por-activar'">
                Activar cuenta
              </button>
              @if (!codigoCompleto()) {
                <app-por-revisar [id]="id + '-por-activar'" para="activarla" class="basis-full @sm:order-last mt-2"
                  [campos]="[{ rotulo: 'el código de ' + CODIGO_EN_LETRA, campo: '#' + id + '-codigo', falta: true }]" />
              }
            </form>
          } @else if (estado().estado === 'RECHAZADA') {
            <!-- Declinada no es «pendiente de cotejo»: no llegará código.
                 Se dice quién la declinó, el motivo y cómo volver; el botón
                 de debajo escribe a esa persona o, si ya no puede
                 devolverla, a quien coteja en la casa. -->
            <p [class]="claseTexto()">
              {{ estado().declinadaPor }} declinó tu alta por este motivo: <span class="italic">«{{ estado().motivo }}»</span>. Mientras siga así, no recibirás código y las salas seguirán cerradas para ti. Si crees que es un error,@if (quienDeclino()) { escríbele: puede devolver tu alta a la cola.} @else if (servicio.quienMeCoteja().rol === 'Gestor') { escribe a los Gestores: cualquiera de ellos puede devolverla a la cola.} @else { escribe al Anfitrión: puede devolverla a la cola.}
            </p>
          } @else {
            <!-- Coteja un Gestor de la casa que pueda cotejarla o, si no
                 queda ninguno, su Anfitrión: a ese se acude, y a ese escribe
                 el botón de debajo. -->
            <div class="space-y-2" [class]="claseTexto()">
              @for (parrafo of textoPendiente(); track $index) { <p>{{ parrafo }}</p> }
            </div>
          }
          @if (aQuienEscribir(); as a) {
            <div class="mt-4">
              <a zvBoton routerLink="/comunicacion" [fragment]="a.grupo" [queryParams]="a.para ? { para: a.para } : null">{{ a.rotulo }}</a>
            </div>
          }
          <!-- En la DEMO, se puede entrar como quien coteja y cotejar el alta.
               Sin otro Gestor que pueda, se entra como Anfitrión: entrar como
               Gestor se rechazaría. Al fundador le emite el código un
               Técnico, si el servicio tiene alguno. La vuelta se dice entera:
               «atrás» y «Cambiar al modo participación» abren el Inicio de
               quien cotejó, igual que este y sin el código. -->
          @if (estado().estado === 'PENDIENTE' && !sinTecnicos()) {
            <p class="mt-4 nota-demo text-pequeno font-normal">
              <span class="recuadro-marca">DEMO</span>
              <span>Puedes ponerte en su lugar: entra como {{ servicio.quienMeCoteja().rol }} desde la
                <a routerLink="/login" class="enlace font-semibold">pantalla de acceso</a>@if (sustituta()) { y pulsa «Reemitir código» en Espacios.} @else {@if (faseDeEstaCasa(); as fase) {, en la fase de {{ fase }},} y coteja esta alta en su sala de Verificación.} Después, cierra la sesión y entra otra vez como {{ servicio.miRol() }}: la DEMO te dirá tu código.</span>
            </p>
          }
        </div>
      </section>
    }
    <!-- La confirmación, con su región siempre puesta; flota y no mueve
         nada. -->
    <app-aviso [texto]="aviso.texto()" />
  `
})
export class ActivarCuentaComponent {
  // El largo del código, en letra, como lo dice la regla.
  readonly CODIGO_EN_LETRA = CODIGO_EN_LETRA;
  servicio = inject(PolivozService);

  // Para qué sirve activarla, tras «Introdúcelo»: lo dice cada Inicio y cada
  // sala que lleva la tarjeta.
  readonly proposito = input.required<string>();
  // `ahora`, en los Inicios, donde activarla es lo que toca hacer; `aviso`, en
  // las salas, donde cierra el paso.
  marco = input<'aviso' | 'ahora'>('aviso');
  readonly enAhora = computed(() => this.marco() === 'ahora');
  readonly caja = computed(() => this.enAhora() ? 'ahora @container' : '@container mb-10 max-w-lectura');
  // Qué pasa, en el título.
  readonly titulo = computed(() => {
    const { estado } = this.estado();
    return estado === 'CODIGO_EMITIDO' ? 'Activa tu cuenta'
      : estado === 'RECHAZADA' ? 'Tu alta quedó declinada'
      : 'Cuenta pendiente de cotejo';
  });
  // En el Inicio, la frase va en el color del texto y a la medida de lectura,
  // como la de cualquier otro «Ahora» (`ahora.component.ts`): es lo que toca
  // hacer, no lo que lo acompaña. En la sala va como la del cartel, cuya caja
  // ya pone la medida: no es un aviso, sino la puerta.
  readonly claseTexto = computed(() => this.enAhora() ? 'text-base text-texto max-w-lectura' : 'text-texto-suave');
  readonly id = `activar-cuenta-${++tarjetas}`;

  estado = this.servicio.miCuenta;

  // La tarjeta pendiente dice a quién acudir (`quienMeCoteja`) y, en las salas,
  // `porQue`: por qué sin código no se entra. Al Anfitrión sin Gestor que lo
  // coteje, el código se lo emite el servicio: una frase la sustituye entera,
  // sin botón. Si el servicio se ha quedado sin Técnicos, dice quién los
  // nombra, y la nota de la DEMO se calla: no hay nadie en cuyo lugar entrar.
  readonly sinTecnicos = computed(() => this.servicio.quienMeCoteja().rol === 'Técnico' && !this.servicio.hayRolDelServicio('Técnico'));
  readonly sustituta = computed(() => this.servicio.quienMeCoteja().rol !== 'Técnico' ? null
    : this.sinTecnicos() ? 'Hoy el servicio no tiene Técnicos: los nombra la Dirección. El que nombre te entregará tu código personal.'
    : 'Un Técnico del servicio te entregará tu código personal.');
  porQue = input('');
  // Un código anulado se dice delante; al fundador, sin hablarle de la cola,
  // porque en su casa aún no coteja nadie. En un párrafo, a quién acudir; en
  // otro, hasta cuándo y por qué.
  readonly textoPendiente = computed(() => {
    const anulado = this.estado().codigoAnulado
      ? `Tu código anterior quedó anulado tras ${enLetra(INTENTOS_DEL_CODIGO)} intentos fallidos`
      : '';
    const pendiente = this.sustituta();
    if (pendiente !== null) return [[anulado && anulado + '.', pendiente].filter(Boolean).join(' ')];
    const quien = this.servicio.quienMeCoteja();
    return [
      [anulado && anulado + ', y tu alta volvió a la cola.',
        quien.rol === 'Gestor'
          ? `Acude a ${alguienQueCoteja(quien)} de tu casa para el cotejo de identidad: te entregará tu código personal.`
          : 'Acude al Anfitrión de tu casa para el cotejo de identidad: te entregará tu código personal.'],
      [this.plazo(), this.porQue()]
    ].map(frases => frases.filter(Boolean).join(' ')).filter(Boolean);
  });

  // Hasta cuándo cuenta el cotejo para este comicio: el censo se fija al
  // abrirse la Votación, y lo cotejado después ya solo cuenta para los
  // siguientes. Quien coteja lo lee en su Inicio (`plazoDelCotejo`), y quien
  // espera, aquí; si no, se enteraría al pasar el plazo
  // (`censoFijadoSinCotejo`). Usa las palabras de quien coteja, y dice que
  // el ámbito puede dejarlo fuera.
  readonly plazo = computed(() => {
    if (conListaCongelada(this.servicio.fase()) || this.estado().estado !== 'PENDIENTE') return '';
    return `La Votación se abrirá el ${this.servicio.plazoDelHito('finPublicacion')}. Si te cotejan antes y el ámbito de este comicio te alcanza, entrarás en su censo.`;
  });

  // Quien declinó el alta, con su grupo del directorio, si sigue de Gestor o de
  // Anfitrión: puede devolverla a la cola. Si no, quien coteja en la casa.
  readonly quienDeclino = computed<{ nombre: string; grupo: GrupoDelDirectorio } | null>(() => {
    const { estado, declinadaPor } = this.estado();
    if (estado !== 'RECHAZADA' || !declinadaPor) return null;
    const rol = this.servicio.estadoDeLaCuenta(declinadaPor).rol;
    return rol === 'Gestor' ? { nombre: declinadaPor, grupo: 'gestores' }
      : rol === 'Anfitrión' ? { nombre: declinadaPor, grupo: 'anfitrion' } : null;
  });

  // A quién escribir. Pendiente, a quien coteja, en su grupo del directorio.
  // Declinada, a quien la declinó, con el redactor ya dirigido a esa persona, o
  // si ya no coteja, como pendiente.
  readonly aQuienEscribir = computed<{ grupo: GrupoDelDirectorio; para: string | null; rotulo: string } | null>(() => {
    const { estado } = this.estado();
    if (estado === 'PENDIENTE' && this.sustituta()) return null;
    if (estado !== 'PENDIENTE' && estado !== 'RECHAZADA') return null;
    const quien = estado === 'RECHAZADA' ? this.quienDeclino() : null;
    if (quien) return { grupo: quien.grupo, para: quien.nombre, rotulo: `Escribir a ${quien.nombre}` };
    const { grupo } = this.servicio.quienMeCoteja();
    return { grupo, para: null, rotulo: escribirA(grupo) };
  });

  // La fase que se elige en el acceso para venir a esta casa: la de su comicio,
  // salvo que, en esa fase, el acceso lleve al de otra casa (`comicioEnFase`).
  readonly faseDeEstaCasa = computed(() => {
    const s = this.servicio, fase = s.fase(), id = fase && s.comicioEnFase(fase);
    return id && s.casaDelComicio(id) === s.casaActiva() ? fase : null;
  });

  // Con algo que hacer, la tarjeta es el acto del Inicio, con su caja y su
  // punto: activar la cuenta o escribir a quien puede cotejarla o devolverla.
  readonly acto = computed(() => this.estado().estado === 'CODIGO_EMITIDO' || this.aQuienEscribir() !== null);

  // Al activar la cuenta, para que la sala sirva lo que antes no podía.
  verificada = output<void>();

  codigo = '';
  error = signal('');
  readonly aviso = new Aviso();
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly inyector = inject(Injector);
  private readonly enfocar = enfocador();

  // Solo cifras, y seis: se pega como venga («123 456», «123-456»). Por eso el
  // campo no lleva tope de caracteres, que cortaría «123 456» en «123 45».
  alEscribir(valor: string, campo: HTMLInputElement) {
    const limpio = (valor ?? '').replace(/\D/g, '').slice(0, LARGO_DEL_CODIGO);
    this.codigo = limpio;
    if (campo.value !== limpio) campo.value = limpio;
    this.error.set('');
  }

  escribirCodigo(boton: HTMLButtonElement) {
    this.codigo = this.estado().codigo ?? '';
    this.error.set('');
    // Tras el pintado, que lo enciende: si se enfocara antes, el lector de
    // pantalla lo diría apagado.
    afterNextRender(() => boton.focus(), { injector: this.inyector });
  }

  // Si el código tiene ya sus cifras: sin ellas, el botón se apaga sin soltar
  // el foco y pulsarlo no hace nada.
  codigoCompleto(): boolean { return this.codigo.trim().length === LARGO_DEL_CODIGO; }

  activar() {
    if (!this.codigoCompleto()) return;
    const activada = this.servicio.activarConCodigo(this.codigo);
    if (activada === 'ok') {
      this.codigo = '';
      this.error.set('');
      this.aviso.di(CUENTA_VERIFICADA);
      this.verificada.emit();
      if (this.enAhora()) this.enfocarLoQueToca();
    } else if (activada === 'sin-guardar') {
      // El código sigue en su campo, para volver a intentarlo.
      this.aviso.di(noSeGuardo('comprobar tu código', 'el intento no constaría'));
    } else if (activada !== 'codigo-erroneo') {
      // El último intento anula el código (`alta.ts`): el campo se va con él.
      this.codigo = '';
      this.error.set('');
      // El fundador no tiene en su casa a quien pedirlo: se lo emite el servicio.
      this.aviso.di(this.servicio.codigoDelServicio()
        ? 'Has agotado los intentos: tu código ha quedado anulado.' + (this.sinTecnicos() ? '' : ' Pide otro a un Técnico del servicio.')
        : 'Has agotado los intentos: tu código ha quedado anulado y tu alta vuelve a la cola. Pide otro a quien coteja.');
      // El foco, al botón que escribe a quien coteja o, sin él, al título de la
      // tarjeta, que ya dice qué ha pasado.
      this.enfocar('section a[zvBoton]', 'section h2');
    } else {
      // Con uno solo no se habla de agotarlos: el siguiente fallo anula el
      // código. Un aviso de antes, de que no se pudo comprobar, ya no vale.
      this.aviso.calla();
      const quedan = this.servicio.intentosDelCodigo();
      this.error.set(`Código incorrecto. ${quedan === 1 ? 'Te queda un intento: si fallas, el código se anula' : `Te quedan ${quedan} intentos: al agotarlos, el código se anula`}. Compruébalo con quien te lo entregó.`);
    }
  }

  // En Inicio la tarjeta se va con el botón enfocado: el foco pasa, tras
  // pintar, al botón del «Ahora» que la releva o, sin acto, a su renglón. Las
  // salas enfocan lo que sirven.
  private enfocarLoQueToca() {
    enfocarTrasPintar(this.raiz.nativeElement.closest('main') ?? document.body, this.inyector,
      '[data-ahora] [data-siguiente-paso]', 'app-ahora [data-ahora]');
  }
}
