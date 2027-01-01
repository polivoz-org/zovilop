import { Component, Injectable, effect, inject, input, signal } from '@angular/core';
import { trasPintar } from './vista';

// El aviso flotante: una frase abajo que dice qué acaba de pasar y se va sola.
//
// Confirma el acto al momento, también para el lector de pantalla. Su
// constancia es otra, fija en la pantalla (una chapa, una fila, un recuento)
// o, si el acto saca de ella, en `ConstanciaDeLlegada`.
//
// La región va siempre puesta y cambia su texto: una región que llega con
// contenido no suele anunciarse. La burbuja lleva `aria-hidden` para no leerse
// dos veces. `polite` y no `alert`: responde a algo recién pulsado.
//
// Duración, desde que se pinta: 3,2 s, o 1,5 s más 300 ms por palabra si es más.
export const DURACION_AVISO = 3200;
export const duracionDe = (mensaje: string) =>
  Math.max(DURACION_AVISO, 1500 + 300 * mensaje.trim().split(/\s+/).filter(Boolean).length);

// Lo que tarda en volver un aviso repetido (ver `di`).
export const REPETICION_AVISO = 100;

// Texto y temporizador, aparte de la vista: la pantalla solo llama a `di()`.
export class Aviso {
  readonly texto = signal('');
  // Con `seQueda`, lo dicho no se retira solo: el de `CopiarComponent`, al
  // lado de su botón. Un campo y no un parámetro: `AvisoDeNavegacion` lo
  // construye la inyección.
  seQueda = false;
  private temporizador: ReturnType<typeof setTimeout> | undefined;
  private veces = 0;

  // El mismo texto otra vez no cambiaría la región, y el lector callaría ante un
  // segundo intento fallido: se vacía y vuelve un instante después, ya pintada
  // la región vacía, como la copia de una huella.
  di(mensaje: string) {
    const repetido = !!mensaje && mensaje === this.texto();
    this.calla();
    if (repetido) this.temporizador = setTimeout(() => this.yaPintado(() => this.poner(mensaje)), REPETICION_AVISO);
    else this.poner(mensaje);
  }

  private poner(mensaje: string) {
    this.texto.set(mensaje);
    if (!this.seQueda) this.yaPintado(() => { this.temporizador = setTimeout(() => this.texto.set(''), duracionDe(mensaje)); });
  }

  // Los dos plazos se cuentan con la pantalla ya pintada, que en un aparato
  // lento tarda. Si entre medias se ha dado o callado otro aviso, el de antes
  // ya no hace nada.
  private yaPintado(seguir: () => void) {
    const vez = this.veces;
    trasPintar(() => { if (vez === this.veces) seguir(); });
  }

  // Lo retira antes de tiempo, cuando lo que dice ya no vale.
  calla() {
    clearTimeout(this.temporizador);
    this.veces++;
    this.texto.set('');
  }
}

// El de la aplicación, para lo que se dice al llegar a una pantalla: por qué no
// se abrió la que se pedía o qué pasó en la anterior. Lo pinta la raíz, fuera
// del router-outlet.
//
// Habla de la llegada a una página: la primera a la que se llega tras darlo,
// sea en la navegación en curso (un guardián, una errata) o en la siguiente
// (acceder desde Espacios). Llegar después a otra lo retira: «estás en
// Inicio» no se dice ya en Transparencia. Otra consulta u otro fragmento, como
// otro documento de Transparencia, no son otra página.
@Injectable({ providedIn: 'root' })
export class AvisoDeNavegacion extends Aviso {
  private pagina: string | null = null;

  override di(mensaje: string) {
    super.di(mensaje);
    this.pagina = null;
  }

  // La raíz le dice cada llegada, con su dirección entera.
  llegaA(url: string) {
    const pagina = url.split(/[?#]/)[0];
    if (this.pagina === null) this.pagina = pagina;
    else if (pagina !== this.pagina) this.calla();
  }
}

// La constancia de un acto que no deja otra a quien lo hizo: el olvido, que
// cierra su sesión y lo saca de la casa, donde ya no puede comprobarlo. No se
// va sola: se queda arriba, en la página a la que se llega, hasta que se
// descarta («Entendido») o se va a otra. La pinta la raíz, como el aviso de la
// sesión no recuperada, y dice también que el navegador no la conservó
// (`aLaPuerta`, en `app.routes.ts`).
@Injectable({ providedIn: 'root' })
export class ConstanciaDeLlegada extends AvisoDeNavegacion {
  override seQueda = true;
}

// Se queda por encima de la navegación del teléfono y de los avisos de la raíz:
// sus alturas las reservan `--reserva-abajo` (armazón) y `--reserva-avisos`
// (raíz); sin ellas valen cero.
@Component({
  selector: 'app-aviso',
  // Sin caja propia: se posiciona respecto a la ventana.
  host: { class: 'contents' },
  template: `
    <div role="status" aria-live="polite" class="sr-only">{{ texto() }}</div>
    @if (texto()) {
      <!-- Centrada con 16 px de margen o la zona segura, sin capturar
           clics. No se imprime: saldría en cada hoja. -->
      <div class="fixed entre-bordes bottom-[calc(var(--reserva-abajo,0px)+var(--reserva-avisos,0px)+1rem)] z-50 flex justify-center pointer-events-none print:hidden">
        <div aria-hidden="true" data-burbuja class="burbuja animate-fade-in">
          {{ texto() }}
        </div>
      </div>
    }
  `
})
export class AvisoComponent {
  readonly texto = input('');
  // Lo que dice un acto releva a lo que se dijo al llegar: la burbuja de la
  // raíz va en el mismo sitio, se pinta después y taparía esta.
  private readonly alLlegar = inject(AvisoDeNavegacion);
  readonly relevo = effect(() => { if (this.texto()) this.alLlegar.calla(); });
}
