import { Component, computed, inject, input, signal } from '@angular/core';
import { PolivozService } from '../../services/polivoz.service';
import { comprobantesDe, ficheroDeComprobantes } from '../../services/comprobantes';
import { BotonDirective } from './boton.directive';
import { CopiarComponent } from './copiar.component';
import { DesplegableComponent } from './desplegable.component';
import { EnGruposComponent } from './en-grupos.component';
import { IconoComponent } from './icono.component';
import { OtraVezDirective } from './otra-vez.directive';
import { UnidadPipe } from './unidad.pipe';
import { descargarFichero, sinDescarga } from './descarga';
import { EN_EL_REPOSITORIO } from './en-el-repositorio';

// El botón que se los lleva, y el aviso que lo repite si no arranca.
const DESCARGAR_COMPROBANTES = 'Descargar mis comprobantes';

// Los comprobantes que guarda este dispositivo de quien mira en el comicio de
// la sesión (`comprobantesDe`), plegados tras «Tus comprobantes». Cada uno va
// con lo que se busca de él en los documentos publicados, y cada huella,
// entera, en grupos y con su «Copiar». Y el botón que se los lleva en su
// fichero (`ficheroDeComprobantes`), porque la pestaña los pierde al cerrarse.
// Sin ninguno, nada, ni el margen que pide quien lo pone (`clase`).
//
// Los justificantes dicen solo la fila y lo que se vio en ella: sus eslabones
// van en el fichero, y aquí harían una columna de cifras por voto.
@Component({
  selector: 'app-mis-comprobantes',
  imports: [BotonDirective, CopiarComponent, DesplegableComponent, EnGruposComponent, IconoComponent, OtraVezDirective, UnidadPipe],
  host: { class: 'block' },
  template: `
    @if (comprobantes(); as c) {
      <app-desplegable rotulo="Tus comprobantes" [class]="clase()">
        <div class="max-w-lectura pt-2">
          <p>
            Este dispositivo los guarda mientras dure la pestaña. Con ellos, Transparencia comprueba que lo publicado es lo que viste al votar, al firmar y en el registro administrativo.
          </p>
          <p class="mt-2">
            Si los descargas, los compara también el verificador con los cinco documentos, sin esta aplicación<span data-no-imprimir>, como cuenta la guía de auditoría en <a [href]="EN_EL_REPOSITORIO.comprobantes" target="_blank" rel="noopener" class="enlace">Tus <span class="whitespace-nowrap">comprobantes<app-icono nombre="flecha-fuera" clase="flecha hacia-fuera inline w-4 h-4 ml-0.5 align-[-0.125em]" /></span><span class="sr-only"> (se abre en otra pestaña)</span></a></span>. Llevan tu nombre y lo que hayas firmado y votado.
          </p>
          <dl class="mt-3 space-y-3">
            @if (c.acuse; as a) {
              <div data-comprobante="acuse">
                <dt class="font-semibold text-texto">El acuse de tu último voto</dt>
                <dd>La fila {{ a.fila }} del libro, con el eslabón <span class="sello select-all"><app-en-grupos [texto]="a.eslabon" /></span>. <app-copiar [texto]="a.eslabon" rotulo="Copiar el eslabón" que="de mi último voto" hecho="Eslabón copiado." /></dd>
              </div>
            }
            @if (c.justificantes; as j) {
              <div data-comprobante="justificantes">
                <dt class="font-semibold text-texto">Tus justificantes</dt>
                <dd>{{ j.filas.length | unidad:'fila':'filas' }} que vio este dispositivo@if (j.previas) {, tras {{ j.previas | unidad:'fila':'filas' }} que el libro ya te atribuía}. {{ j.filas.length === 1 ? 'Su eslabón va en el fichero que te descargas. Esto dice' : 'Sus eslabones van en el fichero que te descargas. Esto dice cada una' }}:</dd>
                <dd>
                  <ul role="list" class="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                    @for (f of j.filas; track f.fila) {
                      <li data-justificante>la {{ f.fila }}, «{{ f.accion }}»</li>
                    }
                  </ul>
                </dd>
              </div>
            }
            @if (c.testigo; as t) {
              <div data-comprobante="testigo">
                <dt class="font-semibold text-texto">Tu testigo del cierre</dt>
                <dd>{{ t.filas | unidad:'fila':'filas' }}@if (t.filas) {. La última, con el eslabón <span class="sello select-all"><app-en-grupos [texto]="t.eslabon" /></span>. <app-copiar [texto]="t.eslabon" rotulo="Copiar el eslabón" que="del cierre" hecho="Eslabón copiado." />} @else {.}</dd>
              </div>
            }
            @if (c.hoja; as h) {
              <div data-comprobante="hoja">
                <dt class="font-semibold text-texto">La hoja de lo que firmaste</dt>
                <dd><span class="sello select-all"><app-en-grupos [texto]="h.hoja" /></span>. <app-copiar [texto]="h.hoja" rotulo="Copiar la hoja" hecho="Hoja copiada." /> Sale de tu nombre y tu texto, con la sal <span class="sello select-all"><app-en-grupos [texto]="h.sal" /></span>. <app-copiar [texto]="h.sal" rotulo="Copiar la sal" hecho="Sal copiada." /></dd>
              </div>
            }
            @if (c.registro; as r) {
              <div data-comprobante="registro">
                <dt class="font-semibold text-texto">Tu testigo del registro</dt>
                <dd>{{ r.actas | unidad:'acta':'actas' }} del registro administrativo. La última, con el eslabón <span class="sello select-all"><app-en-grupos [texto]="r.eslabon" /></span>. <app-copiar [texto]="r.eslabon" rotulo="Copiar el eslabón" que="del registro" hecho="Eslabón copiado." /></dd>
              </div>
            }
          </dl>
          <button type="button" data-descargar-comprobantes data-no-imprimir (click)="descargar()" zvBoton="secundario" [tamano]="36" class="mt-4 wrap-anywhere">
            <app-icono nombre="descargar" [tamano]="16" />
            {{ DESCARGAR_COMPROBANTES }}
          </button>
          @if (fallos(); as veces) {
            <p *zvOtraVez="veces" role="alert" data-comprobantes-fallidos class="mt-2 text-pequeno font-semibold text-peligro">{{ sinDescarga(DESCARGAR_COMPROBANTES) }}</p>
          }
        </div>
      </app-desplegable>
    }
  `
})
export class MisComprobantesComponent {
  readonly servicio = inject(PolivozService);
  readonly clase = input('');
  readonly DESCARGAR_COMPROBANTES = DESCARGAR_COMPROBANTES;
  readonly EN_EL_REPOSITORIO = EN_EL_REPOSITORIO;

  readonly comprobantes = computed(() => comprobantesDe(
    { comicio: this.servicio.nombreDelComicio(), casa: this.servicio.nombreDeLaCasa(), persona: this.servicio.miNombre() },
    { acuse: this.servicio.miAcuse(), justificantes: this.servicio.misJustificantes(), testigo: this.servicio.miTestigo(),
      hoja: this.servicio.miHojaFirmada(), registro: this.servicio.miTestigoDelRegistro() }));

  // Si el navegador no deja descargarlos, se dice, en cada intento fallido.
  readonly fallos = signal(0);
  readonly sinDescarga = sinDescarga;
  descargar() {
    const comprobantes = this.comprobantes();
    if (comprobantes && descargarFichero(ficheroDeComprobantes(comprobantes))) this.fallos.set(0);
    else this.fallos.update(n => n + 1);
  }
}
