import { Component, computed, inject, input } from '@angular/core';
import { PolivozService } from '../../services/polivoz.service';
import { convocatoriaParaDifundir, ofreceLaConvocatoria } from '../../services/convocatoria';
import { CopiarComponent } from './copiar.component';
import { DesplegableComponent } from './desplegable.component';

// La convocatoria del comicio de la sesión, para difundirla fuera de la
// aplicación (`convocatoria.ts`): se copia de una vez y se lee entera,
// plegada, antes de mandarla. Va junto a la clave de alta, que lleva dentro:
// en la configuración del Anfitrión y en el Inicio del Gestor, mientras el
// comicio espera su Registro o está en él (`ofreceLaConvocatoria`). Ese Inicio
// solo enseña la clave, y la convocatoria con ella, mientras algún comicio de
// la casa está en Registro.
//
// Copia lo guardado: un cambio sin guardar en la configuración no sale. Sin
// convocatoria no pinta nada, ni el margen que le da quien lo aloja (`clase`).
//
// Se compone aquí, y no en el servicio: lo usan dos salas que se cargan
// aparte, y el arranque no carga con su texto.
//
// Sin el nombre del comicio en su título, que uno largo partiría: lo dice al
// copiarla. Es la del comicio de la sesión, y en la configuración va justo
// encima de convocar otro: recién convocado, se creería copiada la suya. En
// papel no sale: es una herramienta, no lo que la pantalla documenta.
@Component({
  selector: 'app-convocatoria',
  imports: [CopiarComponent, DesplegableComponent],
  host: { class: 'contents' },
  template: `
    @if (texto(); as texto) {
      <div data-convocatoria data-no-imprimir [class]="clase()">
        <h3 class="text-pequeno font-semibold text-texto">Convocatoria para difundir</h3>
        <p class="nota-campo max-w-lectura">Lo que necesita saber quien participe: qué se plantea, a quién concierne, las fechas y cómo entrar, con la clave de alta. Pégala en un correo electrónico, en un tablón o en un grupo.</p>
        <p class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <app-copiar [texto]="texto" rotulo="Copiar la convocatoria" [hecho]="'Convocatoria de «' + servicio.nombreDelComicio() + '» copiada.'" />
        </p>
        <app-desplegable rotulo="Leer la convocatoria" class="mt-1">
          <p data-texto-de-la-convocatoria class="mt-2 max-w-lectura text-pequeno text-texto whitespace-pre-line wrap-anywhere">{{ texto }}</p>
        </app-desplegable>
      </div>
    }
  `
})
export class ConvocatoriaComponent {
  readonly servicio = inject(PolivozService);
  // Márgenes y filete, a cargo de quien lo aloja.
  readonly clase = input('');
  // Con la dirección de la aplicación y quien coteja en la casa.
  readonly texto = computed(() => {
    const s = this.servicio, calendario = s.calendario();
    if (!calendario || !ofreceLaConvocatoria(s.miRol(), s.fase())) return null;
    return convocatoriaParaDifundir({
      casa: s.nombreDeLaCasa(), comicio: s.nombreDelComicio(), enunciado: s.enunciadoDelComicio(),
      ambito: s.ambitoDe(s.comicioActivo()), calendario, claveDeAlta: s.claveDeCasa(s.casaActiva()), votos: s.config().votosPorParticipante,
      coteja: s.quienCoteja(), enlace: location.origin + location.pathname
    });
  });
}
