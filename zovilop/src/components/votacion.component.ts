import { Component, OnInit, inject, signal, computed, effect, untracked, afterNextRender, viewChild, ElementRef, Injector } from '@angular/core';
import { DesplegableComponent } from './ui/desplegable.component';
import { FichaDirective } from './ui/ficha.directive';
import { BotonDirective } from './ui/boton.directive';
import { PolivozService } from '../services/polivoz.service';
import type { ContribucionEnDuelo } from '../services/votacion';
import { ESPERA_DEL_VOTO_EN_LETRA, antesDe, parejasDistintas, DIAS_DE_OLVIDO, esperaRestanteMs } from '../services/reglas';
import { SIN_NADA_QUE_ORDENAR, VOTO_QUE_NO_CABE, avisoCensoFijadoSinCotejo, avisoFueraDelCenso, porQueNoSeVota, tituloSinVotacion } from './ui/avisos';
import { caracteresDe } from '../services/texto';
import { BarraConfirmarComponent } from './ui/barra-confirmar.component';
import { RouterLink } from '@angular/router';
import { PieComponent } from './ui/pie.component';
import { EncabezadoComponent } from './ui/encabezado.component';
import { CartelComponent } from './ui/cartel.component';
import { IconoComponent } from './ui/icono.component';
import { ActivarCuentaComponent, trasActivarse } from './ui/activar-cuenta.component';
import { Aviso, AvisoComponent } from './ui/aviso.component';
import { escapesDeUnaPista } from './ui/pistas';
import { enfocador } from './ui/foco';
import { haMarcadoTexto } from './ui/atajo';
import { banda, seguirAlBoton } from './ui/vista';
import { CENSO_FIABLE, TRANSPARENCIA_SIN_COTEJO, rotuloDePublicar, rotuloDeReferentes } from './ui/rotulos';
import { Armazon } from './ui/armazon';
import { esperaDeLaSala } from './ui/espera';
import { ConMillaresPipe } from './ui/con-millares.pipe';
import { UnidadPipe } from './ui/unidad.pipe';
import { MisComprobantesComponent } from './ui/mis-comprobantes.component';

// La sala de votación: un duelo cada vez, que se vota deslizando la barra,
// cumplida la espera. Las reglas, en `votacion.ts`; el sorteo, en `nucleo.ts`.
@Component({
  selector: 'app-votacion',
  host: { '(document:pointerdown)': 'alPulsarFuera($event)', '(document:pointerup)': 'alPulsarFuera($event)', '(document:keydown.escape)': 'alPulsarEscape($event)' },
  imports: [DesplegableComponent, FichaDirective, BotonDirective, BarraConfirmarComponent, RouterLink, PieComponent, EncabezadoComponent, CartelComponent, IconoComponent, ActivarCuentaComponent, AvisoComponent, ConMillaresPipe, UnidadPipe, MisComprobantesComponent],
  template: `
    <div class="pantalla">
      <!-- Alineada arriba, como las demás pantallas. En pantallas bajas usa
           los márgenes del teléfono, para que el duelo quepa entero. -->
      <main tabindex="-1" aria-label="Sala de votación" class="flex-grow flex flex-col items-center marco pt-3 pb-4 sm:py-10 baja:pt-3 baja:pb-4">

        <div class="w-full">

          <!-- El contador de votos, con la condición del Inicio: cuenta
               activada y lista congelada (antes, el techo cambia con cada
               firma), y solo mientras se vota. Dice lo que queda, como pide el
               diseño para el entorno de votación (Apéndice F.4) y como la
               cuenta de la contribución: «Quedan 17 de 20 comparaciones». La
               barra, lo emitido. En el teléfono, la cuenta sola, que cabe en el
               renglón del título, y al oído, con «votos»: cada comparación es
               un voto. Con un duelo, lo de debajo se arrima para que quepa. -->
          <app-encabezado class="sm:mb-6 baja:mb-2" [class]="vista() === 'duelo' ? 'mb-2' : 'mb-4'" compacto [miga]="{ rotulo: servicio.nombreDelComicio() }" titulo="Sala de votación">
            @if (contadorVisible()) {
              @let quedan = servicio.comparacionesPorJuzgar();
              @let techo = servicio.limiteEfectivo();
              <p acciones data-contador class="shrink-0 flex items-center gap-2 text-pequeno text-texto-suave">
                <span>{{ quedan === 1 ? 'Queda' : 'Quedan' }} <span class="font-semibold tabular-nums text-texto">{{ quedan | conMillares }} de {{ techo | conMillares }}</span><span class="max-sm:hidden"> {{ techo === 1 ? 'comparación' : 'comparaciones' }}</span><span class="sm:hidden sr-only"> {{ techo === 1 ? 'voto' : 'votos' }}</span></span>
                <span aria-hidden="true" data-proporcion class="max-sm:hidden w-12 h-1.5 bg-borde overflow-hidden">
                  <span class="block h-full bg-acento" [style.width.%]="servicio.avanceDelVoto()"></span>
                </span>
              </p>
            }
          </app-encabezado>

          <!-- La cuenta sin activar se activa aquí, con la tarjeta del
               Inicio. Va fuera de la cadena de abajo para seguir visible unos
               segundos tras activar; la confirmación flota y no desplaza el
               duelo. -->
          @if (fase() !== 'Clasificación' && (vista() === 'sin-verificar' || recienVerificada())) {
            <app-activar-cuenta proposito="aquí mismo para poder votar" [porQue]="'Sin tu código no se vota, ' + CENSO_FIABLE + '.'" (verificada)="alVerificarse()" />
          }

          @if (vista() === 'fuera-del-censo') {
            <!-- Quien no está en el censo no recibe comparaciones; sin este
                 cartel, la sala esperaría un duelo que no llega. -->
            <app-cartel titulo="Este comicio no te incluye">
              <app-icono icono nombre="usuario" />
              {{ fueraDelCenso() }}
            </app-cartel>
          } @else if (vista() === 'sin-verificar') {
            <!-- Sin cuenta activada no hay sala: lo resuelve la tarjeta de
                 arriba. -->
          } @else if (vista() === 'antes') {
            <app-cartel titulo="La votación aún no se ha abierto">
              <app-icono icono nombre="reloj" />
              Se abrirá el {{ servicio.momentoDelHito('finPublicacion') }}, al cerrarse la publicación, y se cerrará el {{ servicio.momentoDelHito('finVotacion', true) }}.
              <!-- Mientras, el acto que la fase tiene abierto, con el nombre
                   que le da «Ahora»; sin él, el Inicio. -->
              @if (servicio.actoPendiente() === 'firmar') {
                <a accion routerLink="/publicar" zvBoton>{{ rotuloDePublicar(0, servicio.conBorradorPropio()) }}</a>
              } @else {
                <a accion [routerLink]="armazon.inicio()" zvBoton="secundario">Volver a Inicio</a>
              }
            </app-cartel>
          } @else if (vista() === 'terminada') {
            <app-cartel titulo="La votación se cerró">
              <app-icono icono nombre="estrella" />
              <!-- La fase de Clasificación continúa tras el olvido programado,
                   cuando la clasificación ya se ha retirado. Sin contribuciones
                   vigentes no la hubo: se dice eso, también después. -->
              @if (servicio.sinClasificacion()) {
                Se cerró sin clasificación el {{ servicio.momentoDelHito('finVotacion') }}: {{ SIN_NADA_QUE_ORDENAR }}.
              } @else if (servicio.documentosCaducados()) {
                Se cerró el {{ servicio.momentoDelHito('finVotacion') }}, y han pasado los {{ DIAS_DE_OLVIDO }} días del olvido programado: la clasificación ya no se publica.
              } @else {
                Se cerró el {{ servicio.momentoDelHito('finVotacion') }}: la clasificación ya es pública y auditable.
                @if (!aLosReferentes()) { {{ TRANSPARENCIA_SIN_COTEJO }}. }
                <!-- Enlace para comprobar los votos propios. La cifra es la
                     del libro, incluidas las contribuciones retiradas después. -->
                @if (servicio.actividadPropia().votosDados; as n) {
                  {{ n === 1 ? 'Tu voto está' : 'Tus ' + n + ' votos están' }} en el libro de <a routerLink="/auditoria" [queryParams]="{ votante: servicio.numeroEnElCenso({ nombre: servicio.miNombre() }) }" fragment="comparaciones" class="enlace font-semibold">Comparaciones</a>, con tu número del censo: {{ n === 1 ? 'puedes comprobarlo' : 'puedes comprobarlos uno a uno' }}.
                }
              }
              <!-- El enlace va fuera del bloque condicional, porque Angular solo
                   proyecta en la ranura «accion» el nodo raíz único de un
                   bloque (lo avisa NG8011 con «strictTemplates»). Lleva a los
                   Referentes si los hubo y Transparencia se abre a quien
                   mira; si no, al Inicio. -->
              <a accion [routerLink]="aLosReferentes() ? '/auditoria' : armazon.inicio()" [fragment]="aLosReferentes() ? 'referentes' : undefined"
                 [zvBoton]="aLosReferentes() ? '' : 'secundario'">{{ aLosReferentes() ? rotuloDeReferentes(servicio.documentosCaducados()) : 'Volver a Inicio' }}</a>
            </app-cartel>
          } @else if (vista() === 'sin-techo') {
            <!-- Sin techo no vota nadie, tampoco quien no firmó, porque el
                 techo es común. Incluye las listas con menos de dos
                 contribuciones ajenas, que solo se dan con techo cero. El
                 porqué es el del servicio, el que dicen los Inicios; detrás, lo
                 que lo explica. -->
            <app-cartel [titulo]="tituloSinVotacion(servicio.bloqueSorteo().emitidos)">
              <app-icono icono nombre="peligro" />
              {{ porQueNoSeVota() }}
              @if (servicio.contribucionesVivas() < 2) {
                La lista se congeló al abrirse la Votación, y ya no admite otras.
              } @else {
                El techo se calcula sin la contribución propia, y dar votos solo a quien no publicó penalizaría a quien sí lo hizo.
              }
            </app-cartel>
          } @else if (vista() === 'gracias') {
            <app-cartel [titulo]="servicio.actividadPropia().votosDados === 1 ? 'Ya has emitido tu voto' : 'Ya has emitido todos tus votos'">
              <app-icono icono nombre="estrella" />
              La clasificación se publicará en <a routerLink="/auditoria" fragment="referentes" class="enlace font-semibold">Referentes</a> el {{ servicio.momentoDelHito('finVotacion') }}, al cerrarse la votación. Ese día {{ servicio.actividadPropia().votosDados === 1 ? 'tu voto saldrá en el libro de Comparaciones y podrás comprobar que está.' : 'tus votos saldrán uno a uno en el libro de Comparaciones y podrás comprobar que están todos.' }}
              @if (servicio.actividadPropia().votosDados > servicio.limiteEfectivo()) {
                @let emitidos = servicio.actividadPropia().votosDados;
                {{ emitidos === 1 ? 'Has emitido un voto' : 'Has emitido ' + emitidos + ' votos' }}, y ahora el techo es {{ servicio.limiteEfectivo() }}: bajó al retirarse otras contribuciones, pero {{ emitidos === 1 ? 'tu voto sigue contando' : 'tus votos siguen contando' }}.
              } @else if (servicio.limiteEfectivo() < servicio.config().votosPorParticipante) {
                <!-- Techo por agotamiento: no quedan duelos distintos que proponer. -->
                @let techo = servicio.limiteEfectivo();
                {{ techo === 1 ? 'Es la única comparación que cabe' : 'Son las ' + (techo | conMillares) + ' comparaciones que caben' }} a cada miembro del censo: el comicio admite hasta {{ servicio.config().votosPorParticipante | conMillares }} votos, pero ninguna pareja se repite y el techo es común a todos.
              } @else {
                {{ servicio.config().votosPorParticipante === 1 ? 'Es el único' : 'Son los ' + (servicio.config().votosPorParticipante | conMillares) }} que el comicio admite por participante.
              }
              <!-- El acuse y los justificantes los guardó este dispositivo al
                   votar («Acuse», «Justificante»): solo se nombran si los hay,
                   en su párrafo y con ellos detrás, plegados. -->
              @if (servicio.miAcuse()) {
                <p nota class="-mt-3 mb-3 text-texto-suave">Este dispositivo ha guardado un comprobante de cada duelo que te enseñó y de cada voto que emitiste en él. Con ellos, Transparencia comprobará que nadie cambió después tus votos ni te atribuye un duelo o un voto que no vieras. Se pierden al cerrar la pestaña: puedes llevártelos en «Tus comprobantes».</p>
              }
              <app-mis-comprobantes nota clase="mb-6" />
              <p nota class="mb-6 text-texto-suave">Gracias por participar.</p>
            </app-cartel>
          } @else if (vista() === 'duelo' && pareja(); as par) {
            <!-- El aviso de que el voto es público, como el de autoría en la
                 sala de publicación. En pantallas estrechas o bajas ocupa un
                 renglón y el resto se despliega con «Por qué». Con pregunta, le
                 cede la mitad de su margen, para que las tarjetas no bajen más
                 que su renglón. -->
            @let enunciado = servicio.enunciadoDelComicio();
            <div class="mb-2 baja:mb-2" [class.sm:mb-6]="!enunciado" [class.sm:mb-3]="!!enunciado">
              <p data-voto-publico class="min-w-0 max-w-lectura text-pequeno text-texto-suave">
                <app-icono nombre="info" [tamano]="16" clase="inline-block -mt-0.5 mr-1" />
                <strong class="font-semibold text-texto">Tu voto es público</strong><span [class]="verAviso() ? 'hidden' : 'sm:hidden baja:inline'">.</span>
                <span [class]="verAviso() ? 'inline' : 'hidden sm:inline baja:hidden'">: queda registrado a tu nombre, con su fecha y hora, y se publicará al cerrarse la votación. Mientras votas, nadie ve tus votos. No hay empate ni manera de saltarse una pareja, y un voto confirmado no se corrige.</span>
                &ngsp;<button #porQue type="button" (click)="alternarAviso(porQue)" [attr.aria-expanded]="verAviso()"
                  class="sm:hidden baja:inline-block enlace font-semibold">{{ verAviso() ? 'Menos' : 'Por qué' }}</button>
              </p>
            </div>

            <!-- Lo que decide cada duelo, si el comicio lo pregunta: la pareja
                 se juzga por su enunciado, que va pegado a ella. Sin él, el
                 tema es libre, y basta la barra: «Elige una de las dos». -->
            @if (enunciado) {
              <p data-pregunta-del-duelo class="mb-2 max-w-lectura text-pequeno text-texto">
                <span class="font-semibold">Elige la que mejor responde a:</span> {{ enunciado }}
              </p>
            }

            <!-- Las dos tarjetas. «min-w-0» parte una palabra larga en vez de
                 ensanchar la tarjeta. La letra va con el largo de la pareja
                 («data-largo», styles.css). -->
            <div [attr.data-largo]="largoDeLaPareja()" class="flex flex-col md:flex-row sm:baja:flex-row gap-2 sm:gap-3 md:gap-6 items-stretch">
              @for (lado of LADOS; track lado; let i = $index) {
                <!-- La papeleta (styles.css): se pulsa entera, y el botón
                     queda para el teclado. «data-duelo» distingue el clic de
                     fuera, que cancela, y «data-elegida» la recuadra en tinta.
                     Su texto se marca con el ratón sin elegirla; con el dedo
                     no, porque una pulsación larga marcaría en vez de elegir.
                     La otra no se atenúa, para poder releerla. Sin relleno
                     abajo: lo pone el pie, el de la firma, que va a sangre.
                     La primera toma el foco con cada pareja, y no su texto
                     solo: así se oye antes qué número lleva. -->
                <div data-duelo tabindex="-1" [attr.data-elegida]="elegida() === lado ? '' : null"
                  (click)="haMarcadoTexto($event) || elegirLado(lado)"
                  class="@container papeleta flex-1 min-w-0 flex flex-col px-4 pt-3 sm:px-6 sm:pt-6 md:px-8 md:pt-8 baja:px-4 baja:pt-3">

                  <div class="mb-2 sm:mb-3 md:mb-5 baja:mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                    <p data-numero class="flex items-center gap-2 text-micro text-texto-suave">
                      Contribución
                      <span zvFicha="contribucion">{{ par[i].id }}</span>
                    </p>
                    @if (elegida() === lado) {
                      <!-- En tinta, como su recuadro: el acento es de lo que
                           firma, la barra de abajo. -->
                      <span class="inline-flex items-center gap-1.5 min-h-9 dedo:min-h-diana text-pequeno font-semibold text-texto">
                        <app-icono nombre="visto" [tamano]="16" />
                        Elegida
                      </span>
                    } @else {
                      <!-- La espera se indica una vez, en la barra. En una
                           papeleta estrecha, donde el rótulo entero bajaría
                           de renglón y alargaría la tarjeta, dice solo
                           «Votar»: lo mide la papeleta, sin su relleno, como
                           en la portada, y cabe con un número de hasta tres
                           cifras. El nombre accesible empieza por el texto
                           visible (WCAG 2.5.3). -->
                      <button type="button" (click)="elegir(lado)" [attr.aria-label]="'Votar públicamente por la contribución ' + par[i].id" [attr.aria-describedby]="esperando() ? 'anuncio-de-la-espera' : null" zvBoton="secundario" [tamano]="36">
                        <span>Votar<span class="@max-2xs:sr-only"> públicamente</span></span>
                      </button>
                    }
                  </div>

                  <!-- Alineado a la izquierda: justificado, en media tarjeta,
                       abriría huecos. -->
                  <p data-texto-del-voto class="mb-3 sm:mb-4 md:mb-6 baja:mb-3 font-serif text-contribucion text-texto dedo:select-none">
                    {{ par[i].texto }}
                  </p>

                  <!-- Al pie («mt-auto»), para que las dos firmas queden a la
                       misma altura, y a sangre: el margen negativo deshace el
                       relleno de la papeleta. -->
                  <p data-firma class="mt-auto -mx-4 border-t border-borde px-4 py-2 sm:-mx-6 sm:px-6 sm:py-3 md:-mx-8 md:px-8 md:py-3.5 baja:-mx-4 baja:px-4 baja:py-2 text-micro sm:text-pequeno text-texto-suave flex items-center gap-2">
                    Firma:
                    @if (!firmas()) {
                        <!-- La barra, sin texto, como la de la portada: unas
                             letras transparentes se verían en colores forzados.
                             El borde la dibuja en ese modo y el fondo sale en
                             papel (styles.css). La frase que solo se oye va en
                             la letra de la firma, para que esté descargada al
                             destaparse. -->
                        <span aria-hidden="true" data-tapada class="h-[1lh] w-[11.5em] bg-borde-control border border-transparent rounded-control blur-[2px] opacity-80"></span>
                        <span class="firma sr-only">oculta hasta que pase la espera</span>
                    } @else {
                        <span class="firma text-texto">{{ firmas()?.[i] }}</span>
                    }
                  </p>
                </div>
              }
            </div>

            <!-- Una barra común, clavada abajo mientras las tarjetas no quepan;
                 la pista mide lo que la deslizante, para que nada salte al
                 elegir. Encima, cuánto falta; cumplida la espera, el renglón se
                 queda vacío, para que la barra no se mueva bajo el dedo. Sin
                 «aria-live»: el cambio se anuncia una vez, abajo. La cifra va
                 en su propio nodo: en la página que traduce el navegador, cada
                 segundo se traduce solo ella, y el renglón no parpadea entre
                 dos lenguas. -->
            <app-barra-confirmar class="mt-2 sm:mt-3 md:mt-6 baja:mt-2" [activa]="!!elegida()" [rotulo]="rotuloBarra()"
              [bloqueado]="esperando()" [motivoBloqueo]="avisoEspera()" (confirmada)="confirmarVoto()">
              <p encima id="espera-duelo" class="mb-2 min-h-5 text-center text-pequeno font-semibold text-texto-suave tabular-nums">@for (t of textoEspera().split(/([0-9]+)/); track $index) {{{ t }}}</p>
              <p reposo class="min-h-[56px] rounded-full border border-dashed border-borde-control flex items-center justify-center px-6 text-center text-pequeno font-semibold text-texto-suave">Elige una de las dos</p>
            </app-barra-confirmar>

            <!-- Dos anuncios por duelo, al empezar y al terminar la espera. La
                 región está siempre presente y solo cambia su texto: una región
                 nueva no suele anunciarse. Mientras se espera, describe los
                 botones de votar en lugar del renglón que cuenta: un lector de
                 pantalla vuelve a decir la descripción del control con el foco
                 cada vez que cambia, y sería cada segundo. -->
            <div id="anuncio-de-la-espera" role="status" aria-live="polite" class="sr-only">{{ anuncioEspera() }}</div>

            <!-- El sorteo ponderado es lo más propio del diseño y lo menos
                 comprobable durante la votación: se explica el mecanismo y lo
                 que no se muestra, el peso de estas dos. -->
            <app-desplegable rotulo="¿Por qué esta pareja?" [(abierto)]="verSorteo" centrado class="mt-4 max-w-lectura mx-auto">
                <div class="space-y-3">

                  <p>
                    <strong class="text-texto">El reparto.</strong>
                    @let pares = paresPosibles();
                    @let techo = servicio.limiteEfectivo();
                    Compiten {{ servicio.contribucionesVivas() }} contribuciones y puedes juzgar {{ servicio.contribucionesJuzgables() }}@if (firmante()) {, porque la tuya no entra en tu propio sorteo}. Con ellas {{ pares === 1 ? 'existe una sola pareja, y no se te repite' : 'existen ' + (pares | conMillares) + ' parejas distintas, y ninguna se te repite' }}, tampoco en el otro orden. Llevas {{ servicio.actividadPropia().votosDados | unidad:'comparación':'comparaciones' }} de un techo de {{ techo | conMillares }}, el mismo para todo el censo.
                  </p>

                  <p>
                    <strong class="text-texto">El sorteo.</strong>
                    La pareja no se sortea a partes iguales. Cada contribución entra en el bombo con un peso, sus votos a favor más uno divididos entre sus votos en contra más uno, y lo que el grupo va prefiriendo sale más. Cuando sale la primera, la segunda se sortea entre las demás, con sus pesos.
                  </p>

                  <p>
                    Cada extracción sale de la semilla de este comicio, que no se publica hasta el cierre, y de tu número del censo. Así, ningún votante puede calcular de antemano qué pareja le saldrá, y la tuya no cambia porque otros pidan antes sus duelos. La huella de la semilla quedó escrita en el registro administrativo al convocarse el comicio, y la enseña <a routerLink="/auditoria" fragment="comparaciones" class="enlace font-semibold">Transparencia</a>, para que nadie pueda cambiarla.
                  </p>

                  <p>
                    <strong class="text-texto">El bloque.</strong>
                    Los pesos se rehacen al cerrarse cada bloque de votos, así que los del bloque en curso aún no pesan. El bloque es mayor cuantas más contribuciones compiten, y algo menor cuantos más votos se esperan.
                  </p>

                  <!-- Lo que mide el bloque de este comicio y cómo va, sin la
                       cuenta de la que sale, que dan Transparencia, con el
                       libro, y el formato de los documentos. -->
                  <p data-bloque>
                    @let b = servicio.bloqueSorteo();
                    @let emitidos = b.emitidos === 1 ? 'un voto emitido' : (b.emitidos | conMillares) + ' votos emitidos';
                    @if (b.m === 1) {
                      <!-- Con pocas contribuciones el bloque mide uno: los
                           pesos se rehacen tras cada voto, y se dice. Lo de
                           encima vale también con bloques de uno. -->
                      En este comicio, que lleva {{ emitidos }}, cada bloque mide un voto, porque compiten pocas contribuciones: los pesos se rehacen tras cada voto, sin bloques que esperar.
                    } @else {
                      En este comicio, que lleva {{ emitidos }}, los pesos se rehacen cada {{ b.m }} votos.
                      @if (b.corte) {
                        Pesan {{ b.corte | conMillares }}, los de los bloques ya cerrados, y el bloque en curso lleva {{ b.enCurso }} de {{ b.m }}.
                      } @else {
                        Aún no pesa ningún voto: los primeros contarán al cerrarse el primer bloque, que lleva {{ b.enCurso }} de {{ b.m }}.
                      }
                    }
                  </p>

                  <p class="pt-1 border-t border-borde">
                    <strong class="text-texto">Lo que no verás aquí.</strong> El peso de estas dos diría cuál va ganando, y ese resultado provisional no se publica. Al cerrarse la votación, cualquiera podrá rehacer todos los pesos con lo que publique <a routerLink="/auditoria" fragment="comparaciones" class="enlace font-semibold">Transparencia</a>.
                  </p>

                  <p>
                    Algo se intuye: como el sorteo saca más lo que el grupo va prefiriendo, las que más te salen suelen ir por delante, y unos pocos que juntaran sus duelos lo verían mejor. Es el precio de que el resultado se afine donde importa.
                  </p>
                </div>
            </app-desplegable>
          } @else if (!servicio.dueloQueServir()) {
            <!-- Quien ya tiene un duelo propuesto puede votarlo; esto es para
                 quien pediría uno nuevo, en lugar de una carga sin fin. -->
            <app-cartel titulo="La sala ya no sirve más duelos">
              <app-icono icono nombre="aviso" />
              Cada uno {{ VOTO_QUE_NO_CABE }}. La clasificación se publicará en <a routerLink="/auditoria" fragment="referentes" class="enlace font-semibold">Referentes</a> el {{ servicio.momentoDelHito('finVotacion') }}.
            </app-cartel>
          } @else {
            <!-- Sin pareja aún. Dura un instante, salvo si no se puede guardar,
                 que entonces no se sirve ninguna. Es una frase y no un círculo,
                 para que la entienda también quien no ve. -->
            <p role="status" class="max-w-lectura text-texto-suave">{{ servicio.guardadoFallido() ? 'El siguiente duelo saldrá en cuanto se pueda guardar: pulsa «Reintentar guardado».' : 'Buscando el siguiente duelo…' }}</p>
          }
        </div>
      </main>

      <app-aviso [texto]="aviso.texto()" />

      <app-pie />
    </div>
  `
})
export class VotacionComponent implements OnInit {
  servicio = inject(PolivozService);
  readonly DIAS_DE_OLVIDO = DIAS_DE_OLVIDO;
  protected readonly armazon = inject(Armazon);
  readonly rotuloDeReferentes = rotuloDeReferentes;
  readonly rotuloDePublicar = rotuloDePublicar;
  protected readonly CENSO_FIABLE = CENSO_FIABLE;
  protected readonly SIN_NADA_QUE_ORDENAR = SIN_NADA_QUE_ORDENAR;
  protected readonly TRANSPARENCIA_SIN_COTEJO = TRANSPARENCIA_SIN_COTEJO;
  protected readonly tituloSinVotacion = tituloSinVotacion;
  readonly VOTO_QUE_NO_CABE = VOTO_QUE_NO_CABE;

  // Cerrada la votación, la salida a los Referentes: si hubo clasificación y
  // Transparencia se abre a esta sesión (`Armazon.abriria`). Al alta sin
  // cotejar no se le ofrece: su guardián la devolvería a Inicio.
  readonly aLosReferentes = computed(() => !this.servicio.sinClasificacion() && this.armazon.abriria('/auditoria'));

  pareja = signal<[ContribucionEnDuelo, ContribucionEnDuelo] | null>(null);
  elegida = signal<'A' | 'B' | null>(null);

  // Si la pareja es larga (más de 280 caracteres el más largo de sus dos
  // textos) o muy larga (más de 600): manda el más largo, para que las dos
  // tarjetas lleven la misma letra. Caracteres como los cuenta el tope de la
  // contribución (`caracteresDe`): en unidades UTF-16, un texto con emojis
  // bajaría de letra antes de llegar.
  readonly largoDeLaPareja = computed(() => {
    const par = this.pareja();
    const n = par ? Math.max(caracteresDe(par[0].texto), caracteresDe(par[1].texto)) : 0;
    return n > 600 ? 'muy-largo' : n > 280 ? 'largo' : null;
  });

  // Por qué no está en el censo, como en su Inicio; o, con el alta en la cola
  // y el censo ya fijado sin ella, que cotejarla no la metería en este.
  readonly fueraDelCenso = computed(() => avisoFueraDelCenso(this.servicio.porQueFueraDelCenso())
    || (this.servicio.censoFijadoSinCotejo() ? avisoCensoFijadoSinCotejo(this.servicio.quienMeCoteja()) : ''));

  // Por qué no se vota: la razón que dan los Inicios, como oración propia.
  readonly porQueNoSeVota = computed(() => {
    if (!this.servicio.sinVotacion()) return '';
    const razon = porQueNoSeVota(this.servicio.contribucionesVivas());
    return razon[0].toUpperCase() + razon.slice(1) + '.';
  });

  readonly fase = this.servicio.fase;

  // Qué muestra la sala, por orden de prioridad. Se decide aquí y no en la
  // plantilla porque también lo consulta el contador. El caso sin pareja (ya no
  // cabe un duelo, o se está sirviendo) lo decide la plantilla, con la
  // derivada del servicio que también leen «Ahora» y el perfil
  // (`dueloQueServir`).
  readonly vista = computed(() => {
    const s = this.servicio;
    const motivo = s.motivoSinParticipar();
    const terminada = this.fase() === 'Clasificación';
    // Con el alta en la cola y el censo ya fijado sin ella, activar no abriría
    // esta sala: se dice como a quien el censo deja fuera.
    if ((motivo === 'fuera-del-censo' || s.censoFijadoSinCotejo()) && !terminada) return 'fuera-del-censo';
    // Sin techo, activar la cuenta no abriría la sala: se dice el techo antes
    // que la cuenta. Tampoco en su último medio minuto, cuando ya no sirve otro
    // duelo: se dice eso, sin la tarjeta que promete votar (`dueloQueServir`).
    if (motivo === 'sin-verificar' && !terminada
      && !(this.fase() === 'Votación' && (s.limiteEfectivo() === 0 || !s.dueloQueServir()))) return 'sin-verificar';
    if (antesDe(this.fase(), 'Votación')) return 'antes';
    if (terminada) return 'terminada';
    // Quien votó antes de que el techo cayera a cero sí juzgó: su voto sigue.
    if (s.limiteEfectivo() === 0) return s.actividadPropia().votosDados ? 'gracias' : 'sin-techo';
    if (!s.comparacionesPorJuzgar()) return 'gracias';
    return this.pareja() ? 'duelo' : 'sin-pareja';
  });

  // Sin techo no hay cuenta, como en el Inicio: «0/0» con la barra vacía
  // sugeriría una espera sin fin, y «1/0», tras una retirada, no diría nada.
  readonly contadorVisible = computed(() =>
    !this.servicio.motivoSinParticipar() && this.fase() === 'Votación' && this.servicio.limiteEfectivo() > 0);

  // Si el aviso del voto público está desplegado (en el teléfono va plegado).
  // Lo desplegado va delante de su «Por qué», que baja con él: la página sigue
  // al botón.
  readonly verAviso = signal(false);
  alternarAviso(boton: HTMLElement) {
    this.verAviso.update(v => !v);
    seguirAlBoton(boton, this.inyector);
  }

  // El rótulo de la barra: el lado elegido, con su número en el libro.
  readonly rotuloBarra = computed(() => {
    const par = this.pareja();
    const lado = this.elegida();
    return par && lado ? `Gana ${par[lado === 'A' ? 0 : 1].id}` : '';
  });

  // Cuándo se propuso este duelo. Nulo sin pareja o con el emparejamiento ya
  // cerrado: en los dos casos no hay espera.
  propuestoEl = computed(() => {
    const par = this.pareja();
    return par ? this.servicio.propuestoEl(par[0].id, par[1].id) : null;
  });

  // La espera obligatoria del duelo (`ui/espera.ts`). El reloj lo lleva el
  // libro: `propuestoEl` da cuándo se sirvió la fila «A vs. B» que escribió el
  // sorteo. Al cumplirse, pone en hora al servicio, que da las firmas con la de
  // su latido.
  private readonly espera = esperaDeLaSala('votar', (ahora) => {
    const desde = this.propuestoEl();
    return desde === null ? 0 : esperaRestanteMs(desde, ahora);
  }, () => this.servicio.ponerEnHora());
  readonly esperando = this.espera.esperando;

  // Las dos firmas, que el servicio da al cumplirse la espera, la misma que
  // exige el voto: el duelo llega sin ellas (`proponerComparacion`).
  firmas = computed(() => {
    const par = this.pareja();
    return par && !this.esperando() ? this.servicio.firmasDelDuelo(par[0].id, par[1].id) : null;
  });

  readonly textoEspera = this.espera.texto;
  readonly avisoEspera = this.espera.motivo;

  // Lo que se anuncia: dos estados, sin la cifra, para que la región no cambie
  // cada segundo. El segundo, con las firmas: a la vista se destapan entonces, y
  // quien escucha, sin oírlas, volvería a cada tarjeta a buscar la suya.
  anuncioEspera = computed(() => {
    const par = this.pareja(), firmas = this.firmas();
    if (!par) return '';
    return firmas ? `Ya puedes emitir tu voto. Firmas destapadas: la ${par[0].id} es de ${firmas[0]} y la ${par[1].id}, de ${firmas[1]}.`
      : `Espera ${ESPERA_DEL_VOTO_EN_LETRA} para votar.`;
  });

  readonly LADOS = ['A', 'B'] as const;
  readonly haMarcadoTexto = haMarcadoTexto;

  private readonly raiz: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly inyector = inject(Injector);
  private readonly enfocar = enfocador();
  private readonly barra = viewChild(BarraConfirmarComponent);
  verSorteo = signal(false);

  // Parejas distintas que esta persona puede juzgar. No es el techo, que es
  // común y lo fija el reparto de quien firma.
  paresPosibles(): number {
    return parejasDistintas(this.servicio.contribucionesJuzgables());
  }

  // Si firmó contribución: entonces la explicación del reparto dice por qué
  // tiene un candidato menos.
  firmante(): boolean {
    return this.servicio.actividadPropia().firmadas > 0;
  }

  // La cuenta se acaba de activar en la sala: se propone ahora el duelo, que
  // solo se propone a quien puede votarlo, y el foco pasa a él porque el botón
  // que lo tenía ya no existe. Antes de la Votación no hay duelo: pasa al
  // cartel que dice cuándo se abre.
  alVerificarse() {
    this.recienVerificada.encender();
    if (this.fase() === 'Votación') {
      this.cargarPareja();
      this.enfocarElPaso();
      return;
    }
    this.enfocar('app-cartel h2', 'main');
  }
  readonly recienVerificada = trasActivarse();

  // Si la Votación se abre con la sala abierta (a las 12:00 o con la banda del
  // día de la DEMO), se pide el duelo que `ngOnInit` no pudo pedir. Si ya había
  // uno pendiente, `proponerComparacion` lo devuelve sin escribir otra fila.
  // Igual si vuelve a caber uno: llevado atrás el día desde el último medio
  // minuto, la sala dejaría «Buscando el siguiente duelo…» sin buscarlo.
  private readonly enVotacion = computed(() => this.fase() === 'Votación');

  constructor() {
    // Con el guardado fallando no se sirve ningún duelo (`proponerComparacion`):
    // en cuanto vuelve a guardarse, se pide.
    effect(() => {
      if (!this.enVotacion() || !this.servicio.dueloQueServir() || this.servicio.guardadoFallido()) return;
      untracked(() => { if (!this.pareja()) this.cargarPareja(); });
    });
    // Si la Votación se cierra con el foco en la sala, lo que lo tenía se va:
    // pasa al cartel que dice que se cerró.
    effect(() => {
      if (this.enVotacion() || !this.raiz.nativeElement.contains(document.activeElement)) return;
      untracked(() => this.enfocar('app-cartel h2', 'main'));
    });
  }

  ngOnInit() {
    // Cada duelo arranca su cuenta en `cargarPareja`.
    this.cargarPareja();
  }

  cargarPareja() {
    this.elegida.set(null);
    // El servicio sortea y anota el duelo en el acto, y se pinta sin vaciar
    // antes la sala, que perdería el foco. Si no da ninguno, el anterior
    // tampoco se queda.
    this.pareja.set(this.servicio.proponerComparacion());
    // La hora se actualiza después de crear el duelo; con la anterior, el
    // primer texto mostraría treinta y un segundos.
    this.espera.enHora();
  }

  private enfocarElPaso() {
    // Sin otra pareja, el foco va al título del cartel que dice por qué; sin
    // cartel, si no se puede guardar, a la sala.
    if (!this.pareja()) { this.enfocar('app-cartel h2', 'main'); return; }
    afterNextRender(() => {
      const host = this.raiz.nativeElement;
      const sala = host.querySelector<HTMLElement>('main');
      // Se enfoca sin el desplazamiento del navegador, que centra lo que cree
      // tapado. Con un lado elegido, el foco va a la barra deslizante y la
      // página se mueve lo justo para verla entera sobre lo que se clava abajo.
      if (this.elegida()) {
        const deslizante = host.querySelector<HTMLElement>('[role="slider"]') ?? sala;
        deslizante?.focus({ preventScroll: true });
        deslizante?.scrollIntoView({ block: 'nearest' });
        // Y si la barra, clavada, tapa el pie de alguna de las dos, donde va su
        // firma, la página baja lo que le tape, para que se vote con las dos
        // firmas a la vista; si no caben con la cabecera de la elegida, solo
        // con la firma de esta. Si tampoco cabe, no se mueve.
        const elegida = host.querySelector('[data-elegida]')?.getBoundingClientRect();
        const barra = host.querySelector('[data-confirmar]')?.getBoundingClientRect();
        if (elegida && barra) {
          const pies = [...host.querySelectorAll('[data-duelo]')].map(t => t.getBoundingClientRect().bottom);
          const tapado = [Math.max(...pies), elegida.bottom].map(pie => pie - barra.top)
            .find(t => t > 0 && elegida.top - t >= banda().arriba);
          if (tapado) window.scrollBy(0, tapado);
        }
        return;
      }
      const texto = host.querySelector<HTMLElement>('[data-texto-del-voto]');
      const tarjeta = texto?.closest<HTMLElement>('[data-duelo]');
      if (!texto || !tarjeta) { sala?.focus(); return; }
      // Con pareja nueva, el foco va a su primera tarjeta, y su texto se ve desde
      // la cabecera, que lleva el número que dirá la barra. Si la cabecera queda
      // tapada arriba, la página sube hasta ella; si no, baja lo justo para
      // ver su pie, que lleva la firma, y si ya se ve, no se mueve. El primer
      // renglón del texto nunca queda bajo lo que se clava abajo: si no cabe
      // con la cabecera, cede la cabecera.
      tarjeta.focus({ preventScroll: true });
      // Lo que se clava abajo se mide ahora: el alto que publicó la barra de
      // confirmar (`reservarAlto`) es el de antes del voto, y con la letra
      // grande la pista que sustituye a la deslizante es más alta. Donde no se
      // clava, no cuenta.
      this.barra()?.medirAlto();
      const { arriba, abajo } = banda();
      const { top: cabecera, bottom: pie } = tarjeta.getBoundingClientRect();
      const renglon = texto.getBoundingClientRect().top + (parseFloat(getComputedStyle(texto).lineHeight) || 0);
      const desvio = Math.max(renglon - abajo, cabecera < arriba ? cabecera - arriba : Math.max(0, Math.min(pie - abajo, cabecera - arriba)));
      if (desvio) window.scrollBy(0, desvio);
    }, { injector: this.inyector });
  }

  elegir(option: 'A' | 'B') {
    this.elegida.set(option);
    this.enfocarElPaso();
  }

  // Elegir pulsando la tarjeta. Volver a pulsar la elegida no deshace la
  // elección (para eso se pulsa fuera). La barra está fuera de las tarjetas,
  // así que soltarla no elige un lado en la pareja siguiente.
  elegirLado(lado: 'A' | 'B') {
    if (this.elegida() === lado || (this.elegida() && this.cierraLoDeEncima)) return;
    this.elegir(lado);
  }

  // Si el gesto empezó con el menú de la cuenta o, en el teléfono, la hoja del
  // día abiertos encima: es para cerrarlos, y ni cambia de lado ni deshace la
  // elección. Lo que se toca fuera de ellos es casi siempre una tarjeta, y se
  // votaría por la otra. Se mira al apretar: al soltar ya se han cerrado.
  private cierraLoDeEncima = false;

  // Pulsar fuera de las tarjetas y de la barra deshace la elección. Se usa
  // `pointerdown` y no `click`, porque un arrastre del deslizador puede
  // soltarse fuera. Con el dedo cuenta al levantarlo (`pointerup`, que llega a
  // donde empezó el gesto): si desliza la página para releer, el navegador
  // cancela el gesto y la elección sigue. No mueve el foco. Los avisos de abajo
  // no son fuera: tras un voto que no se guardó, pulsar «Reintentar guardado»
  // conserva la elección. Ni un botón o un enlace, que hacen lo suyo: abrir un
  // «Por qué», el menú de la cuenta o la hoja del día mientras corre la espera
  // no es desistir, y con el teclado tampoco lo es. Ni la barra de
  // desplazamiento del navegador, que da `<html>`.
  alPulsarFuera(evento: PointerEvent) {
    if (evento.type === 'pointerdown') this.cierraLoDeEncima = !!document.querySelector('app-menu [aria-expanded="true"]' + (this.armazon.telefono() ? ', #dia-demo' : ''));
    if (this.cierraLoDeEncima || evento.type !== (evento.pointerType === 'mouse' ? 'pointerdown' : 'pointerup')) return;
    const destino = evento.target as HTMLElement | null;
    if (destino === document.documentElement || destino?.closest?.('[data-duelo], [data-confirmar], [data-avisos-abajo], a, button')) return;
    this.deshacerEleccion(false);
  }

  // Lo mismo con Escape (decálogo E.2, participación accesible). Con un
  // arrastre en curso, el primer Escape suelta el gesto y el siguiente deshace.
  //
  // El Escape que calla un globo de la barra se queda en eso (`pistas.ts`).
  alPulsarEscape(evento?: Event) {
    if (evento && escapesDeUnaPista.has(evento)) return;
    this.deshacerEleccion(true);
  }

  // Deshace la elección. Con el ratón, el foco no se mueve; con el teclado,
  // vuelve al botón de la tarjeta elegida.
  private deshacerEleccion(devolverFoco: boolean) {
    const lado = this.elegida();
    if (!lado) return;
    this.elegida.set(null);
    if (!devolverFoco) return;
    afterNextRender(() => {
      const tarjetas = this.raiz.nativeElement.querySelectorAll<HTMLElement>('[data-duelo]');
      tarjetas[lado === 'A' ? 0 : 1]?.querySelector('button')?.focus();
    }, { injector: this.inyector });
  }

  readonly aviso = new Aviso();

  confirmarVoto() {
    const par = this.pareja();
    const lado = this.elegida();

    if (par && lado) {
      const [gana, pierde] = lado === 'A' ? par : [par[1], par[0]];
      const emitido = this.servicio.votar(gana.id, pierde.id);
      // El cierre puede caer entre el último latido y la barra, que sin este
      // aviso se iría como con un voto bueno.
      if (emitido === 'fuera-de-plazo') this.aviso.di('Tu voto no se ha emitido: la votación se cerró antes de que lo confirmaras.');
      if (emitido !== 'ok') return;
      const emitidos = this.servicio.actividadPropia().votosDados;
      const techo = this.servicio.limiteEfectivo();
      // Se anuncia otra pareja solo si llegó: en el último medio minuto no
      // sale.
      this.cargarPareja();
      this.aviso.di(`Voto registrado: ${emitidos} de ${techo}.${this.pareja() ? ' Sale otra pareja.' : ''}`);
      this.enfocarElPaso();
    }
  }
}
