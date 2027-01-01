import { Component, DestroyRef, inject, computed, effect, linkedSignal, signal, untracked } from '@angular/core';
import { Historial, delRetrato, esBusqueda } from './ui/historial';
import { BotonDirective } from './ui/boton.directive';
import { CHAPA_DE_CUENTA, ChapaDirective } from './ui/chapa.directive';
import type { EstadoDeChapa } from './ui/chapa.directive';
import { EncabezadoComponent } from './ui/encabezado.component';
import { FichaDirective } from './ui/ficha.directive';
import { DatePipe } from '@angular/common';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { PolivozService } from '../services/polivoz.service';
import type { MotivoSinDestino, MotivoSinEnviar } from '../services/mensajeria';
import type { CasaId, MensajeServido, Rol } from '../services/polivoz.service';
import { DIRECCION_SERVICIO, GRUPO_DEL_ROL, LARGO_DE_UN_MENSAJE, ROTULO_DEL_SERVICIO, buzonDe, esNuevo as esMensajeNuevo, quienLoLee } from '../services/mensajeria';
import { esDelServicio } from '../services/roles';
import { GRUPOS_DEL_DIRECTORIO, IDENTIDAD_OLVIDADA, PLURAL_DEL_ROL, esGrupo, type GrupoDelDirectorio } from '../services/tipos';
import { DIA_MS } from '../services/calendario';
import { conSuVerbo, unidad } from '../services/cifras';
import { RedaccionComponent } from './ui/redaccion.component';
import { IconoComponent } from './ui/icono.component';
import { CarrilDirective } from './ui/carril.directive';
import { PieComponent } from './ui/pie.component';
import { enfocador } from './ui/foco';
import { Aviso, AvisoComponent } from './ui/aviso.component';
import { OtraParte, coincide, estorbo, mismosTerminos, noSale, saldrian, terminosDe } from './ui/busqueda';
import { MarcadoComponent } from './ui/marcado.component';
import { CopiarComponent } from './ui/copiar.component';
import { BuscadorComponent } from './ui/buscador.component';
import { PestanasComponent, PestanaDirective } from './ui/pestanas.component';
import { ROTULO_DE_LA_VISTA, escribirA, vistaDeComunicacion } from './vistas-de-comunicacion';
import { NOMBRAR_UN_GESTOR, noSeGuardo } from './ui/rotulos';
import { TablonDeAvisosComponent } from './tablon-de-avisos.component';

// Una persona del directorio, a quien escribir: su nombre y su vínculo, y la
// casa en que se guardaría la conversación con ella. Quien coteja ve, de un
// alta aún sin activar, lo que declara y cómo va, con la chapa de Verificación.
interface Contacto {
  nombre: string; vinculo: string; organizacion: string; casa?: CasaId;
  vinculoDeclarado?: string; alta?: { chapa: EstadoDeChapa; rotulo: string };
}

// La conversación con una persona, en la casa en que se guarda: con quien está
// en dos casas, son dos. Lleva el nombre de la casa, como sus mensajes.
interface Conversacion { con: string; casa: CasaId; organizacion: string }

// A quién puede escribir una cuenta sin cotejar, en su pestaña y al rechazarse
// un mensaje.
const SIN_COTEJO = 'tu cuenta no esté cotejada, en la casa escribes a quien coteja y contestas a quien te escriba.';

// Sin nada que marcar: la conversación se lee entera, sin lo buscado.
const SIN_TERMINOS: readonly string[] = [];

// Los cinco grupos del directorio: nombre y para qué se les escribe. La materia
// es la que les da «A quién acudir», en el Centro de ayuda: quien busca dónde
// quejarse lo encuentra en el rótulo de la pestaña que la ayuda le propone. Sin
// color propio, que se reserva para estados.
interface Canal {
  titulo: string;
  // El nombre en el directorio del personal del servicio, que abarca todas las
  // casas, cuando es otro: cada casa tiene un solo Anfitrión.
  enTodasLasCasas?: string;
  etiqueta: string;
}

// La pestaña de la Dirección se llama como la identidad que recibe, no como el
// rol de quien la lee. La de los Participantes no se rotula con la publicación
// ni con el voto: el correo no es el sitio para hablar de ellos
// (`advertencia`).
const CANALES: Record<GrupoDelDirectorio, Canal> = {
  propietario: {
    titulo: 'Dirección', etiqueta: 'Última instancia y quejas sobre los Técnicos'
  },
  tecnicos: {
    titulo: PLURAL_DEL_ROL['Técnico'], etiqueta: 'Soporte técnico y quejas sobre el Anfitrión'
  },
  anfitrion: {
    titulo: 'Anfitrión', enTodasLasCasas: PLURAL_DEL_ROL['Anfitrión'], etiqueta: 'Comicios de la casa y quejas sobre los Gestores'
  },
  gestores: {
    titulo: PLURAL_DEL_ROL['Gestor'], etiqueta: 'Cotejo de cuentas y dudas de la casa'
  },
  participantes: {
    titulo: PLURAL_DEL_ROL['Participante'], etiqueta: 'Entre miembros de la casa'
  }
};

// Lo que el correo no debe hacer mientras un comicio de la casa se publica o se
// vota: el duelo se sirve sin firmas y la lista no se publica hasta el cierre,
// para que nadie escoja favorito de antemano ni se concierte el voto.
const ADVERTENCIA_ENTRE_PARTICIPANTES = 'Mientras un comicio de la casa se publica o se vota, el servicio te pide que no cuentes qué contribución firmaste ni pidas el voto. El duelo se sirve sin firmas para que la primera lectura no dependa de quién escribe.';

// Rol del censo que corresponde a cada pestaña del directorio: el inverso de
// `GRUPO_DEL_ROL`, que lo escribe una vez.
const ROL_DEL_GRUPO = Object.fromEntries(Object.entries(GRUPO_DEL_ROL).map(([rol, grupo]) => [grupo, rol])) as
  Readonly<Record<GrupoDelDirectorio, Rol>>;

// El directorio no lista a quien mira: si es la única persona de su grupo, la
// pestaña le dice que es ella, y no que no hay nadie. Los grupos de la casa
// abarcan todos sus comicios: la conversación se guarda en ella.
const SOLO_TU: Record<GrupoDelDirectorio, string> = {
  propietario: 'La Dirección del servicio eres tú',
  tecnicos: 'El único Técnico del servicio eres tú',
  anfitrion: 'El Anfitrión de esta casa eres tú',
  gestores: 'El único Gestor de esta casa eres tú',
  participantes: 'El único Participante de la casa eres tú'
};

// El buscador sale si su lista lo pide (más de una persona, algún mensaje) o si
// hay una consulta escrita, para no filtrar con el campo oculto. La consulta
// pasa de una lista a otra (de un grupo al siguiente, de recibidos a enviados).
// Si la consulta se vacía con la cruz en una lista que no lo necesita, el
// buscador sigue hasta cambiar de lista: si se fuera, se llevaría el foco que
// la cruz devuelve al campo, y el foco caería al cuerpo.
//
// `escrita` se lee siempre, también donde el buscador hace falta: una señal
// enlazada solo ve los cambios de lista cuando se la lee, y si no se leyera en
// el grupo de al lado, no se reiniciaría al volver al anterior.
function conBuscador<T>(lista: () => T, haceFalta: () => boolean, consulta: () => string) {
  const escrita = linkedSignal<{ lista: T; hay: boolean }, boolean>({
    source: () => ({ lista: lista(), hay: !!consulta() }),
    computation: ({ lista, hay }, previo) => hay || (!!previo && previo.source.lista === lista && previo.value)
  });
  return computed(() => {
    const seEscribio = escrita();
    return haceFalta() || seEscribio;
  });
}

// Correspondencia interna: una pantalla para todos los roles, con el mismo
// guardián. Solo cambia el alcance del directorio y del buzón: el personal del
// servicio escribe a los responsables de todas las casas; los demás, en la suya
// y al servicio.
//
// Tres vistas: el buzón, por donde se entra; el directorio, por grupos; y, a
// quien lee la casa, sus avisos (`TablonDeAvisosComponent`). Qué fragmento abre
// cada una lo dice `vistas-de-comunicacion.ts`, que la ruta lee también para el
// título de la pestaña.
@Component({
  selector: 'app-comunicacion',
  imports: [BotonDirective, ChapaDirective, EncabezadoComponent, FichaDirective, AvisoComponent, DatePipe, RouterLink, RedaccionComponent, PieComponent, IconoComponent, PestanasComponent, PestanaDirective, BuscadorComponent, MarcadoComponent, CopiarComponent, CarrilDirective, TablonDeAvisosComponent],
  template: `
    <div class="pantalla">
      <main class="cuerpo-pantalla">
        <app-encabezado [miga]="{ rotulo: miga() }" titulo="Comunicación" [vista]="vistaDicha()" />

        <app-pestanas etiqueta="Comunicación" forma="raya" class="mt-6 mb-8">
          <a zvPestana routerLink="." data-vista="buzon" [attr.aria-current]="vista() === 'buzon' ? 'page' : null">
            {{ rotulos.buzon }}
            @if (nuevos()) {
              <span zvChapa="nuevo" class="ml-2">{{ nuevos() }}<span class="sr-only">{{ nuevos() === 1 ? ' nuevo' : ' nuevos' }}</span></span>
            }
          </a>
          <!-- El directorio recuerda el grupo elegido. -->
          <a zvPestana routerLink="." [fragment]="grupo()" data-vista="directorio" [attr.aria-current]="vista() === 'directorio' ? 'page' : null">{{ rotulos.directorio }}</a>
          <!-- El tablón, a quien lee la casa: lo que su Anfitrión dice a
               todos. Con los que aún no ha leído, como el buzón. -->
          @if (servicio.leeLaCasa()) {
            <a zvPestana routerLink="." fragment="avisos" data-vista="avisos" [attr.aria-current]="vista() === 'avisos' ? 'page' : null">
              {{ rotulos.avisos }}
              @if (avisosNuevos()) {
                <span zvChapa="nuevo" class="ml-2">{{ avisosNuevos() }}<span class="sr-only">{{ avisosNuevos() === 1 ? ' nuevo' : ' nuevos' }}</span></span>
              }
            </a>
          }
        </app-pestanas>

        <!-- Lo que se dejó a medias para alguien a quien ya no se puede
             escribir: ni el buzón ni el directorio lo abren. Se enseña para
             copiarlo, como lo escrito sin firmar en la sala de publicación. -->
        @for (m of servicio.mensajesSinDestino(); track $index) {
          <section data-mensaje-sin-destino [attr.aria-labelledby]="'sin-destino-' + $index" class="mb-10 filete max-w-lectura">
            <h2 [id]="'sin-destino-' + $index" class="text-titulo-4 text-texto">Tu mensaje a {{ lectorDe(m.para) }} quedó sin enviar</h2>
            <p class="mt-2 text-pequeno text-texto">Lo dejaste a medias, y ya no se puede enviar. Aquí lo tienes para copiarlo.</p>
            <blockquote class="mt-4 text-pequeno text-texto-suave whitespace-pre-line wrap-anywhere">{{ m.texto }}</blockquote>
            <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
              <app-copiar [texto]="m.texto" rotulo="Copiar el texto" hecho="Texto copiado." />
              <button type="button" data-no-imprimir (click)="servicio.descartarMensaje(m); enfocar('h1')" class="enlace diana text-pequeno font-semibold text-texto">Descartarlo</button>
            </div>
          </section>
        }

        @if (vista() === 'buzon') {
          <section aria-labelledby="titulo-buzon" data-buzon>
            <h2 id="titulo-buzon" class="sr-only">Buzón</h2>
            <div class="mb-5">
              <!-- La fila es el contenedor de sus pestañas («pestana»,
                   styles.css): la que no cabe ni sola se parte en su ancho. -->
              <div role="group" aria-label="Qué mensajes ver" class="@container flex flex-wrap gap-1">
                <button type="button" class="pestana gap-1" (click)="verLista('recibidos')" [attr.aria-pressed]="!conversacionAbierta() && buzon() === 'recibidos'">
                  Recibidos <span class="tabular-nums">{{ recibidos().length }}</span>@if (nuevos()) {<span class="sr-only">, {{ nuevos() === 1 ? 'uno nuevo' : nuevos() + ' nuevos' }}</span>}
                </button>
                <button type="button" class="pestana gap-1" (click)="verLista('enviados')" [attr.aria-pressed]="!conversacionAbierta() && buzon() === 'enviados'">
                  Enviados <span class="tabular-nums">{{ enviados().length }}</span>
                </button>
              </div>
              <!-- La frase va debajo, como el título en el directorio: a su
                   lado, la casilla sin recuadro se leería como su principio.
                   Con una conversación abierta, ninguna de las dos listas queda
                   pulsada: la frase dice con quién es, y «Ver el buzón entero»
                   vuelve a la que se dejó. -->
              @if (conversacionAbierta(); as abierta) {
                <div data-conversacion class="mt-3">
                  <p class="max-w-lectura text-pequeno text-texto-suave wrap-anywhere">Tu conversación con <span class="font-semibold text-texto">{{ lectorDe(abierta.con) }}</span>, en {{ abierta.organizacion }}: lo que os habéis escrito, de lo más antiguo a lo más reciente.</p>
                  <button type="button" data-no-imprimir (click)="verLista(buzon())" class="enlace-suave diana mt-1 text-pequeno font-medium">Ver el buzón entero</button>
                </div>
              } @else {
                <p class="mt-3 text-pequeno text-texto-suave wrap-anywhere">
                  @if (buzon() === 'recibidos') {
                    Mensajes dirigidos a {{ lectorDe(servicio.miNombre()) }} {{ alcanceBuzon() }}.
                  } @else {
                    Mensajes que has enviado {{ alcanceBuzon() }}.
                  }
                </p>
              }
            </div>

            <!-- La conversación se lee entera: sin buscador. Lo buscado se
                 queda para cuando se vuelve a la lista. -->
            @if (buscadorDelBuzon() && !conversacionAbierta()) {
              <app-buscador class="mb-6 max-w-lectura" idCampo="buscar-mensajes" [rotulo]="buzonDelServicio() ? 'Buscar en este buzón por persona, texto u organización' : 'Buscar en este buzón por persona, texto o canal'"
                [(consulta)]="consultaBuzon" [resultado]="resultadoBuzon()" [estorbo]="estorboBuzon()"
                [otraParte]="otroBuzon()" (aOtraParte)="buscarEnElOtroBuzon()" />
            }

            @if (mensajesVisibles().length > 0) {
              <!-- Un libro (styles.css), y no una tarjeta por mensaje. -->
              <ul role="list" class="max-w-lectura libro filas-separadas">
                @for (mensaje of mensajesVisibles(); track mensaje.id) {
                  <li data-mensaje class="py-4">
                    <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <p class="min-w-0 text-pequeno font-semibold text-texto">
                        @if (recibido(mensaje)) {
                          <app-marcado [texto]="mensaje.de" [terminos]="terminosALaVista()" />
                          @if (esNuevo(mensaje)) { <span class="aparte">&ngsp;</span><span data-nuevo zvChapa="nuevo" class="align-middle">Nuevo</span> }
                        } @else {
                          Para <app-marcado [texto]="mensaje.para" [terminos]="terminosALaVista()" />
                        }
                      </p>
                      <p class="flex flex-wrap items-baseline gap-x-3 text-micro text-texto-suave">
                        <span class="font-semibold">{{ buzonDelServicio() ? mensaje.organizacion : canalCorto(mensaje.grupo) }}</span>
                        <time data-cuando [attr.datetime]="iso(mensaje.enviado)" [title]="mensaje.enviado | date:'dd/MM/yyyy HH:mm:ss'" class="tabular-nums">{{ cuando(mensaje.enviado) }}</time>
                      </p>
                    </div>
                    <!-- Lo que contesta, como lo cita el redactor: suelta, una
                         respuesta breve no dice a qué responde, y su pregunta
                         queda en la otra lista. -->
                    @if (citaDe(mensaje); as original) {
                      <figure data-en-respuesta class="mt-1.5 pl-3 border-l-2 border-borde-control">
                        <figcaption class="text-micro font-semibold text-texto-suave">En respuesta a</figcaption>
                        <blockquote class="mt-0.5 max-w-lectura text-micro text-texto-suave italic line-clamp-3 whitespace-pre-wrap" [title]="original.cuerpo">{{ original.cuerpo }}</blockquote>
                      </figure>
                    }
                    <!-- Cada texto, al ancho de lectura de su letra: el de la
                         lista se mide con la del cuerpo. -->
                    <p class="mt-1.5 max-w-lectura text-pequeno text-texto whitespace-pre-wrap"><app-marcado [texto]="mensaje.cuerpo" [terminos]="terminosALaVista()" /></p>
                    <!-- Lo que el aviso flotante dijo y se llevó: si quien mira
                         lo contestó, y cuándo; y si dejó la respuesta a
                         medias. -->
                    @if (recibido(mensaje)) {
                      @if (respondidoEl(mensaje); as cuandoRespondio) {
                        <p data-respondido class="mt-2 text-micro text-texto-suave">Le respondiste {{ cuandoEnFrase(cuandoRespondio) }}.</p>
                      }
                      @if (conBorrador(mensaje.de, mensaje.casa)) {
                        <p data-borrador [id]="'borrador-' + mensaje.id" class="mt-2"><span zvChapa="pendiente">Respuesta sin enviar</span></p>
                      }
                    }
                    @if (recibido(mensaje) && !respondible(mensaje) && mensaje.de !== IDENTIDAD_OLVIDADA) {
                      <p data-sin-destino class="mt-2 text-pequeno text-texto-suave">Ya no es Técnico, así que no puedes responder a este mensaje.</p>
                    }
                    @if (respondible(mensaje) || enLaConversacion(mensaje) > 1) {
                      <div data-no-imprimir class="mt-2 flex flex-wrap items-center gap-x-6 gap-y-1">
                        @if (respondible(mensaje)) {
                          <button type="button" (click)="abrirRedaccion(mensaje.de, mensaje.casa, mensaje)" [attr.aria-describedby]="conBorrador(mensaje.de, mensaje.casa) ? 'borrador-' + mensaje.id : null" [attr.aria-label]="'Responder a ' + lectorDe(mensaje.de)"
                            class="enlace-suave diana inline-flex items-center gap-2 text-pequeno font-medium">
                            Responder
                            <app-icono nombre="flecha-derecha" [tamano]="16" clase="flecha" />
                          </button>
                        }
                        @if (enLaConversacion(mensaje) > 1) {
                          <button type="button" data-ver-conversacion (click)="abrirConversacion(mensaje)" [attr.aria-label]="'Ver la conversación con ' + lectorDe(interlocutor(mensaje))"
                            class="enlace-suave diana inline-flex items-center text-pequeno font-medium">Ver la conversación</button>
                        }
                      </div>
                    }
                  </li>
                }
              </ul>
            } @else {
              <div [attr.data-buzon-vacio]="mensajesBuzon().length ? null : ''" class="max-w-lectura libro py-5 text-center">
                <p class="text-pequeno text-texto-suave italic">
                  @if (mensajesBuzon().length) {
                    {{ noSaleEnElBuzon() }}
                  } @else {
                    {{ buzon() === 'recibidos' ? 'Aún no hay mensajes recibidos.' : 'Aún no hay mensajes enviados.' }}
                  }
                </p>
                @if (!mensajesBuzon().length) {
                  <a routerLink="." [fragment]="paraEscribir()" data-no-imprimir class="enlace diana mt-2 inline-block text-pequeno font-semibold">{{ escribir() }}</a>
                }
              </div>
            }
          </section>
        } @else if (vista() === 'avisos') {
          <app-tablon-de-avisos (publicado)="aviso.di($event)" />
        } @else {
          <!-- El directorio, por grupos. Cada grupo es un enlace con su
               fragmento, para que la ayuda pueda enlazarlo. -->
          <section aria-labelledby="titulo-grupo" data-directorio>
            <app-pestanas etiqueta="Destinatarios" class="mb-6">
              @for (g of grupos(); track g.id) {
                <a zvPestana routerLink="." [fragment]="g.id" [attr.aria-current]="actual(g.id)">{{ g.titulo }}</a>
              }
            </app-pestanas>

            <div class="mb-5">
              <h2 id="titulo-grupo" class="text-titulo-3 text-texto">{{ canal().titulo }}</h2>
              <p class="mt-0.5 text-pequeno text-texto-suave">{{ canal().etiqueta }}</p>
            </div>

            @if (buscadorDelDirectorio()) {
              <app-buscador class="mb-6 max-w-lectura" idCampo="buscar-personas" [rotulo]="buzonDelServicio() ? 'Buscar en el directorio por nombre, vínculo u organización' : 'Buscar en el directorio por nombre o vínculo'"
                rotuloLimpiar="Limpiar búsqueda de personas" [(consulta)]="consultaDirectorio" [resultado]="resultadoDirectorio()" [estorbo]="estorboDirectorio()"
                [otraParte]="otroGrupo()" (aOtraParte)="buscarEnOtroGrupo()" />
            }

            <!-- Al ancho de lectura, como su buscador, para que el sobre quede
                 cerca del nombre. Nombre e información parten renglón antes que
                 ensanchar la tabla. Sin nadie más en el grupo, no lleva sobres:
                 si desborda, se deja enfocar. -->
            <div class="marco-tabla accion-fija estrecha max-w-lectura" appCarril carrilSinBotones="Tabla del directorio">
              <table aria-labelledby="titulo-grupo">
                <thead>
                  <tr class="fila-cabecera">
                    <!-- Número de fila, no identificador: cada grupo empieza
                         por el 1. Se oculta en el teléfono por falta de sitio. -->
                    <th aria-label="Número de fila" data-pista="Número de fila" class="pista celda-cabecera text-center hidden sm:table-cell">#</th>
                    <th class="celda-cabecera">Nombre y apellidos</th>
                    <!-- En el teléfono, el vínculo va bajo el nombre para
                         evitar el desplazamiento horizontal. -->
                    <th class="celda-cabecera hidden sm:table-cell">Vínculo</th>
                    <!-- La columna solo lleva el botón, así que en papel no
                         sale, ni su cabecera. En el teléfono queda fija al
                         borde y solo muestra el sobre; el rótulo sigue en
                         texto oculto. -->
                    <th data-no-imprimir class="celda-cabecera text-center"><span class="sr-only sm:not-sr-only">Enviar mensaje</span></th>
                  </tr>
                </thead>
                <tbody class="filas-separadas">
                  <!-- La clave lleva la casa: el directorio del personal del
                       servicio abarca todas, y una persona puede estar en
                       varias. -->
                  @for (persona of personasVisibles(); track persona.organizacion + '|' + persona.nombre) {
                    <tr class="fila-cuerpo">
                      <td class="text-center hidden sm:table-cell">
                        <span zvFicha="persona">{{ persona.numero }}</span>
                      </td>
                      <!-- Al oído, la fila se llama solo por el nombre. -->
                      <td role="rowheader" [attr.aria-label]="persona.nombre" class="text-texto font-normal">
                        <app-marcado [texto]="persona.nombre" [terminos]="terminosDirectorio()" />
                        @if (buzonDelServicio() && persona.casa && persona.organizacion) {
                          <span class="block text-micro font-semibold text-texto-suave"><app-marcado [texto]="persona.organizacion" [terminos]="terminosDirectorio()" /></span>
                        }
                        @if (persona.vinculo) {
                          <span data-info-movil class="sm:hidden block text-micro text-texto-suave whitespace-normal"><app-marcado [texto]="persona.vinculo" [terminos]="terminosDirectorio()" /></span>
                        } @else if (persona.vinculoDeclarado) {
                          <span data-info-movil class="sm:hidden block text-micro text-aviso whitespace-normal">declara: <app-marcado [texto]="persona.vinculoDeclarado" [terminos]="terminosDirectorio()" /></span>
                        }
                        <!-- El alta que aún no se ha activado, con la chapa de
                             Verificación: quien coteja le escribe para
                             resolver su caso. -->
                        @if (persona.alta; as alta) {
                          <span data-alta class="block mt-1"><span [zvChapa]="alta.chapa">{{ alta.rotulo }}</span></span>
                        }
                        <!-- Lo escrito se queda en su fila cuando el aviso
                             flotante se va; y lo que quedó a medias, también. -->
                        @if (escritoA(persona); as cuandoEscribio) {
                          <span data-escrito class="block mt-1 text-micro text-texto-suave whitespace-normal">Le escribiste {{ cuandoEnFrase(cuandoEscribio) }}</span>
                        }
                        @if (conBorrador(persona.nombre, persona.casa)) {
                          <span data-borrador [id]="'borrador-' + persona.numero" class="block mt-1"><span zvChapa="pendiente">Mensaje sin enviar</span></span>
                        }
                      </td>
                      <td class="text-texto-suave hidden sm:table-cell">
                        @if (persona.vinculo || !persona.vinculoDeclarado) {
                          <app-marcado [texto]="persona.vinculo" [terminos]="terminosDirectorio()" />
                        } @else {
                          <span class="text-aviso text-micro">declara: <app-marcado [texto]="persona.vinculoDeclarado" [terminos]="terminosDirectorio()" /></span>
                        }
                      </td>
                      <td data-no-imprimir class="text-center">
                        <!-- Al personal del servicio, con su casa: una misma
                             persona puede llevar dos. -->
                        <button type="button" zvBoton="sutil" [tamano]="36" [attr.data-escribir]="(persona.casa ?? '') + '|' + persona.nombre" [attr.aria-label]="'Escribir a ' + lectorDe(persona.nombre) + (buzonDelServicio() && persona.casa ? ', de ' + persona.organizacion : '')" [attr.aria-describedby]="conBorrador(persona.nombre, persona.casa) ? 'borrador-' + persona.numero : null" (click)="abrirRedaccion(persona.nombre, persona.casa)" class="max-sm:boton-signo">
                          <app-icono nombre="sobre-nuevo" [tamano]="20" />
                          <span class="hidden sm:inline">Escribir</span>
                        </button>
                      </td>
                    </tr>
                  } @empty {
                    <tr>
                      <td colspan="4" data-sin-filas><p class="ancho-del-carril">{{ contactos().length ? noSaleEnElGrupo() : vacio() }}</p>
                        @if (!contactos().length && suplente(); as s) {
                          @if (s.enlace) {
                            <p class="ancho-del-carril mt-2 not-italic"><a [routerLink]="s.ruta" [fragment]="s.fragmento" class="enlace diana inline-block font-semibold">{{ s.enlace }}</a></p>
                          }
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        }
      </main>

      @if (destinatario(); as nombre) {
        <app-redaccion #redaccion [destinatario]="nombre" [lector]="lectorDe(nombre)" [advertencia]="advertencia()" [remitente]="servicio.miNombre()" [rotuloDelCanal]="etiquetaDelCanal(canalAbierto())" [errorAlEnviar]="errorAlEnviar()" [intentoFallido]="fallosAlEnviar()" [borrador]="borradorAbierto()" [enRespuestaA]="citado()" (enviado)="enviar($event) && redaccion.cerrarTrasEnviar()" (escribe)="guardarMientrasSeEscribe($event)" (cerrado)="cerrarRedaccion($event)"></app-redaccion>
      }

      <app-aviso [texto]="aviso.texto()" />

      <app-pie />
    </div>
  `
})
export class ComunicacionComponent {
  servicio = inject(PolivozService);
  private ruta = inject(ActivatedRoute);
  private enrutador = inject(Router);
  protected readonly enfocar = enfocador();
  // Abierto por `?para=`, el redactor no tiene botón al que devolver el foco.
  private abiertoPorEnlace = false;

  private fragmento = toSignal(this.ruta.fragment);
  // Sin fragmento, la pestaña inicial es la primera instancia de quien mira,
  // como en el Centro de ayuda; la del Participante, quien coteja en su casa.
  // Cuenta quién es en la casa (`rolPropio`), no por qué puerta entró.
  private static readonly PARTIDA: Readonly<Record<Exclude<Rol, 'Participante'>, GrupoDelDirectorio>> = {
    'Gestor': 'anfitrion',
    'Anfitrión': 'tecnicos',
    'Técnico': 'propietario',
    'Propietario': 'tecnicos'
  };
  // La pestaña inicial, si no hay Técnicos en el servicio: el Anfitrión empieza
  // por la Dirección, que los nombra, y la Dirección, por los Anfitriones.
  readonly partida = computed<GrupoDelDirectorio>(() => {
    const rol = this.servicio.rolPropio();
    if (rol === null || rol === 'Participante') return this.servicio.quienCoteja().grupo;
    const grupo = ComunicacionComponent.PARTIDA[rol];
    if (grupo !== 'tecnicos' || this.servicio.hayRolDelServicio('Técnico')) return grupo;
    return rol === 'Propietario' ? 'anfitrion' : 'propietario';
  });
  // El grupo del directorio: el del fragmento o, si no hay, el último elegido o
  // el inicial.
  grupo = linkedSignal<{ f: string | null | undefined; partida: GrupoDelDirectorio }, GrupoDelDirectorio>({
    source: () => ({ f: this.fragmento(), partida: this.partida() }),
    computation: ({ f, partida }, previo) => esGrupo(f) ? f : previo?.value ?? partida
  });

  // La vista: los avisos o el directorio, si los pide la URL; si no, el buzón.
  vista = computed(() => vistaDeComunicacion(this.fragmento()));
  readonly rotulos = ROTULO_DE_LA_VISTA;

  // Los grupos, en el orden de la cadena de confianza, de arriba abajo.
  readonly grupos = computed(() => GRUPOS_DEL_DIRECTORIO.map(id => ({ id, titulo: this.tituloDe(id) })));

  // El nombre de cada grupo, dicho igual en su pestaña, su título y el canal de
  // sus mensajes. Desde una casa se escribe al Anfitrión, que es uno; solo el
  // personal del servicio, que escribe a todas, tiene Anfitriones.
  tituloDe(grupo: GrupoDelDirectorio): string {
    const c = CANALES[grupo];
    return (this.buzonDelServicio() && c.enTodasLasCasas) || c.titulo;
  }

  // La miga: la casa, o el servicio para quien no está en ninguna.
  miga = computed(() => this.esDireccion() || (this.buzonDelServicio() && !this.servicio.conectada())
    ? ROTULO_DEL_SERVICIO : this.servicio.nombreDeLaCasa());

  // El directorio y el buzón de la Dirección abarcan todas las casas, y ella
  // recibe el censo de todas.
  esDireccion = computed(() => this.servicio.miRol() === 'Propietario');

  // Roles cuyo buzón abarca varias casas: la Dirección, que recibe de todas, y
  // el Técnico, que las atiende. Los dos escriben a los responsables de todas
  // (`censoDelServicio`), y a quien solo participa no le escriben primero
  // (`sinIniciar`).
  buzonDelServicio = computed(() => esDelServicio(this.servicio.miRol()));

  alcanceBuzon = computed(() => this.buzonDelServicio()
    ? 'en todas las organizaciones del servicio'
    : `en ${this.servicio.nombreDeLaCasa()}`);

  // Por qué no hay nadie en esta pestaña:
  //   - la suple otro grupo (`suplente`);
  //   - quien mira es el único de su grupo, y se vería a sí mismo, también si
  //     entra por la puerta del Participante (`rolPropio`);
  //   - no lo ejerce nadie en la casa o, para el personal, en ninguna.
  vacio = computed(() => {
    const v = this.grupo();
    const suplente = this.suplente();
    if (suplente) return suplente.texto;
    if (v === 'propietario' ? this.esDireccion() : ROL_DEL_GRUPO[v] === this.servicio.rolPropio()) {
      return `${SOLO_TU[v]}: lo que se le escribe llega a tu buzón de recibidos.`;
    }
    return this.buzonDelServicio() ? 'No hay personas con este rol en ninguna casa del servicio.' : 'No hay personas con este rol en la casa.';
  });
  // En una casa sin ningún Gestor, la pestaña dice que coteja su Anfitrión y
  // lleva a él o, si es quien mira, a nombrar uno cuando su sesión puede
  // (`hayAQuienNombrarGestor`). Uno que aún no coteja sigue en la pestaña.
  readonly sinGestor = computed(() => {
    if (this.grupo() !== 'gestores' || this.buzonDelServicio() || !this.servicio.conectada()
        || this.servicio.reparteDeLaCasa().gestores > 0) return null;
    return this.servicio.rolPropio() === 'Anfitrión'
      ? { texto: 'Esta casa no tiene Gestor: las altas las cotejas tú.',
          enlace: this.servicio.hayAQuienNombrarGestor() ? NOMBRAR_UN_GESTOR.texto : '', ruta: NOMBRAR_UN_GESTOR.ruta, fragmento: undefined }
      : { texto: 'Esta casa no tiene Gestor: las altas las coteja su Anfitrión.', enlace: escribirA('anfitrion'), ruta: '.', fragmento: 'anfitrion' };
  });

  // Sin ningún Técnico en el servicio, su pestaña lo dice y lleva a la
  // Dirección, que los nombra; a la Dirección la lleva a nombrar uno.
  readonly sinTecnico = computed(() => {
    if (this.grupo() !== 'tecnicos' || this.servicio.hayRolDelServicio('Técnico')) return null;
    return this.esDireccion()
      ? { texto: 'El servicio no tiene ningún Técnico: los nombras tú.', enlace: 'Nombrar un Técnico', ruta: '/permisos', fragmento: undefined }
      : { texto: 'El servicio no tiene ningún Técnico: los nombra la Dirección.',
          enlace: escribirA('propietario'), ruta: '.', fragmento: 'propietario' };
  });
  // Sin cotejo, en la casa se escribe a quien coteja (`escribeSinCotejo`): la
  // pestaña de los Participantes lo dice y lleva a su grupo.
  readonly sinCotejo = computed(() => {
    if (this.grupo() !== 'participantes' || !this.servicio.escribeSinCotejo()) return null;
    const grupo = this.servicio.quienMeCoteja().grupo;
    return { texto: `Mientras ${SIN_COTEJO}`,
             enlace: escribirA(grupo), ruta: '.', fragmento: grupo };
  });
  // El personal del servicio no abre conversación con quien solo participa
  // (`sin-iniciar`): le contesta desde el buzón. La pestaña lo dice y lleva a
  // los responsables de las casas.
  readonly sinIniciar = computed(() => {
    if (this.grupo() !== 'participantes' || !this.buzonDelServicio()) return null;
    return { texto: 'El personal del servicio no abre conversación con los Participantes: les contesta cuando le escriben, desde el buzón. A una casa se le escribe a través de sus responsables.',
             enlace: escribirA('anfitrion', true), ruta: '.', fragmento: 'anfitrion' };
  });
  // Quien suple al grupo vacío de la pestaña, si lo hay.
  readonly suplente = computed(() => this.sinGestor() ?? this.sinTecnico() ?? this.sinCotejo() ?? this.sinIniciar());

  // El directorio, por rol: cada pestaña lista a las personas que ejercen ese
  // rol. El de los demás grupos se mira cuando una búsqueda no da nada en este,
  // para decir en cuál sale (`otroGrupo`).
  contactos = computed(() => this.contactosDe(this.grupo()));
  // Cada fila, con la casa en que se guardaría la conversación con ella; sin
  // casa, la de quien escribe o, entre el personal, el servicio.
  private contactosDe(v: GrupoDelDirectorio): Contacto[] {
    // Nadie se escribe a sí mismo: la Dirección no aparece en su pestaña.
    if (v === 'propietario') {
      return this.esDireccion() ? []
        : [{ nombre: DIRECCION_SERVICIO, vinculo: 'Propietario del servicio', organizacion: '' }];
    }
    // El Técnico atiende a todas las casas, no solo a la suya, así que se toma
    // del censo del servicio. Va sin casa ni organización, como la Dirección:
    // la conversación queda en la casa de quien escribe, y el Técnico la lee en
    // su buzón, que abarca todas las casas (`mensajesDelServicio`), sin
    // visitarla.
    if (v === 'tecnicos' && !this.esDireccion()) {
      return this.servicio.censoDelServicio()
        .filter(u => u.nombre !== this.servicio.miNombre() && u.cuenta.rol === 'Técnico')
        .map(u => ({ nombre: u.nombre, vinculo: u.vinculo, organizacion: '' }));
    }
    // Al personal del servicio, su pestaña le dice por qué (`sinIniciar`).
    if (v === 'participantes' && this.buzonDelServicio()) return [];
    // A los responsables de cada casa, su Anfitrión y sus Gestores, el personal
    // les escribe en todas, también el Técnico sin visita: la conversación se
    // guarda en la casa de cada cual. La Dirección recibe el censo entero; el
    // Técnico, solo los responsables (`censoDelServicio`).
    const rol = ROL_DEL_GRUPO[v];
    if (this.buzonDelServicio()) {
      return this.servicio.censoDelServicio()
        .filter(u => u.nombre !== this.servicio.miNombre() && u.cuenta.rol === rol)
        .map(u => ({ nombre: u.nombre, vinculo: u.vinculo, organizacion: u.organizacion, casa: u.casa }));
    }
    // Sin casa conectada no hay censo que listar.
    if (!this.servicio.conectada()) return [];
    // Gestores y Anfitrión lo son de la casa, no del comicio, y se listan aunque
    // el comicio sea restringido. La conversación se guarda en la casa y se lee
    // desde cualquiera de sus comicios.
    if (v === 'gestores' || v === 'anfitrion') {
      return this.servicio.censoDeLaCasa()
        .filter(u => u.nombre !== this.servicio.miNombre() && u.cuenta.rol === rol)
        .map(u => ({ nombre: u.nombre, vinculo: u.vinculo, organizacion: '', casa: this.servicio.casaActiva() }));
    }
    // Sin cotejo, a los Participantes solo se les contesta (`sinCotejo`).
    if (this.servicio.escribeSinCotejo()) return [];
    // Los de la casa, no los del comicio por el que se entra, y a quien coteja,
    // también las altas sin activar (`participantesDeLaCasa`): les escribe para
    // resolver su caso.
    return this.servicio.participantesDeLaCasa().map(u => ({
      nombre: u.nombre, vinculo: u.vinculo, organizacion: '', casa: this.servicio.casaActiva(),
      ...(u.vinculoDeclarado && !u.vinculo ? { vinculoDeclarado: u.vinculoDeclarado } : {}),
      ...(u.estado && u.estado !== 'VERIFICADA' ? { alta: CHAPA_DE_CUENTA[u.estado] } : {})
    }));
  }

  // Con «atrás», «adelante» o al recargar, la lista del buzón y las dos
  // búsquedas vuelven como se dejaron (`Historial`).
  private readonly dejado = inject(Historial).retratarse(
    () => ({ directorio: this.consultaDirectorio(), buzon: this.consultaBuzon(), lista: this.buzon() }), inject(DestroyRef));
  consultaDirectorio = signal(delRetrato(this.dejado, 'directorio', esBusqueda) ?? '');
  resultadoDirectorio = computed(() => {
    const n = this.contactos().length;
    return `${conSuVerbo(this.personasVisibles().length, 'Se ve', 'Se ven')} de ${unidad(n, 'persona', 'personas')} en ${this.canal().titulo}.`;
  });
  terminosDirectorio = computed(() => terminosDe(this.consultaDirectorio()), { equal: mismosTerminos });
  personasVisibles = computed(() => {
    const terminos = this.terminosDirectorio();
    // Al filtrar, cada persona conserva su número y su casa; la consulta no
    // amplía el alcance.
    return this.contactos().map((persona, i) => ({ ...persona, numero: i + 1 }))
      .filter(persona => this.esDeLaConsulta(terminos, persona));
  });
  private esDeLaConsulta(terminos: readonly string[], persona: Contacto) {
    return coincide(terminos, [persona.nombre, persona.vinculo, persona.vinculoDeclarado ?? '', persona.organizacion]);
  }
  estorboDirectorio = computed(() => estorbo(this.contactos(), this.terminosDirectorio(), (t, p) => this.esDeLaConsulta(t, p)));
  // Una búsqueda sin resultados en el grupo abierto dice que se buscó en él. Si
  // los hay en otro, el buscador lo dice y lleva allí con la misma consulta: al
  // grupo que más personas da y, si empatan, al primero en la cadena de
  // confianza.
  readonly noSaleEnElGrupo = computed(() => noSale(this.consultaDirectorio(), 'en ' + this.canal().titulo));
  readonly otroGrupo = computed((): (OtraParte & { grupo: GrupoDelDirectorio }) | null => {
    const terminos = this.terminosDirectorio();
    if (!terminos.length || this.personasVisibles().length) return null;
    let otro: { grupo: GrupoDelDirectorio; n: number } | null = null;
    for (const grupo of GRUPOS_DEL_DIRECTORIO) {
      if (grupo === this.grupo()) continue;
      const n = this.contactosDe(grupo).filter(p => this.esDeLaConsulta(terminos, p)).length;
      if (n > (otro?.n ?? 0)) otro = { grupo, n };
    }
    if (!otro) return null;
    const titulo = this.tituloDe(otro.grupo);
    return { dicho: `En ${titulo} ${saldrian(otro.n)}.`, boton: `Buscar en ${titulo}`, grupo: otro.grupo };
  });
  // Va al grupo por su fragmento, como su pestaña, con la navegación quieta
  // (`info`): la pantalla no sube y el foco sigue en el campo, como al quitar
  // una palabra.
  buscarEnOtroGrupo() {
    const otro = this.otroGrupo();
    if (otro) void this.enrutador.navigate([], { relativeTo: this.ruta, fragment: otro.grupo, info: 'quieta' });
  }
  readonly buscadorDelDirectorio = conBuscador(() => this.grupo(), () => this.contactos().length > 1, () => this.consultaDirectorio());

  // Cada mensaje conserva su casa, para saber en cuál se responde. Un miembro
  // lee el correo de toda la suya, esté en el comicio que esté.
  private universo = computed(() => this.buzonDelServicio()
    ? this.servicio.mensajesDelServicio()
    : this.servicio.correoDeLaCasa().map(m => ({ ...m, organizacion: this.servicio.nombreDeLaCasa() })));

  // El mensaje que contesta cada respuesta, si está en el correo de quien mira;
  // si no, la respuesta va sin cita.
  readonly #porId = computed(() => new Map(this.universo().map(m => [m.id, m])));
  citaDe(mensaje: { respondeA?: string }) {
    return mensaje.respondeA === undefined ? null : this.#porId().get(mensaje.respondeA) ?? null;
  }

  // Lo recibido por quien mira, de los mensajes de esta pantalla.
  recibidos = computed(() => buzonDe(this.servicio.miNombre(), this.universo()));

  // Lo llegado desde la última visita. La marca se toma al entrar, y el buzón se
  // da por leído cuando se enseñan los recibidos (en el constructor): lo nuevo
  // sigue señalado mientras se está aquí.
  private readonly leidoAlEntrar = this.servicio.leidoHasta();

  // Hoy es el día de la DEMO, con el que se fecha el correo. Cambia con la
  // medianoche: se pinta con una derivada, que solo cambia con el latido.
  private readonly hoy = computed(() => new Date(this.servicio.ahora()).setHours(0, 0, 0, 0));

  // La hora de cada mensaje en formato relativo: «hoy, 16:34», «ayer, 09:12»
  // y, de antes, la fecha como la escribe la aplicación, «12/09/2026, 10:00»,
  // sin el mes abreviado. La marca exacta va en el título y en `datetime`.
  iso(ts: number): string { return new Date(ts).toISOString(); }
  cuando(ts: number): string {
    const d = new Date(ts);
    const hoy = new Date(this.hoy());
    const hora = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    const dias = Math.round((hoy.getTime() - new Date(d).setHours(0, 0, 0, 0)) / DIA_MS);
    if (dias === 0) return `hoy, ${hora}`;
    if (dias === 1) return `ayer, ${hora}`;
    const fecha = d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
    return `${fecha}, ${hora}`;
  }

  esNuevo(mensaje: Pick<MensajeServido, 'enviado' | 'escrita' | 'de'>): boolean {
    return esMensajeNuevo(mensaje, this.leidoAlEntrar, this.servicio.miNombre());
  }
  readonly nuevos = computed(() => this.recibidos().filter(m => this.esNuevo(m)).length);
  // Los avisos de la casa por leer, en su pestaña: el tablón los da por leídos
  // al enseñarlos.
  readonly avisosNuevos = computed(() => this.servicio.avisosPorLeer().length);

  constructor() {
    // Se da por leído lo que se ha enseñado: los recibidos, no el directorio.
    // Quien entra por «Escribir a…» desde la ayuda o el Inicio y se va sin
    // abrir el buzón conserva lo nuevo, en la barra y en el buzón.
    // Una conversación abierta no enseña los recibidos de los demás.
    effect(() => {
      if (this.vista() === 'buzon' && this.buzon() === 'recibidos' && !this.#enConversacion()) untracked(() => this.servicio.marcarBuzonLeido());
    });
    // `?para=` abre el redactor dirigido a esa persona si está en el grupo del
    // fragmento: así llega un alta declinada a quien la declinó, y quien
    // coteja, al alta que espera. Con `&casa=`, la de esa casa: el personal
    // escribe a todas, y alguien puede ser Anfitrión en dos. Se quita de la
    // dirección al abrirlo, para que volver aquí no lo reabra.
    const para = this.ruta.snapshot.queryParamMap.get('para');
    const deLaCasa = this.ruta.snapshot.queryParamMap.get('casa');
    if (para) {
      const fila = this.contactos().find(u => u.nombre === para && (deLaCasa === null || u.casa === deLaCasa));
      if (fila) {
        this.abrirRedaccion(fila.nombre, fila.casa);
        this.abiertoPorEnlace = this.destinatario() === fila.nombre;
      }
      void this.enrutador.navigate([], {
        relativeTo: this.ruta, queryParams: { para: null, casa: null }, queryParamsHandling: 'merge',
        fragment: this.ruta.snapshot.fragment ?? undefined, replaceUrl: true
      });
    }
  }

  enviados = computed(() => this.universo().filter(m => m.de === this.servicio.miNombre()));

  // Lo último que quien mira escribió a cada cual y cuándo contestó cada
  // mensaje: el directorio lo dice en su fila, y el buzón, bajo cada recibido.
  // El aviso flotante se va; esto se queda. A los Técnicos y a la Dirección se
  // les busca por el nombre, en cualquiera: lo que se cruza el personal no es
  // de ninguna casa.
  readonly #escrito = computed(() => {
    const porCasa = new Map<string, number>(), porNombre = new Map<string, number>(), respuestas = new Map<string, number>();
    const masTarde = (mapa: Map<string, number>, clave: string, cuando: number) => mapa.set(clave, Math.max(mapa.get(clave) ?? 0, cuando));
    for (const m of this.enviados()) {
      masTarde(porCasa, `${m.casa}|${m.para}`, m.enviado);
      masTarde(porNombre, m.para, m.enviado);
      if (m.respondeA !== undefined) masTarde(respuestas, m.respondeA, m.enviado);
    }
    return { porCasa, porNombre, respuestas };
  });
  escritoA(persona: { nombre: string; casa?: string }): number | null {
    const { porCasa, porNombre } = this.#escrito();
    return (persona.casa && this.grupo() !== 'tecnicos' ? porCasa.get(`${persona.casa}|${persona.nombre}`) : porNombre.get(persona.nombre)) ?? null;
  }
  respondidoEl(mensaje: { id: string }): number | null {
    return this.#escrito().respuestas.get(mensaje.id) ?? null;
  }
  // La hora de `cuando`, dentro de una frase: «hoy, 16:34», pero «el
  // 12/09/2026, 10:00».
  cuandoEnFrase(ts: number): string {
    const dicho = this.cuando(ts);
    return /^(hoy|ayer),/.test(dicho) ? dicho : `el ${dicho}`;
  }
  // Si a esa persona, en esa casa, le espera un mensaje a medias
  // (`borradorDeMensaje`).
  conBorrador(nombre: string, casa?: CasaId): boolean {
    return !!this.servicio.borradorDeMensaje(nombre, casa).trim();
  }

  buzon = signal<'recibidos' | 'enviados'>(
    delRetrato(this.dejado, 'lista', (v): v is 'recibidos' | 'enviados' => v === 'recibidos' || v === 'enviados') ?? 'recibidos');

  // La conversación con una persona, si se abrió desde uno de sus mensajes: lo
  // recibido de ella y lo enviado a ella, en la casa en que se guarda, de lo
  // más antiguo a lo más reciente. Salir del buzón la cierra, y se cierra sola
  // si se queda sin mensajes (tras un olvido, los de quien lo ejerció pasan a
  // la identidad olvidada).
  readonly conversacion = linkedSignal<unknown, Conversacion | null>({ source: () => this.vista(), computation: () => null });
  readonly conversacionAbierta = computed(() => {
    const c = this.conversacion();
    if (!c) return null;
    const mensajes = [...this.recibidos().filter(m => m.casa === c.casa && m.de === c.con),
      ...this.enviados().filter(m => m.casa === c.casa && m.para === c.con)].sort((a, b) => a.enviado - b.enviado);
    return mensajes.length ? { ...c, mensajes } : null;
  });
  readonly #enConversacion = computed(() => this.conversacionAbierta() !== null);
  // Cuántos mensajes tiene cada conversación de quien mira, por casa y
  // persona: bajo cada mensaje, «Ver la conversación» sale si tiene más que
  // él. Con la identidad olvidada no hay conversación: la firman todas las
  // personas que se fueron, y juntaría a varias.
  readonly #conversaciones = computed(() => {
    const cuenta = new Map<string, number>();
    const sumar = (casa: string, con: string) => {
      if (con !== IDENTIDAD_OLVIDADA) cuenta.set(`${casa}|${con}`, (cuenta.get(`${casa}|${con}`) ?? 0) + 1);
    };
    for (const m of this.recibidos()) sumar(m.casa, m.de);
    for (const m of this.enviados()) sumar(m.casa, m.para);
    return cuenta;
  });
  // Con quién es la conversación de un mensaje: quien lo escribió o, si lo
  // escribió quien mira, a quien se lo escribió.
  interlocutor(mensaje: { de: string; para: string }): string {
    return mensaje.de === this.servicio.miNombre() ? mensaje.para : mensaje.de;
  }
  // Cuántos mensajes tiene la conversación de este, o 0 con una ya abierta.
  enLaConversacion(mensaje: { de: string; para: string; casa: CasaId }): number {
    return this.#enConversacion() ? 0 : this.#conversaciones().get(`${mensaje.casa}|${this.interlocutor(mensaje)}`) ?? 0;
  }
  // Si una fila es de lo recibido: en la conversación, lo que no escribió quien
  // mira; en las listas, si se ve la de recibidos.
  recibido(mensaje: { de: string }): boolean {
    return this.#enConversacion() ? mensaje.de !== this.servicio.miNombre() : this.buzon() === 'recibidos';
  }
  // Lo recibido se contesta si la respuesta le llega a quien lo escribió: en
  // la casa del mensaje o, si un cambio de rol la ha dejado fuera de su
  // alcance, donde se le escribiría hoy (`abrirRedaccion`). No le llega a quien
  // ejerció el olvido ni a quien dejó de ser Técnico, y de este lo dice su
  // mensaje.
  respondible(mensaje: { de: string; casa: CasaId }): boolean {
    return this.recibido(mensaje) && [mensaje.casa, undefined].some(casa => this.servicio.motivoSinDestino(mensaje.de, casa) === null);
  }
  readonly IDENTIDAD_OLVIDADA = IDENTIDAD_OLVIDADA;
  // Abrirla lleva el foco a su frase, que dice con quién es; volver a una
  // lista, a su pestaña.
  abrirConversacion(mensaje: { de: string; para: string; casa: CasaId; organizacion: string }) {
    this.conversacion.set({ con: this.interlocutor(mensaje), casa: mensaje.casa, organizacion: mensaje.organizacion });
    this.enfocar('[data-conversacion] p');
  }
  verLista(lista: 'recibidos' | 'enviados') {
    const desdeLaConversacion = this.#enConversacion();
    this.conversacion.set(null);
    this.buzon.set(lista);
    if (desdeLaConversacion) this.enfocar('[data-buzon] [aria-pressed="true"]');
  }

  consultaBuzon = signal(delRetrato(this.dejado, 'buzon', esBusqueda) ?? '');
  mensajesBuzon = computed(() => this.buzon() === 'recibidos' ? this.recibidos() : this.enviados());
  readonly buscadorDelBuzon = conBuscador(() => this.buzon(), () => this.mensajesBuzon().length > 0, () => this.consultaBuzon());
  // Concuerda con el total: «1 de 1 mensaje enviado».
  nombreDelBuzon = computed(() => this.mensajesBuzon().length === 1
    ? (this.buzon() === 'recibidos' ? 'mensaje recibido' : 'mensaje enviado')
    : `mensajes ${this.buzon()}`);
  resultadoBuzon = computed(() =>
    `${conSuVerbo(this.mensajesVisibles().length, 'Se ve', 'Se ven')} de ${this.mensajesBuzon().length} ${this.nombreDelBuzon()}.`);
  // Se filtra sobre los mensajes de quien mira: la búsqueda no da acceso a
  // conversaciones ajenas ni cambia el destino de la respuesta.
  terminosBuzon = computed(() => terminosDe(this.consultaBuzon()), { equal: mismosTerminos });
  readonly terminosALaVista = computed(() => this.#enConversacion() ? SIN_TERMINOS : this.terminosBuzon());
  mensajesVisibles = computed(() => {
    const abierta = this.conversacionAbierta();
    if (abierta) return abierta.mensajes;
    const terminos = this.terminosBuzon();
    return this.mensajesBuzon().filter(mensaje => this.esDelBuzon(terminos, mensaje));
  });
  // Por lo que enseña su fila: con quién es, el texto y su grupo o, al personal
  // del servicio, su organización. El nombre de quien mira y su casa están en
  // todos los de un miembro: buscarlos daría el buzón entero.
  private esDelBuzon(terminos: readonly string[], mensaje: ReturnType<typeof this.mensajesBuzon>[number]) {
    return coincide(terminos, [this.interlocutor(mensaje), mensaje.cuerpo,
      this.buzonDelServicio() ? mensaje.organizacion : this.canalCorto(mensaje.grupo)]);
  }
  estorboBuzon = computed(() => estorbo(this.mensajesBuzon(), this.terminosBuzon(), (t, m) => this.esDelBuzon(t, m)));
  // Lo que no sale en este buzón dice en cuál se buscó; si sale en el otro, el
  // buscador lo dice y lleva allí, con lo buscado.
  readonly noSaleEnElBuzon = computed(() => noSale(this.consultaBuzon(), 'en los mensajes ' + this.buzon()));
  readonly otroBuzon = computed((): (OtraParte & { buzon: 'recibidos' | 'enviados' }) | null => {
    const terminos = this.terminosBuzon();
    if (!terminos.length || this.mensajesVisibles().length) return null;
    const buzon = this.buzon() === 'recibidos' ? 'enviados' : 'recibidos';
    const n = (buzon === 'recibidos' ? this.recibidos() : this.enviados()).filter(m => this.esDelBuzon(terminos, m)).length;
    return n ? { dicho: `En los ${buzon} ${saldrian(n)}.`, boton: `Buscar en los ${buzon}`, buzon } : null;
  });
  buscarEnElOtroBuzon() {
    const otro = this.otroBuzon();
    if (otro) this.buzon.set(otro.buzon);
  }

  canalCorto(canal: string): string {
    return esGrupo(canal) ? this.tituloDe(canal) : 'Mensaje';
  }

  destinatario = signal<string | null>(null);
  // La casa de la conversación en curso: la respuesta se guarda en ella.
  casaDelDestinatario = signal<CasaId | undefined>(undefined);
  readonly aviso = new Aviso();
  readonly errorAlEnviar = signal('');
  readonly fallosAlEnviar = signal(0);

  // El canal visible; su ficha determina el encabezado y la tabla.
  canal = computed(() => ({ ...CANALES[this.grupo()], titulo: this.tituloDe(this.grupo()) }));

  // Lo que el título añade al oído: la vista abierta y, en el directorio, el
  // grupo. El foco va al título al cambiar de cualquiera de los dos.
  readonly vistaDicha = computed(() => this.vista() === 'directorio'
    ? `${this.rotulos.directorio}, ${this.canal().titulo}` : this.rotulos[this.vista()]);
  // A quién propone escribir el buzón vacío: al grupo elegido en el directorio
  // o, si en él no hay a quién, a la primera instancia de quien mira. Con el
  // nombre que le da la ayuda.
  paraEscribir = computed<GrupoDelDirectorio>(() => this.contactos().length ? this.grupo() : this.partida());
  escribir = computed(() => escribirA(this.paraEscribir(), this.buzonDelServicio()));

  // La pestaña actual, indicada también sin depender del color.
  actual(tab: string) { return this.grupo() === tab ? 'page' : null; }

  // El mensaje al que se responde: el redactor lo muestra encima del campo,
  // porque el original queda tapado por el diálogo, y la respuesta lo lleva
  // (`respondeA`), para citarlo en el buzón.
  readonly citado = signal('');
  readonly respondeA = signal<string | undefined>(undefined);

  // El canal del mensaje: desde el directorio, el de la pestaña; al responder,
  // el del mensaje original, para que la conversación no cambie de canal.
  readonly canalAbierto = signal('');

  // Quién es alguien, dicho dentro de una frase: la Dirección lleva su
  // artículo.
  readonly lectorDe = quienLoLee;

  // La advertencia del redactor a quien escribe a un Participante, mientras
  // alguno de los comicios de la casa se publica o se vota
  // (`ADVERTENCIA_ENTRE_PARTICIPANTES`). Cuenta quién lo recibe, y no el canal
  // del mensaje: sin uno propuesto, `canalAlEnviar` da el grupo de quien lo
  // recibe. El personal del servicio no vota ni firma: no la necesita.
  readonly advertencia = computed(() => !this.buzonDelServicio()
    && this.servicio.canalAlEnviar(this.destinatario() ?? '', '', this.casaDelDestinatario()) === 'participantes'
    && this.servicio.comiciosDeLaCasa().some(c => c.fase === 'Publicación' || c.fase === 'Votación')
    ? ADVERTENCIA_ENTRE_PARTICIPANTES : '');

  etiquetaDelCanal(canal: string): string {
    return esGrupo(canal) ? `${this.tituloDe(canal)} · ${CANALES[canal].etiqueta}` : 'Mensaje';
  }

  abrirRedaccion(nombre: string, casa?: CasaId, original?: Pick<MensajeServido, 'id' | 'cuerpo' | 'grupo'>) {
    let canal = original?.grupo ?? this.grupo();
    this.errorAlEnviar.set('');
    // Al responder, si un cambio de rol ha dejado la casa del original fuera
    // del alcance de quien lo recibe, se escribe donde se escribiría desde el
    // directorio, y en el canal que guardará el servicio.
    const ANTES_ALCANZABA: readonly MotivoSinDestino[] = ['a-quien-no-lo-leeria', 'otra-casa', 'casa-inexistente'];
    const alli = casa === undefined ? null : this.servicio.motivoSinDestino(nombre, casa);
    if (alli && ANTES_ALCANZABA.includes(alli) && !this.servicio.motivoSinDestino(nombre)) casa = undefined;
    canal = this.servicio.canalAlEnviar(nombre, canal, casa);
    this.casaDelDestinatario.set(casa);
    this.citado.set(original?.cuerpo ?? '');
    this.respondeA.set(original?.id);
    this.canalAbierto.set(canal);
    this.borradorAbierto.set(this.servicio.borradorDeMensaje(nombre, casa));
    this.destinatario.set(nombre);
  }

  // El borrador guardado para este destinatario.
  readonly borradorAbierto = signal('');

  // El borrador se guarda mientras se escribe, porque salir de la ruta con el
  // redactor abierto lo retira sin emitir `close`. Y lo escrito retira el
  // motivo del último intento, que era del texto de antes, como en el tablón.
  guardarMientrasSeEscribe(texto: string) {
    this.errorAlEnviar.set('');
    const nombre = this.destinatario();
    if (nombre) this.servicio.guardarBorradorDeMensaje(nombre, texto, this.casaDelDestinatario());
  }

  // Al cerrar llega el texto restante: vacío si se envió y, si no, el borrador
  // para la próxima vez.
  cerrarRedaccion(queda = '') {
    const nombre = this.destinatario();
    this.guardarMientrasSeEscribe(queda);
    this.citado.set('');
    this.respondeA.set(undefined);
    this.destinatario.set(null);
    // Abierto por enlace, el diálogo devolvería el foco a la página entera: el
    // foco va al botón de esa persona en el directorio, como si se hubiera
    // abierto desde él.
    if (this.abiertoPorEnlace) {
      this.abiertoPorEnlace = false;
      this.enfocar(`[data-escribir="${CSS.escape(`${this.casaDelDestinatario() ?? ''}|${nombre}`)}"]`);
    }
  }

  // El motivo de un envío que el servicio no admite, con las palabras del
  // redactor. Sin `default`: un motivo nuevo no compila hasta tener su texto,
  // en vez de llegar a la pantalla con el genérico.
  private textoSinEnviar(motivo: MotivoSinEnviar | 'sin-guardar'): string {
    switch (motivo) {
      case 'sin-sesion': return 'No se ha enviado: ya no hay una sesión abierta que lo firme.';
      case 'vacio': return 'No se ha enviado: el mensaje está vacío. Escríbelo y envíalo.';
      case 'largo': return `No se ha enviado: pasa de los ${LARGO_DE_UN_MENSAJE} caracteres que admite un mensaje. Acórtalo y vuelve a enviarlo.`;
      case 'a-uno-mismo': return 'No se ha enviado: nadie se escribe a sí mismo.';
      case 'a-quien-ya-no-esta': return 'No se ha enviado: esa persona ejerció el derecho al olvido y ya no tiene buzón en la casa.';
      case 'casa-inexistente': return 'No se ha enviado: esa casa ya no está en el servicio.';
      case 'otra-casa': return 'No se ha enviado: esa conversación es de otra casa, y solo escribes en la tuya.';
      case 'a-quien-no-lo-leeria': return 'No se ha enviado: ese nombre no es de nadie de esta casa ni del servicio, y nadie lo leería.';
      case 'sin-iniciar': return 'No se ha enviado: el personal del servicio no abre conversación con quien solo participa, y solo le contesta cuando le escribe.';
      case 'sin-cotejar': return `No se ha enviado: mientras ${SIN_COTEJO}`;
      case 'sin-guardar': return noSeGuardo('enviar el mensaje', 'no seguiría enviado', 'Tu texto se conserva: si cierras, lo encontrarás al volver a escribirle.');
    }
  }

  enviar(cuerpo: string): boolean {
    const nombre = this.destinatario();
    if (!nombre) return false;
    const enviado = this.servicio.enviar(nombre, cuerpo, this.canalAbierto(), this.casaDelDestinatario(), this.respondeA());
    if (enviado !== 'ok') {
      // El fondo es inerte con el diálogo abierto, así que el error va dentro
      // del redactor, con el motivo que da el servicio.
      this.errorAlEnviar.set(enviado === 'vacio' || enviado === 'sin-guardar' ? this.textoSinEnviar(enviado)
        : `${this.textoSinEnviar(enviado)} Tu texto se conserva: si cierras, lo encontrarás al volver a escribirle.`);
      this.fallosAlEnviar.update(n => n + 1);
      return false;
    }
    this.errorAlEnviar.set('');
    this.aviso.di(`Mensaje enviado a ${quienLoLee(nombre)}.`);
    // La plantilla cierra el diálogo nativo solo al aceptarse el envío. Su
    // evento close devuelve el foco y retira después el componente.
    return true;
  }
}
