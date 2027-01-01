import { Component, computed, effect, inject, signal, untracked, OnInit, OnDestroy, afterNextRender, ElementRef, Injector } from '@angular/core';
import { RecuadroComponent } from './ui/recuadro.component';
import { ChapaDirective, EstadoDeChapa } from './ui/chapa.directive';
import { FichaDirective } from './ui/ficha.directive';
import { BotonDirective } from './ui/boton.directive';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PolivozService } from '../services/polivoz.service';
import type { MotivoSinPublicar } from '../services/firma';
import { puntuacion, salNueva } from '../services/nucleo';
import { conMillares } from '../services/cifras';
import { comoNombre } from '../services/comicios';
import { ESPERA_DE_LA_FIRMA_EN_LETRA, MINIMO_DE_UNA_CONTRIBUCION, antesDe, esSuFirma, textoAlFirmar, tituloDelOlvido, DIAS_DE_OLVIDO } from '../services/reglas';
import { FIRMA_QUE_NO_CABE, avisoFueraDelCenso, avisoSinClasificacion, avisoSinVotacion } from './ui/avisos';
import { caracteresDe } from '../services/texto';
import { BarraConfirmarComponent } from './ui/barra-confirmar.component';
import { componiendo } from './ui/atajo';
import { PieComponent } from './ui/pie.component';
import { EncabezadoComponent } from './ui/encabezado.component';
import { CartelComponent } from './ui/cartel.component';
import { IconoComponent } from './ui/icono.component';
import { ActivarCuentaComponent, trasActivarse } from './ui/activar-cuenta.component';
import { escapesDeUnaPista } from './ui/pistas';
import { enfocador } from './ui/foco';
import { CopiarComponent } from './ui/copiar.component';
import { CENSO_FIABLE, TRANSPARENCIA_SIN_COTEJO, noSeGuardo, rotuloDeReferentes, rotuloDeVotar } from './ui/rotulos';
import { Armazon } from './ui/armazon';
import { esperaDeLaSala } from './ui/espera';
import { DosDecimalesPipe } from './ui/dos-decimales.pipe';
import { CuentaDelLargoComponent } from './ui/cuenta-del-largo.component';
import { PorRevisarComponent, CampoPorRevisar } from './ui/por-revisar.component';

// La sala de publicación: cada cual escribe su contribución, una sola, y la
// firma con su nombre, cumplida la espera. Las reglas, en `firma.ts`.
@Component({
  selector: 'app-publicacion',
  host: { '(document:pointerdown)': 'alPulsarFuera($event)', '(document:pointerup)': 'alPulsarFuera($event)', '(document:keydown.escape)': 'alPulsarEscape($event)' },
  imports: [RecuadroComponent, ChapaDirective, FichaDirective, BotonDirective, DosDecimalesPipe, NgTemplateOutlet, FormsModule, RouterLink, BarraConfirmarComponent, PieComponent, EncabezadoComponent, CartelComponent, IconoComponent, ActivarCuentaComponent, CopiarComponent, PorRevisarComponent, CuentaDelLargoComponent],
  template: `
    <div class="pantalla">
      <!-- Alineada arriba, como la sala de votación, para que el título no se
           mueva según la altura del contenido. -->
      <main class="flex-grow marco pt-3 pb-8 sm:py-10 baja:pt-3 baja:pb-4">
        <div class="w-full">
          <app-encabezado class="mb-4 sm:mb-6 baja:mb-3" compacto [miga]="{ rotulo: servicio.nombreDelComicio() }" titulo="Sala de publicación" />

          <!-- Mientras aún se pueda publicar, la cuenta sin activar se activa
               aquí, como en la sala de votación, sin desplazar la caja de
               texto. Con la publicación cerrada, activarla no abriría nada; en
               sus últimos cinco minutos, solo la votación, y la tarjeta lo
               dice («activarPara»). -->
          @if (publicarAunCabe() && (servicio.motivoSinParticipar() === 'sin-verificar' || recienVerificada())) {
            <app-activar-cuenta [proposito]="activarPara().proposito" [porQue]="activarPara().porQue" (verificada)="alVerificarse()" />
          }

          @switch (vista()) {
            @case ('fuera-del-censo') {
              <!-- La cuenta es de la casa y el censo, de cada comicio: quien no
                   está en el censo no firma, y la sala lo dice en lugar de
                   mostrar un formulario que se rechazaría. -->
              <app-cartel titulo="Este comicio no te incluye">
                <app-icono icono nombre="usuario" />
                {{ fueraDelCenso() }}
              </app-cartel>
              <!-- Si al corregirle el vínculo deja de estar en el censo, la
                   caja se cierra con lo escrito dentro. -->
              <ng-container *ngTemplateOutlet="loSinFirmar" />
            }
            @case ('sin-verificar') {
              <!-- Sin cuenta activada no hay sala: lo resuelve la tarjeta de
                   arriba. -->
            }
            @case ('antes') {
              <!-- Cualquier fase anterior a la Publicación. En la rama de «sala
                   cerrada», la Verificación daría por vencida una fecha futura. -->
              <app-cartel titulo="La publicación aún no se ha abierto">
                <app-icono icono nombre="reloj" />
                Se abrirá el {{ servicio.momentoDelHito('inicioPublicacion') }}, y se cerrará el {{ servicio.momentoDelHito('finPublicacion', true) }}: en ese plazo, podrás firmar tu contribución.
              </app-cartel>
            }
            @case ('cerrada') {
              @if (servicio.miContribucion(); as mia) {
                <section aria-labelledby="tu-contribucion" class="filete max-w-lectura">
                  <div class="flex items-center justify-between gap-3 mb-4 flex-wrap">
                    <h2 id="tu-contribucion" class="epigrafe">Tu contribución</h2>
                    <!-- La chapa pasa bajo el número si no caben juntos,
                         para no salirse de la página con la letra grande. El
                         margen negativo deja el epígrafe a 1 rem del filete,
                         como los demás, aunque la chapa sea más alta. -->
                    <div class="-my-1 flex flex-wrap items-center gap-2">
                      <!-- El rótulo del número va en texto oculto y no en
                           «aria-label», que los lectores de pantalla ignoran en
                           un span sin rol. -->
                      <span tabindex="0" zvFicha="contribucion" propia class="pista diana" data-pista="Número público"><span class="sr-only">Número público: </span>{{ mia.id }}</span>
                      @if (estado(); as e) {
                      <span [zvChapa]="e.estado">{{ e.rotulo }}</span>
                      }
                    </div>
                  </div>

                  <figure>
                    <blockquote class="font-serif text-contribucion text-texto">«{{ mia.texto }}»</blockquote>
                    <figcaption class="mt-3 text-pequeno text-texto-suave">Firma: <span class="firma text-texto">{{ mia.firmante }}</span></figcaption>
                  </figure>

                  @if (servicio.resultadosPublicos()) {
                    <!-- Si las cifras no caben, se parten entre una y otra,
                         tras su punto, que va dentro de su caja para no abrir
                         renglón; y si una no cabe ni sola, entre sus palabras.
                         El espacio de detrás va explícito (&ngsp;): Angular
                         quita el que va solo entre dos elementos. -->
                    <p class="mt-4 text-pequeno text-texto-suave tabular-nums">
                      <span class="inline-block max-w-full"><span class="font-semibold text-texto">{{ mia.aFavor }}</span> a favor&nbsp;·</span>&ngsp;
                      <span class="inline-block max-w-full"><span class="font-semibold text-texto">{{ mia.enContra }}</span> en contra&nbsp;·</span>&ngsp;
                      <span class="inline-block max-w-full"><span class="font-semibold text-texto">{{ puntuacion(mia.aFavor, mia.enContra) | dosDecimales }}</span> de puntuación&nbsp;·</span>&ngsp;
                      <span class="inline-block max-w-full">puesto <span class="font-semibold text-texto">{{ servicio.miPuesto()?.puesto }}</span> de {{ servicio.miPuesto()?.de }}</span>
                    </p>

                    <!-- Si está entre los Referentes, para que quien queda fuera
                         no la busque en vano. -->
                    <p class="mt-4 text-pequeno text-texto">
                      La votación se cerró, y la clasificación solo cambia si alguien ejerce el derecho al olvido.
                      En Referentes se publica el primer cuarto, {{ servicio.referentes().length }} de {{ servicio.clasificacion().length }}, y la tuya {{ esReferente() ? 'está' : 'no está' }} en él.
                      <!-- Enlace al libro filtrado por su número, para ver
                           contra quién ganó y perdió; si el sorteo no la sacó
                           nunca, no hay duelos que enlazar. -->
                      @if ((mia.vistas ?? 0) > 0) {
                        {{ mia.vistas === 1 ? 'El duelo en que salió está' : 'Los duelos en que salió están, uno a uno,' }} en el <a routerLink="/auditoria" [queryParams]="{ duelos: mia.id }" fragment="comparaciones" data-sus-duelos class="enlace font-semibold">libro de Comparaciones</a>.
                      } @else if (servicio.libroComparaciones().anonimizadas) {
                        <!-- Una fila anulada ya no nombra a sus contendientes:
                             no se afirma que el sorteo no la propusiera. -->
                        <span data-sin-duelos>No queda ningún voto sobre ella: o el sorteo no la sacó en ningún duelo, o quien la juzgó ejerció después su derecho al olvido, y esos votos se anularon.</span>
                      } @else if (servicio.techoAlCerrar()?.limite && servicio.bloqueSorteo().emitidos === servicio.actividadPropia().votosDados) {
                        <!-- Se pudo votar y no lo hizo nadie más: no es que el
                             sorteo la dejara fuera. Sin ningún voto, dice lo
                             que Referentes. -->
                        <span data-sin-duelos>Nadie votó {{ servicio.bloqueSorteo().emitidos ? 'sobre ella: solo votaste tú, y la tuya no entra en tu propio sorteo' : 'en este comicio' }}.</span>
                      } @else {
                        <span data-sin-duelos>Nadie votó sobre ella: {{ servicio.techoAlCerrar()?.limite === 0 ? 'este comicio no llegó a votarse' : 'el sorteo no la sacó en ningún duelo' }}.</span>
                      }
                    </p>
                    <ng-container *ngTemplateOutlet="olvido" />
                  } @else {
                    <!-- Sin resultados públicos hay dos casos: antes del cierre
                         aún no se publican; caducados, ya no. -->
                    <div class="mt-4 flex gap-2">
                      <app-icono nombre="candado" [tamano]="16" clase="mt-0.5 shrink-0 text-texto-suave" />
                      @if (servicio.documentosCaducados()) {
                        <p class="text-pequeno text-texto">Los votos recibidos y el puesto se publicaron con la clasificación, el {{ servicio.momentoDelHito('finVotacion') }}, y ya no se publican: se cumplieron sus {{ DIAS_DE_OLVIDO }} días.</p>
                      } @else if (noLlegaAVotarse()) {
                        <!-- Como la sala de votación: sin votación no hay
                             resultado parcial que esconder. -->
                        <p class="text-pequeno text-texto">El puesto se publicará con la clasificación, el {{ servicio.momentoDelHito('finVotacion') }}, sin votos: este comicio no llega a votarse.</p>
                      } @else {
                        <p class="text-pequeno text-texto">Los votos recibidos y el puesto se publicarán con la clasificación, el {{ servicio.momentoDelHito('finVotacion') }}. Nadie, tampoco tú, los conoce antes: así, ningún resultado parcial condiciona el voto.</p>
                      }
                    </div>

                    <p class="mt-4 text-pequeno text-texto">
                      La lista de contribuciones está congelada.
                      @if (sinVotacion(); as razon) { {{ razon }} } @else if (fase() === 'Votación') { La votación sigue abierta hasta el {{ servicio.momentoDelHito('finVotacion') }}. }
                    </p>
                    <ng-container *ngTemplateOutlet="olvido" />
                  }

                  <!-- En la Votación, junto al acto, Transparencia queda como
                       salida. No se le pide un documento: abre por el último
                       publicado. -->
                  <div class="mt-6 flex flex-wrap gap-3">
                    @if (servicio.actoPendiente() === 'juzgar') {
                      <a routerLink="/votar" zvBoton>{{ rotuloDeVotar(servicio.actividadPropia().votosDados) }}</a>
                    }
                    @if (fase() === 'Clasificación') {
                      <a routerLink="/auditoria" fragment="referentes" zvBoton>{{ rotuloDeReferentes(servicio.documentosCaducados()) }}</a>
                    } @else {
                      <a routerLink="/auditoria" zvBoton="secundario">Transparencia del comicio</a>
                    }
                  </div>
                </section>
              } @else {
                <app-cartel titulo="La publicación se cerró">
                  <app-icono icono nombre="contribucion" />
                  <!-- Congelada no es publicada: la lista no se muestra hasta
                       que se cierra la votación, y tras el olvido se retira. -->
                  El plazo venció el {{ servicio.momentoDelHito('finPublicacion') }}, y la lista de contribuciones quedó congelada.
                  <!-- Sin contribuciones que ordenar, o con menos de tres, se
                       dice como en la sala de votación. -->
                  @if (sinClasificacion(); as razon) {
                    {{ razon }}
                  } @else if (sinVotacion(); as razon) {
                    {{ razon }}
                  } @else if (servicio.resultadosPublicos() && transparencia()) {
                    Puedes consultarla en <a routerLink="/auditoria" fragment="contribuciones" class="enlace font-semibold">Contribuciones</a>.
                  } @else if (servicio.resultadosPublicos()) {
                    <!-- Sin cotejo no se lee: no se enlaza, pero se dice. -->
                    {{ TRANSPARENCIA_SIN_COTEJO }}.
                  } @else if (servicio.documentosCaducados()) {
                    {{ tituloDelOlvido(DIAS_DE_OLVIDO) }}.
                  } @else {
                    Se publicará con los demás documentos del comicio al cerrarse la votación, el {{ servicio.momentoDelHito('finVotacion') }}.
                  }
                  @if (servicio.actoPendiente() === 'juzgar') {
                    <a accion routerLink="/votar" zvBoton>{{ rotuloDeVotar(servicio.actividadPropia().votosDados) }}</a>
                  } @else if (fase() === 'Votación' || sinClasificacion() || !transparencia()) {
                    <a accion [routerLink]="armazon.inicio()" zvBoton="secundario">Volver a Inicio</a>
                  } @else {
                    <a accion routerLink="/auditoria" fragment="referentes" zvBoton>{{ rotuloDeReferentes(servicio.documentosCaducados()) }}</a>
                  }
                </app-cartel>
              }
              <ng-container *ngTemplateOutlet="loSinFirmar" />
            }
            @case ('formulario') {
              <!-- «Antes de firmar» va a la derecha desde 1024 px y, por
                   debajo, encima. En pantalla baja, va estrecho a la izquierda,
                   para que la caja de escribir quepa en la primera vista. -->
              <div class="grid gap-x-6 gap-y-6 sm:gap-y-8 max-w-lectura lg:max-w-none lg:grid-cols-[minmax(0,var(--container-lectura))_20rem] lg:gap-x-12 lg:items-start sm:baja:max-w-none sm:baja:grid-cols-[13rem_minmax(0,1fr)] sm:baja:items-start">

                <!-- Los tres filtros de Sócrates (mensaje inicial del Apéndice
                     F.3), siempre visibles, y las reglas de la sala, plegadas
                     por debajo de 1024 px. -->
                <aside aria-labelledby="antes-de-firmar" class="filete lg:order-last lg:bajo-la-barra">
                  <h2 id="antes-de-firmar" class="epigrafe">Antes de firmar</h2>
                  <!-- En pantalla baja, la pregunta del comicio va aquí, a la
                       izquierda de la caja, que así entra en la primera vista;
                       la de su sección se oculta. Se oye con la caja, que la
                       lleva en su descripción, y no aquí otra vez. -->
                  @if (servicio.enunciadoDelComicio(); as enunciado) {
                    <p aria-hidden="true" class="hidden sm:baja:block mt-2 text-pequeno text-texto">
                      <span class="font-semibold">Responde a:</span> {{ enunciado }}
                    </p>
                  }
                  <p class="mt-2 text-pequeno text-texto-suave">Los tres filtros que se atribuyen a Sócrates, para lo que escribas:</p>
                  <ol role="list" class="mt-2 flex flex-wrap gap-x-4 gap-y-1 sm:baja:flex-col lg:flex-col lg:gap-2 font-serif text-entradilla text-texto">
                    <li>¿Es verdadero?</li>
                    <li>¿Es bueno?</li>
                    <li>¿Es útil?</li>
                  </ol>

                  <div class="mt-4 pt-3 border-t border-borde lg:mt-6 lg:pt-5">
                    <h3 data-reglas-titulo class="text-pequeno font-semibold text-texto">
                      <button type="button" class="desplegable font-sans lg:hidden" [attr.aria-expanded]="reglasAbiertas()" aria-controls="reglas-de-la-sala" (click)="reglasAbiertas.set(!reglasAbiertas())">
                        <app-icono nombre="angulo-derecha" [tamano]="16" [clase]="reglasAbiertas() ? 'shrink-0 rotate-90 giro' : 'shrink-0 giro'" />
                        Las reglas de la sala
                      </button>
                      <span class="max-lg:hidden">Las reglas de la sala</span>
                    </h3>
                    <ul role="list" id="reglas-de-la-sala" data-reglas class="mt-2 space-y-3 text-pequeno text-texto-suave lg:mt-3" [class.max-lg:hidden]="!reglasAbiertas()" [class.animate-despliegue]="reglasAbiertas()">
                      <li><strong class="block font-semibold text-texto">Una sola contribución.</strong> Si vuelves a firmar, la nueva sustituye a la anterior.</li>
                      <li><strong class="block font-semibold text-texto">Editable hasta el {{ servicio.momentoDelHito('finPublicacion') }}.</strong> Hasta entonces también puedes retirarla. Después, la lista se congelará y entrará en la votación.</li>
                      <li><strong class="block font-semibold text-texto">Pública {{ DIAS_DE_OLVIDO }} días.</strong> Se publicará con las demás al cerrarse la votación, el {{ servicio.momentoDelHito('finVotacion', true) }}, y dejará de publicarse con el olvido programado.</li>
                      <li><strong class="block font-semibold text-texto">Una espera de {{ ESPERA_DE_LA_FIRMA_EN_LETRA }}.</strong> Empieza al entrar en la sala y sigue mientras escribes. Vuelve a empezar al firmar, al retirar y al irte a otra pantalla. Si recargas la página, no.</li>
                    </ul>
                  </div>
                </aside>

                <!-- La chapa, «Firmada», sigue mientras haya una vigente: el
                     acuse de debajo se calla en cuanto se edita. -->
                <section aria-labelledby="tu-contribucion" class="filete min-w-0">
                  <div class="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                    <h2 id="tu-contribucion" class="epigrafe">Tu contribución</h2>
                    @if (firmada) {
                      <span zvChapa="hecho" data-firmada class="-my-1">Firmada</span>
                    }
                  </div>
                  <!-- A qué responde, si el comicio lo pregunta: forma parte
                       de la descripción de la caja, que lo dice al entrar,
                       también tumbado, cuando se ve al margen. -->
                  @if (servicio.enunciadoDelComicio(); as enunciado) {
                    <p id="enunciado-de-la-sala" data-enunciado class="mb-3 max-w-lectura text-pequeno text-texto sm:baja:hidden">
                      <span class="font-semibold">Responde a:</span> {{ enunciado }}
                    </p>
                  }

                <!-- Un formulario real: Intro en la firma abre la barra, como
                     «Firmar públicamente», salvo con el botón apagado. En el
                     texto, Intro no parte el renglón: la contribución se firma
                     en un solo párrafo («sinSaltos»). La caja de escribir no
                     lleva rótulo propio: la nombra el epígrafe de su sección,
                     que es lo que se lee encima, como al redactar un mensaje
                     la nombra el título del diálogo. -->
                <form (ngSubmit)="pedirFirma()">
                  <!-- Sin «maxlength», que cuenta un emoji como dos. Cuenta
                       lo que se firmará, como el servicio: en una línea, con
                       los saltos y los blancos repetidos hechos uno
                       («textoAlFirmar»), y en caracteres («caracteresDe»). Lo
                       que sobra se dice y no se firma. -->
                  @let largo = extension();
                  @let tope = servicio.config().maxCaracteres;
                  <!-- Con la letra de los duelos, la de una pareja corta: en
                       una larga encoge, pero mientras se escribe no cambia. -->
                  <textarea #caja id="contenido-contribucion" aria-required="true" name="contenido" [(ngModel)]="texto" (beforeinput)="sinRenglonNuevo($event)" (ngModelChange)="sinSaltos(caja); alEscribir()" rows="6" aria-labelledby="tu-contribucion" [attr.aria-describedby]="(largo > tope ? 'limite-contribucion ' : '') + (servicio.enunciadoDelComicio() ? 'enunciado-de-la-sala ' : '') + 'admite-la-contribucion'" [attr.aria-invalid]="largo > tope ? true : null"
                    class="entrada block p-4 font-serif text-contribucion resize-y renglones-6 placeholder:text-base" placeholder="Presenta brevemente tu sentimiento, reflexión o propuesta…" ></textarea>
                  <div app-cuenta-del-largo id="limite-contribucion" admite="admite-la-contribucion" acortar="Acorta tu contribución"
                    [largo]="largo" [tope]="tope" [minimo]="minimo" class="select-none">
                    @if (largo > 0 && largo < minimo) {
                      <!-- Sin tono de aviso: empezar no es un error. -->
                      <span class="text-texto-suave">Desarrolla tu contribución: hacen falta al menos {{ minimo }} caracteres.</span>
                    }
                  </div>

                  <div class="mt-6 sm:mt-8">
                    <label for="firma-contribucion" class="rotulo-campo">
                      Tu firma
                    </label>
                    <!-- Lo que se escribe aquí es una firma, y va en su
                         letra, la cursiva con remate, como saldrá en el
                         duelo. Sin texto de muestra: el nombre que se espera
                         lo dice la nota de debajo, que se queda. El teclado
                         del teléfono pone la mayúscula de cada palabra: con
                         solo la primera, el apellido saltaría como error. -->
                    <input id="firma-contribucion" aria-required="true" name="firma" type="text" [attr.aria-invalid]="firmaErronea() ? true : null" [attr.aria-describedby]="firmaErronea() ? 'firma-erronea autoria-contribucion' : 'autoria-contribucion'" [(ngModel)]="firma" (ngModelChange)="alEscribir()"
                      class="entrada px-4 py-3 firma text-entradilla" autocomplete="name" autocapitalize="words" >

                    <!-- No hay error mientras lo escrito sea el principio del
                         nombre («J» de «Juan Bonito Bueno»). -->
                    @if (firmaErronea(); as error) {
                      <p id="firma-erronea" class="error-campo">{{ error }} <span translate="no">{{ servicio.miNombre() }}</span>.</p>
                    }

                    <!-- La autoría pública, como pista de la firma, igual que
                         «Tu voto es público» en la sala de votación. El
                         nombre, en la letra de la firma: es el modelo de lo
                         que se escribe en el campo, y así esa letra ya está
                         descargada cuando se teclea la primera. Con
                         «translate», aquí y en el error, para que el navegador
                         que traduce la página no lo cambie: el traducido no
                         valdría de firma. -->
                    <p id="autoria-contribucion" class="nota-campo">
                      <app-icono nombre="info" [tamano]="16" clase="inline-block -mt-0.5 mr-1" />
                      <strong class="font-semibold text-texto">Autoría pública.</strong> Firma con tu nombre completo, <span translate="no" class="firma text-texto">{{ servicio.miNombre() }}</span>. Tu contribución se publicará con tu nombre durante {{ DIAS_DE_OLVIDO }} días, desde el cierre de la votación.
                    </p>
                  </div>

                  <!-- Lo que le pasa a la contribución, encima de sus actos.
                       Firmada y editada ocupan el mismo sitio: al escribir, el
                       acuse deja su renglón a los cambios, y al descartarlos
                       vuelve. Ninguno es región viva: el acuse y el rechazo los
                       dice el foco, que va a ellos, y los cambios hablarían
                       mientras se escriben. -->
                  @if (firmada && hayCambios()) {
                    <div data-cambios class="mt-6">
                      @let cambios = enDosTiempos('Tienes cambios sin firmar. Tu contribución anterior sigue vigente hasta que los firmes.');
                      <p class="flex items-start gap-2 text-pequeno text-texto-suave"><app-icono nombre="aviso" [tamano]="16" clase="mt-0.5 shrink-0 text-aviso" /><span><strong class="font-semibold text-aviso">{{ cambios.cabeza }}</strong> {{ cambios.cola }}</span></p>
                      <button type="button" data-no-imprimir (click)="volverALaFirmada()" class="enlace diana mt-2 ml-6 text-pequeno font-semibold text-texto">Descartar los cambios</button>
                    </div>
                  }

                  @if (resultado?.tipo === 'error') {
                    @let error = enDosTiempos(resultado.texto);
                    <p data-error-firma tabindex="-1" class="mt-6 flex items-start gap-2 text-pequeno text-texto-suave"><app-icono nombre="peligro" [tamano]="16" clase="mt-0.5 shrink-0 text-peligro" /><span><strong class="font-semibold text-peligro">{{ error.cabeza }}</strong> {{ error.cola }}</span></p>
                  }

                  <!-- El acuse recibe el foco al irse la barra. La retirada
                       también se acusa: una sala vacía no se distingue de una
                       que nunca tuvo nada. Al volver a firmar, el visto late una
                       vez, porque el texto puede ser el mismo. -->
                  @if (resultado?.tipo === 'firmada' && !hayCambios()) {
                    @let acuse = enDosTiempos(textoDelAcuse());
                    <p data-acuse tabindex="-1" class="mt-6 flex items-start gap-2 text-pequeno text-texto-suave"><app-icono nombre="visto" [tamano]="16" [clase]="animando() ? 'mt-0.5 shrink-0 text-exito animate-pulse-once' : 'mt-0.5 shrink-0 text-exito'" /><span><strong class="font-semibold text-exito">{{ acuse.cabeza }}</strong> {{ acuse.cola }}</span></p>
                  } @else if (resultado?.tipo === 'retirada') {
                    @let acuse = enDosTiempos(textoDelAcuse());
                    <p data-acuse tabindex="-1" class="mt-6 flex items-start gap-2 text-pequeno text-texto-suave"><app-icono nombre="info" [tamano]="16" clase="mt-0.5 shrink-0 text-info" /><span><strong class="font-semibold text-info">{{ acuse.cabeza }}</strong> {{ acuse.cola }}</span></p>
                  }

                  <div class="mt-6 sm:mt-8">
                    @if (confirmando() === 'firmar') {
                      <!-- El mensaje final del Apéndice F.3. Va encima de la
                           barra, que lo usa como descripción accesible. -->
                      <p id="filtro-final" class="mb-4 text-pequeno text-texto-suave font-serif italic text-center">Antes de firmar, la conclusión que se atribuye a Sócrates: si no es verdadero, ni bueno, ni útil, ¿para qué decirlo?</p>
                    } @else if (confirmando() === 'retirar') {
                      <!-- Lo que se pierde, antes de confirmarlo: el texto no
                           queda ni como borrador, y lo editado sin firmar se
                           va con él. -->
                      <p id="antes-de-retirar" class="mb-4 text-pequeno text-texto-suave text-center"><strong class="font-semibold text-texto">¿Retirar tu contribución?</strong> {{ hayCambios() ? 'Su texto se borrará, y los cambios que no has firmado, también: si quieres conservarlos, cópialos antes.' : 'Su texto se borrará: si quieres conservarlo, cópialo antes.' }} {{ servicio.cabeUnaFirma() ? 'Podrás firmar otra hasta el ' + fechaCierre() + '.' : 'Ya no quedará tiempo para firmar otra.' }}</p>
                    }
                    <!-- Una barra para los tres actos (firmar, firmar los
                         cambios, retirar), en el lugar de los botones que la
                         abren. Los dos de firmar esperan al reloj; retirar, no. -->
                    <app-barra-confirmar [clavada]="false" [activa]="!!confirmando()"
                      [rotulo]="confirmando() === 'retirar' ? 'Retirar' : (firmada ? 'Firmar públicamente los cambios' : 'Firmar públicamente')"
                      [tono]="confirmando() === 'retirar' ? 'peligro' : 'firma'"
                      [bloqueado]="confirmando() === 'firmar' && esperando()" [motivoBloqueo]="confirmando() === 'firmar' ? avisoEspera() : ''"
                      [descritoPor]="confirmando() === 'retirar' ? 'antes-de-retirar' : 'filtro-final'" (confirmada)="confirmando() === 'retirar' ? retirar() : firmar()">
                      <div reposo>
                        <div class="flex flex-col gap-3 sm:flex-row">
                          <!-- El botón no espera al reloj: abre la barra, que es
                               la que espera. Un botón apagado cinco minutos
                               parecería un error. Se apaga solo si lo escrito
                               no vale, si no cambia nada o si ya no cabe la
                               espera. -->
                          <button type="submit" data-acto="firmar" [attr.aria-disabled]="firmable() ? null : 'true'" [attr.aria-describedby]="descripcionDelActo()"
                            zvBoton [tamano]="52" class="flex-1">
                            {{ firmada ? 'Firmar públicamente los cambios' : 'Firmar públicamente' }}
                          </button>
                          @if (firmada) {
                            <button type="button" data-acto="retirar" (click)="abrirConfirmacion('retirar')"
                              zvBoton="secundario" [tamano]="52" class="sm:px-8">
                              Retirar
                            </button>
                          }
                        </div>
                        <!-- Por qué está apagado, justo debajo, como el pie del
                             botón: lo que falta o está mal, y cada cosa lleva a
                             su campo. Se va con el botón cuando la barra ocupa
                             su sitio. -->
                        @if (porFirmar(); as campos) {
                          <app-por-revisar id="por-firmar" para="firmar" [campos]="campos" class="mt-3 justify-center" />
                        }
                      </div>

                      <!-- Lo que falta para poder firmar. Sin «aria-live»: el
                           cambio de estado se anuncia una vez abajo. Recién
                           firmada calla hasta que se cambia algo. Con la barra
                           de retirar, que no espera, la cuenta y el atajo
                           callan, pero guardan su sitio («esperaAlRetirar»). La
                           cifra, en su nodo, como en la sala de votación. -->
                      <p id="espera-firma" class="mt-2 min-h-5 text-center text-pequeno font-semibold text-texto-suave tabular-nums">@for (t of (muestraEspera() && confirmando() !== 'retirar' ? textoEspera() : '').split(/([0-9]+)/); track $index) {{{ t }}}</p>
                      <!-- Para qué es y que salir la reinicia, junto a la
                           cuenta mientras corre: la regla va plegada por debajo
                           de 1024 px, y la barra deja los demás destinos a un
                           clic, también la ayuda, que lo explica. -->
                      @if (muestraEspera() && confirmando() !== 'retirar') {
                        <p data-sale-y-empieza class="text-center text-pequeno text-texto-suave"><span class="inline-block">Es para que no firmes de corrido.</span>&ngsp;<span class="inline-block">Si sales de la sala, vuelve a empezar.</span></p>
                      }
                      <!-- Atajo de la DEMO para no esperar. No es un ajuste de
                           la casa: adelanta el reloj de la sala, como el día de
                           la DEMO adelanta el calendario. -->
                      @if (muestraEspera() || (confirmando() === 'retirar' && esperaAlRetirar()?.atajo)) {
                        <p class="mt-1 flex items-baseline justify-center gap-2 text-micro text-demo" [class.invisible]="confirmando() === 'retirar'">
                          <span class="recuadro-marca">DEMO</span>
                          <span>Puedes <button type="button" data-saltar-espera (click)="saltarEspera()" class="enlace font-semibold">adelantar el reloj de la sala</button> y firmar ya.</span>
                        </p>
                      }
                    </app-barra-confirmar>

                    <!-- Para el lector de pantalla se anuncia la regla («cinco
                         minutos de espera»), no la cifra. -->
                    <div id="anuncio-de-la-espera" role="status" aria-live="polite" class="sr-only">{{ anuncioEspera() }}</div>
                  </div>

                  <!-- Si ya no caben los cinco minutos antes del cierre, se
                       explica el motivo. -->
                  @if (sinTiempo()) {
                    <app-recuadro tono="aviso" class="mt-4">
                      <p><strong>La sala ya no admite firmas: {{ FIRMA_QUE_NO_CABE }}, el {{ servicio.momentoDelHito('finPublicacion') }}.</strong>@if (firmada) { Tu contribución firmada sigue vigente y entrará en la votación. Si la retiras ahora, no podrás firmar otra.}</p>
                    </app-recuadro>
                  }

                </form>
                </section>
              </div>
            }
          }
        </div>
      </main>

      <app-pie />
    </div>

    <!-- Lo escrito y no firmado, al cerrarse la Publicación o al quedar fuera
         del censo, no entra en la lista: se dice, y se enseña para copiarlo, en
         vez de callarlo. Sin contribución, el borrador; con ella, lo editado
         después. -->
    <ng-template #loSinFirmar>
      @if (sinFirmar(); as texto) {
        <section data-sin-firmar aria-labelledby="sin-firmar" class="mt-10 filete max-w-lectura">
          <h2 id="sin-firmar" class="text-titulo-4 text-texto">{{ servicio.miContribucion() ? 'Lo que editaste no entró' : 'Lo que escribiste quedó sin firmar' }}</h2>
          <p class="mt-2 text-pequeno text-texto">
            @if (vista() === 'fuera-del-censo') {
              Lo escribiste cuando este comicio te incluía, y ya no puedes firmarlo aquí.
            } @else if (servicio.miContribucion()) {
              Lo cambiaste después de firmar y no volviste a firmarlo: la lista se congeló con la versión firmada.
            } @else {
              No llegaste a firmarlo antes del cierre, y la lista se congeló sin tu contribución.
            }
            Aquí lo tienes para copiarlo. No se publicará.
          </p>
          <blockquote class="mt-4 font-serif text-contribucion text-texto-suave whitespace-pre-line">{{ texto }}</blockquote>
          <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <app-copiar [texto]="texto" rotulo="Copiar el texto" hecho="Texto copiado." />
            <button type="button" data-descartar-borrador data-no-imprimir (click)="descartarBorrador()" class="enlace diana text-pequeno font-semibold text-texto">Descartarlo</button>
          </div>
        </section>
      }
    </ng-template>

    <!-- La frase del derecho al olvido, la misma en los dos renglones que la
         dicen. Enlaza su sección del perfil, que es la última. Con un rol de
         confianza, aquí o de Técnico en otra casa, el olvido espera al relevo
         (motivoSinOlvidarse), como dice el perfil. -->
    <ng-template #olvido>
      <p class="mt-2 text-pequeno text-texto">
        @if (servicio.rolQueRetieneElOlvido(); as rol) {
          Para ejercer tu <a routerLink="/mi-perfil" fragment="derecho-al-olvido" class="enlace font-semibold">derecho al olvido</a>, antes han de relevarte como {{ rol }}.
        } @else {
          Conservas tu <a routerLink="/mi-perfil" fragment="derecho-al-olvido" class="enlace font-semibold">derecho al olvido</a>.
        }
      </p>
    </ng-template>
  `
})
export class PublicacionComponent implements OnInit, OnDestroy {
  readonly FIRMA_QUE_NO_CABE = FIRMA_QUE_NO_CABE;

  readonly fueraDelCenso = computed(() => avisoFueraDelCenso(this.servicio.porQueFueraDelCenso()));
  readonly sinVotacion = computed(() => avisoSinVotacion(this.servicio));
  // Sin techo y sin ningún voto emitido, que contaría.
  readonly noLlegaAVotarse = computed(() => this.servicio.sinVotacion() && !this.servicio.bloqueSorteo().emitidos);
  readonly sinClasificacion = computed(() => avisoSinClasificacion(this.servicio));
  readonly TRANSPARENCIA_SIN_COTEJO = TRANSPARENCIA_SIN_COTEJO;
  servicio = inject(PolivozService);
  readonly DIAS_DE_OLVIDO = DIAS_DE_OLVIDO;
  readonly ESPERA_DE_LA_FIRMA_EN_LETRA = ESPERA_DE_LA_FIRMA_EN_LETRA;
  protected readonly armazon = inject(Armazon);
  // Si Transparencia se abre a esta sesión (`Armazon.abriria`): al alta sin
  // cotejar, la sala cerrada no la enlaza.
  readonly transparencia = computed(() => this.armazon.abriria('/auditoria'));
  readonly tituloDelOlvido = tituloDelOlvido;
  readonly rotuloDeVotar = rotuloDeVotar;
  readonly rotuloDeReferentes = rotuloDeReferentes;
  protected readonly puntuacion = puntuacion;

  private readonly raiz: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly inyector = inject(Injector);

  texto = '';
  firma = '';

  // Por qué la firma no vale, o vacío si vale o va camino de valer. Si solo
  // fallan mayúsculas, tildes, espacios o una letra de otra escritura que se lee
  // igual, se dice así. Se compara con `comoNombre`, el mismo criterio que usa
  // el servicio para los nombres de casa. Lo que vale lo decide `esSuFirma`,
  // como en el servicio: la tilde suelta de lo pegado no cuenta como error. Lo
  // escrito a medias se compara descompuesto, para que «Me», antes de su tilde,
  // siga siendo el principio de «Méndez». El nombre lo pone detrás la
  // plantilla.
  firmaErronea(): string {
    const nombre = this.servicio.miNombre();
    const escrita = this.firma.trimStart();
    if (!escrita.trim() || esSuFirma(escrita, nombre) || nombre.normalize('NFD').startsWith(escrita.normalize('NFD'))) return '';
    return comoNombre(escrita) === comoNombre(nombre)
      ? 'Cambian las mayúsculas, las tildes o los espacios. Escríbela tal cual:'
      : 'La firma ha de coincidir exactamente con tu nombre completo:';
  }
  // La barra que se ve: la de firmar, la de retirar o ninguna (`null`).
  readonly confirmando = signal<'firmar' | 'retirar' | null>(null);
  // Lo que decía la espera al abrir la barra de retirar, que no espera: mientras
  // esté abierta, el atajo guarda su renglón y el anuncio no cambia, aunque la
  // espera se cumpla. Se anuncia al cerrarla.
  esperaAlRetirar = signal<{ atajo: boolean; anuncio: string } | null>(null);
  // Lo que dice la sala del último acto: la firma, la retirada o el error, uno
  // solo. El acuse de la firma deja su renglón a los cambios mientras los haya,
  // y vuelve al descartarlos; el de la retirada y el error se van al escribir.
  resultado: { tipo: 'firmada' | 'retirada' } | { tipo: 'error'; texto: string } | null = null;
  // Si hay una firmada. La sala no la nombra por su número, que hasta que la
  // lista se congela es provisional y no se sirve: la propia es una sola
  // (`miContribucion`).
  firmada = false;
  // Señal y no campo: la apagan temporizadores, y un campo que cambia fuera
  // de Angular no se repinta (y en desarrollo da NG0100).
  readonly animando = signal(false);
  private finDeLaAnimacion?: ReturnType<typeof setTimeout>;
  private reinicioDeLaAnimacion?: ReturnType<typeof setTimeout>;

  // La espera obligatoria de la firma (`ui/espera.ts`). El reloj lo lleva el
  // servicio, que guarda la hora de apertura aunque se salga o se recargue.
  private readonly espera = esperaDeLaSala('firmar', (ahora) => this.servicio.esperaDeFirmaRestanteMs(ahora));
  readonly restanteMs = this.espera.restanteMs;
  readonly esperando = this.espera.esperando;

  // La cuenta dice «firmar» también con la contribución firmada, aunque su
  // botón sea «Firmar públicamente los cambios». Qué se firma ya lo dicen el
  // botón, el renglón de los cambios y el anuncio, y con «para firmar los
  // cambios» la cuenta se partiría en dos renglones a 390 px y saltaría al
  // cambiar la cifra.
  // El atajo y el pie del botón dicen lo mismo que ella.
  readonly textoEspera = this.espera.texto;

  // Si la espera se dice: solo con algo que firmar. Recién firmada y sin
  // cambios no hay nada que firmar, y el renglón, el atajo y el anuncio solo
  // estorbarían al acuse. Es un método porque depende del texto, que no es una
  // señal.
  muestraEspera(): boolean {
    return this.esperando() && (!this.firmada || this.hayCambios());
  }

  // Al cumplirse la espera, el enlace desaparece y el foco pasa a firmar: a la
  // barra, si está abierta, que ya confirma; si no, a su botón o, si falta el
  // texto o la firma, al texto.
  saltarEspera() {
    if (this.servicio.saltarEsperaDeFirmaEnLaDemo() !== 'ok') return;
    this.espera.enHora();
    this.enfocar(...(this.confirmando() === 'firmar' ? ['[role="slider"]'] : []), '[data-acto="firmar"]:not([aria-disabled="true"])', 'textarea');
  }

  readonly avisoEspera = this.espera.motivo;

  // Si la fase se cierra antes de que se cumpla la espera: no hay reloj en
  // marcha y no cabe uno nuevo (las fases cambian a las 12:00: quien entra a las
  // 11:56 ya no llega a firmar). Con la hora del latido, como lo demás que se
  // pinta; la firma la vuelve a decidir el servicio con la del reloj.
  readonly sinTiempo = computed(() => this.servicio.salaDeFirmaAbiertaEn() === null && !this.servicio.cabeUnaFirma());

  // Lo que se anuncia: dos estados, sin la cifra, para que la región no cambie
  // cada segundo. Recién firmada, nada, para no pisar el acuse. Cumplida la
  // espera con algo por escribir, solo que se cumplió: «ya puedes firmar» se
  // anuncia cuando se puede, y lo que falta lo dice el pie del botón.
  anuncioEspera(): string {
    const alRetirar = this.confirmando() === 'retirar' ? this.esperaAlRetirar() : null;
    if (alRetirar) return alRetirar.anuncio;
    if (this.sinTiempo()) return `La sala ya no admite firmas: la Publicación se cerrará antes de que pasen los ${ESPERA_DE_LA_FIRMA_EN_LETRA} de espera.`;
    if (this.firmada && !this.hayCambios()) return '';
    const acto = this.firmada ? 'firmar los cambios' : 'firmar tu contribución';
    if (this.esperando()) return `Firmar pide ${ESPERA_DE_LA_FIRMA_EN_LETRA} de espera: aún no puedes ${acto}.`;
    return this.porFirmar() ? `Se cumplieron los ${ESPERA_DE_LA_FIRMA_EN_LETRA} de espera.` : `Ya puedes ${acto}.`;
  }

  // Lo que apaga el acto, campo a campo y en el orden de la pantalla, para
  // decirlo bajo el botón (`app-por-revisar`). Son las condiciones de
  // `esValida`: lo vacío o lo corto falta, y está mal lo que sobra o una firma
  // que no puede llegar a ser la suya; la que va camino de serlo, falta.
  // `null` si el botón se apaga por otra cosa: recién firmada, porque no hay
  // cambios que firmar, y lo dice su nombre; sin tiempo, porque lo dicen su
  // aviso y su descripción (`descripcionDelActo`).
  porFirmar(): CampoPorRevisar[] | null {
    if (this.esValida() || this.sinTiempo()) return null;
    const campos: CampoPorRevisar[] = [];
    const largo = this.extension();
    if (largo > this.servicio.config().maxCaracteres) campos.push({ rotulo: 'tu contribución', campo: '#contenido-contribucion' });
    else if (largo < this.minimo) campos.push({ rotulo: 'tu contribución', campo: '#contenido-contribucion', falta: true });
    if (!esSuFirma(this.firma, this.servicio.miNombre())) {
      campos.push({ rotulo: 'tu firma', campo: '#firma-contribucion', falta: !this.firmaErronea() });
    }
    return campos.length ? campos : null;
  }

  // Lo que describe al botón: por qué está apagado y que hay una espera, o que
  // ya no cabe. La dice su anuncio, que es fijo, y no la cuenta atrás: con el
  // foco en el botón, un lector de pantalla la diría cada segundo. Va delante,
  // porque el pie del botón se oye sin su punto y las dos frases se juntarían.
  descripcionDelActo(): string | null {
    const ids = [this.muestraEspera() || this.sinTiempo() ? 'anuncio-de-la-espera' : '', this.porFirmar() ? 'por-firmar' : ''].filter(Boolean);
    return ids.length ? ids.join(' ') : null;
  }

  // Los renglones de estado empiezan por lo que pasa, en su tono, y siguen en
  // el texto suave: la primera frase y lo demás.
  enDosTiempos(texto: string): { cabeza: string; cola: string } {
    const corte = texto.indexOf('. ');
    return corte < 0 ? { cabeza: texto, cola: '' } : { cabeza: texto.slice(0, corte + 1), cola: texto.slice(corte + 2) };
  }

  ngOnDestroy() {
    this.pararLaAnimacion();
    // Cerrar la sala, para que la próxima visita arranque un reloj nuevo.
    // Angular llama a esto al cambiar de ruta, no al recargar, que es lo que la
    // regla necesita.
    this.servicio.cerrarSalaDeFirma();
  }

  private pararLaAnimacion() {
    clearTimeout(this.finDeLaAnimacion);
    clearTimeout(this.reinicioDeLaAnimacion);
    this.finDeLaAnimacion = undefined;
    this.reinicioDeLaAnimacion = undefined;
    this.animando.set(false);
  }

  ngOnInit() {
    // La sala se abre antes de poner el reloj en hora; al revés, el texto
    // empezaría en cinco minutos y un segundo. Cada entrada reinicia el reloj,
    // salvo una recarga, que distingue el servicio. Quien no puede firmar no
    // tiene espera.
    this.servicio.abrirSalaDeFirma();
    this.espera.enHora();

    const existente = this.servicio.miContribucion(), borrador = this.servicio.borradorPropio();
    if (existente && (borrador?.contenido ?? null) === null) {
      this.texto = existente.texto;
      this.firma = existente.firmante;
    } else {
      this.texto = borrador?.contenido ?? '';
      this.firma = borrador?.firma ?? '';
    }
    if (!existente) return;
    this.firmada = true;
    this.resultado = { tipo: 'firmada' };
  }

  // Lo que se firmará, en caracteres: el texto en una línea, como lo mide el
  // servicio (`motivoSinPublicar`). Vale para el contador, el tope y el
  // mínimo, que es del servicio (`MINIMO_DE_UNA_CONTRIBUCION`): «a», diez
  // espacios y «b» se firman «a b».
  extension(): number { return caracteresDe(textoAlFirmar(this.texto)); }
  readonly minimo = MINIMO_DE_UNA_CONTRIBUCION;

  esValida(): boolean {
    const largo = this.extension();
    return largo >= this.minimo && largo <= this.servicio.config().maxCaracteres && esSuFirma(this.firma, this.servicio.miNombre());
  }

  readonly fase = this.servicio.fase;

  // Si aún se puede publicar, ahora o más adelante: hasta que se cierre la
  // Publicación.
  readonly publicarAunCabe = computed(() => antesDe(this.fase(), 'Votación'));

  // Para qué activar aquí la cuenta: publicar, mientras quepa la espera de una
  // firma; en los últimos cinco minutos de la Publicación, ya solo votar
  // (`cabeUnaFirma`).
  readonly activarPara = computed(() => this.fase() === 'Publicación' && !this.servicio.cabeUnaFirma()
    ? { proposito: `aquí mismo para poder votar: antes de que se cierre la Publicación, ya no caben los ${ESPERA_DE_LA_FIRMA_EN_LETRA} de espera de una firma`,
        porQue: `Sin tu código no se vota, ${CENSO_FIABLE}.` }
    : { proposito: 'aquí mismo para poder publicar',
        porQue: `Sin tu código no se publica, ${CENSO_FIABLE}.` });

  // Qué muestra la sala, en orden de decisión: censo y activación mientras se
  // pueda publicar, sala sin abrir, sala cerrada y, con la Publicación
  // abierta, el formulario.
  readonly vista = computed<'fuera-del-censo' | 'sin-verificar' | 'antes' | 'cerrada' | 'formulario'>(() => {
    const motivo = this.servicio.motivoSinParticipar();
    if (motivo === 'fuera-del-censo' && this.publicarAunCabe()) return 'fuera-del-censo';
    if (motivo === 'sin-verificar' && this.publicarAunCabe()) return 'sin-verificar';
    if (antesDe(this.fase(), 'Publicación')) return 'antes';
    if (this.fase() !== 'Publicación') return 'cerrada';
    return 'formulario';
  });

  readonly reglasAbiertas = signal(false);

  // La cuenta se acaba de activar en la sala. Como al entrar no se abrió el
  // reloj (quien no puede firmar no espera), arranca ahora. El botón que tenía
  // el foco ya no existe: pasa a la caja de texto o, si la sala no se abre
  // (antes de la Publicación, o fuera del censo), al cartel que dice por qué.
  alVerificarse() {
    this.recienVerificada.encender();
    if (this.fase() === 'Publicación') {
      this.servicio.abrirSalaDeFirma();
      this.espera.enHora();
    }
    this.enfocar('#contenido-contribucion', 'app-cartel h2', 'h1');
  }

  readonly recienVerificada = trasActivarse();

  // Si la sala se abrió antes de la Publicación, el reloj arranca cuando se abre
  // la fase (a las 12:00 o con la banda del día de la DEMO). En una misma
  // visita, `abrirSalaDeFirma` no reinicia un reloj en marcha, así que la
  // primera ejecución, tras `ngOnInit`, no cambia nada.
  //
  // Y si la fase se cierra con el foco en la sala, lo que lo tenía se va: pasa
  // a lo que quedó sin firmar o, si no hay nada, al título de la sala cerrada.
  // Quien mueve el día desde la banda conserva su botón.
  private readonly enPublicacion = computed(() => this.fase() === 'Publicación');

  constructor() {
    effect(() => {
      if (!this.enPublicacion()) {
        if (this.raiz.nativeElement.contains(document.activeElement)) untracked(() => this.enfocar('#sin-firmar', 'app-cartel h2', '#tu-contribucion'));
        return;
      }
      untracked(() => {
        this.servicio.abrirSalaDeFirma();
        this.espera.enHora();
      });
    });
  }

  // Lo que quedó escrito sin firmar al cerrarse la Publicación: el borrador,
  // si no es lo firmado.
  sinFirmar(): string | null {
    const texto = this.servicio.borradorPropio()?.contenido ?? null;
    if (texto === null || !textoAlFirmar(texto)) return null;
    return textoAlFirmar(texto) === this.servicio.miContribucion()?.texto ? null : texto;
  }

  // Descartado el borrador, el foco pasa al principio de la sala, que sigue
  // diciendo lo que hay. La caja vuelve a lo firmado, o se vacía: si el día de
  // la DEMO vuelve a la Publicación, no enseña lo descartado.
  descartarBorrador() {
    this.servicio.descartarBorradorPropio();
    const vigente = this.servicio.miContribucion();
    this.texto = vigente?.texto ?? '';
    this.firma = vigente?.firmante ?? '';
    this.enfocar('#tu-contribucion', 'app-cartel h2');
  }

  esReferente(): boolean {
    return !!this.servicio.miPuesto()?.referente;
  }

  // El estado de la contribución firmada, para la chapa de su tarjeta; sin
  // chapa, la que quedó fuera del cuarto publicado.
  estado(): { rotulo: string; estado: EstadoDeChapa } | null {
    if (this.servicio.resultadosPublicos()) {
      return this.esReferente() ? { rotulo: 'Referente', estado: 'referente' } : null;
    }
    if (this.servicio.documentosCaducados()) {
      return { rotulo: 'Cerrada', estado: 'cerrada' };
    }
    // Con menos de tres contribuciones no se vota: no compite con nadie.
    if (this.noLlegaAVotarse()) return { rotulo: 'Sin votación', estado: 'cerrada' };
    return { rotulo: 'Vigente', estado: 'en-curso' };
  }

  // El acuse, con dos fechas distintas: el cierre de la sala (último momento
  // para retirar lo firmado) y su publicación. Con hora, porque el último día
  // acaba a mediodía; la segunda omite la zona, ya indicada.
  fechaCierre(): string { return this.servicio.momentoDelHito('finPublicacion'); }
  fechaPublicacion(): string { return this.servicio.momentoDelHito('finVotacion', true); }
  // En los cinco últimos minutos ya no cabe otra firma, salvo con la espera en
  // marcha (`sinTiempo`), y editar es firmar: lo dice al pintarse, porque el
  // día de la DEMO se mueve con él a la vista.
  textoDelAcuse(): string {
    const cabe = !this.sinTiempo();
    if (this.resultado?.tipo === 'retirada') return `Tu contribución queda retirada y no entrará en la votación. ${cabe
      ? `Puedes firmar otra hasta el ${this.fechaCierre()}.` : 'Ya no queda tiempo para firmar otra.'}`;
    return cabe
      ? `Tu contribución queda firmada. Puedes editarla o retirarla hasta el ${this.fechaCierre()}, cuando la lista se congele. Se publicará con las demás al cerrarse la votación, el ${this.fechaPublicacion()}.`
      : `Tu contribución queda firmada y sigue vigente. Ya no cabe otra firma antes de que la lista se congele, el ${this.fechaCierre()}, así que solo puedes retirarla. Se publicará con las demás al cerrarse la votación, el ${this.fechaPublicacion()}.`;
  }

  // Si lo escrito no es lo firmado. Se compara lo que se firmaría: el texto en
  // una línea (`textoAlFirmar`) y la firma con la vara de `esSuFirma`, como
  // `sinFirmar()` y `extension()`. Un blanco de más al final no es un cambio:
  // firmarlo guardaría el mismo texto con otra hora, y la espera volvería a
  // empezar.
  hayCambios(): boolean {
    const existente = this.servicio.miContribucion();
    if (!this.firmada || !existente) return true;
    return textoAlFirmar(this.texto) !== existente.texto || !esSuFirma(this.firma, existente.firmante);
  }

  // «Descartar los cambios» desaparece con ellos: el foco pasa al acuse de la
  // firma vigente o, si no lo hay, al texto.
  volverALaFirmada() {
    const existente = this.servicio.miContribucion();
    if (!this.firmada || !existente) return;
    this.texto = existente.texto;
    this.firma = existente.firmante;
    this.servicio.descartarBorradorPropio();
    if (this.resultado?.tipo === 'error') this.resultado = null;
    this.confirmando.set(null);
    this.enfocar('[data-acuse]', '#contenido-contribucion');
  }

  // La caja no admite saltos de línea: la contribución se firma en un solo
  // párrafo (`textoAlFirmar`), y un salto que se perdiera al firmar haría creer
  // a quien escribe que su texto lleva dos. Intro, con o sin mayúsculas, no
  // parte el renglón; y un salto que llega de otro modo (pegado, arrastrado o
  // dictado) se vuelve un espacio al momento, a la vista. Cada salto, por un
  // espacio, para que el cursor se quede donde estaba.
  sinRenglonNuevo(evento: Event) {
    const tipo = (evento as InputEvent).inputType;
    if (tipo === 'insertLineBreak' || tipo === 'insertParagraph') evento.preventDefault();
  }

  sinSaltos(caja: HTMLTextAreaElement) {
    if (!/[\r\n\u2028\u2029]/.test(this.texto)) return;
    const { selectionStart, selectionEnd } = caja;
    this.texto = this.texto.replace(/[\r\n\u2028\u2029]/g, ' ');
    caja.value = this.texto;
    caja.setSelectionRange(selectionStart, selectionEnd);
  }

  // Escribir cierra la barra y borra el error anterior y el acuse de retirada.
  alEscribir() {
    this.confirmando.set(null);
    if (this.resultado?.tipo !== 'firmada') this.resultado = null;
    this.guardarBorrador();
  }

  guardarBorrador() {
    this.servicio.guardarBorradorPropio(this.texto, this.firma);
  }

  // Pulsar fuera de la barra o Escape la cierran, como en la sala de votación.
  // «Fuera» es fuera de la barra y de lo que lleva debajo, la cuenta y el atajo
  // de la DEMO, que cumple la espera para confirmar: volver al texto es volver a
  // editar. Tampoco son fuera los avisos de abajo: pulsar «Reintentar guardado»
  // no la cierra. Se usa `pointerdown`, que mira dónde empieza el gesto; con
  // `click`, un arrastre soltado fuera cancelaría la confirmación. Con el dedo
  // cuenta al levantarlo (`pointerup`): deslizar la página para releer no la
  // cierra, ni con la barra de desplazamiento del navegador, que da `<html>`.
  alPulsarFuera(evento: PointerEvent) {
    if (evento.type !== (evento.pointerType === 'mouse' ? 'pointerdown' : 'pointerup')) return;
    const destino = evento.target as HTMLElement | null;
    if (destino?.matches?.('html') || destino?.closest?.('[data-confirmar], [data-avisos-abajo]')) return;
    this.cerrarConfirmacion(false);
  }

  // Lo mismo con teclado (decálogo E.2). Con un arrastre en curso, el primer
  // Escape suelta el gesto y el siguiente cierra. Se ignora el Escape que
  // cancela una composición del método de entrada.
  alPulsarEscape(evento?: Event) {
    if (evento && (componiendo(evento) || escapesDeUnaPista.has(evento))) return;
    this.cerrarConfirmacion(true);
  }

  // Condición para activar el botón de firmar. Se comprueba también al enviar
  // el formulario: con la barra abierta el botón no existe, e Intro en la firma
  // lo enviaría igualmente.
  firmable(): boolean {
    return this.esValida() && !(this.firmada && !this.hayCambios()) && !this.sinTiempo();
  }

  pedirFirma() {
    if (this.firmable()) this.abrirConfirmacion('firmar');
  }

  // Abre la barra de un acto. El botón que la abre desaparece, así que el foco
  // pasa al deslizador que ocupa su lugar, como en el duelo. Con la espera en
  // marcha, la cuenta y el atajo de la DEMO van debajo de la barra, que no los
  // dice: en un teléfono el foco la dejaría al borde de la vista y a ellos
  // fuera, así que se trae el bloque entero.
  abrirConfirmacion(acto: 'firmar' | 'retirar') {
    this.esperaAlRetirar.set(acto === 'retirar' ? { atajo: this.muestraEspera(), anuncio: this.anuncioEspera() } : null);
    this.confirmando.set(acto);
    this.enfocar('[role="slider"]');
    if (acto === 'firmar' && this.muestraEspera()) {
      afterNextRender(() => this.raiz.nativeElement.querySelector('app-barra-confirmar')?.scrollIntoView({ block: 'nearest' }),
        { injector: this.inyector });
    }
  }

  // Cierra la barra abierta (firmar o retirar). Con el ratón, el foco no se
  // mueve; con el teclado, vuelve al botón que ocupa su lugar.
  private cerrarConfirmacion(devolverFoco: boolean) {
    const acto = this.confirmando();
    if (!acto) return;
    this.confirmando.set(null);
    if (devolverFoco) this.enfocar(`[data-acto="${acto}"]`);
  }

  // Al confirmar, la barra desaparece y el foco pasa al acuse o al error.
  private readonly enfocar = enfocador();

  firmar() {
    this.guardarBorrador();
    if (!this.esValida()) {
      this.mostrarError('No se ha firmado: al texto o a la firma les falta algo, y su campo dice qué. Tu borrador se conserva.');
      return;
    }

    // El servicio sustituye la contribución en una sola operación: retirarla
    // antes dejaría al autor sin texto si se rechazara la nueva. La sal de su
    // hoja la saca esta pantalla, en el dispositivo de quien firma, y no el
    // servicio, que podría escogerla a su conveniencia (`publicar`).
    const firmada = this.servicio.publicar(this.texto, this.firma, salNueva());
    if (firmada !== 'ok') {
      this.mostrarError(this.textoSinPublicar(firmada) + (firmada === 'sin-guardar' ? '' : ' Tu borrador se conserva.'));
      return;
    }

    const vigente = this.servicio.miContribucion();
    if (!vigente) {
      this.mostrarError('No se ha podido comprobar que la contribución quedara firmada: vuelve a abrir la sala para verlo. Tu borrador se conserva.');
      return;
    }
    this.texto = vigente.texto;
    this.firma = vigente.firmante;
    this.firmada = true;
    // El servicio acaba de rearmar su reloj. Se actualiza el local para que el
    // texto no muestre, un instante, más espera de la real.
    this.espera.enHora();
    this.servicio.descartarBorradorPropio();
    this.resultado = { tipo: 'firmada' };
    this.animar();
    this.confirmando.set(null);
    this.enfocar('[data-acuse]');
  }

  // El motivo de un rechazo del servicio, con las palabras de esta sala. Lo da
  // el servicio, que aplica la regla, para no adivinarlo aquí. Sin `default`:
  // un motivo nuevo no compila hasta tener su texto, en vez de dar el genérico.
  private textoSinPublicar(motivo: MotivoSinPublicar | 'sin-guardar'): string {
    switch (motivo) {
      case 'ajeno': return `No se ha firmado. La firma ha de ser tu nombre, tal cual: ${this.servicio.miNombre()}.`;
      case 'sin-sesion': return 'No se ha firmado: tu sesión ya no está abierta.';
      case 'sin-alcance': return 'No se ha firmado: con tu rol, no se firman contribuciones.';
      case 'sin-verificar': return 'No se ha firmado: tu cuenta no está activada, y sin activar no se publica. Actívala en Inicio.';
      case 'fuera-del-censo': return `No se ha firmado. ${this.fueraDelCenso()}`;
      case 'fuera-de-plazo': return 'No se ha firmado: la Publicación ya no está abierta.';
      case 'vacia': return 'No se ha firmado: la contribución está vacía. Escríbela y vuelve a firmar.';
      case 'corta': return `No se ha firmado: una contribución necesita al menos ${MINIMO_DE_UNA_CONTRIBUCION} caracteres. Alárgala y vuelve a firmar.`;
      case 'larga': return `No se ha firmado: pasa de los ${conMillares(this.servicio.config().maxCaracteres)} caracteres que admite este comicio. Acórtala y vuelve a firmar.`;
      case 'reservada': return 'No se ha firmado: los documentos ponen ese texto donde falta una contribución retirada, y la tuya se leería como si lo estuviera. Escribe otro.';
      case 'espera': return `No se ha firmado: firmar pide ${ESPERA_DE_LA_FIRMA_EN_LETRA} de espera, y aún no se han cumplido. Vuelve a firmar cuando se cumplan.`;
      case 'sin-tiempo': return `No se ha firmado: ${FIRMA_QUE_NO_CABE}, el ${this.servicio.momentoDelHito('finPublicacion')}.`;
      case 'sin-guardar': return noSeGuardo('firmar la contribución', 'lo que firmas no constaría', 'Tu borrador se conserva.');
    }
  }

  private mostrarError(mensaje: string) {
    this.pararLaAnimacion();
    this.resultado = { tipo: 'error', texto: mensaje };
    this.confirmando.set(null);
    this.enfocar('[data-error-firma]');
  }

  // Para que el visto vuelva a latir si aún latía, antes se para un momento.
  animar() {
    const yaAnimaba = this.animando() || this.reinicioDeLaAnimacion !== undefined;
    this.pararLaAnimacion();
    const arrancar = () => {
      this.reinicioDeLaAnimacion = undefined;
      this.animando.set(true);
      this.finDeLaAnimacion = setTimeout(() => {
        this.animando.set(false);
        this.finDeLaAnimacion = undefined;
      }, 500);
    };
    if (yaAnimaba) this.reinicioDeLaAnimacion = setTimeout(arrancar, 50);
    else arrancar();
  }

  retirar() {
    if (this.firmada) {
      const retirada = this.servicio.retirar();
      if (retirada !== 'ok') {
        // Rechazada o sin guardar, la contribución sigue firmada.
        this.mostrarError(retirada === 'sin-guardar'
          ? noSeGuardo('retirar la contribución', 'seguiría firmada', 'Tu texto se conserva.')
          : 'No se ha podido retirar la contribución. Comprueba que la sala de publicación siga abierta. Tu texto se conserva.');
        return;
      }
      this.pararLaAnimacion();
      // Al retirar, el servicio rearma su reloj: otra contribución vuelve a
      // costar cinco minutos. Se actualiza el local, como al firmar.
      this.espera.enHora();
      this.firmada = false;
      this.servicio.descartarBorradorPropio();
      this.texto = '';
      this.firma = '';
      this.resultado = { tipo: 'retirada' };
      this.confirmando.set(null);
      this.enfocar('[data-acuse]');
    }
  }
}
