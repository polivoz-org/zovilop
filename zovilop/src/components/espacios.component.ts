import { Component, ElementRef, OnDestroy, inject, signal, viewChild } from '@angular/core';
import { EncabezadoComponent, MIGA_DEL_SERVICIO } from './ui/encabezado.component';
import { RecuadroComponent } from './ui/recuadro.component';
import { ChapaDirective, estadoDeFase } from './ui/chapa.directive';
import { FichaDirective } from './ui/ficha.directive';
import { BotonDirective } from './ui/boton.directive';
import { FormsModule } from '@angular/forms';
import { INICIOS_CONVOCABLES, fechaAnunciada, horaDeLaZona } from '../services/calendario';
import type { CalendarioComicio } from '../services/calendario';
import { CUENTA_DEMO, IDENTIDAD_OLVIDADA, PolivozService } from '../services/polivoz.service';
import { DIRECCION_SERVICIO } from '../services/mensajeria';
import type { ComicioDelServicio, DiagnosticoDelComicio } from '../services/polivoz.service';
import { LARGO_DE_UN_NOMBRE, LARGO_DE_UN_NOMBRE_COMPLETO, LARGO_DE_UN_VINCULO, delActaDelAmbito, firmaDelServicioQueImita, nombreDeCasaReservado, nombreReservado } from '../services/comicios';
import type { MotivoSinDesplegar } from '../services/comicios';
import { CarrilDirective } from './ui/carril.directive';
import { PieComponent } from './ui/pie.component';
import { AvisoComponent, AvisoDeNavegacion } from './ui/aviso.component';
import { DestinoTrasAcceder } from './ui/destino';
import { Router, RouterLink } from '@angular/router';
import { IconoComponent } from './ui/icono.component';
import { CalendarioConvocatoriaComponent, ELECCION_DEL_CALENDARIO, seguirElCalendario } from './ui/calendario-convocatoria.component';
import type { EleccionDelCalendario } from './ui/calendario-convocatoria.component';
import { CampoPorRevisar, PorRevisarComponent } from './ui/por-revisar.component';
import { cabeEnUnaLinea } from '../services/texto';
import { ComoSeHaceComponent } from './ui/como-se-hace.component';
import { LargoDirective } from './ui/largo.directive';
import { LargoRestanteComponent, cercaDelTope } from './ui/largo-restante.component';
import { enfocador } from './ui/foco';
import { desplazamiento } from './ui/vista';
import { lectorConForma, oNulo, si } from '../services/sesion';
import { INICIO_PASADO, NOMBRE_DEL_SERVICIO, QUIEN_DECIDE_SOBRE_QUIEN, conLoDelActaDelAmbito, inicioLejano, noSeGuardo } from './ui/rotulos';
import { UnidadPipe } from './ui/unidad.pipe';
import { motivosDeIncidencia } from '../services/vigilancia';
import { MotivoDeLaVisitaComponent, Visitas } from './ui/motivo-de-la-visita.component';
import { OtraVezDirective } from './ui/otra-vez.directive';

// Espacios (Técnico): la lista de los comicios, la visita a cada casa para
// darle soporte y el despliegue de casas nuevas.

// El despliegue de una casa, a medias: sus tres campos y lo elegido en su
// calendario. Lo guardado en la pestaña no es de fiar: solo vuelve si tiene su
// forma entera y cada campo cabe en su tope.
interface DespliegueAMedias {
  nombre: string;
  anfitrion: string;
  vinculo: string;
  calendario: EleccionDelCalendario | null;
}
const cabeEn = (tope: number) => si(v => cabeEnUnaLinea(v, tope));
const leerDespliegue = lectorConForma<DespliegueAMedias>({
  nombre: cabeEn(LARGO_DE_UN_NOMBRE), anfitrion: cabeEn(LARGO_DE_UN_NOMBRE_COMPLETO), vinculo: cabeEn(LARGO_DE_UN_VINCULO),
  calendario: oNulo(ELECCION_DEL_CALENDARIO)
});

@Component({
  selector: 'app-espacios',
  imports: [OtraVezDirective, EncabezadoComponent, RecuadroComponent, ChapaDirective, FichaDirective, BotonDirective, AvisoComponent, FormsModule, PieComponent, IconoComponent, CalendarioConvocatoriaComponent, PorRevisarComponent, ComoSeHaceComponent, CarrilDirective, LargoDirective, LargoRestanteComponent, UnidadPipe, RouterLink, MotivoDeLaVisitaComponent],
  template: `
    <div class="pantalla">
      <main class="cuerpo-pantalla">
        @if (destino.nombre(); as nombre) {
          <app-recuadro tono="info" data-destino class="mb-6 max-w-lectura"><p>
            Al visitar una casa, irás a {{ nombre }}.
            <button type="button" data-no-imprimir (click)="quedarse()" class="enlace font-semibold">Quedarme en la lista</button>
          </p></app-recuadro>
        }
        <app-encabezado [miga]="MIGA_DEL_SERVICIO" titulo="Espacios">
          <!-- Desplegar va debajo de la lista, que es el uso diario; este
               botón lleva a su primer campo. La flecha apunta abajo porque
               lleva más abajo, no abre nada aquí. -->
          <button acciones type="button" data-ir-a-desplegar (click)="irADesplegar()" zvBoton="secundario" class="gap-2">
            Desplegar una casa
            <app-icono nombre="flecha-abajo" [tamano]="16" clase="flecha hacia-abajo" />
          </button>
        </app-encabezado>

        <section aria-labelledby="titulo-casas" class="mt-8">
          <div class="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <h2 id="titulo-casas" class="text-titulo-3 text-texto">Las casas</h2>
            <span zvChapa="dato">{{ servicio.comiciosDelServicio().length | unidad:'comicio':'comicios' }} · {{ servicio.comiciosDelServicio().length - servicio.comiciosConIncidencias() }} en orden</span>
          </div>
          <div class="marco-tabla accion-fija tabla-en-fichas" appCarril>
            <table role="table" aria-labelledby="titulo-casas">
              <thead role="rowgroup">
                <tr role="row" class="fila-cabecera">
                  <th role="columnheader" aria-label="Identificador" data-pista="Identificador" class="pista celda-cabecera text-center">ID</th>
                  <th role="columnheader" class="celda-cabecera">Organización</th>
                  <th role="columnheader" class="celda-cabecera">Anfitrión</th>
                  <th role="columnheader" class="celda-cabecera text-center">Fase</th>
                  <!-- «Censo», como en los Inicios de la casa, y más corto que
                       «Participantes». -->
                  <th role="columnheader" class="celda-cabecera text-right">Censo</th>
                  <th role="columnheader" class="celda-cabecera text-center">Estado</th>
                  <!-- La columna solo lleva botones: en papel no sale, ni su
                       cabecera. -->
                  <th role="columnheader" data-no-imprimir class="celda-cabecera text-center">Visita</th>
                </tr>
              </thead>
              <tbody role="rowgroup" class="filas-separadas">
                @for (comicio of servicio.comiciosDelServicio(); track comicio.id) {
                @let d = diagnostico(comicio.id);
                <tr role="row" class="fila-cuerpo" [class.border-b-0]="!!d?.incidencias">
                  <td role="cell" class="text-center">
                    <span zvFicha="casa">{{ comicio.id }}</span>
                  </td>
                  <!-- La casa y debajo el comicio: una casa puede celebrar
                       varios. Los nombres se parten en renglones para no
                       ensanchar la tabla ni tapar la columna de la visita. -->
                  <td role="rowheader" class="text-texto font-normal">
                    {{ servicio.nombreDeCasa(comicio.casa) }}
                    <span class="block text-pequeno text-texto-suave">{{ comicio.nombre }}</span>
                  </td>
                  <!-- A su Anfitrión se le escribe sin visitar la casa: una
                       carta no necesita la visita, que se anuncia y se firma.
                       Bajo el nombre, en su renglón. -->
                  <td role="cell" data-rotulo="Anfitrión" class="text-texto-suave whitespace-nowrap"><span data-valor class="de-una-pieza">{{ comicio.anfitrion }}</span>
                    @if (comicio.anfitrion) {
                      <span class="block"><a [attr.data-escribirle]="comicio.id" data-no-imprimir routerLink="/comunicacion" [queryParams]="{ para: comicio.anfitrion, casa: comicio.casa }" fragment="anfitrion"
                        [attr.aria-label]="'Escribir a ' + comicio.anfitrion + ', Anfitrión de ' + servicio.nombreDeCasa(comicio.casa)" class="enlace-suave diana text-pequeno font-semibold">Escribir</a></span>
                    }
                    <!-- El código emitido al desplegar, hasta que se use. -->
                    @if (servicio.codigoPorEntregar(comicio.casa); as codigo) {
                      <span data-por-entregar class="block text-pequeno text-texto-suave">Código por entregar: <span class="sello font-semibold text-texto select-all">{{ codigo }}</span></span>
                    } @else if (servicio.motivoSinReemitirAlFundador(comicio.casa) === null) {
                      <!-- El fundador no ha activado su cuenta y en su casa
                           aún no coteja nadie: el código nuevo sale de aquí.
                           Uno emitido por otra persona no se ve aquí, y puede
                           no haberle llegado. La frase se parte: entera,
                           escondería el estado tras la columna de la visita. -->
                      <span class="block w-64 max-w-full whitespace-normal text-pequeno text-texto-suave">{{ servicio.codigoDelFundador(comicio.casa) === 'anulado'
                        ? 'Su código se anuló por intentos fallidos.'
                        : 'Tiene un código sin usar que emitió otra persona. Si no le llegó, reemítelo.' }}</span>
                      @if (confirmando() !== comicio.id) {
                        <button type="button" class="mt-2" [attr.data-reemitir]="comicio.id" (click)="preguntar(comicio)"
                          [attr.aria-label]="'Reemitir código para ' + comicio.anfitrion" zvBoton="secundario" [tamano]="36">
                          Reemitir código
                        </button>
                      }
                    }
                  </td>
                  <td role="cell" data-en-linea class="text-center select-none">
                    @let fase = servicio.faseDe(comicio.id);
                    <span [zvChapa]="estadoDeFase(fase)">{{ fase }}</span>
                  </td>
                  <td role="cell" data-rotulo="Censo" data-en-linea class="text-right text-texto-suave tabular-nums font-medium">{{ servicio.filasDelCenso(comicio.id) }}</td>
                  <!-- Deber de vigilancia: cuántas incidencias hay en el
                       comicio y en su casa. Su motivo va en la fila de debajo,
                       porque un «title» no funciona en pantallas táctiles. -->
                  <td role="cell" data-en-linea="estado" class="text-center">
                    @if (d) {
                      @if (d.incidencias === 0) {
                        <span class="icono-delante gap-1.5 whitespace-nowrap text-micro font-semibold text-texto-suave">
                          <app-icono nombre="visto" [tamano]="14" />
                          En orden
                        </span>
                      } @else {
                        <span [zvChapa]="avisoGrave(d) ? 'grave' : 'aviso'">{{ d.incidencias | unidad:'incidencia':'incidencias' }}</span>
                      }
                    }
                  </td>
                  <td role="cell" data-en-linea="accion" data-no-imprimir class="text-center">
                    @if (servicio.conectada() && comicio.id === servicio.comicioActivo()) {
                      <!-- Se parte, centrada, si no cabe en la celda: con la letra
                           grande y a 320 px, «Finalizar visita» se saldría de
                           la ficha. -->
                      <div class="inline-flex flex-wrap items-center justify-center gap-2">
                        <span zvChapa="en-curso">Visitada</span>
                        <!-- Entrar y salir son actos simétricos: el soporte se cierra explícitamente. -->
                        <button type="button" [attr.data-finalizar]="comicio.id" (click)="visitas.finalizar($event)" [attr.aria-label]="'Finalizar visita a ' + servicio.nombreDeCasa(comicio.casa) + ', ' + comicio.nombre" zvBoton="secundario" [tamano]="36">
                          Finalizar visita
                        </button>
                      </div>
                    } @else {
                      <button type="button" [attr.data-acceder]="comicio.id" (click)="visitas.visitar(comicio.id, $event)" [attr.aria-label]="'Visitar ' + servicio.nombreDeCasa(comicio.casa) + ', ' + comicio.nombre" zvBoton="secundario" [tamano]="36">
                        Visitar
                      </button>
                    }
                  </td>
                </tr>
                <!-- Las incidencias con su motivo, en una fila de ancho completo
                     unida a la de su comicio; la lista sube (-mt-2.5) porque el
                     relleno de las celdas lo fija su caja (marco-tabla). -->
                @if (d && d.incidencias) {
                <tr role="row">
                  <td role="cell" colspan="7">
                    <ul role="list" class="ancho-del-carril -mt-2.5 flex flex-col gap-1.5">
                      @for (m of motivosDeIncidencia(d); track m.etiqueta) {
                        <li class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                          <span [zvChapa]="m.grave ? 'grave' : 'aviso'">{{ m.etiqueta }}</span>
                          <span class="text-pequeno text-texto-suave">{{ m.porque }}.</span>
                        </li>
                      }
                    </ul>
                  </td>
                </tr>
                }
                @if (confirmando() === comicio.id) {
                  <!-- Reemitir pide lo mismo que en la sala de Verificación:
                       cotejar otra vez la identidad. -->
                  <tr role="row" data-no-imprimir class="bg-aviso-fondo">
                    <td role="cell" colspan="7">
                      <div class="ancho-del-carril flex flex-col items-start gap-3" (keydown.escape)="cancelar(comicio)">
                        <p id="pregunta-del-codigo" class="max-w-lectura text-pequeno text-aviso"><strong class="font-semibold">¿Has cotejado la identidad de {{ comicio.anfitrion }}?</strong> El código nuevo quedará firmado a tu nombre{{ servicio.codigoDelFundador(comicio.casa) === 'anulado' ? '' : ' y anulará el anterior' }}.</p>
                        <div class="flex flex-wrap gap-2">
                          <button type="button" [attr.data-confirmar-reemision]="comicio.id" (click)="reemitir(comicio)" [attr.aria-label]="'Sí, reemitir el código para ' + comicio.anfitrion" aria-describedby="pregunta-del-codigo" zvBoton [tamano]="36">
                            Sí, reemitir el código
                          </button>
                          <button type="button" (click)="cancelar(comicio)" zvBoton="secundario" [tamano]="36">
                            No, dejarlo como está
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                }
                }
              </tbody>
            </table>
          </div>
        </section>

        <!-- Lo que permite una visita y su contrapartida: el Técnico entra
             sin pedir permiso porque su entrada es visible. -->
        <app-como-se-hace>
          <p class="max-w-lectura">
            <strong class="font-semibold text-texto">Visitar una casa no es entrar en ninguna cuenta.</strong> Sigues siendo tú, con tu firma, y consultas sus documentos públicos, su registro administrativo y sus avisos. A sus responsables les escribes también sin visitarla.
          </p>
          <p class="max-w-lectura">
            De visita no publicas, no votas, no cotejas altas ni cambias su configuración. Tu único acto es nombrar otro Anfitrión, que releva al que haya, y queda firmado con su motivo.
          </p>
          <p class="max-w-lectura">
            <strong class="font-semibold text-texto">Y se te ve entrar.</strong> No pides permiso: si su Anfitrión pudiera negártelo, dejaría a la casa sin ayuda.
          </p>
          <p class="max-w-lectura">
            Mientras dura la visita, el Inicio de cada miembro de la casa enseña tu nombre, la hora de entrada y el motivo que escribes al empezarla. La entrada y la salida quedan firmadas en su registro.
          </p>
        </app-como-se-hace>

        <!-- Desplegar una casa nueva, en segundo lugar porque es poco
             frecuente. No se elige fase: se deriva de las fechas. -->
        <section id="crear" aria-labelledby="titulo-crear" class="mt-12 scroll-mt-6 filete">
          <h2 id="titulo-crear" class="text-titulo-3 text-texto">Desplegar una casa</h2>
          <p class="mt-1.5 mb-3 text-texto-suave max-w-lectura">
            Una casa es una organización: nace con su primer comicio y con el Anfitrión que lo configura, y es independiente de las demás.
          </p>
          <!-- En la DEMO, a una casa nueva solo se suma quien la prueba, con una
               sola cuenta: ni firmando desde todos sus puestos llegaría a
               votarse. Se dice antes de rellenar nada, con la fase donde sí. -->
          <p data-dos-personas class="mb-6 nota-demo text-pequeno">
            <span class="recuadro-marca">DEMO</span>
            <span>En una casa nueva, puedes ser dos personas: su Anfitrión, que entra por «Programado», y {{ CUENTA_DEMO }}, el único que se da de alta en la DEMO. Su comicio no llega a votarse, porque hacen falta tres contribuciones. Para llevar uno hasta los resultados, entra en la fase de Registro, donde puedes ser tres: Anfitrión, Gestor y, si te das de alta, Participante.</span>
          </p>
          <!-- Un formulario real: Intro equivale al botón y no hace nada si
               está desactivado. -->
          <form class="max-w-lectura" (ngSubmit)="crear()">
            @if (recuperado) {
              <p data-borrador="despliegue" class="mb-4 text-pequeno text-texto-suave">Lo dejaste a medias, y sigue como estaba. <button type="button" data-no-imprimir (click)="empezarDeNuevo()" class="enlace font-semibold text-texto">Empezar de nuevo</button></p>
            }
            <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <div class="md:col-span-2">
                <label for="nombre-de-la-organizacion" class="rotulo-campo">Organización</label>
                <input id="nombre-de-la-organizacion" aria-required="true" name="organizacion" type="text" [(ngModel)]="nombre" [zvLargo]="LARGO_DE_UN_NOMBRE" (ngModelChange)="error.set(''); anotar()" [attr.aria-invalid]="nombreRepetido() || nombreDelServicio() ? true : null" [attr.aria-describedby]="[nombreRepetido() ? 'nombre-repetido' : nombreDelServicio() ? 'nombre-del-servicio' : '', cercaDelTope(nombre, LARGO_DE_UN_NOMBRE) ? 'organizacion-largo' : ''].join(' ').trim() || null"
                  class="entrada p-3 text-base font-semibold">
                <app-largo-restante identificador="organizacion-largo" [texto]="nombre" [tope]="LARGO_DE_UN_NOMBRE" />
                <!-- Dos casas no pueden llamarse igual, ni una como el
                     servicio; se avisa al escribir. -->
                @if (nombreRepetido(); as otra) {
                  <p id="nombre-repetido" class="error-campo text-left">Ya hay una casa con ese nombre: «{{ otra }}». Elige otro.</p>
                } @else if (nombreDelServicio()) {
                  <p id="nombre-del-servicio" class="error-campo text-left">Ese nombre lo usa el propio servicio, y los mensajes de la casa se confundirían con los suyos. Elige otro.</p>
                }
              </div>
              <div>
                <label for="anfitrion-de-la-casa" class="rotulo-campo">Anfitrión</label>
                <!-- Nombre libre: el Anfitrión pertenece a la casa cliente y
                     funda su censo, así que no se elige de ningún censo existente.
                     El teclado del teléfono pone las mayúsculas como en «Tu
                     firma», donde lo tecleará igual. -->
                <input id="anfitrion-de-la-casa" aria-required="true" name="anfitrion" type="text" autocomplete="off" autocapitalize="words" [(ngModel)]="anfitrion" [zvLargo]="LARGO_DE_UN_NOMBRE_COMPLETO" (ngModelChange)="error.set(''); anotar()" aria-label="Anfitrión: nombre y apellidos" [attr.aria-invalid]="anfitrionNoValido() ? true : null" [attr.aria-describedby]="(anfitrionNoValido() ? 'anfitrion-reservado ' : '') + (cercaDelTope(anfitrion, LARGO_DE_UN_NOMBRE_COMPLETO) ? 'anfitrion-largo ' : '') + 'anfitrion-de-la-casa-ayuda'"
                  class="entrada p-3 text-base font-semibold">
                <app-largo-restante identificador="anfitrion-largo" [texto]="anfitrion" [tope]="LARGO_DE_UN_NOMBRE_COMPLETO" clase="text-left" />
                @if (anfitrionNoValido(); as porque) {
                  <p id="anfitrion-reservado" class="error-campo text-left">{{ porque }}</p>
                }
                <p id="anfitrion-de-la-casa-ayuda" class="nota-campo text-left">Persona de la organización que funda el censo de la casa: cotejas tú su identidad.</p>
              </div>
              <!-- Va junto al Anfitrión, porque es suyo: entra en el censo con
                   él, cotejado por quien despliega, como cualquier alta. -->
              <div>
                <label for="vinculo-del-anfitrion" class="rotulo-campo">Vínculo del Anfitrión</label>
                <input id="vinculo-del-anfitrion" name="vinculo" type="text" autocomplete="off" [(ngModel)]="vinculo" (ngModelChange)="error.set(''); anotar()" [zvLargo]="LARGO_DE_UN_VINCULO"
                  [attr.aria-invalid]="vinculoNoValido() ? true : null"
                  [attr.aria-describedby]="(vinculoNoValido() ? 'vinculo-del-anfitrion-reservado ' : '') + (cercaDelTope(vinculo, LARGO_DE_UN_VINCULO) ? 'vinculo-del-anfitrion-largo ' : '') + 'vinculo-del-anfitrion-ayuda'"
                  class="entrada p-3 text-base">
                <app-largo-restante identificador="vinculo-del-anfitrion-largo" [texto]="vinculo" [tope]="LARGO_DE_UN_VINCULO" clase="text-left" />
                @if (vinculoNoValido(); as porque) {
                  <p id="vinculo-del-anfitrion-reservado" class="error-campo text-left">{{ porque }}</p>
                }
                <p id="vinculo-del-anfitrion-ayuda" class="nota-campo text-left">Si lo dejas vacío, será «General», como en cualquier alta. Lo cotejas con su identidad y queda en el registro.</p>
              </div>
            </div>

            <app-calendario-convocatoria prefijo="despliegue" casaNueva class="mb-3" />
            <p class="mb-3 max-w-lectura text-pequeno text-texto-suave">El primer comicio espera en estado Programado hasta su inicio. Revisa el calendario acordado con la organización: queda fijado al desplegar la casa.</p>
            <p class="mb-6 max-w-lectura text-pequeno text-texto-suave">Antes de convocar, que la organización piense en quién decide sobre quién. {{ QUIEN_DECIDE_SOBRE_QUIEN }} Lo explica <a routerLink="/manual/anfitrion" [queryParams]="{ seccion: 'convocar-y-renombrar' }" class="enlace">el manual del Anfitrión</a>.</p>

            <!-- Un rechazo del servicio con el botón activo se anuncia, cada
                 vez aunque repita el motivo. -->
            @if (error()) {
              <p *zvOtraVez="rechazos()" role="alert" data-error-despliegue class="mb-4 text-pequeno font-semibold text-peligro">{{ error() }}</p>
            }

            <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              @if (porDesplegar(); as campos) {
                <app-por-revisar id="por-desplegar" para="desplegar la casa" [campos]="campos" />
              }
              <button type="submit" [attr.aria-disabled]="desplegable() ? null : 'true'" [attr.aria-describedby]="porDesplegar() ? 'por-desplegar' : null" zvBoton [tamano]="52" class="max-sm:w-full sm:ml-auto sm:shrink-0">
                Desplegar la casa
              </button>
            </div>
          </form>
        </section>
      </main>

      @if (visitas.pidiendo(); as p) {
        <app-motivo-de-la-visita [casa]="p.casa" [comicio]="p.comicio" [escrito]="p.escrito"
          (iniciar)="visitas.iniciar($event)" (cerrado)="visitas.pidiendo.set(null)" />
      }

      <app-aviso [texto]="aviso.texto()" />

      <app-pie />
    </div>
  `
})
export class EspaciosComponent implements OnDestroy {
  readonly MIGA_DEL_SERVICIO = MIGA_DEL_SERVICIO;
  readonly cercaDelTope = cercaDelTope;
  servicio = inject(PolivozService);
  readonly QUIEN_DECIDE_SOBRE_QUIEN = QUIEN_DECIDE_SOBRE_QUIEN;
  readonly CUENTA_DEMO = CUENTA_DEMO;
  readonly LARGO_DE_UN_NOMBRE = LARGO_DE_UN_NOMBRE;
  readonly LARGO_DE_UN_NOMBRE_COMPLETO = LARGO_DE_UN_NOMBRE_COMPLETO;
  readonly LARGO_DE_UN_VINCULO = LARGO_DE_UN_VINCULO;
  readonly motivosDeIncidencia = motivosDeIncidencia;

  // Lo que se dejó a medias vuelve como estaba, con su calendario
  // (`anotar`), como la convocatoria de un comicio.
  private readonly aMedias = leerDespliegue(this.servicio.borradorDeFormulario('despliegue'));
  nombre = this.aMedias?.nombre ?? '';
  anfitrion = this.aMedias?.anfitrion ?? '';
  vinculo = this.aMedias?.vinculo ?? '';
  recuperado = this.aMedias !== null;
  private readonly calendario = viewChild(CalendarioConvocatoriaComponent);

  // Al montarse el calendario, recupera lo elegido; después, cada cambio se
  // anota con los campos.
  readonly alCambiarElCalendario = seguirElCalendario(this.calendario, this.aMedias?.calendario ?? null, () => this.anotar());

  // Lo escrito o elegido y sin desplegar, para no perderlo al salir o recargar.
  anotar() {
    const calendario = this.calendario();
    const aMedias = !!(this.nombre.trim() || this.anfitrion.trim() || this.vinculo.trim() || calendario?.tocado());
    this.servicio.guardarBorradorDeFormulario('despliegue', aMedias
      ? { nombre: this.nombre, anfitrion: this.anfitrion, vinculo: this.vinculo, calendario: calendario?.eleccion() ?? null } : null);
    if (!aMedias) this.recuperado = false;
  }

  // Deja el formulario como al llegar, sin borrador.
  private vaciar() {
    this.nombre = '';
    this.anfitrion = '';
    this.vinculo = '';
    this.error.set('');
    this.calendario()?.reiniciar();
    this.anotar();
  }
  empezarDeNuevo() {
    this.vaciar();
    this.enfocarEn('#nombre-de-la-organizacion');
  }

  calendarioConfirmado(): CalendarioComicio | null {
    return this.calendario()?.confirmado() ?? null;
  }

  error = signal('');
  readonly rechazos = signal(0);

  // La casa que ya tiene ese nombre, o vacío, con el criterio del servicio.
  nombreRepetido(): string { return this.servicio.casaConEseNombre(this.nombre); }
  // Y si es uno de los del propio servicio, que ninguna casa toma.
  nombreDelServicio(): boolean { return nombreDeCasaReservado(this.nombre); }
  // Lo que no vale como fundador, avisado al escribir con su porqué.
  anfitrionNoValido(): string {
    const firma = firmaDelServicioQueImita(this.anfitrion);
    if (firma) {
      return `«${firma}» es una firma del servicio, no un nombre: sus actas se leerían como ${firma === DIRECCION_SERVICIO ? 'de la Dirección' : 'del servicio'}. Escribe el de la persona.`;
    }
    if (nombreReservado(this.anfitrion) === 'identidad-olvidada') {
      return `«${IDENTIDAD_OLVIDADA}» es la etiqueta de quien ejerció el derecho al olvido, no un nombre: escribe el de la persona.`;
    }
    const signo = delActaDelAmbito(this.anfitrion, false);
    if (signo) return `${conLoDelActaDelAmbito('Ese nombre', signo)}. Escríbelo de otro modo.`;
    if (this.servicio.fundaConSuNombre(this.anfitrion)) {
      return 'Ese nombre es el tuyo, y nadie coteja su propia identidad. Escribe el de la persona de la organización.';
    }
    if (this.servicio.fundaElPersonal(this.anfitrion)) {
      return 'Ese nombre es el de alguien del personal del servicio, que no gobierna ni vota en ninguna casa cliente. Escribe el de la persona de la organización.';
    }
    return '';
  }
  // Y el vínculo que el acta de un ámbito leería como otra cosa. Uno largo no
  // llega aquí: el campo no deja escribirlo.
  vinculoNoValido(): string {
    const signo = delActaDelAmbito(this.vinculo, true);
    return signo ? `${conLoDelActaDelAmbito('Ese vínculo', signo)}. Escríbelo de otro modo.` : '';
  }

  // El botón se desactiva según el servicio, salvo por el calendario, cuyo
  // inicio puede vencer: eso se avisa al pulsar.
  desplegable(): boolean {
    const calendario = this.calendarioConfirmado();
    return !!calendario && this.servicio.motivosSinDesplegar(this.nombre, this.anfitrion, calendario, this.vinculo)
      .every(motivo => motivo === 'sin-calendario');
  }

  // Lo que desactiva el botón, campo a campo y en el orden de la pantalla, como
  // lo pide `app-por-revisar`: los motivos del servicio, cada uno en su campo.
  porDesplegar(): CampoPorRevisar[] | null {
    if (this.desplegable()) return null;
    const calendario = this.calendario()?.pendiente() ?? null;
    const campos = this.servicio.motivosSinDesplegar(this.nombre, this.anfitrion, this.calendarioConfirmado(), this.vinculo)
      .map((motivo) => campoSinDesplegar(motivo, calendario)).filter((c) => c !== null);
    return campos.length ? campos : null;
  }

  // Apagado sin soltar el foco (`aria-disabled`): pulsarlo con algo por
  // revisar no hace nada.
  crear() {
    const calendario = this.calendarioConfirmado();
    if (!calendario || !this.desplegable()) return;
    const nombre = this.nombre.trim(), anfitrion = this.anfitrion.trim();
    const antes = new Set(this.servicio.comiciosDelServicio().map(s => s.id));
    const desplegada = this.servicio.desplegar(nombre, anfitrion, calendario, this.vinculo);
    if (desplegada === 'ok') {
      const inicio = fechaAnunciada(calendario, 'inicio');
      // El código del Anfitrión lo entrega el Técnico: se avisa y queda en la
      // lista hasta que se use.
      const nueva = this.servicio.comiciosDelServicio().find(s => !antes.has(s.id));
      const codigo = nueva ? this.servicio.codigoPorEntregar(nueva.casa) : '';
      this.aviso.di(`Has desplegado la casa «${nombre}». Su primer comicio empezará el ${inicio} a las 12:00, ${horaDeLaZona(calendario.huso)}.`
        + (nueva && codigo ? ` Entrega a ${nueva.anfitrion} su código personal, ${codigo}, para que active su cuenta.` : ''));
      // El formulario se vacía y el foco pasa al «Visitar» de la casa nueva, con
      // el código visible en su fila.
      if (nueva) this.enfocarEn(`[data-acceder="${CSS.escape(nueva.id)}"]`);
      this.vaciar();
    } else {
      // El motivo lo da el servicio, también si falló el guardado.
      this.error.set(porQueNoSeDespliega(desplegada));
      this.rechazos.update(n => n + 1);
    }
  }

  // El fundador que agotó sus intentos, o al que no le llegó el código: el
  // nuevo sale de aquí, como el primero, y su fila vuelve a enseñarlo para
  // entregarlo. Es otro cotejo, y se confirma como en la sala de Verificación,
  // con la misma pregunta: el «No» o Escape vuelven al botón. Emitido el
  // código, el botón se va, y el foco pasa al «Visitar» de la fila o, de visita
  // en esa casa, a «Finalizar visita». Preguntar retira el aviso anterior, que
  // taparía los botones.
  readonly confirmando = signal<string | null>(null);
  preguntar(comicio: ComicioDelServicio) {
    this.aviso.calla();
    this.confirmando.set(comicio.id);
    this.enfocarEn(`[data-confirmar-reemision="${CSS.escape(comicio.id)}"]`);
  }
  cancelar(comicio: ComicioDelServicio) {
    this.confirmando.set(null);
    this.enfocarEn(`[data-reemitir="${CSS.escape(comicio.id)}"]`);
  }
  reemitir(comicio: ComicioDelServicio) {
    if (this.confirmando() !== comicio.id) return;
    this.confirmando.set(null);
    const anterior = this.servicio.codigoDelFundador(comicio.casa) === 'sin-usar';
    const codigo = this.servicio.reemitirAlFundador(comicio.casa);
    if (!codigo) {
      // Si cabía, es que no se ha guardado: la fila sigue con su botón.
      if (!this.servicio.motivoSinReemitirAlFundador(comicio.casa)) this.aviso.di(noSeGuardo(`reemitir el código de ${comicio.anfitrion}`, 'no valdría'));
      this.enfocarEn(`[data-reemitir="${CSS.escape(comicio.id)}"]`);
      return;
    }
    this.aviso.di(`Código ${codigo} reemitido para ${comicio.anfitrion}${anterior ? ': el anterior ya no sirve' : ''}. Entrégaselo en mano.`);
    this.enfocarEn(`[data-acceder="${CSS.escape(comicio.id)}"]`, `[data-finalizar="${CSS.escape(comicio.id)}"]`);
  }

  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly enfocarEn = enfocador();

  // La sección va arriba, salvo que así su campo quede bajo la barra de
  // abajo, como en una ventana de 320 × 256 (la de WCAG con el zoom al 400 %):
  // entonces se trae el campo, con el aire que la hoja guarda para las barras
  // (`scroll-padding`), y se ve lo enfocado (WCAG 2.4.11).
  irADesplegar() {
    const seccion = this.raiz.nativeElement.querySelector<HTMLElement>('#crear');
    const campo = this.raiz.nativeElement.querySelector<HTMLElement>('#nombre-de-la-organizacion');
    if (!seccion || !campo) return;
    const html = getComputedStyle(document.documentElement);
    const libre = innerHeight - (parseFloat(html.scrollPaddingTop) || 0) - (parseFloat(html.scrollPaddingBottom) || 0)
      - (parseFloat(getComputedStyle(seccion).scrollMarginTop) || 0);
    const cabe = campo.getBoundingClientRect().bottom - seccion.getBoundingClientRect().top <= libre;
    (cabe ? seccion : campo).scrollIntoView({ behavior: desplazamiento(), block: cabe ? 'start' : 'nearest' });
    campo.focus({ preventScroll: true });
  }

  // Si se llegó pidiendo una sala de casa, se va a ella al visitarla; lo avisa
  // `AvisoDeNavegacion`, que persiste tras la navegación.
  readonly destino = inject(DestinoTrasAcceder);
  // El botón desaparece con el rótulo: el foco pasa al primer «Visitar».
  quedarse() {
    this.destino.olvidar();
    this.enfocarEn('[data-acceder]');
  }
  private readonly enrutador = inject(Router);
  private readonly avisoDeNavegacion = inject(AvisoDeNavegacion);
  ngOnDestroy() { this.destino.olvidar(); }

  readonly visitas = new Visitas(dicho => {
    const ir = this.destino.tomar('');
    if (!ir) return false;
    this.avisoDeNavegacion.di(dicho);
    this.enrutador.navigateByUrl(ir);
    return true;
  });
  readonly aviso = this.visitas.aviso;

  // El diagnóstico de un comicio (deber de vigilancia del Técnico).
  diagnostico(id: string) {
    return this.servicio.diagnosticoDeLosComicios().find(d => d.id === id) ?? null;
  }

  // Si alguno de sus avisos es grave, el recuento lleva el color de los graves.
  avisoGrave(d: DiagnosticoDelComicio): boolean {
    return motivosDeIncidencia(d).some(m => m.grave);
  }

  readonly estadoDeFase = estadoDeFase;
}

// El campo que explica cada motivo. Uno nuevo no compila hasta tener el suyo:
// si no, apagaría el botón sin que la barra dijera por qué.
function campoSinDesplegar(motivo: MotivoSinDesplegar, calendario: CampoPorRevisar | null): CampoPorRevisar | null {
  switch (motivo) {
    case 'sin-nombre': case 'nombre-largo': case 'nombre-repetido': case 'nombre-reservado':
      return { rotulo: 'la organización', campo: '#nombre-de-la-organizacion', falta: motivo === 'sin-nombre' };
    case 'sin-anfitrion': case 'anfitrion-largo': case 'identidad-olvidada': case 'firma-del-servicio': case 'anfitrion-con-signos':
    case 'anfitrion-propio': case 'anfitrion-del-servicio':
      return { rotulo: 'el Anfitrión', campo: '#anfitrion-de-la-casa', falta: motivo === 'sin-anfitrion' };
    case 'vinculo-largo': case 'vinculo-reservado':
      return { rotulo: 'su vínculo', campo: '#vinculo-del-anfitrion', falta: false };
    case 'sin-calendario': case 'calendario-lejano':
      return calendario;
    // Quien no es del servicio no ve el formulario.
    case 'sin-alcance':
      return null;
  }
}

// Por qué no se desplegó una casa, según el servicio. La pantalla evita casi
// todos al escribir; los demás vienen del reloj (un inicio vencido) o del
// navegador (un guardado fallido).
function porQueNoSeDespliega(motivo: MotivoSinDesplegar | 'sin-guardar'): string {
  switch (motivo) {
    case 'sin-alcance': return 'No se ha desplegado: las casas las despliega el personal del servicio.';
    case 'sin-nombre': return 'No se ha desplegado: falta el nombre de la organización.';
    case 'nombre-largo': return `No se ha desplegado: el nombre de la organización pasa de ${LARGO_DE_UN_NOMBRE} caracteres.`;
    case 'nombre-repetido': return 'No se ha desplegado: ya hay una casa con ese nombre. Elige otro.';
    case 'nombre-reservado': return `No se ha desplegado: ${NOMBRE_DEL_SERVICIO}`;
    case 'sin-anfitrion': return 'No se ha desplegado: falta el nombre de su Anfitrión.';
    case 'anfitrion-largo': return `No se ha desplegado: el nombre de su Anfitrión pasa de ${LARGO_DE_UN_NOMBRE_COMPLETO} caracteres.`;
    case 'identidad-olvidada':
    case 'firma-del-servicio': return 'No se ha desplegado: ese nombre lo usa el servicio para firmar, y no es el de una persona. Escribe el nombre del Anfitrión.';
    case 'anfitrion-con-signos': return 'No se ha desplegado: el nombre de su Anfitrión se leería como dos en el acta de un ámbito. Escríbelo de otro modo.';
    case 'anfitrion-propio': return 'No se ha desplegado: quien despliega la casa coteja la identidad de su Anfitrión, y no puede serlo. Nombra a otra persona.';
    case 'anfitrion-del-servicio': return 'No se ha desplegado: su Anfitrión es del personal del servicio, que no gobierna ni vota en ninguna casa cliente. Nombra a otra persona.';
    case 'vinculo-largo': return `No se ha desplegado: el vínculo de su Anfitrión pasa de ${LARGO_DE_UN_VINCULO} caracteres.`;
    case 'vinculo-reservado': return 'No se ha desplegado: el vínculo de su Anfitrión se confundiría con lo que escribe el acta de un ámbito. Escríbelo de otro modo.';
    case 'sin-calendario': return `No se ha desplegado: ${INICIO_PASADO}`;
    case 'calendario-lejano': return `No se ha desplegado: ${inicioLejano(INICIOS_CONVOCABLES)}`;
    case 'sin-guardar': return noSeGuardo('desplegar la casa', 'no existiría');
  }
}
