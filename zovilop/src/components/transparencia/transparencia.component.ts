import { Component, afterNextRender, inject, computed } from '@angular/core';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { PolivozService } from '../../services/polivoz.service';
import { PieComponent } from '../ui/pie.component';
import { ParticipantesComponent } from './participantes.component';
import { ContribucionesComponent } from './contribuciones.component';
import { ComparacionesComponent } from './comparaciones.component';
import { ReferentesComponent } from './referentes.component';
import { AdministracionComponent } from './administracion.component';
import { PestanasComponent, PestanaDirective } from '../ui/pestanas.component';
import { EncabezadoComponent } from '../ui/encabezado.component';
import { PESTANAS_DE_TRANSPARENCIA, REGISTRO_ADMINISTRATIVO, documentoDeTransparencia, fragmentoDeTransparencia, loPublicadoDe, queEsElDocumento } from './pestanas';
import { IconoComponent } from '../ui/icono.component';
import { BotonDirective } from '../ui/boton.directive';
import { comicioEnFichero } from '../../services/comicios';
import { ComprobacionesPublicadas } from './comprobaciones';
import { EN_EL_REPOSITORIO } from '../ui/en-el-repositorio';
import { trasPintar } from '../ui/vista';

// La sala de Transparencia: el documento que se mira, las pestañas y el pie.
// Los documentos están en esta carpeta, cada uno con su estado: las cuatro
// tablas del comicio y, tras un filete, el registro administrativo de la casa.
@Component({
  selector: 'app-transparencia',
  imports: [
    RouterLink, PieComponent, EncabezadoComponent, IconoComponent, BotonDirective,
    ParticipantesComponent, ContribucionesComponent, ComparacionesComponent,
    ReferentesComponent, AdministracionComponent, PestanasComponent, PestanaDirective
  ],
  // Lo que se comprueba con cada documento, para sus pestañas y el veredicto.
  providers: [ComprobacionesPublicadas],
  template: `
    <div class="pantalla">
      <main class="cuerpo-pantalla">
        <!-- El título es el documento; la miga, la sala, el comicio y, donde la
             barra no la dice, la casa: en el teléfono, quien llega por un
             enlace no pasa por el Inicio, y en papel no va la barra. Las
             pestañas se desplazan de lado en el teléfono. -->
        <app-encabezado class="mb-6" [miga]="{ rotulo: 'Transparencia · ' + servicio.nombreDelComicio(), casa: servicio.nombreDeLaCasa() }" [titulo]="documento()" />
        <!-- El veredicto de los documentos publicados, con las reglas que
             cada uno recuenta al pie de su sello: si todo cuadra, cuántas; si
             no, cuántas fallan y en cuál, con lo que dice su sello, y ante
             quién se reclama; y si el sorteo no se ha podido rehacer, que falta.
             En el teléfono, si no falla nada, solo un renglón: la primera fila
             de la tabla ha de asomar al llegar, y cada sello ya lleva sus
             reglas. En papel, no: cada documento se imprime con las suyas. Con
             los resultados, no se lee hasta que el sorteo está rehecho, y
             mientras tanto guarda su sitio. -->
        @if (comprobaciones.veredicto(); as v) {
        <p data-veredicto data-no-imprimir [class.invisible]="comprobaciones.sinSorteo() && servicio.resultadosPublicos()"
          class="mb-6 max-w-lectura flex items-start gap-2 text-pequeno text-texto">
            <app-icono [nombre]="!v.cuadra ? 'cerrar' : v.sorteoSinDecidir ? 'aviso' : 'visto'" [tamano]="16" [clase]="'mt-0.5 shrink-0 ' + (!v.cuadra ? 'text-peligro' : v.sorteoSinDecidir ? 'text-aviso' : 'text-exito')" />
            <span>@if (v.cuadra) {<span class="max-sm:hidden">{{ v.titular }}</span><span class="sm:hidden">{{ v.corto }}</span>} @else {<strong class="font-semibold text-peligro">{{ v.titular }}</strong>@for (d of v.fallan; track d.fragmento) {&ngsp;<a routerLink="." [fragment]="d.fragmento" class="enlace">{{ d.rotulo }}</a>, {{ d.dicho }}.} Puedes reclamarlo ante quien dice <a routerLink="/ayuda" fragment="recurso" class="enlace">A quién acudir</a>, en el Centro de ayuda.}</span>
        </p>
        }
        <app-pestanas etiqueta="Documentos de Transparencia" forma="raya" class="mb-3">
          @for (p of pestanas; track p.fragmento) {
            <a zvPestana routerLink="." [fragment]="p.fragmento" [attr.aria-current]="actual(p.fragmento)">{{ p.rotulo }}</a>
          }
          <span aria-hidden="true" class="self-center w-px h-5 bg-borde-control"></span>
          <a zvPestana routerLink="." [fragment]="registro.fragmento" [attr.aria-current]="actual(registro.fragmento)">{{ registro.rotulo }}</a>
        </app-pestanas>

        <!-- Qué es el documento y para qué sirve, encima de todo, para quien
             no sabe qué es una huella. -->
        <p data-que-es data-no-imprimir class="mb-5 max-w-lectura text-pequeno text-texto-suave">{{ queEs() }}</p>
        <!-- Lo que preguntaba el comicio, donde se leen las contribuciones que
             le responden: quien llega por un enlace a los resultados no pasa
             por el Inicio, y el nombre del comicio puede no decirlo. -->
        @if (respondenA(); as enunciado) {
        <p data-enunciado class="-mt-2 mb-5 max-w-lectura text-pequeno text-texto"><span class="font-semibold">Responden a:</span> {{ enunciado }}</p>
        }

        @switch (pestana()) {
            @case ('participantes') { <app-participantes /> }
            @case ('contribuciones') { <app-contribuciones /> }
            @case ('comparaciones') { <app-comparaciones /> }
            @case ('referentes') { <app-referentes /> }
            @case ('administracion') { <app-administracion /> }
        }

        <!-- Con los cinco documentos publicados, el verificador, que los
             comprueba sin esta aplicación: un solo fichero, que se sirve con
             ella (lo copia angular.json) y pide Node y nada más. En papel no se
             descarga nada. -->
        @if (servicio.resultadosPublicos() && servicio.leeLaCasa()) {
        <section data-no-imprimir aria-labelledby="verificador" class="filete mt-12">
            <!-- Cuelga de «Cómo se hace», el único h2 de cada documento: cómo
                 se comprueba fuera. -->
            <h3 id="verificador" class="epigrafe">Sin esta aplicación</h3>
            <p class="mt-4 max-w-lectura text-pequeno text-texto">El verificador rehace los cinco documentos de este comicio sin usar nada de esta aplicación: sus huellas, sus cadenas, el sorteo y la clasificación. Y mira más que esta sala. Comprueba, entre otras reglas, que cada acta y cada contribución las firmara quien podía, y que el techo, el umbral, las fechas y las cuentas con voto sean los del registro administrativo.</p>
            <p class="mt-3 max-w-lectura text-pequeno text-texto">Es un solo fichero, que pide Node 16.9 o posterior, y nada más. Guárdalo con los cinco documentos en una carpeta nueva, solo para ellos, como <code class="sello">{{ sufijo() }}</code>. Abre una terminal en ella y escribe esta orden, en la que el punto es esa carpeta:</p>
            <p class="mt-3 max-w-lectura text-micro wrap-anywhere"><code class="orden-consola">node verificar.mjs .</code></p>
            <!-- Cómo se usa y qué comprueba, y cómo se comprueba una huella en
                 cada sistema: la guía de auditoría, en el repositorio. -->
            <p class="mt-3 max-w-lectura text-pequeno text-texto">Qué comprueba, sus opciones y cómo comprobar una huella en cada sistema, en la <a [href]="EN_EL_REPOSITORIO.guia" target="_blank" rel="noopener" class="enlace">guía de <span class="whitespace-nowrap">auditoría<app-icono nombre="flecha-fuera" clase="flecha hacia-fuera inline w-4 h-4 ml-0.5 align-[-0.125em]" /></span><span class="sr-only"> (se abre en otra pestaña)</span></a>.</p>
            <a href="herramientas/verificar.mjs" download="verificar.mjs" zvBoton="secundario" [tamano]="36" class="mt-4 wrap-anywhere">
                <app-icono nombre="descargar" [tamano]="16" />
                Descargar el verificador
            </a>
        </section>
        }

      </main>

      <app-pie />
    </div>
  `
})
export class TransparenciaComponent {
  servicio = inject(PolivozService);
  readonly comprobaciones = inject(ComprobacionesPublicadas);
  private ruta = inject(ActivatedRoute);
  // La guía de auditoría, junto al verificador.
  readonly EN_EL_REPOSITORIO = EN_EL_REPOSITORIO;

  // Qué documento se enseña: el fragmento de la URL (#participantes,
  // #comparaciones…), como señal, sin suscripción que cerrar; sin él, el
  // último publicado al entrar en la sala (`fragmentoDeTransparencia`), como
  // el título de la pestaña del navegador. Si la fase cambia con la sala
  // abierta, lo que se lee no se cambia solo por otro documento.
  private readonly fragmento = toSignal(this.ruta.fragment);
  private readonly publicado = loPublicadoDe(this.servicio);
  readonly pestana = computed(() => fragmentoDeTransparencia(this.fragmento(), this.publicado));
  readonly documento = computed(() => documentoDeTransparencia(this.fragmento() ?? null, this.publicado));
  readonly queEs = computed(() => queEsElDocumento(this.fragmento() ?? null, this.publicado));

  // El enunciado del comicio, si lo tiene, en los dos documentos que enseñan
  // las contribuciones, ya publicadas y con alguna que le responda.
  readonly respondenA = computed(() => ['contribuciones', 'referentes'].includes(this.pestana())
    && this.servicio.resultadosPublicos() && !this.servicio.sinClasificacion() ? this.servicio.enunciadoDelComicio() : '');

  // El sorteo, que es lo que más cuesta de todo lo que se comprueba, se rehace
  // ya pintada la sala.
  constructor() {
    this.comprobaciones.sinSorteo.set(true);
    afterNextRender(() => trasPintar(() => this.comprobaciones.sinSorteo.set(false)));
  }

  // Las pestañas y el título de la pestaña del navegador leen la misma lista.
  readonly pestanas = PESTANAS_DE_TRANSPARENCIA;
  readonly registro = REGISTRO_ADMINISTRATIVO;

  // Cómo acaba el nombre de los archivos (`ficheroDelDocumento`), para nombrar
  // la carpeta en que se guardan con el verificador.
  readonly sufijo = computed(() => comicioEnFichero(this.servicio.nombreDelComicio()));

  // Cuál está en curso, dicho también a quien no ve el color que la distingue.
  actual(tab: string) { return this.pestana() === tab ? 'page' : null; }
}
