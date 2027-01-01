import { Component, ElementRef, booleanAttribute, computed, effect, inject, input, linkedSignal, signal, untracked, viewChild } from '@angular/core';
import type { EffectRef, Signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PolivozService } from '../../services/polivoz.service';
import { ANTELACION_DEL_INICIO_PROPUESTO_MS, DIA_DE_CIERRE_PROPUESTO, SEMANAS_EN_LETRA, diaEntero, diaYHora, esFecha, fechaAnunciada, fechaLegible, horaDeLaZona, inicioPropuesto, limiteDe, semanaConCambioDeHora, zonaConocidaDelNavegador, zonasOfrecidas } from '../../services/calendario';
import type { CalendarioComicio, InicioCalendario } from '../../services/calendario';
import type { CampoPorRevisar } from './por-revisar.component';
import { ListaComponent } from './lista.component';
import { FasesComponent, hitosDelCalendario } from './fases.component';
import { forma, oNulo, si } from '../../services/sesion';

// El calendario de un comicio nuevo: cuatro semanas, de mediodía a mediodía en
// una zona confirmada.
//
// El inicio se elige entre las fechas del día de la semana escogido cuyo
// mediodía, en la zona del comicio, aún no ha llegado.
//
// La confirmación es de una propuesta concreta; cualquier cambio (día, zona,
// inicio, o que este venza) la retira. Su clave lleva una revisión que sube con
// cada gesto, y la casilla se desmarca en el mismo gesto: esperar al pintado,
// con dos cambios en un ciclo, la dejaría marcada sobre otra propuesta.

// Lo elegido, para que el formulario que lo lleva lo conserve si se sale sin
// convocar (`borradorDeFormulario`): la zona, el día, el inicio y si se
// confirmó.
export interface EleccionDelCalendario {
  huso: string;
  dia: number;
  fecha: string | null;
  confirmada: boolean;
}

// Lo guardado en la pestaña no es de fiar: solo vuelve con su forma entera. El
// formulario que lo lleva lo revisa con ella, y admite nulo si no se eligió.
export const ELECCION_DEL_CALENDARIO = forma<EleccionDelCalendario>({
  huso: si(v => typeof v === 'string' && v.length <= 64),
  dia: si(v => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 6),
  fecha: oNulo(si(esFecha)),
  confirmada: si(v => typeof v === 'boolean')
});

// El calendario de un formulario que se deja a medias (convocar otro comicio,
// desplegar una casa): al montarse, recupera una vez lo elegido
// (`porRestaurar`); después, cada cambio se anota con lo demás (`anotar`). Lee
// `eleccion()` para seguir los cambios y actúa fuera del seguimiento: si no,
// restaurar o anotar volvería a dispararlo. Restaura primero, para no anotar un
// borrador vacío al montarse.
export function seguirElCalendario(calendario: Signal<CalendarioConvocatoriaComponent | undefined>,
  porRestaurar: EleccionDelCalendario | null, anotar: () => void): EffectRef {
  let pendiente = porRestaurar;
  return effect(() => {
    const c = calendario();
    c?.eleccion();
    untracked(() => {
      if (!c) return;
      const eleccion = pendiente;
      pendiente = null;
      if (eleccion) c.restaurar(eleccion);
      else anotar();
    });
  });
}

// La base IANA que conoce el navegador, con UTC una vez (`zonasOfrecidas`).
const ZONAS: readonly string[] = (() => {
  try {
    return zonasOfrecidas(Intl.supportedValuesOf('timeZone'));
  } catch {
    return ['UTC'];
  }
})();

@Component({
  selector: 'app-calendario-convocatoria',
  imports: [FormsModule, ListaComponent, FasesComponent],
  host: { class: 'block' },
  template: `
    <!-- Un grupo del formulario, con filete y sin caja. El rótulo va dentro
         (flotado) y no en el borde, que lo tacharía si se parte en dos
         renglones. Un «fieldset» no baja de su palabra más larga, y con la
         letra grande desbordaría la página. Con «min-w-0» no pasa del
         formulario, y lo largo se parte dentro. -->
    <fieldset class="min-w-0 border-t border-borde pt-4">
      <legend class="float-left w-full mb-3 rotulo-campo">Calendario: {{ semanas }}</legend>
      <!-- Rótulos y campos en la talla de los del formulario que lo acoge.

           El inicio va solo en su fila: con el día de la semana, que es como
           se comprueba, en un tercio de ancho se cortaría. La columna no crece
           con su contenido, para no desbordar la página.

           Sus campos no se apuntan en el formulario que lo acoge
           («standalone»), que es de otra plantilla: lo que valen lo llevan
           sus señales. Desde Angular 22, la plantilla ha de decirlo para que no
           avise. -->
      <div class="clear-both grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
        <div>
          <label [for]="id('dia')" class="rotulo-campo">Día de inicio y cierre</label>
          <!-- De dónde salen la zona y el día propuestos lo dice la nota de
               debajo de los tres campos, y va en la descripción de los tres:
               el lector la dice al entrar en cualquiera. -->
          <app-lista>
            <select [id]="id('dia')" [ngModel]="dia()" [ngModelOptions]="{ standalone: true }" (ngModelChange)="elegirDia($event)" [attr.aria-describedby]="id('ayuda')" class="entrada p-3 text-base">
              @for (nombre of dias; track $index) { <option [ngValue]="$index">{{ nombre }}</option> }
            </select>
          </app-lista>
        </div>
        <div>
          <label [for]="id('huso')" class="rotulo-campo">Zona horaria</label>
          <app-lista class="w-full">
            <input [id]="id('huso')" aria-required="true" type="text" [attr.list]="id('zonas')" [ngModel]="huso()" [ngModelOptions]="{ standalone: true }" (ngModelChange)="escribirZona($event)"
              autocomplete="off" spellcheck="false" autocorrect="off"
              [attr.aria-invalid]="zonaDesconocida() && huso().trim() ? 'true' : null"
              [attr.aria-describedby]="zonaDesconocida() ? id('ayuda') + ' ' + id('zona-desconocida') : id('ayuda')"
              class="entrada p-3 text-base">
          </app-lista>
          <datalist [id]="id('zonas')">
            @for (zona of zonas; track zona) { <option [value]="zona"></option> }
          </datalist>
        </div>
        <div class="sm:col-span-2">
          <label [for]="id('inicio')" class="rotulo-campo">Inicio del Registro</label>
          <app-lista>
            <select [id]="id('inicio')" [ngModel]="propuesta()?.fecha ?? ''" [ngModelOptions]="{ standalone: true }" (ngModelChange)="elegirInicio($event)"
              [disabled]="!opciones().length"
              [attr.aria-describedby]="[id('ayuda'), vencida() ? id('vencida') : '', pocaAntelacion() ? id('antelacion') : ''].join(' ').trim()"
              class="entrada p-3 text-base">
              @for (c of opciones(); track c.fecha) { <option [value]="c.fecha">{{ fechaOpcion(c.fecha) }}</option> }
              @if (!opciones().length) { <option value="">Elige antes una zona horaria</option> }
            </select>
          </app-lista>
        </div>
      </div>

      <p [id]="id('ayuda')" class="nota-campo">
        @if (preferencias()) {
          La zona y el día propuestos proceden de la última convocatoria confirmada de esta organización. Revísalos para este comicio.
        } @else if (zonaDelNavegador) {
          La zona propuesta es la de tu navegador, y el día, {{ diaPropuesto }}. Revísalos con la organización.
        } @else {
          Tu navegador no dice en qué zona horaria está: elige la del comicio, como Europe/Madrid. El día propuesto es {{ diaPropuesto }}. Revísalo con la organización.
        }
      </p>
      <!-- Sin región viva: ya lo dice el campo, que lo enlaza. Y sin citar lo
           escrito, que está encima: la descripción del campo cambiaría con
           cada letra, y el lector de pantalla la diría entera cada vez. -->
      @if (zonaDesconocida()) {
        <!-- Vacía, la zona solo falta: va sin rojo («PorRevisarComponent»). -->
        <p [id]="id('zona-desconocida')" [class]="huso().trim() ? 'error-campo' : 'nota-campo'">
          @if (huso().trim()) {
            Esa zona horaria no está en la lista. Elige una, o escríbela como Europe/Madrid.
          } @else {
            Escribe o elige la zona horaria del comicio, como Europe/Madrid.
          }
        </p>
      }
      <!-- Es lo único que dice por qué se retira la confirmación: región viva
           siempre puesta, vacía hasta que hace falta (una que nace con su
           texto no suele anunciarse). Vacía se aparta sin salir del árbol de
           accesibilidad. -->
      <p [id]="id('vencida')" role="status" data-inicio-vencido class="error-campo empty:sr-only">
        @if (vencida(); as fecha) {
          Las 12:00 del {{ fechaOpcion(fecha) }}, {{ horaDeLaZona(huso().trim()) }}, ya han llegado: ese inicio no se puede convocar. Se propone el siguiente. Revísalo y vuelve a confirmar.
        }
      </p>

      @if (pocaAntelacion()) {
        <p [id]="id('antelacion')" data-poca-antelacion class="nota-campo">
          Con este inicio, el Registro se abrirá en menos de {{ horasDeAntelacion }} horas: su semana no se prorroga y la convocatoria no se retira.
          Elige otro si no da tiempo a avisar a la casa{{ casaNueva() ? ' y a entregar su código al Anfitrión' : '' }}.
        </p>
      }

      @if (propuesta(); as c) {
        <!-- Lo que se confirma, como se verá: la lista del calendario en la
             Configuración del comicio, con las cinco fases por venir. -->
        <app-fases completo etiqueta="Calendario previsto" [hitos]="hitos()" class="mt-5" />
        <!-- La hora de las fronteras la dice la casilla que la confirma; aquí,
             solo lo que la complica: un cambio de hora o un navegador en otra
             zona. -->
        @let cambio = cambioDeHora(c);
        @let local = enElNavegador(c);
        @if (cambio || local) {
          <p class="mt-3 text-pequeno text-texto-suave">
            @if (cambio) { La hora cambia durante la semana de {{ cambio.fase }}: esa semana dura {{ cambio.horas }} horas, porque cada fase cambia siempre a las 12:00 de su zona. }
            @if (local) { Tu navegador usa la {{ horaDelNavegador }}: con ella, el Registro se abrirá el {{ local }}. }
          </p>
        }
        <!-- El texto, junto a la casilla, en una fila que no baja de su palabra
             más larga: la zona se parte dentro de su nombre si no cabe ni sola
             en su renglón. -->
        <label class="diana flex items-start gap-2 mt-4 text-pequeno wrap-anywhere">
          <input #casilla [id]="id('confirmacion')" type="checkbox" [checked]="confirmado() !== null" (change)="confirmar($any($event.target).checked)">
          Confirmo estas fechas y las 12:00, {{ horaDeLaZona(c.huso) }}, para todos los inicios y cierres
        </label>
      }
    </fieldset>
  `
})
export class CalendarioConvocatoriaComponent {
  private servicio = inject(PolivozService);
  readonly semanas = SEMANAS_EN_LETRA;
  // La zona con su nombre corriente, para la prosa: el identificador queda para
  // el campo, donde se escribe.
  readonly horaDeLaZona = horaDeLaZona;

  // Prefijo de los ids, para que dos formularios no choquen.
  readonly prefijo = input('calendario');
  // La última convocatoria confirmada de la casa: propone zona y día, sin
  // confirmarlos.
  readonly preferencias = input<Pick<InicioCalendario, 'huso' | 'diaDeCierre'> | null>(null);
  // Si el comicio nace con una casa nueva (el despliegue): no hereda la hora
  // de las actas de la casa activa.
  readonly casaNueva = input(false, { transform: booleanAttribute });

  readonly dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  // El que se propone sin una convocatoria anterior de la casa, como lo dice la
  // nota bajo los campos.
  readonly diaPropuesto = this.dias[DIA_DE_CIERRE_PROPUESTO].toLowerCase();
  readonly zonas = ZONAS;
  // Sin zona conocida no hay propuesta: se escribe o se elige.
  readonly zonaDelNavegador = zonaConocidaDelNavegador();
  readonly horaDelNavegador = this.zonaDelNavegador ? horaDeLaZona(this.zonaDelNavegador) : '';
  private husoPropuesto() { return this.preferencias()?.huso ?? this.zonaDelNavegador ?? ''; }

  readonly dia = linkedSignal(() => this.preferencias()?.diaDeCierre ?? DIA_DE_CIERRE_PROPUESTO);
  readonly huso = linkedSignal(() => this.husoPropuesto());
  private readonly fechaElegida = signal<string | null>(null);
  private readonly revision = signal(0);
  private readonly confirmacion = signal<string | null>(null);
  private readonly casilla = viewChild<ElementRef<HTMLInputElement>>('casilla');

  // Los inicios los da el servicio, con su reloj: los que admitiría al
  // convocar. Sin zona válida, `null`, distinto de una lista vacía.
  private readonly consulta = computed(() => {
    try {
      return this.servicio.iniciosConvocables(this.huso().trim(), this.dia(), undefined, !this.casaNueva());
    } catch {
      return null;
    }
  });

  readonly opciones = computed(() => this.consulta() ?? []);

  readonly zonaDesconocida = computed(() => {
    if (this.consulta() !== null) return false;
    // Mientras se escribe, un prefijo de una zona conocida no es un error aún.
    const escrito = this.huso().trim().toLowerCase();
    return !escrito || !ZONAS.some(z => z.toLowerCase().startsWith(escrito));
  });

  // Lo elegido si sigue ofreciéndose; si no, el primer inicio con antelación
  // (`inicioPropuesto`).
  readonly propuesta = computed<CalendarioComicio | null>(() => {
    const opciones = this.opciones();
    return opciones.find(c => c.fecha === this.fechaElegida()) ?? inicioPropuesto(opciones, this.servicio.ahora());
  });

  // Si el inicio que queda abre el Registro con menos antelación: elegido a
  // mano, o el único que se ofrece. Se dice bajo el campo, sin impedirlo.
  readonly pocaAntelacion = computed(() => {
    const c = this.propuesta();
    return !!c && limiteDe(c, 'inicio') - this.servicio.ahora() < ANTELACION_DEL_INICIO_PROPUESTO_MS;
  });
  readonly horasDeAntelacion = ANTELACION_DEL_INICIO_PROPUESTO_MS / 3_600_000;

  // Sus fases, como las dibuja la Configuración: todas por venir, porque solo
  // se ofrecen inicios cuyo mediodía no ha llegado.
  readonly hitos = computed(() => {
    const c = this.propuesta();
    return c ? hitosDelCalendario(c, this.servicio.ahora()) : [];
  });

  // El inicio elegido que ya no cabe: su mediodía llegó con el formulario
  // abierto, o ya ha llegado en la zona nueva.
  readonly vencida = computed(() => {
    const elegida = this.fechaElegida();
    const primera = this.opciones()[0];
    return elegida && primera && !this.opciones().some(c => c.fecha === elegida) && elegida < primera.fecha
      ? elegida : null;
  });

  // El calendario confirmado, si alguno: lo que lee el formulario de fuera.
  readonly confirmado = computed<CalendarioComicio | null>(() => {
    const c = this.propuesta();
    return c && this.confirmacion() === this.claveDe(c) ? c : null;
  });

  // Lo elegido, y si difiere de lo que propone al abrirse.
  readonly eleccion = computed<EleccionDelCalendario>(() => ({
    huso: this.huso(), dia: this.dia(), fecha: this.fechaElegida(), confirmada: this.confirmado() !== null
  }));
  readonly tocado = computed(() => {
    const e = this.eleccion();
    return e.confirmada || e.fecha !== null || e.dia !== (this.preferencias()?.diaDeCierre ?? DIA_DE_CIERRE_PROPUESTO)
      || e.huso !== this.husoPropuesto();
  });

  // Lo que falta para confirmar, para `app-por-revisar`: la casilla si hay
  // propuesta; si no, la zona. Una zona inexistente está mal; vacía o a medio
  // escribir, solo falta.
  readonly pendiente = computed<CampoPorRevisar | null>(() => {
    if (this.confirmado()) return null;
    if (this.propuesta()) return { rotulo: 'la confirmación del calendario', campo: '#' + this.id('confirmacion'), falta: true };
    return { rotulo: 'la zona horaria', campo: '#' + this.id('huso'), falta: !(this.zonaDesconocida() && this.huso().trim()) };
  });

  id(campo: string): string {
    return `${this.prefijo()}-${campo}`;
  }

  claveDe(c: CalendarioComicio): string {
    return `${this.revision()}|${c.fecha}|${c.huso}|${c.diaDeCierre}`;
  }

  elegirDia(dia: number) {
    this.retirar();
    this.fechaElegida.set(null);
    this.dia.set(Number(dia));
  }

  escribirZona(huso: string) {
    this.retirar();
    this.huso.set(huso);
  }

  elegirInicio(fecha: string) {
    this.retirar();
    this.fechaElegida.set(fecha || null);
  }

  confirmar(marcada: boolean) {
    const c = this.propuesta();
    // Confirmar es también elegir: si ese inicio vence, se dice.
    if (c && marcada) this.fechaElegida.set(c.fecha);
    this.confirmacion.set(c && marcada ? this.claveDe(c) : null);
  }

  // Devuelve lo elegido. La confirmación vuelve si su inicio sigue
  // ofreciéndose; si su mediodía llegó entretanto, se propone el siguiente sin
  // confirmar, y `vencida` lo dice.
  restaurar(e: EleccionDelCalendario) {
    this.retirar();
    this.dia.set(e.dia);
    this.huso.set(e.huso);
    this.fechaElegida.set(e.fecha);
    const c = this.propuesta();
    if (e.confirmada && c && c.fecha === e.fecha) this.confirmacion.set(this.claveDe(c));
  }

  // Tras desplegar una casa, o al empezar de nuevo: el despliegue siguiente
  // empieza sin nada confirmado, con la zona y el día que dice la nota. Al
  // convocar no hace falta: el formulario se retira con su calendario.
  reiniciar() {
    this.retirar();
    this.fechaElegida.set(null);
    this.dia.set(this.preferencias()?.diaDeCierre ?? DIA_DE_CIERRE_PROPUESTO);
    this.huso.set(this.husoPropuesto());
  }

  private retirar() {
    this.revision.update(n => n + 1);
    this.confirmacion.set(null);
    const casilla = this.casilla()?.nativeElement;
    if (casilla) casilla.checked = false;
  }

  // «miércoles, 30/09/2026»: el día entero y la fecha como la escribe la
  // aplicación, en cifras: con el mes en letra, se cortaría en el teléfono.
  fechaOpcion(fecha: string): string {
    return `${diaEntero(fecha)}, ${fechaLegible(fecha)}`;
  }

  // La semana que no dura 168 horas (`semanaConCambioDeHora`), con coma
  // decimal.
  cambioDeHora(c: CalendarioComicio): { fase: string; horas: string } | null {
    const semana = semanaConCambioDeHora(c);
    return semana && { fase: semana.fase, horas: String(semana.horas).replace('.', ',') };
  }

  // La hora en el navegador, para cuando no coincide con la del comicio.
  enElNavegador(c: CalendarioComicio): string | null {
    if (!this.zonaDelNavegador) return null;
    const local = diaYHora(limiteDe(c, 'inicio'));
    return local === `${fechaAnunciada(c, 'inicio')} a las 12:00` ? null : local;
  }
}
