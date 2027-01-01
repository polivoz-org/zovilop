import { Component, ElementRef, Injector, afterNextRender, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RecuadroComponent } from './ui/recuadro.component';
import { ChapaDirective, estadoDeFase } from './ui/chapa.directive';
import { BotonDirective } from './ui/boton.directive';
import { IconoComponent } from './ui/icono.component';
import { INICIOS_CONVOCABLES, SEMANAS_EN_LETRA, fechaAnunciada, horaDeLaZona } from '../services/calendario';
import { conMillares } from '../services/cifras';
import type { CalendarioComicio } from '../services/calendario';
import { FormsModule } from '@angular/forms';
import { Ambito, PolivozService, ConfigDelComicio } from '../services/polivoz.service';
import { enumeracion, ordenLegible } from '../services/nucleo';
import { describeAmbito, describeExcepciones, esCifraEntera, contribucionesParaRatio, perteneceAlAmbito, tiempoDeVotar } from '../services/reglas';
import { cabeEnUnaLinea, enUnaLinea } from '../services/texto';
import { LARGO_DE_UN_ENUNCIADO, LARGO_DE_UN_NOMBRE, ambitoDeclarable, ambitoSinNadie, comoNombre, mismoAmbito, nombreDeCasaReservado } from '../services/comicios';
import type { MotivoSinAdministrar, MotivoSinConvocar, MotivoSinEnunciar, MotivoSinRenombrarCasa } from '../services/comicios';
import { IDENTIDAD_OLVIDADA } from '../services/tipos';
import { PieComponent } from './ui/pie.component';
import { EncabezadoComponent } from './ui/encabezado.component';
import { MarcoGarantiasComponent } from './ui/marco-garantias.component';
import { CalendarioConvocatoriaComponent, ELECCION_DEL_CALENDARIO, seguirElCalendario } from './ui/calendario-convocatoria.component';
import type { EleccionDelCalendario } from './ui/calendario-convocatoria.component';
import { CopiarComponent } from './ui/copiar.component';
import { ConvocatoriaComponent } from './ui/convocatoria.component';
import { FasesComponent, hitosDelComicio } from './ui/fases.component';
import { IndiceLocalComponent, SeccionDelIndice, alLlegarAlFragmento, llevarASeccion } from './ui/indice-local.component';
import { CampoPorRevisar, PorRevisarComponent } from './ui/por-revisar.component';
import { ListaComponent } from './ui/lista.component';
import { CifraComponent } from './ui/cifra.component';
import { DesplegableComponent } from './ui/desplegable.component';
import { BarraGuardarComponent, type Guardado } from './ui/barra-guardar.component';
import { LargoDirective } from './ui/largo.directive';
import { OtraVezDirective } from './ui/otra-vez.directive';
import { LargoRestanteComponent, cercaDelTope } from './ui/largo-restante.component';
import { enfocador } from './ui/foco';
import { segundoClic } from './ui/atajo';
import { ConMillaresPipe } from './ui/con-millares.pipe';
import { OpcionesComponent } from './ui/opciones.component';
import { INICIO_PASADO, NOMBRE_DEL_SERVICIO, QUIEN_DECIDE_SOBRE_QUIEN, inicioLejano, noSeGuardo } from './ui/rotulos';
import { UnidadPipe } from './ui/unidad.pipe';
import { forma, lectorConForma, lista, oNulo, si, texto } from '../services/sesion';
import { cotejada } from '../services/roles';
import { avisoSinVotacion } from './ui/avisos';

// Lo que el formulario del comicio conserva si se sale sin guardar: el nombre,
// el enunciado, las tres cifras y el ámbito. Un campo numérico vacío llega de
// `ngModel` como `null` y también se conserva.
interface FormularioDelComicio {
  comicio: string;
  enunciado: string;
  votosPorParticipante: number | null;
  maxCaracteres: number | null;
  umbralParticipacion: number | null;
  ambito: Ambito;
}

const cifraOVacia = oNulo(si(v => typeof v === 'number' && Number.isFinite(v)));
// Un nombre o un enunciado, medidos como sus campos y el servicio, en una línea:
// los blancos de más no los alargan. Con la marca de un olvido, que puede
// alargarlos, valen aunque se pasen: por ellos se perdería lo demás que se dejó
// a medias, y la pantalla ya dice cuál no cabe.
const cabe = (v: unknown, tope: number): v is string =>
  cabeEnUnaLinea(v, tope) || typeof v === 'string' && v.includes(IDENTIDAD_OLVIDADA);

// Lo guardado en la pestaña no es de fiar: solo se recupera si tiene la forma
// completa del formulario.
const leerFormularioDelComicio = lectorConForma<FormularioDelComicio>({
  comicio: si(v => cabe(v, LARGO_DE_UN_NOMBRE)), enunciado: si(v => cabe(v, LARGO_DE_UN_ENUNCIADO)),
  votosPorParticipante: cifraOVacia, maxCaracteres: cifraOVacia, umbralParticipacion: cifraOVacia,
  ambito: forma<Ambito>({ vinculos: oNulo(lista(texto)), incluidos: lista(texto), excluidos: lista(texto) })
});

// El nombre de la casa a medio escribir: un texto que no es el que tiene.
function leerNombreDeLaCasa(v: unknown, actual: string): string | null {
  return cabe(v, LARGO_DE_UN_NOMBRE) && enUnaLinea(v) !== actual ? v : null;
}

// La convocatoria de otro comicio, a medias: el nombre y lo elegido en su
// calendario.
interface ConvocatoriaAMedias {
  nombre: string;
  calendario: EleccionDelCalendario | null;
}
const leerConvocatoria = lectorConForma<ConvocatoriaAMedias>({
  nombre: si(v => cabe(v, LARGO_DE_UN_NOMBRE)), calendario: oNulo(ELECCION_DEL_CALENDARIO)
});

// Los ajustes que la fase va cerrando, en el orden en que se dicen, y dónde
// está cada uno.
const AJUSTES = ['enunciado', 'ambito', 'caracteres', 'votos', 'umbral'] as const;
type Ajuste = typeof AJUSTES[number];
const CAMPO_DEL_AJUSTE: Readonly<Record<Ajuste, string>> = {
  enunciado: '#enunciado-del-comicio', ambito: '#ambito', caracteres: '#maximo-de-caracteres',
  votos: '#votos-por-participante', umbral: '#umbral-de-participacion'
};

// Configuración (Anfitrión), por secciones y con índice:
//
//   Este comicio: nombre y enunciado, calendario (solo lectura), participación
//   y ámbito. Un formulario que se guarda de una vez con la barra final.
//
//   La organización: actos sobre la casa (renombrarla, renovar su clave,
//   convocar otro comicio), que ocurren al pulsarlos.
//
//   El marco de garantías: lo que no se configura.
//
// Separarlos evita que se crea haber guardado una cosa al pulsar otra. Cada
// sección tiene su fragmento; `/espacio#convocar` abre la convocatoria.
const SECCIONES: readonly SeccionDelIndice[] = [
  { id: 'este-comicio', rotulo: 'Este comicio' },
  { id: 'calendario', rotulo: 'Calendario' },
  { id: 'participacion', rotulo: 'Participación' },
  { id: 'ambito', rotulo: 'Ámbito' },
  { id: 'organizacion', rotulo: 'Organización' },
  { id: 'garantias', rotulo: 'Garantías' }
];

@Component({
  selector: 'app-configuracion',
  imports: [OtraVezDirective, RecuadroComponent, ChapaDirective, BotonDirective, IconoComponent, FormsModule, PieComponent, EncabezadoComponent, CalendarioConvocatoriaComponent, MarcoGarantiasComponent, CopiarComponent, ConvocatoriaComponent, FasesComponent, IndiceLocalComponent, PorRevisarComponent, ListaComponent, CifraComponent, DesplegableComponent, BarraGuardarComponent, RouterLink, LargoDirective, LargoRestanteComponent, ConMillaresPipe, OpcionesComponent, UnidadPipe],
  template: `
    <div class="pantalla">
      <main class="cuerpo-pantalla">
        <div class="w-full">
          <app-encabezado [miga]="{ rotulo: servicio.nombreDeLaCasa() + ' · ' + servicio.nombreDelComicio() }" titulo="Configuración" />
          <!-- El Anfitrión fundador empieza con la cuenta por activar y, hasta
               activarla, no puede guardar nada: se avisa aquí arriba. -->
          @if (!cuentaActiva()) {
            <app-recuadro tono="aviso" titulo="Activa tu cuenta antes de configurar." data-sin-activar class="mt-6 max-w-lectura">
              <p>Se activa en Inicio, con tu código personal. Hasta entonces puedes ver la configuración, pero no guardar el comicio, renombrar la casa, renovar su clave ni convocar otro.</p>
            </app-recuadro>
          }

          <div class="mt-6 lg:mt-8 lg:grid lg:grid-cols-[12rem_minmax(0,1fr)] lg:items-start lg:gap-10">
            <app-indice-local [secciones]="secciones" class="mb-6 lg:mb-0 lg:bajo-la-barra" />

            <div class="@container/notas min-w-0 space-y-12">
              <!-- El formulario del comicio: cuatro secciones y una barra, que se
                   fija dentro del formulario y se detiene tras el ámbito. -->
              <div class="space-y-12">
                <section id="este-comicio" aria-labelledby="titulo-este-comicio" class="seccion-ajustes con-nota">
                  <div class="min-w-0">
                    <!-- Primero, qué comicio se configura: una casa puede celebrar
                         varios a la vez. -->
                    <div class="mb-6 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <h2 id="titulo-este-comicio" class="text-titulo-4 text-texto">Este comicio</h2>
                      <span [zvChapa]="estadoDeFase(servicio.fase())">{{ servicio.fase() }}</span>
                    </div>
                    <label for="nombre-del-comicio" class="rotulo-campo">Nombre del comicio</label>
                    <input id="nombre-del-comicio" aria-required="true" type="text" [(ngModel)]="comicio" (ngModelChange)="alCambiar()" [zvLargo]="LARGO_DE_UN_NOMBRE" [attr.aria-invalid]="comicioDeOtro() ? true : null" [attr.aria-describedby]="[comicioDeOtro() ? 'comicio-de-otro' : '', cercaDelTope(comicio, LARGO_DE_UN_NOMBRE) ? 'nombre-del-comicio-largo' : ''].join(' ').trim() || null"
                      class="entrada max-w-formulario p-3 text-base font-semibold">
                    <app-largo-restante identificador="nombre-del-comicio-largo" [texto]="comicio" [tope]="LARGO_DE_UN_NOMBRE" />
                    @if (comicioDeOtro(); as otro) {
                      <p id="comicio-de-otro" class="error-campo">{{ seConfundeCon(otro, comicio, 'Otro comicio de esta casa ya se llama') }} Elige otro nombre para guardar.</p>
                    }
                    @if (servicio.enunciadoFijable()) {
                      <label for="enunciado-del-comicio" class="rotulo-campo mt-5">Enunciado</label>
                      <input id="enunciado-del-comicio" type="text" [(ngModel)]="enunciado" (ngModelChange)="alCambiar()" [zvLargo]="LARGO_DE_UN_ENUNCIADO"
                        [attr.aria-describedby]="cercaDelTope(enunciado, LARGO_DE_UN_ENUNCIADO) ? 'nota-del-enunciado enunciado-del-comicio-largo' : 'nota-del-enunciado'"
                        class="entrada max-w-formulario p-3 text-base">
                      <app-largo-restante identificador="enunciado-del-comicio-largo" [texto]="enunciado" [tope]="LARGO_DE_UN_ENUNCIADO" />
                      <span id="nota-del-enunciado" class="block nota-campo max-w-lectura">{{ notaDelEnunciado() }}</span>
                    } @else {
                      <!-- Fijado al abrirse la Publicación, se lee entero, como el
                           ámbito fijado: un campo apagado lo cortaría. -->
                      <p class="rotulo-campo mt-5">Enunciado</p>
                      <div class="flex items-start gap-2">
                        <app-icono nombre="candado" [tamano]="16" clase="mt-0.5 shrink-0 text-texto-suave" />
                        <div class="min-w-0 max-w-lectura space-y-1 text-pequeno">
                          @if (servicio.enunciadoDelComicio(); as fijado) {
                            <p data-enunciado-fijado class="font-semibold text-texto wrap-anywhere">{{ fijado }}</p>
                          }
                          <p id="nota-del-enunciado" class="text-texto-suave">{{ notaDelEnunciado() }}</p>
                        </div>
                      </div>
                    }
                  </div>
                  <app-desplegable nota="margen" de="titulo-este-comicio" class="mt-5">
                    <p>Los cambios de este comicio se guardan de una vez, con «Guardar este comicio».</p>
                    <p>El enunciado es la pregunta o el encargo del comicio. Sale en el Inicio, al contribuir, sobre cada duelo y con los resultados. Sin él, el tema es libre.</p>
                  </app-desplegable>
                </section>

                <!-- El calendario comprometido no se edita: se muestran sus
                     cinco tramos con sus fechas y el actual señalado, en lugar
                     de campos desactivados. -->
                <section id="calendario" aria-labelledby="titulo-calendario" class="seccion-ajustes con-nota">
                  <div class="min-w-0">
                    <h2 id="titulo-calendario" class="mb-6 text-titulo-4 text-texto">Calendario</h2>
                    <app-fases completo [hitos]="hitos()" />
                  </div>
                  <app-desplegable nota="margen" de="titulo-calendario" class="mt-5">
                    <!-- Hasta cuándo se cambia lo demás lo dice cada campo. -->
                    <p>Las {{ semanas }} se fijaron al convocar, y las fechas ya no se mueven. Cada fase se abre a las 12:00, {{ horaDeLaZona(servicio.calendario()?.huso ?? 'UTC') }}, también cuando cambia la hora de verano.</p>
                  </app-desplegable>
                </section>

                <!-- Lo que va bajo cada campo forma parte de su descripción: el
                     lector de pantalla lo dice al entrar en él. -->
                <section id="participacion" aria-labelledby="titulo-participacion" class="seccion-ajustes con-nota">
                  <div class="min-w-0">
                    <h2 id="titulo-participacion" class="mb-6 text-titulo-4 text-texto">Participación</h2>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-5">
                      <div>
                        <label for="votos-por-participante" class="rotulo-campo">Ratio de votos</label>
                        <app-cifra>
                          <input id="votos-por-participante" type="number" (input)="escribiendo.set('votos')" (blur)="escribiendo.set(null)" [min]="marco().votosMin" [max]="marco().votosMax" [(ngModel)]="propuesta.votosPorParticipante" (ngModelChange)="alCambiar()" aria-label="Ratio de votos por participante" [attr.aria-invalid]="fuera('votos') || null" [attr.aria-describedby]="bloqueadoVotos() ? 'votos-comprometidos alcance-de-los-votos' : 'rango-votos fija-votos alcance-de-los-votos'" [disabled]="bloqueadoVotos()"
                            class="entrada p-3 text-base cifras-4">
                        </app-cifra>
                        @if (bloqueadoVotos()) {
                          <span id="votos-comprometidos" class="block nota-campo">Fijada: la Votación ya se abrió.</span>
                        } @else {
                          <span id="rango-votos" [attr.data-tono]="fuera('votos') ? 'peligro' : null" class="block mt-1.5 text-pequeno" [class]="fuera('votos') ? 'font-semibold text-peligro' : 'text-texto-suave'">Admite de {{ marco().votosMin | conMillares }} a {{ marco().votosMax | conMillares }}{{ conDecimales(propuesta.votosPorParticipante) ? ', sin decimales' : '' }}.</span>
                          <span id="fija-votos" data-se-fija class="block nota-campo">Se fija al abrirse la Votación.</span>
                        }
                        <!-- El techo real: pocas contribuciones reducen la
                             ratio, y se avisa. Solo con una cifra entera. Va
                             en un envoltorio siempre puesto, vacío si no hay
                             nada que decir: la descripción del campo lo
                             nombra. -->
                        <div id="alcance-de-los-votos">
                        @if (ratioEscrita() && servicio.contribucionesVivas() === 0 && !bloqueadoVotos()) {
                          <p class="nota-campo">
                            Para {{ propuesta.votosPorParticipante === 1 ? 'un voto' : (propuesta.votosPorParticipante | conMillares) + ' votos' }} harán falta {{ contribucionesNecesarias() | conMillares }} contribuciones.
                          </p>
                        } @else if (ratioEscrita() && bloqueadoVotos() && techoReal() === 0) {
                          <!-- Con la ratio comprometida y el techo en cero, no hay
                               votos que prometer: no se vota, como dice el Inicio. -->
                          <p data-tono="aviso" data-sin-votacion class="mt-1.5 text-pequeno text-aviso">{{ sinVotacion() }}</p>
                        } @else if (ratioEscrita() && techoReal() < propuesta.votosPorParticipante) {
                          <p data-tono="aviso" class="mt-1.5 text-pequeno text-aviso">
                            @if (concluido()) {
                              El techo quedó en {{ techoReal() | conMillares }} {{ techoReal() === 1 ? 'voto' : 'votos' }} por persona, no en {{ propuesta.votosPorParticipante | conMillares }}:
                              con {{ contribucionesDelTecho() | unidad:'contribución':'contribuciones' }}, {{ propuesta.votosPorParticipante === 1 ? 'un voto exigía' : (propuesta.votosPorParticipante | conMillares) + ' votos exigían' }} {{ contribucionesNecesarias() | conMillares }}.
                            } @else {
                              @if (techoReal() === 0) { Hoy nadie podría votar: } @else {
                              {{ bloqueadoVotos() ? 'Cada cual puede votar' : 'Hoy cada cual podría votar' }} {{ techoReal() | conMillares }} {{ techoReal() === 1 ? 'vez' : 'veces' }}, no {{ propuesta.votosPorParticipante | conMillares }}:
                              }
                              hay {{ servicio.contribucionesVivas() | unidad:'contribución':'contribuciones' }} y {{ propuesta.votosPorParticipante === 1 ? 'un voto exige' : (propuesta.votosPorParticipante | conMillares) + ' votos exigen' }} {{ contribucionesNecesarias() | conMillares }}.
                            }
                          </p>
                        } @else if (ratioEscrita() && concluido()) {
                          <p class="nota-campo">
                            Alcanzada: con {{ contribucionesDelTecho() | unidad:'contribución':'contribuciones' }}, cada cual pudo votar {{ propuesta.votosPorParticipante | unidad:'vez':'veces' }}.
                          </p>
                        } @else if (ratioEscrita()) {
                          <p class="nota-campo">
                            Alcanzable: {{ servicio.contribucionesVivas() | conMillares }} contribuciones bastan para {{ propuesta.votosPorParticipante === 1 ? 'un voto' : (propuesta.votosPorParticipante | conMillares) + ' votos' }}.
                          </p>
                        }
                        <!-- Y lo que cuesta a cada persona, mientras se elige. -->
                        @if (ratioEscrita() && !bloqueadoVotos()) {
                          <p class="nota-campo">Votar {{ propuesta.votosPorParticipante | unidad:'vez':'veces' }} lleva {{ tiempoDeVotar(propuesta.votosPorParticipante) }}.</p>
                        }
                        </div>
                      </div>
                      <div>
                        <label for="maximo-de-caracteres" class="rotulo-campo">Extensión</label>
                        <div class="flex flex-wrap items-center gap-2">
                        <app-cifra>
                          <input id="maximo-de-caracteres" type="number" (input)="escribiendo.set('caracteres')" (blur)="escribiendo.set(null)" [min]="marco().caracteresMin" [max]="marco().caracteresMax" step="50" [(ngModel)]="propuesta.maxCaracteres" (ngModelChange)="alCambiar()" aria-label="Extensión de cada contribución, en caracteres" [attr.aria-invalid]="fuera('caracteres') || null" [attr.aria-describedby]="bloqueadoCaracteres() ? 'caracteres-comprometidos' : 'rango-caracteres fija-caracteres'" [disabled]="bloqueadoCaracteres()"
                            class="entrada p-3 text-base cifras-5">
                        </app-cifra>
                          <span class="text-texto-suave text-pequeno">caracteres</span>
                        </div>
                        @if (bloqueadoCaracteres()) {
                          <span id="caracteres-comprometidos" class="block nota-campo">Fijada: la Publicación ya se abrió.</span>
                        } @else {
                          <span id="rango-caracteres" [attr.data-tono]="fuera('caracteres') ? 'peligro' : null" class="block mt-1.5 text-pequeno" [class]="fuera('caracteres') ? 'font-semibold text-peligro' : 'text-texto-suave'">Admite de {{ marco().caracteresMin | conMillares }} a {{ marco().caracteresMax | conMillares }}{{ conDecimales(propuesta.maxCaracteres) ? ', sin decimales' : '' }}.</span>
                          <span id="fija-caracteres" data-se-fija class="block nota-campo">Se fija al abrirse la Publicación.</span>
                        }
                      </div>
                      <div>
                        <label for="umbral-de-participacion" class="rotulo-campo">Umbral de participación</label>
                        <div class="flex items-center gap-2">
                          <app-cifra>
                            <input id="umbral-de-participacion" type="number" (input)="escribiendo.set('umbral')" (blur)="escribiendo.set(null)" [min]="marco().umbralParticipacionMin" max="100" [(ngModel)]="propuesta.umbralParticipacion" (ngModelChange)="alCambiar()" aria-label="Umbral de participación, en porcentaje" [attr.aria-invalid]="fuera('umbral') || null" [attr.aria-describedby]="bloqueadoUmbral() ? 'umbral-comprometido' : 'rango-umbral fija-umbral'" [disabled]="bloqueadoUmbral()"
                              class="entrada p-3 text-base cifras-3">
                          </app-cifra>
                          <span class="text-texto-suave text-pequeno">%</span>
                        </div>
                        @if (bloqueadoUmbral()) {
                          <span id="umbral-comprometido" class="block nota-campo">Fijado: la Votación ya se abrió.</span>
                        } @else {
                          <span id="rango-umbral" [attr.data-tono]="fuera('umbral') ? 'peligro' : null" class="block mt-1.5 text-pequeno" [class]="fuera('umbral') ? 'font-semibold text-peligro' : 'text-texto-suave'">Admite del {{ marco().umbralParticipacionMin }}&nbsp;% al 100&nbsp;%{{ conDecimales(propuesta.umbralParticipacion) ? ', sin decimales' : '' }}.</span>
                          <span id="fija-umbral" data-se-fija class="block nota-campo">Se fija al abrirse la Votación.</span>
                        }
                      </div>
                    </div>
                  </div>
                  <!-- Cuándo se compromete cada cifra lo dice su campo, debajo,
                       que es donde se mira al cambiarla; la nota, lo que vale
                       para las tres. Con un párrafo más por cifra, la nota
                       mediría el doble que los campos y dejaría un hueco debajo. -->
                  <app-desplegable nota="margen" de="titulo-participacion" class="mt-5">
                    <p>Cuánto vota cada cual, cuánto ocupa una contribución y qué participación quiere la casa. Las tres cifras se eligen dentro del marco del servicio.</p>
                    <p>La ratio de votos es un tope, no una promesa: con pocas contribuciones, el techo baja. Es igual para todo el censo y se calcula sin la contribución propia, para que publicar no cueste votos.</p>
                    <p>Cada cambio queda firmado en el registro administrativo con lo que había y lo que queda.</p>
                  </app-desplegable>
                </section>

                <!-- El ámbito es del comicio, no de la casa: no afecta a los
                     demás comicios y solo se cambia antes de su Publicación. -->
                <section id="ambito" aria-labelledby="titulo-ambito" class="seccion-ajustes con-nota">
                  <div class="min-w-0">
                    <h2 id="titulo-ambito" class="mb-6 text-titulo-4 text-texto">Ámbito</h2>

                    @if (!declarable()) {
                      <div class="flex items-start gap-2">
                        <app-icono nombre="candado" [tamano]="16" clase="mt-0.5 shrink-0 text-texto-suave" />
                        <div class="min-w-0">
                          <p data-ambito-congelado class="text-pequeno font-semibold text-texto">{{ ambitoCongelado() }}</p>
                          <p class="mt-1 text-pequeno text-texto-suave">Fijado: la Publicación ya se abrió, {{ servicio.listaCongelada() ? 'y el censo se selló con él al abrirse la Votación.' : 'y cambiarlo alteraría un censo a punto de sellarse.' }}</p>
                        </div>
                      </div>
                    } @else {
                      <!-- Una cosa u otra: la elección, en el carril de las
                           opciones, con radios, como el tema en el perfil; los
                           vínculos, que se suman, en filtros que se aprietan. -->
                      <app-opciones data-ambito nombre="ambito" [opciones]="opcionesDeAmbito" [valor]="ambito.vinculos === null ? 'todos' : 'vinculos'"
                        rotuladoPor="titulo-ambito" (elegido)="$event === 'todos' ? ambitoTodos() : ambitoPorVinculos()" class="max-w-formulario" />
                      @if (ambito.vinculos !== null) {
                        <!-- Los cotejados, los ya escogidos aunque se hayan quedado
                             sin nadie (si no, seguirían escogidos sin verse) y los
                             que declaran las altas de la cola. -->
                        <div role="group" aria-label="Vínculos del ámbito" data-vinculos class="mt-3 flex flex-wrap gap-2">
                          @for (v of vinculosOfrecidos(); track v) {
                            <button type="button" (click)="alternarVinculo(v)" class="filtro" [attr.aria-pressed]="ambito.vinculos.includes(v)">{{ v }}@if (sinNadieCotejado(v)) {<span class="font-normal"> · sin nadie cotejado</span>}</button>
                          }
                          @if (vinculosOfrecidos().length === 0) {
                            <span class="text-pequeno text-texto-suave">Aún no hay ningún vínculo en esta casa, ni cotejado ni en la cola.</span>
                          }
                        </div>
                        <!-- Lo que falta, junto a los vínculos y en el tono de
                             las indicaciones: elegir «Solo estos vínculos» no
                             es un error, es empezar a escogerlos. -->
                        @if (!ambitoValido()) {
                          <p data-ambito-vacio class="mt-3 text-pequeno text-texto-suave">Escoge al menos un vínculo o vuelve a «Toda la organización»: {{ ambito.incluidos.length ? 'las excepciones corrigen un ámbito, no lo forman.' : 'sin ninguno, el comicio no concerniría a nadie.' }}</p>
                        }
                      }

                      <!-- El censo se deriva por defecto; las excepciones se firman y
                           quedan a la vista. -->
                      <div class="mt-6 pt-5 border-t border-borde">
                        <p class="text-pequeno font-semibold text-texto">Excepciones</p>
                        @if (excepciones().length) {
                          <ul role="list" class="mt-3 space-y-1.5 dedo:space-y-0">
                            @for (e of excepciones(); track e.nombre) {
                              <li class="flex flex-wrap items-center gap-x-2 gap-y-1 text-pequeno">
                                <span class="font-semibold text-texto">{{ e.nombre }}</span>
                                <span [class]="e.dentro ? 'text-info' : 'text-texto-suave'">{{ e.dentro ? 'dentro pese al ámbito' : 'fuera pese al ámbito' }}</span>
                                @if (e.sinCotejo) { <span class="text-texto-suave">· su cuenta ya no está cotejada</span> }
                                <button type="button" data-no-imprimir (click)="quitarExcepcion(e.nombre)" [attr.aria-label]="'Quitar la excepción de ' + e.nombre" class="enlace-suave font-semibold dedo:min-h-diana dedo:min-w-diana">Quitar</button>
                              </li>
                            }
                          </ul>
                        } @else {
                          <!-- En papel, sin el desplegable, el rótulo quedaría
                               solo: dice que no hay ninguna. -->
                          <p data-sin-excepciones class="hidden print:block mt-3 text-micro text-texto-suave">Ninguna.</p>
                        }
                        <!-- «Meter» y «Sacar», a la altura del desplegable. En
                             papel no salen: solo sirven para añadir. -->
                        <label data-no-imprimir for="excepcion-del-ambito" class="rotulo-campo mt-3">Nueva excepción<span class="sr-only">: persona a la que meter o sacar del ámbito</span></label>
                        <div data-no-imprimir class="flex flex-wrap items-stretch gap-2">
                          <app-lista>
                            <select id="excepcion-del-ambito" data-excepcion [(ngModel)]="excepcionPersona" (ngModelChange)="alCambiar()"
                              class="entrada p-3 text-base">
                              <option value="">Elige a una persona…</option>
                              @for (p of candidatosExcepcion(); track p) { <option [value]="p">{{ p }}</option> }
                            </select>
                          </app-lista>
                          @if (excepcionPersona) {
                            <!-- Si el ámbito abarca toda la casa, nadie se puede meter:
                                 ya están todos. Solo cabe sacar. -->
                            @if (ambito.vinculos !== null) {
                              <button type="button" [attr.aria-describedby]="hoyEnElAmbito() ? 'hoy-en-el-ambito' : null"  (click)="anadirExcepcion(true)" [attr.aria-label]="'Meter a ' + excepcionPersona + ' en el ámbito'" zvBoton="secundario">Meter</button>
                            }
                            <button type="button" [attr.aria-describedby]="hoyEnElAmbito() ? 'hoy-en-el-ambito' : null"  (click)="anadirExcepcion(false)" [attr.aria-label]="'Sacar a ' + excepcionPersona + ' del ámbito'" zvBoton="secundario">Sacar</button>
                          }
                        </div>
                        <!-- El desplegable solo lleva nombres: si no se dijera,
                             se firmaría y se publicaría una excepción que hoy
                             no cambia nada. -->
                        @if (hoyEnElAmbito(); as hoy) {
                          <p id="hoy-en-el-ambito" data-no-imprimir class="nota-campo">{{ hoy }}</p>
                        }
                      </div>

                      <!-- El recuento se actualiza con cada vínculo y se anuncia al
                           lector de pantalla, entero («status»): la cifra sola
                           no diría de qué habla. Va bajo su raya de pelo, como
                           la suma al pie de una cuenta, y sin caja. -->
                      <div data-recuento class="mt-6 pt-5 border-t border-borde">
                        <p role="status" class="text-pequeno text-texto">
                          Con lo escogido, concierne a <strong class="text-titulo-4 tabular-nums">{{ censoPrevisto() | conMillares }}</strong> {{ censoPrevisto() === 1 ? 'persona' : 'personas' }} del censo. El ámbito se declara al guardar.
                        </p>
                        <!-- Hasta cuándo, como los demás ajustes bajo su campo:
                             después, dejar fuera a un grupo sin querer ya no
                             tiene arreglo en este comicio. -->
                        <p data-se-fija class="nota-campo">Se fija al abrirse la Publicación.</p>
                        <!-- Lo que el recuento no incluye: las cuentas por cotejar
                             («porCotejar»), que cotejan los Gestores y el
                             propio Anfitrión. -->
                        @if (porCotejar().total) {
                          @let sinEntrar = porCotejar().total === 1 ? 'no entra en el censo' : 'no entran en el censo';
                          <p data-por-cotejar class="mt-1.5 text-pequeno text-aviso">
                            Y hay {{ porCotejar().total | conMillares }} {{ porCotejar().total === 1 ? 'cuenta pendiente' : 'cuentas pendientes' }} de cotejo, fuera de ese recuento:@if (gestores() === 0) { tu casa no tiene Gestor, y sin tu cotejo {{ sinEntrar }}. } @else if (sinGestor()) { {{ gestores() === 1 ? 'tu Gestor aún no ha activado su cuenta' : 'ningún Gestor ha activado aún su cuenta' }}, y sin tu cotejo {{ sinEntrar }}. } @else { sin el cotejo de {{ gestores() === 1 ? 'tu Gestor' : 'tus Gestores' }} o el tuyo {{ sinEntrar }}. }
                            @if (ambito.vinculos !== null) {
                              @if (porCotejar().total === 1) {
                                @if (porCotejar().declaran) {
                                  Esa cuenta entra en el ámbito: estará en el censo si@if (sinGestor()) { la cotejas} @else { {{ gestores() === 1 ? 'tu Gestor' : 'un Gestor' }} o tú la cotejáis} a tiempo.
                                } @else {
                                  Esa cuenta queda fuera del ámbito.
                                }
                              } @else if (porCotejar().declaran) {
                                De ellas, {{ porCotejar().declaran }} entra{{ porCotejar().declaran === 1 ? '' : 'n' }} en el ámbito: estará{{ porCotejar().declaran === 1 ? '' : 'n' }} en el censo si@if (sinGestor()) { {{ porCotejar().declaran === 1 ? 'la' : 'las' }} cotejas} @else { {{ gestores() === 1 ? 'tu Gestor' : 'un Gestor' }} o tú {{ porCotejar().declaran === 1 ? 'la' : 'las' }} cotejáis} a tiempo.
                              } @else {
                                Ninguna entra en el ámbito.
                              }
                            }
                          </p>
                        }
                      </div>
                    }
                  </div>
                  <app-desplegable nota="margen" de="titulo-ambito" class="mt-5">
                    <p>A quién concierne este comicio. Su censo sale de las cuentas cotejadas de la casa: nadie se apunta ni pide permiso, lo decide su vínculo.</p>
                    @if (!declarable()) {
                      <!-- Por qué ya no se mueve lo dice su renglón, con el
                           candado; aquí, lo que vale para el comicio que venga. -->
                      <p>Un comicio nuevo nace para toda la organización. Su ámbito se declara aquí, al entrar en él.</p>
                    } @else {
                      <p>Las excepciones cubren lo que no cabe en una lista de vínculos. Quedan a la vista, con el nombre de quien las firmó.</p>
                    }
                  </app-desplegable>
                </section>

                <app-barra-guardar que="comicio" rotulo="Guardar este comicio" donde="en este comicio"
                  [clavada]="clavada()" [valido]="esValida()" [sinGuardar]="sinGuardar()" [recuperado]="recuperado"
                  [resultado]="resultado" [intento]="intentos" [congelado]="congelado"
                  (guardar)="alGuardar($event)" (volver)="volverALoGuardado()">
                  <!-- A cuántos alcanza el ámbito que se guardaría, también
                       aquí: en el teléfono, el recuento queda bajo esta barra
                       o más abajo, y se guardaría sin verlo. -->
                  @if (ambitoPorGuardar()) {
                    <p data-alcance class="text-pequeno text-texto">El ámbito alcanza a {{ censoPrevisto() | unidad:'persona':'personas' }} del censo.</p>
                  }
                  @if (!cuentaActiva()) {
                    <app-por-revisar id="por-revisar-comicio">activa antes tu cuenta desde <a routerLink="/panel-anfitrion" class="enlace font-semibold">Inicio</a>.</app-por-revisar>
                  } @else if (porRevisar(); as campos) {
                    <app-por-revisar id="por-revisar-comicio" [campos]="campos" />
                  }
                </app-barra-guardar>
              </div>

              <!-- La casa: sus actos ocurren al pulsarlos, sin «Guardar». -->
              <section id="organizacion" aria-labelledby="titulo-organizacion" class="seccion-ajustes con-nota">
                <div class="min-w-0">
                  <h2 id="titulo-organizacion" class="mb-6 text-titulo-4 text-texto">La organización</h2>

                  <label for="nombre-de-la-casa" class="rotulo-campo">Nombre de la organización</label>
                  <!-- Cada acto tiene su formulario: Intro equivale al botón, y
                       no hace nada si está desactivado. El botón va junto al
                       campo si caben en un renglón y, si no, debajo
                       («@container» mide el formulario). La nota del campo va
                       bajo él: entre el campo y el botón si se apilan; si no,
                       en un renglón propio bajo la fila («order-last»). Igual
                       que el código y «Activar cuenta». -->
                  <form class="@container flex max-w-formulario flex-wrap items-stretch gap-x-3" (ngSubmit)="renombrarCasa()">
                    <input id="nombre-de-la-casa" aria-required="true" name="nombre-de-la-casa" type="text" [(ngModel)]="nombre" (ngModelChange)="resultadoCasa = null; anotarCasa($event)" [zvLargo]="LARGO_DE_UN_NOMBRE" [attr.aria-invalid]="nombreDeOtra() || nombreDelServicio() ? true : null" [attr.aria-describedby]="descripcionDeLaCasa()"
                      class="entrada basis-full @md:basis-64 @md:flex-grow min-w-0 p-3 text-base font-semibold">
                    <app-largo-restante identificador="nombre-de-la-casa-largo" [texto]="nombre" [tope]="LARGO_DE_UN_NOMBRE" clase="basis-full @md:order-last" />
                    @if (nombreDeOtra(); as otra) {
                      <p id="nombre-de-otra" class="basis-full @md:order-last error-campo">Ya hay otra casa con ese nombre: «{{ otra }}». Elige otro.</p>
                    } @else if (nombreDelServicio()) {
                      <p id="nombre-del-servicio" class="basis-full @md:order-last error-campo">Ese nombre lo usa el propio servicio, y los mensajes de esta casa se confundirían con los suyos. Elige otro.</p>
                    }
                    <!-- El botón se ajusta a lo que lleva: parte un nombre de
                         una pieza donde haga falta. -->
                    @if (casaRecuperada) {
                      <p id="casa-a-medias" data-borrador="casa" class="basis-full @md:order-last nota-campo">Sin renombrar: lo dejaste a medias. <button type="button" data-no-imprimir (click)="volverAlNombreDeLaCasa()" class="enlace font-semibold text-texto text-left wrap-anywhere">Volver a «{{ servicio.nombreDeLaCasa() }}»</button></p>
                    }
                    <!-- Apagado con «aria-disabled», y no con «disabled»: se
                         alcanza con el tabulador y se oye por qué. -->
                    <button type="submit" [attr.aria-disabled]="porRenombrar() ? 'true' : null" [attr.aria-describedby]="porRenombrar() ? 'por-renombrar' : null" aria-label="Renombrar la organización" zvBoton="secundario" class="mt-3 @md:mt-0">
                      Renombrar
                    </button>
                    <!-- Por qué está apagado, junto al botón, como «Guardar este
                         comicio» y «Convocar». -->
                    @if (!cuentaActiva()) {
                      <app-por-revisar id="por-renombrar" para="renombrar" class="basis-full mt-2 @md:order-last">activa antes tu cuenta desde <a routerLink="/panel-anfitrion" class="enlace font-semibold">Inicio</a>.</app-por-revisar>
                    } @else if (porRenombrar(); as campos) {
                      <app-por-revisar id="por-renombrar" para="renombrar" [campos]="campos" class="basis-full mt-2 @md:order-last" />
                    }
                  </form>
                  <div role="status" data-resultado="casa">
                    @if (resultadoCasa; as r) { <p *zvOtraVez="r" class="mt-2 text-pequeno font-semibold" [class]="r.tono">{{ r.texto }}</p> }
                  </div>

                  <!-- Clave de alta: no se configura, se reparte. -->
                  <div class="mt-8 pt-6 border-t border-borde">
                    <h3 class="text-pequeno font-semibold text-texto">Clave de alta</h3>
                    <div data-clave-de-alta class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <span class="sello text-titulo-4 font-semibold text-texto select-all">{{ servicio.claveDeCasa(servicio.casaActiva()) }}</span>
                      <app-copiar [texto]="servicio.claveDeCasa(servicio.casaActiva())" que="la clave de alta" hecho="Clave copiada." />
                      @if (renovando) {
                        <!-- La pregunta, con lo que cuesta, y el acto en los dos
                             botones, como al reiniciar la DEMO. Escape desiste,
                             como el «No». -->
                        <div data-confirmar-renovacion role="group" (keydown.escape)="dejarDeRenovar()" aria-labelledby="pregunta-de-la-clave" class="my-2 basis-full max-w-lectura recuadro recuadro-aviso flex-col">
                          <p id="pregunta-de-la-clave"><strong class="font-semibold">¿Renovar la clave de alta?</strong> La actual dejará de valer al instante, y tendrás que repartir la nueva.</p>
                          <div class="flex flex-wrap gap-2">
                            <button type="button" data-renovar-si (click)="renovar()" zvBoton [tamano]="36">Sí, renovarla</button>
                            <button type="button" (click)="dejarDeRenovar()" zvBoton="secundario" [tamano]="36">No, dejarla como está</button>
                          </div>
                        </div>
                      } @else {
                        <!-- Con el mismo estilo que «Copiar»: los dos actúan sobre la clave. -->
                        <!-- Sin la cuenta activada, apagado con «aria-disabled»:
                             se alcanza con el tabulador y se oye por qué. -->
                        <button type="button" data-renovar data-no-imprimir aria-label="Renovar la clave de alta" (click)="pedirRenovar()" [attr.aria-disabled]="cuentaActiva() ? null : 'true'" [attr.aria-describedby]="cuentaActiva() ? null : 'por-renovar'" class="enlace text-pequeno font-semibold text-texto dedo:min-h-diana">Renovar</button>
                      }
                    </div>
                    @if (!cuentaActiva()) {
                      <app-por-revisar id="por-renovar" para="renovarla" class="mt-2">activa antes tu cuenta desde <a routerLink="/panel-anfitrion" class="enlace font-semibold">Inicio</a>.</app-por-revisar>
                    }
                    <p class="nota-campo max-w-lectura">@if (servicio.cierreDeLasAltas(); as cierre) {Entrégala a quien se incorpore: vale hasta el {{ cierre }}, cuando se cerrará el alta de cuentas.} @else {Ahora no sirve: solo se crean cuentas mientras algún comicio de la casa está en Registro.}</p>
                    <div role="status" data-resultado="clave">
                      @if (avisoClave) {
                        <p class="mt-1.5 text-pequeno font-semibold" [class]="claveRenovada ? 'text-exito' : 'text-peligro'">{{ avisoClave }}</p>
                      }
                    </div>
                  </div>

                  <app-convocatoria clase="mt-8 pt-6 border-t border-borde" />

                  <!-- Plegado mientras no se usa: se convoca rara vez. En papel,
                       sin la convocatoria abierta, no sale: su botón no se
                       imprime, y su título quedaría solo. -->
                  <div id="convocar" [attr.data-no-imprimir]="convocando ? null : ''" class="mt-8 pt-6 border-t border-borde scroll-mt-6">
                    <h3 class="text-pequeno font-semibold text-texto">Convocar otro comicio</h3>
                    @if (!convocando) {
                      <button type="button" data-preparar-convocatoria (click)="abrirConvocatoria()" zvBoton="secundario" class="mt-3">
                        Preparar una convocatoria
                      </button>
                    } @else {
                      <form (ngSubmit)="convocar()">
                      @if (convocatoriaRecuperada) {
                        <p data-borrador="convocatoria" class="nota-campo">La dejaste a medias, y sigue como estaba: «Cancelar» la descarta.</p>
                      }
                      <label for="nombre-del-nuevo-comicio" class="rotulo-campo mt-3">Nombre del nuevo comicio</label>
                      <input #nombreNuevo id="nombre-del-nuevo-comicio" aria-required="true" name="nombre-del-nuevo-comicio" type="text" [(ngModel)]="nuevoNombre" (ngModelChange)="anotarConvocatoria()" [zvLargo]="LARGO_DE_UN_NOMBRE" [attr.aria-invalid]="convocadoYa() ? true : null" [attr.aria-describedby]="[convocadoYa() ? 'convocado-ya' : '', cercaDelTope(nuevoNombre, LARGO_DE_UN_NOMBRE) ? 'nuevo-comicio-largo' : ''].join(' ').trim() || null"
                        class="entrada max-w-formulario p-3 text-base font-semibold">
                      <app-largo-restante identificador="nuevo-comicio-largo" [texto]="nuevoNombre" [tope]="LARGO_DE_UN_NOMBRE" />
                      @if (convocadoYa(); as otro) {
                        <p id="convocado-ya" class="error-campo">{{ seConfundeCon(otro, nuevoNombre, 'Esta casa ya tiene un comicio llamado') }} Elige otro nombre.</p>
                      }
                      <app-calendario-convocatoria prefijo="convocatoria" [preferencias]="preferenciasCalendario()" class="mt-4 block max-w-formulario" />
                      <p class="mt-3 max-w-lectura text-pequeno text-texto-suave">El comicio nuevo espera en estado Programado hasta su inicio. El calendario queda fijado al convocar. Su enunciado y su ámbito se fijan después, entrando en el comicio.</p>
                      <p class="mt-3 max-w-lectura text-pequeno text-texto-suave">Antes de convocar, piensa en quién decide sobre quién. {{ QUIEN_DECIDE_SOBRE_QUIEN }} Lo explica <a routerLink="/manual/anfitrion" [queryParams]="{ seccion: 'convocar-y-renombrar' }" class="enlace">tu manual</a>.</p>
                      <div class="mt-4 flex max-w-formulario flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        @if (!cuentaActiva()) {
                          <app-por-revisar id="por-convocar" para="convocar">activa antes tu cuenta desde <a routerLink="/panel-anfitrion" class="enlace font-semibold">Inicio</a>.</app-por-revisar>
                        } @else if (porConvocar(); as campos) {
                          <app-por-revisar id="por-convocar" para="convocar" [campos]="campos" />
                        }
                        <div class="flex flex-wrap justify-end gap-2 sm:ml-auto sm:shrink-0">
                          <button type="button" (click)="cancelarConvocatoria()" zvBoton="secundario">
                            Cancelar
                          </button>
                          <button type="submit" [attr.aria-disabled]="convocable() ? null : 'true'" [attr.aria-describedby]="convocable() ? null : 'por-convocar'" zvBoton>
                            Convocar
                          </button>
                        </div>
                      </div>
                      </form>
                    }
                    <!-- El resultado, en una región de estado siempre presente, como
                         al renombrar y al renovar. -->
                    <div role="status" data-resultado="convocatoria">
                      @if (resultadoConvocar; as r) { <p *zvOtraVez="r" class="mt-2 text-pequeno font-semibold" [class]="r.tono">{{ r.texto }}</p> }
                    </div>
                    <!-- Lo siguiente del comicio convocado es declarar su
                         ámbito: el aviso lleva a él. Convocar no cambia de
                         comicio; pulsarlo, sí. -->
                    @if (convocadoAhora; as nuevo) {
                      <button type="button" zvBoton="secundario" data-entrar-en-el-convocado class="mt-3" (click)="entrarEnElConvocado(nuevo)">Entrar en él y declarar su ámbito</button>
                    }
                  </div>
                </div>
                <app-desplegable nota="margen" de="titulo-organizacion" class="mt-5">
                  <p>Lo que se hace aquí alcanza a todos sus comicios, y ocurre al pulsarlo.</p>
                  <p>Si crees que la clave ha circulado de más, renuévala y reparte la nueva. La anterior deja de valer al instante, y las cuentas ya creadas no cambian.</p>
                  <p>Otro comicio de esta casa usa las mismas cuentas, y nadie se da de alta otra vez. Lleva su propio calendario y su propio ámbito.</p>
                </app-desplegable>
              </section>

              <!-- Lo que no se configura, aparte para que no parezca un ajuste.
                   Es la misma pieza que ve la Dirección. -->
              <section id="garantias" aria-labelledby="titulo-garantias" class="seccion-ajustes con-nota">
                <div class="min-w-0">
                  <h2 id="titulo-garantias" class="mb-6 text-titulo-4 text-texto">Marco de garantías</h2>
                  <app-marco-garantias />
                </div>
                <app-desplegable nota="margen" de="titulo-garantias" class="mt-5">
                  <p>No se configuran: valen para todas las casas y nadie puede retirarlas.</p>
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
export class ConfiguracionComponent {
  readonly semanas = SEMANAS_EN_LETRA;
  // La zona del comicio, con su nombre corriente, para la prosa.
  readonly horaDeLaZona = horaDeLaZona;
  readonly cercaDelTope = cercaDelTope;
  servicio = inject(PolivozService);
  readonly QUIEN_DECIDE_SOBRE_QUIEN = QUIEN_DECIDE_SOBRE_QUIEN;
  readonly LARGO_DE_UN_NOMBRE = LARGO_DE_UN_NOMBRE;
  readonly LARGO_DE_UN_ENUNCIADO = LARGO_DE_UN_ENUNCIADO;
  readonly secciones = SECCIONES;

  // El nombre de la casa, con lo que se dejó a medias si lo hay (`anotarCasa`),
  // como la convocatoria y el formulario del comicio.
  private readonly casaAMedias = leerNombreDeLaCasa(this.servicio.borradorDeFormulario('casa'), this.servicio.nombreDeLaCasa());
  nombre = this.casaAMedias ?? this.servicio.nombreDeLaCasa();
  casaRecuperada = this.casaAMedias !== null;
  comicio = this.servicio.nombreDelComicio();
  enunciado = this.servicio.enunciadoDelComicio();
  // Cómo acabaron el último «Renombrar» y el último «Convocar». Cada intento da
  // uno nuevo, que se vuelve a oír aunque diga lo mismo.
  resultadoCasa: { tono: string; texto: string } | null = null;
  resultadoConvocar: { tono: string; texto: string } | null = null;
  propuesta: ConfigDelComicio = { ...this.servicio.config() };
  // Cómo acabó el último «Guardar»: en parte, si el nombre, el enunciado o el
  // ámbito no se guardaron, y sin nada que guardar ni acta que firmar, si no
  // había cambios.
  resultado: Guardado | null = null;
  // Lo que la fase congeló con la pantalla abierta (`congelar`).
  congelado = '';

  // ---- Ámbito del comicio activo ----
  // Copia de trabajo: se declara al guardar y no al marcar cada opción, porque
  // declararlo mueve el censo entero.
  ambito: Ambito = this.clonarAmbito();
  excepcionPersona = '';

  // Los cambios sin guardar de este comicio en esta pestaña, si los hay: el
  // formulario los recupera, lo indica y permite volver a lo guardado. Guardar,
  // o dejar cada campo como estaba, los descarta.
  recuperado = this.recuperar();

  // Si la fase avanza con la pantalla abierta, lo que deja de poder cambiarse
  // vuelve a lo comprometido, como al recargar (`recuperar`), y se dice. Si no,
  // se mostrarían valores que no rigen y «Cambios sin guardar» no se iría.
  private sigueAbierto(): Record<Ajuste, boolean> {
    return { caracteres: !this.bloqueadoCaracteres(), votos: !this.bloqueadoVotos(), umbral: !this.bloqueadoUmbral(),
      ambito: this.declarable(), enunciado: this.servicio.enunciadoFijable() };
  }
  private abiertos = this.sigueAbierto();
  readonly alCongelarse = effect(() => {
    const abiertos = this.sigueAbierto();
    untracked(() => this.congelar(abiertos));
  });

  private congelar(abiertos: Record<Ajuste, boolean>) {
    const cerrados = AJUSTES.filter(a => this.abiertos[a] && !abiertos[a]);
    // Si el día de la DEMO vuelve atrás y reabre un ajuste, lo dicho de la fase
    // de antes ya no vale.
    if (AJUSTES.some(a => !this.abiertos[a] && abiertos[a])) this.congelado = '';
    this.abiertos = abiertos;
    const perdido = this.loQueYaNoSeGuarda(this.formulario(), cerrados);
    if (cerrados.includes('enunciado')) this.enunciado = this.servicio.enunciadoDelComicio();
    if (cerrados.includes('ambito')) this.ambito = this.clonarAmbito();
    const { maxCaracteres, votosPorParticipante, umbralParticipacion } = this.servicio.config();
    this.propuesta = { ...this.propuesta, ...(cerrados.includes('caracteres') && { maxCaracteres }),
      ...(cerrados.includes('votos') && { votosPorParticipante }), ...(cerrados.includes('umbral') && { umbralParticipacion }) };
    if (!perdido.length) return;
    this.congelado = `La fase ha avanzado con la pantalla abierta: ${enumeracion(perdido)}. Lo que habías cambiado ahí ya no se guardará.`;
    // El campo que se apaga, o el ámbito que se pliega, suelta el foco: si
    // estaba en él, pasa a «Guardar», junto al aviso, como en el marco.
    if (cerrados.some(a => document.activeElement?.closest(CAMPO_DEL_AJUSTE[a]))) this.enfocarEn('[data-guardar="comicio"]');
    // Si lo recuperado era solo eso, ya no queda nada dejado a medias.
    if (!this.sinGuardar()) this.recuperado = false;
    this.anotar();
  }

  // Lo que estaba escrito con otro valor en los ajustes que la fase ha cerrado,
  // con la frase que dice cómo queda cada uno.
  private loQueYaNoSeGuarda(escrito: FormularioDelComicio, cerrados: readonly Ajuste[]): string[] {
    const c = this.servicio.config(), enunciado = this.servicio.enunciadoDelComicio();
    const queda: Record<Ajuste, string> = {
      enunciado: enUnaLinea(escrito.enunciado) === enunciado ? '' : enunciado ? 'el enunciado queda como se fijó' : 'el comicio sigue sin enunciado',
      ambito: mismoAmbito(this.clonarAmbito(), escrito.ambito) ? '' : 'el ámbito queda como se declaró',
      caracteres: escrito.maxCaracteres === c.maxCaracteres ? '' : `la extensión queda fijada en ${conMillares(c.maxCaracteres)} caracteres`,
      votos: escrito.votosPorParticipante === c.votosPorParticipante ? '' : `la ratio queda fijada en ${c.votosPorParticipante}`,
      umbral: escrito.umbralParticipacion === c.umbralParticipacion ? '' : `el umbral queda fijado en el ${c.umbralParticipacion} %`
    };
    return AJUSTES.filter(a => cerrados.includes(a)).map(a => queda[a]).filter(Boolean);
  }

  // La convocatoria que se dejó a medias vuelve abierta, con su nombre y su
  // calendario (`anotarConvocatoria`).
  private readonly convocatoriaAMedias = leerConvocatoria(this.servicio.borradorDeFormulario('convocatoria'));
  nuevoNombre = this.convocatoriaAMedias?.nombre ?? '';
  convocando = this.convocatoriaAMedias !== null;
  convocatoriaRecuperada = this.convocatoriaAMedias !== null;
  // La zona y el día de la última convocatoria de la casa, que la siguiente
  // propone. Solo cambia si cambian sus valores, para no deshacer lo escrito.
  readonly preferenciasCalendario = computed(() => this.servicio.preferenciasDeCalendario(),
    { equal: (a, b) => a?.huso === b?.huso && a?.diaDeCierre === b?.diaDeCierre });
  private readonly calendario = viewChild(CalendarioConvocatoriaComponent);
  private readonly nombreNuevo = viewChild<ElementRef<HTMLInputElement>>('nombreNuevo');
  private readonly inyector = inject(Injector);

  // El calendario de la convocatoria: al abrirse, recupera lo elegido si se
  // dejó a medias; después, cada cambio se anota con el nombre.
  readonly alCambiarElCalendario = seguirElCalendario(this.calendario, this.convocatoriaAMedias?.calendario ?? null,
    () => this.anotarConvocatoria());

  // Lo que se lleva escrito o elegido en la convocatoria, para no perderlo al
  // salir o recargar. Abierta y sin tocar no se guarda.
  anotarConvocatoria() {
    const calendario = this.calendario();
    const aMedias = this.convocando && (this.nuevoNombre.trim() !== '' || !!calendario?.tocado());
    this.servicio.guardarBorradorDeFormulario('convocatoria',
      aMedias ? { nombre: this.nuevoNombre, calendario: calendario?.eleccion() ?? null } : null);
    if (!aMedias) this.convocatoriaRecuperada = false;
  }

  // El calendario comprometido con el tramo actual.
  readonly hitos = computed(() => hitosDelComicio(this.servicio));

  // Un fragmento lleva a una sección (`#ambito`) o a la convocatoria
  // (`#convocar`), que se abre con el foco en su primer campo
  // (`alLlegarAlFragmento`). Si el campo no cabe bajo el título de la sección,
  // como en una ventana baja con la letra grande, se trae lo justo para verlo
  // entero.
  constructor() {
    const fragmento = alLlegarAlFragmento((llegado) => {
      const campo = llegado === 'convocar' ? this.nombreNuevo()?.nativeElement : undefined;
      campo?.focus({ preventScroll: true });
      campo?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    });
    if (fragmento === 'convocar') this.convocando = true;
  }

  clavada(): boolean {
    return this.sinGuardar() || !!this.congelado || (!!this.resultado && this.resultado.clavada !== false);
  }

  abrirConvocatoria() {
    this.convocando = true;
    this.resultadoConvocar = null;
    this.convocadoAhora = null;
    afterNextRender(() => this.nombreNuevo()?.nativeElement.focus(), { injector: this.inyector });
  }

  // Desistir pliega el formulario, descarta lo escrito y devuelve el foco al
  // botón que lo despliega, como al renovar la clave. El nombre también: si no,
  // al abrirlo otra vez reaparecería el que se canceló, sin aviso, y volvería a
  // guardarse como borrador. El calendario ya empieza de cero.
  cancelarConvocatoria() {
    this.convocando = false;
    this.nuevoNombre = '';
    this.resultadoConvocar = null;
    this.convocadoAhora = null;
    this.anotarConvocatoria();
    this.enfocarEn('[data-preparar-convocatoria]');
  }

  calendarioConfirmado(): CalendarioComicio | null {
    return this.calendario()?.confirmado() ?? null;
  }

  // El comicio recién convocado, con el que su aviso ofrece entrar en él.
  convocadoAhora: string | null = null;

  // Renovación de la clave, en dos pasos: repartirla de nuevo afecta a toda la
  // casa.
  renovando = false;
  avisoClave = '';
  claveRenovada = false;

  // Pedir, confirmar y desistir se sustituyen entre sí; esto mantiene el foco.
  private readonly enfocarEn = enfocador();

  pedirRenovar() {
    if (!this.cuentaActiva()) return;
    this.renovando = true;
    this.avisoClave = '';
    this.enfocarEn('[data-renovar-si]');
  }

  dejarDeRenovar() {
    this.renovando = false;
    this.enfocarEn('[data-renovar]');
  }

  renovar() {
    const nueva = this.servicio.renovarClave();
    this.renovando = false;
    this.enfocarEn('[data-renovar]');
    this.claveRenovada = !!nueva;
    this.avisoClave = nueva ? 'Clave renovada. La anterior ya no vale: reparte la nueva a quien se incorpore.'
      : this.cuentaActiva() ? noSeGuardo('renovar la clave', 'volvería la de antes')
      : 'Solo el Anfitrión renueva la clave de alta.';
  }

  private clonarAmbito(): Ambito {
    return structuredClone(this.servicio.ambitoDe(this.servicio.comicioActivo()));
  }

  // Las dos maneras de declarar el ámbito, en el carril de las opciones.
  readonly opcionesDeAmbito = [
    { valor: 'todos', rotulo: 'Toda la organización' },
    { valor: 'vinculos', rotulo: 'Solo estos vínculos' }
  ];
  // Si el ámbito abarca toda la casa, solo tienen sentido las excepciones de
  // sacar.
  ambitoTodos() { this.ambito = { ...this.ambito, vinculos: null, incluidos: [] }; this.alCambiar(); }
  ambitoPorVinculos() {
    if (this.ambito.vinculos === null) this.ambito = { ...this.ambito, vinculos: [] };
    this.alCambiar();
  }

  // Lo que el ámbito ofrece: lo cotejado en la casa, lo ya escogido y lo que
  // declaran las altas de la cola.
  vinculosOfrecidos(): string[] {
    return [...new Set([...this.servicio.vinculosDeLaCasa(), ...(this.ambito.vinculos ?? []), ...this.servicio.vinculosEnLaCola()])]
      .sort(ordenLegible);
  }

  // Si ninguna cuenta con ese vínculo está cotejada, según la regla del censo
  // (`cotejada`), que cuenta también la que aún no usó su código: ya está
  // en él. Quien vuelve a la cola tras agotar su código conserva el vínculo
  // cotejado, pero no cuenta.
  sinNadieCotejado(v: string): boolean {
    return !this.servicio.censoDeLaCasa().some(u => cotejada(u.cuenta) && u.vinculo === v);
  }

  alternarVinculo(v: string) {
    const actuales = this.ambito.vinculos ?? [];
    this.ambito = {
      ...this.ambito,
      vinculos: actuales.includes(v) ? actuales.filter(x => x !== v) : [...actuales, v]
    };
    this.alCambiar();
  }

  // Las excepciones vigentes, con su sentido y si su cuenta sigue cotejada: la
  // que agota su código vuelve a la cola, y su excepción sigue firmada. El
  // servicio no la vuelve a juzgar (`motivoSinDeclararAmbito`).
  excepciones(): { nombre: string; dentro: boolean; sinCotejo: boolean }[] {
    const cotejadas = new Set(this.servicio.censoDeLaCasa().filter(u => cotejada(u.cuenta)).map(u => u.nombre));
    return [
      ...this.ambito.incluidos.map(n => ({ nombre: n, dentro: true, sinCotejo: !cotejadas.has(n) })),
      ...this.ambito.excluidos.map(n => ({ nombre: n, dentro: false, sinCotejo: !cotejadas.has(n) }))
    ].sort((a, b) => ordenLegible(a.nombre, b.nombre));
  }

  // Solo se ofrecen como excepción las cuentas cotejadas.
  candidatosExcepcion(): string[] {
    const ya = new Set([...this.ambito.incluidos, ...this.ambito.excluidos]);
    return this.servicio.censoDeLaCasa()
      .filter(u => !ya.has(u.nombre) && cotejada(u.cuenta))
      .map(u => u.nombre).sort(ordenLegible);
  }

  // Si los vínculos escogidos alcanzan ya a la persona del desplegable, con la
  // regla del censo. Con toda la casa están todos, y no hace falta decirlo.
  hoyEnElAmbito(): string {
    const suya = this.servicio.censoDeLaCasa().find(u => u.nombre === this.excepcionPersona);
    if (!suya || this.ambito.vinculos === null) return '';
    return `${suya.nombre} ya está ${perteneceAlAmbito(suya, this.ambito) ? 'dentro' : 'fuera'} por su vínculo, «${suya.vinculo}».`;
  }

  // «Meter» y «Sacar» se van al vaciarse el desplegable, y «Quitar» se lleva su
  // fila: el foco vuelve al desplegable, para seguir con otra excepción.
  anadirExcepcion(dentro: boolean) {
    const n = this.excepcionPersona;
    if (!n) return;
    this.ambito = dentro
      ? { ...this.ambito, incluidos: [...this.ambito.incluidos, n], excluidos: this.ambito.excluidos.filter(x => x !== n) }
      : { ...this.ambito, excluidos: [...this.ambito.excluidos, n], incluidos: this.ambito.incluidos.filter(x => x !== n) };
    this.excepcionPersona = '';
    this.alCambiar();
    this.enfocarEn('[data-excepcion]');
  }

  quitarExcepcion(nombre: string) {
    this.ambito = {
      ...this.ambito,
      incluidos: this.ambito.incluidos.filter(x => x !== nombre),
      excluidos: this.ambito.excluidos.filter(x => x !== nombre)
    };
    this.alCambiar();
    this.enfocarEn('[data-excepcion]');
  }

  censoPrevisto(): number {
    return this.servicio.censoConAmbito(this.ambito);
  }

  // Sin Gestor que coteje, las altas las coteja el Anfitrión: no hay ninguno, o
  // ninguno ha activado aún su cuenta (`gestorQueCoteja`). Con uno, la nota lo
  // nombra en singular.
  readonly gestores = computed(() => this.servicio.reparteDeLaCasa().gestores);
  readonly sinGestor = computed(() => this.servicio.reparteDeLaCasa().gestoresQueCotejan === 0);

  // Las cuentas de los demás que no entran en `censoPrevisto` por estar
  // pendientes de cotejo, y cuántas de ellas entrarán en el ámbito escogido al
  // cotejarse, con la regla del servicio.
  porCotejar(): { total: number; declaran: number } {
    return this.servicio.pendientesConAmbito(this.ambito);
  }

  // Se convoca para toda la casa; el ámbito se declara después. El botón se
  // desactiva según el servicio, salvo por el calendario, cuyo inicio puede
  // vencer mientras se prepara: eso se avisa al pulsar.
  convocable(): boolean {
    const calendario = this.calendarioConfirmado();
    return !!calendario && this.servicio.motivosSinConvocar(this.nuevoNombre, calendario)
      .every(motivo => motivo === 'sin-calendario');
  }

  // Lo que desactiva «Convocar», como `porDesplegar` en Espacios: los motivos
  // del servicio, cada uno en su campo.
  porConvocar(): CampoPorRevisar[] | null {
    if (this.convocable()) return null;
    const calendario = this.calendario()?.pendiente() ?? null;
    const campos = this.servicio.motivosSinConvocar(this.nuevoNombre, this.calendarioConfirmado())
      .map((motivo) => campoSinConvocar(motivo, calendario)).filter((c) => c !== null);
    return campos.length ? campos : null;
  }

  // Apagado sin soltar el foco (`aria-disabled`): pulsarlo con algo por
  // revisar no hace nada.
  convocar() {
    const calendario = this.calendarioConfirmado();
    if (!calendario || !this.convocable()) return;
    const convocado = this.servicio.convocarComicio(this.nuevoNombre, calendario);
    if (convocado !== 'ok') {
      this.resultadoConvocar = { tono: 'text-peligro', texto: porQueNoSeConvoca(convocado) };
      return;
    }
    // El nombre como lo guarda el servicio, que es único en la casa.
    const nombre = enUnaLinea(this.nuevoNombre);
    this.convocadoAhora = this.servicio.comiciosDeLaCasa().find(c => c.nombre === nombre)?.id ?? null;
    this.resultadoConvocar = { tono: 'text-exito',
      texto: `Has convocado «${nombre}». Su Registro se abrirá el ${fechaAnunciada(calendario, 'inicio')} a las 12:00, ${horaDeLaZona(calendario.huso)}.` };
    this.nuevoNombre = '';
    this.convocando = false;
    this.anotarConvocatoria();
    this.enfocarEn('[data-preparar-convocatoria]');
  }

  // Entrar en el comicio recién convocado, desde su aviso, para declarar su
  // ámbito: la sesión cambia a él, y la pantalla, que es la misma, rehace su
  // formulario con el nuevo, como al abrirla, y baja a su ámbito. Lo que
  // quedara sin guardar del otro sigue en su borrador, que es de cada comicio.
  entrarEnElConvocado(id: string) {
    if (!this.servicio.entrarEnComicio(id)) return;
    this.convocadoAhora = null;
    this.resultadoConvocar = null;
    this.ponerLoGuardado();
    this.resultado = null;
    this.congelado = '';
    this.abiertos = this.sigueAbierto();
    this.recuperado = this.recuperar();
    afterNextRender(() => {
      const ambito = this.raiz.querySelector<HTMLElement>('#ambito');
      if (ambito) llevarASeccion(ambito);
    }, { injector: this.inyector });
  }
  private readonly raiz: HTMLElement = inject(ElementRef).nativeElement;

  // Lo que ya no se ajusta lo decide el servicio, cifra a cifra y con su
  // porqué (`cifrasComprometidas`): la extensión, abierta la sala de
  // publicación, y la ratio y el umbral, abierta la Votación. Se pinta con la
  // fase de la pantalla, que solo cambia con el latido; guardar lo vuelve a
  // mirar con la del reloj.
  bloqueadoCaracteres(): boolean { return this.servicio.cifrasComprometidas().caracteres; }
  bloqueadoVotos(): boolean { return this.servicio.cifrasComprometidas().votos; }
  bloqueadoUmbral(): boolean { return this.servicio.cifrasComprometidas().umbral; }

  // El ámbito se declara hasta la Publicación (`ambitoDeclarable`).
  declarable(): boolean {
    const fase = this.servicio.fase();
    return fase !== null && ambitoDeclarable(fase);
  }

  // Lo que votará cada persona con la ratio escrita, y cuántas contribuciones
  // harían falta para alcanzarla. Lo calcula el servicio, solo con una cifra
  // entera mayor que cero: vacía, con decimales, cero o negativa, no hay cuenta
  // válida.
  ratioEscrita(): boolean {
    const ratio = this.propuesta.votosPorParticipante;
    return esCifraEntera(ratio) && ratio > 0;
  }
  // Concluido el comicio, el techo con que acabó y las contribuciones de que
  // salía (`techoAlCerrar`): uno solo, aunque un olvido lo bajara a mitad de la
  // Votación.
  techoReal(): number { return this.servicio.techoAlCerrar()?.techo ?? this.servicio.techoConRatio(this.propuesta.votosPorParticipante); }
  contribucionesDelTecho(): number { return this.servicio.techoAlCerrar()?.vigentes ?? this.servicio.contribucionesVivas(); }
  contribucionesNecesarias(): number { return contribucionesParaRatio(this.propuesta.votosPorParticipante); }
  readonly tiempoDeVotar = tiempoDeVotar;

  // Una cifra escrita con decimales: el campo la señala con su porqué.
  conDecimales(valor: unknown): boolean { return Number.isFinite(valor) && !esCifraEntera(valor); }

  // Con la Votación cerrada, la ratio se cuenta en pasado.
  concluido(): boolean { return this.servicio.fase() === 'Clasificación'; }

  // Con la ratio comprometida y el techo en cero, el comicio no se vota. En la
  // Votación se dice con el porqué del Inicio; concluido, en pasado. Si se
  // abrió con techo y lo dejó en cero un olvido, alguien pudo votar antes: no
  // se dice que no llegara a votarse.
  sinVotacion(): string {
    const n = this.contribucionesDelTecho();
    return avisoSinVotacion(this.servicio)
      ?? `${this.servicio.techoAlCerrar()?.limite ? (n ? 'Con' : 'Sin') : `Este comicio no llegó a votarse: ${n ? 'con' : 'sin'}`} ${n === 0 ? 'ninguna contribución vigente' : n === 1 ? 'una sola contribución vigente' : n + ' contribuciones vigentes'}, el techo de votos quedó en cero.`;
  }

  // El ámbito congelado, con sus excepciones: también ellas deciden el censo.
  readonly ambitoCongelado = computed(() => {
    const ambito = this.servicio.ambitoDe(this.servicio.comicioActivo());
    return describeAmbito(ambito) + describeExcepciones(ambito);
  });

  readonly marco = this.servicio.marco;

  alCambiar() {
    this.resultado = null;
    this.congelado = '';
    // Como en el formulario del marco: sin cambios ya no queda nada recuperado.
    if (!this.sinGuardar()) this.recuperado = false;
    this.anotar();
  }

  // El contenido del formulario, con la forma de su borrador.
  private formulario(): FormularioDelComicio {
    return {
      comicio: this.comicio,
      enunciado: this.enunciado,
      votosPorParticipante: this.propuesta.votosPorParticipante,
      maxCaracteres: this.propuesta.maxCaracteres,
      umbralParticipacion: this.propuesta.umbralParticipacion,
      ambito: this.ambito
    };
  }

  // Si el formulario difiere de lo guardado, sin contar los espacios del nombre
  // y del enunciado, que se eliminan al guardar, ni lo que del ámbito no cuenta
  // el servicio al declararlo (`mismoAmbito`): el orden de vínculos y
  // excepciones, los huecos y las repeticiones.
  sinGuardar(): boolean {
    const formulario = this.formulario();
    const huella = (f: Omit<FormularioDelComicio, 'ambito'>) =>
      JSON.stringify([enUnaLinea(f.comicio), enUnaLinea(f.enunciado), f.votosPorParticipante, f.maxCaracteres, f.umbralParticipacion]);
    return !mismoAmbito(formulario.ambito, this.clonarAmbito()) || huella(formulario) !== huella({
      comicio: this.servicio.nombreDelComicio(),
      enunciado: this.servicio.enunciadoDelComicio(),
      ...this.servicio.config()
    });
  }

  private anotar() {
    this.servicio.guardarBorradorDeFormulario('comicio', this.sinGuardar() ? this.formulario() : null);
  }

  private recuperar(): boolean {
    const b = leerFormularioDelComicio(this.servicio.borradorDeFormulario('comicio'));
    if (!b) return false;
    this.comicio = b.comicio;
    // El enunciado fijado, la extensión, la ratio y el umbral comprometidos y el
    // ámbito congelado no se recuperan, porque ya no se pueden cambiar, y se
    // dice, como si la fase avanzara con la pantalla abierta (`congelar`). Las
    // cifras se restauran tal como las deja `ngModel`, también vacías.
    const abiertos = this.sigueAbierto();
    const perdido = this.loQueYaNoSeGuarda(b, AJUSTES.filter(a => !abiertos[a]));
    if (perdido.length) this.congelado = `La fase ha avanzado desde que dejaste estos cambios a medias: ${enumeracion(perdido)}. Lo que habías cambiado ahí ya no se guardará.`;
    if (this.servicio.enunciadoFijable()) this.enunciado = b.enunciado;
    if (!this.bloqueadoVotos()) this.propuesta.votosPorParticipante = b.votosPorParticipante as number;
    if (!this.bloqueadoCaracteres()) this.propuesta.maxCaracteres = b.maxCaracteres as number;
    if (!this.bloqueadoUmbral()) this.propuesta.umbralParticipacion = b.umbralParticipacion as number;
    if (this.declarable()) this.ambito = b.ambito;
    this.anotar();
    return this.sinGuardar();
  }

  private ponerLoGuardado() {
    this.comicio = this.servicio.nombreDelComicio();
    this.enunciado = this.servicio.enunciadoDelComicio();
    this.propuesta = { ...this.servicio.config() };
    this.ambito = this.clonarAmbito();
    this.excepcionPersona = '';
  }

  // Descarta los cambios pendientes. El aviso desaparece con su botón y el foco
  // pasa al primer campo.
  volverALoGuardado() {
    this.ponerLoGuardado();
    this.recuperado = false;
    this.alCambiar();
    this.enfocarEn('#nombre-del-comicio');
  }

  parametrosValidos(): boolean { return this.servicio.configGuardable(this.propuesta); }
  // La cifra que se está escribiendo. Puede estar a medias, así que su error
  // espera a que se salga del campo, como en el marco del servicio. Mientras,
  // la barra la nombra entre lo que falta, sin rojo (`porRevisar`).
  readonly escribiendo = signal<'votos' | 'caracteres' | 'umbral' | null>(null);
  // Qué cifras se salen del marco, para señalarlo en cada campo. Lo dice el
  // servicio; lo comprometido no se comprueba porque ya no se puede cambiar.
  fuera(cifra: 'votos' | 'caracteres' | 'umbral'): boolean {
    return this.servicio.cifrasNoGuardables(this.propuesta)[cifra] && this.escribiendo() !== cifra;
  }

  // Si se puede guardar todo: las cifras, dentro del marco, y el nombre, el
  // enunciado y el ámbito, con los motivos del servicio. Se mira antes, para no
  // dejar el formulario a medias.
  esValida(): boolean {
    return !this.servicio.motivoSinRenombrarComicio(this.comicio) && !this.servicio.motivoSinEnunciarComicio(this.enunciado)
      && this.ambitoValido() && !this.excepcionSinDecidir() && this.parametrosValidos();
  }

  // Lo que desactiva el botón, campo a campo, para indicarlo en la barra como lo
  // pide `app-por-revisar`, en el orden de la pantalla. Son las condiciones de
  // `esValida`; la cuenta sin activar la indica la barra aparte.
  porRevisar(): CampoPorRevisar[] | null {
    const campos: CampoPorRevisar[] = [];
    const nombre = this.servicio.motivoSinRenombrarComicio(this.comicio);
    if (nombre === 'sin-nombre' || nombre === 'nombre-largo' || nombre === 'nombre-repetido') {
      campos.push({ rotulo: 'el nombre', campo: '#nombre-del-comicio', falta: nombre === 'sin-nombre' });
    }
    if (this.servicio.motivoSinEnunciarComicio(this.enunciado) === 'enunciado-largo') {
      campos.push({ rotulo: 'el enunciado', campo: '#enunciado-del-comicio' });
    }
    const fuera = this.servicio.cifrasNoGuardables(this.propuesta), escribiendo = this.escribiendo();
    if (fuera.votos) campos.push({ rotulo: 'la ratio', campo: '#votos-por-participante', falta: escribiendo === 'votos' });
    if (fuera.caracteres) campos.push({ rotulo: 'la extensión', campo: '#maximo-de-caracteres', falta: escribiendo === 'caracteres' });
    if (fuera.umbral) campos.push({ rotulo: 'el umbral', campo: '#umbral-de-participacion', falta: escribiendo === 'umbral' });
    // Sin ningún vínculo escogido, falta uno, sin rojo: no está mal, se está
    // escogiendo. Lleva al primero; si la casa no tiene vínculos, a «Toda la
    // organización».
    if (!this.ambitoValido()) {
      campos.push({ rotulo: 'un vínculo', campo: this.vinculosOfrecidos().length ? '[data-vinculos] button' : '[data-ambito] input', falta: true });
    }
    if (this.excepcionSinDecidir()) {
      campos.push({ rotulo: `${this.ambito.vinculos === null ? 'sacar' : 'meter o sacar'} a ${this.excepcionPersona}`, campo: '[data-excepcion]', falta: true });
    }
    return campos.length ? campos : null;
  }

  // Alguien elegido entre las excepciones, sin meterlo ni sacarlo: si se
  // guardara así, la excepción no quedaría, y nada lo diría.
  private excepcionSinDecidir(): boolean { return this.declarable() && !!this.excepcionPersona; }

  readonly cuentaActiva = this.servicio.miCuentaActivada;

  // «Solo estos vínculos» sin ninguno escogido deja el comicio sin nadie, y el
  // ámbito se congela al abrirse la Publicación. El servicio lo rechaza con la
  // misma regla (`ambitoSinNadie`); aquí se desactiva el botón.
  ambitoValido(): boolean {
    // Congelado el ámbito, no se declara: lo que diga la copia de trabajo no
    // estorba.
    return !this.declarable() || !ambitoSinNadie(this.ambito);
  }

  // Si guardar cambiaría a quién concierne el comicio.
  ambitoPorGuardar(): boolean {
    return this.declarable() && this.ambitoValido() && !mismoAmbito(this.ambito, this.clonarAmbito());
  }

  // Cada intento rehace el resultado en la barra, que así se vuelve a oír.
  intentos = 0;

  // El segundo clic de un doble clic no guarda otra vez: diría «Nada que
  // guardar» con el acta recién firmada.
  alGuardar(evento?: Event) {
    if (!this.esValida() || segundoClic(evento)) return;
    this.intentos++;
    // Sin cambios, el servicio no guarda ni firma nada, y la barra no lo da por
    // guardado. El botón sigue activo para que el foco no se pierda al guardar.
    if (!this.sinGuardar()) {
      this.resultado = { tipo: 'nada', clavada: this.clavada(), texto: 'Nada que guardar: el comicio ya estaba así, y no se firma ninguna acta.' };
      return;
    }
    // Cada paso se guarda o no se hace. Si falla el guardado, lo que falta se
    // queda escrito en el formulario y en su borrador: al volver a guardar, lo
    // ya guardado no cambia nada, y se hace lo que faltaba. Queda a medias solo
    // si algún paso de antes cambió algo.
    const loGuardado = () => JSON.stringify([this.servicio.config(), this.servicio.nombreDelComicio(), this.servicio.enunciadoDelComicio()]);
    const antes = loGuardado();
    const sinGuardarse = (): Guardado => loGuardado() === antes
      ? { tipo: 'error', texto: noSeGuardo('guardar la configuración', 'no estaría', 'Lo escrito se conserva.') }
      : { tipo: 'parcial', texto: 'Comicio guardado a medias: este navegador no deja guardar, y el nombre, el enunciado o el ámbito no estarían al recargar. Lo escrito se conserva: vuelve a guardar cuando se pueda.' };
    // El servicio fija lo que no se ajusta (`configPropuesta`) y puede rechazar
    // el guardado: la validación de esta pantalla solo orienta.
    const configurado = this.servicio.configurarComicio(this.propuesta);
    if (configurado !== 'ok') {
      this.resultado = configurado === 'sin-guardar' ? sinGuardarse()
        : { tipo: 'error', texto: configurado === 'sin-alcance' ? `No se ha guardado: ${porQueNoAdministra(configurado)}`
          : 'No se ha guardado: la configuración no cabe en el marco del servicio.' };
      return;
    }
    // El nombre, el enunciado y el ámbito se guardan después, para que un
    // rechazo no deje el comicio guardado a medias.
    const renombrado = this.servicio.renombrarComicio(this.comicio);
    if (renombrado === 'sin-guardar') { this.resultado = sinGuardarse(); return; }
    if (renombrado !== 'ok') this.comicio = this.servicio.nombreDelComicio();
    // El enunciado, solo mientras se puede fijar: después, el campo no se edita.
    let enunciado: 'ok' | MotivoSinEnunciar = 'ok';
    if (this.servicio.enunciadoFijable()) {
      const fijado = this.servicio.enunciarComicio(this.enunciado);
      if (fijado === 'sin-guardar') { this.resultado = sinGuardarse(); return; }
      enunciado = fijado;
      if (fijado !== 'ok') this.enunciado = this.servicio.enunciadoDelComicio();
    }
    // El ámbito puede rechazarse por separado, y se avisa: `esValida` y el
    // desplegable de las excepciones lo impiden, pero no conviene depender de
    // ello.
    let ambitoOk = true;
    if (this.servicio.ambitoDeclarable(this.servicio.comicioActivo())) {
      const declarado = this.servicio.declararAmbito(this.servicio.comicioActivo(), this.ambito);
      if (declarado === 'sin-guardar') { this.resultado = sinGuardarse(); return; }
      ambitoOk = declarado === 'ok';
      if (!ambitoOk) this.ambito = this.clonarAmbito();
    }
    // El servicio restaura lo comprometido, así que el formulario se
    // recarga con lo guardado y se descartan los cambios pendientes.
    this.propuesta = { ...this.servicio.config() };
    this.recuperado = false;
    this.servicio.guardarBorradorDeFormulario('comicio', null);
    this.resultado = !ambitoOk
      ? { tipo: 'parcial', texto: 'Comicio guardado, pero el ámbito no: el servicio lo ha rechazado y queda el que había. Revisa a quién concierne.' }
      : renombrado !== 'ok'
        ? { tipo: 'parcial', texto: `Comicio guardado, pero el nombre no: ${porQueNoSeRenombra(renombrado, 'otro comicio de esta casa, o lleva uno tan parecido que sus archivos se llamarían igual')}` }
        : enunciado !== 'ok'
          ? { tipo: 'parcial', texto: `Comicio guardado, pero el enunciado no: ${porQueNoSeEnuncia(enunciado)}` }
          : { tipo: 'guardado', texto: 'Comicio guardado. Los cambios valen desde ahora.' };
  }

  // Nombres repetidos: otra casa con el mismo nombre, u otro comicio de esta
  // casa, para este y para el que se convoca.
  nombreDeOtra(): string { return this.servicio.casaConEseNombre(this.nombre, this.servicio.casaActiva()); }
  // Y los del propio servicio, que ninguna casa toma.
  nombreDelServicio(): boolean { return nombreDeCasaReservado(this.nombre); }
  // Lo que dice debajo del nombre de la casa, en su orden: con qué otra se
  // confunde, o que es del servicio; cuánto le queda, cerca del tope, y, si se
  // dejó a medias, que sigue sin renombrar.
  descripcionDeLaCasa(): string | null {
    return [this.nombreDeOtra() ? 'nombre-de-otra' : this.nombreDelServicio() && 'nombre-del-servicio',
      cercaDelTope(this.nombre, LARGO_DE_UN_NOMBRE) && 'nombre-de-la-casa-largo',
      this.casaRecuperada && 'casa-a-medias'].filter(Boolean).join(' ') || null;
  }
  comicioDeOtro(): string { return this.servicio.comicioConEseNombre(this.comicio, this.servicio.comicioActivo()); }
  // Lo que dice el campo del enunciado: qué es y hasta cuándo se fija, o que
  // ya quedó fijado, con él o sin él.
  notaDelEnunciado(): string {
    if (this.servicio.enunciadoFijable()) return 'Opcional: una pregunta abierta y concreta, la que leen quien contribuye y quien compara, como «¿Qué mejorarías de las fiestas?». Se fija al abrirse la Publicación.';
    return this.servicio.enunciadoDelComicio()
      ? 'Fijado: la Publicación ya se abrió, y las contribuciones le responden.'
      : 'Sin enunciado: la Publicación se abrió con el tema libre.';
  }
  convocadoYa(): string { return this.servicio.comicioConEseNombre(this.nuevoNombre); }

  // Con qué se confunde: el mismo nombre, tras `yaSeLlama`, o uno que solo
  // cambia en lo que el nombre de sus archivos no lleva («Asamblea-general»,
  // «🎉»).
  seConfundeCon(otro: string, nombre: string, yaSeLlama: string): string {
    return comoNombre(otro) === comoNombre(nombre)
      ? `${yaSeLlama} «${otro}».`
      : `Sus archivos se llamarían igual que los de «${otro}», otro comicio de esta casa, porque el nombre de un archivo solo lleva letras y cifras.`;
  }

  // Renombrar la casa es un acto aparte del formulario: afecta a todos sus
  // comicios y ocurre al pulsar. Lo que apaga el botón, como `porRevisar`: el
  // servicio dice si el nombre falta o no vale. Con el botón apagado, pulsarlo
  // o Intro en el campo no hacen nada.
  porRenombrar(): CampoPorRevisar[] | null {
    const motivo = this.servicio.motivoSinRenombrarCasa(this.nombre);
    return motivo ? [{ rotulo: 'el nombre', campo: '#nombre-de-la-casa', falta: motivo === 'sin-nombre' }] : null;
  }

  renombrarCasa() {
    if (this.porRenombrar()) return;
    // Con el nombre de hoy, el servicio no guarda ni firma nada, y se dice,
    // como al guardar el comicio sin cambios.
    if (enUnaLinea(this.nombre) === this.servicio.nombreDeLaCasa()) {
      this.resultadoCasa = { tono: 'text-texto-suave', texto: 'Nada que renombrar: la organización ya se llama así, y no se firma ninguna acta.' };
      return;
    }
    // Si falla el guardado, el nombre escrito sigue en su borrador.
    const renombrada = this.servicio.renombrarCasa(this.nombre);
    if (renombrada === 'ok') {
      this.resultadoCasa = { tono: 'text-exito', texto: 'Organización renombrada en todos sus comicios.' };
      this.anotarCasa(this.nombre);
    } else {
      this.resultadoCasa = { tono: 'text-peligro', texto: renombrada === 'sin-guardar' ? noSeGuardo('renombrar la casa', 'seguiría con su nombre')
        : `No se ha renombrado: ${porQueNoSeRenombra(renombrada, 'otra casa')}` };
    }
  }

  // El nombre escrito y sin renombrar, para no perderlo al salir o recargar. Si
  // coincide con el que tiene, no queda nada a medias.
  anotarCasa(nombre: string) {
    const aMedias = enUnaLinea(nombre) !== this.servicio.nombreDeLaCasa();
    this.servicio.guardarBorradorDeFormulario('casa', aMedias ? nombre : null);
    if (!aMedias) this.casaRecuperada = false;
  }

  volverAlNombreDeLaCasa() {
    this.nombre = this.servicio.nombreDeLaCasa();
    this.anotarCasa(this.nombre);
    this.enfocarEn('#nombre-de-la-casa');
  }

  readonly estadoDeFase = estadoDeFase;
}

// Los motivos de rechazo del servicio, redactados. La pantalla evita casi
// todos al escribir; los demás llegan con el tiempo, como un inicio vencido.
function porQueNoAdministra(motivo: MotivoSinAdministrar): string {
  return motivo === 'sin-activar'
    ? 'antes tienes que activar tu cuenta con tu código personal.'
    : 'lo hace el Anfitrión de la casa.';
}

function porQueNoSeEnuncia(motivo: MotivoSinEnunciar): string {
  switch (motivo) {
    case 'sin-alcance':
    case 'sin-activar': return porQueNoAdministra(motivo);
    case 'enunciado-fijado': return 'quedó fijado al abrirse la Publicación, y las contribuciones ya le responden.';
    case 'enunciado-largo': return `no puede pasar de ${LARGO_DE_UN_ENUNCIADO} caracteres.`;
  }
}

function porQueNoSeRenombra(motivo: MotivoSinRenombrarCasa, quien: string): string {
  switch (motivo) {
    case 'sin-alcance':
    case 'sin-activar': return porQueNoAdministra(motivo);
    case 'sin-nombre': return 'el nombre no puede quedar vacío.';
    case 'nombre-largo': return `el nombre no puede pasar de ${LARGO_DE_UN_NOMBRE} caracteres.`;
    case 'nombre-repetido': return `ya lo lleva ${quien}. Elige otro.`;
    case 'nombre-reservado': return NOMBRE_DEL_SERVICIO;
  }
}

// El campo que explica cada motivo. Uno nuevo no compila hasta tener el suyo.
function campoSinConvocar(motivo: MotivoSinConvocar, calendario: CampoPorRevisar | null): CampoPorRevisar | null {
  switch (motivo) {
    case 'sin-nombre': case 'nombre-largo': case 'nombre-repetido':
      return { rotulo: 'el nombre', campo: '#nombre-del-nuevo-comicio', falta: motivo === 'sin-nombre' };
    case 'sin-calendario': case 'calendario-lejano':
      return calendario;
    // La cuenta sin activar la dice la plantilla.
    case 'sin-alcance': case 'sin-activar':
      return null;
  }
}

function porQueNoSeConvoca(motivo: MotivoSinConvocar | 'sin-guardar'): string {
  switch (motivo) {
    case 'sin-alcance':
    case 'sin-activar': return `No se ha convocado: ${porQueNoAdministra(motivo)}`;
    case 'sin-nombre': return 'No se ha convocado: falta su nombre.';
    case 'nombre-largo': return `No se ha convocado: su nombre pasa de ${LARGO_DE_UN_NOMBRE} caracteres.`;
    case 'nombre-repetido': return 'No se ha convocado: esta casa ya tiene un comicio con ese nombre, o con uno tan parecido que sus archivos se llamarían igual. Elige otro.';
    case 'sin-calendario': return `No se ha convocado: ${INICIO_PASADO}`;
    case 'calendario-lejano': return `No se ha convocado: ${inicioLejano(INICIOS_CONVOCABLES)}`;
    case 'sin-guardar': return noSeGuardo('convocar el comicio', 'no existiría');
  }
}
