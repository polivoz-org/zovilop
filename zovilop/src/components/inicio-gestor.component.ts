import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ChapaDirective } from './ui/chapa.directive';
import { PolivozService } from '../services/polivoz.service';
import { antesDe } from '../services/reglas';
import { SoporteActivoComponent } from './ui/soporte-activo.component';
import { ActasQueTeConciernenComponent } from './ui/actas-que-te-conciernen.component';
import { AvisosPorLeerComponent } from './ui/avisos-por-leer.component';
import { PieComponent } from './ui/pie.component';
import { EntradaComponent } from './ui/entrada.component';
import { DocumentosPublicosComponent } from './ui/documentos-publicos.component';
import { CopiarComponent } from './ui/copiar.component';
import { ConvocatoriaComponent } from './ui/convocatoria.component';
import { CabeceraComicioComponent } from './ui/cabecera-comicio.component';
import { AhoraComponent, Ahora } from './ui/ahora.component';
import { COTEJAR_LAS_ALTAS, QUE_SE_COTEJA, YA_FIJADO, plazoDelCotejo } from './ui/plazo-del-cotejo';
import { CalendarioDelComicioComponent } from './ui/calendario-del-comicio.component';
import { ActivarCuentaComponent } from './ui/activar-cuenta.component';

// El Inicio del Gestor: el comicio, lo que toca ahora (cotejar las altas
// pendientes antes de que el censo se fije al abrirse la Votación), el
// calendario, la clave de alta mientras la casa admite altas, su acceso a la
// correspondencia y los documentos públicos, con el registro donde firma.
//
// La cola es de la casa y no se cierra: lo que se coteja después de fijarse un
// censo cuenta para los comicios que aún no hayan fijado el suyo.
@Component({
  selector: 'app-inicio-gestor',
  imports: [RouterLink, ChapaDirective, SoporteActivoComponent, ActasQueTeConciernenComponent, AvisosPorLeerComponent, PieComponent, EntradaComponent, DocumentosPublicosComponent, CopiarComponent, ConvocatoriaComponent, CabeceraComicioComponent, AhoraComponent, CalendarioDelComicioComponent, ActivarCuentaComponent],
  template: `
    <div class="pantalla">
      <main class="cuerpo-pantalla">

        <app-cabecera-comicio />

        <!-- Primero, lo que toca hacer ahora. -->
        <div class="mt-8 space-y-10">
          <!-- Quien coteja avala la identidad de otros: antes ha de constar la
               suya. Un Gestor nombrado con la cuenta aún por activar la activa
               aquí, como el Anfitrión fundacional en su Inicio, y hasta
               entonces el «Ahora» de la cola espera. -->
          <app-activar-cuenta marco="ahora" proposito="para poder cotejar las altas" />
          @if (servicio.miCuentaActivada()) {
            <div>
              <app-ahora [ahora]="ahora()">
                <!-- Una condición por ranura: la cifra va junto al título. -->
                @if (sinVerificar() > 0) {
                  <span insignia zvChapa="pendiente">{{ sinVerificar() }} por cotejar</span>
                }
              </app-ahora>
              <!-- En la DEMO, a la casa que está en Registro solo se incorpora
                   quien la prueba: sin su alta, no hay nada que cotejar. -->
              @if (faltaUnAlta()) {
                <p data-crear-un-alta class="mt-3 nota-demo text-pequeno">
                  <span class="recuadro-marca">DEMO</span>
                  <span>Puedes crear tú un alta: entra como Participante desde la
                    <a routerLink="/login" class="enlace font-semibold">pantalla de acceso</a>, en la fase de Registro. Después, cierra la sesión y entra otra vez como Gestor: estará en tu cola.</span>
                </p>
              }
            </div>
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

          <!-- La clave de alta solo sirve mientras la casa admite altas
               (alguno de sus comicios está en Registro), y solo entonces se
               muestra. El Gestor la copia para enviarla a quien se incorpora;
               la frase que se lo pide va en el color del texto, no en el
               suave, porque entregarla es un acto. -->
          @let cierreDeLasAltas = cierre();
          @if (cierreDeLasAltas) {
            <section aria-labelledby="clave-de-la-casa" class="filete">
              <h2 id="clave-de-la-casa" class="epigrafe mb-2">Clave de alta</h2>
              <div class="flex flex-col gap-x-8 gap-y-2 sm:flex-row sm:items-baseline">
                <p data-clave-de-alta class="shrink-0 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span class="sello text-titulo-4 font-semibold text-texto select-all">{{ servicio.claveDeCasa(servicio.casaActiva()) }}</span>
                  <app-copiar [texto]="servicio.claveDeCasa(servicio.casaActiva())" que="la clave de alta" hecho="Clave copiada." />
                </p>
                <p class="min-w-0 max-w-lectura text-pequeno text-texto">
                  Entrégala a quien se incorpore: vale hasta el {{ cierreDeLasAltas }}, cuando se cerrará el alta de cuentas.
                </p>
              </div>
              <app-convocatoria clase="mt-6" />
            </section>
          }

          <div class="grid grid-cols-1 lg:grid-cols-3 gap-x-8 gap-y-10">
            <section aria-labelledby="en-la-casa" class="lg:col-span-2 filete">
              <h2 id="en-la-casa" class="epigrafe mb-4">En la casa</h2>
              <ul role="list" class="filas-separadas">
                <li app-entrada titulo="Acompaña a quien participa" ruta="/comunicacion" fragmento="participantes" icono="sobre">
                  @if (servicio.participantesDeLaCasa().length) {
                    Escribe a los Participantes para resolver sus dudas, como la activación de la cuenta con su código.
                  } @else {
                    Aún no hay Participantes en la casa. Cuando los haya, les escribirás para resolver sus dudas, como la activación de la cuenta con su código.
                  }
                </li>
              </ul>
            </section>
            <app-documentos-publicos
              porque="Cada código que emites, cada vínculo que cotejas y cada alta que declinas queda en el registro administrativo con tu firma, a la vista de toda la casa." />
          </div>
        </div>
      </main>

      <app-pie />
    </div>
  `
})
export class InicioGestorComponent {
  servicio = inject(PolivozService);

  // Las altas por cotejar. No cuentan las que tienen código emitido (esperan
  // a su titular) ni las declinadas: si contaran, el número no bajaría nunca.
  sinVerificar = this.servicio.altasPorCotejar;

  // Con la cola vacía, si quien prueba la DEMO aún puede darse de alta en esta
  // casa por la puerta del Participante: la fase de Registro lleva a ella y no
  // tiene cuenta.
  readonly faltaUnAlta = computed(() => {
    const s = this.servicio, id = s.comicioEnFase('Registro');
    return this.sinVerificar() === 0 && !!id && s.casaDelComicio(id) === s.casaActiva()
      && s.accesoParticipante(s.casaActiva()) === 'crear' && !s.participanteDelServicio();
  });

  // Hasta cuándo admite altas la casa, o null si no las admite. Depende de la
  // hora: se pinta con una derivada, que solo cambia con el latido.
  readonly cierre = computed(() => this.servicio.cierreDeLasAltas());

  // Lo que toca ahora al Gestor: cotejar las altas pendientes, con su plazo y
  // su porqué (`plazoDelCotejo`); si no hay, qué esperar. El acto es el del
  // Anfitrión que coteja en su lugar, porque es el mismo (`COTEJAR_LAS_ALTAS`).
  readonly ahora = computed<Ahora>(() => {
    const s = this.servicio;
    const fase = s.fase();
    if (this.sinVerificar() > 0) {
      const { plazo, explica } = plazoDelCotejo(s);
      return {
        titulo: fase === 'Verificación' ? 'Es tu turno: coteja las altas' : 'Coteja las altas',
        texto: `Confirma ${QUE_SE_COTEJA}. ${plazo}`,
        explica,
        acto: COTEJAR_LAS_ALTAS
      };
    }
    const alDia = 'La cola está al día: no queda ninguna alta por cotejar.';
    // Las altas son de la casa: llegan por cualquiera de sus comicios en
    // Registro, también antes de que abra el de este.
    if (antesDe(fase, 'Verificación')) {
      const proximo = s.proximoRegistro();
      if (!proximo) return { acto: null, texto: alDia,
        explica: 'Con la clave de alta, quien se incorpora crea su cuenta, y su alta llega a tu cola para que la cotejes.' };
      const cual = proximo.id === s.comicioActivo() ? 'el Registro' : `el Registro de «${proximo.comicio}»`;
      return { acto: null, texto: `Nada que cotejar hasta el ${proximo.momento}, cuando se abrirá ${cual}.`,
        explica: 'Las altas solo se crean con un Registro abierto: hasta entonces no llegará ninguna nueva a tu cola.' };
    }
    switch (fase) {
      case 'Verificación':
      case 'Publicación':
        return { acto: null, texto: alDia,
          explica: `El Registro de este comicio ya se cerró. Su censo se publicará congelado el ${s.momentoDelHito('finPublicacion')}, al abrirse su Votación.` };
      default:
        return { acto: null, texto: alDia, explica: YA_FIJADO };
    }
  });
}
