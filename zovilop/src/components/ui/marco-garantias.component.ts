import { Component } from '@angular/core';
import { DIAS_DE_OLVIDO } from '../../services/reglas';
import { IconoComponent } from './icono.component';

// Las cinco garantías fijas, comunes a todas las casas.
interface Garantia { titulo: string; texto: string; valor: string; }

@Component({
  selector: 'app-marco-garantias',
  imports: [IconoComponent],
  host: { class: 'block' },
  template: `
    <!-- En filas con filete, como los asientos de un registro: la garantía,
         su valor y el candado en un renglón, y su porqué debajo, a lo ancho.
         Título y porqué son hermanos: la fila se lee entera desde cualquiera
         de los dos. El título evita dejar una palabra sola en un renglón.
         Lista y porqué se limitan a «max-w-lectura», cada uno en su letra. -->
    <ul role="list" class="filas-separadas border-y border-borde max-w-lectura">
      @for (g of garantias; track g.titulo) {
        <li class="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1 py-4">
          <h3 class="text-pequeno font-semibold text-texto [text-wrap-style:pretty]">{{ g.titulo }}</h3>
          <span class="flex items-center gap-2 text-pequeno font-semibold text-texto tabular-nums">
            {{ g.valor }}
            <app-icono nombre="candado" [tamano]="16" clase="text-texto-suave" />
          </span>
          <p class="col-span-2 max-w-lectura text-pequeno text-texto-suave">{{ g.texto }}</p>
        </li>
      }
    </ul>
  `
})
export class MarcoGarantiasComponent {
  readonly garantias: readonly Garantia[] = [
    {
      // El antifaz va primero: es lo que más parece un ajuste.
      // «la espera», unidas, para que no quede una palabra sola en su renglón.
      titulo: 'Firmas difuminadas mientras corre la\u00a0espera',
      texto: 'Al votar, las dos firmas van tapadas hasta que se cumple la espera del duelo. Entonces se destapan a la vez, se haya elegido lado o no. Así, se lee lo que se dice antes de saber quién lo dice.',
      valor: 'SÍ'
    },
    {
      titulo: 'Olvido programado',
      texto: 'Vencido el plazo, los documentos de cada comicio dejan de publicarse. No se borra nada: la casa los conserva.',
      // El plazo es el mismo en todo comicio: nadie lo ajusta.
      valor: `${DIAS_DE_OLVIDO} días`
    },
    {
      titulo: 'Auditoría pública',
      texto: 'Toda la casa ve qué comicios hay y a quién concierne cada uno. En cualquiera puede leer su registro administrativo en todo momento y, cuando se publican, su censo, sus contribuciones, sus comparaciones y sus referentes, y comprobarlos por su cuenta. Firmar y votar es solo de su censo.',
      valor: 'SÍ'
    },
    {
      // Sin interruptor: un canal de denuncia no debe poder cerrarlo una
      // sola persona.
      titulo: 'Mensajería interna',
      texto: 'Cualquier miembro de una casa puede escribir a otro de la suya y dar aviso de lo que no funcione. El canal está siempre abierto: no lo cierran ni el Anfitrión ni la Dirección del servicio.',
      valor: 'SÍ'
    },
    {
      // El soporte no se autoriza ni se revoca, solo se anuncia: si se pudiera
      // revocar, una persona no elegida podría dejar sin ayuda a su casa.
      titulo: 'Soporte técnico a distancia',
      texto: 'La ayuda del servicio no espera a que nadie la autorice. Un Técnico de visita alcanza los documentos públicos, el registro administrativo y los avisos de la casa, y puede nombrar otro Anfitrión. Mientras dura la visita, el Inicio de cada miembro de la casa la anuncia con su motivo y, al terminar, le dice lo que firmó en ella.',
      valor: 'SÍ'
    }
  ];
}
