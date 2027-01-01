import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PolivozService } from '../../services/polivoz.service';
import { fechaCorta, fechaDelLimite, fechaEnZona } from '../../services/calendario';
import type { Frontera } from '../../services/calendario';
import { IconoComponent } from './icono.component';
import { DesplegableComponent } from './desplegable.component';
import { Armazon } from './armazon';
import { TRANSPARENCIA_SIN_COTEJO } from './rotulos';

// Un documento: si se publica ahora y la fecha, en trozos que no se parten por
// dentro («publicado el 08/10,», «hasta el 06/04/2027»): sus espacios no parten
// renglón (`unido`).
interface Documento {
  nombre: string;
  fragmento: string;
  publicado: boolean;
  cuando: string[];
}
const unido = (trozo: string) => trozo.replaceAll(' ', '\u00a0');

// El registro es de la casa, y no de un comicio: está siempre publicado.
const REGISTRO: Documento = { nombre: 'Registro administrativo', fragmento: 'administracion', publicado: true, cuando: ['de la casa'] };

// Los documentos públicos del comicio en un Inicio, cada uno con su estado («se
// publicará el…», «publicado el…, hasta el…», «ya no, desde el…») y, al pie, el
// registro administrativo de la casa. Cada publicado es un enlace que ocupa su
// fila; los demás, en gris, porque aún no se publican o ya no, y con el sitio
// de la flecha guardado, para que las fechas (`data-cuando`) casen.
//
// Se leen en Transparencia, y a quien no se le abriría (el alta sin cotejar, que
// no lee la casa) no se le enlaza ninguno: sus filas van en gris, también la
// del registro, y debajo se dice por qué (`TRANSPARENCIA_SIN_COTEJO`). Lo
// pregunta con la regla de su guardián (`Armazon.abriria`): enlazados, cada uno
// la devolvería a Inicio con ese mismo aviso.
//
// Todas las filas tienen la misma forma (`fila-documento`, styles.css): sitio,
// nombre, fecha y flecha en un renglón y, en una columna estrecha, la fecha
// bajo el nombre. Sin esa forma, cada fecha se partiría por donde le tocara
// («hasta / el 06/04/2027»). Cómo se parte lo que ni así cabe lo dice la hoja.
//
// Una sección del Inicio, como las demás: abre con su filete y lleva su
// epígrafe debajo. Va al lado de lo propio de quien participa o de los accesos
// de quien gobierna la casa. Tras «Por qué» (`porque`), que se oye con el
// título, va plegado lo que quien mira firma en el registro.
@Component({
  selector: 'app-documentos-publicos',
  imports: [RouterLink, IconoComponent, DesplegableComponent],
  host: { class: 'block' },
  template: `
    <section aria-labelledby="documentos-publicos" data-documentos class="filete">
      <!-- Menos aire que bajo los demás epígrafes: cada fila ya lleva el
           suyo, hasta su alto de objetivo táctil. -->
      <h2 id="documentos-publicos" class="epigrafe mb-1">Documentos públicos</h2>
      <ul role="list" class="@container/documentos">
        @for (d of documentos(); track d.fragmento) {
          <li [class]="d === REGISTRO ? 'mt-2 pt-2 border-t border-borde' : ''">
            @if (d.publicado && seAbre()) {
              <a routerLink="/auditoria" [fragment]="d.fragmento" class="fila-documento">
                <span class="font-semibold text-texto">{{ d.nombre }}@if (d !== REGISTRO) {<span class="sr-only">,</span>}</span>
                <span data-cuando class="text-micro text-texto-suave">@for (t of d.cuando; track $index) {{{ $first ? '' : ' ' }}<span>{{ t }}</span>}</span>
                <app-icono nombre="angulo-derecha" [tamano]="16" clase="text-texto-suave flecha" />
              </a>
            } @else {
              <div class="fila-documento">
                <span class="text-texto-suave">{{ d.nombre }}@if (d !== REGISTRO) {<span class="sr-only">,</span>}</span>
                <span data-cuando class="text-micro text-texto-suave">@for (t of d.cuando; track $index) {{{ $first ? '' : ' ' }}<span>{{ t }}</span>}</span>
              </div>
            }
          </li>
        }
      </ul>
      @if (!seAbre()) {
        <p data-sin-transparencia class="mt-2 max-w-lectura text-pequeno text-texto">{{ TRANSPARENCIA_SIN_COTEJO }}.</p>
      }
      @if (porque()) {
        <app-desplegable nota="plegada" de="documentos-publicos" class="mt-2 dedo:mt-3">
          <p>{{ porque() }}</p>
        </app-desplegable>
      }
    </section>
  `
})
export class DocumentosPublicosComponent {
  private readonly servicio = inject(PolivozService);
  private readonly armazon = inject(Armazon);
  readonly porque = input('');
  readonly TRANSPARENCIA_SIN_COTEJO = TRANSPARENCIA_SIN_COTEJO;
  readonly REGISTRO = REGISTRO;

  // Si Transparencia, donde se leen, se abriría a esta sesión.
  readonly seAbre = computed(() => this.armazon.abriria('/auditoria'));

  // Los cuatro documentos del comicio y, al pie, el registro de la casa. El
  // censo se publica al abrirse la Votación, cuando ya no puede cambiar; los
  // otros tres, a la vez al concluir, porque una clasificación provisional
  // influiría en quien vota tarde. El olvido programado retira los cuatro.
  readonly documentos = computed<Documento[]>(() => {
    const s = this.servicio;
    const c = s.calendario();
    if (!c) return [REGISTRO];
    // Con el año si no es el de hoy: el olvido puede caer el año siguiente.
    const hoy = fechaEnZona(c.huso, s.ahora());
    const corta = (fecha: string) => fechaCorta(fecha, hoy);
    const olvido = corta(s.fechaDelOlvido());
    const documento = (nombre: string, fragmento: string, frontera: Frontera, publicado: boolean): Documento => {
      const desde = corta(fechaDelLimite(c, frontera)), caducado = s.documentosCaducados();
      const cuando = caducado ? ['ya no,', `desde el ${olvido}`]
        : publicado ? [`publicado el ${desde},`, `hasta el ${olvido}`] : [`se publicará el ${desde}`];
      return { nombre, fragmento, publicado: publicado && !caducado, cuando: cuando.map(unido) };
    };
    return [
      documento('Participantes', 'participantes', 'finPublicacion', s.censoPublico()),
      documento('Contribuciones', 'contribuciones', 'finVotacion', s.resultadosPublicos()),
      documento('Comparaciones', 'comparaciones', 'finVotacion', s.resultadosPublicos()),
      documento('Referentes', 'referentes', 'finVotacion', s.resultadosPublicos()),
      REGISTRO
    ];
  });
}
