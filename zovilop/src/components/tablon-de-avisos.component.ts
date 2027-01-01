import { Component, computed, effect, inject, linkedSignal, output, signal, untracked } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PolivozService } from '../services/polivoz.service';
import { LARGO_DE_UN_MENSAJE } from '../services/mensajeria';
import type { AlcanceDelAviso } from '../services/mensajeria';
import type { MotivoSinAvisar } from '../services/tipos';
import { lectorConForma, texto, todos } from '../services/sesion';
import { caracteresDe, enRenglones } from '../services/texto';
import { BotonDirective } from './ui/boton.directive';
import { IconoComponent } from './ui/icono.component';
import { OpcionesComponent } from './ui/opciones.component';
import { RecuadroComponent } from './ui/recuadro.component';
import { ChapaDirective } from './ui/chapa.directive';
import { OtraVezDirective } from './ui/otra-vez.directive';
import { AvisoDeLaCasaComponent } from './ui/aviso-de-la-casa.component';
import { CuentaDelLargoComponent } from './ui/cuenta-del-largo.component';
import { segundoClic } from './ui/atajo';
import { enfocador } from './ui/foco';
import { noSeGuardo } from './ui/rotulos';

// Por qué no salió un aviso, con las palabras del tablón. Sin `default`: un
// motivo nuevo no compila hasta tener su texto.
function sinAvisar(motivo: MotivoSinAvisar | 'sin-guardar'): string {
  switch (motivo) {
    case 'sin-alcance': return 'No se ha publicado: los avisos de la casa los publica su Anfitrión.';
    case 'sin-activar': return 'No se ha publicado: activa antes tu cuenta, que firma el aviso.';
    case 'vacio': return 'No se ha publicado: el aviso está vacío. Escríbelo y publícalo.';
    case 'largo': return `No se ha publicado: pasa de los ${LARGO_DE_UN_MENSAJE} caracteres que admite un aviso. Acórtalo y vuelve a publicarlo.`;
    case 'sin-comicio': return 'No se ha publicado: no hay ningún comicio en tu sesión del que pueda tratar.';
    case 'sin-clasificacion': return 'No se ha publicado: la respuesta a los Referentes se da con la clasificación publicada.';
    case 'sin-guardar': return noSeGuardo('publicar el aviso', 'no seguiría ahí', 'Tu texto se conserva.');
  }
}

// Lo dejado a medias: el texto, su alcance y el comicio en que se eligió. En
// otro comicio, el alcance diría que trata de ese otro, y vuelve a la casa. Lo
// guardado en la pestaña no es de fiar: solo vuelve si tiene su forma entera.
interface AvisoAMedias { cuerpo: string; alcance: string; comicio: string }
const leerAviso = lectorConForma<AvisoAMedias>(todos(texto, 'cuerpo', 'alcance', 'comicio'));

// Los avisos de la casa, en Comunicación (`#avisos`): lo que su Anfitrión dice
// a todos a la vez, como en un tablón. Los lee quien lee la casa (`leeLaCasa`),
// los más recientes primero, con quién los firma, cuándo y de qué tratan. El
// buzón es de dos; el tablón, de todos.
//
// Arriba, a quien administra la casa, el redactor: el cuerpo, como el de un
// mensaje, y de qué trata, de la casa, del comicio de su sesión o, con su
// clasificación publicada, la respuesta a sus Referentes, que sale además en
// Transparencia. Lo publicado no se retira: si algo cambia, se publica otro.
// Por eso «Publicar el aviso» pregunta antes, como los demás actos sin vuelta
// atrás, y dice a quién llega. Lo escrito se guarda como borrador del
// formulario mientras se escribe.
@Component({
  selector: 'app-tablon-de-avisos',
  imports: [BotonDirective, ChapaDirective, IconoComponent, OpcionesComponent, RecuadroComponent, OtraVezDirective, AvisoDeLaCasaComponent, CuentaDelLargoComponent],
  host: { class: 'block' },
  template: `
    <section aria-labelledby="titulo-avisos" data-tablon>
      <div class="mb-5">
        <h2 id="titulo-avisos" class="text-titulo-3 text-texto">Avisos de la casa</h2>
        <p class="mt-0.5 max-w-lectura text-pequeno text-texto-suave">{{ quienLosLee() }}</p>
      </div>

      @if (servicio.leeLaCasa()) {
        @if (redacta()) {
          <form data-redactor-de-avisos class="mb-8 max-w-lectura" (submit)="publicar($event)" novalidate>
            <label for="cuerpo-del-aviso" class="rotulo-campo">{{ rotulo() }}</label>
            <textarea #campo id="cuerpo-del-aviso" aria-required="true" rows="4" [value]="cuerpo()" (input)="escribir(campo.value)"
              [attr.aria-invalid]="largoPasado() ? true : null"
              [attr.aria-describedby]="(error() ? 'aviso-error ' : '') + (largoPasado() ? 'aviso-largo ' : '') + 'aviso-admite aviso-ayuda'"
              class="entrada block w-full p-4 text-base font-sans resize-y renglones-4"
             ></textarea>
            <div app-cuenta-del-largo id="aviso-largo" admite="aviso-admite" [largo]="extension()" [tope]="largo"></div>
            <p id="aviso-ayuda" data-firma class="nota-campo">
              <app-icono nombre="info" [tamano]="16" clase="inline-block -mt-0.5 mr-1" />Que se entienda solo, sin el contexto de hoy: lo leerá toda la casa, aquí y en su Inicio. Irá firmado con tu nombre, <span class="firma text-texto">{{ servicio.miNombre() }}</span>, y no se retira: si algo cambia, publica otro.
            </p>

            @if (alcances().length > 1) {
              <p id="rotulo-alcance-del-aviso" class="rotulo-campo mt-5">Alcance</p>
              <app-opciones nombre="alcance-del-aviso" rotuladoPor="rotulo-alcance-del-aviso" descritoPor="nota-alcance-del-aviso"
                [opciones]="alcances()" [valor]="alcance()" (elegido)="elegir($event)" />
              <p id="nota-alcance-del-aviso" data-nota-del-alcance class="nota-campo">{{ notaDelAlcance() }}</p>
            }

            @if (error()) {
              <app-recuadro *zvOtraVez="fallos()" id="aviso-error" tono="peligro" anuncio="alert" class="mt-4"><p>{{ error() }}</p></app-recuadro>
            }

            @if (porConfirmar()) {
              <!-- Lo publicado lo lee toda la casa y no se retira: antes de
                   salir, la pregunta que confirma los demás actos sin vuelta
                   atrás, en el recuadro del aviso, con a quién llega y qué
                   alternativa queda. Escape desiste, y escribir también: la
                   pregunta era por el texto de antes. -->
              <div data-confirmar-aviso tabindex="-1" role="group" aria-labelledby="pregunta-del-aviso" (keydown.escape)="seguirEscribiendo()"
                class="mt-6 recuadro recuadro-aviso flex-col outline-none">
                <div id="pregunta-del-aviso" class="space-y-2">
                  <p><strong class="font-semibold">¿Publicar el aviso a toda la casa?</strong> {{ aQuienLlega() }}</p>
                  <p>Va firmado con tu nombre y no se retira. Si es para una sola persona, escríbele desde el directorio.</p>
                </div>
                <div class="flex flex-wrap gap-2">
                  <button type="button" (click)="confirmar($event)" zvBoton [tamano]="36">Sí, publicarlo</button>
                  <button type="button" (click)="seguirEscribiendo()" zvBoton="secundario" [tamano]="36">No, seguir escribiendo</button>
                </div>
              </div>
            } @else {
              <div class="mt-6 flex flex-wrap gap-3">
                <!-- Siempre activo: si el aviso va vacío o no cabe, el servicio
                     dice por qué no se publica, en el recuadro de arriba, antes
                     de preguntar nada. -->
                <button type="submit" zvBoton>Publicar el aviso</button>
              </div>
            }
          </form>
        } @else if (motivo() === 'sin-activar') {
          <p data-sin-activar class="mb-6 max-w-lectura text-pequeno text-texto-suave">Cuando actives tu cuenta, publicarás aquí los avisos de la casa: van firmados con ella.</p>
        }

        @if (servicio.avisosDeLaCasa().length) {
          <!-- Un libro, como el buzón: lo abre el filete grueso, el pelo
               separa los avisos y cierra el último. -->
          <ul role="list" class="max-w-lectura libro filas-separadas">
            @for (a of servicio.avisosDeLaCasa(); track a.id) {
              <li class="py-4">
                @if (nuevoAlEntrar.has(a.id)) {
                  <span data-nuevo zvChapa="nuevo" class="mb-1.5 inline-block">Nuevo</span>
                }
                <app-aviso-de-la-casa [aviso]="a" />
              </li>
            }
          </ul>
        } @else {
          <div class="max-w-lectura libro py-5 text-center">
            <p class="text-pequeno text-texto-suave italic">Aún no hay avisos de la casa.</p>
          </div>
        }
      }
    </section>
  `
})
export class TablonDeAvisosComponent {
  servicio = inject(PolivozService);
  private ruta = inject(ActivatedRoute);
  private enrutador = inject(Router);

  readonly publicado = output<string>();

  readonly largo = LARGO_DE_UN_MENSAJE;

  // Los que estaban por leer al entrar, que siguen señalados mientras se está
  // aquí, como lo nuevo del buzón; enseñados, se dan por leídos.
  readonly nuevoAlEntrar = new Set(this.servicio.avisosPorLeer().map(a => a.id));

  constructor() {
    effect(() => {
      if (this.servicio.avisosPorLeer().length) untracked(() => this.servicio.darPorLeidosLosAvisos());
    });
  }

  // Por qué quien mira no puede redactar un aviso, diga lo que diga: el alcance
  // y la cuenta van antes que el cuerpo (`motivoSinAvisar`).
  readonly motivo = computed(() => {
    const no = this.servicio.motivoSinAvisar('·', 'casa');
    return no === 'sin-alcance' || no === 'sin-activar' ? no : null;
  });
  readonly redacta = computed(() => this.motivo() === null);

  // Quién los lee, bajo el título; a quien no lee la casa, por qué no los ve.
  readonly quienLosLee = computed(() => {
    if (this.servicio.leeLaCasa()) return `Lo que el Anfitrión dice a todos en ${this.servicio.nombreDeLaCasa()}: lo leen sus miembros cotejados y el Técnico de visita.`;
    return 'Los leen los miembros cotejados de la casa y el Técnico de visita.';
  });

  // Lo escrito, que empieza por el borrador si lo hay.
  private readonly aMedias = leerAviso(this.servicio.borradorDeFormulario('aviso'));
  readonly cuerpo = signal(this.aMedias?.cuerpo ?? '');
  readonly extension = computed(() => caracteresDe(enRenglones(this.cuerpo())));
  readonly largoPasado = computed(() => this.extension() > this.largo);
  readonly error = signal('');
  readonly fallos = signal(0);
  readonly porConfirmar = signal(false);
  private readonly enfocar = enfocador();

  // De qué puede tratar: siempre de la casa; del comicio de la sesión, si lo
  // hay; y la respuesta a sus Referentes, con la clasificación publicada.
  readonly alcances = computed(() => ([
    { valor: 'casa', rotulo: 'La casa' },
    { valor: 'comicio', rotulo: 'El comicio' },
    { valor: 'referentes', rotulo: 'Respuesta a sus Referentes' }
  ] as const).filter(o => o.valor === 'casa' || this.servicio.motivoSinAvisar('·', o.valor) === null));
  // La opción elegida: la que pide el enlace (`?sobre=referentes`, desde el
  // Inicio del Anfitrión y desde Transparencia) o, sin él, la del borrador, si
  // es de este comicio. Si no la hay, o deja de ofrecerse, la casa.
  readonly alcance = linkedSignal<readonly { valor: string }[], AlcanceDelAviso>({
    source: () => this.alcances(),
    computation: (ofrecidos, previo) => {
      const dejado = this.aMedias?.comicio === this.servicio.comicioActivo() ? this.aMedias.alcance : 'casa';
      const pedido = (previo?.value ?? this.ruta.snapshot.queryParamMap.get('sobre') ?? dejado) as AlcanceDelAviso;
      return ofrecidos.some(o => o.valor === pedido) ? pedido : 'casa';
    }
  });
  // Cómo se llama la caja: la respuesta a los Referentes, como la llamará el
  // tablón, porque quien llega con «Publicar la respuesta» no ve aún el
  // alcance, que va debajo.
  readonly rotulo = computed(() => this.alcance() === 'referentes' ? `Respuesta a los Referentes de «${this.servicio.nombreDelComicio()}»` : 'Nuevo aviso');
  // A quién llega, en la pregunta que confirma: la casa entera y quien la
  // visita. La respuesta a los Referentes sale además en Transparencia.
  readonly aQuienLlega = computed(() => {
    const comicio = `«${this.servicio.nombreDelComicio()}»`;
    const tambien = this.alcance() === 'referentes' ? ` Sale también en los Referentes de ${comicio}, en «Respuesta de la casa».` : '';
    return `Lo leerán los miembros cotejados de ${this.servicio.nombreDeLaCasa()}, aquí y en su Inicio, y el Técnico de visita.${tambien}`;
  });
  readonly notaDelAlcance = computed(() => {
    const comicio = `«${this.servicio.nombreDelComicio()}»`;
    switch (this.alcance()) {
      case 'casa': return `Lo lee toda la casa, sea de lo que sea. Con «El comicio», el aviso dirá que trata de ${comicio}, el de tu sesión.`;
      case 'comicio': return `El aviso dirá que trata de ${comicio}, el comicio de tu sesión.`;
      case 'referentes': return `Sale también en los Referentes de ${comicio}, en «Respuesta de la casa»: es lo que la casa hará con ellos.`;
    }
  });

  escribir(texto: string) {
    this.cuerpo.set(texto);
    this.error.set('');
    this.porConfirmar.set(false);
    this.anotar();
  }

  elegir(valor: string) {
    this.alcance.set(valor as AlcanceDelAviso);
    this.anotar();
    this.olvidarElEnlace();
  }

  // Lo que pide el enlace vale hasta que se elige otro alcance o se publica: se
  // quita de la dirección, para que recargar o volver no lo elija otra vez.
  private olvidarElEnlace() {
    if (!this.ruta.snapshot.queryParamMap.has('sobre')) return;
    void this.enrutador.navigate([], {
      relativeTo: this.ruta, queryParams: { sobre: null }, queryParamsHandling: 'merge',
      fragment: this.ruta.snapshot.fragment ?? undefined, replaceUrl: true, info: 'quieta'
    });
  }

  // Lo escrito y su alcance, para no perderlos al salir o recargar.
  private anotar() {
    const cuerpo = this.cuerpo();
    this.servicio.guardarBorradorDeFormulario('aviso',
      cuerpo.trim() ? { cuerpo, alcance: this.alcance(), comicio: this.servicio.comicioActivo() } : null);
  }

  // Publicar pregunta antes, si el aviso puede salir. Si no (vacío, largo), el
  // recuadro de arriba dice por qué, sin preguntar nada. La pregunta toma el
  // foco, y con él se oye entera.
  publicar(evento: Event) {
    evento.preventDefault();
    const no = this.servicio.motivoSinAvisar(this.cuerpo(), this.alcance());
    if (no) { this.noSalio(no); return; }
    this.error.set('');
    this.porConfirmar.set(true);
    this.enfocar('[data-confirmar-aviso]');
  }

  // El segundo clic del doble clic que pulsó «Publicar el aviso» puede caer en
  // «Sí, publicarlo», si la página se desplaza hasta la pregunta: no confirma
  // nada.
  confirmar(evento?: Event) {
    if (!this.porConfirmar() || segundoClic(evento)) return;
    this.porConfirmar.set(false);
    const alcance = this.alcance();
    const hecho = this.servicio.avisar(this.cuerpo(), alcance);
    if (hecho !== 'ok') {
      this.noSalio(hecho);
      this.enfocar('#cuerpo-del-aviso');
      return;
    }
    this.error.set('');
    this.cuerpo.set('');
    this.alcance.set('casa');
    this.servicio.guardarBorradorDeFormulario('aviso', null);
    this.olvidarElEnlace();
    // A su botón, y no a la caja: en un teléfono, el teclado que abre un campo
    // taparía lo que dice que ha salido.
    this.enfocar('[type="submit"]');
    this.publicado.emit(alcance === 'referentes' ? 'Respuesta publicada: la casa la lee aquí y en Transparencia.' : 'Aviso publicado: la casa lo lee aquí y en su Inicio.');
  }

  seguirEscribiendo() {
    this.porConfirmar.set(false);
    this.enfocar('#cuerpo-del-aviso');
  }

  private noSalio(motivo: MotivoSinAvisar | 'sin-guardar') {
    this.error.set(motivo === 'vacio' || motivo === 'sin-guardar' ? sinAvisar(motivo) : `${sinAvisar(motivo)} Tu texto se conserva.`);
    this.fallos.update(n => n + 1);
  }
}
