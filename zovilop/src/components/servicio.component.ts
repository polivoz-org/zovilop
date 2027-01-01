import { Component, ElementRef, computed, effect, inject, signal } from '@angular/core';
import { EncabezadoComponent, MIGA_DEL_SERVICIO } from './ui/encabezado.component';
import { IconoComponent } from './ui/icono.component';
import { IndiceLocalComponent, SeccionDelIndice, alLlegarAlFragmento } from './ui/indice-local.component';
import { ChapaDirective } from './ui/chapa.directive';
import { BotonDirective } from './ui/boton.directive';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PolivozService, Marco, FalloDeRango, ComicioFueraDelMarco } from '../services/polivoz.service';
import { MARCO_POR_DEFECTO, PRECIO_MAXIMO_POR_USUARIO, RANGOS_DEL_MARCO, SUELO_DE_CARACTERES, SUELO_DE_VOTOS, fallosDelMarco, marcoCoherente } from '../services/reglas';
import { cifraEn, decimalesDeLaMoneda, esMoneda, importeEn, importeExactoEn, MONEDAS } from '../services/moneda';
import { conTarifa, decimalesDeLaCuenta, totalesDeFactura } from '../services/factura';
import { PieComponent } from './ui/pie.component';
import { MarcoGarantiasComponent } from './ui/marco-garantias.component';
import { CarrilDirective } from './ui/carril.directive';
import { CampoPorRevisar, PorRevisarComponent } from './ui/por-revisar.component';
import { ListaComponent } from './ui/lista.component';
import { CifraComponent } from './ui/cifra.component';
import { DesplegableComponent } from './ui/desplegable.component';
import { BarraGuardarComponent, type Guardado } from './ui/barra-guardar.component';
import { enfocador } from './ui/foco';
import { noSeGuardo } from './ui/rotulos';
import { segundoClic } from './ui/atajo';
import { unidad } from '../services/cifras';
import { lectorConForma, oNulo, si, todos } from '../services/sesion';
import { CuentaDelServicioComponent } from './ui/cuenta-del-servicio.component';
import { UnidadPipe } from './ui/unidad.pipe';

// Las cifras del marco, en el orden en que se comparan con lo guardado.
const CIFRAS_DEL_MARCO = [
  'precioMaxPorUsuario', 'umbralParticipacionMin', 'votosMin', 'votosMax', 'caracteresMin', 'caracteresMax'
] as const satisfies readonly (keyof Marco)[];

// Lo que el formulario del marco conserva si se sale sin guardar: sus siete
// casillas. Solo se recupera si tiene la forma completa del marco (cifras o
// `null`, y una moneda válida).
const leerFormularioDelMarco = lectorConForma<Marco>({
  ...todos(oNulo(si(v => typeof v === 'number' && Number.isFinite(v))), ...CIFRAS_DEL_MARCO), moneda: si(esMoneda)
});

const SECCIONES: readonly SeccionDelIndice[] = [
  { id: 'marco', rotulo: 'Marco' },
  { id: 'precio', rotulo: 'Precio' },
  { id: 'garantias', rotulo: 'Garantías' }
];

// Configuración del servicio (Propietario). La Dirección no gobierna comicios:
// define el marco al que cada Anfitrión ajusta su comicio (rangos de votos y
// caracteres y suelo del umbral, con los nombres y en el orden de su
// configuración), la moneda y el precio máximo por participante y comicio. Todo
// comicio dura cuatro semanas, así que no hay duraciones.
//
// Marco y precio forman un solo formulario, que se guarda con la barra final.
// La mensajería no se desactiva: un canal de denuncia que la Dirección pudiera
// cerrar no serviría. Lo que no se configura va al final, en el «Marco de
// garantías».
//
// El precio aplica el Apéndice G (`factura.ts`).
@Component({
  selector: 'app-servicio',
  imports: [EncabezadoComponent, IconoComponent, IndiceLocalComponent, ChapaDirective, BotonDirective, DatePipe, FormsModule, PieComponent, CarrilDirective, MarcoGarantiasComponent, PorRevisarComponent, ListaComponent, CifraComponent, DesplegableComponent, BarraGuardarComponent, CuentaDelServicioComponent, UnidadPipe],
  template: `
    <div class="pantalla">
      <main class="cuerpo-pantalla">
        <div class="w-full">
          <app-encabezado [miga]="MIGA_DEL_SERVICIO" titulo="Configuración del servicio"
            frase="Defines el marco en el que cada Anfitrión configura los comicios de su organización." fraseEnNota />

          <div class="mt-6 lg:mt-8 lg:grid lg:grid-cols-[12rem_minmax(0,1fr)] lg:items-start lg:gap-10">
            <app-indice-local [secciones]="secciones" class="mb-6 lg:mb-0 lg:bajo-la-barra" />

            <div class="@container/notas min-w-0 space-y-12">
              <!-- El formulario del marco: dos secciones y una barra, que se
                   fija dentro del formulario y se detiene tras el precio. -->
              <div class="space-y-12">
                <section id="marco" aria-labelledby="titulo-marco" class="seccion-ajustes con-nota">
                  <div class="@container min-w-0">
                    <!-- El título y el botón de restablecer comparten renglón. El
                         botón se desactiva, sin ocultarse, si los cinco campos ya
                         tienen su valor de fábrica, para que nada se mueva al
                         escribir. -->
                    <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
                      <h2 id="titulo-marco" class="text-titulo-4 text-texto">Marco de participación</h2>
                      <button type="button" (click)="restablecerRangos()" [attr.aria-disabled]="rangosPorDefecto() ? 'true' : null"
                        [attr.aria-describedby]="rangosPorDefecto() ? 'rangos-ya-de-fabrica' : null"
                        zvBoton="secundario" [tamano]="36">
                        <app-icono nombre="restablecer" [tamano]="16" />
                        Restablecer los valores de fábrica
                      </button>
                    </div>
                    <p [attr.id]="rangosPorDefecto() ? 'rangos-ya-de-fabrica' : null" class="mt-1 mb-6 max-w-lectura text-pequeno text-texto-suave">
                      @if (rangosPorDefecto()) {
                        Las cinco casillas tienen ya su valor de fábrica.
                      } @else {
                        Restablecerlos solo rellena las casillas. Luego tienes que guardar.
                      }
                    </p>

                    <!-- Las tres cifras que configura cada Anfitrión, con sus
                         nombres y en su orden (configuracion.component.ts). Entre
                         los dos campos va «a», no una raya, que entre cifras
                         se lee «menos». El umbral solo tiene suelo: su techo,
                         el 100 %, va escrito. Cada campo lleva su nombre
                         completo en «aria-label», y el rótulo nombra el grupo,
                         porque un «<label>» solo apunta a un campo. La pista o
                         el error que hay bajo una cifra es la descripción de
                         sus campos. -->
                    <div class="grid grid-cols-1 @xl:grid-cols-2 @3xl:grid-cols-3 gap-6">
                      <div>
                        <span id="rotulo-votos" class="rotulo-campo">Ratio de votos</span>
                        <div class="flex flex-wrap items-center gap-x-2 gap-y-2" role="group" aria-labelledby="rotulo-votos" data-rango="votos">
                          <app-cifra>
                            <input id="votos-minimo" type="number" (input)="escribiendo.set('votos')" (blur)="dejar($event)" [min]="SUELO_DE_VOTOS" [(ngModel)]="propuesta.votosMin" (ngModelChange)="alCambiar()" aria-label="Ratio de votos: mínimo" [attr.aria-invalid]="errorDe.votos() ? true : null" [attr.aria-describedby]="errorDe.votos() ? 'error-votos' : 'votos-ayuda'"
                              class="entrada p-3 text-base cifras-4">
                          </app-cifra>
                          <span class="flex items-center gap-x-2">
                            <span class="text-pequeno text-texto-suave">a</span>
                            <app-cifra>
                              <input id="votos-maximo" type="number" (input)="escribiendo.set('votos')" (blur)="dejar($event)" [min]="SUELO_DE_VOTOS" [(ngModel)]="propuesta.votosMax" (ngModelChange)="alCambiar()" aria-label="Ratio de votos: máximo" [attr.aria-invalid]="errorDe.votos() ? true : null" [attr.aria-describedby]="errorDe.votos() ? 'error-votos' : 'votos-ayuda'"
                                class="entrada p-3 text-base cifras-4">
                            </app-cifra>
                          </span>
                        </div>
                        @if (errorDe.votos(); as e) {
                          <p id="error-votos" class="error-campo text-left">{{ e }}</p>
                        } @else {
                          <p id="votos-ayuda" class="nota-campo text-left">En votos por participante: el diseño de Polivoz analiza de 10 a 30. Ampliarlo queda bajo tu responsabilidad.</p>
                        }
                      </div>
                      <div>
                        <!-- Acota el máximo que fija cada Anfitrión. El mínimo de
                             una contribución es una regla, y no se ajusta. -->
                        <span id="rotulo-caracteres" class="rotulo-campo">Extensión</span>
                        <div class="flex flex-wrap items-center gap-x-2 gap-y-2" role="group" aria-labelledby="rotulo-caracteres" data-rango="caracteres">
                          <app-cifra>
                            <input id="caracteres-minimo" type="number" (input)="escribiendo.set('caracteres')" (blur)="dejar($event)" [min]="SUELO_DE_CARACTERES" step="50" [(ngModel)]="propuesta.caracteresMin" (ngModelChange)="alCambiar()" aria-label="Extensión de cada contribución, en caracteres: desde" [attr.aria-invalid]="errorDe.caracteres() ? true : null" [attr.aria-describedby]="errorDe.caracteres() ? 'error-caracteres' : 'caracteres-ayuda'"
                              class="entrada p-3 text-base cifras-5">
                          </app-cifra>
                          <span class="flex items-center gap-x-2">
                            <span class="text-pequeno text-texto-suave">a</span>
                            <app-cifra>
                              <input id="caracteres-maximo" type="number" (input)="escribiendo.set('caracteres')" (blur)="dejar($event)" [min]="SUELO_DE_CARACTERES" step="50" [(ngModel)]="propuesta.caracteresMax" (ngModelChange)="alCambiar()" aria-label="Extensión de cada contribución, en caracteres: hasta" [attr.aria-invalid]="errorDe.caracteres() ? true : null" [attr.aria-describedby]="errorDe.caracteres() ? 'error-caracteres' : 'caracteres-ayuda'"
                                class="entrada p-3 text-base cifras-5">
                            </app-cifra>
                          </span>
                        </div>
                        @if (errorDe.caracteres(); as e) {
                          <p id="error-caracteres" class="error-campo text-left">{{ e }}</p>
                        } @else {
                          <p id="caracteres-ayuda" class="nota-campo text-left">En caracteres por contribución: cada Anfitrión fija la de su comicio.</p>
                        }
                      </div>
                      <div>
                        <label for="umbral-minimo" class="rotulo-campo">Umbral de participación</label>
                        <div class="flex flex-wrap items-center">
                          <app-cifra>
                            <input id="umbral-minimo" type="number" (input)="escribiendo.set('umbral')" (blur)="dejar($event)" min="0" max="100" [(ngModel)]="propuesta.umbralParticipacionMin" (ngModelChange)="alCambiar()" aria-label="Umbral de participación: mínimo, en porcentaje" [attr.aria-invalid]="errorDe.umbral() ? true : null" [attr.aria-describedby]="errorDe.umbral() ? 'error-umbral' : 'umbral-minimo-ayuda'"
                              class="entrada p-3 text-base cifras-3">
                          </app-cifra>
                          <span class="ml-2 text-pequeno text-texto-suave">%</span>
                          <span class="ml-1 text-pequeno text-texto-suave">a 100&nbsp;%</span>
                        </div>
                        @if (errorDe.umbral(); as e) {
                          <p id="error-umbral" class="error-campo text-left">{{ e }}</p>
                        } @else {
                          <p id="umbral-minimo-ayuda" class="nota-campo text-left">Ningún Anfitrión puede fijar uno menor.</p>
                        }
                      </div>
                    </div>
                  </div>
                  <app-desplegable nota="margen" de="titulo-marco" class="mt-5">
                    <p>Cuánto vota cada cual, cuánto ocupa una contribución y qué participación quiere la casa. Cada Anfitrión elige las tres cifras de su comicio dentro de estos márgenes, y su pantalla dice lo que admite cada una.</p>
                  </app-desplegable>
                </section>

                <section id="precio" aria-labelledby="titulo-precio" class="seccion-ajustes">
                  <h2 id="titulo-precio" class="mb-6 text-titulo-4 text-texto">Precio del servicio</h2>

                  <!-- La moneda no convierte: cambia la unidad y el formato, y es
                       una sola para todo el servicio, incluido lo ya
                       facturado. -->
                  <div class="max-w-formulario">
                    <!-- La cifra, al ancho del tope; la moneda, al de su nombre más
                         largo, a su lado mientras le queden 10rem y, si no,
                         debajo, entera hasta donde llegue el renglón. Cada una,
                         bajo su rótulo. Cómo se escribirá el importe es de las
                         dos, y va en la descripción de las dos; el error, solo
                         en la del tope, y bajo ella. -->
                    <div class="flex flex-wrap items-start gap-x-4 gap-y-5">
                      <div>
                        <label for="precio-maximo" class="rotulo-campo">Precio máximo por participante y comicio</label>
                        <app-cifra>
                          <input id="precio-maximo" type="number" (input)="escribiendo.set('precio')" (blur)="dejar($event)" min="0" [max]="PRECIO_MAXIMO_POR_USUARIO" step="0.5" [(ngModel)]="propuesta.precioMaxPorUsuario" (ngModelChange)="alCambiar()"
                            [attr.aria-invalid]="errorDe.precio() ? true : null" [attr.aria-describedby]="(errorDe.precio() ? 'error-precio ' : precioVacio() ? 'precio-vacio ' : '') + 'precio-maximo-ayuda'"
                            class="entrada p-3 text-base cifras-8">
                        </app-cifra>
                        @if (errorDe.precio(); as e) {
                          <p id="error-precio" class="w-0 min-w-full error-campo">{{ e }}</p>
                        } @else if (precioVacio()) {
                          <!-- Vacío no es un error: el servicio lo lee como cero.
                               Pero las demás cifras vacías impiden guardar, y
                               esta declara gratuito el servicio: se dice al
                               vaciarla. -->
                          <p id="precio-vacio" data-tono="aviso" data-precio-vacio class="mt-1.5 w-0 min-w-full text-pequeno text-aviso">
                            Vacío, el servicio es gratuito: los comicios que concluyan con este marco se facturarán a {{ importe(0) }}, y una factura emitida no se recalcula.
                          </p>
                        }
                      </div>
                      <div class="min-w-0 grow basis-40 max-w-max">
                        <label for="moneda-del-servicio" class="rotulo-campo">Moneda<span class="sr-only"> en la que se factura el servicio</span></label>
                        <app-lista>
                          <select id="moneda-del-servicio" [(ngModel)]="propuesta.moneda" (ngModelChange)="alCambiar()" aria-describedby="precio-maximo-ayuda"
                            class="entrada p-3 text-base">
                            @for (m of MONEDAS; track m.codigo) {
                              <option [value]="m.codigo">{{ m.codigo }} · {{ m.nombre }}</option>
                            }
                          </select>
                        </app-lista>
                      </div>
                    </div>
                    <p id="precio-maximo-ayuda" class="nota-campo max-w-lectura">
                      Así se escribirá: {{ ejemploDeMoneda() }}. Cambiar de moneda no convierte ninguna cifra: un tope de {{ UN_DOLAR }} pasa a ser de {{ UN_EURO }}.
                    </p>
                  </div>

                  <!-- La fórmula del Apéndice G y su cuenta, sobre un comicio y no
                       sobre el agregado: la media geométrica no es lineal. -->
                  @let e = ejemplo();
                  <div data-figura-del-precio class="@container mt-8 border-y border-borde py-6 sm:py-8">
                    <!-- 1. La fórmula, con los nombres. Se parte entre términos,
                         nunca dentro del paréntesis; «text-formula» ajusta la
                         letra al ancho de la columna. -->
                    <!-- Lo que se ve lleva signos, que el lector calla o dice a su
                         manera: al oído va otra, con palabras («dividido
                         entre», «por»), aparte, para que no se lea dos veces. -->
                    <p aria-hidden="true" class="text-center font-serif text-formula sm:text-titulo-3 font-normal text-texto">
                      Precio&nbsp;=&nbsp;usuarios &middot; <span class="whitespace-nowrap">precio máximo</span> &middot; <span class="inline-block">&radic;&hairsp;(&hairsp;expresión &middot; juicio&hairsp;)</span>
                    </p>
                    <p data-formula-oida class="sr-only">El precio son los usuarios por el precio máximo por la raíz cuadrada del producto de la expresión por el juicio.</p>

                    <!-- 2. Los cuatro términos, con su valor y su explicación. -->
                    <div class="@container mt-6">
                      <div data-terminos class="grid grid-cols-1 @max-xs:divide-y @max-xs:divide-borde @xs:grid-cols-2 @xs:gap-x-6 @xs:gap-y-5 @2xl:grid-cols-4">
                        @for (t of terminos(); track t.nombre) {
                          <div class="py-3 first:pt-0 last:pb-0 @xs:py-0 @xs:text-center">
                            <div class="flex flex-col items-start gap-0.5 @3xs:flex-row @3xs:flex-wrap @3xs:items-baseline @3xs:gap-x-4 @3xs:gap-y-0.5 @xs:flex-col @xs:items-center @xs:gap-1.5">
                              <span class="font-serif text-base text-texto @3xs:grow @3xs:basis-[min-content] @xs:grow-0 @xs:basis-auto">{{ t.nombre }}</span>
                              <span class="cifra-de-termino tabular-nums font-semibold text-texto whitespace-nowrap" [style.--signos]="t.valor.length">{{ t.valor }}</span>
                            </div>
                            <div class="text-micro text-texto-suave @xs:mt-1.5">{{ t.glosa }}</div>
                          </div>
                        }
                      </div>
                    </div>

                    <!-- 3. La cuenta en dos pasos (la raíz y el producto), con la
                         tarifa del comicio: la escrita si sigue abierto y la de su
                         cierre si ya se facturó. Se parte antes del signo igual.
                         Lleva los decimales con que cuadra a mano
                         («decimalesDeLaCuenta»); si ninguno la cuadra, el último
                         signo es «≈». -->
                    @if (e) {
                      @let d = decimalesDe(e);
                      <div data-cuenta class="mt-4 text-center">
                        <p class="text-micro text-texto-suave mb-2">
                          @if (e.liquidado) {
                            Facturado el {{ e.fechaLiquidacion | date:'dd/MM/yyyy' }}, en «{{ e.comicio }}» &middot; {{ e.nombre }}
                          } @else {
                            Hoy, en «{{ e.comicio }}» &middot; {{ e.nombre }}
                          }
                        </p>
                        <p aria-hidden="true" class="sello text-micro md:text-pequeno tabular-nums text-texto-suave">
                          <!-- Entre pasos, un espacio que Angular conserva
                               (&ngsp;). Los dos últimos bajan juntos, para que
                               el total no quede solo en su renglón. -->
                          <span class="inline-block">{{ cifra(e.usuarios, 0) }} &middot; {{ importeExacto(e.precioMaxPorUsuario) }} &middot; <span class="inline-block">&radic;({{ cifra(e.expresion, d.terminos) }} &middot; {{ cifra(e.juicio, d.terminos) }})</span></span>&ngsp;<span class="inline-block"><span class="inline-block">=&nbsp;{{ cifra(e.usuarios, 0) }} &middot; {{ importeExacto(e.precioMaxPorUsuario) }} &middot; {{ cifra(e.media, d.media) }}</span>&ngsp;<span class="inline-block">{{ d.cuadra ? '=' : '≈' }}&nbsp;<strong class="text-texto">{{ importe(e.precio) }}</strong></span></span>
                        </p>
                        <!-- Y al oído, con palabras, como la fórmula. -->
                        <p data-cuenta-oida class="sr-only">{{ cifra(e.usuarios, 0) }} por {{ importeExacto(e.precioMaxPorUsuario) }} por la raíz cuadrada del producto de {{ cifra(e.expresion, d.terminos) }} por {{ cifra(e.juicio, d.terminos) }}, que es {{ cifra(e.usuarios, 0) }} por {{ importeExacto(e.precioMaxPorUsuario) }} por {{ cifra(e.media, d.media) }}, {{ d.cuadra ? 'da' : 'da unos' }} {{ importe(e.precio) }}.</p>
                        <p class="mt-2 text-pequeno text-texto-suave">
                          @if (e.liquidado) {
                            Su factura ya está emitida, con la tarifa de entonces: la tarifa vigente no la cambia.
                          }
                          Una cuenta así por comicio. La del servicio es su suma, desglosada en «Comicio a comicio».
                        </p>
                      </div>
                    }
                  </div>

                  <h3 id="titulo-desglose" class="mt-8 mb-3 text-titulo-4 text-texto">Comicio a comicio</h3>
                  <div class="marco-tabla precios-en-fichas" appCarril="Tabla de precios por comicio">
                    <table role="table" aria-labelledby="titulo-desglose" class="w-full text-left text-pequeno">
                      <thead role="rowgroup">
                        <tr role="row" class="fila-cabecera">
                          <th role="columnheader" class="px-4 py-3 celda-cabecera">Organización</th>
                          <th role="columnheader" class="px-2 py-3 celda-cabecera text-right">Usuarios</th>
                          <th role="columnheader" class="px-2 py-3 celda-cabecera text-right">Expresión</th>
                          <th role="columnheader" class="px-2 py-3 celda-cabecera text-right">Juicio</th>
                          <th role="columnheader" class="px-2 py-3 celda-cabecera text-right">Actividad</th>
                          <th role="columnheader" class="px-2 py-3 celda-cabecera text-center">Estado</th>
                          <th role="columnheader" class="px-4 py-3 celda-cabecera text-right">Precio</th>
                        </tr>
                      </thead>
                      <tbody role="rowgroup" class="filas-separadas">
                        @let dt = decimalesDeLaTabla();
                        @for (fila of filas(); track fila.id) {
                        <tr role="row">
                          <td role="rowheader" class="px-4 py-3 text-texto">
                            {{ fila.nombre }}
                            <span class="block text-micro text-texto-suave">{{ fila.comicio }}</span>
                          </td>
                          <td role="cell" data-rotulo="Usuarios" class="px-2 py-3 text-right tabular-nums text-texto-suave">{{ cifra(fila.usuarios, 0) }}</td>
                          <td role="cell" data-rotulo="Expresión" class="px-2 py-3 text-right tabular-nums text-texto-suave">{{ cifra(fila.expresion, dt.terminos) }}</td>
                          <td role="cell" data-rotulo="Juicio" class="px-2 py-3 text-right tabular-nums text-texto-suave">{{ cifra(fila.juicio, dt.terminos) }}</td>
                          <td role="cell" data-rotulo="Actividad" class="px-2 py-3 text-right tabular-nums font-semibold text-texto">{{ cifra(fila.media, dt.media) }}</td>
                          <!-- Se distingue lo facturado de la estimación de un comicio
                               abierto, que aún puede cambiar. -->
                          <td role="cell" class="px-2 py-3 text-center whitespace-nowrap">
                            @if (fila.liquidado) {
                              <span zvChapa="cerrada">
                                Facturado {{ fila.fechaLiquidacion | date:'dd/MM/yyyy' }}
                              </span>
                            } @else {
                              <span zvChapa="en-curso">Abierto</span>
                            }
                          </td>
                          <!-- Una factura emitida con otra tarifa que la vigente dice
                               la suya, sin la que su fila no cuadra a mano. -->
                          <td role="cell" class="px-4 py-3 text-right tabular-nums font-semibold"
                              [class]="fila.liquidado ? 'text-texto' : 'text-texto-suave'">
                            {{ importe(fila.precio) }}
                            @if (fila.liquidado && fila.precioMaxPorUsuario !== tarifaVigente()) {
                              <span class="block text-micro font-normal text-texto-suave">a {{ importeExacto(fila.precioMaxPorUsuario) }} por persona</span>
                            }
                          </td>
                        </tr>
                        }
                      </tbody>
                    </table>
                  </div>

                  @let suma = totales();
                  <div app-cuenta-del-servicio data-totales class="mt-6" [facturado]="importe(suma.liquidado)" [enCurso]="importe(suma.enCurso)"
                    [liquidados]="suma.comiciosLiquidados" [enMarcha]="suma.comiciosEnCurso"></div>
                  <app-desplegable nota="pie" de="titulo-precio" class="mt-6">
                    <p>Se paga por comicio celebrado, no por mes: una organización convoca cuando tiene algo que decidir. La fórmula es la del diseño, y el precio crece con la actividad. Sin actividad no hay coste, y con la máxima llega al precio máximo.</p>
                    <p>La expresión son las contribuciones entre los usuarios, y el juicio, los votos emitidos entre los que cabían: los usuarios por el techo de votos. El techo es lo que la sala deja votar a cada cual: la ratio del comicio o, con pocas contribuciones, menos. La actividad es la media geométrica de la expresión y el juicio.</p>
                    <p>Cada comicio se factura una vez, el día en que concluye. Si su actividad cambia después, porque alguien ejerce su derecho al olvido, la factura no se recalcula. Los comicios en curso llevan una estimación, que aún puede cambiar.</p>
                    <p>La moneda es una para todo el servicio, también para lo ya facturado. Se elige entre las de los países de habla hispana.</p>
                  </app-desplegable>
                </section>

                <!-- Si el nuevo marco deja comicios fuera, se dice cuáles antes
                     de guardar, sin modificarlos: sus reglas ya se anunciaron.
                     Si no afecta a ninguno, se guarda sin preguntar. -->
                @if (porConfirmar()) {
                  <div data-por-confirmar tabindex="-1" role="group" aria-labelledby="fuera-del-marco" (keydown.escape)="cancelar()" class="recuadro recuadro-aviso flex-col max-w-lectura outline-none">
                    <p id="fuera-del-marco">
                      <strong class="font-semibold">¿Guardar el marco nuevo?</strong>
                      {{ fueraAlPreguntar().length === 1 ? 'Queda' : 'Quedan' }} fuera de él {{ fueraAlPreguntar().length | unidad:'comicio':'comicios' }}:
                    </p>
                    <ul role="list" class="space-y-2">
                      @for (f of fueraAlPreguntar(); track f.id) {
                        <li>
                          <strong class="font-semibold">{{ f.nombre }}</strong> · {{ f.comicio }}
                          <span class="block">{{ f.motivos.join(' · ') }}</span>
                        </li>
                      }
                    </ul>
                    <p>
                      {{ fueraAlPreguntar().length === 1 ? 'Conserva' : 'Conservan' }} su configuración: sus reglas ya se anunciaron y pueden estar aplicándose. Lo que aún no está fijado tendrá que caber en el marco nuevo cuando se cambie. Lo fijado ya no cambia.
                    </p>
                    <div class="flex flex-wrap gap-2">
                      <button type="button" (click)="confirmar()" zvBoton [tamano]="36">Sí, guardarlo</button>
                      <button type="button" (click)="cancelar()" zvBoton="secundario" [tamano]="36">No, seguir editándolo</button>
                    </div>
                  </div>
                }

                <app-barra-guardar que="marco" rotulo="Guardar el marco del servicio" donde="en el marco"
                  [clavada]="clavada()" [valido]="marcoValido()" [sinGuardar]="sinGuardar()" [recuperado]="recuperado" [preguntando]="porConfirmar()"
                  [resultado]="resultado" [intento]="intentos" (guardar)="alGuardar($event)" (volver)="volverALoGuardado()">
                  @if (porRevisar(); as campos) {
                    <app-por-revisar id="por-revisar-marco" [campos]="campos" />
                  }
                </app-barra-guardar>
              </div>

              <!-- Lo que no se configura: el «Marco de participación» acota lo
                   que decide cada casa; el «Marco de garantías», lo que no
                   decide nadie. Es la misma pieza que ve cada Anfitrión. -->
              <section id="garantias" aria-labelledby="titulo-garantias" class="seccion-ajustes con-nota">
                <div class="min-w-0">
                  <h2 id="titulo-garantias" class="mb-6 text-titulo-4 text-texto">Marco de garantías</h2>
                  <app-marco-garantias />
                </div>
                <app-desplegable nota="margen" de="titulo-garantias" class="mt-5">
                  <p>Lo que el servicio garantiza a todas las casas, con las mismas filas que lee cada Anfitrión. Ninguna se puede retirar, ni aquí ni en la pantalla del Anfitrión.</p>
                </app-desplegable>
              </section>
            </div>
          </div>
        </div>
      </main>

      <app-pie />
    </div>
  `
})
export class ServicioComponent {
  readonly MIGA_DEL_SERVICIO = MIGA_DEL_SERVICIO;
  servicio = inject(PolivozService);
  readonly MONEDAS = MONEDAS;
  // Cambiar de moneda no convierte: la misma cifra, en dólares y en euros.
  readonly UN_DOLAR = importeEn(1, 'USD');
  readonly UN_EURO = importeEn(1, 'EUR');
  readonly PRECIO_MAXIMO_POR_USUARIO = PRECIO_MAXIMO_POR_USUARIO;
  readonly SUELO_DE_CARACTERES = SUELO_DE_CARACTERES;
  readonly SUELO_DE_VOTOS = SUELO_DE_VOTOS;
  readonly secciones = SECCIONES;

  propuesta: Marco = { ...this.servicio.marco() };
  // Cómo acabó el último «Guardar»: sin nada que guardar ni acta que firmar,
  // si no había cambios.
  resultado: Guardado | null = null;

  // Los cambios sin guardar de esta pestaña, si los hay: el formulario los
  // recupera, lo indica y permite volver a lo guardado. Guardar, o dejar cada
  // casilla como estaba, los descarta.
  recuperado = this.recuperar();

  alCambiar() {
    this.resultado = null;
    // Editar cambia qué comicios quedarían fuera: la pregunta se cierra y se
    // hará otra vez, sobre el marco nuevo.
    this.porConfirmar.set(false);
    // Dejarlo todo como estaba descarta lo recuperado: lo que se teclee
    // después es de ahora, no algo dejado a medias.
    if (!this.sinGuardar()) this.recuperado = false;
    this.anotar();
  }

  // Si el formulario difiere de lo guardado. Un precio vacío cuenta como cero.
  sinGuardar(): boolean {
    const huella = (m: Marco) => JSON.stringify([
      ...CIFRAS_DEL_MARCO.map(c => c === 'precioMaxPorUsuario' ? m[c] ?? 0 : m[c]), m.moneda]);
    return huella(this.propuesta) !== huella(this.servicio.marco());
  }

  private anotar() {
    this.servicio.guardarBorradorDeFormulario('marco', this.sinGuardar() ? { ...this.propuesta } : null);
  }

  private recuperar(): boolean {
    const b = leerFormularioDelMarco(this.servicio.borradorDeFormulario('marco'));
    if (!b) return false;
    this.propuesta = b;
    this.anotar();
    return this.sinGuardar();
  }

  // Descarta los cambios pendientes. El aviso desaparece con su botón y el foco
  // pasa a la primera casilla.
  volverALoGuardado() {
    this.propuesta = { ...this.servicio.marco() };
    this.recuperado = false;
    this.porConfirmar.set(false);
    this.alCambiar();
    this.enfocar('#votos-minimo');
  }

  // Un fragmento lleva a su sección (`#precio`, desde el Inicio).
  constructor() {
    alLlegarAlFragmento();
  }

  // Mientras la pregunta del marco espera respuesta, la barra no se fija.
  clavada(): boolean {
    return !this.porConfirmar() && (this.sinGuardar() || (!!this.resultado && this.resultado.clavada !== false));
  }

  // Desglose por comicio. El precio escrito solo se aplica a lo no facturado:
  // una factura cerrada conserva su tarifa.
  filas() {
    // La moneda la aplica `importe`. La cuenta es la de `factura.ts`, la misma
    // que factura el servicio.
    const max = this.tarifaVigente();
    return this.servicio.estadoServicio().detalle.map(e => conTarifa(e, max));
  }

  // Una tarifa fuera de rango no se previsualiza, tampoco a medio escribir; se
  // usa la guardada.
  tarifaVigente(): number {
    return (this.fallos().precio ? this.servicio.marco() : this.propuesta).precioMaxPorUsuario || 0;
  }

  // Los decimales de Expresión, Juicio y Actividad en «Comicio a comicio»: los
  // que hacen cuadrar a mano todas las filas a la vez (`decimalesDeLaCuenta`),
  // los mismos en toda la columna. Con dos, 59 · 1,00 € · 0,58 darían 34,22 €,
  // y la fila dice 34,27 €. Una fila que no cuadra con ninguno no cuenta.
  decimalesDeLaTabla(): { terminos: number; media: number } {
    const moneda = decimalesDeLaMoneda(this.propuesta.moneda);
    return decimalesDeLaCuenta(this.filas().filter(f => decimalesDeLaCuenta([f], moneda).cuadra), moneda);
  }

  // Lo facturado y la estimación de los comicios abiertos, por separado, para no
  // presentar una estimación como un cobro. Cada fila cuenta como se ve, en la
  // moneda del formulario.
  totales() { return totalesDeFactura(this.filas(), decimalesDeLaMoneda(this.propuesta.moneda)); }

  // Los importes de esta pantalla usan la moneda del formulario, no la
  // guardada, para previsualizar la elección. Las demás usan el `importe` del
  // servicio.
  importe(cantidad: number): string {
    return importeEn(cantidad, this.propuesta.moneda);
  }

  // El tope por persona se muestra tal como está escrito: con una moneda sin
  // decimales, 1,5 se leería «2». Lo escribe `importeExactoEn`, en `moneda.ts`.
  importeExacto(cantidad: number): string {
    return importeExactoEn(cantidad, this.propuesta.moneda);
  }

  // Las cifras sin moneda, con el mismo formato que los importes de la fórmula.
  cifra(cantidad: number, decimales = 2): string {
    return cifraEn(cantidad, decimales);
  }

  // Los decimales con que la cuenta del ejemplo cuadra a mano, en la moneda del
  // formulario y con la tarifa del comicio (`decimalesDeLaCuenta`).
  decimalesDe(e: Parameters<typeof decimalesDeLaCuenta>[0][number]) {
    return decimalesDeLaCuenta([e], decimalesDeLaMoneda(this.propuesta.moneda));
  }

  // El comicio del ejemplo: el abierto de mayor peso (usuarios por actividad),
  // para no mostrar una cuenta que da cero. Abierto, porque sigue la tarifa
  // escrita; elegido por actividad y no por precio, para que no cambie al
  // escribir. Si ningún abierto tiene actividad, uno concluido con su factura.
  ejemplo() {
    const filas = this.filas();
    if (!filas.length) return null;
    const peso = (f: (typeof filas)[number]) => f.usuarios * f.media;
    const abiertos = filas.filter(f => !f.liquidado && peso(f) > 0);
    return (abiertos.length ? abiertos : filas).reduce((a, b) => (peso(b) > peso(a) ? b : a));
  }

  terminos(): { nombre: string; valor: string; glosa: string }[] {
    const e = this.ejemplo();
    return [
      { nombre: 'usuarios', valor: this.cifra(e ? e.usuarios : 0, 0), glosa: 'personas del comicio' },
      { nombre: 'precio máximo', valor: this.importeExacto(e ? e.precioMaxPorUsuario : this.propuesta.precioMaxPorUsuario || 0),
        glosa: e?.liquidado ? 'el de su cierre' : 'por persona y comicio' },
      { nombre: 'expresión', valor: this.cifra(e ? e.expresion : 0), glosa: 'contribuciones por persona' },
      { nombre: 'juicio', valor: this.cifra(e ? e.juicio : 0), glosa: 'votos sobre su techo' }
    ];
  }

  // Un importe de muestra con varios dígitos, para ver cómo cambian separadores,
  // símbolo y decimales con la moneda.
  ejemploDeMoneda(): string {
    return this.importe(1234.5);
  }

  // Si el precio está vacío, que el servicio lee como cero: gratuito.
  precioVacio(): boolean {
    const precio: unknown = this.propuesta.precioMaxPorUsuario;
    return precio === null || precio === undefined || precio === '';
  }

  // El error de cada casilla, según `fallosDelMarco`, la misma regla que usa
  // `marcoCoherente`. Un precio vacío se lee como cero (servicio gratuito).
  private rango(fallo: FalloDeRango | null, suelo: number): string {
    switch (fallo) {
      case 'faltan': return 'Faltan cifras: escribe el mínimo y el máximo.';
      case 'decimales': return 'Sin decimales: el mínimo y el máximo son números enteros.';
      case 'suelo': return `El mínimo ha de ser ${suelo} o más.`;
      case 'orden': return 'El mínimo ha de ser menor que el máximo.';
      default: return '';
    }
  }
  // La cifra que se está escribiendo (en un rango, cualquiera de sus dos
  // campos): tras el «2» de un «25», o con el campo vaciado para escribir
  // otra, aún no está escrita, y su error espera a que se salga de ella, que
  // es también lo que pasa al pulsar «Guardar el marco del servicio».
  // Mientras, la nota sigue en su tono, y la barra la nombra entre lo que
  // falta, sin rojo (`porRevisar`).
  readonly escribiendo = signal<keyof ReturnType<typeof fallosDelMarco> | null>(null);
  // Al salir de un campo; en un rango, pasar a su pareja no es salir.
  dejar(evento: FocusEvent) {
    const hacia = evento.relatedTarget instanceof Element ? evento.relatedTarget : null;
    const rango = (evento.target as Element).closest('[data-rango]');
    if (!rango || !hacia || !rango.contains(hacia)) this.escribiendo.set(null);
  }
  // Lo que falla según la regla (`fallos`) y lo que la pantalla señala
  // (`fallosDichos`): todo menos el fallo de la cifra que aún se escribe.
  private fallos() { return fallosDelMarco(this.propuesta); }
  private fallosDichos() {
    const fallos = this.fallos(), escribiendo = this.escribiendo();
    return escribiendo ? { ...fallos, [escribiendo]: escribiendo === 'umbral' ? false : null } : fallos;
  }
  readonly errorDe = {
    umbral: () => this.fallosDichos().umbral ? 'Ha de ser un número entero entre 0 y 100.' : '',
    votos: () => this.rango(this.fallosDichos().votos, SUELO_DE_VOTOS),
    caracteres: () => this.rango(this.fallosDichos().caracteres, SUELO_DE_CARACTERES),
    precio: () => {
      switch (this.fallosDichos().precio) {
        case 'cifra': return 'Escribe una cifra.';
        case 'negativo': return 'No puede ser negativo.';
        case 'techo': return `No puede pasar de ${this.importeExacto(PRECIO_MAXIMO_POR_USUARIO)} por participante.`;
        case 'decimales': return 'Como mucho, cuatro decimales: los que escriben el acta y la factura.';
        default: return '';
      }
    }
  };

  marcoValido(): boolean {
    return marcoCoherente(this.propuesta);
  }

  // Lo que desactiva el botón, casilla a casilla y en el orden de la pantalla,
  // como lo pide `app-por-revisar`. En un rango se señala la casilla vacía o con
  // decimales o, si no, el mínimo. Los selectores van escritos enteros: `compila`
  // busca cada uno en la plantilla.
  porRevisar(): CampoPorRevisar[] | null {
    const f = this.fallos(), escribiendo = this.escribiendo();
    const deRango = (min: unknown, fallo: FalloDeRango | null, minimo: string, maximo: string) =>
      (fallo === 'faltan' && Number.isFinite(min)) || (fallo === 'decimales' && Number.isSafeInteger(min)) ? maximo : minimo;
    const campos: CampoPorRevisar[] = [];
    if (f.votos) campos.push({ rotulo: 'la ratio', campo: deRango(this.propuesta.votosMin, f.votos, '#votos-minimo', '#votos-maximo'), falta: escribiendo === 'votos' });
    if (f.caracteres) campos.push({ rotulo: 'la extensión', campo: deRango(this.propuesta.caracteresMin, f.caracteres, '#caracteres-minimo', '#caracteres-maximo'), falta: escribiendo === 'caracteres' });
    if (f.umbral) campos.push({ rotulo: 'el umbral', campo: '#umbral-minimo', falta: escribiendo === 'umbral' });
    if (f.precio) campos.push({ rotulo: 'el precio', campo: '#precio-maximo', falta: escribiendo === 'precio' });
    return campos.length ? campos : null;
  }

  // Si los cinco campos del marco tienen su valor de fábrica. La lista sale
  // del reglamento, así que un rango nuevo entra solo.
  rangosPorDefecto(): boolean {
    return RANGOS_DEL_MARCO.every(
      campo => this.propuesta[campo] === MARCO_POR_DEFECTO[campo]);
  }

  // Restablecer rellena el formulario sin guardar. Solo afecta a esos cinco
  // campos; el precio máximo está en otra sección. El botón se desactiva al
  // pulsarlo: el foco pasa a la primera casilla, como al volver a lo guardado.
  restablecerRangos() {
    if (this.rangosPorDefecto()) return;
    for (const campo of RANGOS_DEL_MARCO) {
      this.propuesta[campo] = MARCO_POR_DEFECTO[campo];
    }
    this.alCambiar();
    this.enfocar('#votos-minimo');
  }

  readonly porConfirmar = signal(false);
  // Los comicios que el marco del formulario (no el guardado) dejaría fuera.
  fuera(): ComicioFueraDelMarco[] {
    return this.servicio.comiciosFueraDelMarco({ ...this.propuesta });
  }
  // Si deja fuera algo que el guardado no dejaba: otro comicio, o el mismo por
  // otra cifra. De lo que ya estaba fuera se preguntó entonces, y ni el precio
  // ni la moneda descolocan a nadie.
  private descoloca(): boolean {
    const claves = (fuera: ComicioFueraDelMarco[]) => fuera.flatMap(f => f.motivos.map(m => `${f.id} ${m}`));
    const antes = new Set(claves(this.servicio.comiciosFueraDelMarco(this.servicio.marco())));
    return claves(this.fuera()).some(clave => !antes.has(clave));
  }
  // Los mismos, en la pregunta, con una derivada: cuáles han concluido depende
  // de la hora, y solo cambia con el latido. Con la pregunta abierta, el
  // formulario no cambia, porque editarlo la cierra (`alCambiar`).
  readonly fueraAlPreguntar = computed(() => this.porConfirmar() ? this.fuera() : []);
  // Si con la pregunta abierta concluye el último comicio de la lista (llega su
  // mediodía, o se avanza el día de la DEMO), ya no hay nada que confirmar: la
  // pregunta se cierra y el foco, si estaba en ella, vuelve a «Guardar», que
  // ahora guarda sin preguntar.
  readonly sinNadaQueConfirmar = effect(() => {
    if (!this.porConfirmar() || this.fueraAlPreguntar().length) return;
    const pregunta = this.raiz.nativeElement.querySelector('[data-por-confirmar]');
    const conElFoco = !!pregunta?.contains(document.activeElement);
    this.porConfirmar.set(false);
    if (conElFoco) this.enfocar('[data-guardar="marco"]');
  });

  alGuardar(evento?: Event) {
    // El segundo clic de un doble clic no guarda otra vez, ni dice «Nada que
    // guardar» con el marco recién guardado.
    if (segundoClic(evento)) return;
    if (!this.listoParaGuardar()) return;
    if (this.descoloca()) { this.porConfirmar.set(true); this.enfocar('[data-por-confirmar]'); return; }
    this.guardar();
  }

  // «Sí, guardarlo»: lo mismo que mira `alGuardar`, salvo la pregunta que
  // responde.
  confirmar() {
    this.porConfirmar.set(false);
    this.enfocar('[data-guardar="marco"]');
    if (this.listoParaGuardar()) this.guardar();
  }

  // Cada intento rehace el resultado en la barra, que así se vuelve a oír.
  intentos = 0;

  // Un marco coherente y con algo que guardar. Sin cambios no se guarda ni se
  // firma nada, y se dice; tampoco se pregunta por los comicios que un marco ya
  // guardado dejó fuera.
  private listoParaGuardar(): boolean {
    if (!this.marcoValido()) return false;
    this.intentos++;
    if (!this.sinGuardar()) {
      this.resultado = { tipo: 'nada', clavada: this.clavada(), texto: 'Nada que guardar: el marco ya estaba así, y no se firma ninguna acta.' };
      return false;
    }
    return true;
  }

  cancelar() {
    this.porConfirmar.set(false);
    this.enfocar('[data-guardar="marco"]');
  }

  // La pregunta sustituye al botón: el foco pasa a ella y, al responder, vuelve
  // a «Guardar».
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly enfocar = enfocador();

  private guardar() {
    const descolocados = this.descoloca() ? this.fuera().length : 0;
    // El motivo lo da el servicio: la pantalla no lo deduce de un «no». Sin
    // guardar, lo escrito sigue en el formulario y en su borrador.
    const guardado = this.servicio.configurarServicio({ ...this.propuesta });
    if (guardado !== 'ok') {
      this.resultado = { tipo: 'error', texto: guardado === 'incoherente'
        ? 'El marco no es coherente: revisa los rangos. No se ha guardado nada.'
        : guardado === 'sin-rol' ? 'El marco del servicio solo lo define la Dirección.'
        : noSeGuardo('guardar el marco', 'no estaría', 'Lo escrito se conserva.') };
      return;
    }
    this.recuperado = false;
    this.servicio.guardarBorradorDeFormulario('marco', null);
    this.resultado = { tipo: 'guardado', texto: descolocados
      ? `Marco guardado. ${descolocados === 1 ? 'Queda' : 'Quedan'} fuera de él ${unidad(descolocados, 'comicio, que conserva', 'comicios, que conservan')} su configuración.`
      : 'Marco del servicio guardado. Los Anfitriones configurarán sus comicios dentro de él.' };
  }
}
