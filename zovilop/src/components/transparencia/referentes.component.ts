// La clasificación: solo su primer cuarto; el resto expondría a sus
// autores sin cambiar el resultado, y Comparaciones publica todos los votos.
// El índice del §9.3.4 (el suelo de visualizaciones del 95 % y, desde veinte
// contribuciones, también el mínimo, que es la cifra del diseño) se lee sobre
// todas las vigentes: las menos vistas suelen quedar fuera del cuarto. El
// documento se rehace con el libro de Comparaciones, Contribuciones y el censo
// que se ofrecen descargar (`referentes-publicados.ts`), no con otra respuesta
// del servicio.

import { Component, inject, computed } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FichaDirective } from '../ui/ficha.directive';
import { RouterLink } from '@angular/router';
import { comparaPuntuacion, enumeracion, puntuacion } from '../../services/nucleo';
import { PolivozService } from '../../services/polivoz.service';
import { HuellaComponent } from '../ui/huella.component';
import { CartelComponent } from '../ui/cartel.component';
import { IconoComponent } from '../ui/icono.component';
import { ReglasComponent } from './reglas.component';
import { MuestraComponent } from './muestra.component';
import { TablaReferentesComponent } from './tabla-referentes.component';
import { ComoSeHaceComponent } from '../ui/como-se-hace.component';
import { DosDecimalesPipe } from '../ui/dos-decimales.pipe';
import { ConMillaresPipe } from '../ui/con-millares.pipe';
import { UnidadPipe } from '../ui/unidad.pipe';
import { tituloDelOlvido, DIAS_DE_OLVIDO } from '../../services/reglas';
import { cifraDe } from '../../services/cabecera';
import { AvisoDeLaCasaComponent } from '../ui/aviso-de-la-casa.component';
import { ComprobacionesPublicadas } from './comprobaciones';
import { leerReferentes } from './referentes-publicados';
import { Armazon } from '../ui/armazon';
import { PUBLICAR_LA_RESPUESTA } from '../ui/rotulos';

@Component({
  selector: 'app-referentes',
  imports: [FichaDirective, DosDecimalesPipe, RouterLink, HuellaComponent, CartelComponent, IconoComponent, MuestraComponent, TablaReferentesComponent, ComoSeHaceComponent, ConMillaresPipe, NgTemplateOutlet, UnidadPipe, ReglasComponent, AvisoDeLaCasaComponent],
  host: { class: 'block' },
  template: `
        <section>

            <!-- La participación frente al umbral. Cerrada la votación, cuántas
                 cuentas con voto votaron y si alcanzan el umbral; antes, sin
                 cifra (a mitad sería un resultado parcial que condicionaría el
                 voto), el umbral y cuándo se contará o se publicará. Va en un
                 párrafo, sin caja: con la clasificación publicada, encima de la
                 tabla, con su icono y el tono del veredicto; sin ella, al pie
                 del cartel que lo dice, sin repetir su fecha ni su porqué. -->
            <ng-template #participacionDicha>
                @if (participacion(); as p) {
                <!-- «han votado»: la cifra cuenta votantes, no cuentas. -->
                <strong class="font-semibold" [class]="servicio.resultadosPublicos() ? colorDeLaParticipacion() : 'text-texto'">Participación: {{ p.votantes | conMillares }} de {{ p.verificados | unidad:'cuenta con voto':'cuentas con voto' }} {{ p.votantes === 1 ? 'ha' : 'han' }} votado, el {{ p.pct }}&nbsp;%.</strong>
                <!-- Sin clasificación o sin votación, la cifra no se compara. -->
                @if (servicio.sinClasificacion()) {
                Sin clasificación, el umbral no dice nada.
                } @else if (servicio.techoAlCerrar()?.limite === 0) {
                Sin votación, el umbral no dice nada.
                } @else {
                Umbral que fijó la casa: {{ p.umbral }}&nbsp;%.
                @if (p.alcanzaElUmbral) { La participación lo {{ servicio.documentosCaducados() ? 'alcanzó' : 'alcanza' }}. } @else { La participación no lo {{ servicio.documentosCaducados() ? 'alcanzó' : 'alcanza' }}. }
                }
                } @else if (servicio.sinClasificacion()) {
                <!-- El cartel ya dice que no habrá clasificación, y por qué. -->
                <strong class="font-semibold text-texto">Participación: se publicará el {{ servicio.momentoDelHito('finVotacion') }}, al cerrarse la votación.</strong>
                Sin clasificación, el umbral no dirá nada.
                } @else if (congelada()) {
                <!-- Cuándo, y por qué no antes, ya lo dice el cartel. -->
                <strong class="font-semibold text-texto">Participación: se publicará con la clasificación.</strong>
                Umbral que fijó la casa: {{ servicio.config().umbralParticipacion }}&nbsp;% de las cuentas con voto. Si no se alcanza, la clasificación se publicará igual.
                } @else {
                <strong class="font-semibold text-texto">Participación: se contará desde el {{ servicio.momentoDelHito('finPublicacion') }}, al abrirse la Votación.</strong>
                Umbral que fijó la casa: {{ servicio.config().umbralParticipacion }}&nbsp;% de las cuentas con voto. Si no se alcanza, la clasificación se publicará igual.
                }
            </ng-template>

            @if (!servicio.resultadosPublicos()) {
            <!-- Sin contribuciones vigentes no se anuncia una clasificación
                 que no habrá, ni se da por caducada una que no hubo. -->
            @if (servicio.sinClasificacion()) {
            <app-cartel sinAccion [titulo]="servicio.fase() === 'Clasificación' ? 'Este comicio concluyó sin clasificación' : 'Este comicio no tendrá clasificación'">
                <app-icono icono nombre="candado" />
                @if (servicio.fase() === 'Clasificación') {
                No tenía ninguna contribución vigente que ordenar.
                } @else {
                No tiene ninguna contribución vigente, y la lista congelada no admite nuevas: no habrá nada que ordenar.
                }
                <p nota data-participacion class="mt-3 text-pequeno text-texto-suave"><ng-container *ngTemplateOutlet="participacionDicha" /></p>
            </app-cartel>
            } @else if (servicio.documentosCaducados()) {
            <app-cartel sinAccion [titulo]="tituloDelOlvido(DIAS_DE_OLVIDO, 'La clasificación')">
                <app-icono icono nombre="candado" />
                {{ servicio.avisoDeOlvido().texto }}
                <p nota data-participacion class="mt-3 text-pequeno text-texto-suave"><ng-container *ngTemplateOutlet="participacionDicha" /></p>
            </app-cartel>
            } @else {
            <app-cartel sinAccion titulo="La clasificación aún no se ha publicado">
                <app-icono icono nombre="candado" />
                Se publicará el {{ servicio.momentoDelHito('finVotacion') }}, al cerrarse la votación.
                No hay clasificación provisional: los resultados parciales influirían en quien vota después, y el diálogo dejaría de ser una suma de juicios independientes. El censo con su actividad, las contribuciones, los votos y la clasificación se publican a la vez.
                <p nota data-participacion class="mt-3 text-pequeno text-texto-suave"><ng-container *ngTemplateOutlet="participacionDicha" /></p>
            </app-cartel>
            }

            <!-- Ejemplo plegado de la tabla por llegar, salvo si el documento
                 ya caducó o si no habrá tabla. -->
            @if (!servicio.documentosCaducados() && !servicio.sinClasificacion()) {
            <app-muestra tabla="referentes" />
            }
            } @else {
            <!-- El veredicto, en el renglón de lo que pasa: su icono, lo que
                 cuenta en su tono y lo demás en el texto suave. -->
            <p data-participacion [attr.data-tono]="tonoDeLaParticipacion()" class="mb-6 max-w-lectura flex items-start gap-2 text-pequeno text-texto-suave">
                <app-icono [nombre]="iconoDeLaParticipacion()" [tamano]="16" [clase]="'mt-0.5 shrink-0 ' + colorDeLaParticipacion()" />
                <span><ng-container *ngTemplateOutlet="participacionDicha" /></span>
            </p>

            <!-- La misma tabla que el ejemplo plegado. -->
            @let visibilidad = comprobacion().visibilidad;
            <app-tabla-referentes [filas]="filas()" [enlaza]="true"
                vacio="Sin contribuciones vigentes, no hay clasificación que publicar." />

            <!-- Sin un voto que cuente, el orden no lo decide nadie: se dice, y
                 con filas anuladas por un olvido no se afirma que nadie votara.
                 Con votos, que la clasificación no es concluyente. Con una
                 sola contribución no hay orden del que hablar. -->
            @if (visibilidad.vigentes > 1) {
            @if (participacion()?.votantes === 0) {
            <p data-nadie-voto class="mt-4 max-w-lectura text-pequeno text-texto">{{ sinVotos() }}</p>
            } @else {
            <p class="mt-4 max-w-lectura text-pequeno text-texto-suave">La clasificación orienta, pero no es concluyente: la contribución de mayor consenso puede quedar segunda, y lo que se haga con el resultado lo decide la organización.</p>
            }
            }

            @if (!servicio.sinClasificacion()) {
            <!-- La propia, si quedó fuera del cuarto (dentro, la tabla ya la
                 marca). Su sala de publicación ya le enseña el puesto. En un
                 renglón, sin caja, como lo propio en los otros documentos
                 («Buscar mi fila», «Ver solo mis 9 votos»): su ficha ya dice
                 que es suya. -->
            @if (miPuesto(); as mio) {
            @if (!mio.referente) {
            <p data-no-imprimir class="mt-4 max-w-lectura text-pequeno text-texto">
                Tu contribución, la
                <span class="whitespace-nowrap"><span zvFicha="contribucion" propia>{{ mio.id }}</span>,</span>
                quedó en el puesto {{ mio.puesto }} de {{ mio.de }}, fuera del cuarto que se publica.
                @if (armazon.abriria('/publicar')) {Sus votos y su puntuación, en <a routerLink="/publicar" class="enlace font-semibold">tu sala de publicación</a>.}
            </p>
            }
            }

            <!-- Lo que la casa hará con ellos: la respuesta que su Anfitrión
                 da desde los avisos de la casa («respuestaALosReferentes»),
                 firmada y fechada, la última primero. Sin ella, quién la da
                 y, a quien la daría, dónde. Su rótulo no es un título: el
                 siguiente tras el de la pantalla es el del método, «Cómo se
                 hace», como en los demás documentos. -->
            @let respuestas = servicio.respuestaALosReferentes();
            <section data-respuesta-de-la-casa aria-labelledby="titulo-respuesta-de-la-casa" class="mt-8 max-w-lectura">
                <p id="titulo-respuesta-de-la-casa" class="epigrafe">Respuesta de la casa</p>
                @if (respuestas.length) {
                <ul role="list" class="mt-3 libro filas-separadas">
                    @for (a of respuestas; track a.id) {
                    <li class="py-4"><app-aviso-de-la-casa [aviso]="a" sinAlcance /></li>
                    }
                </ul>
                } @else {
                <p data-sin-respuesta class="mt-1 max-w-lectura text-pequeno text-texto-suave">
                    {{ servicio.nombreDeLaCasa() }} aún no ha dicho qué hará con sus Referentes. Lo dice su Anfitrión, en los avisos de la casa, y sale aquí.
                    @if (respondeQuienMira()) {
                    <a data-responder data-no-imprimir [routerLink]="PUBLICAR_LA_RESPUESTA.ruta" [queryParams]="PUBLICAR_LA_RESPUESTA.consulta" [fragment]="PUBLICAR_LA_RESPUESTA.fragmento" class="enlace font-semibold">{{ PUBLICAR_LA_RESPUESTA.texto }}</a>
                    }
                </p>
                }
            </section>
            }

            <!-- El sello y, al pie, lo que se comprueba con el libro: que la
                 clasificación y las cifras de la cabecera salgan de él. -->
            <app-huella [sellado]="servicio.sellado('referentes')" [datos]="[filas().length | unidad:'referente':'referentes']">
                <app-reglas data-reglas-de-referentes [reglas]="comprobacion().reglas" />
            </app-huella>

            @if (servicio.sellado('referentes').alterado) {
            <!-- El sello da la huella publicada y la de este archivo; aquí, el
                 porqué: un olvido tras el cierre, si el registro lo anota y
                 deja su rastro, y si no, que nada lo explica. -->
            @if (porQueCambio() === 'olvido') {
            <div data-huella-cambiada class="mt-3 max-w-lectura space-y-2 text-pequeno text-aviso">
                <p>Tras publicarse la clasificación, alguien ejerció su derecho al olvido, como anota el registro administrativo. El olvido anula sus votos, retira su contribución y tacha su nombre en las de los demás, así que este archivo ya no da la huella publicada.</p>
                <p>Esa sigue acreditando la clasificación que salió al cerrarse la votación. El rastro de un olvido no descarta una manipulación que lo imite: quien guardó el documento de entonces puede compararlo con este.</p>
            </div>
            <!-- Las dos clasificaciones: la de hoy, arriba, y la que se publicó
                 al concluir, que guardó el cierre, cada contribución como está
                 hoy en la lista. Su rótulo tampoco es un título. -->
            @if (filasAlConcluir().length) {
            <section data-al-concluir aria-labelledby="referentes-al-concluir" class="mt-8">
                <p id="referentes-al-concluir" class="epigrafe">Al concluir</p>
                <p class="mt-2 mb-4 max-w-lectura text-pequeno text-texto-suave">Así se publicaron, con la huella publicada. La clasificación de hoy va sin los votos ni la contribución de quien ejerció el olvido, y en las dos su nombre va tachado.</p>
                <app-tabla-referentes nombre="Referentes al concluir" [filas]="filasAlConcluir()" />
            </section>
            }
            } @else {
            <div data-huella-cambiada data-sin-explicacion class="mt-3 max-w-lectura space-y-2 text-pequeno text-peligro">
                <p><strong class="font-semibold">La clasificación ha cambiado desde que se publicó, y nada de lo que consta lo explica.</strong>&ngsp;@if (porQueCambio() === 'sin-olvido') {El registro administrativo no anota desde entonces ningún derecho al olvido, lo único que lo cambiaría.} @else {El registro administrativo anota desde entonces algún derecho al olvido, pero de nadie de este censo, y ningún texto lleva un nombre tachado.}</p>
                <p>Este archivo ya no da la huella publicada. Esa sigue acreditando la que salió al cerrarse la votación, y quien la anotó puede reclamarlo ante quien dice <a routerLink="/ayuda" fragment="recurso" class="enlace">A quién acudir</a>, en el Centro de ayuda.</p>
            </div>
            }
            }
            @if (comprobacion().descuadres.length) {
            <!-- Dé o no su huella: lo que no sale del libro. -->
            <div data-referentes-sin-cuadrar data-sin-explicacion class="mt-3 max-w-lectura space-y-2 text-pequeno text-peligro">
                <p><strong class="font-semibold">Este documento no sale del libro de Comparaciones:</strong></p>
                <ul class="list-disc pl-5 space-y-1.5">
                    @for (d of comprobacion().descuadres; track d) {
                    <li>{{ d }}</li>
                    }
                </ul>
            </div>
            }

            <!-- Al pie, por qué solo un cuarto, para que no parezca un
                 recorte, cómo sale el orden y el índice de libertad de
                 expresión; sin clasificación, de dónde saldría. El método va
                 siempre, con su título, que es el siguiente tras el de la
                 pantalla y del que cuelga el del verificador. -->
            <app-como-se-hace>
            @if (!filas().length) {
            <p data-metodo-sin-clasificacion class="max-w-lectura">
                <strong class="text-texto">La clasificación sale del libro de Comparaciones.</strong>
                Ordena las contribuciones vigentes por su puntuación, sus votos a favor más uno divididos entre sus votos en contra más uno, y publica el primer cuarto. Este comicio no tiene ninguna vigente que ordenar, y el documento solo lleva su cabecera, con la participación, el umbral y el índice de libertad de expresión.
            </p>
            } @else {
            @if (visibilidad.vigentes > filas().length) {
            <p class="max-w-lectura">
                <strong class="text-texto">Se publica el primer cuarto: {{ filas().length }} de {{ visibilidad.vigentes }}.</strong>
                Enseñar el resto no cambiaría el resultado y expondría a sus autores. La auditoría no pierde nada: Comparaciones publica uno a uno los votos de las {{ visibilidad.vigentes }}, y cualquiera puede rehacer la cuenta.
            </p>
            <p class="max-w-lectura">
                <strong class="text-texto">El orden lo da la puntuación:</strong> los votos a favor más uno, entre los votos en contra más uno. A igual puntuación, lo da el número público de cada contribución, que sale del barajado de la lista congelada.
                @if (empateEnElCorte(); as e) {
                  <span>En el corte, empatan a {{ e.puntos | dosDecimales }}: {{ e.dentro.length === 1 ? 'entra' : 'entran' }} {{ cuales(e.dentro) }}, y {{ e.fuera.length === 1 ? 'queda' : 'quedan' }} fuera {{ cuales(e.fuera) }}.</span>
                }
            </p>
            <p class="max-w-lectura">
                El sello rehace la clasificación con los documentos que se descargan en Transparencia. Con el libro de Comparaciones y Contribuciones, cada voto da uno a favor a la que gana y uno en contra a la que pierde, y cada emparejamiento cuenta una visualización a las dos.
            </p>
            <p class="max-w-lectura">
                La participación sale de las cuentas que tenían voto, que la cabecera del documento da por su número del censo, y de quién votó según el libro. Esas cuentas pueden ser menos que las filas del censo: antes de votar, se activa la cuenta, y el personal del servicio no vota. El índice de libertad de expresión sale de las visualizaciones de todas las vigentes.
            </p>
            } @else {
            <p class="max-w-lectura">
                <strong class="text-texto">Hay una sola contribución vigente.</strong> La clasificación se publica entera, porque no hay cuarto que recortar.
            </p>
            }

            <!-- Qué es una visualización y cuántas alcanzan casi todas. -->
            <p class="max-w-lectura">
                Una visualización es cada vez que una contribución sale en un duelo, lo gane o lo pierda: mide la visibilidad, no el apoyo. Se cuentan en el libro de Comparaciones, que anota cada duelo al servirlo, también el que nadie llegó a votar. Las contribuciones que van ganando salen más, porque cada una entra en el sorteo con un peso igual a su puntuación.
            </p>
            <p class="max-w-lectura">
                @if (visibilidad.apartadas) {
                <strong class="text-texto">El 95&nbsp;% de las contribuciones han recibido al menos {{ visibilidad.suelo | unidad:'visualización':'visualizaciones' }}.</strong>
                Para decirlo se {{ visibilidad.apartadas === 1 ? 'aparta la menos vista' : 'apartan las ' + visibilidad.apartadas + ' menos vistas' }} de las {{ visibilidad.vigentes }} vigentes, y así un solo caso raro no distorsiona la cifra.
                } @else if (visibilidad.vigentes === 1) {
                <!-- Una sola: su cifra, sin «al menos». -->
                <strong class="text-texto">La única contribución ha recibido {{ visibilidad.suelo | unidad:'visualización':'visualizaciones' }}.</strong>
                } @else {
                <strong class="text-texto">Las {{ visibilidad.vigentes }} contribuciones han recibido al menos {{ visibilidad.suelo | unidad:'visualización':'visualizaciones' }}.</strong>
                Es la cifra de la menos vista: con menos de veinte contribuciones, no se aparta ninguna.
                }
            </p>

            <!-- Qué es esa cifra: el índice del diseño, sobre todas las
                 vigentes. Desde veinte, el suelo y el mínimo pueden separarse,
                 y se dan los dos: el mínimo es la cifra del diseño. -->
            <p class="max-w-lectura">
                Es el índice de libertad de expresión del diseño, el único de los seis medible en un comicio real, y se lee sobre {{ visibilidad.vigentes === 1 ? 'la única vigente, la misma que esta tabla publica' : 'las ' + visibilidad.vigentes + ' vigentes y no sobre el cuarto que esta tabla publica' }}.
                @if (visibilidad.apartadas) {
                El diseño lo define como la visibilidad mínima, sin apartar ninguna: aquí, {{ visibilidad.minimo | unidad:'visualización':'visualizaciones' }}.
                }
            </p>

            <p class="max-w-lectura">
                En el documento descargable, como en el de Contribuciones, una contribución que empiece por «=», «+», «-», «@» o un apóstrofo lleva delante un apóstrofo que la desarma en una hoja de cálculo. También lo lleva lo que empiece así tras un punto y coma.
            </p>
            }
            </app-como-se-hace>
            }
        </section>
  `
})
export class ReferentesComponent {
  servicio = inject(PolivozService);
  // Si la sala de publicación se le abre a quien mira: a un Técnico que firmó
  // cuando aún participaba, no.
  protected readonly armazon = inject(Armazon);
  readonly DIAS_DE_OLVIDO = DIAS_DE_OLVIDO;
  // Por qué ya no se publica, con las palabras de `reglas.ts`.
  readonly tituloDelOlvido = tituloDelOlvido;
  // Si quien mira daría la respuesta de la casa: su Anfitrión, con la cuenta
  // activada (`motivoSinAvisar`).
  readonly respondeQuienMira = computed(() => this.servicio.motivoSinAvisar('·', 'referentes') === null);
  // Su acto, con el rótulo que le da también «Ahora» en su Inicio.
  readonly PUBLICAR_LA_RESPUESTA = PUBLICAR_LA_RESPUESTA;

  // El documento, rehecho con el libro de Comparaciones, Contribuciones y el
  // censo que se ofrecen descargar, con lo que no sale de él
  // (`ComprobacionesPublicadas`). Y por qué ya no da la huella que se publicó al
  // cierre: un olvido posterior, o lo que falta.
  private readonly comprobaciones = inject(ComprobacionesPublicadas);
  readonly comprobacion = this.comprobaciones.deReferentes;
  readonly porQueCambio = computed(() => this.comprobaciones.porQueCambio('referentes'));

  // Las filas del archivo, que escribe la puntuación con dos decimales.
  readonly filas = computed(() => leerReferentes(this.servicio.sellado('referentes').csv).filas.map(([puesto, puntos, vistas, id, texto, autor]) => ({
    id, puesto: cifraDe(puesto), puntos: cifraDe(puntos) / 100, vistas: cifraDe(vistas), texto, autor, propia: id === this.servicio.miContribucion()?.id
  })));

  // Los Referentes que se publicaron al concluir, si un olvido posterior
  // cambió la clasificación: con sus votos de entonces y cada contribución
  // como está hoy. No tienen archivo: los guardó el cierre.
  readonly filasAlConcluir = computed(() => this.servicio.referentesAlConcluir().map((c, i) => ({
    id: c.id, puesto: i + 1, puntos: puntuacion(c.aFavor, c.enContra), vistas: c.vistas ?? 0, texto: c.texto,
    autor: this.servicio.numeroEnElCenso({ nombre: c.firmante, filaOlvidada: c.filaOlvidada }), propia: !!c.propia
  })));

  // Las que puntúan como la última publicada, a cada lado del corte: lo decide
  // el número público, y el pie lo dice en vez de enseñar una y callar la otra.
  readonly empateEnElCorte = computed(() => {
    const orden = this.comprobacion().clasificacion;
    const corte = this.filas().length;
    const ultima = orden[corte - 1], siguiente = orden[corte];
    if (!ultima || !siguiente) return null;
    const puntos = puntuacion(ultima.aFavor, ultima.enContra);
    const igual = (p: { aFavor: number; enContra: number }) => comparaPuntuacion(p.aFavor, p.enContra, ultima.aFavor, ultima.enContra) === 0;
    if (!igual(siguiente)) return null;
    return { puntos, dentro: orden.slice(0, corte).filter(igual).map(p => p.id), fuera: orden.slice(corte).filter(igual).map(p => p.id) };
  });

  // «la 7», «la 7 y la 9», «la 7, la 9 y la 12».
  cuales(ids: readonly string[]): string {
    return enumeracion(ids.map(id => 'la ' + id));
  }

  // Puesto de la contribución vigente de quien mira, si la hay.
  readonly miPuesto = this.servicio.miPuesto;

  // Alcanza el umbral si vota al menos esa parte de las cuentas con voto (sin
  // el Técnico ni las olvidadas). Cuenta y veredicto salen de los documentos o,
  // si no se publican, del servicio; el veredicto no sale de la cifra pintada
  // (ver `umbralAlcanzado`), y no califica la clasificación: solo compara la
  // participación con lo que fijó la casa.
  readonly participacion = computed(() => {
    const p = this.servicio.resultadosPublicos() ? this.comprobacion().participacion : null;
    return p ? { ...p, alcanzaElUmbral: p.alcanzado } : this.servicio.participacionDelComicio(this.servicio.comicioActivo());
  });
  // Por qué el orden no lo decide ningún voto: el comicio no llegó a votarse,
  // un olvido anuló lo votado o nadie votó.
  readonly sinVotos = computed(() => {
    if (this.servicio.techoAlCerrar()?.limite === 0) return 'Este comicio no llegó a votarse, porque tenía menos de tres contribuciones. Sin votos, el orden lo da su número público.';
    const empatan = 'todas las contribuciones empatan a 1,00 y van en el orden de su número público.';
    return this.servicio.libroComparaciones().anonimizadas
      ? `No queda ningún voto en este comicio: o nadie votó, o quien votó ejerció después su derecho al olvido, y sus votos se anularon. Así, ${empatan}`
      : `Nadie votó en este comicio: ${empatan}`;
  });
  // El tono del veredicto, el de su icono y su cifra: alcanzado, el del éxito;
  // no alcanzado, el del aviso, y sin clasificación o sin votación, cuando no
  // se compara, el de la información.
  readonly tonoDeLaParticipacion = computed((): 'exito' | 'aviso' | 'info' => {
    const p = this.participacion();
    return !p || this.servicio.sinClasificacion() || this.servicio.techoAlCerrar()?.limite === 0 ? 'info' : p.alcanzaElUmbral ? 'exito' : 'aviso';
  });
  readonly iconoDeLaParticipacion = computed(() => ({ exito: 'visto', aviso: 'aviso', info: 'info' } as const)[this.tonoDeLaParticipacion()]);
  readonly colorDeLaParticipacion = computed(() => ({ exito: 'text-exito', aviso: 'text-aviso', info: 'text-info' } as const)[this.tonoDeLaParticipacion()]);

  // Si la lista ya está congelada, con la fase que se pinta.
  readonly congelada = this.servicio.listaCongelada;
}
