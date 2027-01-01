import { Component, computed, inject } from '@angular/core';
import { ChapaDirective } from './ui/chapa.directive';
import { PLURAL_DEL_ROL, PolivozService } from '../services/polivoz.service';
import { SoporteActivoComponent } from './ui/soporte-activo.component';
import { ActasQueTeConciernenComponent } from './ui/actas-que-te-conciernen.component';
import { AvisosPorLeerComponent } from './ui/avisos-por-leer.component';
import { ComiciosCasaComponent } from './ui/comicios-casa.component';
import { ActivarCuentaComponent } from './ui/activar-cuenta.component';
import { PieComponent } from './ui/pie.component';
import { EntradaComponent } from './ui/entrada.component';
import { DocumentosPublicosComponent } from './ui/documentos-publicos.component';
import { CabeceraComicioComponent } from './ui/cabecera-comicio.component';
import { AhoraComponent, Ahora, NADA_QUE_HACER } from './ui/ahora.component';
import { COTEJAR_LAS_ALTAS, QUE_SE_COTEJA, plazoDelCotejo } from './ui/plazo-del-cotejo';
import { CalendarioDelComicioComponent } from './ui/calendario-del-comicio.component';
import { NOMBRAR_UN_GESTOR, PUBLICAR_LA_RESPUESTA } from './ui/rotulos';
import { unidad } from '../services/cifras';
import { DIAS_DE_OLVIDO, tituloDelOlvido } from '../services/reglas';
import { SIN_NADA_QUE_ORDENAR, avisoSinVotacion } from './ui/avisos';

// El acto de escribir a toda la casa: la pestaña de sus avisos, en
// Comunicación.
const ESCRIBIR_A_LA_CASA = { texto: 'Escribir un aviso a la casa', ruta: '/comunicacion', fragmento: 'avisos' };

// El Inicio del Anfitrión: el comicio, lo que toca ahora (desde cotejar, si
// ningún Gestor lo hace, hasta convocar otro comicio), el calendario, los
// comicios de la casa, sus salas (configuración, Gestores y cola de cotejo) y
// los documentos públicos, con el registro donde firma.
@Component({
  selector: 'app-inicio-anfitrion',
  imports: [ChapaDirective, SoporteActivoComponent, ActasQueTeConciernenComponent, AvisosPorLeerComponent, ActivarCuentaComponent, ComiciosCasaComponent, PieComponent, EntradaComponent, DocumentosPublicosComponent, CabeceraComicioComponent, AhoraComponent, CalendarioDelComicioComponent],
  template: `
    <div class="pantalla">
      <main class="cuerpo-pantalla">

        <!-- Sus comicios se listan más abajo; aquí no hace falta selector. -->
        <app-cabecera-comicio sinSelector />

        <!-- Primero, lo que toca hacer ahora. -->
        <div class="mt-8 space-y-10">
          <!-- El Anfitrión fundacional entra como todos: antes de configurar
               nada, activa su cuenta con el código de quien desplegó la casa.
               Si lo agota, le emite otro un Gestor o, sin ninguno, el personal
               del servicio; la tarjeta dice cuál («quienMeCoteja»). -->
          <app-activar-cuenta marco="ahora" proposito="para poder administrar la casa" />
          @if (servicio.miCuentaActivada()) {
            <app-ahora [ahora]="ahora()">
              @if (nadieCoteja() && porCotejar() > 0) {
                <span insignia zvChapa="pendiente">{{ porCotejar() }} por cotejar</span>
              }
            </app-ahora>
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

          <app-comicios-casa class="block" />

          <div class="grid grid-cols-1 lg:grid-cols-3 gap-x-8 gap-y-10">
            <section aria-labelledby="en-la-casa" class="lg:col-span-2 filete">
              <h2 id="en-la-casa" class="epigrafe mb-4">En la casa</h2>
              <ul role="list" class="filas-separadas">
                <!-- El calendario no forma parte de la configuración: se
                     fija al convocar. La fila nombra lo que aún se
                     ajusta en la fase; con todo fijado, invita a
                     consultarla y a convocar otro comicio desde ella. -->
                <li app-entrada [titulo]="configuracion().titulo" ruta="/espacio" icono="engranaje" [porque]="configuracion().porque">
                  {{ configuracion().texto }}
                </li>
                <li app-entrada titulo="Administra los permisos" ruta="/permisos" icono="llave" [alerta]="sinGestor()"
                  porque="El poder se reparte: tú nombras a los Gestores, y la Dirección, a los Técnicos, que no son de la casa.">
                  @if (sinGestor()) {
                    <span cifra zvChapa="aviso">Sin Gestor</span>
                  } @else {
                    <span cifra zvChapa="dato">{{ gestores() }}</span>
                  }
                  @if (sinGestor() && !servicio.hayAQuienNombrarGestor()) {
                    Aún no hay a quién nombrar Gestor: ningún otro miembro de la casa tiene la cuenta cotejada.
                  } @else {
                    Nombra Gestores entre los miembros de la casa, o devuélvelos a Participante.
                  }
                </li>
                <li app-entrada titulo="Coteja las altas" ruta="/verificacion" icono="cotejo"
                  porque="Cotejar es trabajo de los Gestores, y tú también cotejas, para que una casa sin Gestor pueda seguir dando altas.">
                  @if (porCotejar() > 0) {
                    <span cifra zvChapa="pendiente">{{ porCotejar() }} por cotejar</span>
                  }
                  Las de toda la casa, como un Gestor, salvo la tuya.
                </li>
              </ul>
            </section>
            <app-documentos-publicos
              porque="Cada nombramiento, cada cambio de configuración y cada convocatoria queda en el registro administrativo con tu firma, a la vista de toda la casa." />
          </div>
        </div>
      </main>

      <app-pie />
    </div>
  `
})
export class InicioAnfitrionComponent {
  servicio = inject(PolivozService);

  // La fila de la configuración, según lo que aún se ajusta: todo antes de la
  // Publicación; la ratio y el umbral, hasta la Votación, y nada después
  // (`cifrasComprometidas`). Entonces se consulta, y desde ella se convoca.
  readonly configuracion = computed(() => {
    const c = this.servicio.cifrasComprometidas();
    if (c.votos && c.umbral) return { titulo: 'Consulta la configuración',
      porque: 'Lo que se ajusta se fija por fases: desde que se abre la Votación, ninguna regla cambia con los votos a la vista.',
      texto: 'La de este comicio está fijada: rige como estaba al abrirse la Votación. Desde ella convocas otro comicio de la casa.' };
    const porque = 'Lo ajustas dentro del marco del servicio, que la Dirección fija para todas las casas. El calendario no se ajusta: se fija al convocar.';
    return c.caracteres
      ? { titulo: 'Configura el comicio', porque, texto: 'Ajusta la ratio de votos y el umbral hasta que se abra la Votación, y convoca otro comicio de la casa.' }
      : { titulo: 'Configura el comicio', porque, texto: 'Ajusta el enunciado, la ratio de votos, la extensión de las contribuciones, el umbral y el ámbito, y convoca otro comicio de la casa.' };
  });

  // Sin la suya, que él no coteja: vuelve a la cola si agota los intentos de su
  // código.
  readonly porCotejar = computed(() => this.servicio.altasPorCotejar() - (this.servicio.miCuenta().estado === 'PENDIENTE' ? 1 : 0));
  readonly sinGestor = computed(() => this.servicio.reparteDeLaCasa().gestores === 0);
  // Sin Gestor que coteje, la cola es suya: no hay ninguno, o ninguno ha
  // activado aún su cuenta (`gestorQueCoteja`).
  readonly nadieCoteja = computed(() => this.servicio.reparteDeLaCasa().gestoresQueCotejan === 0);
  readonly gestores = computed(() => {
    const n = this.servicio.reparteDeLaCasa().gestores;
    return unidad(n, 'Gestor', PLURAL_DEL_ROL['Gestor']);
  });

  // Primero, que alguien coteje: sin Gestor que coteje, las altas esperan al
  // Anfitrión y, si no hay ninguna y tampoco hay Gestor, toca nombrarlo si hay a
  // quién (`hayAQuienNombrarGestor`). Después, lo que la fase deja ajustar: el
  // enunciado, el ámbito y la extensión, antes de la Publicación; la ratio y el
  // umbral, hasta abrirse la Votación. El acto lleva a la sección de la que
  // habla, por su fragmento, con el foco en su encabezado, y si habla de
  // varias, a la primera: lo demás se encuentra al bajar.
  readonly ahora = computed<Ahora>(() => {
    const s = this.servicio;
    if (this.nadieCoteja() && this.porCotejar() > 0) {
      // Con el plazo y el porqué del Gestor, cuyo cotejo hace.
      const acto = COTEJAR_LAS_ALTAS;
      const { plazo, explica } = plazoDelCotejo(s);
      const cotejo = `las altas las cotejas tú: confirma ${QUE_SE_COTEJA}. ${plazo}`;
      if (this.sinGestor()) return { titulo: 'Tu casa no tiene Gestor', acto, explica, texto: `Mientras no nombres a uno, ${cotejo}` };
      return s.reparteDeLaCasa().gestores === 1
        ? { titulo: 'Tu Gestor aún no coteja', acto, explica, texto: `Hasta que active su cuenta con su código, ${cotejo}` }
        : { titulo: 'Tus Gestores aún no cotejan', acto, explica, texto: `Hasta que alguno active su cuenta con su código, ${cotejo}` };
    }
    if (this.sinGestor() && s.hayAQuienNombrarGestor()) {
      return { titulo: 'Nombra un Gestor', acto: NOMBRAR_UN_GESTOR,
        texto: 'Tu casa no tiene Gestor. Nómbralo entre sus miembros. Mientras tanto, las altas las cotejas tú.' };
    }
    switch (s.fase()) {
      case null: return NADA_QUE_HACER;
      case 'Programado':
      case 'Registro':
      case 'Verificación':
        return { titulo: 'Prepara el comicio', acto: { texto: 'Configurar el comicio', ruta: '/espacio', fragmento: 'este-comicio' },
          texto: `Decide a quién concierne, cuánto puede ocupar cada contribución y, si ha de preguntar algo, qué pregunta. Tienes hasta que se abra la Publicación, el ${s.plazoDelHito('inicioPublicacion')}. Hasta el ${s.momentoDelHito('finPublicacion', true)}, cuando se abrirá la Votación, ajustas los votos que puede dar cada cual y la participación que quiere la casa.` };
      case 'Publicación': {
        // Con tan pocas contribuciones que el techo de votos se queda en cero,
        // el comicio no llegará a votarse, y no hay prórroga: el aviso útil es
        // este, con la sala aún abierta, y no el «Comicio inviable» del parte
        // de guardia al abrirse la Votación. Ninguna cifra de la configuración
        // lo remedia: lo que puede hacer es animar a la casa a firmar, con un
        // aviso que todos leen, y a eso lleva el acto.
        const firmadas = s.contribucionesVivas();
        if (s.techoConRatio(s.config().votosPorParticipante) === 0) {
          const hoy = firmadas ? `hay ${unidad(firmadas, 'contribución', 'contribuciones')}` : 'no hay ninguna contribución';
          return { titulo: 'La lista aún no llega a votarse', acto: ESCRIBIR_A_LA_CASA,
            texto: `Hoy ${hoy}. Cada cual compara dos que no son la suya, así que con menos de tres el comicio no se vota. Un aviso a la casa puede animarla a firmar antes de que se cierre la sala de publicación, el ${s.plazoDelHito('finPublicacion')}.` };
        }
        return { titulo: 'Repasa la ratio y el umbral', acto: { texto: 'Configurar el comicio', ruta: '/espacio', fragmento: 'participacion' },
          texto: `La ratio es cuántos votos puede dar cada cual, y el umbral, la participación que quiere la casa. Los ajustas hasta que se abra la Votación, el ${s.plazoDelHito('finPublicacion')}. El enunciado, el ámbito y la extensión ya están fijados.` };
      }
      case 'Votación': {
        const aviso = avisoSinVotacion(s);
        return aviso
          ? { acto: null, texto: aviso }
          : { acto: null, texto: `La votación está abierta hasta el ${s.momentoDelHito('finVotacion')}, y la configuración de este comicio ya está fijada.`,
              explica: 'La ratio, el umbral, la extensión, el ámbito y el enunciado rigen como estaban al abrirse la Votación. Si la casa necesita otro comicio, lo convocas desde la configuración.' };
      }
      case 'Clasificación':
        // Con la clasificación publicada, lo que queda del comicio es la
        // respuesta de la casa a sus Referentes: mientras falta, el acto es
        // darla, con el rótulo y el destino que le da Referentes. No se ofrece
        // cuando el aviso no saldría (`motivoSinAvisar`): sin clasificación, o
        // pasados los días en que se publica.
        if (!s.respuestaALosReferentes().length && s.motivoSinAvisar('·', 'referentes') === null) {
          return { titulo: 'El comicio ha concluido', acto: PUBLICAR_LA_RESPUESTA,
            texto: `Su clasificación es pública, y falta que ${s.nombreDeLaCasa()} diga qué hará con sus Referentes. Lo dices tú, en un aviso a la casa que sale también en Referentes, en «Respuesta de la casa».` };
        }
        // Sin clasificación, lo dice antes que su plazo de publicación. Lo
        // siguiente que la casa quiera decidir va en otro comicio: lo dice el
        // botón.
        return { titulo: 'El comicio ha concluido', acto: { texto: 'Convocar otro comicio', ruta: '/espacio', fragmento: 'convocar' },
          texto: s.sinClasificacion()
            ? `Concluyó sin clasificación: ${SIN_NADA_QUE_ORDENAR}.`
            : s.documentosCaducados()
            ? `${tituloDelOlvido(DIAS_DE_OLVIDO, 'Su clasificación')}.`
            : 'Su clasificación es pública, con cada voto y cada firma a la vista.' };
    }
  });
}
