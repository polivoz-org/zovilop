import { Component, ElementRef, OnInit, computed, input, output, signal, viewChild } from '@angular/core';
import { DialogoDirective } from './dialogo.directive';
import { RecuadroComponent } from './recuadro.component';
import { BotonDirective } from './boton.directive';
import { IconoComponent } from './icono.component';
import { FormsModule } from '@angular/forms';
import { EN_UN_MAC, componiendo } from './atajo';
import { LARGO_DE_UN_MENSAJE } from '../../services/mensajeria';
import { nexoAnte } from '../../services/nucleo';
import { caracteresDe, enRenglones } from '../../services/texto';
import { CuentaDelLargoComponent } from './cuenta-del-largo.component';
import { OtraVezDirective } from './otra-vez.directive';

// Diálogo de redacción del canal de contacto y denuncia entre roles, sobre la
// tabla de Comunicación.
//
// Es un <dialog> con `zvDialogo` (showModal: foco atrapado, Escape, fondo
// inerte y foco devuelto). El clic de fuera solo cierra si no hay nada escrito.
@Component({
  selector: 'app-redaccion',
  imports: [OtraVezDirective, DialogoDirective, RecuadroComponent, BotonDirective, IconoComponent, FormsModule, CuentaDelLargoComponent],
  template: `
    <dialog zvDialogo #dialogo="zvDialogo" abierto [cerrarFuera]="false" (fuera)="alPulsarFuera()"
      aria-labelledby="titulo-del-mensaje" class="animate-fade-in"
      (cerrado)="cerrado.emit(cuerpo)">

      <!-- La tarjeta va dentro del <dialog> para distinguir el clic de fuera.
           El aspa no le roba alto a la cabecera: sus márgenes negativos la
           centran en el primer renglón. -->
      <div class="dialogo-tarjeta max-w-formulario overflow-hidden p-5 sm:p-6">
        <div class="flex items-start justify-between gap-4">
          <span data-canal class="min-w-0 epigrafe">{{ rotuloDelCanal() }}</span>
          <button type="button" (click)="cerrar()" zvBoton="sutil" [tamano]="36" class="aspa -my-2.5 pista" aria-label="Cerrar" data-pista="Cerrar">
            <app-icono nombre="cerrar" [tamano]="20" />
          </button>
        </div>
        <h3 id="titulo-del-mensaje" class="mt-2 text-titulo-3 text-texto">Escribir a {{ lector() || destinatario() }}</h3>

        <div class="mt-5">
          @if (enRespuestaA()) {
            <figure data-citado class="mb-4 pl-3 border-l-2 border-borde-control">
              <figcaption class="text-micro font-semibold text-texto-suave mb-1">En respuesta a</figcaption>
              <blockquote class="text-pequeno text-texto-suave italic line-clamp-3 whitespace-pre-wrap" [title]="enRespuestaA()">{{ enRespuestaA() }}</blockquote>
            </figure>
          }
          @if (recuperado()) {
            <p class="mb-3 flex flex-wrap items-baseline gap-x-2 text-pequeno text-texto-suave">
              <span>Es el borrador que dejaste sin enviar.</span>
              <button type="button" data-no-imprimir (click)="descartar()" class="enlace diana font-semibold text-texto">Descartarlo</button>
            </p>
          }
          <label for="texto-del-mensaje" class="rotulo-campo">Texto del mensaje</label>
          <textarea #texto id="texto-del-mensaje" aria-required="true" [(ngModel)]="cuerpo" (ngModelChange)="alEscribir($event)" rows="5"
            (keydown.control.enter)="atajo($event)" (keydown.meta.enter)="atajo($event)"
            aria-keyshortcuts="Control+Enter Meta+Enter"
            [attr.aria-describedby]="(errorAlEnviar() ? 'mensaje-error ' : '') + (extension() > largo ? 'mensaje-largo ' : '') + 'mensaje-admite mensaje-ayuda'"
            [attr.aria-invalid]="extension() > largo ? true : null"
            class="entrada block p-4 text-base font-sans resize-y renglones-5" autofocus></textarea>

          <!-- Lo de debajo, como lo de todo campo: a 6 px de él y entre sí. La
               caja del texto va en bloque: en línea dejaría debajo, además, el
               hueco de las letras que bajan del renglón, y la cuenta caería a
               14 px. Mientras no sobra nada, el atajo, solo con ratón
               (teclado físico probable); el lector de pantalla no lo lee en la
               descripción: lo toma de «aria-keyshortcuts». -->
          <div app-cuenta-del-largo id="mensaje-largo" admite="mensaje-admite" [largo]="extension()" [tope]="largo">
            <span data-atajo aria-hidden="true" class="hidden [@media(pointer:fine)]:inline text-texto-suave">{{ teclaAtajo }}+Intro lo envía.</span>
          </div>
          <div id="mensaje-ayuda">
            <!-- Quién lo leerá y con qué nombre sale, en la letra de las
                 firmas. En una plataforma donde los votos y las actas son
                 públicos, «firma» a secas se leería como «se publica»: un
                 mensaje solo lo leen sus dos partes («Cada buzón es de su
                 titular», en «funcionamiento.md»), y quien denuncia ha de
                 saberlo antes de escribir. -->
            <p data-firma class="nota-campo">
              <app-icono nombre="info" [tamano]="16" clase="inline-block -mt-0.5 mr-1" />Escríbelo con respeto y responsabilidad. Solo lo leeréis tú {{ yQuien() }}: no se publica. Irá firmado con tu nombre: <span class="firma text-texto">{{ remitente() }}</span>.
            </p>
            <!-- La advertencia es otra nota de lo que pasará, no del campo:
                 con su icono y en la pequeña, como la de la firma. -->
            @if (advertencia()) {
              <p data-advertencia class="nota-campo">
                <app-icono nombre="aviso" [tamano]="16" clase="inline-block -mt-0.5 mr-1" />{{ advertencia() }}
              </p>
            }
          </div>

          <!-- Cada intento fallido se anuncia, aunque repita el motivo. -->
          @if (errorAlEnviar()) {
            <app-recuadro *zvOtraVez="intentoFallido()" id="mensaje-error" tono="peligro" anuncio="alert" class="mt-4"><p>{{ errorAlEnviar() }}</p></app-recuadro>
          }

          <div class="mt-6 flex flex-wrap gap-3">
            <!-- Siempre activo, al alcance del tabulador y del lector de
                 pantalla: si el mensaje va vacío o no cabe, el servicio dice
                 por qué no sale, en el recuadro de arriba. -->
            <button type="button" (click)="enviar()" zvBoton>
              Enviar
            </button>
            <button type="button" (click)="cerrar()" zvBoton="secundario">
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </dialog>
  `
})
export class RedaccionComponent implements OnInit {
  destinatario = input<string>('');
  // Quién lo leerá, dicho dentro de una frase («la Dirección de Zovilop»); si
  // no se dice, el destinatario.
  lector = input<string>('');
  // Con su conjunción: «y Ana Ruiz», «e Irene Sanz».
  readonly yQuien = computed(() => {
    const quien = this.lector() || this.destinatario();
    return `${nexoAnte(quien)} ${quien}`;
  });
  // Una advertencia para quien escribe, si la hay: a un Participante, en plena
  // Publicación o Votación, lo que no debe hacerse por correo.
  advertencia = input<string>('');
  rotuloDelCanal = input<string>('Mensaje');
  // El nombre con el que sale firmado: el de la sesión.
  remitente = input<string>('');
  errorAlEnviar = input<string>('');
  // Cuántos intentos han fallado: rehace la alerta en cada uno.
  intentoFallido = input(0);
  // Lo que quedó sin enviar la última vez que se escribió a esta persona.
  borrador = input<string>('');
  // El mensaje que se contesta, si se abrió desde «Responder».
  enRespuestaA = input<string>('');

  enviado = output<string>();
  // Al cerrarse emite lo escrito para guardarlo como borrador (vacío tras
  // enviar).
  cerrado = output<string>();
  // También mientras se escribe: salir de la ruta con el diálogo abierto lo
  // retira sin evento `close`, y se perdería lo escrito.
  escribe = output<string>();

  cuerpo = '';
  // El mismo largo que el servicio exige al enviar, en la misma medida: sin los
  // blancos de los bordes ni lo que no se ve, que no se envían
  // (`motivoSinEnviar`).
  readonly largo = LARGO_DE_UN_MENSAJE;
  extension(): number { return caracteresDe(enRenglones(this.cuerpo)); }
  // En un Mac el modificador es Cmd; en el resto, Control.
  readonly teclaAtajo = EN_UN_MAC ? '⌘' : 'Control';
  readonly recuperado = signal(false);

  private dialogo = viewChild.required<DialogoDirective>('dialogo');
  private texto = viewChild.required<ElementRef<HTMLTextAreaElement>>('texto');

  ngOnInit() {
    this.cuerpo = this.borrador();
    this.recuperado.set(this.cuerpo.length > 0);
  }

  // Solo pide el envío, de lo que haya, aunque esté vacío o sea largo: el
  // servicio decide. Quien lo recibe da su motivo si falla, que se dice aquí
  // (`errorAlEnviar`), y cierra el diálogo tras el éxito.
  enviar() {
    this.enviado.emit(this.cuerpo.trim());
  }

  // Control+Intro (o Cmd+Intro) envía; Intro solo es salto de línea.
  atajo(e: Event) {
    if (componiendo(e)) return;
    e.preventDefault();
    this.enviar();
  }

  // Único camino de salida (aspa, «Cancelar», Escape o envío): el aviso lo
  // emite el evento `close` del diálogo. No vacía el texto, que se guarda.
  cerrar() {
    this.dialogo().cerrar();
  }

  // El clic de fuera solo cierra un redactor vacío.
  alPulsarFuera() {
    if (this.cuerpo.length === 0) this.cerrar();
  }

  cerrarTrasEnviar() {
    this.cuerpo = '';
    this.cerrar();
  }

  // Si se vacía a mano o se escribe otro texto encima, del borrador no queda ni
  // una palabra. Lo que hay es de ahora, como en los formularios de
  // Configuración, y «Descartarlo» se lo llevaría como si fuera lo de antes.
  alEscribir(texto: string) {
    if (!this.borrador().split(/\s+/).some(p => p && texto.includes(p))) this.recuperado.set(false);
    this.escribe.emit(texto);
  }

  // Empezar de cero sin cerrar, con el foco en el campo.
  descartar() {
    this.cuerpo = '';
    this.escribe.emit('');
    this.recuperado.set(false);
    this.texto().nativeElement.value = '';
    this.texto().nativeElement.focus();
  }
}
