import { Component, OnInit, inject, input, output, signal, viewChild } from '@angular/core';
import { DialogoDirective } from './dialogo.directive';
import { BotonDirective } from './boton.directive';
import { IconoComponent } from './icono.component';
import { LargoDirective } from './largo.directive';
import { LargoRestanteComponent } from './largo-restante.component';
import { OtraVezDirective } from './otra-vez.directive';
import { componiendo, segundoClic } from './atajo';
import { Aviso } from './aviso.component';
import { enfocador } from './foco';
import { PolivozService } from '../../services/polivoz.service';
import { LARGO_DE_UN_MOTIVO, MOTIVO_LARGO, motivoInadmisible } from '../../services/reglas';
import type { MotivoSinVisitar } from '../../services/tipos';
import { noSeGuardo } from './rotulos';

// Lo que se dice bajo el campo si falta el motivo.
const SIN_MOTIVO = 'Escribe el motivo: la casa verá por qué entras.';

// Lo que se dice al abrir una visita, al seguirla en otro comicio de la misma
// casa (`comicio`, el nuevo) y al terminarla, guardada o no.
const visitaAbierta = (casa: string, comicio: string | null): string => comicio === null
  ? `Visita a «${casa}» iniciada y anunciada en la casa.` : `Sigues de visita en «${casa}», ahora en «${comicio}».`;
const finDeLaVisita = (terminada: 'ok' | 'sin-guardar', casa: string): string => terminada === 'ok'
  ? `Visita a «${casa}» finalizada.` : noSeGuardo(`finalizar la visita a «${casa}»`, 'seguiría abierta');

// Por qué no se abrió la visita a una casa, tras decir que no se abrió. Sin
// `default`: un motivo nuevo no compila hasta tener su texto.
function sinVisitar(motivo: MotivoSinVisitar | 'sin-guardar', casa: string): string {
  switch (motivo) {
    case 'sin-alcance': return 'No se ha abierto la visita: solo los Técnicos visitan las casas.';
    case 'comicio-inexistente': return `No se ha abierto la visita: ese comicio de «${casa}» ya no está en el servicio.`;
    case 'sin-motivo': return 'No se ha abierto la visita: falta el motivo, y la casa ha de ver por qué entras.';
    case 'motivo-largo': return `No se ha abierto la visita: el motivo pasa de ${LARGO_DE_UN_MOTIVO} caracteres.`;
    case 'sin-guardar': return noSeGuardo(`abrir la visita a «${casa}»`, 'no seguiría abierta');
  }
}

// Abrir, seguir y terminar una visita, igual en el parte de guardia y en
// Espacios. Abrir una pide antes su motivo; pasar a otro comicio de la casa
// visitada, no: la visita es la misma, y el aviso lo dice así.
//
// «Visitar» y «Finalizar visita» se sustituyen, y el foco pasa de uno a otro.
// El segundo clic de un doble clic caería en el contrario y firmaría en la casa
// la entrada y la salida a la vez: ninguno de los dos lo atiende.
//
// Se construye en un campo, porque pide `inject`. `alAbrirse` recibe lo que se
// dice al abrir la visita, y devuelve si ya lo dice la pantalla, porque lleva a
// otra.
export class Visitas {
  private readonly servicio = inject(PolivozService);
  private readonly enfocar = enfocador();
  readonly aviso = new Aviso();
  readonly pidiendo = signal<{ id: string; casa: string; comicio: string; escrito: string } | null>(null);
  // El motivo de la visita que no se pudo guardar, para ponerlo al repetirla.
  private sinGuardar: { id: string; motivo: string } | null = null;

  constructor(private readonly alAbrirse: (dicho: string) => boolean = () => false) {}

  private donde(id: string): { casa: string; comicio: string } {
    const fila = this.servicio.comiciosDelServicio().find(c => c.id === id);
    return { casa: fila ? this.servicio.nombreDeCasa(fila.casa) : '', comicio: fila?.nombre ?? '' };
  }

  visitar(id: string, evento?: Event) {
    if (segundoClic(evento)) return;
    if (this.servicio.trasladaLaVisita(id)) this.abrir(id, '');
    else this.pidiendo.set({ id, ...this.donde(id), escrito: this.sinGuardar?.id === id ? this.sinGuardar.motivo : '' });
  }

  iniciar(motivo: string) {
    const id = this.pidiendo()?.id;
    this.pidiendo.set(null);
    if (id) this.abrir(id, motivo);
  }

  private abrir(id: string, motivo: string) {
    const { casa, comicio } = this.donde(id), traslado = this.servicio.trasladaLaVisita(id);
    const visita = this.servicio.visitarComicio(id, motivo);
    this.sinGuardar = visita === 'sin-guardar' ? { id, motivo } : null;
    if (visita !== 'ok') {
      this.enfocar(`[data-acceder="${CSS.escape(id)}"]`);
      this.aviso.di(sinVisitar(visita, casa));
      return;
    }
    this.enfocar('[data-finalizar]');
    const dicho = visitaAbierta(casa, traslado ? comicio : null);
    if (!this.alAbrirse(dicho)) this.aviso.di(dicho);
  }

  // El foco pasa al título que dice que ya no hay visita, donde lo hay, o al
  // «Visitar» que ocupa el sitio del botón.
  finalizar(evento?: Event) {
    if (segundoClic(evento)) return;
    const id = this.servicio.comicioActivo(), casa = this.servicio.nombreDeLaCasa(), terminada = this.servicio.terminarVisita();
    if (terminada === 'ok') this.enfocar('#la-visita', `[data-acceder="${CSS.escape(id)}"]`);
    if (terminada !== 'sin-visita') this.aviso.di(finDeLaVisita(terminada, casa));
  }
}

// La pregunta que abre una visita de soporte: por qué entra el Técnico. La casa
// no la autoriza, pero la ve: el motivo va en el aviso de su Inicio mientras
// dura la visita, en el acta de entrada de su registro y en la constancia que
// da, al terminar, el Inicio de cada miembro cotejado. La regla es la del
// motivo de un relevo (`motivoInadmisible`): breve y en una línea, como lo
// firma el acta.
//
// La abren «Visitar» en el parte de guardia y en Espacios, y solo para
// abrir una visita: pasar a otro comicio de la casa visitada no la pide. El
// campo llega en blanco, porque el motivo lo escribe quien lo firma, salvo al
// repetir una visita que no se pudo guardar. Es un <dialog> con `zvDialogo`,
// como el redactor. El clic de fuera solo la cierra si no se ha tocado el
// motivo.
@Component({
  selector: 'app-motivo-de-la-visita',
  imports: [OtraVezDirective, DialogoDirective, BotonDirective, IconoComponent, LargoDirective, LargoRestanteComponent],
  template: `
    <dialog zvDialogo #dialogo="zvDialogo" abierto [cerrarFuera]="false" (fuera)="alPulsarFuera()"
      data-motivo-de-la-visita aria-labelledby="titulo-de-la-visita" aria-describedby="nota-de-la-visita"
      class="animate-fade-in" (cerrado)="cerrado.emit()">
      <div class="dialogo-tarjeta max-w-formulario overflow-hidden p-5 sm:p-6">
        <div class="flex items-start justify-between gap-4">
          <span class="min-w-0 epigrafe">Visita de soporte</span>
          <button type="button" (click)="cerrar()" zvBoton="sutil" [tamano]="36" class="aspa -my-2.5 pista" aria-label="Cerrar" data-pista="Cerrar">
            <app-icono nombre="cerrar" [tamano]="20" />
          </button>
        </div>
        <h3 id="titulo-de-la-visita" class="mt-2 text-titulo-3 text-texto">Visitar «{{ casa() }}»</h3>
        <div id="nota-de-la-visita" class="mt-2 max-w-lectura space-y-2 text-pequeno text-texto">
          <p>Entras en «{{ comicio() }}». La casa verá en su Inicio que estás de visita, desde cuándo y por qué, y
          tu entrada quedará firmada en su registro con este motivo. Al terminar, el Inicio de cada miembro cotejado contará la visita, con lo que firmes en ella.</p>
          <!-- No se está de visita en dos casas a la vez. -->
          @if (servicio.conectada()) { <p>Tu visita a «{{ servicio.nombreDeLaCasa() }}» terminará, y tu salida quedará firmada en su registro.</p> }
        </div>

        <div class="mt-5 flex flex-col max-w-full">
          <label for="motivo-de-la-visita" class="rotulo-campo">Motivo de la visita</label>
          <input #campo id="motivo-de-la-visita" aria-required="true" type="text" [value]="motivo()" (input)="motivo.set(campo.value); error.set(null)"
            [zvLargo]="LARGO_DE_UN_MOTIVO" (keydown.enter)="componiendo($event) || iniciarLaVisita()" enterkeyhint="go"
            autocomplete="off" autofocus
            [attr.aria-invalid]="error() ? true : null"
            [attr.aria-describedby]="(error() ? 'motivo-de-la-visita-error ' : '') + 'motivo-de-la-visita-largo'"
            class="entrada p-3 text-base font-semibold">
          <!-- Se anuncia en cada intento: con Intro, el foco ya está en el
               campo y no lo diría nadie. -->
          @if (error(); as e) {
            <p *zvOtraVez="e" id="motivo-de-la-visita-error" role="alert" class="error-campo">{{ e.dicho }}</p>
          }
          <app-largo-restante identificador="motivo-de-la-visita-largo" [texto]="motivo()" [tope]="LARGO_DE_UN_MOTIVO" siempre />
        </div>

        <div class="mt-6 flex flex-wrap gap-3">
          <button type="button" data-iniciar-la-visita (click)="iniciarLaVisita()" zvBoton>Iniciar la visita</button>
          <button type="button" (click)="cerrar()" zvBoton="secundario">Cancelar</button>
        </div>
      </div>
    </dialog>
  `
})
export class MotivoDeLaVisitaComponent implements OnInit {
  readonly servicio = inject(PolivozService);
  // La casa y el comicio en que se entra, como los nombra la fila pulsada.
  readonly casa = input('');
  readonly comicio = input('');
  // El motivo ya escrito en una visita que no se pudo guardar, al repetirla.
  readonly escrito = input('');

  readonly iniciar = output<string>();
  readonly cerrado = output<void>();

  readonly LARGO_DE_UN_MOTIVO = LARGO_DE_UN_MOTIVO;
  readonly componiendo = componiendo;
  readonly motivo = signal('');
  // Lo que falta, uno nuevo en cada intento aunque diga lo mismo.
  readonly error = signal<{ dicho: string } | null>(null);

  private dialogo = viewChild.required<DialogoDirective>('dialogo');

  ngOnInit() {
    this.motivo.set(this.escrito());
  }

  // Sin motivo, o con uno que no cabe, no se pide la visita: lo dice bajo el
  // campo, que conserva el foco. Quien la abre cierra la pregunta.
  iniciarLaVisita() {
    const no = motivoInadmisible(this.motivo());
    if (no) {
      this.error.set({ dicho: no === 'vacio' ? SIN_MOTIVO : MOTIVO_LARGO });
      document.getElementById('motivo-de-la-visita')?.focus();
      return;
    }
    this.iniciar.emit(this.motivo());
  }

  cerrar() {
    this.dialogo().cerrar();
  }

  alPulsarFuera() {
    if (this.motivo() === this.escrito()) this.cerrar();
  }
}
