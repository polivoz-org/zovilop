import { Component, computed, input } from '@angular/core';

// Repertorio de iconos: el único `<svg>` de las plantillas. Casi todos son de
// Heroicons, con licencia MIT, que viaja con ellos
// (`public/licencias/heroicons/`). Propios son la pajarita, el sobre con «+»,
// el de restablecer y el sello de dominio público.
//
// Retícula de 24 y trazo de 1,75 para todos, con la compensación óptica en el
// repertorio (la estrella, a 2,5).
//
// El tamaño (`tamano`) sigue a la letra con que va en su renglón, la mayor de
// su control o de su caja (la del rótulo, no la de su nota):
//
//   · 12 o 14 junto a la menuda;
//   · 16 junto a la pequeña;
//   · 20 junto a la de leer y a la de entradilla;
//   · 24 junto a un título mayor, como el del sello de 40 de los carteles
//     (`cartel.component.ts`).
//
// Algunos van a la medida de lo suyo, y no de su letra: la señal de una
// entrada de menú y la de un aviso, de 20 (`recuadro.component.ts`); el sello
// de «Dominio público», que es una imagen entera, y el ángulo de lo que se
// despliega, de 16, como la flecha de los desplegables (`lista.component.ts`).
// Lo mide `legible`.
//
// Siempre `aria-hidden`: lo dice el texto o el nombre accesible del control.
//
// Las flechas de navegación llevan `flecha`, la utilidad que las mueve al
// pasar el ratón o recibir el foco.
export type NombreIcono = 'usuario' | 'contribucion' | 'balanza' | 'estrella'
  | 'llave' | 'llave-inglesa' | 'corazon' | 'pajarita'
  | 'interrogacion' | 'engranaje' | 'documento' | 'candado'
  | 'aviso' | 'reloj' | 'calendario'
  | 'cerrar' | 'visto' | 'flecha-derecha' | 'flecha-izquierda' | 'flecha-abajo' | 'flecha-fuera'
  | 'angulo-derecha' | 'angulo-izquierda' | 'angulo-abajo' | 'angulo-arriba'
  | 'sobre' | 'sobre-nuevo' | 'libro' | 'peligro' | 'descargar' | 'info'
  | 'casa' | 'puntos' | 'salir' | 'cotejo' | 'cuadricula' | 'dominio-publico'
  | 'restablecer';

type TamanoIcono = 12 | 14 | 16 | 20 | 24;

interface Dibujo {
  // Los trazos, cada uno un `d`.
  trazos: string[];
  // La compensación óptica, cuando el dibujo la pide.
  grosor?: number;
}

const DIBUJOS: Record<NombreIcono, Dibujo> = {
  'usuario': { trazos: ['M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z', 'M12 14a7 7 0 0 0-7 7h14a7 7 0 0 0-7-7Z'] },
  'contribucion': { trazos: ['M11 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-5', 'M17.586 3.586a2 2 0 1 1 2.828 2.828L11.828 15H9v-2.828l8.586-8.586Z'] },
  'balanza': { trazos: ['M3 6l3 1m0 0-3 9a5 5 0 0 0 6 0M6 7l3 9M6 7l6-2m6 2 3-1m-3 1-3 9a5 5 0 0 0 6 0M18 7l3 9m-3-9-6-2m0-2v2m0 16V5m0 16H9m3 0h3'] },
  'estrella': { grosor: 2.5, trazos: ['M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 0 0 .95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 0 0-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 0 0-1.176 0l-3.976 2.888c-.783.57-1.838-.196-1.538-1.118l1.518-4.674a1 1 0 0 0-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 0 0 .951-.69l1.519-4.674Z'] },
  'llave': { trazos: ['M15.75 5.25a3 3 0 0 1 3 3m3 0a6 6 0 0 1-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1 1 21.75 8.25Z'] },
  'llave-inglesa': { trazos: ['M21.75 6.75a4.5 4.5 0 0 1-4.884 4.484c-1.076-.091-2.264.071-2.95.904l-7.152 8.684a2.548 2.548 0 1 1-3.586-3.586l8.684-7.152c.833-.686.995-1.874.904-2.95a4.5 4.5 0 0 1 6.336-4.486l-3.276 3.276a3.004 3.004 0 0 0 2.25 2.25l3.276-3.276c.256.565.398 1.192.398 1.852Z', 'M4.867 19.125h.008v.008h-.008v-.008Z'] },
  'corazon': { trazos: ['M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z'] },
  'pajarita': { trazos: ['M11.2 9.5h1.6A1.2 1.2 0 0 1 14 10.7v2.6a1.2 1.2 0 0 1-1.2 1.2h-1.6A1.2 1.2 0 0 1 10 13.3v-2.6a1.2 1.2 0 0 1 1.2-1.2Z',
    'M10 10.5C7.5 9.5 4 6.5 2.5 5.5 1.3 4.9 1 5.8 1 7v10c0 1.2.3 2.1 1.5 1.5 1.5-1 5-4 7.5-5',
    'M14 10.5c2.5-1 6-4 7.5-5 1.2-.6 1.5.3 1.5 1.5v10c0 1.2-.3 2.1-1.5 1.5-1.5-1-5-4-7.5-5', 'M9.5 12H5', 'M14.5 12H19'] },
  'interrogacion': { trazos: ['M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z'] },
  'engranaje': { trazos: ['M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 0 1 0 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 0 1 0-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281Z', 'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z'] },
  'documento': { trazos: ['M9 12h6m-6 4h6m2 5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2Z'] },
  'candado': { trazos: ['M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z'] },
  'aviso': { trazos: ['M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z'] },
  'info': { trazos: ['M11.25 11.25l.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z'] },
  'peligro': { trazos: ['M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z'] },
  'reloj': { trazos: ['M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z'] },
  'calendario': { trazos: ['M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5'] },
  'cerrar': { trazos: ['M6 18 18 6M6 6l12 12'] },
  'visto': { trazos: ['m4.5 12.75 6 6 9-13.5'] },
  'flecha-derecha': { trazos: ['M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3'] },
  'flecha-izquierda': { trazos: ['M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18'] },
  // Lo que lleva más abajo en la misma pantalla: la derecha, girada.
  'flecha-abajo': { trazos: ['M19.5 13.5 12 21m0 0-7.5-7.5M12 21V3'] },
  // Enlace que abre otra pestaña.
  'flecha-fuera': { trazos: ['m4.5 19.5 15-15m0 0H8.25m11.25 0v11.25'] },
  'angulo-derecha': { trazos: ['m8.25 4.5 7.5 7.5-7.5 7.5'] },
  'angulo-izquierda': { trazos: ['M15.75 19.5 8.25 12l7.5-7.5'] },
  'angulo-abajo': { trazos: ['m19.5 8.25-7.5 7.5-7.5-7.5'] },
  'angulo-arriba': { trazos: ['m4.5 15.75 7.5-7.5 7.5 7.5'] },
  'sobre': { trazos: ['M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.243a2.25 2.25 0 0 1-1.07 1.916l-7.5 4.615a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.916V6.75'] },
  // Sobre con «+»: escribir a alguien del directorio.
  'sobre-nuevo': { trazos: ['M3.4 7.2h9.6M3.4 7.2A1.4 1.4 0 0 0 2 8.6v8.2a1.4 1.4 0 0 0 1.4 1.4h13.9a1.4 1.4 0 0 0 1.4-1.4V12', 'm2.4 7.7 6.2 4.6a2.7 2.7 0 0 0 3.4 0l1.9-1.4', 'M2.6 17.5l5.5-4.8', 'M18 17.5l-5.5-4.8', 'M22.6 6.7a4.3 4.3 0 1 1-8.6 0 4.3 4.3 0 0 1 8.6 0Z', 'M15.9 6.7h4.8M18.3 4.3v4.8'] },
  'libro': { trazos: ['M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25'] },
  'descargar': { trazos: ['M12 10v6m0 0-3-3m3 3 3-3m2 8H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2Z'] },
  // Los del menú (Inicio, «Más», cerrar sesión, Verificación, Espacios),
  // de trazo, para no pesar más que los demás en la fila de abajo.
  'casa': { trazos: ['m2.25 12 8.954-8.955a1.126 1.126 0 0 1 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25'] },
  'puntos': { trazos: ['M6.75 12a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0ZM12.75 12a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0ZM18.75 12a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Z'] },
  'salir': { trazos: ['M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15m3 0 3-3m0 0-3-3m3 3H9'] },
  'cotejo': { trazos: ['M9 12.75 11.25 15 15 9.75M21 12c0 1.268-.63 2.39-1.593 3.068a3.745 3.745 0 0 1-1.043 3.296 3.745 3.745 0 0 1-3.296 1.043A3.745 3.745 0 0 1 12 21c-1.268 0-2.39-.63-3.068-1.593a3.746 3.746 0 0 1-3.296-1.043 3.745 3.745 0 0 1-1.043-3.296A3.745 3.745 0 0 1 3 12c0-1.268.63-2.39 1.593-3.068a3.745 3.745 0 0 1 1.043-3.296 3.746 3.746 0 0 1 3.296-1.043A3.746 3.746 0 0 1 12 3c1.268 0 2.39.63 3.068 1.593a3.746 3.746 0 0 1 3.296 1.043 3.746 3.746 0 0 1 1.043 3.296A3.745 3.745 0 0 1 21 12Z'] },
  'cuadricula': { trazos: ['M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25A2.25 2.25 0 0 1 13.5 18v-2.25Z'] },
  // Volver a los valores de fábrica: una vuelta hacia atrás.
  'restablecer': { trazos: ['M4.27 14.07A8 8 0 1 0 6.34 6.34', 'M6.34 2.34v4h4'] },
  // Sello de dominio público: la «C» del derecho de autor, tachada.
  'dominio-publico': { trazos: ['M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18Z', 'M15.2 9.3A3.6 5.3 0 1 0 15.2 14.7', 'M5.6 18.4 18.4 5.6'] },
};

const TAMANOS: Record<TamanoIcono, string> = {
  12: 'w-3 h-3', 14: 'w-3.5 h-3.5', 16: 'w-4 h-4', 20: 'w-5 h-5', 24: 'w-6 h-6'
};

@Component({
  selector: 'app-icono',
  host: { class: 'contents' },
  template: `
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" [class]="claseFinal()"
      fill="none" stroke="currentColor" [attr.stroke-width]="grosor()"
      stroke-linecap="round" stroke-linejoin="round">
      @for (d of dibujo().trazos; track $index) {
        <path [attr.d]="d" />
      }
    </svg>
    @if (unida()) {&#8288;}
  `
})
export class IconoComponent {
  readonly nombre = input.required<NombreIcono>();
  readonly tamano = input<TamanoIcono>(24);
  // Clases adicionales (color, giro, transición). Si fija `w-`/`h-`, sustituye
  // al tamaño: solo la flecha de los enlaces que salen, que crece con el ancho
  // como su texto (`sm:w-5`).
  readonly clase = input('');

  readonly dibujo = computed(() => DIBUJOS[this.nombre()]);
  readonly grosor = computed(() => this.dibujo().grosor ?? 1.75);
  // Tras una imagen cabe un salto de renglón, también ante un punto: Safari lo
  // da, y el signo que sigue a un enlace que sale abriría el renglón siguiente.
  // Los une un U+2060, como en `signos.ts`. En una fila flexible (la ayuda) no
  // hace falta, y sería una pieza más.
  readonly unida = computed(() => this.nombre() === 'flecha-fuera' && /\binline\b/.test(this.clase()));
  readonly claseFinal = computed(() => {
    const c = this.clase();
    return /\b[wh]-/.test(c) ? c : `${TAMANOS[this.tamano()]} ${c}`.trim();
  });
}

// El mismo dibujo fuera de una plantilla, para el marcado que no pinta Angular:
// el de los manuales pasa por su saneado, que quitaría el `<svg>`, y se le
// añade ya pintado (`manual.component.ts`).
export function iconoSuelto(doc: Document, nombre: NombreIcono, tamano: TamanoIcono, clase = ''): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const dibujo = DIBUJOS[nombre];
  const svg = doc.createElementNS(NS, 'svg');
  const atributos = { 'aria-hidden': 'true', focusable: 'false', viewBox: '0 0 24 24', class: `${TAMANOS[tamano]} ${clase}`.trim(),
    fill: 'none', stroke: 'currentColor', 'stroke-width': String(dibujo.grosor ?? 1.75), 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
  for (const [nombreDelAtributo, valor] of Object.entries(atributos)) svg.setAttribute(nombreDelAtributo, valor);
  for (const d of dibujo.trazos) {
    const trazo = doc.createElementNS(NS, 'path');
    trazo.setAttribute('d', d);
    svg.append(trazo);
  }
  return svg;
}
