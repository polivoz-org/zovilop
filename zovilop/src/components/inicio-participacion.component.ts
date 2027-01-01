import { Component, inject, computed } from '@angular/core';
import { ChapaDirective } from './ui/chapa.directive';
import { PolivozService } from '../services/polivoz.service';
import { SoporteActivoComponent } from './ui/soporte-activo.component';
import { ActasQueTeConciernenComponent } from './ui/actas-que-te-conciernen.component';
import { AvisosPorLeerComponent } from './ui/avisos-por-leer.component';
import { ActivarCuentaComponent } from './ui/activar-cuenta.component';
import { PieComponent } from './ui/pie.component';
import { EntradaComponent } from './ui/entrada.component';
import { CabeceraComicioComponent } from './ui/cabecera-comicio.component';
import { AhoraComponent, Ahora, NADA_QUE_HACER } from './ui/ahora.component';
import { CalendarioDelComicioComponent } from './ui/calendario-del-comicio.component';
import { DocumentosPublicosComponent } from './ui/documentos-publicos.component';
import { alguienQueCoteja, rotuloDePublicar, rotuloDeVotar } from './ui/rotulos';
import { A_LOS_REFERENTES } from './ui/salida';
import { Armazon } from './ui/armazon';
import { ConMillaresPipe } from './ui/con-millares.pipe';
import { DiaComponent } from './ui/dia.component';
import { conMillares } from '../services/cifras';
import { antesDe, conListaCongelada, tituloDelOlvido, tiempoDeVotar, DIAS_DE_OLVIDO } from '../services/reglas';
import { FIRMA_QUE_NO_CABE, VOTO_QUE_NO_CABE, avisoDeLaCola, avisoFueraDelCenso, avisoSinClasificacion, avisoSinVotacion } from './ui/avisos';

// El Inicio de quien participa: el comicio, lo que le toca hacer ahora, el
// calendario, lo suyo en el comicio (su contribución y sus votos, en filas) y,
// al lado desde 1024 px, los documentos públicos, como en los Inicios de
// quien gobierna la casa.
//
// El título es el comicio y no la casa, que puede celebrar varios a la vez. La
// casa va en la barra si le deja sitio y, si no, como miga sobre el título; los
// demás comicios, en un selector junto al título.
@Component({
  selector: 'app-inicio-participacion',
  imports: [ChapaDirective, SoporteActivoComponent, ActasQueTeConciernenComponent, AvisosPorLeerComponent, ActivarCuentaComponent, PieComponent, EntradaComponent, CabeceraComicioComponent, AhoraComponent, CalendarioDelComicioComponent, DocumentosPublicosComponent, ConMillaresPipe, DiaComponent],
  template: `
    <div class="pantalla">
      <main class="cuerpo-pantalla">

        <!-- Gestor y Anfitrión, en el modo participación: la vuelta a su
             modo va en la cabecera. -->
        <app-cabecera-comicio />

        <div class="mt-8 space-y-10">
          <!-- Lo que toca hacer ahora. Sin cuenta activada, activarla: la
               cuenta es de la casa y vale para todos sus comicios. Tras
               activar, la tarjeta sigue para anunciarlo y el foco pasa al
               «Ahora». Fuera del censo, la tarjeta no promete este comicio, y
               el «Ahora» explica, una vez, por qué no se abre ninguna sala. -->
          <app-activar-cuenta marco="ahora" [proposito]="propositoDeActivar()" />
          @if (fueraDelCensoDelComicio()) {
            <app-ahora [ahora]="{ texto: fueraDelCenso(), acto: null }" />
          }
          @if (participa()) {
            <app-ahora [ahora]="ahora()" />
          }
        </div>

        <!-- Tras lo que toca hacer y antes del calendario: la visita del
             soporte, mientras dura, y lo que otros firmaron sobre quien mira o
             el Anfitrión dijo a la casa, hasta que lo da por leído. -->
        <app-soporte-activo />
        <app-actas-que-te-conciernen />
        <app-avisos-por-leer />

        <div class="mt-10 space-y-10">
          <app-calendario-del-comicio />

          <div class="grid grid-cols-1 lg:grid-cols-3 gap-x-8 gap-y-10">
            <section aria-labelledby="en-este-comicio" class="lg:col-span-2 filete">
              <h2 id="en-este-comicio" class="epigrafe mb-4">En este comicio</h2>
              <ul role="list" class="filas-separadas">

                <!-- Una condición por ranura: un bloque @if va entero a una sola
                     ranura, y si su contenido apunta a varias, Angular lo envía
                     todo a la ranura por defecto. -->
                <!-- Lo que aún no ha abierto dice en su chapa el día, como el
                     calendario de encima: «Se abrirá el jue, 19/11». El momento
                     entero, con su hora y su zona, lo dice «Ahora» cuando es
                     el plazo del acto. La frase va en una pieza: si fuera
                     suelta, el hueco entre las piezas de la chapa apartaría la
                     fecha, y no partiría renglón con la letra muy grande. -->
                <li app-entrada titulo="Tu contribución" ruta="/publicar" icono="contribucion" [porque]="porqueContribucion()">
                  @if (!fuera() && antesDePublicar() && servicio.diaDelHito('inicioPublicacion'); as d) {
                    <span zvChapa="por-venir" cifra><span>Se abrirá el <app-dia [fecha]="d.fecha" [hoy]="d.hoy" /></span></span>
                  } @else if (fase() === 'Publicación' && heFirmado()) {
                    <span zvChapa="hecho" cifra>Firmada</span>
                  } @else if (miPuesto()?.referente) {
                    <span zvChapa="referente" cifra>Referente</span>
                  } @else if (!fuera() && congelada() && !servicio.resultadosPublicos()) {
                    <span zvChapa="cerrada" cifra>Cerrada</span>
                  }
                  <!-- Fuera del censo no se promete ni se lamenta nada: lo que
                       dice es por qué, en todas las fases. -->
                  @if (fuera()) {
                    {{ estadoCuenta() }}
                  } @else if (antesDePublicar()) {
                    <!-- Con enunciado, la contribución le responde; sin él,
                         el tema es libre. -->
                    Firmarás una única contribución, de hasta {{ servicio.config().maxCaracteres | conMillares }} caracteres, {{ servicio.enunciadoDelComicio() ? 'que responda al enunciado' : 'sobre lo que quieras' }}.
                  } @else if (fase() === 'Publicación') {
                    @if (!participa() && servicio.cabeUnaFirma()) {
                      {{ estadoCuenta() }}
                    } @else if (heFirmado()) {
                      <!-- En los últimos cinco minutos ya no cabe otra firma, y
                           editar es volver a firmar («cabeUnaFirma»). -->
                      @if (servicio.cabeUnaFirma()) {
                        Puedes editarla o retirarla mientras la sala siga abierta.
                      } @else {
                        Ya no cabe editarla: si la retiras, no podrás firmar otra.
                      }
                    } @else if (servicio.cabeUnaFirma()) {
                      <!-- Lo que se firma y hasta cuándo lo dice «Ahora», arriba.
                           Quien retiró la suya sí firmó, y no queda rastro: aquí
                           y en las fases que siguen se dice lo que tiene, y no
                           que no firmara. -->
                      No tienes ninguna firmada.@if (servicio.conBorradorPropio()) { Tu borrador te espera en la sala.}
                    } @else {
                      No tienes ninguna firmada, y la sala ya no admite firmas.
                    }
                  } @else if (heFirmado()) {
                    <!-- Nadie, tampoco el autor, conoce los votos y el puesto
                         hasta que se publica el recuento, y dejan de verse con
                         el olvido programado. -->
                    @if (miPuesto(); as p) {
                      @if (p.referente) {
                        Es referente: quedó en el puesto {{ p.puesto }} de {{ p.de }}, dentro del primer cuarto, que es el que se publica. Consulta sus votos y su puntuación.
                      } @else {
                        Quedó en el puesto {{ p.puesto }} de {{ p.de }}. En Referentes se publica el primer cuarto, {{ servicio.referentes().length }} de {{ p.de }}. Consulta sus votos y su puntuación.
                      }
                    } @else if (servicio.documentosCaducados()) {
                      Consulta tu contribución firmada. Sus votos y su puesto se publicaron con la clasificación y ya no se publican: se cumplieron sus {{ DIAS_DE_OLVIDO }} días.
                    } @else if (noLlegaAVotarse()) {
                      Consulta tu contribución firmada. Su puesto se publicará con la clasificación, el {{ servicio.momentoDelHito('finVotacion') }}, sin votos.
                    } @else {
                      Consulta tu contribución firmada. Sus votos y su puesto se publicarán al cerrarse la votación, el {{ servicio.momentoDelHito('finVotacion') }}.
                    }
                  } @else if (servicio.sinClasificacion()) {
                    <!-- Sin ninguna vigente no hay otras que leer ni que esperar. -->
                    No tienes ninguna contribución firmada en este comicio, que {{ fase() === 'Clasificación' ? 'concluyó sin ninguna vigente' : 'no tiene ninguna vigente' }}.
                  } @else if (servicio.resultadosPublicos()) {
                    No tienes ninguna contribución firmada en este comicio.@if (alLibro()) { Puedes leer las de los demás en Contribuciones.}
                  } @else if (servicio.documentosCaducados()) {
                    No tienes ninguna contribución firmada en este comicio, y las de los demás ya no se publican: se cumplieron sus {{ DIAS_DE_OLVIDO }} días.
                  } @else {
                    No tienes ninguna contribución firmada en este comicio. La lista de las demás se publicará al cerrarse la votación, el {{ servicio.momentoDelHito('finVotacion') }}.
                  }
                </li>

                <!-- Cerrada la votación, lleva a los suyos en el libro, si
                     Transparencia se le abre; si no (el alta sin cotejar), a
                     su sala. -->
                <li app-entrada titulo="Tus votos" [ruta]="alLibro() ? '/auditoria' : '/votar'" [consulta]="soloLosMios()"
                  [fragmento]="alLibro() ? 'comparaciones' : undefined" icono="balanza" [porque]="porqueVotos()">
                  @if (!fuera() && antesDeVotar() && servicio.diaDelHito('finPublicacion'); as d) {
                    <span zvChapa="por-venir" cifra><span>Se abrirá el <app-dia [fecha]="d.fecha" [hoy]="d.hoy" /></span></span>
                  } @else if (cuentaVotos()) {
                    <!-- El tope es el efectivo, no la ratio configurada: si no
                         quedan emparejamientos distintos, no hay 20 votos que
                         emitir. Sin techo no hay cuenta: un «0/0» con la barra
                         vacía sugeriría una espera sin fin. La barra, a la
                         vista; al oído, con «de». -->
                    @let tope = servicio.techoDeLoVotado();
                    <span zvChapa="dato" cifra class="tabular-nums"><span aria-hidden="true">{{ votosEmitidos() }}/{{ tope }}</span><span data-cuenta-oida class="sr-only">{{ votosEmitidos() }} de {{ tope }}</span></span>
                  }
                  <!-- A la medida del renglón que la sigue, no de la fila. -->
                  @if (cuentaVotos() && fase() === 'Votación') {
                    <div barra data-avance data-proporcion class="mt-2 mb-2 h-1.5 w-full max-w-lectura fondo-neutro overflow-hidden">
                      <div class="h-full bg-acento crece" [style.width.%]="servicio.avanceDelVoto()"></div>
                    </div>
                  }
                  @if (fuera()) {
                    {{ estadoCuenta() }}
                  } @else if (antesDeVotar()) {
                    @if (servicio.config().votosPorParticipante === 1) {
                      Emitirás un voto público, comparando dos contribuciones.
                    } @else {
                      Emitirás hasta {{ servicio.config().votosPorParticipante | conMillares }} votos públicos, comparando de dos en dos.
                    }
                  } @else if (fase() === 'Votación') {
                    @if (!participa() && sinVotacion(); as aviso) {
                      <!-- Sin techo, activar la cuenta no abriría la sala: se da
                           el porqué, que «Ahora» no da. -->
                      {{ aviso }}
                    } @else if (!participa()) {
                      {{ estadoCuenta() }}
                    } @else if (servicio.sinVotacion()) {
                      <!-- El porqué ya lo da «Ahora», arriba: aquí, lo que pasa
                           con los votos. -->
                      @if (votosEmitidos()) {
                        No queda ninguno más por emitir. {{ votosEmitidos() === 1 ? 'El que ya has emitido se publicará' : 'Los que ya has emitido se publicarán' }} al cerrarse la votación.
                      } @else {
                        No hay ninguno que emitir en este comicio.
                      }
                    } @else {
                      Se publicarán juntos al cerrarse la votación.
                    }
                  } @else if (votosEmitidos() === 0) {
                    No emitiste ningún voto en este comicio.
                  } @else if (servicio.resultadosPublicos()) {
                    {{ votosEmitidos() === 1 ? 'Tu voto está' : 'Cada uno de tus votos está' }} en el libro de Comparaciones, con tu número del censo.
                  } @else {
                    El libro de Comparaciones ya no se publica: se cumplieron sus {{ DIAS_DE_OLVIDO }} días.
                  }
                </li>
              </ul>
            </section>

            <app-documentos-publicos />
          </div>
        </div>
      </main>

      <app-pie />
    </div>
  `
})
export class InicioParticipacionComponent {
  servicio = inject(PolivozService);
  readonly DIAS_DE_OLVIDO = DIAS_DE_OLVIDO;
  private readonly armazon = inject(Armazon);

  // La fase, la del servicio, que solo cambia con el latido, y lo que se sigue
  // de ella: todo sale de un mismo valor.
  readonly fase = this.servicio.fase;
  readonly antesDePublicar = computed(() => antesDe(this.fase(), 'Publicación'));
  readonly antesDeVotar = computed(() => antesDe(this.fase(), 'Votación'));
  readonly congelada = computed(() => conListaCongelada(this.fase()));
  // Cerrada la votación, «Tus votos» lleva al libro si Transparencia se abre
  // a esta sesión (`Armazon.abriria`, la regla de su guardián).
  readonly alLibro = computed(() => this.fase() === 'Clasificación' && this.armazon.abriria('/auditoria'));

  readonly votosEmitidos = computed(() => this.servicio.actividadPropia().votosDados);
  // El filtro del libro que deja sus votos, mientras se publica y si los hay.
  readonly soloLosMios = computed(() => this.alLibro() && this.servicio.resultadosPublicos() && this.votosEmitidos()
    ? { votante: this.servicio.numeroEnElCenso({ nombre: this.servicio.miNombre() }) } : null);
  readonly heFirmado = computed(() => this.servicio.actividadPropia().firmadas > 0);

  // Con la cuenta sin activar, o fuera del censo del comicio, no se publica ni
  // se vota, y el Inicio dice qué falta. La cuenta es de la casa; el censo, de
  // cada comicio. Decide lo mismo que en las salas (`motivoSinParticipar`).
  readonly participa = computed(() => !this.servicio.motivoSinParticipar());
  // Fuera del censo, activar la cuenta no abriría las salas: las filas no
  // prometen firmar ni votar, ni lamentan no haberlo hecho. Tampoco con el alta
  // declinada, ni en la cola con un vínculo que el ámbito no alcanza
  // (`ambitoSinCotejo`). Sin activar, sí anuncian lo que vendrá: activarla
  // las abre.
  readonly fuera = computed(() => this.servicio.motivoSinParticipar() === 'fuera-del-censo'
    || this.servicio.miCuenta().estado === 'RECHAZADA'
    || !!this.servicio.ambitoSinCotejo());

  // Por qué no está en el censo y por qué no se vota, como en las salas. Lo
  // dice entero el «Ahora», y las filas, en corto.
  readonly fueraDelCensoDelComicio = computed(() => this.servicio.motivoSinParticipar() === 'fuera-del-censo');
  readonly fueraDelCenso = computed(() => avisoFueraDelCenso(this.servicio.porQueFueraDelCenso()));
  // Para qué activar la cuenta: para lo que aún cabe en este comicio. Si ya no
  // cabe nada, o quien mira está fuera de su censo, para los demás de la casa
  // que sí lo alcanzan.
  readonly propositoDeActivar = computed(() => {
    const s = this.servicio, fase = this.fase();
    if (this.fueraDelCensoDelComicio() || fase === 'Clasificación' || s.sinVotacion()) {
      return 'para activar tu cuenta, que vale para los comicios de la casa que te alcanzan';
    }
    return fase === 'Votación' || (fase === 'Publicación' && !s.cabeUnaFirma()) ? 'para poder votar' : 'para poder publicar y votar';
  });
  readonly sinVotacion = computed(() => avisoSinVotacion(this.servicio));
  // Sin techo y sin ningún voto emitido: de la contribución firmada solo se
  // publicará el puesto.
  readonly noLlegaAVotarse = computed(() => this.servicio.sinVotacion() && !this.servicio.bloqueSorteo().emitidos);
  readonly cuentaVotos = computed(() => this.participa() && this.servicio.techoDeLoVotado() > 0 && !this.antesDeVotar());

  // El puesto de la contribución firmada, una vez publicada la clasificación.
  readonly miPuesto = this.servicio.miPuesto;

  // Lo que explica cada fila, plegado tras «Por qué»: va con la frase que la
  // fila dice en cada caso, y sin explicación no hay «Por qué».
  readonly porqueContribucion = computed(() => {
    const s = this.servicio;
    if (this.fuera()) return '';
    if (this.antesDePublicar()) return 'Así, nadie tiene más presencia en la lista que los demás: cuánto se vea cada contribución dependerá de los votos de todos.';
    if (this.fase() === 'Publicación') return this.participa() && this.heFirmado() ? 'Al cerrarse la sala, quedará congelada con todas las demás.' : '';
    return this.heFirmado() && !this.miPuesto() && !s.resultadosPublicos() && !s.documentosCaducados() && !this.noLlegaAVotarse() ? 'Nadie los conoce antes, tampoco tú: así, ningún resultado parcial condiciona el voto.' : '';
  });
  readonly porqueVotos = computed(() => {
    const s = this.servicio;
    if (this.fuera()) return '';
    if (this.fase() === 'Votación') return this.participa() && !s.sinVotacion()
      ? 'Cada voto es público y lleva tu nombre, pero conocer los ajenos a mitad de proceso influiría en quien aún no ha votado.' : '';
    if (this.antesDeVotar() || !this.votosEmitidos() || !s.resultadosPublicos()) return '';
    return this.votosEmitidos() === 1 ? 'Así compruebas que está.' : 'Así compruebas que están todos.';
  });

  // Por qué la sala no se abre, en una línea, para que la falta del contador no
  // parezca un error; qué hacer ya lo dice «Ahora». Fuera del censo, se dice
  // eso primero, en corto: activar la cuenta no abriría las salas, y el porqué
  // ya lo da «Ahora».
  readonly estadoCuenta = computed(() => {
    if (this.fueraDelCensoDelComicio()) return 'No estás en el censo de este comicio.';
    switch (this.servicio.miCuenta().estado) {
      case 'CODIGO_EMITIDO': return 'La sala se abrirá en cuanto actives tu cuenta con tu código, en «Activa tu cuenta».';
      case 'RECHAZADA': return 'La sala está cerrada para ti mientras tu alta siga declinada.';
      // Con el censo ya fijado, el cotejo cuenta para los comicios que aún no
      // lo hayan fijado, no para este; con un vínculo que el ámbito no alcanza,
      // tampoco abriría la sala. No se promete (`avisoDeLaCola`).
      default: return avisoDeLaCola(this.servicio)
        || `La sala se abrirá cuando ${alguienQueCoteja(this.servicio.quienMeCoteja())} coteje tu identidad y actives tu cuenta.`;
    }
  });

  // Lo que toca ahora: el acto pendiente de la fase (`actoPendiente`, el mismo
  // que ofrece el perfil) con su plazo entero; si no hay ninguno, un renglón
  // que dice hasta cuándo, o dónde consultar el resultado.
  readonly ahora = computed<Ahora>(() => {
    const s = this.servicio;
    const maximo = conMillares(s.config().maxCaracteres);
    switch (this.fase()) {
      case null: return NADA_QUE_HACER;
      case 'Programado':
      case 'Registro':
      case 'Verificación':
        // Qué se firmará allí lo dice la fila de la contribución.
        return { acto: null,
          texto: `Nada que hacer hasta el ${s.momentoDelHito('inicioPublicacion')}, cuando se abrirá la sala de publicación.` };
      case 'Publicación': {
        // En sus últimos cinco minutos ya no cabe la espera de una firma, y
        // entrar en la sala la reinicia: no se ofrece firmar ni editar lo
        // firmado (`cabeUnaFirma`), como en la Votación no se ofrece un duelo
        // que la sala ya no sirve. Se dice como lo dice la sala.
        const cabe = s.cabeUnaFirma(), conBorrador = s.conBorradorPropio();
        // Lo que se cambia después de firmar no entra en la votación si no se
        // vuelve a firmar: se ofrece seguir con ello, y se dice lo que dice la
        // sala, que lo firmado sigue vigente.
        if (this.heFirmado() && cabe && conBorrador) return {
          titulo: 'Tienes cambios sin firmar', acto: { texto: rotuloDePublicar(1, true), ruta: '/publicar' },
          texto: `Tu contribución anterior sigue vigente hasta que los firmes, y los cambios se guardan solo mientras dure la sesión. La sala se cerrará el ${s.plazoDelHito('finPublicacion')}.` };
        if (this.heFirmado()) return { acto: null, texto: cabe
          ? `Tu contribución está firmada. Puedes editarla o retirarla hasta el ${s.momentoDelHito('finPublicacion')}, cuando se abrirá la Votación.`
          : `Tu contribución está firmada y sigue vigente: entrará en la Votación, que se abrirá el ${s.momentoDelHito('finPublicacion')}. Ya no cabe otra firma antes, así que si la retiras no podrás firmar otra.` };
        // Con un borrador a medias, se sigue con él: se guarda en la pestaña
        // mientras dura la sesión, y cerrarla lo descarta.
        return cabe
          ? { titulo: 'Firma tu contribución', acto: { texto: rotuloDePublicar(0, conBorrador), ruta: '/publicar' },
              texto: `${conBorrador ? 'Tu borrador sigue sin firmar, y se guarda solo mientras dure la sesión'
                : `Una sola, de hasta ${maximo} caracteres, ${s.enunciadoDelComicio() ? 'que responda al enunciado' : 'sobre lo que quieras'}`}. La sala se cerrará el ${s.plazoDelHito('finPublicacion')}.` }
          : { acto: null,
              texto: `La sala ya no admite firmas: ${FIRMA_QUE_NO_CABE}, el ${s.momentoDelHito('finPublicacion')}.` };
      }
      case 'Votación': {
        const aviso = this.sinVotacion();
        if (aviso) return { acto: null, texto: aviso };
        const quedan = s.comparacionesPorJuzgar();
        const tope = s.limiteEfectivo(), emitidos = this.votosEmitidos();
        // Lo emitido pasa del techo si una retirada ajena lo bajó: como la sala.
        if (!quedan) return { acto: null,
          texto: `${emitidos > tope ? `Has emitido ${emitidos} votos, y ahora el techo es ${tope}: bajó al retirarse otras contribuciones, pero tus votos siguen contando`
            : tope === 1 ? 'Ya has juzgado el único duelo que cabe' : `Ya has juzgado tus ${conMillares(tope)} duelos`}. La clasificación se publicará el ${s.momentoDelHito('finVotacion')}.`,
          explica: 'Publicarla antes influiría en quien aún no ha votado. Con ella se publicarán cada voto y cada firma, a la vista de todos.' };
        // En el último medio minuto la sala ya no sirve otro: no se ofrece.
        if (!s.dueloQueServir()) return { acto: null,
          texto: `Un duelo ${VOTO_QUE_NO_CABE}: la sala ya no sirve más. La clasificación se publicará el ${s.momentoDelHito('finVotacion')}.` };
        return { titulo: 'Vota de dos en dos',
          acto: { texto: rotuloDeVotar(this.votosEmitidos()), ruta: '/votar' },
          texto: `${quedan === 1 ? `Te queda 1 duelo por juzgar: ${tiempoDeVotar(1)}`
            : `Te quedan ${conMillares(quedan)} duelos por juzgar: ${tiempoDeVotar(quedan)}, en una vez o en varias`}. La sala se cerrará el ${s.plazoDelHito('finVotacion')}.` };
      }
      case 'Clasificación': {
        const sin = avisoSinClasificacion(s);
        if (sin) return { acto: null, texto: sin };
        return s.documentosCaducados()
          ? { acto: null,
              texto: `El comicio ha concluido, y ${tituloDelOlvido(DIAS_DE_OLVIDO, 'su clasificación')}.`,
              explica: 'Así, nadie carga indefinidamente con lo que opinó. No se ha borrado nada.' }
          : { titulo: 'Consulta los Referentes', acto: A_LOS_REFERENTES,
              texto: 'El comicio ha concluido: su clasificación, cada voto y cada firma están a la vista de todos.' };
      }
    }
  });
}
