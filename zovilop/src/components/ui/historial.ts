import { Injectable } from '@angular/core';
import type { DestroyRef } from '@angular/core';
import type { NavigationStart } from '@angular/router';
import { guardarEn, leerGuardado } from '../../services/sesion';

// La posición de cada entrada del historial, para que «atrás» y «adelante»
// vuelvan a ella. El navegador no puede hacerlo (`scrollRestoration` manual):
// la pantalla de destino se monta después y colocaría la que se va.
//
// Cada entrada guarda su clave en su estado, que el enrutador conserva. El
// número de navegación no sirve: cambia en cada visita y se reinicia al
// recargar.
//
// Con el sitio, lo que la pantalla quiere conservar de sí (`retratarse`): la
// portada, su duelo jugado; las listas, su búsqueda, su filtro y su tramo. Sin
// guardarlo, volverían a su estado inicial, de otro alto, y el sitio caería
// donde no se dejó.
const CLAVE = 'zvSitio';

// Un campo de un retrato, si tiene la forma pedida: lo guardado no es de fiar.
export function delRetrato<T>(retrato: unknown, campo: string, es: (v: unknown) => v is T): T | undefined {
  if (typeof retrato !== 'object' || retrato === null) return undefined;
  const v = (retrato as Record<string, unknown>)[campo];
  return es(v) ? v : undefined;
}
// Lo que suelen retratar las listas: lo buscado, con un tope holgado, y el
// tramo a la vista.
export const esBusqueda = (v: unknown): v is string => typeof v === 'string' && v.length <= 500;
export const esTramo = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0;

// Los sitios se guardan en la pestaña al ocultarla, con su retrato si lo
// tienen, para sobrevivir a una recarga (también la del teléfono al
// descartarla). Solo los últimos cien.
const GUARDADO = 'zovilop.sitios';
const TOPE = 100;

// Gestos del usuario que detienen la recolocación.
const TOMAS = ['wheel', 'touchstart', 'keydown', 'pointerdown'];

@Injectable({ providedIn: 'root' })
export class Historial {
  private readonly sitios = new Map<string, number>();
  // Lo que guarda de sí cada pantalla que se retrata, por la misma clave.
  private readonly retratos = new Map<string, unknown>();
  // Cómo se retrata la pantalla en curso, si se retrata.
  private retrato?: () => unknown;
  // La entrada a la que se vuelve, mientras se monta su pantalla.
  private vuelta?: string;
  private clave = '';
  // Destino de la navegación en curso y de la pantalla ya llegada, por
  // separado: la llegada puede pintarse con la siguiente ya empezada.
  private objetivo: number | null = null;
  private llegada: number | null = null;
  // El sitio que se está recolocando, mientras dura.
  private destino: number | null = null;
  private soltar?: () => void;

  // Si la pantalla vuelve a un sitio guardado. Entonces la coloca la raíz y se
  // omiten los saltos de llegada (sección de los manuales, fragmento de las
  // configuraciones, de la ayuda y del perfil).
  deVuelta = false;

  constructor() {
    history.scrollRestoration = 'manual';
    for (const [clave, y, ...retrato] of Historial.leer()) {
      this.sitios.set(clave, y);
      if (retrato.length) this.retratos.set(clave, retrato[0]);
    }
    const guardar = () => {
      this.recordar();
      const guardados = [...this.sitios].slice(-TOPE)
        .map(([clave, y]) => this.retratos.has(clave) ? [clave, y, this.retratos.get(clave)] : [clave, y]);
      // Sin almacén, duran lo que la página.
      guardarEn(GUARDADO, guardados);
    };
    window.addEventListener('pagehide', guardar);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') guardar(); });
  }

  // Lo guardado no es de fiar: solo se admiten la clave y la altura, y tras
  // ellas el retrato, que revisa su pantalla.
  private static leer(): [string, number, ...unknown[]][] {
    return leerGuardado(GUARDADO, guardado => Array.isArray(guardado) ? guardado.filter((fila): fila is [string, number, ...unknown[]] =>
      Array.isArray(fila) && typeof fila[0] === 'string' && Number.isFinite(fila[1])) : [], []);
  }

  // Guarda el sitio de la entrada que se deja, al final, entre los recientes,
  // con el retrato de la pantalla si lo hay. Mientras se recoloca, guarda el
  // destino: la altura actual sería la de la espera.
  recordar() {
    if (!this.clave) return;
    this.sitios.delete(this.clave);
    this.sitios.set(this.clave, this.destino ?? window.scrollY);
    if (this.retrato) this.retratos.set(this.clave, this.retrato());
  }

  // La pantalla que quiere volver como se dejó se retrata al montarse: da cómo
  // retratarla, y el retrato se toma con su sitio cada vez que se guarda este.
  // Recibe el de su entrada si se vuelve a ella («atrás», «adelante» o al
  // recargar), y si no, nada. Lo guardado no es de fiar: lo revisa ella.
  //
  // Se entrega una vez. No basta con entregarlo antes de llegar: una sección
  // de Transparencia se monta al pintarse la sala, ya terminada la
  // navegación. Y la que se monte después en la misma entrada ya no lo recibe.
  retratarse(retrato: () => unknown, destruir: DestroyRef): unknown {
    this.retrato = retrato;
    destruir.onDestroy(() => { if (this.retrato === retrato) this.retrato = undefined; });
    const vuelta = this.vuelta;
    this.vuelta = undefined;
    return vuelta === undefined ? undefined : this.retratos.get(vuelta);
  }

  // Al salir (no en las navegaciones quietas). Solo hay sitio guardado con
  // «atrás», «adelante» o al recargar (primera navegación); las demás estrenan
  // entrada.
  salir(evento: NavigationStart) {
    this.recordar();
    this.soltar?.();
    const vuelve = evento.navigationTrigger === 'popstate' || !this.clave;
    const clave = vuelve ? evento.restoredState?.[CLAVE] : undefined;
    this.vuelta = typeof clave === 'string' ? clave : undefined;
    this.objetivo = (this.vuelta === undefined ? undefined : this.sitios.get(this.vuelta)) ?? null;
  }

  // Si la página se acaba de cargar en una entrada a la que ya se había llegado
  // y de la que la pestaña no guarda el sitio: el navegador la ha traído de
  // vuelta con su historial y sin su almacén.
  get sinMemoria(): boolean {
    return !this.clave && this.vuelta !== undefined && !this.sitios.has(this.vuelta);
  }

  // Al terminar cualquier navegación, también las quietas, que reescriben el
  // estado: se devuelve la clave a la entrada, o recibe una nueva.
  llegar(quieta: boolean) {
    // `vuelta` sigue hasta que una pantalla la recoja (`retratarse`) o empiece
    // la navegación siguiente (`salir`).
    const estado: Record<string, unknown> = history.state ?? {};
    let clave = estado[CLAVE];
    if (typeof clave !== 'string') {
      // La quieta conserva la clave. La nueva es aleatoria: basta con que no se
      // repita en la pestaña.
      clave = quieta && this.clave ? this.clave : Math.random().toString(36).slice(2, 10);
      history.replaceState({ ...estado, [CLAVE]: clave }, '');
    }
    this.clave = clave as string;
    if (quieta) return;
    this.llegada = this.objetivo;
    this.objetivo = null;
    this.deVuelta = this.llegada !== null;
  }

  // Si la navegación falla, el enrutador reescribe la entrada sin estado: se le
  // devuelve la clave para que «atrás» no empiece arriba. Solo si no tiene
  // ninguna: si la tiene, es otra entrada (un guardián desvió la vuelta).
  reponer() {
    const estado: Record<string, unknown> = history.state ?? {};
    if (this.clave && typeof estado[CLAVE] !== 'string') history.replaceState({ ...estado, [CLAVE]: this.clave }, '');
  }

  // Coloca la pantalla llegada en su sitio, si lo tiene, y dice si lo ha hecho.
  // El contenido tardío (el documento de un manual) alarga la página: se
  // recoloca al crecer hasta un gesto del usuario, la siguiente navegación o
  // diez segundos. Mientras la pantalla dice que aún le falta lo suyo
  // (`aria-busy`), no se mueve: su relleno no llega a esa altura, y bajar a
  // medias dejaría fuera de la vista el texto de la espera, y con él el foco.
  colocar(): boolean {
    const y = this.llegada;
    this.llegada = null;
    if (y === null) return false;
    this.soltar?.();
    this.destino = y;
    const ir = () => {
      if (this.destino !== null && !document.querySelector('main[aria-busy="true"]')) window.scrollTo(0, this.destino);
    };
    ir();
    const vigia = new ResizeObserver(ir);
    vigia.observe(document.body);
    const parar = () => this.soltar?.();
    TOMAS.forEach(t => window.addEventListener(t, parar, { capture: true, passive: true }));
    const plazo = setTimeout(parar, 10_000);
    this.soltar = () => {
      vigia.disconnect();
      clearTimeout(plazo);
      TOMAS.forEach(t => window.removeEventListener(t, parar, { capture: true }));
      this.destino = null;
      this.soltar = undefined;
    };
    return true;
  }

  // Lo que la raíz desplaza tras colocar la pantalla, para que se vea el foco,
  // pasa a ser su sitio mientras se recoloca. Si no, el vigía la devolvería al
  // sitio que se dejó con su primer aviso, al fotograma siguiente, y el título
  // traído a la vista volvería bajo la navegación de abajo, con el foco.
  moverA(y: number) {
    if (this.destino !== null) this.destino = y;
  }
}
