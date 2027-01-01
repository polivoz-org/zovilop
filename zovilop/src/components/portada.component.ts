import { Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { PieComponent } from './ui/pie.component';
import { AvisoDemoComponent } from './ui/aviso-demo.component';
import { BotonDirective } from './ui/boton.directive';
import { FichaDirective } from './ui/ficha.directive';
import { IconoComponent } from './ui/icono.component';
import { FasesComponent, Hito } from './ui/fases.component';
import { BarraPublicaComponent, LECTURAS } from './ui/barra-publica.component';
import { OpcionesComponent } from './ui/opciones.component';
import { DesplegableComponent } from './ui/desplegable.component';
import { Historial } from './ui/historial';
import { Impresion } from './ui/impresion';
import { enfocador } from './ui/foco';
import { haMarcadoTexto } from './ui/atajo';
import { banda, desplazamiento, remEnPx } from './ui/vista';
import { cuentaAtras } from './ui/espera';
import { FilaLibro, TablaComparacionesComponent } from './transparencia/tabla-comparaciones.component';
import { MOMENTOS_DEL_EJEMPLO, clasificacionDelEjemplo, votosDelEjemplo } from './comicio-de-ejemplo';
import { puntuacion } from '../services/nucleo';
import { dosDecimales, unidad } from '../services/cifras';
import { esperaRestanteMs } from '../services/reglas';
import { FASES_CON_SEMANA, FASES_DEL_CALENDARIO, FASES_EN_LETRA, type FaseDelCalendario } from '../services/calendario';
import { objeto } from '../services/sesion';
import { DISENO_DE_POLIVOZ } from './ui/direcciones';

// Una cifra con lo que cuenta, unidas con un espacio duro: «69 duelos» no se
// parte entre dos renglones.
const pegada = (n: number, singular: string, plural: string) => unidad(n, singular, plural).replace(' ', '\u00a0');

// El último momento del comicio de ejemplo, el cierre: por él abre su figura.
const AL_CIERRE = MOMENTOS_DEL_EJEMPLO.length - 1;

// Lo que la portada guarda de sí en el historial. Del duelo: cuándo se sirvió,
// la elegida, la hora del primer clic (que arrancó el reloj) y si se cambió de
// lado tras el destape. Y lo que quien lee dejó a la vista: el momento del
// comicio de ejemplo y la fórmula, desplegada o no.
interface Retrato { servido: number; elegida: number | null; arranque: number | null; cambio: boolean; momento: number; formula: boolean }

// Lo guardado no es de fiar: si el duelo no cuadra, queda todo por estrenar.
// Sin elegida no hay reloj; con ella, sí. El momento y la fórmula que no
// cuadren vuelven a como abre la portada.
const comoRetrato = (guardado: unknown): Retrato | undefined => {
  if (!objeto(guardado)) return undefined;
  const { servido, elegida, arranque, cambio } = guardado;
  const instante = (t: unknown): t is number => Number.isFinite(t);
  if (!instante(servido) || typeof cambio !== 'boolean') return undefined;
  const momento: number = MOMENTOS_DEL_EJEMPLO.some((_, i) => i === guardado.momento) ? guardado.momento : AL_CIERRE;
  const loDemas = { servido, cambio, momento, formula: guardado.formula === true };
  if (elegida === null && arranque === null) return { ...loDemas, elegida, arranque };
  if ((elegida === 0 || elegida === 1) && instante(arranque)) return { ...loDemas, elegida, arranque };
  return undefined;
};

// La portada pública (punto 1 del Apéndice F del diseño): qué es Zovilop, cómo
// funciona y la entrada a la DEMO. Bajo la cabecera van cuatro bandas
// numeradas, que siguen el voto de un duelo de muestra: se emite, mueve dos
// puntuaciones, cabe en una semana del calendario y queda en el libro. La
// anatomía, las medidas y las decisiones están en `diseno/portada.md`.
@Component({
  selector: 'app-portada',
  imports: [RouterLink, NgTemplateOutlet, PieComponent, AvisoDemoComponent, BarraPublicaComponent, BotonDirective, FichaDirective, IconoComponent,
    FasesComponent, TablaComparacionesComponent, OpcionesComponent, DesplegableComponent],
  // En los comentarios de la plantilla, las clases van entre comillas latinas:
  // una comilla invertida cerraría la cadena (NG1002, que detecta `compila`).
  template: `
    <div class="pantalla">

      <!-- El aviso de la DEMO va en la portada y no en el armazón: sale al
           entrar y no al recargar una sala. -->
      <app-aviso-demo />

      <app-barra-publica />

      <main class="grow">

        <!-- ─────────── La cabecera ─────────── -->
        <section>
          <!-- Contenedor: el título calcula su tamaño con el ancho de esta
               caja (13cqi, en el token). -->
          <div class="@container marco pt-8 pb-8 sm:pt-14 sm:pb-12 lg:pt-16 lg:pb-16 baja:pt-3 baja:pb-6">
            <p class="epigrafe">Diálogo democratizador</p>
            <h1 class="mt-4 baja:mt-3 font-serif text-portada text-balance text-texto">Descubramos el consenso.</h1>
            <p data-definicion class="mt-5 baja:mt-3 lg:mt-6 max-w-lectura sm:text-entradilla text-texto">
              En tu organización, cada cual puede firmar una contribución y votar las de los demás, de dos en dos; el consenso sale de esos votos, auditables uno a uno.
            </p>
            <!-- En papel no sale el botón, y sin él su aparte no dice nada.
                 Lleva siempre al acceso, que con sesión sirve para cambiar de
                 rol. -->
            <div data-no-imprimir class="mt-6 baja:mt-3 sm:mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
              <a routerLink="/login" zvBoton [tamano]="52">
                Entrar en la DEMO
                <app-icono nombre="flecha-derecha" [tamano]="20" clase="flecha" />
              </a>
              <span class="max-w-lectura text-pequeno text-texto-suave">Es una DEMO de Polivoz, con datos ficticios: lo que hagas no sale de tu navegador.</span>
            </div>
          </div>
        </section>

        <!-- El número y el epígrafe de una banda, que son su título para el
             lector de pantalla. Al margen, arriba de su celda («self-start»):
             estirados a lo alto de la banda, se centrarían en ella. -->
        <ng-template #epigrafe let-numero let-id="id" let-titulo="titulo">
          <h2 [id]="id" class="self-start flex items-center gap-2 epigrafe break-after-avoid print:filete print:break-inside-avoid">
            <span aria-hidden="true" class="numero-de-paso chapa-contorno -my-1 text-texto">{{ numero }}</span>{{ titulo }}
          </h2>
        </ng-template>

        <!-- ─────────── 1. El gesto ─────────── -->
        <section aria-labelledby="el-gesto" class="marco pt-2 sm:pt-4">
          <div class="filete print:border-t-0 print:pt-0 xl:grid xl:grid-cols-[13rem_minmax(0,1fr)] xl:gap-x-16">
            <ng-container *ngTemplateOutlet="epigrafe; context: { $implicit: 1, id: 'el-gesto', titulo: 'El gesto' }" />
            <!-- Contenedor: el par va lado a lado según el ancho de esta
                 columna, no el de la ventana. -->
            <div class="@container">
              <p class="mt-5 xl:mt-0 font-serif text-titulo-3 sm:text-titulo-2 lg:text-titulo-1 font-normal text-balance text-texto">
                Puntuar cientos de contribuciones desborda a cualquiera. Elegir entre dos, no.
              </p>
              <figure class="mt-5 sm:mt-8 border-t border-borde pt-4">
                <figcaption data-pie-del-duelo class="max-w-lectura text-texto-suave">
                  Dos contribuciones de ejemplo, sin sus firmas: las destapa un reloj. <strong data-no-imprimir class="font-semibold text-texto" [class.invisible]="elegida() !== null">Pruébalo: elige una.</strong>
                </figcaption>
                <div class="mt-4 flex flex-col @md:flex-row items-stretch gap-3 @md:gap-4">
                  @for (m of muestra; track m.firma; let i = $index) {
                    <!-- Sin relleno abajo: lo pone el pie, el de la firma, que
                         va a sangre. -->
                    <div data-duelo [attr.data-elegida]="elegida() === i ? '' : null" (click)="haMarcadoTexto($event) || elegir(i)"
                      class="@container papeleta flex-1 min-w-0 flex flex-col px-4 pt-3 @md:pt-5">
                      <div class="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                        <p data-numero class="flex items-center gap-2 text-micro text-texto-suave">
                          Contribución
                          <span zvFicha="contribucion">{{ m.numero }}</span>
                        </p>
                        <!-- La elegida, como en la sala: el visto y «Elegida»
                             en la tinta de su recuadro, sin fondo, porque en
                             primario, junto a «Entrar en la DEMO», habría dos
                             primarios. Pulsado, pierde el borde sin mover la
                             tarjeta y no hace nada, aunque el teclado lo
                             alcanza. En tarjetas estrechas dice «Votar» y
                             «Elegida» sin el visto, para no bajar de renglón. -->
                        <button type="button" (click)="elegir(i); $event.stopPropagation()" [attr.aria-pressed]="elegida() === i"
                          [attr.aria-label]="(elegida() === i ? 'Elegida la contribución ' : 'Votar públicamente por la contribución ') + m.numero"
                          [zvBoton]="elegida() === i ? 'sutil' : 'secundario'" [tamano]="36" class="aria-pressed:pointer-events-none aria-pressed:-mx-1.5 aria-pressed:border-0 aria-pressed:px-1.5 aria-pressed:gap-1.5">
                          @if (elegida() === i) {
                            <app-icono nombre="visto" [tamano]="16" clase="@max-2xs:hidden" />
                            Elegida
                          } @else {
                            <span>Votar<span class="@max-2xs:sr-only"> públicamente</span></span>
                          }
                        </button>
                      </div>
                      <!-- Como en la sala, el texto se marca con el ratón, y no
                           con el dedo. -->
                      <p data-texto-del-voto class="mb-3 font-serif text-entradilla text-texto dedo:select-none">{{ m.texto }}</p>
                      <!-- Tapada, la firma lleva un borde transparente, que la
                           mantiene visible con los colores forzados, que quitan
                           el fondo. -->
                      <p data-firma class="mt-auto -mx-4 border-t border-borde px-4 py-2 flex items-center gap-2 text-micro text-texto-suave">
                        Firma:
                        @if (destapadas()) {
                          <span class="firma text-texto">{{ m.firma }}</span>
                        } @else {
                          <span aria-hidden="true" data-tapada class="h-[1lh] w-[11.5em] bg-borde-control border border-transparent rounded-control blur-[2px] opacity-80"></span>
                          <span class="sr-only">tapada</span>
                        }
                      </p>
                    </div>
                  }
                </div>
                <div data-efecto class="mt-4">
                  <div aria-hidden="true" data-marcador class="grid max-w-lectura grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2">
                    <span class="col-span-3 text-micro text-texto-suave">Puntuación, {{ elegida() === null ? 'sin votos' : 'con tu voto' }}</span>
                    @for (b of marcador(); track b.numero) {
                      <span zvFicha="contribucion">{{ b.numero }}</span>
                      <span data-proporcion class="h-3 fondo-neutro overflow-hidden">
                        <span class="block h-full crece" [class]="b.color" [style.width.%]="b.ancho"></span>
                      </span>
                      <span class="text-right text-pequeno tabular-nums text-texto-suave">{{ b.cifra }}</span>
                    }
                  </div>
                  @let l = lados() ?? reservaDelEfecto;
                  <!-- Los tres estados del renglón van en la misma celda, y el
                       último, el más largo, guarda su sitio con su propio
                       texto. La cuenta atrás va en cifras tabulares y unida a
                       «segundos» con espacio duro; al quedar uno, una «s»
                       invisible conserva el largo del renglón. -->
                  <div data-renglon-del-duelo class="mt-3 grid max-w-lectura text-pequeno text-texto-suave">
                    @if (quedan() === null) {
                      <p class="col-start-1 row-start-1">Las dos empiezan con la misma puntuación.</p>
                    } @else if (!destapadas()) {
                      <p data-no-imprimir class="col-start-1 row-start-1 tabular-nums">Las firmas se destapan dentro de {{ quedan() }}&nbsp;{{ quedan() === 1 ? 'segundo' : 'segundos' }}.<span class="invisible">{{ quedan() === 1 ? 's' : '' }}</span> Puedes cambiar de lado mientras tanto.</p>
                    }
                    <p [attr.data-renglon-del-voto]="destapadas() ? '' : null" class="col-start-1 row-start-1" [class]="destapadas() ? '' : quedan() === null ? 'invisible print:hidden max-lg:hidden' : 'invisible print:hidden'">
                      El reloj ha destapado las dos a la vez; en la sala, tarda más. Si confirmaras allí este voto, deslizando una barra, la {{ l.elegida }} subiría a {{ voto.elegida }} y la {{ l.otra }} bajaría a {{ voto.otra }}.
                      <button type="button" data-no-imprimir (click)="repetir()" class="enlace font-semibold text-texto">Repetir el duelo</button>
                    </p>
                  </div>
                </div>
              </figure>
              <div role="status" aria-live="polite" class="sr-only">{{ anuncio() }}</div>
              <!-- La regla del duelo. Lo que hace el antifaz: la primera
                   lectura, sin firma; el voto, con ella (README, «antifaz»).
                   Sin anonimato, la frase no promete que la firma no cuente. -->
              <p class="mt-5 sm:mt-8 max-w-lectura lg:text-entradilla text-texto">
                Un <strong class="font-semibold">duelo</strong> son dos contribuciones de tu organización, sorteadas, y nunca la tuya. Lo que escribes se lee antes que tu firma, y no hay empate ni abstención.
              </p>
            </div>
          </div>
        </section>

        <!-- ─────────── 2. Quién te lee ─────────── -->
        <section aria-labelledby="quien-te-lee" class="marco pt-8 sm:pt-20">
          <div class="filete print:border-t-0 print:pt-0 xl:grid xl:grid-cols-[13rem_minmax(0,1fr)] xl:gap-x-16">
            <ng-container *ngTemplateOutlet="epigrafe; context: { $implicit: 2, id: 'quien-te-lee', titulo: 'Quién te lee' }" />
            <div>
              <p class="mt-5 xl:mt-0 font-serif text-titulo-3 sm:text-titulo-2 lg:text-titulo-1 font-normal text-balance text-texto">
                Lo que más convence se lee más, y nada deja de sortearse.
              </p>
              <p class="mt-4 sm:mt-6 max-w-lectura lg:text-entradilla text-texto">
                En una red social, los buenos&nbsp;días de una cuenta conocida reciben millones de visitas, y los de una desconocida, cuatro. Aquí todas las contribuciones empiezan igual, y el sorteo de cada duelo saca más a las de más puntuación.
              </p>
              <figure data-ejemplo class="mt-5 sm:mt-8 max-w-lectura border-t border-borde pt-4">
                <figcaption id="comicio-de-ejemplo" class="epigrafe">Un comicio de ejemplo, por dentro</figcaption>
                <app-opciones data-no-imprimir class="mt-3" nombre="momento-del-ejemplo" [opciones]="momentos" [valor]="momentoVisto()" rotuladoPor="comicio-de-ejemplo" (elegido)="momento.set($event)" />
                <div class="mt-4 break-inside-avoid grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 gap-y-1">
                  <p aria-hidden="true" class="col-span-2 text-micro text-texto-suave">De más a menos puntuación</p>
                  <p aria-hidden="true" class="text-right text-micro text-texto-suave">Duelos</p>
                  <ol role="list" aria-label="Las contribuciones, de más a menos puntuación, y los duelos en que ha salido cada una" class="col-span-3 grid grid-cols-subgrid gap-y-1">
                    @for (f of ejemplo().filas; track f.numero) {
                      <li class="col-span-3 grid grid-cols-subgrid items-center">
                        <span zvFicha="contribucion"><span class="sr-only">Contribución </span>{{ f.numero }}<span class="sr-only">: </span></span>
                        <span aria-hidden="true" data-proporcion class="h-3 fondo-neutro overflow-hidden">
                          <span class="block h-full crece bg-primario" [style.width.%]="f.ancho"></span>
                        </span>
                        <span class="text-right text-pequeno tabular-nums text-texto-suave">{{ f.duelos }}<span class="sr-only">{{ f.duelos === 1 ? ' duelo' : ' duelos' }}</span></span>
                      </li>
                    }
                  </ol>
                </div>
                <!-- Con su propia medida: la de la figura es la de la letra del
                     cuerpo, y en la pequeña el renglón saldría largo. -->
                <p data-frase-del-ejemplo role="status" class="mt-3 max-w-lectura text-pequeno text-texto-suave">{{ ejemplo().frase }}</p>
              </figure>
              <p class="mt-5 sm:mt-8 max-w-lectura lg:text-entradilla text-texto">
                La regla entera cabe en una línea. No gana la que más votos reúne, sino la que más tiene a favor por cada uno en contra.
              </p>
              <app-desplegable nota="plegada" rotulo="¿Cómo se calcula?" [(abierto)]="formula" class="mt-2">
                <!-- Con la letra grande, la columna la encoge en vez de
                     partirla («text-fraccion»). La raya es un borde, para que
                     salga en colores forzados y en papel. -->
                <div class="@container border-y border-borde py-5">
                  <div data-formula class="flex items-center font-serif text-fraccion font-normal text-texto">
                    <span class="mr-4"><span tabindex="0" class="pista diana" data-pista="Puntuación"><span aria-hidden="true">Pts</span><span class="sr-only">Puntuación</span></span> =</span>
                    <span class="flex flex-col items-center">
                      <span class="px-2.5 pb-1">Votos a favor + 1<span class="sr-only">, dividido entre</span></span>
                      <span class="w-full border-t border-primario"></span>
                      <span class="px-2.5 pt-1">Votos en contra + 1</span>
                    </span>
                  </div>
                </div>
                <p data-cuenta-del-voto>
                  Con el voto del duelo, la elegida suma un voto a favor y queda en <span class="inline-block max-w-full"><span aria-hidden="true">(1 + 1) / (0 + 1) = {{ voto.elegida }}.</span><span class="sr-only">1 más 1, dividido entre 0 más 1, da {{ voto.elegida }}.</span></span> La otra, con uno en contra, queda en <span class="inline-block max-w-full"><span aria-hidden="true">(0 + 1) / (1 + 1) = {{ voto.otra }}.</span><span class="sr-only">0 más 1, dividido entre 1 más 1, da {{ voto.otra }}.</span></span>
                </p>
              </app-desplegable>
              <!-- El índice de liderazgo del diseño, con cien mil
                   contribuciones (§9.3.3 y Apéndice A): del 45 %, con veinte
                   comparaciones por persona y calidades parejas, al 77 %, con
                   treinta y calidades dispares. La frase da también el de diez
                   contribuciones, más cerca de los comicios de la DEMO. Desde
                   640 px, «Las simulaciones» van juntas: un enlace partido en
                   dos renglones es más difícil de pulsar. -->
              <p class="mt-5 sm:mt-8 max-w-lectura border-l-2 border-primario pl-5 text-texto-suave">
                <strong class="block mb-1 font-serif text-titulo-3 sm:text-titulo-2 font-normal text-texto">Entre el 45&nbsp;% y el 77&nbsp;%</strong>
                de las veces, según el escenario, la regla acierta cuál de cien mil contribuciones simuladas es la de mayor consenso, y con diez, entre el 59&nbsp;% y el 82&nbsp;%. No siempre acierta, pues la de mayor consenso puede quedar segunda, y qué hacer con el resultado lo decide la organización. <a [href]="DISENO" target="_blank" rel="noopener" class="enlace encima:text-texto transition-colors"><span class="sm:whitespace-nowrap">Las <span class="whitespace-nowrap">simulaciones<app-icono nombre="flecha-fuera" [tamano]="20" clase="flecha hacia-fuera inline ml-0.5 align-[-0.125em]" /></span></span><span class="sr-only"> (se abre en otra pestaña)</span></a> están publicadas, con su código.
              </p>
              <p data-no-imprimir class="mt-6">
                <a routerLink="/metodologia" class="enlace-limpio diana inline-flex items-center gap-2 font-medium text-texto">
                  Metodología algorítmica
                  <app-icono nombre="flecha-derecha" [tamano]="20" clase="flecha" />
                </a>
              </p>
            </div>
          </div>
        </section>

        <!-- ─────────── 3. El calendario manda ─────────── -->
        <section aria-labelledby="calendario-manda" class="marco pt-8 sm:pt-20">
          <div class="filete print:border-t-0 print:pt-0 xl:grid xl:grid-cols-[13rem_minmax(0,1fr)] xl:gap-x-16">
            <ng-container *ngTemplateOutlet="epigrafe; context: { $implicit: 3, id: 'calendario-manda', titulo: 'El calendario manda' }" />
            <div>
              <p class="mt-5 xl:mt-0 font-serif text-titulo-3 sm:text-titulo-2 lg:text-titulo-1 font-normal text-balance text-texto">
                Las salas se abren y se cierran solas, en fechas ya fijadas.
              </p>
              <p class="mt-4 sm:mt-6 max-w-lectura lg:text-entradilla text-texto">
                Un <strong class="font-semibold">comicio</strong>, que así se llama aquí la votación entera, no elige cargos, sino que ordena contribuciones. Dura una semana por fase, sus fechas se fijan al convocarlo y ningún voto se publica hasta el cierre.
              </p>
              <figure class="mt-5 sm:mt-8 break-inside-avoid border-t border-borde pt-4">
                <figcaption class="max-w-lectura text-texto-suave">Así va un comicio que está en {{ faseDelEjemplo }}.</figcaption>
                <app-fases completo class="mt-4" [hitos]="hitos" [notas]="notas" [etiqueta]="'Las ' + fases + ' de un comicio de ejemplo'" />
              </figure>
            </div>
          </div>
        </section>

        <!-- ─────────── 4. Sin anonimato ─────────── -->
        <section aria-labelledby="sin-anonimato" class="marco pt-8 pb-8 sm:pt-20 sm:pb-24">
          <div class="filete print:border-t-0 print:pt-0 xl:grid xl:grid-cols-[13rem_minmax(0,1fr)] xl:gap-x-16">
            <ng-container *ngTemplateOutlet="epigrafe; context: { $implicit: 4, id: 'sin-anonimato', titulo: 'Sin anonimato' }" />
            <div>
              <p class="mt-5 xl:mt-0 font-serif text-titulo-3 sm:text-titulo-2 lg:text-titulo-1 font-normal text-balance text-texto">
                Aquí se firma lo que se escribe y lo que se vota.
              </p>
              <p class="mt-4 sm:mt-6 max-w-lectura lg:text-entradilla text-texto">
                El diseño de Polivoz sostiene que en las organizaciones que funcionan mal es habitual callar una idea por temor a un rechazo desde arriba. Su respuesta es la transparencia, con la que espera poner fin al miedo a fracasar.
              </p>
              <figure class="mt-5 sm:mt-8 border-t border-borde pt-4">
                <figcaption class="max-w-lectura text-texto-suave">
                  {{ elegida() === null ? 'Así queda un voto' : 'Así quedaría tu voto' }} en el <strong class="font-semibold text-texto">libro de Comparaciones</strong>. Lo lee toda la organización, también quien decide sobre el sueldo de otros, y el censo dice de quién es cada número.
                </figcaption>
                <app-tabla-comparaciones sinFiltro class="mt-3" [filas]="filaDelLibro()" />
              </figure>
              <ul role="list" class="mt-6 grid grid-cols-1 gap-y-2 max-sm:max-w-lectura sm:grid-cols-3 sm:gap-x-6 lg:gap-x-8 text-texto-suave">
                <li><strong class="font-semibold text-texto sm:mb-1 sm:block">Auditoría pública.</strong> Con lo publicado, cualquiera de la organización puede rehacer el sorteo y la clasificación.</li>
                <li><strong class="font-semibold text-texto sm:mb-1 sm:block">Olvido programado.</strong> Vencido su plazo, el libro deja de publicarse.</li>
                <li><strong class="font-semibold text-texto sm:mb-1 sm:block">Derecho al olvido.</strong> Quien lo ejerce se lleva su nombre, su contribución y sus votos. Ningún olvido borra las copias ya descargadas.</li>
              </ul>
              <p class="mt-6 border-y border-texto py-4 font-serif text-titulo-3 sm:mt-12 sm:py-8 sm:text-titulo-2 font-normal text-balance text-texto">
                Si necesitas anonimato, o si opinar en voz alta tiene un coste en tu organización, esta plataforma no te sirve.
              </p>
              <p data-no-imprimir class="mt-6">
                <a routerLink="/manual/participante" [queryParams]="{ seccion: 'lo-que-queda-de-ti-a-la-vista-de-todos' }" class="enlace-limpio diana inline-flex items-center gap-2 font-medium text-texto">
                  Lo que queda de ti, a la vista de todos
                  <app-icono nombre="flecha-derecha" [tamano]="20" clase="flecha" />
                </a>
              </p>
            </div>
          </div>
        </section>

        <!-- ─────────── El cierre ─────────── -->
        <section aria-labelledby="recorrelo" data-cierre class="dark bg-fondo text-texto border-t border-borde">
          <div class="marco pt-10 pb-10 sm:pt-20 sm:pb-12">
            <h2 id="recorrelo" class="font-serif text-titulo-2 sm:text-titulo-1 font-normal text-balance text-texto">Recórrelo antes de decidir nada.</h2>
            <p class="mt-5 max-w-lectura lg:text-entradilla text-texto-suave">
              Cuatro organizaciones ficticias y seis comicios, con las cinco fases abiertas a la vez. Entras con el rol que elijas, sin darte de alta en nada real.
            </p>
            <a routerLink="/login" zvBoton [tamano]="52" class="mt-8">
              Entrar en la DEMO
              <app-icono nombre="flecha-derecha" [tamano]="20" clase="flecha" />
            </a>
            <!-- Cada enlace va sin su aire de la izquierda, que pone la lista
                 entre ellos: también el que abre renglón queda a ras del margen.
                 Con un margen negativo, su caja se saldría de la zona segura de
                 un teléfono tumbado. -->
            <nav aria-labelledby="lecturas" class="mt-8">
              <p id="lecturas" class="epigrafe">O léelo antes</p>
              <ul role="list" class="mt-1 flex flex-wrap items-center gap-x-2.5">
                @for (l of lecturas; track l.ruta) {
                  <li><a [routerLink]="l.ruta" class="destino pl-0">{{ l.rotulo }}</a></li>
                }
              </ul>
            </nav>

            <!-- La leyenda del sello del diseño, entera y letra a letra. -->
            <div class="mt-6 pt-6 sm:mt-12 sm:pt-10 border-t border-borde flex flex-col sm:flex-row sm:items-start gap-6">
              <span role="img" aria-label="Dominio público" class="shrink-0 inline-flex items-center gap-2.5 self-start rounded-control border border-borde-control px-3 py-1.5 text-texto">
                <app-icono nombre="dominio-publico" [tamano]="24" />
                <span aria-hidden="true" class="epigrafe text-texto">Dominio<br>público</span>
              </span>
              <p class="max-w-lectura text-pequeno text-texto-suave">
                «Obra dedicada al dominio público, con la renuncia irrevocable del autor a todos sus derechos de autor a nivel mundial, incluyendo los derechos conexos y afines. Usted es libre de usar, copiar, modificar, distribuir e interpretar la obra, incluso con fines comerciales, sin necesidad de pedir permiso». Es la dedicatoria del diseño de Polivoz.
              </p>
            </div>
          </div>
        </section>

      </main>

      <app-pie oscuro />
    </div>
  `
})
export class PortadaComponent {
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly inyector = inject(Injector);
  private readonly impresion = inject(Impresion);
  private readonly enfocar = enfocador();

  // Con «atrás», «adelante» o al recargar, la portada vuelve como se dejó: el
  // duelo jugado y su voto en el libro, el momento del ejemplo y la fórmula.
  // Si no, la página mediría otra cosa y el sitio guardado no caería donde
  // estaba.
  private readonly dejado = comoRetrato(inject(Historial).retratarse(() => this.retrato(), inject(DestroyRef)));

  // Las dos contribuciones que más convencen en el comicio de ejemplo, con su
  // número en él. Las personas son inventadas.
  readonly muestra = [
    { numero: 3, texto: 'Abramos un taller de reparación los jueves, con herramientas prestadas entre todos.', firma: 'Marta Ruiz' },
    { numero: 8, texto: 'Propongo reunir los libros de texto usados, para que los aprovechen otras familias.', firma: 'Jorge Salas' }
  ];

  // Lo que dejaría el voto del duelo, con la regla de mérito: la elegida, con
  // un voto a favor; la otra, con uno en contra.
  readonly voto = {
    elegida: dosDecimales(puntuacion(1, 0)),
    otra: dosDecimales(puntuacion(0, 1))
  };

  // Las dos barras del marcador comparten escala: la mayor puntuación que puede
  // dejar un voto.
  readonly marcador = computed(() => {
    const i = this.elegida();
    const tope = puntuacion(1, 0);
    return this.muestra.map((m, k) => {
      const pts = i === null ? puntuacion(0, 0) : k === i ? puntuacion(1, 0) : puntuacion(0, 1);
      return { numero: m.numero, cifra: dosDecimales(pts), ancho: (pts / tope) * 100, color: k === i ? 'bg-acento' : 'bg-borde-control' };
    });
  });

  // Cinco segundos y no los treinta de la sala: aquí solo se enseña el gesto.
  private static readonly ESPERA = 5;
  readonly elegida = signal<number | null>(this.dejado?.elegida ?? null);
  // Los números de la elegida y de la otra, para decir lo que dejaría el voto
  // con los de sus tarjetas; `null` sin elegir.
  readonly lados = computed(() => {
    const i = this.elegida();
    return i === null ? null : { elegida: this.muestra[i].numero, otra: this.muestra[1 - i].numero };
  });
  // Sin elegir, el renglón guarda su sitio con los números del duelo en su
  // orden: mide lo mismo que con cualquiera de los dos lados.
  readonly reservaDelEfecto = { elegida: this.muestra[0].numero, otra: this.muestra[1].numero };
  // El primer clic, que arrancó el reloj, o `null` antes de él; y los segundos
  // que quedaban entonces: cinco, o menos si se vuelve a la portada con el reloj
  // en marcha.
  private readonly arranque = signal<number | null>(null);
  private quedabanAlArrancar = PortadaComponent.ESPERA;
  // Lo que queda, calculado con la hora como en la sala (`cuentaAtras`).
  private readonly cuenta = cuentaAtras((ahora) => {
    const desde = this.arranque();
    return desde === null ? 0 : esperaRestanteMs(desde, ahora, PortadaComponent.ESPERA * 1000);
  });
  // Segundos restantes, o `null` antes del primer clic.
  readonly quedan = computed(() => this.arranque() === null ? null
    : Math.min(PortadaComponent.ESPERA, Math.ceil(this.cuenta.restanteMs() / 1000)));
  readonly destapadas = computed(() => this.quedan() === 0);
  // Lo que se anuncia: al empezar, que se puede cambiar de lado; al destaparse,
  // de quién es cada una y lo que dejaría el voto «en la sala», con las cifras
  // del renglón. Si después se cambia de lado, solo el nuevo efecto.
  readonly anuncio = computed(() => {
    if (this.quedan() === null) return '';
    if (!this.destapadas()) return `Las firmas se destapan dentro de ${unidad(this.quedabanAlArrancar, 'segundo', 'segundos')}. Puedes cambiar de lado mientras tanto.`;
    const l = this.lados();
    const efecto = l ? `Si confirmaras este voto en la sala, la ${l.elegida} subiría a ${this.voto.elegida} y la ${l.otra} bajaría a ${this.voto.otra}.` : '';
    if (this.cambioTrasElDestape()) return efecto;
    const [primera, segunda] = this.muestra;
    return `Firmas destapadas: la ${primera.numero} es de ${primera.firma} y la ${segunda.numero}, de ${segunda.firma}. ${efecto}`.trim();
  });
  // Si se ha cambiado de lado con las firmas ya destapadas; repetir el duelo lo
  // olvida.
  private readonly cambioTrasElDestape = signal(this.dejado?.cambio ?? false);

  // El comicio de ejemplo de «Quién te lee»: sus votos, contados una vez.
  private readonly votos = votosDelEjemplo();
  readonly momentos = ['Al empezar', 'A mitad', 'Al cierre'].map((rotulo, i) => ({ valor: String(i), rotulo }));
  readonly momento = signal(String(this.dejado?.momento ?? AL_CIERRE));
  // En papel sale el cierre, que es lo que más enseña, se haya dejado como se
  // haya dejado.
  readonly momentoVisto = computed(() => this.impresion.enCurso() ? String(AL_CIERRE) : this.momento());
  // Las barras comparten escala en los tres momentos: la de la contribución que
  // más sale al cierre.
  readonly ejemplo = computed(() => {
    const i = Number(this.momentoVisto());
    const hasta = MOMENTOS_DEL_EJEMPLO[i];
    const clasificadas = clasificacionDelEjemplo(this.votos, hasta);
    const tope = Math.max(...clasificacionDelEjemplo(this.votos).map(f => f.duelos));
    const filas = clasificadas.map(f => ({ numero: f.numero, duelos: f.duelos, ancho: (f.duelos / tope) * 100 }));
    // La segunda cifra de cada frase va sin su nombre, que ya lleva la primera.
    const duelos = (n: number) => pegada(n, 'duelo', 'duelos'), sola = (n: number) => n === 0 ? 'ninguno' : String(n);
    const votos = pegada(hasta, 'voto', 'votos');
    const primera = filas[0].duelos, ultima = filas[filas.length - 1].duelos;
    const mas = Math.max(...filas.map(f => f.duelos)), menos = Math.min(...filas.map(f => f.duelos));
    const frase = i === 0 ? `Con los primeros ${votos}, aún manda el azar: la que más ha salido lleva ${duelos(mas)}, y la que menos, ${sola(menos)}.`
      : i < AL_CIERRE ? `Con ${votos}, la primera ha salido en ${duelos(primera)}, y la última, en ${sola(ultima)}. En un comicio, esto no se ve hasta el cierre.`
      : `Con los ${votos}, la primera ha salido en ${duelos(primera)}, y la última, en ${sola(ultima)}: ninguna ha dejado de leerse. Este orden es la clasificación.`;
    return { filas, frase };
  });
  readonly formula = signal(this.dejado?.formula ?? false);

  // El voto del duelo, en el libro: de los dos primeros que el comicio de
  // ejemplo emite sobre esa pareja, el de otra persona antes de jugar y el
  // propio al elegir. La hora, como en el libro, es la del emparejamiento,
  // cuando se sirvió el duelo, y no la del clic.
  private readonly servido = signal(this.dejado?.servido ?? Date.now());
  private readonly sobreLaPareja = this.votos.map((v, k) => ({ ...v, n: 2 * k + 1 }))
    .filter(v => this.muestra.every(m => v.par.includes(m.numero)));
  readonly filaDelLibro = computed<FilaLibro[]>(() => {
    const i = this.elegida();
    const [ajeno, propio] = this.sobreLaPareja;
    const v = i === null ? ajeno : { ...propio, par: this.muestra.map(m => m.numero), gana: this.muestra[i].numero };
    return [{
      n: v.n, par: `muestra-${v.n}`, fechada: this.servido(),
      contendientes: v.par.map(String), gana: String(v.gana),
      votante: String(v.votante), propia: i !== null
    }];
  });

  readonly DISENO = DISENO_DE_POLIVOZ;
  readonly lecturas = LECTURAS;
  readonly haMarcadoTexto = haMarcadoTexto;

  // Al volver con el reloj arrancado, este sigue donde iría: las firmas se
  // destapan a los cinco segundos del primer clic, y si ya han pasado, se
  // vuelve con ellas destapadas.
  constructor() {
    const arranque = this.dejado?.arranque ?? null;
    if (arranque !== null) this.arrancar(arranque);
  }

  private retrato(): Retrato {
    return { servido: this.servido(), elegida: this.elegida(), arranque: this.arranque(), cambio: this.cambioTrasElDestape(),
      momento: Number(this.momento()), formula: this.formula() };
  }

  // Elegir marca la tarjeta; el primer clic arranca además el reloj, al que
  // cambiar de lado no afecta.
  elegir(i: number) {
    if (this.elegida() !== i && this.destapadas()) this.cambioTrasElDestape.set(true);
    this.elegida.set(i);
    afterNextRender(() => this.asomarElEfecto(i), { injector: this.inyector });
    if (this.quedan() === null) this.arrancar(Date.now());
  }

  // El reloj, arrancado por el clic de `desde`; el número solo se repinta al
  // cambiar.
  private arrancar(desde: number) {
    this.arranque.set(desde);
    this.cuenta.enHora();
    this.quedabanAlArrancar = this.quedan() ?? 0;
  }

  // Como la sala con su barra, al elegir la página baja lo justo para ver
  // entero el renglón de lo que dejaría el voto, con un rem de aire; nunca
  // tanto que la elegida pierda su cabecera, ni hacia arriba. `scroll-padding`
  // descuenta lo clavado arriba o abajo.
  private asomarElEfecto(i: number) {
    const renglon = this.raiz.nativeElement.querySelector<HTMLElement>('[data-renglon-del-duelo]');
    const tarjeta = this.raiz.nativeElement.querySelectorAll<HTMLElement>('[data-duelo]')[i];
    if (!renglon || !tarjeta) return;
    const { arriba, abajo } = banda(), aire = remEnPx();
    const falta = renglon.getBoundingClientRect().bottom + aire - abajo;
    const sobra = tarjeta.getBoundingClientRect().top - aire - arriba;
    const baja = Math.min(falta, sobra);
    if (baja > 0) scrollBy({ top: baja, behavior: desplazamiento() });
  }

  // «Repetir el duelo» lo sirve de nuevo, con su hora. Desaparece al pulsarlo,
  // así que el foco pasa al botón de la primera tarjeta.
  repetir() {
    this.servido.set(Date.now());
    this.elegida.set(null);
    this.arranque.set(null);
    this.cambioTrasElDestape.set(false);
    this.enfocar('[data-duelo] button');
  }

  // Sin fechas ni la cifra de lo que dura: las notas dicen la semana de cada
  // fase.
  readonly faseDelEjemplo: FaseDelCalendario = 'Votación';
  readonly fases = FASES_EN_LETRA;
  readonly hitos: Hito[] = FASES_DEL_CALENDARIO.map((fase, i, fases): Hito => {
    const actual = fases.indexOf(this.faseDelEjemplo);
    return {
      fase, estado: i < actual ? 'hecha' : i === actual ? 'en-curso' : 'por-venir',
      desde: '', hasta: fase === 'Clasificación' ? null : '', avance: i === actual ? 45 : 0
    };
  });
  // Cada nota dice primero cuándo: la semana de su fase, que sale de su puesto
  // en el calendario; la Clasificación, que no tiene semana, llega al cierre.
  private readonly queSeHace: Readonly<Record<FaseDelCalendario, string>> = {
    Registro: 'Creas tu cuenta.',
    'Verificación': 'Se comprueba tu identidad.',
    'Publicación': 'Firmas tu contribución.',
    'Votación': 'Comparas y eliges.',
    'Clasificación': 'Lees los resultados.'
  };
  readonly notas = Object.fromEntries(FASES_DEL_CALENDARIO.map((fase, i) =>
    [fase, `${i < FASES_CON_SEMANA.length ? `Semana ${i + 1}.` : 'Al cierre.'} ${this.queSeHace[fase]}`]
  )) as Readonly<Record<FaseDelCalendario, string>>;
}
