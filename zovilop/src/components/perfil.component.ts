import { Component, inject, computed, linkedSignal, signal } from '@angular/core';
import { RecuadroComponent } from './ui/recuadro.component';
import { InterruptorComponent } from './ui/interruptor.component';
import { CHAPA_DE_CUENTA, ChapaDirective } from './ui/chapa.directive';
import { alguienQueCoteja, noSeGuardo, rotuloDePublicar, rotuloDeVotar } from './ui/rotulos';
import { BotonDirective } from './ui/boton.directive';
import { RouterLink } from '@angular/router';
import { PolivozService } from '../services/polivoz.service';
import { DeslizadorComponent } from './ui/deslizador.component';
import { PieComponent } from './ui/pie.component';
import { EncabezadoComponent, migaDeLaCuenta } from './ui/encabezado.component';
import { IconoComponent } from './ui/icono.component';
import { alLlegarAlFragmento } from './ui/indice-local.component';
import { OpcionesComponent } from './ui/opciones.component';
import { inicialesDe } from './ui/menu.component';
import { TEMAS, LETRAS, type Tema, type Letra } from './ui/aparato';
import { temaElegido, letraElegida, correctorActivo, atajosEncendidos, aplicarTema, aplicarLetra, aplicarCorrector, cambiosDeOtraPestana } from './ui/preferencias';
import { atajosActivos, ponerAtajos } from './ui/atajo';
import { ConstanciaDeLlegada } from './ui/aviso.component';
import { Armazon } from './ui/armazon';
import { CierreDeSesion } from './ui/cierre-de-sesion';
import { enumeracion } from '../services/nucleo';
import { recordatoriosPorCorreo } from '../services/recordatorios';
import { DIAS_DE_OLVIDO } from '../services/reglas';
import { enfocador } from './ui/foco';
import { conMillares } from '../services/cifras';
import { avisoDeLaCola, avisoFueraDelCenso } from './ui/avisos';

// Mi perfil: la ficha de la cuenta (nombre, casa, estado y vínculo), la
// actividad en el comicio, los ajustes agrupados según dónde se guardan, el
// derecho al olvido y el cierre de sesión.
//
// Desde 1024 px, en dos columnas: la cuenta a la izquierda; los ajustes y las
// acciones, a la derecha. Cada sección abre con su filete y su epígrafe, sin
// caja, también la del derecho al olvido: el rojo queda para su acto, que no
// tiene vuelta. Dentro, como en un Inicio, el pelo separa las filas y no las
// abre ni las cierra: lo que abre es el filete de la sección.
@Component({
  selector: 'app-perfil',
  imports: [RecuadroComponent, InterruptorComponent, ChapaDirective, BotonDirective, RouterLink, DeslizadorComponent, PieComponent, EncabezadoComponent, IconoComponent, OpcionesComponent],
  template: `
    <div class="pantalla">
      <main class="cuerpo-pantalla">
        <!-- La miga es la casa de la cuenta: en otra casa, la misma persona
             tiene otra cuenta. Para los roles del servicio, el servicio, nunca
             la casa que se visita. -->
        <app-encabezado [miga]="miga()" titulo="Mi perfil" />

        <div class="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[22rem_minmax(0,var(--container-lectura))] lg:items-start">
          <div class="min-w-0 space-y-10">

            <!-- La ficha, con el nombre como título. El nombre no se edita: es
                 la firma de lo que se publica y se vota, y hacerlo editable
                 sugeriría un anonimato que no existe. Las iniciales, como en
                 el menú de la cuenta, se ocultan al lector de pantalla. Si
                 junto a ellas no caben 10 rem de nombre y puesto, estos pasan
                 debajo, a todo lo ancho, para que el puesto quepa en un
                 renglón con la letra grande. -->
            <section data-ficha aria-labelledby="ficha-nombre" class="filete">
              <div class="flex flex-wrap items-center gap-4">
                <span aria-hidden="true" class="shrink-0 w-14 h-14 rounded-full bg-primario text-sobre-primario flex items-center justify-center text-titulo-4">{{ iniciales() }}</span>
                <div class="min-w-0 grow basis-40">
                  <h2 id="ficha-nombre" class="text-titulo-3 text-texto">{{ servicio.miNombre() }}</h2>
                  <p class="mt-0.5 text-pequeno text-texto-suave">{{ puesto() }}</p>
                </div>
              </div>

              <!-- El Técnico y la Dirección no pertenecen a una casa: en vez de
                   estado y vínculo, se dice lo que su puesto no hace. -->
              @if (delServicio()) {
                <p class="mt-4 text-pequeno text-texto-suave">{{ servicio.miRol() === 'Propietario' ? 'Diriges el servicio: no perteneces a ninguna organización cliente, y no publicas ni votas en ninguna.' : 'Como Técnico atiendes a todas las organizaciones clientes, y no publicas ni votas en sus comicios.' }}</p>
              } @else {
                <dl class="mt-5 pt-5 border-t border-borde space-y-5">
                  <div>
                    <dt class="text-pequeno text-texto-suave">Estado de la cuenta</dt>
                    <dd class="mt-1.5">
                      @switch (cuenta().estado) {
                        @case ('VERIFICADA') {
                          <span zvChapa="verificada">
                            <app-icono nombre="visto" [tamano]="12" />
                            Activada
                          </span>
                        }
                        @case ('CODIGO_EMITIDO') {
                          <!-- Al Inicio de la sesión, que no siempre es el de
                               participación: quien fundó la casa como
                               Anfitrión tiene el suyo, y /panel pasaría esa
                               sesión, en silencio, a participar. -->
                          <a [routerLink]="armazon.inicio()" zvChapa="codigo-emitido">
                            Cotejada: actívala en Inicio
                          </a>
                        }
                        @default {
                          @let chapa = CHAPA_DE_CUENTA[cuenta().estado];
                          <span [zvChapa]="chapa.chapa">{{ chapa.rotulo }}</span>
                        }
                      }
                    </dd>
                    <!-- Un alta declinada se explica: quién la declinó, por
                         qué y quién puede devolverla a la cola, que es quien
                         puede cotejarla («quienMeCoteja»). -->
                    @if (cuenta().estado === 'RECHAZADA') {
                      <dd class="mt-2 text-pequeno text-texto-suave">
                        {{ cuenta().declinadaPor }} declinó tu alta: «{{ cuenta().motivo }}». Queda firmado en el registro administrativo, y@if (servicio.quienMeCoteja().rol === 'Gestor') { cualquier Gestor o el Anfitrión de tu casa puede devolverla a la cola.} @else { el Anfitrión de tu casa puede devolverla a la cola.}
                      </dd>
                    }
                  </div>
                  <!-- El vínculo decide en qué comicios se participa, así que
                       no es editable: se dice quién puede cambiarlo. Junto al
                       declarado, una nota en color de aviso dice que está sin
                       cotejar. El espacio previo a la nota es duro: entre dos
                       etiquetas, Angular lo elimina. -->
                  <div>
                    @if (miFila()?.vinculo; as vinculo) {
                      <dt class="text-pequeno text-texto-suave">Vínculo cotejado</dt>
                      <dd class="mt-0.5 font-medium text-texto">{{ vinculo }}</dd>
                    } @else if (miFila()?.vinculoDeclarado; as declarado) {
                      <dt class="text-pequeno text-texto-suave">Vínculo declarado</dt>
                      <dd class="mt-0.5"><span class="font-medium text-texto">{{ declarado }}</span><span class="text-pequeno text-aviso">&nbsp;· {{ cuenta().estado === 'RECHAZADA' ? 'sin cotejar' : 'a la espera de cotejo' }}</span></dd>
                    }
                    <dd class="nota-campo max-w-lectura">El vínculo decide en qué comicios entras, así que no lo cambias tú: lo coteja {{ quienCotejaElVinculo() }}, y cada cambio queda firmado.</dd>
                  </div>
                </dl>
              }
            </section>

            <!-- Lo hecho frente a lo posible: una contribución de una, y las
                 comparaciones frente al techo común, que da el servicio. Antes
                 de congelarse la lista el techo cambia con cada firma, y se
                 muestra el máximo del comicio. -->
            @if (!delServicio()) {
              <section aria-labelledby="tu-actividad" class="filete">
                <h2 id="tu-actividad" class="epigrafe">Tu actividad</h2>
                @if (servicio.nombreDelComicio(); as comicio) {
                  <p class="mt-1 text-pequeno text-texto-suave">En {{ comicio }}</p>
                }
                <!-- Sin sala que vaya a abrírsele en este comicio, ni nada
                     hecho en él, no hay nada posible frente a lo que ponerlo:
                     se dice el porqué. -->
                @if (sinSala(); as porque) {
                  <p data-actividad-fuera class="mt-4 max-w-lectura text-pequeno text-texto">{{ porque }}</p>
                } @else {
                  <!-- Las dos cifras se apilan si no caben en fila, para que
                       «Comparaciones» no se corte con letra muy grande. Cada
                       cuenta va con su barra a la vista y con «de» al oído. -->
                  <ul role="list" class="mt-4 flex flex-wrap gap-x-8 gap-y-6">
                    <li data-dato="contribuciones" class="flex-1 basis-36 min-w-0">
                      <span data-cifra aria-hidden="true" class="block font-serif text-titulo-2 text-texto tabular-nums">{{ servicio.actividadPropia().firmadas }}/1</span>
                      <span data-cuenta-oida class="sr-only">{{ servicio.actividadPropia().firmadas }} de 1</span>
                      <span data-etiqueta class="block text-pequeno text-texto-suave">Contribuciones</span>
                      @if (servicio.miPuesto(); as mio) {
                        <p data-mi-puesto class="mt-2 text-pequeno text-texto">Puesto {{ mio.puesto }} de {{ mio.de }}@if (mio.referente) {, entre los referentes}</p>
                      }
                      @if (miContribucion(); as id) {
                        <a routerLink="/auditoria" [queryParams]="{ contribucion: id }" fragment="contribuciones" data-mi-contribucion data-no-imprimir class="enlace diana mt-2 inline-block text-pequeno font-semibold text-texto">Verla publicada</a>
                      }
                      @if (porFirmar()) {
                        <a routerLink="/publicar" data-no-imprimir class="enlace diana mt-2 inline-block text-pequeno font-semibold text-texto">{{ rotuloDePublicar(0, servicio.conBorradorPropio()) }}</a>
                      }
                    </li>
                    <li data-dato="comparaciones" class="flex-1 basis-36 min-w-0">
                      <span data-cifra aria-hidden="true" class="block font-serif text-titulo-2 text-texto tabular-nums">{{ cuentaDeComparaciones() }}</span>
                      <span data-cuenta-oida class="sr-only">{{ cuentaDeComparacionesOida() }}</span>
                      <span data-etiqueta class="block text-pequeno text-texto-suave">{{ rotuloDeComparaciones() }}</span>
                      <!-- Tras la clasificación, el enlace al libro; la cifra
                           es la de su filtro («Ver solo mis 9 votos»). -->
                      @if (servicio.resultadosPublicos() && servicio.actividadPropia().votosDados > 0) {
                        <a routerLink="/auditoria" [queryParams]="{ votante: servicio.numeroEnElCenso({ nombre: servicio.miNombre() }) }" fragment="comparaciones" data-no-imprimir class="enlace diana mt-2 inline-block text-pequeno font-semibold text-texto">Comprobarlas en el libro</a>
                      }
                      @if (porJuzgar()) {
                        <a routerLink="/votar" data-no-imprimir class="enlace diana mt-2 inline-block text-pequeno font-semibold text-texto">{{ rotuloDeVotar(servicio.actividadPropia().votosDados) }}</a>
                      }
                    </li>
                  </ul>
                }
              </section>
            }
          </div>

          <!-- Con hueco entre secciones, no con margen: en papel no sale el
               cierre de sesión, y un margen sobrante abriría otra hoja en
               blanco. -->
          <div class="min-w-0 flex flex-col gap-10">
            <!-- Ajustes en dos grupos, según dónde se guardan:
                   - los del dispositivo (Apéndice F.7), en el navegador
                     (preferencias.ts): se mantienen al cerrar sesión o
                     reiniciar la DEMO, y valen en todas sus pestañas;
                   - el de la cuenta, con la cuenta.
                 Si el navegador no deja guardar nada (polivoz.service.ts,
                 «soloEnMemoria»), duran hasta que se recarga la pestaña. En
                 papel no sale ninguno: son mandos, no constancia de la
                 cuenta. -->
            <section data-no-imprimir aria-labelledby="en-este-dispositivo" class="filete">
              <h2 id="en-este-dispositivo" class="epigrafe">En este dispositivo</h2>
              @if (servicio.soloEnMemoria) {
                <p data-solo-en-memoria class="mt-1 max-w-lectura text-pequeno text-texto-suave">Este navegador no deja guardar estas preferencias: valen en esta pestaña hasta que la recargues.</p>
              } @else {
                <p class="mt-1 max-w-lectura text-pequeno text-texto-suave">Estas preferencias se quedan en este navegador, aunque cierres la sesión, y valen en todas sus pestañas.</p>
              }
              <div class="mt-4 filas-separadas">
                <div class="py-5 first:pt-0">
                  <h3 id="ajuste-tema" class="text-base font-semibold text-texto">Tema</h3>
                  <p id="ajuste-tema-nota" class="text-texto-suave text-pequeno mb-4">Claro u oscuro, o el mismo que use tu dispositivo.</p>
                  <app-opciones nombre="tema" [opciones]="temas" [valor]="tema()" rotuladoPor="ajuste-tema" descritoPor="ajuste-tema-nota" (elegido)="elegirTema($event)" />
                </div>

                <div class="py-5">
                  <h3 id="ajuste-letra" class="text-base font-semibold text-texto">Tamaño de la letra</h3>
                  <p id="ajuste-letra-nota" class="text-texto-suave text-pequeno mb-4">Agranda el texto de toda la aplicación, a partir del tamaño de tu navegador.</p>
                  <app-opciones nombre="letra" [opciones]="letras" [valor]="letra()" rotuladoPor="ajuste-letra" descritoPor="ajuste-letra-nota" (elegido)="elegirLetra($event)" />
                </div>

                <!-- Como el botón del pie, la fila de los atajos no sale en
                     pantalla táctil, salvo si al entrar estaban apagados (en
                     una tableta con teclado se apagan con «?»). Va antes del
                     corrector: si se escondiera en último lugar, la fila de
                     antes dejaría su pelo al pie, sin nada que separar. -->
                <div class="relative py-5 flex items-start justify-between gap-6" [class.con-teclado]="!atajosApagadosAlEntrar">
                  <div class="min-w-0">
                    <h3 class="text-base font-semibold text-texto">Atajos de una tecla</h3>
                    <p class="max-w-lectura text-texto-suave text-pequeno">«/» lleva al buscador y «?» abre la lista de atajos, sin Control. Si saltan sin querer, por ejemplo al dictar, apágalos.</p>
                  </div>
                  <button [zvInterruptor]="atajos()" (click)="alternarAtajos()" aria-label="Atajos de una tecla"></button>
                </div>

                <div class="relative py-5 last:pb-0 flex items-start justify-between gap-6">
                  <div class="min-w-0">
                    <h3 class="text-base font-semibold text-texto">Corrector ortográfico</h3>
                    <p class="text-texto-suave text-pequeno">Subraya las palabras que no reconoce mientras escribes. Lo pone tu navegador, con su diccionario.</p>
                  </div>
                  <button [zvInterruptor]="corrector()" (click)="alternarCorrector()" aria-label="Corrector ortográfico"></button>
                </div>
              </div>
            </section>

            <!-- Recordatorios por correo (Apéndice F.7). En la DEMO, la
                 preferencia se guarda sin efecto, y la marca lo dice bajo la
                 fila, para no desplazar el interruptor con letra grande. -->
            <section data-no-imprimir aria-labelledby="en-tu-cuenta" class="filete">
              <h2 id="en-tu-cuenta" class="epigrafe">En tu cuenta</h2>
              <div class="mt-4">
                <div class="relative flex items-start justify-between gap-6">
                  <div class="min-w-0">
                    <h3 class="text-base font-semibold text-texto">Notificaciones</h3>
                    <!-- Cuáles, uno a uno: «recordatorios», sin más, no dice
                         qué se enciende ni qué se apaga. -->
                    <p class="text-texto-suave text-pequeno">Recibe recordatorios por correo electrónico:</p>
                    <ul data-recordatorios class="mt-1 max-w-lectura list-disc pl-5 space-y-1.5 text-texto-suave text-pequeno">
                      @for (r of recordatorios(); track r) {
                        <li>{{ r }}</li>
                      }
                    </ul>
                  </div>
                  <button [zvInterruptor]="servicio.avisosPorCorreo()" (click)="servicio.alternarAvisosPorCorreo()" aria-label="Notificaciones por correo"></button>
                </div>
                <p class="mt-3 nota-demo">
                  <span class="recuadro-marca">DEMO</span>
                  <span>La preferencia se guarda, pero no se envía ningún correo: nada sale de tu navegador.</span>
                </p>
              </div>
            </section>

            <!-- Derecho al olvido: la persona desaparece y el comicio sigue
                 siendo auditable. -->
            @if (servicio.miRol() === 'Propietario') {
              <!-- La Dirección no tiene relevo ni votos o contribuciones que
                   borrar: no hay acto, solo una explicación. -->
              <section aria-labelledby="derecho-al-olvido" class="filete">
                <h2 id="derecho-al-olvido" class="epigrafe">Derecho al olvido</h2>
                <p class="mt-4 max-w-lectura text-pequeno text-texto">
                  La Dirección no participa: no publica, no vota ni figura en ningún censo, así que no deja rastro que olvidar. Sus actos, el marco del servicio y los nombramientos, son la constancia pública de cómo se gobierna el servicio, y se conservan.
                </p>
              </section>
            } @else {
              <section data-zona-de-peligro aria-labelledby="derecho-al-olvido" class="filete">
                <h2 id="derecho-al-olvido" class="epigrafe">Derecho al olvido</h2>
                @if (delServicio()) {
                  <!-- El Técnico no participa en ninguna casa: lo que el olvido
                       borra a quien vota no se le cuenta como suyo. -->
                  <p class="mt-4 max-w-lectura text-pequeno text-texto">
                    Es de quien participa en una casa: anula sus votos, retira su contribución y lo saca del censo. Como Técnico no publicas ni votas, y el censo de tu casa te incluye sin voto.
                  </p>
                } @else {
                  <p class="mt-4 max-w-lectura text-pequeno text-texto">
                    <span id="lo-que-se-lleva-el-olvido">Desaparecerás de esta casa en el acto: tu nombre, tu contribución y tus votos. No hay vuelta atrás.</span> Solo queda lo anónimo que hace falta para auditar en @if (auditable()) {<a routerLink="/auditoria" class="enlace">Transparencia</a>} @else {Transparencia}, lo que otros ya han recibido de ti, sin tu nombre, y lo que otros ya han descargado.
                  </p>
                  <ul class="mt-4 max-w-lectura list-disc pl-5 space-y-2 text-pequeno text-texto">
                    <li><strong class="font-semibold">Tus votos se anulan.</strong> Dejan de contar en la clasificación. Queda constancia anónima y fechada de cada anulación. Como el sorteo se repite con lo publicado, quien lo rehaga casi siempre puede deducir el sentido de cada voto anulado.</li>
                    <li><strong class="font-semibold">Tu contribución se retira.</strong> Sale de la votación y de la clasificación. Si la lista ya estaba congelada, su número permanece, sin texto y con tu número del censo como firma.</li>
                    <li><strong class="font-semibold">Tu cuenta desaparece.</strong> Sale del censo y deja de contar para el umbral. Con la lista ya congelada, queda solo su número, que lleva también el acta del olvido.</li>
                    <li><strong class="font-semibold">Tus mensajes se quedan en los buzones de los demás.</strong> Lo que escribiste lo conserva quien lo recibió, firmado por «Identidad olvidada», y lo que te escribieron sigue entre lo enviado por cada cual, sin tu nombre. Tu buzón se cierra con tu cuenta.</li>
                    <li><strong class="font-semibold">Tus avisos a la casa se quedan.</strong> Van firmados por «Identidad olvidada» y con tu nombre tachado: la casa entera los leyó.</li>
                    <li><strong class="font-semibold">Tu nombre se tacha.</strong> En las actas, en los mensajes, los avisos y las contribuciones de los demás, y en los nombres y los enunciados que pone la casa, donde aparezca y, si lleva apellido, también con otras mayúsculas o sin tildes. Un apodo, o solo el nombre de pila, se queda.</li>
                    <li><strong class="font-semibold">Solo en esta casa.</strong> Si tienes cuenta en otra, es otra cuenta, y allí sigues hasta que la olvides desde ella.</li>
                    <li><strong class="font-semibold">Lo ya descargado no vuelve.</strong> Quien guardó los documentos mientras se publicaban conserva su copia, y el olvido no la alcanza.</li>
                    <li><strong class="font-semibold">No es el olvido programado.</strong> Ese llega solo, a los {{ DIAS_DE_OLVIDO }} días del cierre de la votación: los documentos de cada comicio dejan de publicarse, y no se borra nada. Los mensajes no lo tienen, y duran lo que la casa.</li>
                  </ul>
                }
                <!-- El margen, en lo que hay dentro: en papel el botón no sale,
                     y un hueco con margen dejaría aire al pie de la sección. -->
                <div>
                  @if (rolDeConfianza(); as rol) {
                    <!-- Donde iría el botón, por qué no está: con su candado y
                         sin caja, porque no es un error, y con el relevo de su
                         rol, no el de los tres. -->
                    <p data-sin-olvido class="mt-6 max-w-lectura flex items-start gap-2 text-pequeno text-texto">
                      <app-icono nombre="candado" [tamano]="16" clase="mt-0.5 shrink-0 text-texto-suave" />
                      <span>Tu cuenta ejerce un rol de confianza, el de {{ rol }}, y un rol así no se deja con el olvido, sino con un relevo que firma otra persona. Para ejercer el olvido, tienes que dejar antes el rol, y nadie se releva a sí mismo: {{ relevoDe(rol) }}.</span>
                    </p>
                  } @else if (olvidoRechazado()) {
                    <app-recuadro data-olvido-rechazado tono="peligro" class="mt-6">
                      <p>No se ha borrado nada: el servicio no admite el olvido de esta cuenta tal como está ahora, por ejemplo si acaban de darle un rol de confianza o se ha cerrado la sesión. Vuelve a abrir tu perfil: dice qué falta.</p>
                    </app-recuadro>
                  } @else if (confirmandoOlvido()) {
                    <!-- El foco pasa a la barra al preguntar y vuelve al botón al
                         desistir (con «No, conservar mi cuenta» o Escape), para
                         que no caiga al principio de la página. La describen la
                         pregunta, que tiene encima, lo que se pierde, que abre la
                         sección, y lo que el cierre de la sesión descarta, si
                         quedó algo a medias («CierreDeSesion»). El botón que
                         desiste, debajo, con borde y de su ancho, dice el acto
                         con su «No», como en toda pregunta que confirma. -->
                    <div data-olvido class="mt-6 scroll-mb-4" (keydown.escape)="cancelarOlvido()">
                      @let aMedias = cierre.aMedias();
                      <p class="mb-4 max-w-lectura text-pequeno text-texto"><strong id="pregunta-del-olvido" class="font-semibold">¿Eliminar tu rastro de esta casa?</strong> El borrado es inmediato y no se deshace.
                        @if (aMedias) { <span id="lo-que-queda-a-medias">También cierra tu sesión, y descarta lo que dejaste a medias: {{ aMedias }}.</span> }</p>
                      <app-deslizador acto="Eliminar mi rastro" tono="peligro" [descritoPor]="'pregunta-del-olvido lo-que-se-lleva-el-olvido' + (aMedias ? ' lo-que-queda-a-medias' : '')" (confirmada)="olvidar()"></app-deslizador>
                      <button type="button" (click)="cancelarOlvido()" zvBoton="secundario" [tamano]="36" class="mt-3">No, conservar mi cuenta</button>
                    </div>
                  } @else {
                    @if (olvidoSinGuardar()) {
                      <app-recuadro tono="peligro" anuncio="alert" class="mt-6"><p>{{ OLVIDO_SIN_GUARDAR }}</p></app-recuadro>
                    }
                    <button type="button" data-olvidar (click)="abrirOlvido()" zvBoton="peligro" [tamano]="52" class="mt-6 w-full sm:w-auto">Eliminar mi rastro</button>
                  }
                </div>
              </section>
            }

            <!-- Está también en el menú de la cuenta: aquí, para no tener que
                 volver arriba. -->
            <div data-no-imprimir class="pt-6 border-t border-borde">
              <!-- Como en el menú de la cuenta: con algo a medias, el primer
                   clic dice qué se descarta y el segundo cierra
                   («CierreDeSesion»). -->
              <p data-descartes role="status" [class]="cierre.descartes() ? 'mb-3 max-w-lectura text-pequeno text-texto' : 'sr-only'">{{ cierre.descartes() }}</p>
              <button type="button" (click)="cierre.pulsar($event)" zvBoton="secundario" [tamano]="44">
                <app-icono nombre="salir" [tamano]="16" />
                {{ cierre.rotulo() }}
              </button>
            </div>
          </div>
        </div>
      </main>

      <app-pie />
    </div>
  `
})
export class PerfilComponent {
  servicio = inject(PolivozService);
  readonly cierre = new CierreDeSesion(this.servicio);
  protected readonly armazon = inject(Armazon);
  readonly CHAPA_DE_CUENTA = CHAPA_DE_CUENTA;
  readonly DIAS_DE_OLVIDO = DIAS_DE_OLVIDO;
  readonly rotuloDeVotar = rotuloDeVotar;
  readonly rotuloDePublicar = rotuloDePublicar;
  readonly recordatorios = computed(() => recordatoriosPorCorreo(this.servicio.miRol()));
  // Roles que no participan en ninguna casa: el Técnico y la Dirección.
  readonly delServicio = computed(() => !this.servicio.puedeParticipar());
  // Si «Transparencia», en lo que queda tras el olvido, lleva a ella: solo si
  // se le abre (`Armazon.abriria`), no al alta sin cotejar.
  readonly auditable = computed(() => this.armazon.abriria('/auditoria'));
  readonly miga = computed(() => migaDeLaCuenta(this.servicio));
  readonly iniciales = computed(() => inicialesDe(this.servicio.miNombre()));
  // El puesto de la cuenta y dónde lo ejerce. En una casa, es el de la cuenta y
  // no el modo de entrada: quien gobierna una casa lo sigue haciendo al votar.
  readonly puesto = computed(() => {
    const rol = this.servicio.miRol();
    if (rol === 'Propietario') return 'Propietario · Dirección del servicio';
    if (rol === 'Técnico') return 'Técnico · Personal del servicio';
    return `${this.servicio.rolDeConfianza() ?? rol} · ${this.servicio.nombreDeLaCasa()}`;
  });
  readonly cuenta = this.servicio.miCuenta;

  readonly miContribucion = computed(() => this.servicio.resultadosPublicos() ? this.servicio.miContribucion()?.id ?? null : null);
  // Lo que queda por hacer en la fase en curso, como en el Inicio
  // (`actoPendiente`). Sin cuenta activada no hay atajo: lo explica la chapa
  // del estado.
  readonly porFirmar = computed(() => this.servicio.actoPendiente() === 'firmar');
  readonly porJuzgar = computed(() => this.servicio.actoPendiente() === 'juzgar');
  // Sin nada hecho en el comicio y sin sala que vaya a abrírsele, el porqué:
  // «0/1» frente a una sala que no se le abrirá diría lo contrario que su
  // Inicio. Le pasa a quien está fuera del censo, con el alta declinada, o en
  // la cola con el censo ya fijado o con un vínculo que el ámbito no alcanza.
  readonly sinSala = computed(() => {
    const s = this.servicio;
    if (s.actividadPropia().firmadas || s.actividadPropia().votosDados) return '';
    if (s.motivoSinParticipar() === 'fuera-del-censo') return avisoFueraDelCenso(s.porQueFueraDelCenso());
    if (s.motivoSinParticipar() !== 'sin-verificar') return '';
    if (this.cuenta().estado === 'RECHAZADA') return 'Las salas están cerradas para ti mientras tu alta siga declinada.';
    return avisoDeLaCola(s);
  });

  // Con la lista congelada, sobre el techo común; sin techo, solo lo emitido,
  // como la sala y el Inicio, que no cuentan «1/0» ni «0/0».
  readonly cuentaDeComparaciones = computed(() => this.cuentaCon('/'));
  // La misma, al oído: con «de», que no depende de cómo diga la barra cada
  // lector de pantalla.
  readonly cuentaDeComparacionesOida = computed(() => this.cuentaCon(' de '));
  private cuentaCon(entre: string): string {
    const emitidos = this.servicio.actividadPropia().votosDados;
    if (!this.servicio.listaCongelada()) return `${conMillares(emitidos)}${entre}${conMillares(this.servicio.config().votosPorParticipante)}`;
    const techo = this.servicio.techoDeLoVotado();
    return techo ? `${conMillares(emitidos)}${entre}${conMillares(techo)}` : conMillares(emitidos);
  }
  readonly rotuloDeComparaciones = computed(() => {
    if (!this.servicio.listaCongelada()) return 'Comparaciones, como mucho';
    if (this.servicio.techoDeLoVotado()) return 'Comparaciones';
    return this.servicio.bloqueSorteo().emitidos ? 'Comparaciones: ya no caben más' : `Comparaciones: el comicio no ${this.servicio.fase() === 'Clasificación' ? 'llegó' : 'llega'} a votarse`;
  });

  // Su fila en el censo de la casa: de ahí, el vínculo cotejado o, si no lo hay,
  // el declarado.
  readonly miFila = computed(() => this.servicio.censoDeLaCasa().find(u => u.nombre === this.servicio.miNombre()));

  // Las preferencias del dispositivo. Tema, letra y corrector se leen de la
  // página al pintarse, y otra vez cuando otra pestaña elige; los atajos, de su
  // señal compartida.
  readonly temas = TEMAS;
  readonly letras = LETRAS;
  tema = linkedSignal<Tema>(() => { cambiosDeOtraPestana(); return temaElegido(); });
  letra = linkedSignal<Letra>(() => { cambiosDeOtraPestana(); return letraElegida(); });
  corrector = linkedSignal(() => { cambiosDeOtraPestana(); return correctorActivo(); });
  readonly atajos = atajosActivos;
  // Se mira al entrar, en la raíz, y no a cada cambio: si la fila se fuera al
  // encenderlos con ella, se llevaría el foco.
  readonly atajosApagadosAlEntrar = !atajosEncendidos();

  // La sala de publicación cerrada enlaza el olvido por su fragmento
  // (`#derecho-al-olvido`): lleva a su sección, que es la última, y no arriba.
  constructor() {
    alLlegarAlFragmento();
  }

  // El olvido, en dos pasos: el botón y la confirmación deslizante, que cierra
  // la sesión.
  confirmandoOlvido = signal(false);

  abrirOlvido() { this.olvidoSinGuardar.set(false); this.confirmandoOlvido.set(true); this.enfocar('[data-olvido] [role="slider"]'); }
  cancelarOlvido() { this.confirmandoOlvido.set(false); this.enfocar('[data-olvidar]'); }
  private readonly enfocar = enfocador();

  // El rol de confianza que impide el olvido: el de entrada o, si se entró como
  // Participante, el que retiene el olvido de la cuenta (`rolQueRetieneElOlvido`).
  readonly rolDeConfianza = computed(() =>
    this.servicio.miRol() !== 'Participante' ? this.servicio.miRol() : this.servicio.rolQueRetieneElOlvido());

  // Quién coteja el vínculo propio, que nadie coteja para sí: el mismo a quien
  // se acude para la cuenta (`quienMeCoteja`). Al Anfitrión, un Gestor de su
  // casa, aunque aún no haya activado su cuenta, o el que nombre.
  readonly quienCotejaElVinculo = computed(() => {
    if (this.rolDeConfianza() === 'Anfitrión') return this.servicio.reparteDeLaCasa().gestores > 0 ? 'un Gestor de tu casa' : 'el Gestor que nombres';
    const quien = this.servicio.quienMeCoteja();
    return quien.rol === 'Gestor' ? `${alguienQueCoteja(quien)} o el Anfitrión de tu casa` : 'el Anfitrión de tu casa';
  });

  // Quién releva a cada rol de confianza, como lo reparte la cadena.
  relevoDe(rol: string) {
    if (rol === 'Gestor') return 'a un Gestor lo releva su Anfitrión o la Dirección';
    if (rol === 'Anfitrión') return 'a un Anfitrión lo releva un Técnico o la Dirección';
    return 'a un Técnico lo releva la Dirección';
  }

  // El servicio puede rechazar el olvido si la cuenta conserva un rol de confianza.
  olvidoRechazado = signal(false);
  // O el navegador puede no dejar guardarlo: nada ha cambiado, y el botón sigue
  // para volver a intentarlo.
  olvidoSinGuardar = signal(false);
  readonly OLVIDO_SIN_GUARDAR = noSeGuardo('ejercer tu derecho al olvido', 'tu cuenta seguiría en la casa', 'No se ha borrado nada.');

  // La constancia del olvido: la sesión se cierra y se vuelve a la portada,
  // donde queda. Sin ella, sería igual que cerrar sesión.
  private readonly constancia = inject(ConstanciaDeLlegada);

  olvidar() {
    if (!this.confirmandoOlvido() || !this.servicio.haySesion()) return;
    this.confirmandoOlvido.set(false);
    // La casa y lo que había en ella se leen antes: el olvido cierra la sesión.
    // La constancia nombra lo que había: sin votos o contribución, los calla.
    const casa = this.servicio.nombreDeLaCasa();
    const { votos, contribuciones } = this.servicio.huellaEnLaCasa();
    // En el acto y sobre la sesión que confirmó: aplazado con un temporizador,
    // podría borrar otra cuenta si entretanto se entra con otra identidad.
    const olvidado = this.rolDeConfianza() ? 'sin-alcance' : this.servicio.ejercerElOlvido();
    if (olvidado !== 'ok') {
      // La barra se va con el foco, que pasa a lo que dice por qué no cabe o,
      // si no se ha guardado (lo dice una alerta), al botón, para volver a
      // intentarlo.
      (olvidado === 'sin-guardar' ? this.olvidoSinGuardar : this.olvidoRechazado).set(true);
      if (olvidado === 'sin-guardar') this.enfocar('[data-olvidar]');
      else this.enfocar('[data-sin-olvido]', '[data-olvido-rechazado]');
      return;
    }
    const hecho = [
      ...(votos ? [votos === 1 ? 'tu voto se ha anulado' : 'tus votos se han anulado'] : []),
      ...(contribuciones ? [contribuciones === 1 ? 'tu contribución se ha retirado' : 'tus contribuciones se han retirado'] : []),
      'tu cuenta se ha borrado'
    ];
    this.constancia.di(`Has ejercido tu derecho al olvido en «${casa}»: ${enumeracion(hecho)}. Tu sesión se ha cerrado.`);
  }

  elegirTema(valor: string) {
    const tema = TEMAS.find(t => t.valor === valor)?.valor;
    if (!tema) return;
    this.tema.set(tema);
    // El cambio visual sigue disponible aunque no se pueda recordar; funde de
    // una vez (`aplicarTema`).
    aplicarTema(tema);
  }

  elegirLetra(valor: string) {
    const letra = LETRAS.find(l => l.valor === valor)?.valor;
    if (!letra) return;
    this.letra.set(letra);
    aplicarLetra(letra);
  }

  alternarCorrector() {
    this.corrector.update(v => !v);
    aplicarCorrector(this.corrector());
  }

  alternarAtajos() {
    ponerAtajos(!this.atajos());
  }
}
