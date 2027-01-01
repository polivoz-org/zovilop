import { Component, DestroyRef, ElementRef, Injector, afterNextRender, inject, computed, linkedSignal, signal } from '@angular/core';
import { Historial, delRetrato, esBusqueda } from './ui/historial';
import { EncabezadoComponent } from './ui/encabezado.component';
import { CHAPA_DE_CUENTA, ChapaDirective } from './ui/chapa.directive';
import { FichaDirective } from './ui/ficha.directive';
import { BotonDirective } from './ui/boton.directive';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PLURAL_DEL_ROL, PolivozService, CuentaServida, CasaId, Rol } from '../services/polivoz.service';
import type { MotivoSinNombrar } from '../services/roles';
import { enumeracion } from '../services/nucleo';
import { CarrilDirective } from './ui/carril.directive';
import { PieComponent } from './ui/pie.component';
import { Aviso, AvisoComponent } from './ui/aviso.component';
import { IconoComponent } from './ui/icono.component';
import { MarcaPropiaComponent, FILA_PROPIA } from './ui/marca-propia.component';
import { coincide, estorbo, mismosTerminos, noSale, sinLosFiltros, terminosDe } from './ui/busqueda';
import { MarcadoComponent } from './ui/marcado.component';
import { BuscadorComponent } from './ui/buscador.component';
import { enfocador } from './ui/foco';
import { recuentoPorTramos } from './ui/tramos';
import { trasPintar } from './ui/vista';
import { DesplegableComponent } from './ui/desplegable.component';
import { ComoSeHaceComponent } from './ui/como-se-hace.component';
import { ListaComponent } from './ui/lista.component';
import { Impresion } from './ui/impresion';
import { MostrarMasComponent } from './ui/mostrar-mas.component';
import { componiendo } from './ui/atajo';
import { LargoDirective } from './ui/largo.directive';
import { LargoRestanteComponent } from './ui/largo-restante.component';
import { ConMillaresPipe } from './ui/con-millares.pipe';
import { UnidadPipe } from './ui/unidad.pipe';
import { unidad } from '../services/cifras';
import { objeto } from '../services/sesion';
import { MOTIVO_LARGO, LARGO_DE_UN_MOTIVO } from '../services/reglas';
import { cotejada } from '../services/roles';
import { NOTA_DEL_MOTIVO, noSeGuardo, noSeHizo } from './ui/rotulos';

// Una persona en una casa, con su número en su tabla.
interface FilaDePermisos {
  casa: CasaId;
  organizacion: string;
  nombre: string;
  vinculo: string;
  cuenta: CuentaServida;
  n: number;
}

// Un cambio de rol propuesto, a la espera de confirmarse: a quién y en qué
// casa, de qué rol a cuál, y lo que la pregunta advierte.
interface PropuestaDeRol {
  casa: CasaId; organizacion: string; nombre: string;
  de: string; a: string; verbo: string; releva: string | null; sinGestor: string | null; sinTecnico: string | null;
}

// Lo que la pregunta dice en la tabla y a quien la oye (`preguntaDicha`): qué
// pasa con quien se releva, tras su nombre, y cuándo surte efecto el cambio.
const AL_RELEVAR = 'que vuelve a Participante y conserva su cuenta: una casa tiene un Anfitrión. El relevo exige un motivo, que queda firmado con él.';
const surteEfecto = (casa: string): string =>
  `El cambio surte efecto en el acto y queda firmado a tu nombre en el registro administrativo de «${casa}».`;

interface Puesto { rol: Rol; hace: string; nombra: string; }

// Lo que hace cada puesto y quién lo nombra: la regla de `roles.ts`
// (`rolesQueReparte`) en palabras.
const PUESTOS: readonly Puesto[] = [
  { rol: 'Propietario', hace: 'Dirige el servicio: fija su marco, que vale para todas las casas, y nombra a los Técnicos.',
    nombra: 'Nadie lo nombra: es quien presta el servicio. Puede asignar cualquier otro rol, como último recurso.' },
  { rol: 'Técnico', hace: 'Despliega las casas y nombra otro Anfitrión cuando se lo piden: el nuevo releva al anterior.',
    nombra: 'Lo nombra el Propietario.' },
  { rol: 'Anfitrión', hace: 'Configura los comicios de su casa y nombra a sus Gestores. Una casa tiene uno: nombrar a otro releva al anterior.',
    nombra: 'Lo nombra el Técnico, o el Propietario.' },
  { rol: 'Gestor', hace: 'Coteja las altas de la casa: que cada cuenta sea de una persona real, con su vínculo.',
    nombra: 'Lo nombra el Anfitrión de su casa, o el Propietario.' },
  { rol: 'Participante', hace: 'Publica y vota en los comicios que le conciernen.',
    nombra: 'Una cuenta nace Participante, y a ese rol vuelve quien deja otro. Solo la de quien funda la casa nace Anfitrión.' }
];

// Administración de permisos (Propietario, Técnico y Anfitrión): la cadena de
// confianza con alcance jerárquico. El Propietario nombra Técnicos; el Técnico,
// Anfitriones; el Anfitrión, Gestores de su casa. Nadie asigna por encima de su
// alcance, para que el poder no se concentre.
@Component({
  selector: 'app-permisos',
  host: { '(keydown.escape)': 'alEscape($event)' },
  imports: [EncabezadoComponent, ChapaDirective, FichaDirective, BotonDirective, AvisoComponent, NgTemplateOutlet, RouterLink, PieComponent, IconoComponent, MarcaPropiaComponent, BuscadorComponent, MarcadoComponent, DesplegableComponent, ComoSeHaceComponent, ListaComponent, CarrilDirective, MostrarMasComponent, LargoDirective, LargoRestanteComponent, ConMillaresPipe, UnidadPipe],
  template: `
    <div class="pantalla">
      <main class="cuerpo-pantalla">
        <section>
          <app-encabezado [miga]="{ rotulo: ambitoServicio() ? 'Todo el servicio' : servicio.nombreDeLaCasa() }" titulo="Administración de permisos" />
          <p class="mt-3 max-w-lectura text-texto">
            Con tu rol, {{ servicio.miRol() }}, asignas <span data-asignables>{{ enLista(asignables()) }}</span>{{ ambitoServicio() ? ' en todas las casas del servicio' : ' en ' + servicio.nombreDeLaCasa() }}.
          </p>

          <!-- Los filtros por rol y el buscador. Buscar cancela el
               nombramiento pendiente, cuya fila podría dejar de verse. -->
          <div data-vista class="vista mt-6">
            <div role="group" aria-label="Ver solo un rol" data-filtros-rol class="flex flex-wrap gap-1.5">
              @for (r of rolesPresentes(); track r.rol) {
                <button type="button" (click)="alternarRol(r.rol)" class="filtro" [attr.aria-pressed]="rolVisible() === r.rol">
                  {{ r.plural }} <span class="ml-1 tabular-nums">{{ r.n }}</span>
                </button>
              }
            </div>
            <app-buscador class="max-w-formulario" idCampo="buscar-permisos" [rotulo]="ambitoServicio() ? 'Buscar a una persona por nombre, casa o vínculo' : 'Buscar a una persona por nombre o vínculo'"
              [consulta]="busqueda()" (consultaChange)="busqueda.set($event); cancelar()" [resultado]="resultado()" [estorbo]="estorbo()"
              [otraParte]="sinElFiltro()" (aOtraParte)="quitarElFiltro()" />
          </div>

          <!-- Los responsables (Técnicos, Anfitriones y Gestores, la cadena
               de confianza), en su tabla y enteros: son pocos, y entre los
               demás se perderían. En la vista del servicio, con la casa de
               cada uno. -->
          @if (responsables().length) {
          <section aria-labelledby="titulo-responsables" class="mt-8">
            <h2 id="titulo-responsables" class="mb-4 text-titulo-3 text-texto">Responsables</h2>
            <div data-responsables class="marco-tabla accion-fija tabla-en-fichas" appCarril>
              <table role="table" aria-labelledby="titulo-responsables" [class.columnas-de-permisos]="!ambitoServicio()">
                <ng-container *ngTemplateOutlet="cabecera; context: { conCasa: ambitoServicio() }" />
                <tbody role="rowgroup" class="filas-separadas">
                  @for (persona of responsables(); track persona.casa + '|' + persona.nombre) {
                    <ng-container *ngTemplateOutlet="fila; context: { $implicit: persona, conCasa: ambitoServicio() }" />
                  }
                </tbody>
              </table>
            </div>
          </section>
          }

          <!-- Los Participantes, agrupados por casa en la vista del servicio,
               con su cadena de confianza en la cabecera: así se ve si una casa
               tiene Anfitrión. -->
          @if (grupos().length || !responsables().length) {
          <section aria-labelledby="titulo-participantes" class="mt-8">
            <h2 id="titulo-participantes" class="mb-4 text-titulo-3 text-texto">{{ rolVisible() && rolVisible() !== 'Participante' ? 'Responsables' : 'Participantes' }}</h2>
            <div data-participantes class="marco-tabla accion-fija tabla-en-fichas" appCarril>
              <table role="table" aria-labelledby="titulo-participantes" [class.columnas-de-permisos]="!ambitoServicio()">
                <ng-container *ngTemplateOutlet="cabecera; context: { conCasa: false }" />
                <tbody role="rowgroup" class="filas-separadas">
                  @for (g of gruposPintados(); track g.casa) {
                    @if (ambitoServicio()) {
                    <tr role="row" [attr.data-casa]="g.casa" class="bg-superficie-hundida lienzo-hundido border-t border-borde">
                      <td role="cell" colspan="5">
                        <div class="ancho-del-carril flex flex-wrap items-baseline gap-x-4 gap-y-1">
                          <span class="font-serif font-semibold text-texto wrap-anywhere">{{ g.organizacion }}</span>
                          <span class="text-micro text-texto-suave">
                            @if (g.anfitrion) {
                              Anfitrión: <strong class="font-semibold text-texto">{{ g.anfitrion }}</strong>
                            } @else {
                              <strong class="font-semibold text-aviso">Sin Anfitrión</strong>
                            }
                            <span aria-hidden="true" class="mx-1.5 text-borde-control">·</span>
                            @if (g.gestores.length) {
                              {{ g.gestores.length === 1 ? 'Gestor' : 'Gestores' }}: <strong class="font-semibold text-texto">{{ g.gestores.join(', ') }}</strong>
                            } @else {
                              <strong class="font-semibold text-aviso">Sin Gestor</strong>
                            }
                            <span aria-hidden="true" class="mx-1.5 text-borde-control">·</span>
                            <!-- Las que responden frente al total, para que con
                                 un filtro activo «1 persona» no parezca el
                                 tamaño de la casa. -->
                            @if (g.responden === g.total) {
                              {{ g.total | unidad:'persona':'personas' }}
                            } @else {
                              {{ g.responden | conMillares }} de {{ g.total | unidad:'persona':'personas' }}
                            }
                          </span>
                        </div>
                      </td>
                    </tr>
                    }
                    @for (persona of g.filas; track persona.casa + '|' + persona.nombre) {
                      <ng-container *ngTemplateOutlet="fila; context: { $implicit: persona, conCasa: false }" />
                    } @empty {
                    <!-- Una casa cuyas personas son todas responsables: sin
                         esta fila, la cabecera de la casa siguiente se leería
                         como suya. -->
                    <tr role="row" data-sin-participantes>
                      <td role="cell" colspan="5" class="text-pequeno text-texto-suave italic"><p class="ancho-del-carril">Aún no hay Participantes.</p></td>
                    </tr>
                    }
                    <!-- Cada casa se muestra por tramos, con su propio botón;
                         uno solo al final ocultaría las casas que siguen a una
                         grande. -->
                    @if (g.quedan) {
                    <tr role="row">
                      <td role="cell" colspan="5">
                        <div class="ancho-del-carril text-center">
                          <button type="button" data-ver-mas-permisos (click)="verMas(g)"
                            zvBoton="secundario">
                            <app-mostrar-mas [van]="g.filas.length" [total]="g.coinciden" [de]="ambitoServicio() ? g.organizacion : ''" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    }
                  } @empty {
                  <tr role="row">
                    <td role="cell" colspan="5" data-sin-filas><p class="ancho-del-carril">{{ sinFilas() }}</p></td>
                  </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
          }
        </section>

        <!-- La cabecera y la fila de una persona, en las dos tablas; en la
             vista del servicio, la de los responsables lleva además su casa. -->
        <ng-template #cabecera let-conCasa="conCasa">
          <thead role="rowgroup">
            <tr role="row" class="fila-cabecera">
              <!-- Número de fila, no identificador: el identificador es el
                   número del censo de un comicio, y esta lista mezcla casas.
                   Cada tabla numera las suyas. -->
              <th role="columnheader" aria-label="Número de fila" data-pista="Número de fila" class="pista celda-cabecera text-center">#</th>
              <th role="columnheader" class="celda-cabecera">Nombre y apellidos</th>
              @if (conCasa) {
                <th role="columnheader" class="celda-cabecera">Casa</th>
              }
              <th role="columnheader" class="celda-cabecera">Vínculo</th>
              <th role="columnheader" class="celda-cabecera text-center">Estado</th>
              <th role="columnheader" class="celda-cabecera text-center">Rol</th>
            </tr>
          </thead>
        </ng-template>

        <!-- Nombre y vínculo parten renglón si no caben, para no ensanchar la
             tabla. -->
        <ng-template #fila let-persona let-conCasa="conCasa">
          <tr role="row" class="fila-cuerpo" [class]="esPropia(persona) ? FILA_PROPIA : ''" [attr.data-propia]="esPropia(persona) ? '' : null" [attr.data-fila]="persona.casa + '|' + persona.nombre">
            <td role="cell" class="text-center">
              <span zvFicha="persona" [propia]="esPropia(persona)">{{ persona.n }}</span>
            </td>
            <td role="rowheader" data-en-linea class="text-texto font-normal"><app-marcado [texto]="persona.nombre" [terminos]="terminos()" />@if (esPropia(persona)) { <app-marca-propia /> }</td>
            @if (conCasa) {
              <td role="cell" data-rotulo="Casa" data-en-linea class="text-texto-suave"><app-marcado [texto]="persona.organizacion" [terminos]="terminos()" /></td>
            }
            <td role="cell" data-rotulo="Vínculo" data-en-linea class="text-texto-suave">
              @if (persona.vinculo) { <app-marcado [texto]="persona.vinculo" [terminos]="terminos()" /> }
              @else { <span data-valor class="text-micro font-semibold text-texto-suave">Sin cotejar</span> }
            </td>
            <!-- Con los estados de la sala de Verificación, porque distinguir
                 «por cotejar» de «código emitido» decide qué rol se puede
                 asignar. -->
            <td role="cell" data-en-linea="estado" class="text-center select-none">
              @let chapa = chapaDe(persona);
              <span [zvChapa]="chapa.chapa">{{ chapa.rotulo }}</span>
            </td>
            <td role="cell" data-rotulo="Rol" data-en-linea="accion" data-rol class="text-center">
              @if (cambiable(persona)) {
                <!-- El nombre accesible incluye a la persona; si no, el lector
                     solo anunciaría el valor en cada fila. El desplegable va
                     entero, para que la tabla no lo estreche. Sin «ngModel»:
                     en cada fila crearía un control de formulario y pondría
                     el valor después de pintarla, con otra pasada de
                     medidas; con cien filas, volver a la sala tardaría un
                     tercio más. -->
                <app-lista class="min-w-max">
                  <select #sel (change)="proponer(persona, sel.value, sel)" [attr.aria-label]="'Rol de ' + persona.nombre + (ambitoServicio() ? ' en ' + persona.organizacion : '')"
                    [attr.aria-describedby]="esLaPropuesta(persona) ? 'pregunta-de-permisos' : null"
                    class="entrada px-3 py-1.5 text-pequeno font-semibold">
                    @for (r of roles; track r) {
                      <option [value]="r" [selected]="r === persona.cuenta.rol" [disabled]="!asignablesA(persona).includes(r) || !puedeRecibir(persona, r)">{{ r }}</option>
                    }
                  </select>
                </app-lista>
              } @else {
                <!-- El motivo del candado, también en texto oculto. En la fila
                     propia: el rol propio lo asigna un superior. -->
                <span tabindex="0" class="pista diana pista-arriba pista-frase icono-delante gap-1.5 px-3 py-1.5 rounded-control bg-superficie-hundida border border-borde text-micro font-semibold text-texto-suave" [attr.data-pista]="motivoCandado(persona)">
                  <app-icono nombre="candado" [tamano]="12" />
                  {{ persona.cuenta.rol }}<span class="sr-only">, {{ enMinuscula(motivoCandado(persona)) }}</span>
                </span>
              }
            </td>
          </tr>

          <!-- Nombrar exige confirmación, que indica a quién releva: si el
               selector actuara al cambiar, un roce podría destituir sin aviso a
               quien gobierna la casa. El relevo pide además un motivo, que el
               acta firma. La pregunta es la descripción del selector que la
               propuso, donde sigue el foco, y del botón que confirma. -->
          @if (pendiente(); as p) {
            @if (esLaPropuesta(persona)) {
            <tr role="row" class="bg-aviso-fondo">
              <td role="cell" [attr.colspan]="conCasa ? 6 : 5">
                <div class="ancho-del-carril flex flex-col items-start gap-3">
                  <!-- En dos párrafos, para que ninguno pase de tres oraciones:
                       el acto, con a quién releva, y lo que deja. -->
                  <div id="pregunta-de-permisos" class="max-w-lectura space-y-2 text-pequeno text-aviso">
                    <p>
                      <strong class="font-semibold">¿{{ p.verbo }} a {{ p.nombre }}?</strong>
                      @if (p.releva) {
                        Relevas a {{ p.releva }}, {{ AL_RELEVAR }}
                      }
                    </p>
                    <p>
                      @if (p.sinGestor) {
                        {{ p.sinGestor }}
                      }
                      @if (p.sinTecnico) {
                        {{ p.sinTecnico }}
                      }
                      {{ surteEfecto(p.organizacion) }}
                    </p>
                  </div>
                  @if (p.releva) {
                    <!-- Debajo, su tope y lo que queda: cortado sin aviso,
                         el motivo se firmaría a medias. La caja lleva tope
                         de ancho: sin él tomaría el del campo (20 rem), que
                         mide el suyo a partir de ella, y a 320 px se saldría de
                         la ficha y la página se desplazaría de lado. -->
                    <div class="flex flex-col max-w-full">
                      <label for="motivo-del-relevo" class="rotulo-campo">Motivo</label>
                      <input #campoMotivo id="motivo-del-relevo" aria-required="true" type="text" [value]="motivo()" (input)="motivo.set(campoMotivo.value); errorDelMotivo.set(''); aviso.calla()"
                        [zvLargo]="LARGO_DE_UN_MOTIVO" [attr.aria-label]="'Motivo para relevar a ' + p.releva"
                        (keydown.enter)="componiendo($event) || confirmar()" enterkeyhint="done" autocomplete="off"
                        [attr.aria-invalid]="errorDelMotivo() ? true : null" [attr.aria-describedby]="(errorDelMotivo() ? 'motivo-del-relevo-error ' : '') + 'motivo-del-relevo-largo motivo-del-relevo-nota'"
                        class="entrada w-80 max-w-full px-2.5 py-1.5 font-semibold">
                      <!-- Lo que falta, bajo su campo hasta que se corrija: el
                           aviso flotante se va solo. -->
                      @if (errorDelMotivo(); as error) {
                        <p id="motivo-del-relevo-error" class="error-campo">{{ error }}</p>
                      }
                      <app-largo-restante identificador="motivo-del-relevo-largo" [texto]="motivo()" [tope]="LARGO_DE_UN_MOTIVO" siempre />
                      <p id="motivo-del-relevo-nota" class="nota-campo max-w-lectura">{{ NOTA_DEL_MOTIVO }}</p>
                    </div>
                  }
                  <div class="flex flex-wrap gap-2">
                    <button type="button" (click)="confirmar()" aria-describedby="pregunta-de-permisos"
                      zvBoton [tamano]="36">
                      Sí, {{ enMinuscula(p.verbo) }}
                    </button>
                    <button type="button" (click)="cancelar(true)"
                      zvBoton="secundario" [tamano]="36">
                      No, dejarlo como está
                    </button>
                  </div>
                </div>
              </td>
            </tr>
            }
          }
        </ng-template>

        <app-como-se-hace>
          <p class="max-w-lectura">
            Los roles fuera de tu alcance salen bloqueados. Una cuenta pendiente de cotejo o declinada solo puede ser Participante. Para ser Gestor, ha de estar cotejada, y para ser Anfitrión o Técnico, además, activada.
          </p>
          <p class="max-w-lectura">
            Elegir un rol solo lo propone: el cambio pide confirmación y queda firmado a tu nombre en el @if (servicio.miRol() === 'Propietario') {registro administrativo de la casa afectada, que ella lee en su Transparencia.} @else {<a routerLink="/auditoria" fragment="administracion" class="enlace">registro administrativo</a> de la casa afectada.}@if (servicio.rolesAsignables().includes('Anfitrión')) { Relevar a un Anfitrión pide además un motivo, que el acta firma con él.}
          </p>
        </app-como-se-hace>
        <!-- Aparte, y no dentro de «Cómo se hace»: en el teléfono va plegado, y
             sería un desplegable dentro de otro. -->
        <app-desplegable class="mt-3 max-w-lectura" rotulo="¿Quién nombra a quién?">
          <p class="mb-4">La cadena de confianza reparte el poder para que ningún rol concentre el arbitraje: nadie se nombra a sí mismo ni asigna un rol fuera de su alcance.</p>
          <ol role="list" aria-label="Los cinco puestos, del que nombra a los demás al que no nombra a nadie">
            @for (p of puestos; track p.rol; let i = $index, ultimo = $last) {
              <li class="flex gap-3" [attr.aria-current]="p.rol === servicio.miRol() ? 'true' : null">
                <div aria-hidden="true" class="flex flex-col items-center">
                  <span data-chapa="paso" class="numero-de-paso" [class]="p.rol === servicio.miRol() ? 'chapa-acento' : 'chapa-contorno'">{{ i + 1 }}</span>
                  @if (!ultimo) { <span class="my-1 w-0.5 flex-1 bg-borde-control"></span> }
                </div>
                <div class="min-w-0" [class.pb-4]="!ultimo">
                  <p class="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <strong class="font-semibold text-texto">{{ p.rol }}</strong>
                    @if (p.rol === servicio.miRol()) {
                      <span zvChapa="propia">Tu puesto</span>
                    } @else if (asignables().includes(p.rol)) {
                      <span zvChapa="dato">Lo asignas tú</span>
                    }
                  </p>
                  <p class="mt-0.5">{{ p.hace }}</p>
                  <p class="mt-0.5">{{ p.nombra }}</p>
                </div>
              </li>
            }
          </ol>
        </app-desplegable>
      </main>

      <app-aviso [texto]="aviso.texto()" />
      <!-- La pregunta se anuncia al proponerse: el foco se queda en el
           selector, y con las flechas cada rol es una propuesta nueva. -->
      <div role="status" data-pregunta-dicha class="sr-only">{{ preguntaDicha() }}</div>

      <app-pie />
    </div>
  `
})
export class PermisosComponent {
  servicio = inject(PolivozService);
  readonly LARGO_DE_UN_MOTIVO = LARGO_DE_UN_MOTIVO;
  readonly NOTA_DEL_MOTIVO = NOTA_DEL_MOTIVO;
  readonly AL_RELEVAR = AL_RELEVAR;
  readonly surteEfecto = surteEfecto;

  readonly puestos = PUESTOS;

  readonly enLista = enumeracion;

  readonly roles: Rol[] = ['Participante', 'Gestor', 'Anfitrión', 'Técnico'];

  readonly aviso = new Aviso();

  // Con «atrás», «adelante» o al recargar vuelve como se dejó (`Historial`): la
  // búsqueda, el rol mirado y los tramos de cada casa.
  private readonly dejado = inject(Historial).retratarse(
    () => ({ consulta: this.busqueda(), rol: this.rolVisible(), tramos: this.limites() }), inject(DestroyRef));

  readonly busqueda = signal(delRetrato(this.dejado, 'consulta', esBusqueda) ?? '');

  // El Propietario nombra en cualquier casa; el Anfitrión y el Técnico, en una.
  ambitoServicio = computed(() => this.servicio.miRol() === 'Propietario');

  // Toda la casa, a la que pertenecen los roles, y no el censo del comicio
  // de la sesión: en uno restringido podría faltar la Gestora y la cabecera
  // diría «Sin Gestor». Las identidades olvidadas no se listan.
  filas = computed(() => {
    if (this.ambitoServicio()) return this.servicio.censoDelServicio();
    return this.servicio.censoDeLaCasa().map(u => ({
      casa: this.servicio.casaActiva(),
      organizacion: this.servicio.nombreDeLaCasa(),
      nombre: u.nombre,
      vinculo: u.vinculo,
      cuenta: u.cuenta
    }));
  });

  readonly terminos = computed(() => terminosDe(this.busqueda()), { equal: mismosTerminos });
  // Si una persona responde a unos términos: `coinciden` mira sus campos, lo
  // que saldría al quitar el filtro (`sinElFiltro`), y `responde`, también el
  // rol mirado. Las usan la lista y la palabra que la vacía (`estorbo`): con
  // dos copias, si cambiaran los campos de una, la otra señalaría una palabra
  // que no estorba.
  private readonly coinciden = (terminos: readonly string[], u: Omit<FilaDePermisos, 'n'>): boolean =>
    coincide(terminos, [u.nombre, u.organizacion, u.vinculo]);
  private readonly responde = (terminos: readonly string[], u: Omit<FilaDePermisos, 'n'>): boolean => {
    const rol = this.rolVisible();
    return (!rol || u.cuenta.rol === rol) && this.coinciden(terminos, u);
  };
  private readonly filtradas = computed((): FilaDePermisos[] => {
    const terminos = this.terminos();
    // El número es el de la fila en su tabla, sobre la lista entera; buscar no
    // lo cambia. No es un identificador: tras un olvido o un nombramiento, las
    // filas siguientes se mueven.
    let responsables = 0, participantes = 0;
    const conN = this.filas().map(u => ({ ...u, n: u.cuenta.rol === 'Participante' ? ++participantes : ++responsables }));
    return conN.filter(u => this.responde(terminos, u));
  });
  readonly estorbo = computed(() => estorbo(this.filas(), this.terminos(), this.responde));

  // Por qué no sale nadie: lo buscado, dicho con dónde se buscó, o, sin
  // búsqueda, el rol mirado, que se ha quedado sin personas. Como en
  // Verificación.
  readonly sinFilas = computed(() => {
    const rol = this.rolVisible();
    if (this.terminos().length) return noSale(this.busqueda(), rol ? 'entre los ' + PLURAL_DEL_ROL[rol]
      : this.ambitoServicio() ? 'en las cuentas del servicio' : 'en las cuentas de la casa');
    return rol ? `Nadie es ${rol} ${this.ambitoServicio() ? 'en el servicio' : 'en esta casa'}.` : 'Aún no hay cuentas.';
  });

  // Si con el filtro no sale nadie y sin él sí, el buscador lo dice y ofrece
  // quitarlo, sin tocar lo buscado: el filtro está a la vista, pero se pasa por
  // alto al leer «Nadie».
  readonly sinElFiltro = computed(() =>
    sinLosFiltros(this.rolVisible() ? 1 : 0, this.encontradas(), this.filas(), this.terminos(), this.coinciden));
  quitarElFiltro() {
    this.cancelar();
    this.rolVisible.set(null);
  }

  // El rol filtrado, o ninguno. Se ofrecen en el orden de la cadena y solo los
  // que tienen personas, salvo el activo, para poder quitar el filtro.
  readonly rolVisible = signal<Rol | null>(delRetrato(this.dejado, 'rol', (v): v is Rol => (this.roles as unknown[]).includes(v)) ?? null);
  readonly rolesPresentes = computed(() => {
    const orden: Rol[] = ['Técnico', 'Anfitrión', 'Gestor', 'Participante'];
    return orden
      .map(rol => ({ rol, plural: PLURAL_DEL_ROL[rol], n: this.filas().filter(u => u.cuenta.rol === rol).length }))
      .filter(r => r.n > 0 || r.rol === this.rolVisible());
  });
  // Quitar el filtro de un rol que se ha quedado sin nadie se lleva su botón: el
  // foco pasa al primero del grupo o, si no queda ninguno, al buscador.
  alternarRol(rol: Rol) {
    this.cancelar();
    const quitado = this.rolVisible() === rol;
    const seVa = quitado && !this.rolesPresentes().find(r => r.rol === rol)?.n;
    this.rolVisible.set(quitado ? null : rol);
    if (seVa) this.enfocar('[data-filtros-rol] button', '#buscar-permisos');
  }

  readonly encontradas = computed(() => this.filtradas().length);
  // Cuentas y no personas, como en Verificación: una fila por persona y casa,
  // así que quien está en dos casas cuenta dos veces. El Inicio de la Dirección
  // sí cuenta personas.
  readonly resultado = computed(() => {
    const total = this.filas().length;
    const seVen = this.mostradas().length;
    // El filtro puesto, como en Verificación: sin él, «0 de 62 cuentas» se
    // leería como que nadie de la casa responde.
    const rol = this.rolVisible();
    return recuentoPorTramos(this.encontradas(), seVen,
      `${unidad(total, 'cuenta', 'cuentas')} ${this.ambitoServicio() ? 'del servicio' : 'de la casa'}${rol ? ': solo los ' + PLURAL_DEL_ROL[rol] : ''}`, !!rol || this.terminos().length > 0);
  });

  // La cadena de confianza de cada casa (Anfitrión, Gestores y total) se
  // calcula sobre la casa completa, no sobre el resultado de la búsqueda. Se
  // recorre la lista una sola vez.
  private readonly cadenas = computed(() => {
    const por = new Map<CasaId, { total: number; anfitrion: string | null; gestores: string[] }>();
    for (const u of this.filas()) {
      let cadena = por.get(u.casa);
      if (!cadena) por.set(u.casa, cadena = { total: 0, anfitrion: null, gestores: [] });
      cadena.total++;
      if (u.cuenta.rol === 'Anfitrión') cadena.anfitrion ??= u.nombre;
      else if (u.cuenta.rol === 'Gestor') cadena.gestores.push(u.nombre);
    }
    return por;
  });

  // Por tramos y por casa, porque pintar todos los selectores ralentiza la
  // sala. El buscador filtra la lista entera; cambiar la búsqueda o el rol
  // vuelve al primer tramo.
  private readonly TRAMO = 100;
  // Al imprimir, cada casa completa (`impresion.ts`).
  private readonly impresion = inject(Impresion);
  private readonly limites = linkedSignal<string, Readonly<Record<string, number>>>({
    source: () => this.terminos().join(' ') + '|' + (this.rolVisible() ?? ''),
    computation: () => ({})
  });
  constructor() {
    // Los tramos de cada casa, tras la búsqueda y el rol, que los devolverían
    // al primero.
    const tramos = delRetrato(this.dejado, 'tramos', objeto);
    const validos = Object.entries(tramos ?? {}).filter((e): e is [string, number] => Number.isSafeInteger(e[1]) && (e[1] as number) > 0);
    if (validos.length) this.limites.set(Object.fromEntries(validos));
    // Pintada la primera pasada, se pinta el resto (`aMedias`).
    if (this.aMedias()) afterNextRender(() => trasPintar(() => this.aMedias.set(false)), { injector: this.inyector });
  }

  readonly responsables = computed(() => this.filtradas().filter(u => u.cuenta.rol !== 'Participante'));

  // En la vista del servicio y sin filtro, cada casa lleva su cabecera aunque no
  // tenga Participantes: su cadena dice si le falta Anfitrión o Gestor.
  readonly grupos = computed(() => {
    const por = new Map<CasaId, { organizacion: string; coinciden: FilaDePermisos[]; responden: number }>();
    for (const u of this.filtradas()) {
      let casa = por.get(u.casa);
      if (!casa) por.set(u.casa, casa = { organizacion: u.organizacion, coinciden: [], responden: 0 });
      casa.responden++;
      if (u.cuenta.rol === 'Participante') casa.coinciden.push(u);
    }
    const cadenas = this.cadenas();
    const limites = this.limites();
    const todas = this.ambitoServicio() && !this.rolVisible() && !this.terminos().length;
    return [...por].filter(([, { coinciden }]) => todas || coinciden.length).map(([id, { organizacion, coinciden, responden }]) => {
      const limite = this.impresion.tope(limites[id] ?? this.TRAMO);
      const siguiente = coinciden[limite];
      return {
        casa: id,
        organizacion,
        filas: coinciden.slice(0, limite),
        coinciden: coinciden.length,
        // Las de la casa que responden, responsables incluidos, para su
        // cabecera.
        responden,
        quedan: Math.max(0, coinciden.length - limite),
        // La primera fila que mostrará «Mostrar más», para darle el foco.
        siguiente: siguiente ? siguiente.casa + '|' + siguiente.nombre : null,
        ...cadenas.get(id)!
      };
    });
  });

  readonly mostradas = computed(() => [...this.responsables(), ...this.grupos().flatMap(g => g.filas)]);

  // Al llegar, la primera pasada pinta los responsables y las primeras veinte
  // filas de Participantes, y el resto llega en cuanto se pinta. Si se pintara
  // la lista entera a la primera, el toque que trae la sala tardaría en verse
  // respondido (en el teléfono, un quinto de segundo con cien selectores). Al
  // volver a su entrada («atrás», «adelante» o al recargar), se pinta entera,
  // para que su sitio caiga donde se dejó. Lo que se cuenta es la lista entera,
  // y en papel va entera.
  private readonly PRIMERAS = 20;
  private readonly aMedias = signal(this.dejado === undefined);
  readonly gruposPintados = computed(() => {
    const grupos = this.grupos();
    if (!this.aMedias() || this.impresion.enCurso()) return grupos;
    const pintados: typeof grupos = [];
    let caben = this.PRIMERAS;
    for (const g of grupos) {
      if (caben <= 0) break;
      const filas = g.filas.slice(0, caben);
      caben -= filas.length;
      // La casa a medias, sin su «Mostrar más», que traería otro tramo.
      pintados.push(filas.length < g.filas.length ? { ...g, filas, quedan: 0 } : g);
    }
    return pintados;
  });

  // Si era el último tramo, el botón desaparece: el foco pasa a la primera fila
  // nueva.
  verMas(g: { casa: CasaId; siguiente: string | null }) {
    this.limites.update(l => ({ ...l, [g.casa]: (l[g.casa] ?? this.TRAMO) + this.TRAMO }));
    if (g.siguiente) this.enfocar(`tr[data-fila="${CSS.escape(g.siguiente)}"]`);
  }

  // Alcance jerárquico, según el servicio.
  asignables = computed<Rol[]>(() => this.servicio.rolesAsignables());

  // Lo que puede dar a quien tiene el rol de la fila (`rolesQueDaA`): su
  // alcance, o nada; o la anfitrionía, si nombra un Técnico y la fila es de un
  // Gestor.
  asignablesA(persona: FilaDePermisos): Rol[] {
    return this.servicio.rolesAsignablesA(persona.cuenta.rol);
  }

  // La fila propia, en la casa de quien asigna. En el ámbito del servicio no
  // hay ninguna: el Propietario no pertenece a ninguna casa.
  readonly FILA_PROPIA = FILA_PROPIA;
  esPropia(persona: FilaDePermisos): boolean {
    return !this.ambitoServicio() && persona.nombre === this.servicio.miNombre();
  }

  // Un rol de confianza solo se asigna a una cuenta cotejada, como exige el
  // servicio.
  puedeRecibir(persona: FilaDePermisos, rol: Rol): boolean {
    return rol === 'Participante' || cotejada(persona.cuenta);
  }

  // La chapa del estado de la fila, como en Verificación. Con tipo: el contexto
  // de la plantilla de la fila no lo lleva.
  chapaDe(fila: FilaDePermisos) {
    return CHAPA_DE_CUENTA[fila.cuenta.estado];
  }

  // Solo se gestiona a quien está dentro del alcance y puede recibir otro rol;
  // a una cuenta sin cotejar que ya es Participante, el selector solo ofrecería
  // opciones desactivadas. La fila propia, nunca: nadie se nombra a sí mismo
  // (`motivoSinNombrar`), tampoco el Técnico de visita en una casa de la que es
  // miembro.
  cambiable(persona: FilaDePermisos): boolean {
    return !this.esPropia(persona) && this.asignablesA(persona).some(r => r !== persona.cuenta.rol && this.puedeRecibir(persona, r));
  }

  // Por qué una fila no tiene selector, para el globo y el texto oculto. Un
  // Gestor que agota su código vuelve a la cola con el cargo: el Técnico solo
  // podría darle la anfitrionía, que pide la cuenta cotejada.
  motivoCandado(persona: FilaDePermisos): string {
    if (this.esPropia(persona)) return 'Tu propio rol: lo asigna quien está por encima';
    if (!this.asignablesA(persona).some(r => r !== persona.cuenta.rol)) return 'Fuera de tu alcance';
    return `Cuenta sin cotejar: ${persona.cuenta.rol === 'Participante' ? 'solo puede ser Participante' : 'no puede ser Anfitrión'}`;
  }
  enMinuscula(texto: string): string {
    return texto.charAt(0).toLowerCase() + texto.slice(1);
  }

  // ---- Nombrar, en dos pasos ----
  //
  // El primero propone; el segundo, tras indicar a quién releva, nombra. Si
  // la casa se queda sin Gestor, se dice quién llevará su cola (`sinGestor`), y
  // si el servicio se queda sin Técnico, que nadie lo atenderá (`sinTecnico`).
  readonly pendiente = signal<PropuestaDeRol | null>(null);
  private selectorPendiente: HTMLSelectElement | null = null;
  // El motivo del relevo, si lo hay: se escribe en la pregunta.
  readonly motivo = signal('');
  // Lo que le falta al motivo del relevo, bajo su campo hasta que se corrige.
  readonly errorDelMotivo = signal('');
  readonly componiendo = componiendo;

  esLaPropuesta(fila: FilaDePermisos): boolean {
    const p = this.pendiente();
    return !!p && p.casa === fila.casa && p.nombre === fila.nombre;
  }

  // La pregunta en texto, para la región que la anuncia: lo mismo que se lee
  // en su fila.
  readonly preguntaDicha = computed(() => {
    const p = this.pendiente();
    if (!p) return '';
    return [`¿${p.verbo} a ${p.nombre}?`,
      p.releva ? `Relevas a ${p.releva}, ${AL_RELEVAR}` : null,
      p.sinGestor, p.sinTecnico,
      surteEfecto(p.organizacion)]
      .filter(Boolean).join(' ');
  });

  proponer(fila: FilaDePermisos, rol: string, sel?: HTMLSelectElement) {
    const actual = fila.cuenta.rol;
    if (actual === rol) { this.cancelar(); return; }

    // Si no es posible, el motivo lo da el servicio. El selector vuelve al rol
    // que se proponía en la fila, si su pregunta sigue abierta, o al vigente.
    const motivo = this.servicio.motivoSinNombrar(fila.casa, fila.nombre, rol);
    if (motivo) {
      this.revertir(sel, this.esLaPropuesta(fila) ? this.pendiente()!.a : actual);
      this.aviso.di(this.noSeAsigno(motivo, fila, rol));
      return;
    }

    // Una propuesta sustituye a la de otra fila, cuyo selector vuelve al rol
    // vigente.
    const anterior = this.pendiente();
    if (anterior && this.selectorPendiente !== (sel ?? null)) this.revertir(this.selectorPendiente, anterior.de);
    this.selectorPendiente = sel ?? null;
    this.motivo.set('');
    this.errorDelMotivo.set('');
    // El aviso de un acto anterior taparía los botones de la pregunta.
    this.aviso.calla();
    this.pendiente.set({
      casa: fila.casa,
      organizacion: fila.organizacion,
      nombre: fila.nombre,
      de: actual,
      a: rol,
      verbo: rol === 'Participante' ? 'Devolver a Participante' : `Nombrar ${rol}`,
      releva: rol === 'Anfitrión' ? this.servicio.anfitrionDe(fila.casa, fila.nombre) : null,
      // Deja de ser Gestor con cualquier otro rol, no solo al volver a
      // Participante: si pasa a Técnico o a Anfitrión, la cola también se queda
      // sin esa persona.
      sinGestor: rol !== 'Gestor' ? this.colaSinGestor(fila.casa, rol, this.servicio.dejaLaColaSinGestor(fila.casa, fila.nombre)) : null,
      sinTecnico: rol !== 'Técnico' && this.servicio.esElUnicoTecnico(fila.casa, fila.nombre)
        ? 'Es el único Técnico del servicio: hasta que nombres otro, nadie visitará las casas ni desplegará otras, y entrar como Técnico quedará cerrado. Los relevos de Anfitrión los harás tú.'
        : null
    });
    // La pregunta sale bajo la fila, y el foco se queda en el selector: con la
    // fila al pie de la ventana no se vería, y el selector, que ya dice el rol
    // nuevo, parecería haberlo asignado.
    afterNextRender(() => this.raiz.nativeElement.querySelector('#pregunta-de-permisos')?.closest('tr')?.scrollIntoView({ block: 'nearest' }),
      { injector: this.inyector });
  }

  // Sin Gestor que coteje, coteja el Anfitrión: quien nombra, si lo es, o la
  // persona nombrada, si pasa a serlo. Si quedan Gestores que aún no activaron
  // su cuenta, la cola es suya hasta que uno lo haga (`dejaLaColaSinGestor`).
  private colaSinGestor(casa: CasaId, rol: string, deja: 'sin-gestor' | 'sin-activar' | null): string | null {
    if (!deja) return null;
    const [unico, otro, hasta] = deja === 'sin-gestor'
      ? ['Es el único Gestor de la casa', 'haya otro Gestor', 'hasta que nombres otro']
      : ['Es el único Gestor de la casa con la cuenta activada', 'otro Gestor active la suya', 'hasta que otro Gestor active la suya'];
    if (rol === 'Anfitrión') return `${unico}: como Anfitrión seguirá cotejando las altas hasta que ${otro}.`;
    if (this.servicio.miRol() === 'Anfitrión') return `${unico}: ${hasta}, las altas las cotejarás tú.`;
    const anfitrion = this.servicio.anfitrionDe(casa);
    return `${unico}: hasta que ${deja === 'sin-gestor' ? 'haya otro' : 'otro active la suya'}, las altas las cotejará su Anfitrión${anfitrion ? `, ${anfitrion}` : ''}.`;
  }

  confirmar() {
    const p = this.pendiente();
    if (!p) return;
    // Un relevo sin motivo, o con uno que no cabe, no se firma: la pregunta
    // sigue abierta, con el foco en su campo.
    const motivo = this.motivo();
    const sinMotivo = p.releva ? this.servicio.motivoSinNombrar(p.casa, p.nombre, p.a, motivo) : null;
    if (sinMotivo === 'relevo-sin-motivo' || sinMotivo === 'motivo-largo') {
      this.errorDelMotivo.set(this.textoSinNombrar(sinMotivo, p, p.a));
      this.aviso.di(this.noSeAsigno(sinMotivo, p, p.a));
      this.raiz.nativeElement.querySelector<HTMLElement>('#motivo-del-relevo')?.focus();
      return;
    }
    const nombrado = this.servicio.nombrar(p.casa, p.nombre, p.a, motivo);
    // Sin guardarse, la pregunta sigue abierta con su motivo, para repetirlo.
    if (nombrado === 'sin-guardar') {
      this.aviso.di(noSeGuardo(`asignar el rol de ${p.a} a ${p.nombre}`, `seguiría como ${p.de}`));
      return;
    }
    const selector = this.selectorPendiente;
    this.pendiente.set(null);
    this.selectorPendiente = null;
    this.devolverFoco(p);
    if (nombrado !== 'ok') {
      // Si se rechaza, el selector vuelve al rol vigente y se explica el
      // motivo: entre proponer y confirmar pudo cambiar la cuenta.
      this.revertir(selector, p.de);
      this.aviso.di(this.noSeAsigno(nombrado, p, p.a));
      return;
    }
    this.aviso.di(p.releva
      ? `Nuevo rol de ${p.nombre}: Anfitrión de «${p.organizacion}». ${p.releva} vuelve a Participante.`
      : `Nuevo rol de ${p.nombre}: ${p.a}.`);
  }

  // El motivo del servicio, con las palabras de esta sala. Sin `default`: un
  // motivo nuevo no compila hasta tener su texto, en vez de llegar a la
  // pantalla con uno genérico.
  private textoSinNombrar(motivo: MotivoSinNombrar, fila: FilaDePermisos | PropuestaDeRol, rol: string): string {
    switch (motivo) {
      case 'sin-relevo': return `«${fila.organizacion}» necesita un Anfitrión: asigna antes el rol a otra persona.`;
      case 'rol-fuera-de-alcance': return `El rol ${rol} queda fuera de tu alcance.`;
      case 'propio': return 'Tu propio rol no lo asignas tú: lo asigna quien está por encima.';
      case 'persona-fuera-de-alcance': return `El rol que hoy tiene ${fila.nombre} queda fuera de tu alcance: lo asigna quien está por encima.`;
      case 'sin-cotejar': return `La cuenta de ${fila.nombre} está sin cotejar: solo puede ser Participante.`;
      case 'anfitrion-sin-activar': return `${fila.nombre} aún no ha activado su cuenta: como Anfitrión no podría administrar «${fila.organizacion}». Que la active antes con su código.`;
      case 'tecnico-sin-activar': return `${fila.nombre} aún no ha activado su cuenta: como Técnico cotejaría a los Anfitriones fundacionales sin que constara quién usa su cuenta. Que la active antes con su código.`;
      case 'miembro-de-otra-casa': return `${fila.nombre} tiene en otra casa la cuenta cotejada o un cargo, y el personal del servicio no vota ni tiene cargo en ninguna: no se le nombra Técnico mientras sea miembro de ella.`;
      case 'con-actividad-abierta': return `${fila.nombre} ha empezado a votar o ha firmado en un comicio de «${fila.organizacion}» que aún no ha concluido, y el personal del servicio no publica ni vota: no se le nombra Técnico hasta que concluya.`;
      case 'del-servicio': return `${fila.nombre} es Técnico del servicio, y el personal no tiene cargo en ninguna casa cliente.`;
      case 'relevo-sin-motivo': return 'Escribe el motivo: una anfitrionía no se releva sin él.';
      case 'motivo-largo': return MOTIVO_LARGO;
      case 'sin-activar': return 'Activa antes tu cuenta: hasta entonces no puedes nombrar a nadie.';
      case 'fuera-del-censo': return `${fila.nombre} ya no está en el censo de «${fila.organizacion}».`;
      case 'otra-casa': return `Solo nombras en tu casa, y «${fila.organizacion}» no lo es.`;
      case 'sin-visita': return `Solo nombras en la casa que visitas, y no estás de visita en «${fila.organizacion}».`;
      case 'casa-inexistente': return `«${fila.organizacion}» ya no está en el servicio.`;
    }
  }

  // El aviso de un nombramiento rechazado: que no se asignó y por qué. Lo que
  // le falta al motivo se explica bajo su campo; aquí se dice como la causa del
  // rechazo.
  private noSeAsigno(motivo: MotivoSinNombrar, fila: FilaDePermisos | PropuestaDeRol, rol: string): string {
    const porQue = motivo === 'relevo-sin-motivo' ? 'falta el motivo, y una anfitrionía no se releva sin él.'
      : motivo === 'motivo-largo' ? `el motivo pasa de ${LARGO_DE_UN_MOTIVO} caracteres.` : this.textoSinNombrar(motivo, fila, rol);
    return noSeHizo(`No se ha asignado el rol de ${rol}`, porQue, [fila.nombre]);
  }

  // Cancelar devuelve el selector al rol vigente.
  cancelar(explicito = false) {
    const p = this.pendiente();
    if (!p) return;
    this.revertir(this.selectorPendiente, p.de);
    this.pendiente.set(null);
    this.selectorPendiente = null;
    if (explicito) {
      this.aviso.di('Sin cambios.');
      this.devolverFoco(p);
    }
  }

  // Escape desiste como «No, dejarlo como está», desde el selector que propuso,
  // donde se queda el foco, o desde la pregunta.
  alEscape(e: Event) {
    if (!this.pendiente() || componiendo(e)) return;
    e.stopPropagation();
    this.cancelar(true);
  }

  // Confirmar o cancelar elimina la fila de la pregunta y su botón. El foco
  // vuelve al selector de esa persona; si ya no tiene selector, a su fila; y si
  // el filtro la oculta, al buscador. Como en Verificación.
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly inyector = inject(Injector);
  private readonly enfocar = enfocador();
  private devolverFoco(p: PropuestaDeRol) {
    const fila = `tr[data-fila="${CSS.escape(p.casa + '|' + p.nombre)}"]`;
    this.enfocar(`${fila} select`, fila, '#buscar-permisos');
  }

  // El valor enlazado no cambió, así que Angular no reescribe el selector: el
  // rol se repone directamente sobre el elemento.
  private revertir(sel: HTMLSelectElement | null | undefined, rol: string) {
    if (sel) sel.value = rol;
  }
}
