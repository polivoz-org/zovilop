import { Component, computed, inject, signal } from '@angular/core';
import { PolivozService } from '../../services/polivoz.service';
import { calendarioIcs, ficheroDelCalendario } from '../../services/ics';
import { descargarFichero, sinDescarga } from './descarga';
import { FasesComponent, hitosDelComicio } from './fases.component';
import { IconoComponent } from './icono.component';
import { OtraVezDirective } from './otra-vez.directive';

// El calendario del comicio en un Inicio: las cinco fases con fecha y estado, y
// el botón que las añade al calendario propio. Común a quien participa y a quien
// gobierna la casa. Abre con el filete de las secciones, sin caja. El fichero
// de la agenda se compone aquí, con lo que da el servicio (`datosDeLaAgenda`):
// los Inicios se cargan aparte, e `ics.ts` no viaja en el paquete inicial.
@Component({
  selector: 'app-calendario-del-comicio',
  imports: [OtraVezDirective, FasesComponent, IconoComponent],
  host: { class: 'block' },
  template: `
    <section aria-labelledby="calendario-del-comicio" class="filete">
      <!-- El epígrafe, a la altura de los de las demás secciones: el botón de
           al lado conserva sus 44 px de objetivo, que asoman por arriba y por
           abajo de su renglón sin empujarlo (los márgenes negativos). Si no
           cabe a su lado, baja lo que esos márgenes le quitan, para no
           pisarlo. -->
      <div class="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3.5">
        <h2 id="calendario-del-comicio" class="epigrafe">Calendario</h2>
        <!-- En la Clasificación queda una fecha que apuntar: la del olvido,
             cuando dejan de publicarse los documentos. Pasada, ninguna. -->
        @if (!servicio.documentosCaducados()) {
          <button type="button" data-al-calendario data-no-imprimir (click)="descargarAgenda()"
                  class="enlace inline-flex items-center gap-1.5 min-h-diana -my-3.5 text-left text-pequeno font-semibold text-texto-suave">
            <app-icono nombre="calendario" [tamano]="16" />Añadir a mi calendario
          </button>
        }
      </div>
      <!-- Si el navegador no deja descargarla, se dice, en cada intento
           fallido. -->
      @if (fallos(); as veces) {
        <p *zvOtraVez="veces" role="alert" data-agenda-fallida class="mb-4 text-pequeno font-semibold text-peligro">{{ sinDescarga('Añadir a mi calendario') }}</p>
      }
      <app-fases [hitos]="hitos()" />
    </section>
  `
})
export class CalendarioDelComicioComponent {
  readonly servicio = inject(PolivozService);
  readonly hitos = computed(() => hitosDelComicio(this.servicio));

  readonly fallos = signal(0);
  readonly sinDescarga = sinDescarga;
  descargarAgenda() {
    const datos = this.servicio.datosDeLaAgenda();
    const agenda = datos && { contenido: calendarioIcs(datos), tipo: 'text/calendar;charset=utf-8', nombre: ficheroDelCalendario(datos.comicio) };
    if (agenda && descargarFichero(agenda)) this.fallos.set(0);
    else this.fallos.update(n => n + 1);
  }
}
