import { Component, DestroyRef, inject, computed, linkedSignal, signal } from '@angular/core';
import { Historial, delRetrato, esBusqueda, esTramo } from './ui/historial';
import { EncabezadoComponent } from './ui/encabezado.component';
import { CHAPA_DE_CUENTA, ChapaDirective } from './ui/chapa.directive';
import { FichaDirective } from './ui/ficha.directive';
import { BotonDirective } from './ui/boton.directive';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PolivozService } from '../services/polivoz.service';
import type { EstadoDelAlta } from '../services/polivoz.service';
import type { FilaDeLaCasa, GrupoDelDirectorio } from '../services/tipos';
import { GRUPO_DEL_ROL } from '../services/mensajeria';
import { LARGO_DE_UN_VINCULO, delActaDelAmbito } from '../services/comicios';
import { NOTA_DEL_MOTIVO, conLoDelActaDelAmbito, noSeGuardo, noSeHizo } from './ui/rotulos';
import type { MotivoSinCodigo } from '../services/alta';
import { enumeracion, ordenLegible } from '../services/nucleo';
import { MOTIVO_LARGO, LARGO_DE_UN_MOTIVO, conListaCongelada } from '../services/reglas';
import { enUnaLinea } from '../services/texto';
import { entraAlCotejarse } from '../services/censo';
import { limiteDe } from '../services/calendario';
import { CarrilDirective } from './ui/carril.directive';
import { PieComponent } from './ui/pie.component';
import { Aviso, AvisoComponent } from './ui/aviso.component';
import { IconoComponent } from './ui/icono.component';
import { MarcaPropiaComponent, FILA_PROPIA } from './ui/marca-propia.component';
import { coincide, estorbo, mismosTerminos, noSale, sinLosFiltros, terminosDe } from './ui/busqueda';
import { MarcadoComponent } from './ui/marcado.component';
import { BuscadorComponent } from './ui/buscador.component';
import { componiendo } from './ui/atajo';
import { enfocador } from './ui/foco';
import { recuentoPorTramos } from './ui/tramos';
import { ComoSeHaceComponent } from './ui/como-se-hace.component';
import { Impresion } from './ui/impresion';
import { MostrarMasComponent } from './ui/mostrar-mas.component';
import { ActivarCuentaComponent } from './ui/activar-cuenta.component';
import { LargoDirective } from './ui/largo.directive';
import { LargoRestanteComponent, cercaDelTope } from './ui/largo-restante.component';
import { unidad } from '../services/cifras';

// Verificación de cuentas (Gestor y Anfitrión): los tres pasos del alta, que
// explica el pie de la sala. Quien coteja no activa la cuenta: con el código,
// su titular demuestra que la controla, y cada emisión queda firmada.

// Por qué el servicio puede negarse a emitir un código. Los motivos los da el
// servicio; aquí solo se redactan, cada uno con su texto: uno nuevo no compila
// sin él.
const EXPLICACION: Record<MotivoSinCodigo, string> = {
  'sin-alcance': 'Cotejar cuentas corresponde a un Gestor o al Anfitrión de la casa.',
  'sin-activar': 'Activa antes tu cuenta con tu código: hasta entonces no consta que sea tuya, y no avalas la de nadie.',
  'propio': 'Nadie coteja su propia cuenta, tampoco tú: pídeselo a otro Gestor o a tu Anfitrión.',
  // La pantalla no ofrece este caso (la lista sale del censo), pero el
  // servicio lo rechaza si se le llama desde fuera.
  'sin-censo': 'Esa persona no figura en el censo de esta casa.',
  'ya-verificada': 'Esa cuenta ya está activada, y volver a emitirle un código la dejaría sin activar.',
  'del-servicio': 'Es del personal del servicio, que no tiene voto ni cargo en ninguna casa cliente.',
  'declinada': 'Su alta está declinada: devuélvela antes a la cola.',
  // A quien aún no tiene vínculo, emitirle el código le coteja el que declaró.
  // Si ese no vale, se le coteja antes otro.
  'vacio': 'Aún no tiene vínculo: cotéjaselo antes con «Cotejar».',
  'largo': `El vínculo que declaró pasa de ${LARGO_DE_UN_VINCULO} caracteres: cotéjale antes uno más corto con «Cotejar».`,
  'reservado': 'El vínculo que declaró se confundiría con lo que escribe el acta de un ámbito: cotéjale antes otro con «Cotejar».',
  'firma-en-la-lista': 'Con el vínculo que declaró, saldría del ámbito de un comicio en el que ya firmó: cotéjale antes otro con «Cotejar».'
};

// Si el código espera a que se coteje antes un vínculo (`EXPLICACION`).
const esperaUnVinculo = (motivo: MotivoSinCodigo | null): boolean =>
  motivo === 'vacio' || motivo === 'largo' || motivo === 'reservado' || motivo === 'firma-en-la-lista';

// Los cuatro estados de una cuenta en la cola, en su orden, cada uno con su
// recuento redactado («2 por cotejar»). La chapa es la de su fila
// (`CHAPA_DE_CUENTA`).
const RECUENTOS: { estado: EstadoDelAlta; texto: (n: number) => string }[] = [
  { estado: 'PENDIENTE', texto: n => `${n} por cotejar` },
  { estado: 'CODIGO_EMITIDO', texto: n => `${n} a la espera de activación` },
  { estado: 'RECHAZADA', texto: n => unidad(n, 'declinada', 'declinadas') },
  { estado: 'VERIFICADA', texto: n => unidad(n, 'activada', 'activadas') }
];
// Lo que añade el recuento de la búsqueda con un estado filtrado.
const SOLO: Record<EstadoDelAlta, string> = {
  PENDIENTE: 'solo las que están por cotejar',
  CODIGO_EMITIDO: 'solo las que esperan su activación',
  VERIFICADA: 'solo las activadas',
  RECHAZADA: 'solo las declinadas'
};

@Component({
  selector: 'app-verificacion',
  imports: [EncabezadoComponent, ChapaDirective, FichaDirective, BotonDirective, AvisoComponent, DatePipe, FormsModule, RouterLink, PieComponent, IconoComponent, MarcaPropiaComponent, BuscadorComponent, MarcadoComponent, ComoSeHaceComponent, CarrilDirective, MostrarMasComponent, ActivarCuentaComponent, LargoDirective, LargoRestanteComponent],
  template: `
    <div class="pantalla">
      <main class="cuerpo-pantalla">
        <app-encabezado [miga]="{ rotulo: servicio.nombreDeLaCasa() }" titulo="Verificación de cuentas" />

        <!-- Quien coteja avala la identidad de otros: antes ha de constar la
             suya. Hasta que activa su cuenta, ve esta tarjeta, que dice a quién
             acudir («quienMeCoteja»), y no los pasos que se le negarían. -->
        <app-activar-cuenta class="mt-6" proposito="aquí mismo para poder cotejar las altas"
          porQue="Sin tu código no se coteja: hasta entonces no consta que la cuenta sea tuya, y no avalas la de nadie."
          (verificada)="alVerificarse()" />

        <section aria-labelledby="cola-de-cotejo" class="mt-6">
          <h2 id="cola-de-cotejo" class="sr-only">La cola de cotejo</h2>
          <!-- El tamaño de la cola y el buscador. Cada recuento, siempre de
               la cola entera, es un botón que filtra por su estado; otra
               pulsación quita el filtro. -->
          <div data-vista class="vista">
            <div class="flex flex-wrap items-center gap-2 select-none">
              <!-- En la letra de los recuentos, con los que va en fila. Si no
                   cabe ni sola, se parte dentro de la palabra, para no salirse
                   de la página con la letra grande. -->
              @if (porCotejar() === 0 && esperandoCodigo() === 0) {
                <span zvChapa="verificada" class="chapa-hecha text-pequeno wrap-anywhere">Despejada</span>
              }
              <!-- Con el dedo, si parten renglón, a 24 px: cada chapa crece por
                   fuera hasta los 44 y no pisa la de abajo. -->
              <div role="group" aria-label="Ver solo un estado" class="flex flex-wrap items-center gap-2 dedo:gap-y-6">
                @for (r of recuentos(); track r.estado) {
                  <button type="button" [attr.data-solo]="r.estado" [zvChapa]="r.chapa" (click)="filtrar(r.estado)" [attr.aria-pressed]="filtro() === r.estado">
                    {{ r.texto }}
                  </button>
                }
              </div>
            </div>

            <!-- Buscador, porque se coteja con la persona delante y la cola está
                 ordenada por urgencia, no por nombre. -->
            <app-buscador class="max-w-formulario" idCampo="buscar-cola" rotulo="Buscar en la cola de cotejo por nombre o vínculo"
              [(consulta)]="consulta" [resultado]="resultado()" [estorbo]="estorbo()"
              [otraParte]="sinElFiltro()" (aOtraParte)="quitarElFiltro()" />
          </div>

          <div class="marco-tabla accion-fija tabla-en-fichas" appCarril>
            <table role="table" aria-labelledby="cola-de-cotejo">
              <thead role="rowgroup">
                <tr role="row" class="fila-cabecera">
                  <!-- Número de fila, no identificador: el cotejo es de la casa
                       y los identificadores, de cada comicio; aquí hay personas
                       que aún no están en ningún censo. -->
                  <th role="columnheader" aria-label="Número de fila" data-pista="Número de fila" class="pista celda-cabecera text-center">#</th>
                  <th role="columnheader" class="celda-cabecera">Nombre y apellidos</th>
                  <th role="columnheader" class="celda-cabecera">Vínculo</th>
                  <th role="columnheader" class="celda-cabecera text-center">Estado</th>
                  <!-- La columna solo lleva botones y lo que se espera, que la
                       chapa ya dice: en papel no sale, ni su cabecera. -->
                  <th role="columnheader" data-no-imprimir class="celda-cabecera text-center">Acción</th>
                </tr>
              </thead>
              <tbody role="rowgroup" class="filas-separadas">
                @for (persona of mostradas(); track persona.nombre) {
                <!-- La fila propia, marcada: nadie coteja su cuenta, y sin marca
                     la falta de botones parecería un error. -->
                <tr role="row" class="fila-cuerpo" [attr.data-fila]="persona.nombre" [attr.data-propia]="persona.nombre === servicio.miNombre() ? '' : null" [class]="persona.nombre === servicio.miNombre() ? FILA_PROPIA : ''">
                  <td role="cell" class="text-center">
                    <span zvFicha="persona" [propia]="persona.nombre === servicio.miNombre()">{{ persona.n }}</span>
                  </td>
                  <!-- A quien aún no ha activado su cuenta se le escribe desde
                       su fila: el código se entrega en mano, y lo que falta o
                       el motivo de declinarla se le cuenta. Lleva al redactor,
                       en el directorio. Bajo el nombre, en su renglón: a su
                       lado, le quitaría a la columna el ancho del nombre. Al
                       oído, la fila se llama solo por el nombre. -->
                  <td role="rowheader" [attr.aria-label]="persona.nombre" class="text-texto font-normal"><app-marcado [texto]="persona.nombre" [terminos]="terminos()" />@if (persona.nombre === servicio.miNombre()) { <app-marca-propia /> }@if (escribirle(persona); as grupo) {<span class="block"><a data-escribirle data-no-imprimir routerLink="/comunicacion" [queryParams]="{ para: persona.nombre }" [fragment]="grupo" [attr.aria-label]="'Escribir a ' + persona.nombre" class="enlace-suave diana text-pequeno font-semibold">Escribir</a></span>}</td>
                  <!-- El vínculo decide en qué comicios participa la persona:
                       mientras nadie lo coteje se muestra como declarado, en
                       otro color. Parte renglón si no cabe, para no ensanchar
                       la tabla. -->
                  <!-- Con el campo abierto, el rótulo es el suyo. -->
                  <td role="cell" [attr.data-rotulo]="editando() === persona.nombre ? null : 'Vínculo'" class="text-texto-suave">
                    @if (editando() === persona.nombre) {
                      <!-- Escape desiste desde el campo y desde sus botones. -->
                      <div class="campo-con-acto grid-cols-[12rem_auto]" (keydown.escape)="componiendo($event) || dejarDeEditar(persona.nombre)">
                        <label for="vinculo-a-cotejar" class="rotulo-campo">Vínculo</label>
                        <!-- Con otras mayúsculas o tildes, un vínculo que la casa
                             ya tiene se escribe como lo escribe la casa: lo
                             hace el servicio, y el aviso lo dice. -->
                        <input id="vinculo-a-cotejar" aria-required="true" type="text" data-paso="vinculo" [ngModel]="borrador" (ngModelChange)="borrador = $event; errorDelVinculo.set(''); aviso.calla()" [zvLargo]="LARGO_DE_UN_VINCULO" [attr.aria-label]="'Vínculo de ' + persona.nombre" (keydown.enter)="componiendo($event) || cotejar(persona.nombre)" enterkeyhint="done"
                          [attr.aria-invalid]="errorDelVinculo() ? true : null"
                          [attr.aria-describedby]="[errorDelVinculo() ? 'vinculo-a-cotejar-error' : '', cercaDelTope(borrador, LARGO_DE_UN_VINCULO) ? 'vinculo-a-cotejar-largo' : ''].join(' ').trim() || null"
                          class="entrada px-2.5 py-1.5 font-semibold">
                        @if (errorDelVinculo(); as error) {
                          <p id="vinculo-a-cotejar-error" class="error-campo">{{ error }}</p>
                        }
                        <app-largo-restante identificador="vinculo-a-cotejar-largo" [texto]="borrador" [tope]="LARGO_DE_UN_VINCULO" />
                        <span class="con-aspa">
                          <button type="button" (click)="cotejar(persona.nombre)" zvBoton [tamano]="36" aria-label="Cotejar vínculo" data-pista="Cotejar vínculo" class="boton-signo pista pista-arriba">
                            <app-icono nombre="visto" [tamano]="16" />
                          </button>
                          <button type="button" (click)="dejarDeEditar(persona.nombre)" zvBoton="sutil" [tamano]="36" aria-label="Cancelar" data-pista="Cancelar" class="boton-signo pista pista-arriba">
                            <app-icono nombre="cerrar" [tamano]="16" />
                          </button>
                        </span>
                      </div>
                    } @else if (persona.vinculo) {
                      <span data-valor><app-marcado [texto]="persona.vinculo" [terminos]="terminos()" /></span>
                      @if (puedeCotejar(persona.nombre)) {
                        <span class="aparte">&ngsp;</span><button type="button" data-paso="corregir" data-no-imprimir (click)="editar(persona.nombre, persona.vinculo)" [attr.aria-label]="'Corregir el vínculo de ' + persona.nombre" class="enlace-suave text-pequeno font-semibold">Corregir</button>
                      }
                    } @else {
                      @if (persona.vinculoDeclarado) {
                        <span data-valor class="text-aviso text-pequeno">declara: <app-marcado [texto]="persona.vinculoDeclarado" [terminos]="terminos()" /></span>
                      }
                      <span class="block">
                        <span class="text-micro font-semibold text-texto-suave">Sin cotejar</span>
                        @if (puedeCotejar(persona.nombre)) {
                          <span class="aparte">&ngsp;</span><button type="button" data-paso="cotejar" data-no-imprimir (click)="editar(persona.nombre, persona.vinculoDeclarado || '')" [attr.aria-label]="'Cotejar el vínculo de ' + persona.nombre"
                            class="enlace text-pequeno font-semibold text-acento">Cotejar</button>
                        }
                      </span>
                    }
                  </td>
                  <!-- Bajo la chapa, lo que consta y quién y cuándo, que si no
                       cabe se parte por la coma («pieza», styles.css). -->
                  <td role="cell" class="text-center select-none">
                    @let chapa = CHAPA_DE_CUENTA[persona.cuenta.estado];
                    <span [zvChapa]="chapa.chapa">{{ chapa.rotulo }}</span>
                    @switch (persona.cuenta.estado) {
                      @case ('VERIFICADA') {
                        @if (persona.cuenta.cotejadaPor) {
                          <span class="block text-micro text-texto-suave mt-1"><span class="pieza whitespace-nowrap">cotejada por {{ persona.cuenta.cotejadaPor }},</span>&ngsp;<span class="pieza whitespace-nowrap">activada el {{ persona.cuenta.activada | date:'dd/MM/yyyy' }}</span></span>
                        }
                      }
                      @case ('CODIGO_EMITIDO') {
                        <!-- El código, a quien coteja con la cuenta activada
                             («sinSecreto», en alta.ts); antes de activarla,
                             solo quién lo emitió y cuándo. -->
                        <span class="block text-pequeno text-texto-suave mt-1">@if (persona.cuenta.codigo) {<span class="pieza whitespace-nowrap">código <span class="sello font-semibold text-texto-suave select-all">{{ persona.cuenta.codigo }}</span>,</span>&ngsp;}<span class="pieza whitespace-nowrap">por {{ persona.cuenta.emitidoPor }} · {{ persona.cuenta.emitido | date:'dd/MM/yyyy' }}</span></span>
                      }
                      @case ('RECHAZADA') {
                        <span class="block text-pequeno text-texto-suave mt-1">{{ persona.cuenta.motivo }}</span>
                        <span class="block text-micro text-texto-suave">por {{ persona.cuenta.declinadaPor }} · {{ persona.cuenta.declinada | date:'dd/MM/yyyy' }}</span>
                      }
                      @default {
                        @if (persona.cuenta.codigoAnulado) {
                          <!-- Su código se anuló al agotar los intentos: lo que
                               toca es entregarle otro en mano. En la fila
                               propia, se dice a quien la lee. -->
                          @let anulado = persona.nombre === servicio.miNombre() ? 'tu código se anuló' : 'su código se anuló';
                          <span class="block text-pequeno text-texto-suave mt-1">{{ anulado }} por intentos fallidos · {{ persona.cuenta.codigoAnulado | date:'dd/MM/yyyy' }}</span>
                        }
                      }
                    }
                  </td>
                  <!-- Una cuenta activada no tiene acción: su celda va vacía,
                       sin un visto que repita la chapa, y en la ficha no ocupa
                       renglón. -->
                  <td role="cell" data-no-imprimir class="text-center whitespace-nowrap" [attr.data-solo-en-fila]="persona.cuenta.estado === 'VERIFICADA' ? '' : null">
                    <!-- Mientras se pregunta por el código, los botones dejan
                         paso a la pregunta, en la fila de debajo. -->
                    @if (confirmando() !== persona.nombre) {
                      @switch (persona.cuenta.estado) {
                        @case ('PENDIENTE') {
                          @if (declinando() === persona.nombre) {
                            <!-- Declinar se firma en un registro público y exige
                                 motivo. Escape desiste, también fuera del campo.
                                 El campo deja ver casi todo el motivo, y debajo
                                 dice su tope y lo que queda: cortado sin aviso,
                                 se firmaría a medias. -->
                            <div class="campo-con-acto grid-cols-[18rem_auto] justify-center" (keydown.escape)="componiendo($event) || dejarDeDeclinar(persona.nombre)">
                              <label for="motivo-de-declinar" class="rotulo-campo">Motivo</label>
                              <input id="motivo-de-declinar" aria-required="true" type="text" data-paso="motivo" [ngModel]="motivo" (ngModelChange)="motivo = $event; errorDelMotivo.set(''); aviso.calla()" [zvLargo]="LARGO_DE_UN_MOTIVO" [attr.aria-label]="'Motivo para declinar el alta de ' + persona.nombre" (keydown.enter)="componiendo($event) || declinar(persona.nombre)" enterkeyhint="done"
                                [attr.aria-invalid]="errorDelMotivo() ? true : null" [attr.aria-describedby]="(errorDelMotivo() ? 'motivo-de-declinar-error ' : '') + 'motivo-de-declinar-largo motivo-de-declinar-nota'"
                                class="entrada px-2.5 py-1.5 font-semibold">
                              @if (errorDelMotivo(); as error) {
                                <p id="motivo-de-declinar-error" class="error-campo">{{ error }}</p>
                              }
                              <app-largo-restante identificador="motivo-de-declinar-largo" [texto]="motivo" [tope]="LARGO_DE_UN_MOTIVO" siempre />
                              <p id="motivo-de-declinar-nota" class="nota-campo">{{ NOTA_DEL_MOTIVO }}</p>
                              <span class="con-aspa">
                                <button type="button" (click)="declinar(persona.nombre)" [attr.aria-label]="'Declinar el alta de ' + persona.nombre" zvBoton="peligro" [tamano]="36">
                                  Declinar
                                </button>
                                <button type="button" (click)="dejarDeDeclinar(persona.nombre)" zvBoton="sutil" [tamano]="36" aria-label="Cancelar" data-pista="Cancelar" class="boton-signo pista pista-arriba">
                                  <app-icono nombre="cerrar" [tamano]="16" />
                                </button>
                              </span>
                            </div>
                          } @else {
                            <div class="flex flex-wrap items-center justify-center gap-2">
                              <!-- Con la condición del servicio: el botón no
                                   aparece si el acto no es posible, ni con el
                                   vínculo a medio corregir. Sin primario, que se
                                   reserva al paso que confirma. -->
                              @let sinCodigo = servicio.motivoSinCodigo(persona.nombre);
                              @if (!sinCodigo && editando() !== persona.nombre) {
                                <button type="button" data-paso="generar" (click)="preguntar(persona.nombre)" [attr.aria-label]="'Emitir código para ' + persona.nombre" zvBoton="secundario" [tamano]="36">
                                  Emitir código
                                </button>
                              } @else if (sinCodigo === 'del-servicio') {
                                <!-- Al personal del servicio no se le emite
                                     código en ninguna casa cliente: su alta
                                     espera sin botón, y la fila dice por qué. -->
                                <span data-del-servicio class="text-pequeno font-semibold text-texto-suave">Del personal del servicio: sin código</span>
                              } @else if (esperaUnVinculo(sinCodigo)) {
                                <!-- No tiene un vínculo que valga: «Cotejar»,
                                     en su celda, lo resuelve antes. -->
                                <span data-vinculo-por-cotejar class="text-pequeno font-semibold text-texto-suave">Coteja antes su vínculo</span>
                              }
                              @if (!servicio.motivoSinDeclinar(persona.nombre)) {
                                <button type="button" data-paso="declinar" (click)="pedirMotivo(persona.nombre)" [attr.aria-label]="'Declinar el alta de ' + persona.nombre" zvBoton="sutil" [tamano]="36">
                                  Declinar
                                </button>
                              }
                            </div>
                          }
                        }
                        @case ('RECHAZADA') {
                          @if (puedeCotejar(persona.nombre)) {
                            <button type="button" data-paso="devolver" (click)="deshacer(persona.nombre)" [attr.aria-label]="'Devolver a la cola a ' + persona.nombre" zvBoton="secundario" [tamano]="36">
                              Devolver a la cola
                            </button>
                          }
                        }
                        @case ('CODIGO_EMITIDO') {
                          <!-- Con el dedo, si parten renglón, a 16 px: la diana de
                               «Esperando» no llega al botón. -->
                          <div class="flex flex-wrap items-center justify-center gap-2 dedo:gap-y-4">
                            <!-- El resto de la frase va en «data-pista» y en texto
                                 oculto. «pista-arriba» evita que el globo de la
                                 última fila se recorte. -->
                            @let espera = persona.nombre === servicio.miNombre() ? 'a que actives tu cuenta' : 'a que active su cuenta';
                            <span tabindex="0" class="pista diana pista-arriba icono-delante gap-1.5 text-micro font-semibold text-texto-suave" [attr.data-pista]="'Esperando ' + espera">
                              <app-icono nombre="reloj" [tamano]="14" />
                              Esperando<span class="sr-only"> {{ espera }}</span>
                            </span>
                            <!-- A quien perdió su código se le emite otro, que
                                 anula el anterior: dictar el mismo no serviría
                                 si lo vio otra persona. -->
                            @if (!servicio.motivoSinCodigo(persona.nombre) && editando() !== persona.nombre) {
                              <button type="button" data-paso="reemitir" (click)="preguntar(persona.nombre)" [attr.aria-label]="'Reemitir código para ' + persona.nombre" zvBoton="sutil" [tamano]="36">
                                Reemitir código
                              </button>
                            }
                          </div>
                        }
                      }
                    }
                  </td>
                </tr>
                @if (confirmando() === persona.nombre) {
                  <!-- Reemitir pide lo mismo que emitir: cotejar otra vez la
                       identidad de quien lo pide. Si su vínculo está sin
                       cotejar, el código lo coteja, y se pregunta por él. En
                       una fila entera, como en Permisos: en su celda
                       ensancharía la tabla. La pregunta es la descripción del
                       botón que confirma. -->
                  @let reemite = persona.cuenta.estado === 'CODIGO_EMITIDO';
                  <tr role="row" data-no-imprimir [attr.data-fila]="persona.nombre" class="bg-aviso-fondo">
                    <td role="cell" colspan="5">
                      <div class="ancho-del-carril flex flex-col items-start gap-3" (keydown.escape)="cancelar(persona.nombre)">
                        <p id="pregunta-del-codigo" class="max-w-lectura text-pequeno text-aviso"><strong class="font-semibold">¿Has cotejado la identidad de {{ persona.nombre }}{{ persona.vinculo ? '' : ' y su vínculo, «' + persona.vinculoDeclarado + '»' }}?</strong> {{ reemite ? 'El código nuevo quedará firmado a tu nombre y anulará el anterior.' : 'El código quedará firmado a tu nombre, y un cotejo no se deshace.' }}</p>
                        <div class="flex flex-wrap gap-2">
                          <button type="button" data-paso="confirmar" (click)="emitir(persona.nombre)" [attr.aria-label]="(reemite ? 'Sí, reemitir el código para ' : 'Sí, emitir el código para ') + persona.nombre" aria-describedby="pregunta-del-codigo" zvBoton [tamano]="36">
                            {{ reemite ? 'Sí, reemitir el código' : 'Sí, emitir el código' }}
                          </button>
                          <button type="button" (click)="cancelar(persona.nombre)" zvBoton="secundario" [tamano]="36">
                            {{ reemite ? 'No, dejarlo como está' : 'No, dejar el alta en la cola' }}
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                }
                } @empty {
                <tr role="row">
                  <td role="cell" colspan="5" data-sin-filas><p class="ancho-del-carril">{{ consulta().trim() ? noSaleEnLaCola() : 'Aún no hay cuentas en esta casa.' }}</p></td>
                </tr>
                }
              </tbody>
            </table>
          </div>
          @if (quedan() > 0) {
            <div class="mt-4 text-center">
              <button type="button" data-ver-mas-cola (click)="verMas()"
                zvBoton="secundario">
                <app-mostrar-mas [van]="mostradas().length" [total]="visibles().length" />
              </button>
            </div>
          }

        </section>

        <app-como-se-hace>
          <p class="max-w-lectura">
            Un censo fiable, sin bots ni anonimato: <strong class="font-semibold text-texto">una cuenta sin activar no puede publicar ni votar.</strong>
          </p>
          <ol role="list" class="grid gap-4 max-w-lectura">
            <li class="flex gap-3">
              <span data-chapa="paso" class="numero-de-paso chapa-aviso">1</span>
              <p><strong class="font-semibold text-texto">Clave de alta.</strong> La persona crea su cuenta con la clave de alta de la casa, y queda pendiente de cotejo.</p>
            </li>
            <li class="flex gap-3">
              <span data-chapa="paso" class="numero-de-paso chapa-acento">2</span>
              <p><strong class="font-semibold text-texto">Cotejo y código.</strong> Cotejas su identidad y su vínculo, y emites su código personal, que le entregas en mano.</p>
            </li>
            <li class="flex gap-3">
              <span data-chapa="paso" class="numero-de-paso chapa-exito">3</span>
              <p><strong class="font-semibold text-texto">Activación.</strong> La persona introduce el código en su cuenta: demuestra que la controla y queda activada.</p>
            </li>
          </ol>
          <p class="max-w-lectura">
            Al emitir un código declaras, con tu firma pública, que has cotejado esa identidad y su vínculo. Cada comicio fija su censo al abrirse su Votación, y quien figura en él puede activar su cuenta y votar hasta el cierre. Lo que cotejes después cuenta para los comicios de la casa que aún no hayan fijado el suyo.
          </p>
          <p class="max-w-lectura">
            No hace falta declinar un alta para que no entre: al censo publicado solo pasan las cuentas cotejadas, así que basta con no cotejarla. Declinar separa en la cola lo que ya has mirado de lo que no, pide motivo porque se firma con tu nombre, y se deshace.
          </p>
          <p class="max-w-lectura">
            El vínculo decide en qué comicios entra cada cual, así que no basta con el declarado: lo cotejas tú, y nadie coteja el suyo. Sin cotejarlo no hay código, y la cuenta no entra en ningún censo. Corregir el vínculo de quien ya figura en un censo publicado no cambia ese censo: el nuevo cuenta en los comicios que aún no han fijado el suyo.
          </p>
        </app-como-se-hace>
      </main>

      <app-aviso [texto]="aviso.texto()" />

      <app-pie />
    </div>
  `
})
export class VerificacionComponent {
  readonly cercaDelTope = cercaDelTope;
  servicio = inject(PolivozService);
  readonly LARGO_DE_UN_MOTIVO = LARGO_DE_UN_MOTIVO;
  readonly NOTA_DEL_MOTIVO = NOTA_DEL_MOTIVO;
  readonly LARGO_DE_UN_VINCULO = LARGO_DE_UN_VINCULO;

  readonly aviso = new Aviso();
  readonly FILA_PROPIA = FILA_PROPIA;
  readonly CHAPA_DE_CUENTA = CHAPA_DE_CUENTA;
  readonly esperaUnVinculo = esperaUnVinculo;
  confirmando = signal<string | null>(null);
  // Fila cuyo vínculo se está cotejando, y el texto en curso.
  editando = signal<string | null>(null);
  borrador = '';
  // Fila cuya alta se está declinando, y el motivo en curso.
  declinando = signal<string | null>(null);
  motivo = '';

  // Nadie coteja su cuenta, ni la de otros sin haber activado la suya. Qué alta
  // no se declina (la de quien figura en un censo publicado o tiene un rol de
  // confianza) lo dice el servicio, que también dice si cabe un código.
  puedeCotejar(nombre: string): boolean {
    return nombre !== this.servicio.miNombre() && !this.servicio.cotejoSinActivar();
  }

  // El grupo del directorio en que se le escribe a quien aún no ha activado su
  // cuenta, o null: a la activada se le escribe desde el directorio, y nadie se
  // escribe a sí mismo. Solo si el mensaje puede llegarle (`motivoSinDestino`).
  escribirle(persona: FilaDeLaCasa): GrupoDelDirectorio | null {
    if (persona.cuenta.estado === 'VERIFICADA' || persona.nombre === this.servicio.miNombre()
      || this.servicio.motivoSinDestino(persona.nombre) !== null) return null;
    return GRUPO_DEL_ROL[persona.cuenta.rol];
  }

  // Cada paso cambia los botones de la fila. Para que el foco no salte al
  // principio de la página, pasa al siguiente control de la misma fila, y al
  // desistir vuelve al botón de partida.
  private readonly enfocarEn = enfocador();

  // La cuenta se acaba de activar aquí: la tarjeta se va con el campo y el botón
  // que tenían el foco, que pasa al título de la cola, como en las otras salas.
  alVerificarse() {
    this.enfocarEn('#cola-de-cotejo', 'h1');
  }
  // El foco va a uno de los pasos de su fila, en orden. Si un filtro de estado
  // ha sacado la fila de la vista (declinar con «por cotejar» puesto), va al
  // buscador, como en Permisos; si sigue sin ninguno de esos pasos, a la fila.
  private enfocar(nombre: string, ...pasos: string[]) {
    this.retenida.set(nombre);
    const fila = `tr[data-fila="${CSS.escape(nombre)}"]`;
    this.enfocarEn(...pasos.map(paso => `${fila} [data-paso="${paso}"]`), fila, '#buscar-cola');
  }

  // Intro coteja o declina y Escape desiste, salvo mientras un método de
  // entrada está componiendo.
  readonly componiendo = componiendo;

  // Lo que falta en el campo abierto de una fila, dicho bajo él hasta que se
  // corrige: el aviso flotante lo anuncia, pero se va solo y dejaría la fila
  // como antes de pulsar. Escribir retira los dos: el aviso taparía el campo, y
  // diría que falta lo que ya se escribe.
  readonly errorDelMotivo = signal('');
  readonly errorDelVinculo = signal('');

  // El aviso de un acto anterior taparía el campo que se abre, como los botones
  // de la pregunta del código (`preguntar`).
  editar(nombre: string, actual: string) {
    this.aviso.calla();
    this.borrador = actual;
    this.errorDelVinculo.set('');
    // La pregunta del código de esa fila se cierra: se responde con el vínculo
    // ya cotejado.
    if (this.confirmando() === nombre) this.confirmando.set(null);
    this.editando.set(nombre);
    this.enfocar(nombre, 'vinculo');
  }

  // El foco vuelve al botón que abrió el campo: «Corregir» o, sin vínculo
  // cotejado, «Cotejar».
  dejarDeEditar(nombre: string) {
    this.editando.set(null);
    this.enfocar(nombre, 'corregir', 'cotejar');
  }

  pedirMotivo(nombre: string) {
    this.aviso.calla();
    this.motivo = '';
    this.errorDelMotivo.set('');
    this.confirmando.set(null);
    this.declinando.set(nombre);
    this.enfocar(nombre, 'motivo');
  }

  dejarDeDeclinar(nombre: string) {
    this.declinando.set(null);
    this.enfocar(nombre, 'declinar');
  }

  declinar(nombre: string) {
    const r = this.servicio.rechazarAlta(nombre, this.motivo);
    if (r === 'ok') {
      this.declinando.set(null);
      this.enfocar(nombre, 'devolver');
      this.aviso.di(`Has declinado el alta de ${nombre}. El registro administrativo lo anota con tu motivo. Si te equivocaste, puedes devolverla a la cola.`);
      return;
    }
    if (r === 'sin-guardar') {
      this.aviso.di(noSeGuardo(`declinar el alta de ${nombre}`, 'seguiría en la cola'));
      return;
    }
    const dicho = {
      'sin-alcance': 'Solo un Gestor o el Anfitrión pueden declinar un alta.',
      'sin-activar': 'Activa antes tu cuenta con tu código: hasta entonces no declinas el alta de nadie.',
      'propio': 'Nadie declina su propia alta.',
      'sin-censo': 'Esa persona no figura en el censo de esta casa.',
      'vacio': 'Escribe el motivo: un alta no se declina sin él.',
      'largo': MOTIVO_LARGO,
      'no-pendiente': 'Solo se declina lo que sigue en la cola: un alta ya cotejada la firmó alguien.',
      'censo-publicado': 'Figura en el censo publicado de un comicio, que es un compromiso: no se declina. Si perdió su código, emítele otro.',
      'con-cargo': 'Tiene un rol de confianza en la casa, que pide una cuenta cotejada: para declinar su alta, antes ha de volver a Participante en Permisos.'
    }[r];
    // Lo que falta en el campo se dice también bajo él; el aviso dice antes
    // que no se declinó.
    if (r === 'vacio' || r === 'largo') this.errorDelMotivo.set(dicho);
    this.aviso.di(noSeHizo(`No se ha declinado el alta de ${nombre}`, r === 'vacio' ? 'falta el motivo, y un alta no se declina sin él.'
      : r === 'largo' ? `el motivo pasa de ${LARGO_DE_UN_MOTIVO} caracteres.` : dicho));
  }

  deshacer(nombre: string) {
    const r = this.servicio.deshacerRechazo(nombre);
    // Sin guardar, sigue declinada, y el foco, en su botón.
    if (r === 'sin-guardar') {
      this.aviso.di(noSeGuardo(`devolver a la cola el alta de ${nombre}`, 'seguiría declinada'));
      return;
    }
    this.enfocar(nombre, 'generar', 'declinar');
    if (r === 'ok') this.aviso.di(`Alta de ${nombre} devuelta a la cola.`);
  }

  // Los comicios de la casa en cuyo censo, aún sin fijar, figura una persona:
  // los que una corrección de su vínculo puede cambiar. Cada uno, por su
  // identificador y con su nombre. El censo se fija al abrirse la Votación.
  private censosPorFijarDe(nombre: string): Map<string, string> {
    return new Map(this.servicio.comiciosDeLaCasa()
      .filter(c => !conListaCongelada(c.fase) && this.servicio.censoDelComicio(c.id).some(p => p.nombre === nombre))
      .map(c => [c.id, c.nombre]));
  }

  // «Corregir» abre el campo con el vínculo cotejado: confirmarlo sin tocarlo
  // no firma nada, y el aviso lo dice en lugar de darlo por cotejado. La
  // corrección se firma al pulsar y puede sacar a alguien del censo de un
  // comicio: el aviso dice en qué censos por fijar entra y de cuáles sale, o
  // que nadie entra ni sale. No dice que el censo no cambie, porque los que
  // estén por fijar se publicarán con el vínculo nuevo.
  cotejar(nombre: string) {
    const antes = this.servicio.censoDeLaCasa().find(u => u.nombre === nombre)?.vinculo;
    const estaba = this.censosPorFijarDe(nombre);
    const r = this.servicio.cotejarVinculo(nombre, this.borrador);
    if (r === 'ok') {
      this.editando.set(null);
      this.enfocar(nombre, 'corregir', 'generar');
      // Lo que dice el aviso es lo que quedó: con otra escritura de un vínculo
      // de la casa, el servicio coteja el de la casa.
      const queda = this.servicio.censoDeLaCasa().find(u => u.nombre === nombre)?.vinculo ?? enUnaLinea(this.borrador);
      const esta = this.censosPorFijarDe(nombre);
      const entra = [...esta].filter(([id]) => !estaba.has(id)).map(([, c]) => `«${c}»`);
      const sale = [...estaba].filter(([id]) => !esta.has(id)).map(([, c]) => `«${c}»`);
      const censos = !antes ? ''
        : entra.length && sale.length ? ` Entra en el censo de ${enumeracion(entra)} y sale del de ${enumeracion(sale)}.`
          : entra.length ? ` Entra en el censo de ${enumeracion(entra)}.`
            : sale.length ? ` Sale del censo de ${enumeracion(sale)}.`
              : ' No cambia quién figura en el censo de ningún comicio.';
      this.aviso.di(antes && antes === queda
        ? `Nada que corregir: el vínculo de ${nombre} ya era «${antes}», y no se firma ninguna acta.`
        : queda !== enUnaLinea(this.borrador)
          ? `Vínculo de ${nombre} cotejado como lo escribe la casa: ${queda}.${censos}`
          : `Vínculo de ${nombre} cotejado: ${queda}.${censos}`);
      return;
    }
    if (r === 'sin-guardar') {
      this.aviso.di(noSeGuardo(`cotejar el vínculo de ${nombre}`, antes ? 'seguiría sin corregir' : 'seguiría sin cotejar'));
      return;
    }
    const dicho = {
      'sin-alcance': 'Solo un Gestor o el Anfitrión pueden cotejar un vínculo.',
      'sin-activar': 'Activa antes tu cuenta con tu código: hasta entonces no cotejas el vínculo de nadie.',
      'propio': 'Nadie coteja su propio vínculo.',
      'sin-censo': 'Esa persona no figura en el censo de esta casa.',
      'firma-en-la-lista': 'Con ese vínculo, saldría del ámbito de un comicio en el que ya firmó su contribución, que quedaría en la lista sin su fila en el censo. Para corregirlo, quien la firmó ha de retirarla antes.',
      'vacio': 'Escribe el vínculo antes de cotejarlo.',
      'largo': `El vínculo no puede pasar de ${LARGO_DE_UN_VINCULO} caracteres.`,
      'reservado': `${conLoDelActaDelAmbito('El vínculo', delActaDelAmbito(this.borrador, true) ?? '')}. Escríbelo de otro modo.`
    }[r];
    if (r === 'vacio' || r === 'largo' || r === 'reservado' || r === 'firma-en-la-lista') this.errorDelVinculo.set(dicho);
    this.aviso.di(noSeHizo(`No se ha cotejado el vínculo de ${nombre}`, r === 'vacio' ? 'falta el vínculo.'
      : r === 'largo' ? `el vínculo pasa de ${LARGO_DE_UN_VINCULO} caracteres.`
        : r === 'firma-en-la-lista' ? 'con ese vínculo, saldría del ámbito de un comicio en el que ya firmó.' : dicho));
  }

  // Lo que hace urgente cada alta por cotejar, por su nombre: cuándo se fija el
  // primer censo en que entraría si la cotejaran hoy (el de un comicio de la
  // casa sin la lista congelada cuyo ámbito alcanza el vínculo con que se
  // cotejaría, `entraAlCotejarse`), o Infinity si ninguno; y desde cuándo
  // espera (`esperaEnLaCola`).
  readonly urgencia = computed(() => {
    const espera = this.servicio.esperaEnLaCola(), deLaCasa = this.servicio.vinculosConocidos();
    const porFijar = this.servicio.comiciosDeLaCasa().filter(c => !conListaCongelada(c.fase))
      .map(c => ({ ambito: this.servicio.ambitoDe(c.id), fija: limiteDe(this.servicio.calendarioDe(c.id), 'finPublicacion') }));
    return new Map(this.servicio.censoDeLaCasa().filter(u => u.cuenta.estado === 'PENDIENTE').map(u => [u.nombre, {
      censoSeFija: Math.min(...porFijar.filter(c => entraAlCotejarse(u, c.ambito, deLaCasa)).map(c => c.fija)),
      espera: espera.get(u.nombre) ?? -Infinity
    }]));
  });

  // El censo con su estado, ordenado por urgencia: primero lo pendiente (por
  // cotejar, con código emitido), después las declinadas, por si alguna era
  // buena, y al final las activadas. Entre las altas por cotejar van delante
  // las que entrarían en el censo que antes se fija y, a igual plazo o sin
  // ninguno, las que llevan más tiempo esperando (`urgencia`). Lo demás, por
  // orden de lectura (`ordenLegible`): a quien se busca por su nombre lo
  // encuentra el buscador. Las identidades olvidadas no se listan.
  filas = computed(() => {
    const peso: Record<EstadoDelAlta, number> = { PENDIENTE: 0, CODIGO_EMITIDO: 1, RECHAZADA: 2, VERIFICADA: 3 };
    const urgencia = this.urgencia();
    const plazo = (nombre: string) => urgencia.get(nombre)?.censoSeFija ?? Infinity;
    const espera = (nombre: string) => urgencia.get(nombre)?.espera ?? Infinity;
    // Todas las cuentas de la casa, no solo las del comicio de la sesión. Se
    // ordena una copia, porque `sort` modifica la lista que otros leen.
    return [...this.servicio.censoDeLaCasa()]
      .sort((a, b) => {
        const d = peso[a.cuenta.estado] - peso[b.cuenta.estado];
        if (d !== 0) return d;
        if (a.cuenta.estado === 'PENDIENTE') {
          const urgente = plazo(a.nombre) - plazo(b.nombre) || espera(a.nombre) - espera(b.nombre);
          if (urgente) return urgente;
        }
        return ordenLegible(a.nombre, b.nombre);
      })
      .map((u, i) => ({ ...u, n: i + 1 }));
  });

  // Con «atrás», «adelante» o al recargar vuelve como se dejó (`Historial`): la
  // búsqueda, el recuento filtrado y el tramo, para que el sitio guardado caiga
  // donde estaba.
  private readonly dejado = inject(Historial).retratarse(
    () => ({ consulta: this.consulta(), estado: this.filtro(), tramo: this.limite() }), inject(DestroyRef));

  // El resultado de la búsqueda conserva el número de fila de la cola entera.
  // Los recuentos de arriba son siempre de la cola entera.
  readonly consulta = signal(delRetrato(this.dejado, 'consulta', esBusqueda) ?? '');
  readonly terminos = computed(() => terminosDe(this.consulta()), { equal: mismosTerminos });
  // El estado filtrado, si lo hay. Cuando se resuelve su último caso, el botón
  // desaparece y el filtro con él, para no dejar una cola vacía sin motivo
  // visible; y no vuelve solo cuando otra cuenta llega a ese estado: lo pone
  // quien pulsa el recuento.
  private readonly soloEstado = linkedSignal<string, EstadoDelAlta | null>({
    source: () => [...new Set(this.filas().map(r => r.cuenta.estado))].sort().join(),
    computation: (presentes, previo) =>
      previo?.value && presentes.split(',').includes(previo.value) ? previo.value : null
  });
  readonly filtro = this.soloEstado.asReadonly();
  filtrar(estado: EstadoDelAlta) {
    this.soloEstado.set(this.filtro() === estado ? null : estado);
  }
  // Si una cuenta responde a unos términos dentro del recuento filtrado. Lo
  // usan la lista y la palabra que la vacía (`estorbo`), que así se busca
  // dentro del filtro, como en Permisos, sin sugerir filas que el filtro oculta.
  private readonly coinciden = (terminos: readonly string[], u: FilaDeLaCasa): boolean =>
    coincide(terminos, [u.nombre, u.vinculo, u.vinculoDeclarado]);
  private readonly responde = (terminos: readonly string[], u: FilaDeLaCasa): boolean => {
    const f = this.filtro();
    return (!f || u.cuenta.estado === f) && this.coinciden(terminos, u);
  };
  // Lo que no sale dice dónde se buscó: en la cola o entre las del estado
  // filtrado («solo las activadas», «entre las activadas»). Si sin el
  // filtro sale, el buscador lo dice y ofrece quitarlo, sin tocar lo buscado.
  readonly noSaleEnLaCola = computed(() => {
    const f = this.filtro();
    return noSale(this.consulta(), f ? SOLO[f].replace(/^solo /, 'entre ') : 'en la cola');
  });
  readonly sinElFiltro = computed(() =>
    sinLosFiltros(this.filtro() ? 1 : 0, this.visibles().length, this.filas(), this.terminos(), this.coinciden));
  quitarElFiltro() {
    this.soloEstado.set(null);
  }
  readonly visibles = computed(() => {
    const terminos = this.terminos();
    return this.filas().filter(u => this.responde(terminos, u));
  });
  // Por tramos, para no alargar la página en el teléfono; el buscador filtra la
  // cola entera. La fila que tiene el foco se muestra aunque quede fuera del
  // tramo (declinar un alta la pone tras las que esperan). Buscar o filtrar por
  // un recuento vuelve al primer tramo, como en las demás listas (`tramos.ts`).
  private readonly TRAMO = 25;
  private readonly limite = linkedSignal({
    source: () => this.terminos().join(' ') + '|' + (this.filtro() ?? ''),
    computation: () => this.TRAMO
  });
  constructor() {
    // El recuento filtrado, si aún tiene casos; después, el tramo, que el
    // filtro devolvería al primero.
    const estado = delRetrato(this.dejado, 'estado', (v): v is EstadoDelAlta => typeof v === 'string' && v in SOLO);
    if (estado && this.filas().some(r => r.cuenta.estado === estado)) this.soloEstado.set(estado);
    const tramo = delRetrato(this.dejado, 'tramo', esTramo);
    if (tramo) this.limite.set(tramo);
  }
  private readonly retenida = signal<string | null>(null);
  // En papel, la cola entera (`impresion.ts`).
  private readonly impresion = inject(Impresion);
  readonly mostradas = computed(() => {
    const limite = this.impresion.tope(this.limite());
    const retenida = this.retenida();
    return this.visibles().filter((u, i) => i < limite || u.nombre === retenida);
  });
  readonly quedan = computed(() => this.visibles().length - this.mostradas().length);
  // Si era el último tramo, el botón desaparece: el foco pasa a la primera fila
  // que antes no se veía (la retenida ya se veía).
  verMas() {
    const vistas = new Set(this.mostradas().map(u => u.nombre));
    this.limite.update(n => n + this.TRAMO);
    const nueva = this.mostradas().find(u => !vistas.has(u.nombre));
    if (nueva) this.enfocarEn(`tr[data-fila="${CSS.escape(nueva.nombre)}"]`);
  }
  readonly estorbo = computed(() => estorbo(this.filas(), this.terminos(), this.responde));
  readonly resultado = computed(() => {
    const total = this.filas().length;
    const f = this.filtro();
    const solo = f ? ': ' + SOLO[f] : '';
    return recuentoPorTramos(this.visibles().length, this.mostradas().length, `${unidad(total, 'cuenta', 'cuentas')} de la casa${solo}`, !!f || this.terminos().length > 0);
  });

  porCotejar = this.servicio.altasPorCotejar;
  esperandoCodigo = computed(() => this.filas().filter(r => r.cuenta.estado === 'CODIGO_EMITIDO').length);

  // Un recuento por estado, en el orden de la cola, omitiendo los vacíos.
  readonly recuentos = computed(() => {
    const cuantas = (estado: EstadoDelAlta) => this.filas().filter(r => r.cuenta.estado === estado).length;
    return RECUENTOS
      .map(r => ({ ...r, n: cuantas(r.estado) }))
      .filter(r => r.n > 0)
      .map(r => ({ estado: r.estado, chapa: CHAPA_DE_CUENTA[r.estado].chapa, texto: r.texto(r.n) }));
  });

  // Emisión en dos pasos: el primer clic pide declarar el cotejo; el segundo,
  // en la pregunta, emite el código. Son dos actos, y un doble clic solo hace
  // el primero (`noEncadenarClics`). El aviso del código anterior taparía los
  // botones de la pregunta; el código sigue en su fila.
  preguntar(nombre: string) {
    this.aviso.calla();
    this.confirmando.set(nombre);
    this.enfocar(nombre, 'confirmar');
  }

  emitir(nombre: string) {
    if (this.confirmando() !== nombre) return;
    // Si la persona declaró un vínculo sin cotejar, el servicio lo coteja en el
    // mismo acto.
    const motivo = this.servicio.motivoSinCodigo(nombre);
    const reemision = this.servicio.estadoDeLaCuenta(nombre).estado === 'CODIGO_EMITIDO';
    const codigo = this.servicio.emitirCodigo(nombre);
    this.confirmando.set(null);
    // Emitido el código, la fila baja con el resto de lo que espera (le quedan
    // «Corregir» y «Reemitir código»): el foco pasa a la siguiente de la cola o,
    // si no queda nadie, al buscador. Si se reemite, la fila sigue con su
    // botón, y el foco vuelve a él.
    if (codigo && !reemision) this.enfocarEn('tbody [data-paso="generar"]', '#buscar-cola');
    else this.enfocar(nombre, reemision ? 'reemitir' : 'generar');
    if (codigo) {
      this.aviso.di(reemision
        ? `Código ${codigo} reemitido para ${nombre}: el anterior ya no sirve. Entrégaselo en mano.`
        : `Código ${codigo} emitido para ${nombre}: entrégaselo en mano.`);
      return;
    }
    // Sin código, por qué: el motivo del servicio o, si cabía, que no se guardó.
    this.aviso.di(motivo ? noSeHizo(`No se ha emitido el código de ${nombre}`, EXPLICACION[motivo])
      : noSeGuardo(`emitir el código de ${nombre}`, 'no valdría'));
  }

  cancelar(nombre: string) {
    this.confirmando.set(null);
    this.enfocar(nombre, 'generar', 'reemitir');
  }
}
