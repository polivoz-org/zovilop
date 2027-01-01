import { Injectable, computed, inject, signal } from '@angular/core';
import { ActivatedRouteSnapshot, NavigationEnd, Route, Router } from '@angular/router';
import type { CanActivateFn } from '@angular/router';
import { PolivozService } from '../../services/polivoz.service';
import type { NombreIcono } from './icono.component';
import type { Rol } from '../../services/tipos';
import { remEnPx } from './vista';

// El armazón de la aplicación: la barra de arriba, la navegación de abajo en el
// teléfono y sus destinos.
//
// Los destinos se derivan de las rutas: cada una declara su entrada de menú
// (`data.menu`) y se ofrecen las que su guardián abriría ahora. Cada guardián
// lleva la decisión que aplica (`Guardian`), y el menú pregunta esa misma, sin
// sus efectos: no pueden discrepar. El orden es el de las rutas.
//
// La portada, el acceso, el manifiesto y la metodología van sin armazón
// (`data.armazon: false`); votar y publicar lo quieren concentrado en el
// teléfono (`data.concentrado`): sin navegación abajo, con la salida arriba.

// El menú de quien participa (también Gestor y Anfitrión en modo participación)
// o el del rol que se ejerce.
type Contexto = 'participacion' | Exclude<Rol, 'Participante'>;

// La entrada de menú de una ruta: rótulo, icono, en qué menús es destino y
// en cuáles va a «Más» en el teléfono. La del Inicio de cada menú lo dice
// (`inicio`): de ahí sale adónde lleva «Inicio», y no de una lista aparte.
export interface EntradaDeMenu {
  readonly rotulo: string;
  readonly icono: NombreIcono;
  readonly en: readonly Contexto[];
  readonly enMas?: readonly Contexto[];
  readonly inicio?: true;
}

// El icono del modo participación, el mismo en el menú de la cuenta y en el
// botón de `app-cambio-de-modo`: la balanza de la sala de votación. La persona
// ya es la de «Mi perfil».
export const ICONO_DEL_MODO_PARTICIPACION: NombreIcono = 'balanza';

// Lo que decide una sala para esta sesión, sin efectos: se abre (y, si es una
// función de rol o el Inicio de participación, en qué modo deja la sesión), o
// lleva a otra parte: al acceso, sin sesión, diciendo para qué roles es; o, con
// ella, a Inicio o a Espacios, con el aviso de por qué.
export type Decision =
  | { readonly abre: true; readonly participando?: boolean }
  | { readonly abre: false; readonly a: 'acceso'; readonly roles: readonly Rol[] | null }
  | { readonly abre: false; readonly a: 'inicio' | 'espacios'; readonly aviso: string };
export type Decide = (servicio: PolivozService) => Decision;

// El guardián de una sala lleva su regla (`decide`): él aplica lo que decide, y
// el menú y los enlaces le preguntan lo mismo (`seAbre`). Los arma
// `app.routes.ts`.
export type Guardian = CanActivateFn & { readonly decide: Decide };

// Lo nuevo que cabe en el sobre y en el título de la pestaña: hasta nueve, y
// «9+» de ahí en adelante; nada, sin nada nuevo. Lo comprueba `correo`.
export const cuentaCorta = (n: number): string => n ? (n > 9 ? '9+' : String(n)) : '';

interface Destino {
  readonly ruta: string;
  readonly rotulo: string;
  readonly icono: NombreIcono;
  readonly enMas: boolean;
  // El buzón: lleva el atributo `mensajeria` y la cuenta de lo llegado.
  readonly buzon: boolean;
}

// Si una ruta se abriría a esta sesión, según lo que decide cada guardián. Si
// alguno no lleva su regla, la ruta no se ofrece.
const seAbre = (ruta: Route, servicio: PolivozService) =>
  (ruta.canActivate ?? []).every(g => (g as Partial<Guardian>).decide?.(servicio).abre === true);

@Injectable({ providedIn: 'root' })
export class Armazon {
  private readonly enrutador = inject(Router);
  private readonly servicio = inject(PolivozService);

  // Cambiar de modo es cambiar de Inicio: al de quien participa y, de vuelta,
  // al del rol. Con `resolveNavigationPromiseOnError`, la navegación se resuelve
  // también si falla.
  cambiarDeModo(participar: boolean): Promise<boolean> {
    this.servicio.cambiarModoParticipacion(participar);
    return this.enrutador.navigateByUrl(this.inicio());
  }

  // La ruta en curso y su camino («/votar», «/manual/:fichero»), sin fragmento
  // ni búsqueda.
  private readonly hoja = signal<ActivatedRouteSnapshot | null>(null);
  readonly camino = computed(() => '/' + (this.hoja()?.routeConfig?.path ?? ''));

  // Dos cortes. Por debajo de 640 px el día de la DEMO abre una hoja y no una
  // banda. Desde 64rem en la letra de la página los destinos van en la barra.
  // En una consulta de medio el rem no crece con la letra del perfil, así que
  // este corte se calcula con la de la raíz al cambiar la ventana o la letra.
  // Se leen aquí y no solo en CSS porque cambian qué hay: el buzón es uno solo.
  private readonly anchoTelefono = matchMedia('(max-width: 39.99rem)');
  private readonly ventana = signal(Armazon.medirVentana(), { equal: (a, b) => a.ancho === b.ancho && a.letra === b.letra });
  readonly telefono = signal(this.anchoTelefono.matches);
  // Y la pantalla baja (menos de 30rem de alto, como `baja` en styles.css): el
  // teléfono tumbado o la página ampliada, donde la banda del día nace plegada.
  private readonly altoBajo = matchMedia('(max-height: 29.99rem)');
  readonly baja = signal(this.altoBajo.matches);

  // Y si caben: con el espaciado de quien lee (WCAG 1.4.12) los destinos del
  // Anfitrión, la chapa del día y la cuenta piden 1146 px o más en una ventana
  // de 1024, y la barra se saldría. La barra lo mide y pide el ancho de ventana
  // con que le cabrían (`barra-aplicacion.component.ts`); hasta tenerlo, van
  // abajo. Lo pedido vale para lo que se midió (`firma`): con otros destinos,
  // otra letra u otro espaciado, la barra lo olvida y prueba.
  readonly pedido = signal<{ ancho: number; firma: string } | null>(null);
  readonly escritorio = computed(() => {
    const { ancho, letra } = this.ventana(), pedido = this.pedido();
    return ancho >= 64 * letra && (!pedido || ancho >= pedido.ancho);
  });

  private static medirVentana(): { ancho: number; letra: number } {
    return { ancho: window.innerWidth, letra: remEnPx() };
  }

  constructor() {
    const medir = () => this.ventana.set(Armazon.medirVentana());
    window.addEventListener('resize', medir);
    // La letra del perfil se pone en el estilo de la raíz (`preferencias.ts`).
    new MutationObserver(medir).observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
    this.anchoTelefono.addEventListener('change', e => this.telefono.set(e.matches));
    this.altoBajo.addEventListener('change', e => this.baja.set(e.matches));
    this.leerRuta();
    this.enrutador.events.subscribe(e => { if (e instanceof NavigationEnd) this.leerRuta(); });
  }

  private leerRuta() {
    let hoja = this.enrutador.routerState.snapshot.root;
    while (hoja.firstChild) hoja = hoja.firstChild;
    this.hoja.set(hoja.routeConfig ? hoja : null);
  }

  // Con sesión, y en una pantalla de dentro.
  readonly visible = computed(() => this.servicio.haySesion()
    && !!this.hoja() && this.hoja()!.data['armazon'] !== false);

  // Votar o publicar sin los destinos en la barra: el sitio es para el duelo o
  // para la caja de escribir.
  readonly concentrado = computed(() => this.visible() && !this.escritorio() && !!this.hoja()?.data['concentrado']);

  // La navegación de abajo, cuando los destinos no caben en la barra, salvo
  // en el modo concentrado. Su alto (`--alto-navegacion`), su filete de arriba
  // y la zona segura son `--reserva-abajo`, lo que dejan libre pies, avisos y
  // el foco. Sin ella, solo la zona segura.
  readonly abajo = computed(() => this.visible() && !this.escritorio() && !this.concentrado());
  readonly reservaAbajo = computed(() => this.abajo() ? 'calc(var(--alto-navegacion) + 1px + env(safe-area-inset-bottom, 0px))' : 'env(safe-area-inset-bottom, 0px)');

  // En pantalla baja, la barra de guardar clavada sobre su formulario va en el
  // sitio de la navegación y la aparta (`reserva-barra.directive.ts`): se
  // deja de ver, de enfocar y de oír, sin dejar de reservar su alto.
  readonly navegacionApartada = signal(false);

  readonly contexto = computed<Contexto>(() => {
    const rol = this.servicio.miRol();
    return rol === null || rol === 'Participante' || this.servicio.enModoParticipacion() ? 'participacion' : rol;
  });

  // El Inicio de la sesión: la ruta que la tabla declara Inicio de su menú
  // (`data.menu.inicio`, en `app.routes.ts`), la misma que este ofrece como
  // «Inicio». Sin sesión, la portada.
  readonly inicio = computed(() => {
    if (!this.servicio.haySesion()) return '/';
    const contexto = this.contexto();
    const ruta = this.enrutador.config.find(r => {
      const menu = r.data?.['menu'] as EntradaDeMenu | undefined;
      return !!menu?.inicio && menu.en.includes(contexto);
    });
    return ruta ? '/' + ruta.path : '/';
  });

  // Si un camino («/panel-gestor») es el de un Inicio, el de cualquier menú:
  // la raíz guarda a qué altura se deja cada uno (`alturasDeInicio`).
  esInicio(camino: string): boolean {
    return this.enrutador.config.some(r => !!(r.data?.['menu'] as EntradaDeMenu | undefined)?.inicio && '/' + r.path === camino);
  }

  readonly destinos = computed<Destino[]>(() => {
    const contexto = this.contexto();
    return this.enrutador.config.flatMap(ruta => {
      const menu = ruta.data?.['menu'] as EntradaDeMenu | undefined;
      if (!menu || !menu.en.includes(contexto) || !seAbre(ruta, this.servicio)) return [];
      return [{ ruta: '/' + ruta.path, rotulo: menu.rotulo, icono: menu.icono,
        enMas: !!menu.enMas?.includes(contexto), buzon: ruta.path === 'comunicacion' }];
    });
  });

  // Si la pantalla es ese destino (perfil, ayuda y manuales no son ninguno).
  esActual(destino: Destino): boolean {
    return this.camino() === destino.ruta;
  }

  // Si la sala de ese camino («/auditoria») se abriría ahora a esta sesión: la
  // regla de su guardián, la misma con que el menú la ofrece. La preguntan las
  // pantallas que enlazan una sala que no siempre se abre, como Transparencia,
  // que el alta sin cotejar no lee: sin preguntarlo, su enlace la devolvería a
  // Inicio con el aviso del guardián. Leída en un `computed`, sigue a las
  // señales que lee la regla.
  abriria(camino: string): boolean {
    const ruta = this.enrutador.config.find(r => '/' + r.path === camino);
    return !!ruta && seAbre(ruta, this.servicio);
  }

  // El nombre del enlace del buzón, con lo llegado en palabras. Lo comprueba
  // `correo`.
  readonly nombreDelBuzon = computed(() => {
    const n = this.servicio.mensajesNuevos();
    return n ? 'Comunicación: ' + (n === 1 ? 'un mensaje nuevo' : n + ' mensajes nuevos') : 'Comunicación';
  });
  // La cuenta visible, con la misma cota que el título de la pestaña.
  readonly cuentaDelBuzon = computed(() => cuentaCorta(this.servicio.mensajesNuevos()));
}
