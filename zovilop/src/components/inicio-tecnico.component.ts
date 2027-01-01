import { Component, computed, inject } from '@angular/core';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ChapaDirective, estadoDeFase } from './ui/chapa.directive';
import { BotonDirective } from './ui/boton.directive';
import { IconoComponent } from './ui/icono.component';
import { EncabezadoComponent, MIGA_DEL_SERVICIO } from './ui/encabezado.component';
import { PolivozService } from '../services/polivoz.service';
import { PieComponent } from './ui/pie.component';
import { EntradaComponent } from './ui/entrada.component';
import { DesplegableComponent } from './ui/desplegable.component';
import { AvisoComponent } from './ui/aviso.component';
import { cifraConRotulo } from '../services/cifras';
import { CifrasComponent, cifraDelRol } from './ui/cifras.component';
import { UnidadPipe } from './ui/unidad.pipe';
import { DiaYHoraPipe } from './ui/dia-y-hora.pipe';
import { MotivoDeLaVisitaComponent, Visitas } from './ui/motivo-de-la-visita.component';

// El Inicio del Técnico, su parte de guardia, en dos secciones: la visita, que
// se abre y se cierra aquí y va delante mientras dura, y las casas que piden
// atención, en el orden en que piden que actúe (`parteDeGuardia`), cada una con
// su motivo y su acceso, y en su puesto, los mensajes sin leer. Las dos abren
// con su filete y llevan su epígrafe debajo, como las de los demás Inicios; la
// de las casas, con algo que atender, es la caja del acto.
//
// El encabezado no muestra la fase del comicio que se visita, que no es del
// Técnico: va en el bloque de la visita, con la casa y el comicio.
@Component({
  selector: 'app-inicio-tecnico',
  imports: [ChapaDirective, BotonDirective, IconoComponent, EncabezadoComponent, RouterLink, DatePipe, DiaYHoraPipe, NgTemplateOutlet, PieComponent, EntradaComponent, DesplegableComponent, AvisoComponent, CifrasComponent, UnidadPipe, MotivoDeLaVisitaComponent],
  template: `
    <div class="pantalla">
      <main class="cuerpo-pantalla">

        <app-encabezado [miga]="MIGA_DEL_SERVICIO" titulo="Parte de guardia" fraseEnNota
          frase="Tu visita, si la hay, las casas que piden atención y tus mensajes nuevos. Van primero las casas que se han quedado sin quien convoque o coteje, después las de plazo más corto, luego los mensajes y al final las que ya no tienen remedio. Mientras dura tu visita, la casa la ve en su Inicio." />

        <div class="mt-8 space-y-10">
          <!-- La visita en curso, si la hay, antes que nada: es lo que el
               Técnico está haciendo. Sin ella, su sección va al final. -->
          @if (servicio.conectada()) {
            <ng-container [ngTemplateOutlet]="laVisita" />
          }

          <!-- Sin nada que atender, esta sección no lleva acto ni caja: es
               una más, bajo su filete. Los textos vienen del servicio, para
               que coincidan con la tabla de Espacios. -->
          <section data-casas aria-labelledby="las-casas" class="ahora" [class.filete]="!porAtender()" [attr.data-acto]="porAtender() ? '' : null">
            <p class="epigrafe flex items-center gap-2">Las casas</p>
            <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <h2 id="las-casas" class="min-w-0 text-titulo-3 text-texto">{{ piden().length ? (piden().length === 1 ? 'Atiende este comicio' : 'Atiende estos comicios') : nuevos() ? 'Lee lo que te han escrito' : 'Nada que atender' }}</h2>
              <!-- Cuenta comicios, porque el diagnóstico es por comicio y una
                   casa puede celebrar varios. -->
              <span zvChapa="dato">{{ total() | unidad:'comicio':'comicios' }} · {{ total() - servicio.comiciosConIncidencias() }} en orden</span>
            </div>

            @if (!piden().length) {
              <p class="mt-1.5 text-base text-texto max-w-lectura">
                {{ total() === 1 ? 'El único comicio desplegado está' : 'Los ' + total() + ' comicios desplegados están' }} en orden. Cada casa tiene un Anfitrión y un Gestor con la cuenta activada, y ningún comicio tiene el censo corto, ni es inviable, ni queda bajo su umbral de participación.
              </p>
              <!-- Con los datos de partida, nada pide atención hasta que un
                   comicio en Publicación congela una lista corta. -->
              @if (servicio.comicioEnFase('Publicación')) {
                <p class="mt-3 nota-demo text-pequeno">
                  <span class="recuadro-marca">DEMO</span>
                  <span>Adelanta el día con «DEMO» y algún comicio pedirá que lo atiendas.</span>
                </p>
              }
            }
            @if (porAtender()) {
              <ul role="list" class="mt-4 filas-separadas border-y border-borde">
                @for (c of piden(); track c.id; let i = $index) {
                  @if (i === puestoDeLosMensajes()) { <ng-container [ngTemplateOutlet]="losMensajes" /> }
                  <li class="flex flex-wrap items-start gap-x-6 gap-y-3 py-4">
                    <div class="min-w-0 flex-1 basis-64">
                      <p class="font-semibold text-texto">{{ c.nombre }}</p>
                      <p class="mt-0.5 text-pequeno text-texto-suave">{{ c.comicio }} · {{ c.fase }}</p>
                      <!-- El motivo de cada aviso, visible junto a su chapa:
                           un «title» tarda en aparecer y no funciona en
                           pantallas táctiles. -->
                      <ul role="list" class="mt-2.5 flex flex-col gap-1.5">
                        @for (m of c.motivos; track m.etiqueta) {
                          <li class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                            <span [zvChapa]="m.grave ? 'grave' : 'aviso'">{{ m.etiqueta }}</span>
                            <span class="text-pequeno text-texto">{{ m.porque }}.</span>
                          </li>
                        }
                      </ul>
                    </div>
                    <!-- Visitarla, o escribir a su Anfitrión sin visitarla: una
                         carta no necesita la visita, que se anuncia y se
                         firma. La caja encoge y parte renglón: a 320 px, con
                         «Visitada» y el texto espaciado, se saldría de la
                         fila. -->
                    <div class="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-3">
                      @if (dentroDe(c.id)) {
                        <span zvChapa="en-curso" class="shrink-0">Visitada</span>
                      } @else {
                        <button type="button" [attr.data-acceder]="c.id" (click)="visitas.visitar(c.id, $event)"
                          [attr.aria-label]="'Visitar ' + c.nombre + ', ' + c.comicio" zvBoton="secundario" [tamano]="36" class="shrink-0">
                          Visitar
                        </button>
                      }
                      @if (anfitrionDe(c.id); as a) {
                        <a [attr.data-escribir-al-anfitrion]="c.id" data-no-imprimir routerLink="/comunicacion" [queryParams]="{ para: a.nombre, casa: a.casa }" fragment="anfitrion"
                          [attr.aria-label]="'Escribir al Anfitrión de ' + c.nombre + ', ' + a.nombre" class="enlace-suave diana text-pequeno font-medium">Escribir al Anfitrión</a>
                      }
                    </div>
                  </li>
                }
                @if (puestoDeLosMensajes() === piden().length) { <ng-container [ngTemplateOutlet]="losMensajes" /> }
              </ul>
            }

            <!-- Solo lleva a la lista: en papel no sale. -->
            <a data-no-imprimir routerLink="/espacios" class="enlace-suave diana mt-4 inline-flex items-center gap-2 text-pequeno font-medium">
              {{ total() === 1 ? 'Verlo' : 'Ver los ' + total() }} y desplegar una casa nueva
              <app-icono nombre="flecha-derecha" [tamano]="16" clase="flecha" />
            </a>
          </section>

          @if (!servicio.conectada()) {
            <ng-container [ngTemplateOutlet]="laVisita" />
          }
        </div>

        <!-- Los mensajes sin leer, una fila más: la casa que pide otro
             Anfitrión, porque el suyo se va o no la atiende, solo lo dice por
             ahí. -->
        <ng-template #losMensajes>
          <li data-mensajes-del-parte class="flex flex-wrap items-center gap-x-6 gap-y-3 py-4">
            <p class="min-w-0 flex-1 basis-64 font-semibold text-texto">{{ nuevos() | unidad:'mensaje nuevo':'mensajes nuevos' }}</p>
            <a routerLink="/comunicacion" zvBoton="secundario" [tamano]="36" class="shrink-0">Abrir Comunicación</a>
          </li>
        </ng-template>

        <ng-template #laVisita>
          <section data-visita aria-labelledby="la-visita" class="filete">
            <p class="epigrafe">La visita</p>

            @if (servicio.conectada()) {
              <div class="mt-2">
                <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <h2 id="la-visita" class="min-w-0 text-titulo-3 text-texto">{{ servicio.nombreDeLaCasa() }}</h2>
                      <span [zvChapa]="estadoDeFase(servicio.fase())">{{ servicio.fase() }}</span>
                    </div>
                    <p class="mt-1 text-pequeno text-texto">{{ servicio.nombreDelComicio() }} · {{ servicio.resumenDeLaFase() }}</p>
                    <!-- Desde cuándo dura la visita, como lo ve la casa. Va
                         en texto porque la chapa es la de la fase. Si empezó
                         otro día, lleva la fecha. -->
                    @if (servicio.soporteEnCurso(); as visita) {
                      <p data-desde-la-visita class="mt-3 flex items-center gap-2 text-pequeno text-texto">
                        <app-icono nombre="reloj" [tamano]="16" clase="shrink-0 text-texto-suave" />
                        @if (servicio.esDeHoy(visita.desde)) {
                          De visita desde las {{ visita.desde | date:'HH:mm' }}, a la vista de la casa
                        } @else {
                          De visita desde el {{ visita.desde | diaYHora }}, a la vista de la casa
                        }
                      </p>
                      <!-- El motivo, como lo lee la casa en su aviso. -->
                      <p data-motivo-de-la-visita class="mt-1.5 pl-6 text-pequeno text-texto">Por este motivo: «{{ visita.motivo }}»</p>
                    }
                    <!-- Lo que alcanza la visita, y por qué no más: plegado. -->
                    <app-desplegable nota="plegada" de="la-visita" class="mt-3">
                      <p>Tu visita es de consulta y comunicación, y en ella puedes nombrar otro Anfitrión. No puedes publicar, votar, cotejar altas ni cambiar la configuración: nadie actúa en Zovilop en nombre de otra persona.</p>
                    </app-desplegable>
                  </div>
                  <button type="button" data-finalizar (click)="visitas.finalizar($event)" zvBoton="secundario" class="shrink-0 self-start">
                    Finalizar visita
                  </button>
                </div>

                <!-- Los miembros de la casa por rol: sin Gestores, las altas
                     las coteja solo su Anfitrión; sin Anfitrión, nadie
                     configura. Los Técnicos no son de la casa y no se
                     cuentan. -->
                <div class="@container mt-5 pt-4 border-t border-borde">
                  <ul app-cifras data-reparto class="grid grid-cols-1 gap-y-4 @3xs:grid-cols-2 @3xs:gap-x-6 @sm:grid-cols-[repeat(3,minmax(0,9rem))]" [cifras]="reparto()"></ul>
                </div>
              </div>

              <!-- Lo que se hace en la casa visitada. El registro de sus actas
                   va aquí, con la visita. -->
              <ul role="list" class="mt-5 border-t border-borde pt-4 filas-separadas">
                <li app-entrada titulo="Registro administrativo" ruta="/auditoria" fragmento="administracion" icono="documento">
                  Las actas de esta casa: cotejos, nombramientos, configuración y visitas de soporte.
                </li>
                <li app-entrada titulo="Escribe a sus responsables" ruta="/comunicacion" fragmento="anfitrion" icono="sobre"
                  porque="Lo que te contesten llega a tu buzón, el mismo para todas las casas. A sus responsables les escribes también sin visitarla.">
                  A su Anfitrión y a sus Gestores. A quien participa en ella le contestas cuando te escribe.
                </li>
                <!-- Nombrar otro Anfitrión, el único acto del Técnico en una
                     visita: sin Anfitrión, nadie puede configurar la casa. El
                     aviso va también en texto, en su cifra. -->
                <li app-entrada titulo="Nombra otro Anfitrión" ruta="/permisos" icono="llave" [alerta]="sinAnfitrion()"
                  [porque]="sinAnfitrion() ? 'De visita es tu único acto, y queda firmado en su registro administrativo.' : 'El nuevo releva al anterior, que conserva su cuenta. Los dos actos quedan firmados.'">
                  @if (sinAnfitrion()) {
                    <span zvChapa="aviso" cifra>Sin Anfitrión</span>
                  }
                  @if (sinAnfitrion()) {
                    Esta casa se ha quedado sin Anfitrión y nadie puede configurarla. Nombra uno.
                  } @else {
                    Si la casa te lo pide, porque su Anfitrión se va o no la atiende, nombra a otro.
                  }
                </li>
              </ul>
            } @else {
              <div class="mt-2">
                <h2 id="la-visita" tabindex="-1" class="text-titulo-4 text-texto">Sin visita en curso</h2>
                <p class="mt-1 max-w-lectura text-pequeno text-texto">
                  Visita una casa desde Espacios para consultar sus actas o nombrar otro Anfitrión. A sus responsables les escribes sin visitarla.
                </p>
              </div>
            }
          </section>
        </ng-template>
      </main>

      @if (visitas.pidiendo(); as p) {
        <app-motivo-de-la-visita [casa]="p.casa" [comicio]="p.comicio" [escrito]="p.escrito"
          (iniciar)="visitas.iniciar($event)" (cerrado)="visitas.pidiendo.set(null)" />
      }

      <app-aviso [texto]="visitas.aviso.texto()" />

      <app-pie />
    </div>
  `
})
export class InicioTecnicoComponent {
  readonly MIGA_DEL_SERVICIO = MIGA_DEL_SERVICIO;
  servicio = inject(PolivozService);

  readonly piden = this.servicio.comiciosQuePidenAtencion;
  readonly nuevos = this.servicio.mensajesNuevos;
  readonly porAtender = computed(() => this.piden().length > 0 || this.nuevos() > 0);
  // Delante de qué comicio van los mensajes: del primero que ya no tiene
  // remedio o, si todos lo tienen, tras el último. Sin ninguno nuevo, no van.
  readonly puestoDeLosMensajes = computed(() => {
    const sinRemedio = this.piden().findIndex(c => c.sinRemedio);
    return !this.nuevos() ? -1 : sinRemedio < 0 ? this.piden().length : sinRemedio;
  });
  readonly total = computed(() => this.servicio.comiciosDelServicio().length);
  readonly sinAnfitrion = computed(() => this.servicio.reparteDeLaCasa().anfitriones === 0);

  // A quién se escribe por un comicio que pide atención, sin visitar su casa:
  // a su Anfitrión, si lo tiene, en su casa (`?casa=`).
  anfitrionDe(id: string): { nombre: string; casa: string } | null {
    const fila = this.servicio.comiciosDelServicio().find(s => s.id === id);
    return fila?.anfitrion ? { nombre: fila.anfitrion, casa: fila.casa } : null;
  }

  // La casa visitada lo indica en su fila, sin botón de acceso.
  dentroDe(id: string): boolean {
    return this.servicio.conectada() && id === this.servicio.comicioActivo();
  }

  // Los miembros de la casa por rol, con el rótulo que concuerda con su cifra
  // («1 Anfitrión»), y quienes tienen voto, cargos incluidos. Un cero en
  // Anfitriones o Gestores es una falta y va en color de aviso; el censo corto
  // ya se señala en «Las casas».
  readonly reparto = computed(() => {
    const r = this.servicio.reparteDeLaCasa();
    return [
      cifraDelRol(r.anfitriones, 'Anfitrión', r.anfitriones === 0),
      cifraDelRol(r.gestores, 'Gestor', r.gestores === 0),
      cifraConRotulo(r.participantes, 'con voto', 'con voto')
    ];
  });

  readonly visitas = new Visitas();

  readonly estadoDeFase = estadoDeFase;
}
