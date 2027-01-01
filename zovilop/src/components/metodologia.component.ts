import { Component, OnDestroy, computed, signal } from '@angular/core';
import { BotonDirective } from './ui/boton.directive';
import { RouterLink } from '@angular/router';
import { PieComponent } from './ui/pie.component';
import { BarraPublicaComponent } from './ui/barra-publica.component';
import { IconoComponent } from './ui/icono.component';
import { CarrilDirective } from './ui/carril.directive';
import { repetirAlMantener } from './ui/cifra.component';
import { DISENO_DE_POLIVOZ } from './ui/direcciones';
import { EN_EL_REPOSITORIO } from './ui/en-el-repositorio';
import { puntuacion, tamanoDeBloque } from '../services/nucleo';
import { DIAS_DE_OLVIDO, ESPERA_DEL_VOTO_EN_LETRA, encuentrosEsperados, techoDeVotos } from '../services/reglas';
import { dosDecimales } from '../services/cifras';

// Los casos de la tabla del suavizado, en el orden en que se explican.
const CASOS: [number, number][] = [[1, 0], [50, 2], [0, 0], [0, 3]];

// El comicio del ejemplo del bloque: sus contribuciones, su censo y su ratio.
const EJEMPLO_DEL_BLOQUE = { contribuciones: 50, censo: 60, ratio: 20 };

// Cuánto acierta la regla con la de mayor consenso, por número de
// contribuciones: el índice de liderazgo del diseño (§9.3.3 y Apéndice A), del
// escenario de menos comparaciones por persona y calidades más parejas a su
// contrario. Son cifras del diseño, no de la DEMO: no se calculan.
const ACIERTO = [
  { contribuciones: '10', comparaciones: 'de 10 a 20', acierto: 'del 59\u00a0% al 82\u00a0%' },
  { contribuciones: '1000', comparaciones: 'de 15 a 25', acierto: 'del 47\u00a0% al 78\u00a0%' },
  { contribuciones: '100.000', comparaciones: 'de 20 a 30', acierto: 'del 45\u00a0% al 77\u00a0%' }
];

// La metodología: cómo se puntúa y se sortea, cuánto acierta la regla y qué
// límites tiene. Como el manifiesto, se lee sin sesión.
@Component({
  selector: 'app-metodologia',
  imports: [BotonDirective, RouterLink, PieComponent, BarraPublicaComponent, IconoComponent, CarrilDirective],
  template: `
    <div class="pantalla">
      <app-barra-publica lectura="/metodologia" />

      <main class="cuerpo-lectura">
        <article class="ensayo lectura-larga max-w-lectura mx-auto">
          <header>
            <h1>Metodología algorítmica</h1>
            <p class="mt-4 text-entradilla text-texto-suave">
              En lugar de «me gusta» o de una valoración numérica (del 1 al 10), Zovilop usa la <strong class="font-semibold text-texto">comparación por pares</strong>, como propone <a [href]="DISENO" target="_blank" rel="noopener" class="enlace"><span class="whitespace-nowrap">Polivoz<app-icono nombre="flecha-fuera" clase="flecha hacia-fuera inline w-5 h-5 ml-0.5 align-[-0.125em]" /></span><span class="sr-only"> (se abre en otra pestaña)</span></a>, el diseño del que parte.
            </p>
          </header>

          <h2>El filtro binario</h2>
          <p>
            Cada duelo enfrenta dos contribuciones, sorteadas según la puntuación de cada una, y quien participa elige su preferida. Nunca le toca su propia contribución, que se retira del sorteo de quien la firmó, ni dos veces la misma pareja, como ya pide el diseño (sección 9.1). Lee las dos sin sus firmas, que se destapan a la vez a los {{ ESPERA_DEL_VOTO_EN_LETRA }}, y vota con ellas a la vista, porque conocer la autoría da contexto a lo que se lee (sección 7).
          </p>
          <p>
            Como en el diseño, no hay empate ni abstención (sección 9). Elegir siempre mantiene el voto sencillo, y así nadie deja de pronunciarse justo en los duelos que le incomodan. Tampoco hay una escala que cada cual use a su manera, como la del 1 al 10, ni una ventaja de salida para lo más popular, como la de los «me gusta», pues todas las contribuciones empiezan con la misma visibilidad, como pide el diseño (sección 7).
          </p>
          <p>
            Como quien firma tiene menos duelos posibles, el techo de votos, los que puede emitir cada persona, es común a todo el censo y nunca pasa de esos duelos, para que publicar no cueste votos.
          </p>

          <h2>La fórmula de la puntuación</h2>
          <p>
            Una contribución puntúa más cuantos más duelos gana y menos cuantos más pierde. Su puntuación resulta de dividir los votos a favor entre los votos en contra, tras sumar uno a cada cifra:
          </p>

          <!-- La fórmula, como en la portada: fracción en un renglón
               («text-fraccion»), raya como borde para colores forzados y
               papel, «dividido entre» y «Puntuación» para el oído, y el
               nombre entero en una pista para quien ve «Pts». También en la
               tabla y en la calculadora. -->
          <div class="@container my-10">
            <div data-formula class="flex items-center justify-center font-serif text-fraccion sm:text-titulo-3 font-normal text-texto">
              <span class="mr-4"><span tabindex="0" class="pista diana" data-pista="Puntuación"><span aria-hidden="true">Pts</span><span class="sr-only">Puntuación</span></span> =</span>
              <div class="flex flex-col items-center">
                <div class="px-2 pb-1">Votos a favor + 1<span class="sr-only">, dividido entre</span></div>
                <div class="w-full border-t border-primario"></div>
                <div class="px-2 pt-1">Votos en contra + 1</div>
              </div>
            </div>
          </div>

          <!-- Por qué se suma uno a los dos recuentos: para que un voto a favor
               y ninguno en contra no supere a cincuenta a favor y dos en
               contra. -->
          <p>
            El uno que se suma a los votos a favor y a los votos en contra es el suavizado, y decide la suerte de las contribuciones que apenas se han juzgado:
          </p>
          <!-- Letra y márgenes menores en el teléfono, para que las cuatro
               columnas quepan a 320 px con letra grande; si no caben, cada
               caso va en su ficha («suavizado-en-fichas», styles.css). Lleva
               sus roles explícitos, porque en fichas la tabla no se pinta como
               tabla. Las cifras van a la derecha, para que la coma de los
               decimales caiga en la misma vertical. El carril deja enfocar la
               cabecera abreviada mientras se ve; en las fichas, el rótulo va
               entero. -->
          <figure data-suavizado appCarril class="mt-6 suavizado-en-fichas">
            <table role="table" class="w-full text-pequeno sm:text-base tabular-nums text-right border-collapse">
              <thead role="rowgroup">
                <tr role="row" class="fila-cabecera">
                  <th role="columnheader" scope="col" class="celda-cabecera py-2">A favor</th>
                  <th role="columnheader" scope="col" class="celda-cabecera py-2 pl-2 sm:pl-3">En contra</th>
                  <th role="columnheader" scope="col" class="celda-cabecera py-2 pl-2 sm:pl-3">Sin el +1</th>
                  <th role="columnheader" scope="col" aria-label="Puntuación" data-pista="Puntuación" class="pista celda-cabecera py-2 pl-2 sm:pl-3 dedo:h-diana">Pts</th>
                </tr>
              </thead>
              <tbody role="rowgroup" class="filas-separadas">
                @for (c of casos; track c.favor + '-' + c.contra) {
                  <tr role="row">
                    <td role="rowheader" data-rotulo="A favor" class="py-2">{{ c.favor }}</td>
                    <td role="rowheader" data-rotulo="En contra" class="py-2 pl-2 sm:pl-3">{{ c.contra }}</td>
                    <td role="cell" data-rotulo="Sin el +1" class="py-2 pl-2 sm:pl-3 text-texto-suave">{{ c.sinSuavizar }}</td>
                    <td role="cell" data-rotulo="Puntuación" class="py-2 pl-2 sm:pl-3 font-semibold">{{ c.pts }}</td>
                  </tr>
                }
              </tbody>
            </table>
            <figcaption class="mt-4 max-w-lectura text-pequeno text-texto-suave">
              Sin el suavizado, un voto a favor y ninguno en contra valdría infinito y superaría a cincuenta a favor y dos en contra. Con él, un voto a favor vale {{ casos[0].pts }}, y cincuenta a favor y dos en contra, {{ casos[1].pts }}. Una contribución sin votos parte de {{ casos[2].pts }}, el empate, y la que solo ha perdido no cae a cero, pues con {{ casos[3].pts }} sigue apareciendo en el sorteo, aunque menos.
            </figcaption>
          </figure>

          <!-- El Apéndice F.10 pide un portal pedagógico, con textos breves,
               vídeos y gráficos que respondan a quien los toca. Se cambian los
               votos y se ven la puntuación y la frecuencia en el sorteo frente
               a una contribución sin votos, con la misma regla que el
               servicio. En papel es un ejemplo: sale lo que marcan los
               contadores, sin la invitación a mover los votos y sin los
               botones. -->
          <figure data-calculadora class="mt-10 border-t border-borde pt-4">
            <figcaption class="epigrafe"><span class="print:hidden">Pruébalo</span><span class="hidden print:inline">Un ejemplo</span></figcaption>
            <p data-no-imprimir class="mt-2 text-left text-pequeno text-texto-suave">Mueve los votos de una contribución y mira cómo cambian su puntuación y su visibilidad.</p>
            <div class="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <!-- Los topes usan «aria-disabled» y no «disabled», que quitaría
                   el foco al botón recién pulsado; mover() los respeta. Los
                   botones son de un signo, cuadrados. Si no caben junto al
                   rótulo, bajan en las dos filas a la vez; si no caben ni solos
                   en su renglón, como con la letra grande en el teléfono,
                   se estrechan los botones, no la cifra. Y la cifra no va en un
                   «output», que es una región viva: ya la dice el resultado. -->
              @for (c of contadores; track c.id) {
                <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-control border border-borde bg-superficie px-4 py-3">
                  <span class="basis-20 grow text-pequeno font-semibold text-texto">{{ c.rotulo }}</span>
                  <span class="flex min-w-0 items-center gap-2">
                    <button type="button" data-no-imprimir (pointerdown)="apretar(c.id, -1, $event)" (pointerup)="soltar()" (pointerleave)="soltar()" (pointercancel)="soltar()"
                      (click)="pulsar(c.id, -1, $event)" [attr.aria-disabled]="valor(c.id) === 0 ? 'true' : null" [attr.aria-label]="'Un voto menos ' + c.rotulo.toLowerCase()"
                      zvBoton="secundario" [tamano]="36" class="boton-signo min-w-0 text-entradilla">−</button>
                    <span [attr.data-contador]="c.id" class="w-10 text-center font-semibold text-entradilla tabular-nums">{{ valor(c.id) }}</span>
                    <button type="button" data-no-imprimir (pointerdown)="apretar(c.id, 1, $event)" (pointerup)="soltar()" (pointerleave)="soltar()" (pointercancel)="soltar()"
                      (click)="pulsar(c.id, 1, $event)" [attr.aria-disabled]="valor(c.id) === MAXIMO ? 'true' : null" [attr.aria-label]="'Un voto más ' + c.rotulo.toLowerCase()"
                      zvBoton="secundario" [tamano]="36" class="boton-signo min-w-0 text-entradilla">+</button>
                  </span>
                </div>
              }
            </div>
            <p role="status" aria-live="polite" data-resultado class="mt-6 text-left text-entradilla text-texto">
              <span tabindex="0" class="pista diana" data-pista="Puntuación"><span aria-hidden="true">Pts</span><span class="sr-only">Puntuación</span></span><span aria-hidden="true"> = ({{ favor() }} + 1) / ({{ contra() }} + 1) = <strong class="font-semibold">{{ ptsTexto() }}</strong>.</span><span class="sr-only">: {{ favor() }} más 1, dividido entre {{ contra() }} más 1, da {{ ptsTexto() }}.</span>
              {{ frase() }}
            </p>
            <!-- El peso en el sorteo, que es la puntuación, junto al de una
                 contribución sin votos. Las dos barras comparten escala y
                 columnas: rótulo y cifra miden lo suyo y la barra, el resto. -->
            <div aria-hidden="true" class="mt-5 grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2">
              @for (b of barras(); track b.rotulo) {
                <span class="text-micro font-semibold text-texto-suave">{{ b.rotulo }}</span>
                <span data-proporcion class="h-3 fondo-neutro overflow-hidden">
                  <span class="block h-full crece" [class]="b.color" [style.width.%]="b.ancho"></span>
                </span>
                <span class="text-right text-micro tabular-nums text-texto-suave">{{ b.cifra }}</span>
              }
            </div>
          </figure>

          <h2>Economía de la atención</h2>
          <p>
            Cada contribución entra en el sorteo con un peso igual a su puntuación. Las dos de cada duelo se extraen en proporción a su peso, y la segunda no puede repetir la primera. Así, las que más puntúan se enfrentan más a menudo entre sí, pero ninguna deja de entrar en el sorteo (sección 9 del diseño).
          </p>
          <p>
            Cuanto más puntúa una, más aparece, aunque su peso no se traduce del todo en visibilidad. Una contribución no puede enfrentarse a sí misma, así que, si sale primera en un duelo, ya no puede salir segunda. Y como nadie juzga dos veces la misma pareja, a cada persona se le agotan antes los duelos de las que más aparecen.
          </p>
          <p>
            Esos pesos no se recalculan con cada voto, sino al cerrarse cada bloque de votos, y los del bloque en curso aún no pesan. Así, unos pocos votos coordinados al principio tardan algo más en pesar, aunque, al cerrarse su bloque, pesan como los demás.
          </p>
          <p>
            El bloque es mayor cuantas más contribuciones compiten, y algo menor cuantos más votos se esperan. Con {{ bloque.contribuciones }} contribuciones y {{ bloque.censo }} personas que votan {{ bloque.techo }} veces cada una, los pesos se rehacen cada {{ bloque.m }} votos. Si compiten pocas contribuciones, el bloque mide un solo voto, y nada retrasa a los votos coordinados.
          </p>
          <p>
            El tamaño del bloque sigue la regla de las <a [href]="DISENO" target="_blank" rel="noopener" class="enlace">simulaciones del <span class="whitespace-nowrap">diseño<app-icono nombre="flecha-fuera" clase="flecha hacia-fuera inline w-5 h-5 ml-0.5 align-[-0.125em]" /></span><span class="sr-only"> (se abre en otra pestaña)</span></a> (sección 9.1), con los votos que se esperan contados sobre todo el censo. La cuenta exacta, con su logaritmo, la explica el <a [href]="EN_EL_REPOSITORIO.formato" target="_blank" rel="noopener" class="enlace">formato de los <span class="whitespace-nowrap">documentos<app-icono nombre="flecha-fuera" clase="flecha hacia-fuera inline w-5 h-5 ml-0.5 align-[-0.125em]" /></span><span class="sr-only"> (se abre en otra pestaña)</span></a>, en el README.
          </p>

          <h2>Transparencia local</h2>
          <p>
            Las contribuciones, los votos y los resultados son públicos, con su autoría, para toda la organización, no solo para el censo del comicio, y para el Técnico del servicio que la visita. Se publican a la vez al cerrarse la votación, nunca antes, para no condicionar a nadie. Hasta entonces, cada contribución solo la leen quien la firmó y quienes la reciben en un duelo.
          </p>
          <p>
            Siguen a la vista {{ DIAS_DE_OLVIDO }} días naturales y después dejan de publicarse. El diseño reconoce ese olvido programado entre los diez derechos de quien usa la herramienta, como cuenta «El decálogo», pero sin plazo, y el de la DEMO es igual para todas las organizaciones. También confía en que la firma dé contexto a la crítica, y en que el voto público ayude a respetar a quien discrepa (sección 8).
          </p>
          <p>
            Con el censo, las contribuciones y los votos publicados, cualquiera de la organización sabe también quién no firmó y quién no votó, la otra cara del voto con nombre. El censo dice a quién alcanzaba el comicio, y el libro de Comparaciones, quién votó, y sin los dos el resultado no se podría comprobar.
          </p>
          <p>
            El diseño asume esa exposición y pide a cambio una participación voluntaria, sin represalias fuera de la herramienta (el segundo derecho del decálogo). Esa condición no la asegura ningún código, sino la organización.
          </p>

          <h2>Cuánto acierta</h2>
          <p>
            Las cifras del diseño proceden de simulaciones (sección 9.2 y Apéndice D). En ellas, cada contribución tiene una calidad que nadie ve, en la escala Elo de los ajedrecistas, y quien vota prefiere la mejor de las dos con una probabilidad que crece con la distancia entre ellas. Votan tantas personas como contribuciones compiten, y con más votantes para las mismas contribuciones se acertaría más.
          </p>
          <p>
            Según el escenario, la mejor de dos contribuciones separadas por la distancia media gana el 67&nbsp;%, el 75&nbsp;% o el 80&nbsp;% de las veces, y cuanto más dispares son las calidades, más fácil es ordenarlas (Apéndice I). En más de un millón de comicios simulados, el diseño cuenta cuántas veces queda primera la contribución de más calidad, la de mayor consenso:
          </p>
          <figure class="mt-6 acierto-en-fichas">
            <table role="table" class="w-full text-pequeno sm:text-base tabular-nums text-left border-collapse">
              <thead role="rowgroup">
                <tr role="row" class="fila-cabecera">
                  <th role="columnheader" scope="col" class="celda-cabecera py-2 text-right">Contribuciones</th>
                  <th role="columnheader" scope="col" class="celda-cabecera py-2 pl-2 sm:pl-3">Comparaciones por persona</th>
                  <th role="columnheader" scope="col" class="celda-cabecera py-2 pl-2 sm:pl-3">Acierta la de mayor consenso</th>
                </tr>
              </thead>
              <tbody role="rowgroup" class="filas-separadas">
                @for (a of acierto; track a.contribuciones) {
                  <tr role="row">
                    <td role="rowheader" data-rotulo="Contribuciones" class="py-2 text-right">{{ a.contribuciones }}</td>
                    <td role="cell" data-rotulo="Comparaciones por persona" class="py-2 pl-2 sm:pl-3">{{ a.comparaciones }}</td>
                    <td role="cell" data-rotulo="Acierta la de mayor consenso" class="py-2 pl-2 sm:pl-3 font-semibold">{{ a.acierto }}</td>
                  </tr>
                }
              </tbody>
            </table>
            <figcaption class="mt-4 max-w-lectura text-pequeno text-texto-suave">
              En cada fila, la cifra menor es la del escenario con menos comparaciones y calidades más parecidas (67&nbsp;%), y la mayor, la del que tiene más comparaciones y calidades más dispares (80&nbsp;%). El Apéndice A indica el margen de error de cada una. Al azar, se acertaría una vez de cada diez, de cada mil o de cada cien mil.
            </figcaption>
          </figure>
          <p class="mt-6">
            Lo que no acierta también cuenta, porque la contribución de mayor consenso puede quedar segunda. Casi siempre está en el primer cuarto, el que publica Referentes: en las simulaciones de la DEMO, con veinte contribuciones, otras tantas personas y 20 votos de cada una, del 96&nbsp;% a más del 99&nbsp;% de las veces. Aun así, la clasificación orienta, pero no es concluyente, y lo que se haga con ella lo decide la organización.
          </p>

          <h2>Los seis índices del diseño</h2>
          <p>
            El diseño mide su algoritmo con seis índices (sección 9.3), cada uno sobre algo que se espera de un buen arbitraje:
          </p>
          <ul>
            <li>Cuánto se parece la clasificación entera a lo que de verdad prefiere la organización («democracia»).</li>
            <li>Cuánto mejores que la media son las contribuciones que el sorteo lleva a los duelos («meritocracia»).</li>
            <li>Cuántas veces queda primera la de mayor consenso («liderazgo»), que son las cifras de «Cuánto acierta».</li>
            <li>Cuántas veces aparece en un duelo la contribución menos vista («libertad de expresión»).</li>
            <li>Si los rivales de cada duelo son tan desiguales como dos contribuciones tomadas al azar, lo bastante para decidir sin esfuerzo y no tanto que el voto se dé por hecho («duelo natural»).</li>
            <li>Cuántas veces falla al señalar la última, para que nadie cargue con ese puesto («perdedor desconocido»).</li>
          </ul>
          <p>
            Cinco de ellos piden conocer la calidad de cada contribución, que solo existe en una simulación. En cambio, el de libertad de expresión no lo pide, y es el único que se puede medir en un comicio real (Apéndice G), así que Referentes, la página de la clasificación, lo publica al concluir. Desde veinte contribuciones, añade las veces que han aparecido, como mínimo, el 95&nbsp;% de ellas.
          </p>

          <h2>El decálogo</h2>
          <p>
            El diseño reconoce diez derechos a quien usa la herramienta (Apéndice E). Los cuatro primeros son teóricos y metodológicos:
          </p>
          <ol>
            <li>A la información accesible sobre el propósito y el funcionamiento de la herramienta, con énfasis en los seis derechos algorítmicos y en sus garantías estadísticas, que se pueden auditar con un ordenador doméstico.</li>
            <li>A una participación voluntaria, informada, accesible y sin represalias fuera de la herramienta.</li>
            <li>A publicar un solo texto, extenso y de tema libre, que nadie obliga a escribir, con nombre, pero solo para su organización, con olvido programado y sin más censura que la de los votos.</li>
            <li>A un voto universal, accesible, igual para todos y no obligatorio, que cada cual emite varias veces y no puede delegar, con nombre, pero solo para su organización, con olvido programado y «socialmente reconocible».</li>
          </ol>
          <p>
            Los seis siguientes son algorítmicos, uno por índice, y la DEMO los atiende así:
          </p>
          <ol start="5">
            <li>A la libertad de expresión, con una visibilidad mínima. Referentes publica cuántas veces ha aparecido en un duelo la menos vista.</li>
            <li>A una asimetría natural en cada duelo, pues los rivales proceden del sorteo ponderado, y nadie los escoge.</li>
            <li>A la indulgencia con quien queda último. Las menos valoradas aparecen menos, así que su puesto es incierto, y Referentes publica solo el primer cuarto.</li>
            <li>A una clasificación que represente lo que se votó. Se rehace con el libro de Comparaciones, y el sorteo, con la semilla publicada al concluir.</li>
            <li>A una visibilidad proporcional al mérito, pues el peso de cada contribución en el sorteo es su puntuación.</li>
            <li>A una predicción auditable, aunque no concluyente, de la contribución de mayor consenso, como advierte Referentes junto a la clasificación.</li>
          </ol>

          <!-- Lo que el método no garantiza, reunido: cada límite lo cuentan
               también la sala, los manuales o el README, adonde lleva. -->
          <h2>Límites</h2>
          <p>
            Lo que el método no garantiza, y dónde se cuenta:
          </p>
          <ul>
            <li>Unos pocos votos coordinados pesan en cuanto se cierra su bloque, que los retrasa, pero no los anula, como cuenta «Economía de la atención».</li>
            <li>El sorteo ponderado deja intuir qué va delante, porque las que más aparecen suelen ir ganando, como explica <a routerLink="/manual/participante" [queryParams]="{ seccion: 'puedes-comprobarlo-tu' }" class="enlace">Puedes comprobarlo tú</a>, en el manual del Participante.</li>
            <li>Ninguna regla asegura un mínimo de duelos, así que, si vota poca gente, alguna contribución puede no aparecer en ninguno, y Referentes lo advierte al concluir.</li>
            <li>La clasificación no es concluyente, y la de mayor consenso puede quedar segunda, como cuenta «Cuánto acierta».</li>
            <li>El sorteo se rehace con lo publicado, así que quien lo rehaga casi siempre puede deducir el sentido de un voto anulado por un derecho al olvido, como advierte <a routerLink="/manual/participante" [queryParams]="{ seccion: 'el-derecho-al-olvido' }" class="enlace">El derecho al olvido</a>, en el manual del Participante.</li>
            <li>El operador del servicio conoce la semilla del sorteo antes de que se congele la lista, y solo lo evitaría un azar público que nadie conociera de antemano, como cuenta <a [href]="EN_EL_REPOSITORIO.faltas" target="_blank" rel="noopener" class="enlace">Lo que le falta para un comicio <span class="whitespace-nowrap">real<app-icono nombre="flecha-fuera" clase="flecha hacia-fuera inline w-5 h-5 ml-0.5 align-[-0.125em]" /></span><span class="sr-only"> (se abre en otra pestaña)</span></a>, en el README.</li>
          </ul>

          <!-- Las otras lecturas, que en el teléfono la barra no enlaza. -->
          <a data-no-imprimir routerLink="/manifiesto" class="group mt-16 flex items-center gap-4 border-y border-borde py-4 sm:py-5">
            <app-icono nombre="flecha-izquierda" [tamano]="20" clase="text-texto-suave group-encima:text-texto flecha hacia-atras" />
            <span class="min-w-0">
              <span class="block epigrafe">Anterior<span class="sr-only">:</span></span>
              <span class="mt-1 block font-serif text-titulo-4 text-texto underline-offset-[0.2em] decoration-1 group-encima:underline">Manifiesto</span>
            </span>
          </a>
          <a data-no-imprimir routerLink="/manual/indice" class="group flex items-center justify-between gap-4 border-b border-borde py-4 sm:py-5">
            <span class="min-w-0">
              <span class="block epigrafe">Siguiente<span class="sr-only">:</span></span>
              <span class="mt-1 block font-serif text-titulo-4 text-texto underline-offset-[0.2em] decoration-1 group-encima:underline">Manuales</span>
            </span>
            <app-icono nombre="flecha-derecha" [tamano]="20" clase="text-texto-suave group-encima:text-texto flecha" />
          </a>
        </article>
      </main>

      <app-pie />
    </div>
  `
})
export class MetodologiaComponent implements OnDestroy {
  readonly DISENO = DISENO_DE_POLIVOZ;
  readonly acierto = ACIERTO;
  readonly EN_EL_REPOSITORIO = EN_EL_REPOSITORIO;
  readonly DIAS_DE_OLVIDO = DIAS_DE_OLVIDO;
  readonly ESPERA_DEL_VOTO_EN_LETRA = ESPERA_DEL_VOTO_EN_LETRA;
  // El ejemplo del bloque, calculado con las reglas del servicio: si cambian,
  // el ejemplo cambia con ellas. La fórmula no se escribe aquí: la da el
  // formato de los documentos, en el README, que la página enlaza.
  readonly bloque = (() => {
    const { contribuciones, censo, ratio } = EJEMPLO_DEL_BLOQUE;
    const encuentros = encuentrosEsperados(censo, ratio, contribuciones);
    return { contribuciones, censo, techo: techoDeVotos(ratio, contribuciones), m: tamanoDeBloque(contribuciones, encuentros) };
  })();
  // La calculadora de «Pruébalo». Hasta cincuenta votos por lado: con más, la
  // barra de la contribución sin votos se reduce a un punto.
  readonly MAXIMO = 50;
  readonly favor = signal(3);
  readonly contra = signal(1);
  readonly contadores = [
    { id: 'favor' as const, rotulo: 'A favor' },
    { id: 'contra' as const, rotulo: 'En contra' }
  ];
  valor(id: 'favor' | 'contra'): number { return id === 'favor' ? this.favor() : this.contra(); }
  mover(id: 'favor' | 'contra', paso: number) {
    const s = id === 'favor' ? this.favor : this.contra;
    s.set(Math.max(0, Math.min(this.MAXIMO, s() + paso)));
  }

  // Mantener pulsado repite, como los mandos de una cifra: sin repetir, llegar
  // a cincuenta a favor desde los tres de partida pediría cuarenta y siete
  // pulsaciones. El paso del puntero lo da `apretar`, y el clic que lo sigue no
  // suma otro; el del teclado sí, que llega sin apretar (su `detail` es cero).
  soltar = () => {};
  apretar(id: 'favor' | 'contra', paso: number, evento: PointerEvent) {
    if (evento.button !== 0) return;
    this.soltar();
    this.soltar = repetirAlMantener(() => {
      const antes = this.valor(id);
      this.mover(id, paso);
      return this.valor(id) !== antes;
    });
  }
  pulsar(id: 'favor' | 'contra', paso: number, evento: MouseEvent) {
    if (evento.detail === 0) this.mover(id, paso);
  }
  ngOnDestroy() { this.soltar(); }
  readonly pts = computed(() => puntuacion(this.favor(), this.contra()));
  readonly ptsTexto = computed(() => dosDecimales(this.pts()));
  // Comparada con una contribución sin votos, que pesa 1,00: cada extracción es
  // proporcional al peso, que es la puntuación. Cuántas veces sale no se dice:
  // depende de las demás, porque la segunda extracción no repite la primera.
  readonly frase = computed(() => {
    const p = this.pts();
    if (p === 1) return 'En el sorteo, pesa lo mismo que una contribución sin votos.';
    // «Veces lo que» sirve por encima y por debajo de 1, y evita que la cifra
    // se lea como otra puntuación.
    return `En cada extracción del sorteo, pesa ${dosDecimales(p)} veces lo que una contribución sin votos.`;
  });
  readonly barras = computed(() => {
    const p = this.pts(), tope = Math.max(p, 1);
    return [
      { rotulo: 'Esta', cifra: this.ptsTexto(), ancho: (p / tope) * 100, color: 'bg-primario' },
      { rotulo: 'Sin votos', cifra: dosDecimales(1), ancho: (1 / tope) * 100, color: 'bg-borde-control' }
    ];
  });

  // Calculados con la regla, no escritos a mano: si la regla cambia, la tabla
  // cambia con ella.
  readonly casos = CASOS.map(([favor, contra]) => ({
    favor, contra,
    sinSuavizar: contra === 0 ? (favor === 0 ? 'indefinido' : 'infinito') : dosDecimales(favor / contra),
    pts: dosDecimales(puntuacion(favor, contra))
  }));
}
