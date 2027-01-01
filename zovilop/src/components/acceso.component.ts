import { Component, DestroyRef, ElementRef, OnDestroy, afterNextRender, computed, effect, inject, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { BotonDirective } from './ui/boton.directive';
import { DestinoTrasEntrar } from './ui/destino';
import { CUENTA_DEMO, PolivozService, Rol, esRol } from '../services/polivoz.service';
import type { Fase } from '../services/polivoz.service';
import { esDelServicio, esRolDeCasa } from '../services/roles';
import { ROLES } from '../services/tipos';
import type { CasaId } from '../services/tipos';
import { PieComponent } from './ui/pie.component';
import { IconoComponent, NombreIcono } from './ui/icono.component';
import { FasesComponent, Hito } from './ui/fases.component';
import { RecuadroComponent } from './ui/recuadro.component';
import { componiendo, segundoClic } from './ui/atajo';
import { pintarBarraDelNavegador } from './ui/preferencias';
import { LargoDirective } from './ui/largo.directive';
import { Historial, delRetrato, esBusqueda } from './ui/historial';
import { Recarga } from './ui/recarga';
import { Armazon } from './ui/armazon';
import { LargoRestanteComponent, cercaDelTope } from './ui/largo-restante.component';
import { normalizaClave } from '../services/alta';
import type { MotivoSinCrearCuenta } from '../services/alta';
import { FASES_DEL_CALENDARIO } from '../services/calendario';
import { LARGO_DE_UN_VINCULO, delActaDelAmbito } from '../services/comicios';
import { alguienQueCoteja, conLoDelActaDelAmbito, noSeGuardo } from './ui/rotulos';
import { QUE_ESTA_ABIERTO, VINCULO_AL_NACER } from '../services/reglas';
import { descargarFichero, sinDescarga } from './ui/descarga';
import { PESO_MAXIMO_DE_UNA_SESION, objeto } from '../services/sesion';
import type { MotivoSinCargar } from '../services/sesion';
import { enfocador, enfocarEntero } from './ui/foco';
import { OtraVezDirective } from './ui/otra-vez.directive';

interface OpcionDeRol {
  rol: Rol;
  descripcion: string;
  icono: NombreIcono;
}

// Lo que el primer paso dice de cada rol, y su icono: el compilador los exige
// todos, y un rol nuevo no se queda sin ofrecer.
const DE_CADA_ROL: Record<Rol, Omit<OpcionDeRol, 'rol'>> = {
  'Participante': { descripcion: 'Publicación y voto', icono: 'usuario' },
  'Gestor': { descripcion: 'Verificación de cuentas', icono: 'corazon' },
  'Anfitrión': { descripcion: 'Configuración del comicio', icono: 'pajarita' },
  'Técnico': { descripcion: 'Alta de organizaciones y soporte', icono: 'llave-inglesa' },
  'Propietario': { descripcion: 'Marco del servicio y nombramientos', icono: 'llave' }
};
const opcionesDe = (roles: readonly Rol[]): readonly OpcionDeRol[] => roles.map(rol => ({ rol, ...DE_CADA_ROL[rol] }));

// Por qué no se ha cargado la sesión elegida (`motivoSinCargar`).
function sinCargar(motivo: MotivoSinCargar): string {
  switch (motivo) {
    case 'no-es-sesion': return 'Ese fichero no es una sesión de Zovilop: no se ha cargado nada. Elige el que te dio «Descargar la sesión».';
    case 'otra-version': return 'Esa sesión es de otra versión de la DEMO, que esta no sabe leer: no se ha cargado nada. Síguela en la versión con que la guardaste.';
    case 'danada': return 'Esa sesión está dañada: no se ha cargado nada. Prueba con otra copia del fichero, o empieza una nueva.';
    case 'sin-guardar': return 'Este navegador no deja guardar la sesión en la pestaña: no se ha cargado nada. Síguela en un navegador que sí deje guardarla.';
  }
}

// Los roles, en el orden en que los ofrece el primer paso, el de `ROLES`.
//
// Los que se ejercen dentro de una casa llevan al paso de la fase; los del
// servicio no pertenecen a ninguna y entran sin elegir fase.
const OPCIONES_DE_ORGANIZACION = opcionesDe(ROLES.filter(esRolDeCasa));
const OPCIONES_DEL_SERVICIO = opcionesDe(ROLES.filter(esDelServicio));

// La marca de cada paso del indicador, como en el calendario: rellena con
// un visto en el paso dado, de acento en el actual y hueca en el pendiente.
const MARCA_DEL_PASO = {
  hecho: 'numero-de-paso bg-primario text-sobre-primario border-primario',
  actual: 'numero-de-paso chapa-acento',
  pendiente: 'numero-de-paso chapa-contorno'
} as const;

// La entrada a la DEMO: una tarjeta por pasos (el rol; para los de una casa, la
// fase, y para el Participante, el alta). Los dos primeros se eligen en filas
// que dan paso (`fila-de-paso`, styles.css); las fases, unidas por el trazo de
// su secuencia. Debajo, lo propio de la DEMO: reiniciarla, guardarla en un
// fichero y retomar una guardada. Los roles no llevan color, reservado a los
// estados: los identifican su nombre y su icono.
@Component({
  selector: 'app-acceso',
  imports: [OtraVezDirective, BotonDirective, NgTemplateOutlet, RouterLink, PieComponent, IconoComponent, FasesComponent, RecuadroComponent, LargoDirective, LargoRestanteComponent],
  template: `
    <div class="flex-1 bg-escenario flex flex-col">
      <div class="grow flex flex-col items-center justify-center gap-4 marco py-8 sm:py-12">
        <main class="w-full max-w-formulario bg-superficie text-texto border border-borde rounded-dialogo shadow-2 p-5 sm:p-8 animate-fade-in">

          <!-- Si la marca no le deja sitio, el aspa baja a la derecha, para no
               salirse de la tarjeta con la letra grande. Es la de toda hoja, la
               misma que cierra el redactor y los atajos. -->
          <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <p class="font-serif text-titulo-4 text-texto">Zovilop</p>
            <a routerLink="/" zvBoton="sutil" [tamano]="36" aria-label="Volver a la portada" data-pista="Volver a&#10;la portada"
              class="aspa ml-auto pista pista-frase">
              <app-icono nombre="cerrar" [tamano]="20" />
            </a>
          </div>

          <!-- Dos pasos, con lo elegido en cada uno. No son pulsables: para
               volver está el botón de abajo. Lo elegido que no cabe en su
               renglón se parte dentro de la palabra, para no desbordar la
               página con la letra muy grande. -->
          <ol role="list" aria-label="Pasos del acceso" class="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-pequeno wrap-anywhere">
            <li class="flex items-center gap-2" [attr.aria-current]="paso() === 'rol' ? 'step' : null">
              <span aria-hidden="true" [class]="marcaDelPaso(1)">
                @if (paso() === 'rol') { 1 } @else { <app-icono nombre="visto" [tamano]="14" /> }
              </span>
              @if (paso() === 'rol') {
                <span class="font-semibold text-texto">Rol</span>
              } @else {
                <span class="text-texto"><span class="sr-only">Rol: </span>{{ rol() }}</span>
              }
            </li>
            <li class="flex items-center gap-3" [attr.aria-current]="paso() === 'fase' ? 'step' : null">
              <span aria-hidden="true" class="w-6 sm:w-10 h-px bg-borde-control"></span>
              <span class="flex items-center gap-2">
                <span aria-hidden="true" [class]="marcaDelPaso(2)">
                  @if (paso() === 'registro') { <app-icono nombre="visto" [tamano]="14" /> } @else { 2 }
                </span>
                @if (paso() === 'registro') {
                  <span class="text-texto"><span class="sr-only">Fase: </span>{{ faseElegida() }}</span>
                } @else {
                  <span [class]="paso() === 'fase' ? 'font-semibold text-texto' : 'text-texto-suave'">Fase</span>
                }
              </span>
            </li>
          </ol>

          <!-- Cada paso sustituye todo lo de debajo, incluido el botón pulsado:
               el foco pasa a este título, que nombra el paso. -->
          <h1 data-subtitulo tabindex="-1" class="mt-3 font-serif text-titulo-2 titulo-de-pantalla text-texto outline-none">{{ subtitulo() }}</h1>
          <!-- Que es una DEMO lo cuenta la portada, y quien abre un enlace a
               una sala llega aquí sin pasar por ella. El recuadro de la DEMO,
               en un teléfono, queda fuera de la primera vista. -->
          @if (paso() === 'rol') {
            <p data-es-una-demo class="mt-2 text-pequeno text-texto-suave">Es una DEMO, con organizaciones ficticias.</p>
          }
          <!-- Adónde lleva entrar. El aviso que trajo aquí desaparece a los
               pocos segundos; esto permanece y se puede descartar. -->
          @if (destino.nombre(); as nombre) {
            <!-- Con un rol escogido que no la abre, se dice adónde se irá con
                 él: a su Inicio, sin pasar por el guardián. -->
            <p data-destino class="mt-2 text-pequeno text-texto-suave">
              @if (rolAbreElDestino()) {
                Al entrar irás a {{ nombre }}@if (siLaCotejaron()) { si ya han cotejado tu identidad, y si no, a tu Inicio}.
                <button type="button" (click)="renunciarAlDestino()" class="enlace font-semibold text-texto">Cambiar a mi Inicio</button>
              } @else {
                {{ nombre }} es para otros roles: como {{ rol() }}, al entrar irás a tu Inicio.
              }
            </p>
          }
          <!-- Para quien llega sin saber por dónde empezar, el recorrido más
               corto que enseña el diseño: votar. Da los dos pasos de una vez,
               y el indicador dice cuáles. No sale con un destino, que ya dice
               adónde se va, ni si con el día movido no se puede votar
               («seVota»). -->
          @if (paso() === 'rol' && !destino.nombre() && seVota()) {
            <p data-primer-recorrido class="mt-2 text-pequeno text-texto-suave">¿Es tu primera vez?
              <button type="button" (click)="entrarAVotar()" class="enlace diana font-semibold text-texto">Prueba a votar</button></p>
          }

          @if (aviso()) {
            <app-recuadro #recuadroDelAviso tono="peligro" anuncio="alert" class="mt-5 scroll-mt-6">{{ aviso() }}</app-recuadro>
          }

          @switch (paso()) {

          @case ('rol') {
          <!-- Paso 1: el rol. El filete que separa las filas es de la casilla de
               la lista y no del botón, que con su esquina lo curvaría. -->
          <div class="mt-6 grid grid-cols-1 gap-x-8 gap-y-7 md:grid-cols-2">
            <div role="group" aria-labelledby="roles-de-organizacion" class="filete">
              <p id="roles-de-organizacion" class="epigrafe">En una organización</p>
              <ul role="list" class="@container mt-1 filas-separadas">
                @for (opcion of rolesOrganizacion; track opcion.rol) {
                  <li><ng-container [ngTemplateOutlet]="botonRol" [ngTemplateOutletContext]="{ $implicit: opcion }"></ng-container></li>
                }
              </ul>
              <p class="mt-1 text-pequeno text-texto-suave">Después eliges en qué fase entras.</p>
            </div>
            <div role="group" aria-labelledby="roles-del-servicio" class="filete">
              <p id="roles-del-servicio" class="epigrafe">En el servicio</p>
              <ul role="list" class="@container mt-1 filas-separadas">
                @for (opcion of rolesServicio; track opcion.rol) {
                  <li><ng-container [ngTemplateOutlet]="botonRol" [ngTemplateOutletContext]="{ $implicit: opcion }"></ng-container></li>
                }
              </ul>
              <p class="mt-1 text-pequeno text-texto-suave">No son de ninguna organización: entran sin elegir fase.</p>
            </div>
          </div>
          }

          @case ('fase') {
          <!-- Paso 2: la fase. Se elige el punto del proceso, no una casa
               ficticia: la casa se deduce. Se dice que cada una es de otro
               comicio: quien firmó en una buscaría lo suyo en la siguiente. -->
          <p data-cada-una class="mt-2 text-pequeno text-texto-suave">Cada una es de un comicio distinto. Para seguir uno, entra y mueve el día con «DEMO».</p>
          <app-fases elegir class="mt-3" etiqueta="Las fases" [hitos]="hitosDeFases()" [notas]="QUE_ESTA_ABIERTO" (elige)="elegirFase($event)" />
          @if (faltanFases()) {
            <p class="mt-3 text-pequeno text-texto-suave">Solo salen las fases que tienen ahora un comicio@if (rol() !== 'Participante') { en el que entrar como {{ rol() }}}. Mover el día las va vaciando, y vuelven todas con «Reiniciar la DEMO con los datos de partida».</p>
          }
          <button type="button" (click)="volverARoles($event)" zvBoton="sutil" class="mt-3 a-ras">
            <app-icono nombre="flecha-izquierda" [tamano]="16" clase="flecha hacia-atras" />
            Volver a los roles
          </button>
          }

          @case ('registro') {
          <!-- Paso 3, solo para el Participante: el alta. Las cuentas son de
               la casa: nacen mientras alguno de sus comicios está en
               Registro, sea o no el de la fase; fuera de eso, solo se retoma
               una creada a tiempo. -->
          <div class="mt-6">
            @let proximo = proximoRegistro();
            @if (acceso() === 'activar' || acceso() === 'entrar') {
              <!-- Tres casos: con un Registro abierto o por abrirse, «dejó de
                   admitir cuentas nuevas» sería falso. -->
              <app-recuadro tono="info" class="mb-6">
                @if (casaEnRegistro()) {
                  Ya tienes cuenta en esta organización: no hace falta crear otra ni repetir su clave de alta.
                } @else if (proximo) {
                  Ya tienes cuenta en esta organización: no hace falta crear otra. Su próxima fase de Registro se abrirá el {{ proximo.momento }}.
                } @else {
                  Esta organización dejó de admitir cuentas nuevas al cerrarse su última fase de Registro. La tuya se creó antes.
                }
              </app-recuadro>
            }
            @if (acceso() === 'cerrado') {
              <!-- Ni siquiera la DEMO inscribe a nadie en una casa sin altas:
                   se dice el motivo. -->
              <app-recuadro tono="aviso">
                @if (proximo) {
                  Las altas se abrirán con su próxima fase de Registro, el {{ proximo.momento }}. Para seguir, elige otra fase o entra en esta con otro rol.
                } @else {
                  Las altas se cerraron con su última fase de Registro, y tú no tienes cuenta en esta organización. Para seguir, elige otra fase o entra en esta con otro rol.
                }
              </app-recuadro>
            } @else {

            <!-- Intro en el vínculo da de alta, como el botón; en la clave,
                 lleva al vínculo, que aparece cuando la clave es correcta. -->
            <form (submit)="$event.preventDefault(); crearCuenta()">
            @if (acceso() === 'crear') {
              <!-- Sin clave no aparece el resto del formulario. La DEMO la
                   muestra, como el código personal, porque nadie ha recibido
                   la clave de una casa ficticia. -->
              <label for="clave-de-alta" class="rotulo-campo">Clave de alta</label>
              <input #campoClave id="clave-de-alta" aria-required="true" type="text" [value]="clave()" (input)="clave.set(campoClave.value)" (keydown.enter)="alIntroEnLaClave($event)" maxlength="8" autocomplete="off" spellcheck="false" autocorrect="off" autocapitalize="characters" enterkeyhint="next"
                [attr.aria-invalid]="claveErronea() || null" [attr.aria-describedby]="claveErronea() ? 'clave-erronea clave-de-alta-ayuda' : (claveValida() ? null : 'clave-de-alta-ayuda')"
                class="entrada sello p-3 text-center text-titulo-3">
              <!-- La región está siempre, para que el aviso se anuncie al
                   aparecer; el campo lo lleva por descripción. -->
              <div aria-live="polite">
                @if (claveErronea()) {
                  <p id="clave-erronea" class="error-campo">Esa no es la clave de alta de esta organización.@if (claveRenovadaEl(); as dia) { La renovó el {{ dia }}: si la tuya es de antes, ya no vale. Pide la nueva a quien te la dio.} @else { Compruébala con quien te la dio.}</p>
                }
              </div>
              @if (!claveValida()) {
                <!-- Desaparece con la clave correcta, no con una equivocada,
                     que es cuando más falta hace. Dice que es una facilidad de
                     la DEMO en lugar de fingir que la entregó la
                     organización. -->
                <p id="clave-de-alta-ayuda" class="nota-campo">Hace falta para crear tu cuenta. En uso real, te la da tu organización.</p>
                <app-recuadro tono="demo" class="mt-3">
                  En esta DEMO, es <span class="sello font-semibold">{{ claveEsperada() }}</span>.
                  <!-- El mismo atajo que en el código personal: la clave ya se
                       muestra al lado y copiarla a mano no aporta nada. -->
                  <!-- El punto, dentro del botón y pegado a su última palabra: si el
                       botón se parte, no se queda solo al otro lado. -->
                  <button type="button" data-escribir-clave (click)="escribirClave()" class="enlace font-semibold text-left">Escribirla en el <span class="whitespace-nowrap">campo<span class="inline-block" aria-hidden="true">.</span></span></button>
                </app-recuadro>
              }
            }

            @if (acceso() !== 'crear' || claveValida()) {
            <div class="animate-fade-in" [class.mt-6]="acceso() === 'crear'">
              <label for="nombre-de-alta" class="rotulo-campo">Nombre y apellidos</label>
              <input id="nombre-de-alta" type="text" [value]="cuentaDemo" readonly aria-describedby="nombre-de-alta-ayuda nombre-de-alta-demo"
                class="w-full p-3 text-base text-texto-suave bg-superficie-hundida border border-borde-control rounded-control cursor-not-allowed">
              <p id="nombre-de-alta-ayuda" class="nota-campo">Es tu identidad pública: con ella se firma todo lo que hagas.</p>
              <p id="nombre-de-alta-demo" class="mt-1.5 nota-demo">
                <span class="recuadro-marca">DEMO</span>
                <span>El nombre es siempre este. En uso real, cada persona da el suyo.</span>
              </p>

              @if (acceso() === 'crear') {
                <label for="vinculo-de-alta" class="rotulo-campo mt-5">Vínculo</label>
                <input #campoVinculo id="vinculo-de-alta" type="text" [value]="vinculo()" (input)="vinculo.set(campoVinculo.value); errorDelVinculo.set(null)" [zvLargo]="LARGO_DE_UN_VINCULO"
                  [attr.aria-invalid]="errorDelVinculo() ? true : null"
                  [attr.aria-describedby]="(errorDelVinculo() ? 'vinculo-de-alta-error ' : '') + 'vinculo-de-alta-ayuda' + (cercaDelTope(vinculo(), LARGO_DE_UN_VINCULO) ? ' vinculo-de-alta-largo' : '')"
                  class="entrada p-3 text-base">
                <app-largo-restante identificador="vinculo-de-alta-largo" [texto]="vinculo()" [tope]="LARGO_DE_UN_VINCULO" />
                <!-- Se anuncia en cada intento: con Intro, el foco ya está en el
                     campo y no lo diría nadie. -->
                @if (errorDelVinculo(); as e) {
                  <p *zvOtraVez="e" id="vinculo-de-alta-error" role="alert" class="error-campo">{{ e.dicho }}</p>
                }
                <!-- Lo que se declara si no se escribe nada, con la frase del
                     despliegue: decide en qué comicios entra cada cual. -->
                <p id="vinculo-de-alta-ayuda" class="nota-campo">Tu relación con la organización, como tu departamento o tu equipo. Si lo dejas vacío, será «{{ vinculoAlNacer }}», como en cualquier alta. Tu cuenta nacerá pendiente de cotejo: {{ quienCoteja() }} cotejará tu identidad y tu vínculo, y te entregará un código personal para activarla.</p>
              } @else if (acceso() === 'activar') {
                <!-- Cualquier cuenta sin activar: pendiente de cotejo, con
                     código emitido o declinada. «Un Gestor ya cotejó tu
                     identidad» solo valdría para una de ellas. -->
                <p class="mt-5 text-pequeno text-texto-suave">Tu cuenta aún no está activa. Entra y mira si ya tienes tu código.</p>
              } @else {
                <!-- El resto: cuentas activadas, en cualquier fase, así que no
                     puede decir que el comicio concluyó. -->
                <p class="mt-5 text-pequeno text-texto-suave">Tu cuenta ya está activada en esta organización. Entrarás en su comicio, en la fase en la que esté.</p>
              }

              <button type="submit" zvBoton [tamano]="52" class="mt-6 w-full">
                {{ etiquetaBoton() }}
              </button>
            </div>
            }
            </form>
            }
          </div>
          <button type="button" (click)="volverAFases($event)" zvBoton="sutil" class="mt-3 a-ras">
            <app-icono nombre="flecha-izquierda" [tamano]="16" clase="flecha hacia-atras" />
            Volver a las fases
          </button>
          }

          }
        </main>

        <!-- Lo propio de la DEMO, fuera de la tarjeta. Reiniciar devuelve a
             los datos de partida, también tras un acto irreversible, como el
             olvido. Guardar en un fichero conserva la DEMO, que se pierde al
             cerrar la pestaña. Reiniciar y cargar sustituyen la sesión: piden
             confirmación con el foco en «No». El fichero se valida entero
             antes de cargarlo. -->
        <aside data-no-imprimir class="dark w-full max-w-formulario" aria-labelledby="titulo-de-la-demo">
          <app-recuadro tono="demo">
            <h2 id="titulo-de-la-demo" class="font-semibold text-texto">Esta DEMO está solo en tu pestaña</h2>
            <!-- Sin almacén (polivoz.service.ts, «soloEnMemoria»), recargar
                 también la pierde, y una sesión guardada no podría cargarse:
                 guardarla sí, para seguirla en otro sitio. El fichero lleva la
                 versión de lo que se guarda («VERSION_DEL_ESTADO»), y la DEMO
                 publicada, que no cambia, puede seguirlo siempre. -->
            @if (servicio.soloEnMemoria) {
              <p data-solo-en-memoria class="mt-1 text-texto-suave">Este navegador no deja guardar nada a esta página: lo que hagas se pierde al recargarla o al cerrarla. Puedes devolverla a sus datos de partida, o guardarla en un fichero y seguirla en un navegador que sí deje guardar.</p>
            } @else {
              <p class="mt-1 text-texto-suave">Lo que hagas se queda en ella mientras siga abierta, y un teléfono puede cerrarla por su cuenta. Puedes devolverla a sus datos de partida, o guardarla en un fichero y seguirla otro día. Entretanto, los plazos de los comicios siguen corriendo.</p>
            }
            <p class="mt-2 text-texto-suave">Quien aloja la página ve, como en cualquier otra, tu dirección IP y los ficheros que pide tu navegador, pero nada de lo que haces en ella.</p>
            <!-- En qué navegadores funciona, donde se entra y no solo en el
                 README: el suelo de la compilación («compila» exige el mismo),
                 y qué iOS pide eso en el iPhone y el iPad, donde a finales de
                 2026 todos usan el motor de Safari. -->
            <p class="mt-2 text-texto-suave">Funciona en Chrome y Edge desde la versión 119, en Firefox desde la 121 y en Safari desde la 17. En el iPhone y el iPad, pide iOS&nbsp;17, y en los que no pasan de iOS&nbsp;16, no está garantizada.</p>
            <div class="mt-3 flex flex-col items-start gap-2">
              @if (!confirmarReinicio()) {
                <button #botonReiniciar type="button" (click)="confirmarReinicio.set(true)" class="enlace font-semibold text-left dedo:py-3">Reiniciar la DEMO con los datos de partida</button>
              } @else {
                <div data-confirmar-reinicio role="group" (keydown.escape)="cancelarReinicio()" aria-labelledby="aviso-reinicio" class="recuadro recuadro-aviso flex-col w-full">
                  <p id="aviso-reinicio"><strong class="font-semibold">¿Reiniciar la DEMO?</strong> Se perderá todo lo hecho en esta pestaña, con sus cuentas, votos y mensajes, y volverá a sus datos de partida.</p>
                  <div class="flex flex-wrap gap-2">
                    <button type="button" (click)="reiniciar()" zvBoton="peligro" [tamano]="36">Sí, reiniciar</button>
                    <button #noReiniciar type="button" (click)="cancelarReinicio()" zvBoton="secundario" [tamano]="36">No, dejarla como está</button>
                  </div>
                </div>
              }
              @if (reinicioFallido()) {
                <p *zvOtraVez="fallosDeReinicio()" role="alert" data-reinicio-fallido class="font-semibold text-peligro">No se ha podido reiniciar la DEMO: el navegador no deja borrar la sesión guardada. Puedes volver a intentarlo, o cerrar esta pestaña y abrir otra, que empieza de cero.</p>
              }
              <p data-sesion-fichero class="flex flex-wrap gap-x-5 gap-y-2">
                <button type="button" (click)="guardarSesionEnFichero()" class="enlace font-semibold text-left dedo:py-3">Descargar la sesión</button>
                @if (!servicio.soloEnMemoria) {
                  <button #botonSeguir type="button" (click)="ficheroSesion.click()" class="enlace font-semibold text-left dedo:py-3">Seguir una sesión guardada</button>
                  <input #ficheroSesion type="file" accept=".json,application/json" class="hidden" data-fichero-sesion (change)="alElegirSesion(ficheroSesion)">
                }
              </p>
            </div>
            @if (errorSesion(); as error) {
              <p *zvOtraVez="avisosDeLaSesion()" role="alert" data-error-sesion class="mt-3 font-semibold text-peligro">{{ error }}</p>
            }
            @if (sesionElegida(); as elegida) {
              <div data-confirmar-sesion role="group" (keydown.escape)="cancelarSesion()" aria-labelledby="aviso-sesion" class="mt-3 recuadro recuadro-aviso flex-col">
                <p id="aviso-sesion"><strong class="font-semibold">¿Seguir la sesión de «{{ elegida.nombre }}»?</strong> Se sustituirá todo lo hecho en esta pestaña por ella.</p>
                <div class="flex flex-wrap gap-2">
                  <button type="button" (click)="cargarSesion(elegida)" zvBoton [tamano]="36">Sí, seguirla</button>
                  <button #noCargar type="button" (click)="cancelarSesion()" zvBoton="secundario" [tamano]="36">No, quedarme con esta</button>
                </div>
              </div>
            }
          </app-recuadro>
        </aside>
      </div>

      <app-pie oscuro />
    </div>

    <!-- El icono se oculta si el grupo mide menos de 16rem, para que el nombre
         quepa en un renglón. -->
    <ng-template #botonRol let-opcion>
      <button type="button" (click)="alPulsarRol(opcion, $event)" [attr.aria-disabled]="ofrecido(opcion) ? null : 'true'" class="fila-de-paso py-3.5">
        <span aria-hidden="true" class="hidden @3xs:flex mt-0.5 shrink-0 text-texto-suave">
          <app-icono [nombre]="opcion.icono" [tamano]="20" />
        </span>
        <span class="min-w-0 grow">
          <span data-nombre class="block text-base font-semibold" [class]="ofrecido(opcion) ? 'text-texto' : 'text-texto-suave'">{{ opcion.rol }}</span>
          <span class="block mt-0.5 text-pequeno text-texto-suave">{{ opcion.descripcion }}</span>
          @if (!ofrecido(opcion)) {
            <span class="block mt-1 text-pequeno text-texto-suave">{{ motivoCerrado(opcion) }}</span>
          }
          @if (abreLaPedida(opcion)) {
            <span data-abre-la-pedida class="mt-2 chapa chapa-exito">Abre la página pedida</span>
          }
        </span>
        @if (ofrecido(opcion)) {
          <app-icono nombre="angulo-derecha" [tamano]="20" clase="self-center shrink-0 text-texto-suave flecha" />
        } @else {
          <app-icono nombre="candado" [tamano]="16" clase="self-center shrink-0 text-texto-suave" />
        }
      </button>
    </ng-template>
  `
})
export class AccesoComponent implements OnDestroy {
  // El foco de una pregunta en línea, la de reiniciar y la de seguir una
  // sesión: va a su «No» al preguntar y vuelve al enlace que la abrió al
  // desistir (con «No» o Escape); si no, al desaparecer el enlace, caería al
  // <body>. Devuelve con qué avisar de que se desiste.
  private focoDeLaPregunta(no: () => ElementRef<HTMLElement> | undefined, enlace: () => ElementRef<HTMLElement> | undefined): () => void {
    let volver = false;
    effect(() => {
      const n = no(), e = enlace();
      if (n) enfocarEntero(n.nativeElement);
      else if (e && volver) { volver = false; e.nativeElement.focus(); }
    });
    return () => { volver = true; };
  }

  readonly cercaDelTope = cercaDelTope;
  // El vínculo que se declara si no se escribe ninguno, como lo dice su nota.
  readonly vinculoAlNacer = VINCULO_AL_NACER;
  readonly QUE_ESTA_ABIERTO = QUE_ESTA_ABIERTO;
  // El nombre con que se da de alta quien visita la DEMO: el del servicio.
  readonly cuentaDemo = CUENTA_DEMO;

  // Los dos grupos del primer paso.
  readonly rolesOrganizacion = OPCIONES_DE_ORGANIZACION;
  readonly rolesServicio = OPCIONES_DEL_SERVICIO;

  private enrutador = inject(Router);
  private readonly ruta = inject(ActivatedRoute);
  // El destino de quien llegó desde un enlace que exigía sesión.
  readonly destino = inject(DestinoTrasEntrar);
  servicio = inject(PolivozService);
  readonly LARGO_DE_UN_VINCULO = LARGO_DE_UN_VINCULO;
  private readonly recarga = inject(Recarga);
  private readonly armazon = inject(Armazon);

  // Paso del acceso: rol → fase → (solo Participante) registro.
  paso = signal<'rol' | 'fase' | 'registro'>('rol');
  // Vacío mientras no se haya elegido ninguno.
  rol = signal<Rol | ''>('');
  // El comicio que corresponde a la fase elegida, y su casa. No se muestran:
  // al visitante le importa la fase, no el nombre ficticio de la casa. El alta,
  // su clave y quién la coteja son de la casa.
  espacio = signal(PolivozService.ESPACIO_BASE);
  readonly casa = computed(() => this.servicio.casaDelComicio(this.espacio()));
  // Va en lo alto de la tarjeta, y lo pulsado, más abajo: en un teléfono no se
  // ven a la vez, y al aparecer se trae a la vista.
  aviso = signal('');
  private readonly recuadroDelAviso = viewChild('recuadroDelAviso', { read: ElementRef });
  readonly verAviso = effect(() => this.recuadroDelAviso()?.nativeElement.scrollIntoView({ block: 'nearest' }));
  // Los campos usan señales y no `ngModel`: el acceso va en la primera carga,
  // que no incluye `@angular/forms`, como cuenta `app.routes.ts`.
  vinculo = signal('');
  // Por qué no vale, bajo su campo, hasta que se corrige: uno nuevo en cada
  // intento, aunque diga lo mismo.
  readonly errorDelVinculo = signal<{ dicho: string } | null>(null);

  // La clave de alta. Acierto y error se derivan de lo escrito.
  clave = signal('');
  claveEsperada = computed(() => this.servicio.claveDeCasa(this.casa()));
  // Si la casa la renovó, desde cuándo: quien escribe otra puede traer la de
  // antes (`claveRenovadaEl`).
  claveRenovadaEl = computed(() => this.servicio.claveRenovadaEl(this.casa()));
  // Quien coteja en esa casa, como lo dicen las pantallas: sin Gestor, su
  // Anfitrión.
  readonly quienCoteja = computed(() => alguienQueCoteja(this.servicio.quienCotejaEn(this.casa())));

  // Escribe la clave mostrada y lleva el foco al primer campo que aparece con
  // ella; si no, al desaparecer el enlace pulsado, el foco caería al <body>.
  escribirClave() {
    this.clave.set(this.claveEsperada());
    this.enfocar('#vinculo-de-alta');
  }
  claveValida = computed(() => this.servicio.claveCorrecta(this.casa(), this.clave()));
  claveErronea = computed(() =>
    normalizaClave(this.clave()).length >= this.claveEsperada().length && !this.claveValida());

  subtitulo = computed(() => {
    switch (this.paso()) {
      case 'rol': return 'Elige un rol';
      case 'fase': return 'Elige una fase';
      default: return this.tituloParticipante();
    }
  });

  // Las fases disponibles para el rol elegido, según el servicio.
  fases = computed(() => {
    const r = this.rol();
    return esRol(r) ? this.servicio.fasesConRol(r) : [];
  });
  // Mover el día mueve los comicios de todas las casas, y deja fases sin
  // ninguno.
  readonly faltanFases = computed(() => FASES_DEL_CALENDARIO.some(fase => !this.fases().includes(fase)));
  // La Votación se sugiere si por ella vota la cuenta de la DEMO: no, tras su
  // olvido, ni en un comicio que no la incluye, como la comisión del Ateneo,
  // que se queda sola en esa fase al concluir la asamblea.
  readonly seVota = computed(() => {
    const id = this.servicio.comicioEnFase('Votación');
    return id !== null && this.servicio.fasesConRol('Participante').includes('Votación') && this.servicio.leQuedanDuelos(id);
  });
  // En el formato del calendario, sin estado ni fechas: cada fase es de un
  // comicio distinto.
  hitosDeFases = computed<Hito[]>(() =>
    this.fases().map(fase => ({ fase, estado: 'por-venir', desde: '', hasta: null, avance: 0 })));
  // La fase elegida, que el indicador muestra mientras se crea la cuenta.
  faseElegida = signal<Fase | null>(null);

  // El estado de cada paso del indicador: 1, el rol; 2, la fase.
  marcaDelPaso(n: 1 | 2): string {
    const orden = { rol: 1, fase: 2, registro: 3 }[this.paso()];
    return MARCA_DEL_PASO[orden > n ? 'hecho' : orden === n ? 'actual' : 'pendiente'];
  }

  // Si este rol abre la sala que pedía el enlace de llegada.
  abreLaPedida(opcion: OpcionDeRol): boolean {
    return this.ofrecido(opcion) && !!this.destino.roles()?.includes(opcion.rol);
  }

  // Con «atrás», «adelante» o al recargar, el acceso vuelve como se dejó,
  // igual que las demás pantallas (`Historial`): el paso, el rol, la fase y lo
  // escrito. Si no, quien vuelve a él con la clave y el vínculo ya escritos
  // empezaría otra vez por «Elige un rol».
  private readonly dejado = inject(Historial).retratarse(
    () => ({ paso: this.paso(), rol: this.rol(), fase: this.faseElegida(), vinculo: this.vinculo(), clave: this.clave(), destino: this.destino.apuntado() }),
    inject(DestroyRef));

  // La puerta no tiene cabecera: la barra del navegador del teléfono toma el
  // color del escenario, oscuro en los dos temas, mientras se está en ella.
  constructor() {
    afterNextRender(() => {
      document.documentElement.dataset['escenario'] = '';
      pintarBarraDelNavegador();
    });
    if (this.dejado === undefined) this.pulsarLoQuePideLaDireccion();
    else {
      this.volverAlDestino();
      this.volverComoSeDejo();
    }
  }

  // Una visita nueva, sin paso que retomar, puede traer el rol y la fase en la
  // dirección («#/login?rol=Gestor&fase=Registro»), y el acceso los pulsa por
  // quien llega, como si los eligiera aquí: un rol de una casa lleva a sus
  // fases, y uno del servicio entra; la fase, tras el rol, lleva al alta de
  // quien participa o entra con el cargo. Lo que ahora no se puede elegir (un
  // rol que nadie ejerce, una fase sin casa) se queda sin pulsar, y el acceso
  // sigue en el paso al que llegó. Así enlazan los manuales con cada rol.
  // Entrar es navegar, y espera a que acabe la navegación que trajo hasta aquí:
  // al primer pintado.
  private pulsarLoQuePideLaDireccion() {
    const pedido = this.ruta.snapshot.queryParamMap;
    const opcion = [...this.rolesOrganizacion, ...this.rolesServicio].find(o => o.rol === pedido.get('rol'));
    if (!opcion || !this.ofrecido(opcion)) return;
    if (esDelServicio(opcion.rol)) {
      afterNextRender(() => this.alPulsarRol(opcion));
      return;
    }
    this.alPulsarRol(opcion);
    const fase = this.fases().find(f => f === pedido.get('fase'));
    if (!fase) return;
    if (opcion.rol === 'Participante') this.elegirFase(fase);
    else afterNextRender(() => this.elegirFase(fase));
  }

  // La página pedida, si se venía de un enlace: el teléfono descarta la
  // pestaña, y quien volviera a ella entraría en su Inicio. La que acaba de
  // apuntar un guardián va antes que la que se dejó.
  private volverAlDestino() {
    const d = delRetrato(this.dejado, 'destino', objeto);
    if (!d || typeof d['url'] !== 'string' || this.destino.apuntado()) return;
    this.destino.apuntar(d['url'], Array.isArray(d['roles']) && d['roles'].every(esRol) ? d['roles'] : null,
      typeof d['nombre'] === 'string' ? d['nombre'] : null);
  }

  // Lo guardado no es de fiar, y la hora pudo cambiar lo que se ofrece: el rol
  // vuelve si aún tiene fases, y la fase, si aún hay una casa en ella.
  private volverComoSeDejo() {
    const paso = delRetrato(this.dejado, 'paso', (v): v is 'fase' | 'registro' => v === 'fase' || v === 'registro');
    const rol = delRetrato(this.dejado, 'rol', (v): v is Rol => typeof v === 'string' && esRol(v));
    const opcion = this.rolesOrganizacion.find(r => r.rol === rol);
    if (!paso || !opcion || !this.ofrecido(opcion)) return;
    this.rol.set(opcion.rol);
    this.paso.set('fase');
    const fase = delRetrato(this.dejado, 'fase', (v): v is Fase => typeof v === 'string' && this.fases().includes(v as Fase));
    const id = fase ? this.servicio.comicioEnFase(fase) : null;
    if (paso !== 'registro' || opcion.rol !== 'Participante' || !fase || !id) return;
    this.espacio.set(id);
    this.faseElegida.set(fase);
    this.vinculo.set(delRetrato(this.dejado, 'vinculo', esBusqueda) ?? '');
    this.clave.set(delRetrato(this.dejado, 'clave', esBusqueda) ?? '');
    this.paso.set('registro');
  }

  ngOnDestroy() {
    this.destino.olvidar();
    delete document.documentElement.dataset['escenario'];
    pintarBarraDelNavegador();
  }

  // Un rol que nadie ejerce no se ofrece: lleva su candado y el motivo. La
  // Dirección está siempre; el Técnico, mientras quede alguno en el servicio.
  ofrecido(opcion: OpcionDeRol): boolean {
    if (esDelServicio(opcion.rol)) return this.servicio.hayRolDelServicio(opcion.rol);
    return this.conFases().has(opcion.rol);
  }

  // Los roles de casa con alguna fase que ofrecer. Depende de la hora, que
  // mueve los comicios de fase: lo que se pinta lee derivadas, que solo cambian
  // con el latido del servicio.
  private readonly conFases = computed(() =>
    new Set(this.rolesOrganizacion.filter(r => this.servicio.fasesConRol(r.rol).length > 0).map(r => r.rol)));

  motivoCerrado(opcion: OpcionDeRol): string {
    if (esDelServicio(opcion.rol)) return 'Nadie lo ejerce hoy en el servicio: lo nombra la Dirección.';
    // La cuenta de esta puerta es una sola (`crearCuenta`).
    if (opcion.rol === 'Participante' && this.servicio.participanteDelServicio()) {
      return `Su cuenta, la de ${CUENTA_DEMO}, es hoy del personal del servicio: no participa en ninguna organización.`;
    }
    return 'No hay organizaciones disponibles para este rol.';
  }

  // Si la casa de esta fase admite altas: alguno de sus comicios está en
  // Registro, sea o no el de la fase. El aviso de «ya tienes cuenta» cambia
  // según el caso. Como lo que sigue, depende de la hora y se pinta con una
  // derivada; el alta la decide el servicio con la del reloj.
  readonly casaEnRegistro = computed(() => this.servicio.casaEnRegistro(this.casa()));

  // Las altas se abren con el Registro de cualquier comicio de la casa y se
  // cierran con el último; después, el acceso depende de si ya se tenía cuenta.
  readonly acceso = computed(() => this.servicio.accesoParticipante(this.casa()));

  // Sin altas tampoco se crean cuentas. Si la casa tiene un Registro convocado,
  // no es que se cerraran: aún no ha abierto, y se dice cuándo.
  readonly proximoRegistro = computed(() => this.servicio.proximoRegistro(this.casa()));

  tituloParticipante(): string {
    switch (this.acceso()) {
      case 'crear': return 'Crea tu cuenta de Participante';
      case 'cerrado': return this.proximoRegistro() ? 'Esta organización aún no admite altas' : 'Esta organización ya no admite altas';
      default: return 'Retoma tu cuenta de Participante';
    }
  }

  // Si el rol escogido abre la página pedida; sin rol aún, o si la abre
  // cualquiera, sí.
  readonly rolAbreElDestino = computed(() => {
    const roles = this.destino.roles(), rol = this.rol();
    return !roles || !rol || roles.includes(rol);
  });

  // Transparencia no se abre a la cuenta sin cotejar (`deTransparencia`, en
  // `app.routes.ts`), y la de esta puerta nace así: se promete con su
  // condición. Sin altas ni cuenta no hay identidad que cotejar: se dice como
  // en los pasos de antes.
  readonly siLaCotejaron = computed(() => this.paso() === 'registro' && ['crear', 'activar'].includes(this.acceso())
    && !!this.destino.apuntado()?.url.startsWith('/auditoria'));

  // Adónde lleva entrar con `rol`: a la página pedida si ese rol la abre; si no,
  // a su Inicio, como ya dice el rótulo.
  private trasEntrar(rol: Rol, inicio: string): string {
    const roles = this.destino.roles();
    if (roles && !roles.includes(rol)) {
      this.destino.olvidar();
      return inicio;
    }
    return this.destino.tomar(inicio);
  }

  etiquetaBoton(): string {
    switch (this.acceso()) {
      case 'crear': return 'Crear cuenta';
      case 'entrar': return 'Entrar en mi cuenta';
      default: return 'Retomar mi cuenta';
    }
  }

  readonly confirmarReinicio = signal(false);
  private readonly noReiniciar = viewChild<ElementRef<HTMLButtonElement>>('noReiniciar');
  private readonly botonReiniciar = viewChild<ElementRef<HTMLButtonElement>>('botonReiniciar');
  private readonly desisteDeReiniciar = this.focoDeLaPregunta(this.noReiniciar, this.botonReiniciar);

  // Desistir borra también el aviso de un intento fallido anterior.
  cancelarReinicio() {
    this.desisteDeReiniciar();
    this.confirmarReinicio.set(false);
    this.reinicioFallido.set(false);
  }

  // Si el último intento no pudo borrar la sesión, y cuántos van: cada fallo
  // rehace el aviso. Si pudo, la pestaña recarga y arranca de cero.
  readonly reinicioFallido = signal(false);
  readonly fallosDeReinicio = signal(0);
  reiniciar() {
    const pudo = this.servicio.reiniciarDemo();
    this.reinicioFallido.set(!pudo);
    if (pudo) this.recarga.deCero();
    else this.fallosDeReinicio.update(n => n + 1);
  }

  readonly sesionElegida = signal<{ nombre: string; texto: string } | null>(null);
  readonly errorSesion = signal('');
  // Cuántos errores se han dicho: cada uno rehace la alerta. Sin la cuenta,
  // repetir el acto que falló (guardar sin descarga, elegir otra vez el fichero
  // que pesa demasiado) escribiría el mismo texto, y el lector callaría.
  readonly avisosDeLaSesion = signal(0);
  private avisarDeLaSesion(error: string) {
    this.errorSesion.set(error);
    if (error) this.avisosDeLaSesion.update(n => n + 1);
  }
  private readonly noCargar = viewChild<ElementRef<HTMLButtonElement>>('noCargar');
  private readonly botonSeguir = viewChild<ElementRef<HTMLButtonElement>>('botonSeguir');
  private readonly desisteDeSeguir = this.focoDeLaPregunta(this.noCargar, this.botonSeguir);

  // Si el navegador no deja descargarla, se dice junto a los botones de la
  // sesión, como lo que falla al seguir una.
  guardarSesionEnFichero() {
    this.sesionElegida.set(null);
    this.avisarDeLaSesion(descargarFichero(this.servicio.ficheroDeLaSesion()) ? '' : sinDescarga('Descargar la sesión'));
  }

  async alElegirSesion(campo: HTMLInputElement) {
    const fichero = campo.files?.[0];
    // Se vacía para que elegir otra vez el mismo fichero dispare el evento.
    campo.value = '';
    this.sesionElegida.set(null);
    this.errorSesion.set('');
    if (!fichero) return;
    // El que pesa más de lo que cabe en la pestaña no se lee (`sesion.ts`).
    if (fichero.size > PESO_MAXIMO_DE_UNA_SESION) {
      this.avisarDeLaSesion(`«${fichero.name}» pesa demasiado para ser una sesión de Zovilop: no se ha cargado nada. Elige el que te dio «Descargar la sesión».`);
      return;
    }
    // La lectura puede fallar si el fichero se movió, se borró o no se puede
    // abrir. Se avisa y se puede elegir otro sin tocar la sesión.
    let texto: string;
    try {
      texto = await fichero.text();
    } catch {
      this.avisarDeLaSesion(`No se ha podido leer «${fichero.name}»: puede que se haya movido o que ya no se deje abrir. Vuelve a elegirlo, o elige otro.`);
      return;
    }
    const motivo = this.servicio.motivoSinCargar(texto);
    if (motivo) this.avisarDeLaSesion(sinCargar(motivo));
    else this.sesionElegida.set({ nombre: fichero.name, texto });
  }

  cancelarSesion() {
    this.desisteDeSeguir();
    this.sesionElegida.set(null);
  }

  // Cargada la sesión, la pestaña arranca de nuevo en su Inicio (`inicio`, en
  // `app.routes.ts`). Si no se carga, la pregunta se va como al desistir, y una
  // alerta dice por qué: con el foco en ella se oiría dos veces.
  cargarSesion(elegida: { nombre: string; texto: string }) {
    const cargada = this.servicio.cargarSesion(elegida.texto, elegida.nombre);
    if (cargada === 'ok') {
      this.recarga.deCero('/inicio');
      return;
    }
    this.cancelarSesion();
    this.avisarDeLaSesion(sinCargar(cargada));
  }

  // Intro en la clave lleva al vínculo y no da de alta: la cuenta se crearía sin
  // verlo (vacío, queda en «General»). Con la clave incompleta, o mientras un
  // método de entrada compone, no hace nada.
  alIntroEnLaClave(evento: Event) {
    if (componiendo(evento)) return;
    evento.preventDefault();
    if (this.claveValida()) this.raiz.nativeElement.querySelector<HTMLElement>('#vinculo-de-alta')?.focus();
  }

  crearCuenta() {
    this.aviso.set('');
    const espacio = this.espacio(), casa = this.casa();
    // Si el vínculo va vacío, el servicio declara el de quien no declara
    // ninguno; al retomar una cuenta, que ya tiene su fila, no lo lee.
    const creada = this.servicio.crearCuenta(this.vinculo(), espacio, this.clave());
    // Lo del vínculo lo dice su campo, con el foco en él.
    if (creada === 'vinculo-largo' || creada === 'vinculo-reservado') {
      this.errorDelVinculo.set({ dicho: this.sinCrear(creada, casa) });
      this.enfocar('#vinculo-de-alta');
      return;
    }
    if (creada !== 'ok') {
      this.aviso.set(this.sinCrear(creada, casa));
      return;
    }
    this.enrutador.navigateByUrl(this.trasEntrar('Participante', this.armazon.inicio()));
  }

  // Por qué no se ha creado la cuenta, con el motivo del servicio: un vínculo
  // que no vale no es una clave mal escrita.
  private sinCrear(motivo: MotivoSinCrearCuenta | 'sin-guardar', casa: CasaId): string {
    switch (motivo) {
      case 'cerrada': return `Esta organización ${this.servicio.proximoRegistro(casa) ? 'aún' : 'ya'} no admite altas. Vuelve a las fases para elegir otro acceso.`;
      case 'vinculo-largo': return `No se ha podido crear tu cuenta: el vínculo pasa de ${LARGO_DE_UN_VINCULO} caracteres. Acórtalo y vuelve a intentarlo.`;
      case 'vinculo-reservado': return `No se ha podido crear tu cuenta: ${conLoDelActaDelAmbito('el vínculo', delActaDelAmbito(this.vinculo(), true) ?? '')}. Escríbelo de otro modo y vuelve a intentarlo.`;
      case 'sin-guardar': return noSeGuardo('crear tu cuenta', 'no existiría', 'Lo escrito se conserva.');
      case 'clave': case 'sin-comicio': case 'del-servicio':
        return 'No se ha podido crear tu cuenta. Revisa la clave de alta y vuelve a intentarlo. Tus datos se conservan.';
    }
  }

  // Cada paso ocupa el sitio del anterior: el segundo clic de un doble clic
  // caería en una fase, en un rol o en el otro «Volver», sin haberlos leído.
  volverAFases(evento?: Event) {
    if (segundoClic(evento)) return;
    // La sala que apuntó el atajo (`entrarAVotar`), sin nombre, no es la de otra
    // fase. La página que pedía un enlace sí tiene nombre, y se sigue anunciando.
    if (!this.destino.nombre()) this.destino.olvidar();
    this.aviso.set('');
    this.irAPaso('fase');
  }

  volverARoles(evento?: Event) {
    if (segundoClic(evento)) return;
    this.rol.set('');
    this.aviso.set('');
    this.irAPaso('rol');
  }

  // El botón desaparece con el rótulo: el foco pasa al subtítulo.
  renunciarAlDestino() {
    this.destino.olvidar();
    this.enfocar('[data-subtitulo]');
  }

  irAPaso(paso: 'rol' | 'fase' | 'registro') {
    this.paso.set(paso);
    this.enfocar('[data-subtitulo]');
  }
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly enfocar = enfocador();

  alPulsarRol(opcion: OpcionDeRol, evento?: Event) {
    if (!this.ofrecido(opcion) || segundoClic(evento)) return;
    this.aviso.set('');
    // Los roles del servicio entran directamente a su Inicio, que da el armazón
    // (`Armazon.inicio`); `entrarConRol()` desactiva el modo participación.
    if (esDelServicio(opcion.rol)) {
      if (this.servicio.entrarConRol(opcion.rol)) this.enrutador.navigateByUrl(this.trasEntrar(opcion.rol, this.armazon.inicio()));
      else this.aviso.set('No se ha podido acceder con este rol. Elige otro rol o vuelve a intentarlo.');
      return;
    }
    this.rol.set(opcion.rol);
    this.irAPaso('fase');
  }

  // El primer recorrido, el rol y la fase de una vez, hasta la sala de votación,
  // que activa la cuenta y sirve el duelo.
  entrarAVotar() {
    this.destino.apuntar('/votar', ['Participante']);
    this.rol.set('Participante');
    this.elegirFase('Votación');
  }

  // La fase llega por su nombre, que es una `Fase`: la lista solo muestra las
  // de `fases()`.
  elegirFase(nombre: string) {
    const fase = nombre as Fase;
    this.aviso.set('');
    const id = this.servicio.comicioEnFase(fase);
    if (!id) {
      this.aviso.set('Ninguna organización está en esa fase ahora mismo. Elige otra fase.');
      return;
    }
    this.espacio.set(id);
    this.faseElegida.set(fase);
    // La clave es de cada casa, y otra fase puede ser de otra: se vacía.
    this.clave.set('');
    // La fase se elige tras el rol: sin él no hay a quién encarnar.
    const rol = this.rol();
    if (!rol) return;
    if (rol === 'Participante') {
      // El Participante no inicia sesión directamente: crea o retoma su cuenta.
      this.irAPaso('registro');
      return;
    }
    if (this.servicio.entrarConRol(rol, id)) {
      this.enrutador.navigateByUrl(this.trasEntrar(rol, this.armazon.inicio()));
    } else {
      this.aviso.set(`Ninguna organización en esa fase tiene ${rol}. Elige otra fase.`);
    }
  }
}
