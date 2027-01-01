import { Component, DestroyRef, ElementRef, Injector, afterEveryRender, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PolivozService } from '../../services/polivoz.service';
import { entradaDelManual, manualDelRol } from '../manuales';
import { Armazon, ICONO_DEL_MODO_PARTICIPACION } from './armazon';
import { DiaDemoComponent, EstadoDelDia } from './dia-demo.component';
import { IconoComponent } from './icono.component';
import { MenuComponent, inicialesDe } from './menu.component';
import { CierreDeSesion } from './cierre-de-sesion';
import { DiaComponent } from './dia.component';
import { ROTULO_DEL_SERVICIO } from '../../services/mensajeria';
import { publicarAltoClavado, remEnPx } from './vista';

// La barra de aplicación de las pantallas de dentro, con la banda del día de la
// DEMO colgada debajo.
//
//   · Izquierda: la marca (al Inicio); desde 640 px, la casa si le queda sitio;
//     con 64rem en la letra de la página, los destinos del rol si le caben
//     (`armazon.ts`).
//   · Derecha: la chapa de la DEMO, que dice el día y abre y pliega la banda; el
//     buzón en el escritorio, y la cuenta, con el rol a la vista (en el
//     teléfono, si cabe: `medirCasa`).
//
// Si lo demás no cabe ni sin la casa (a 320 px con la letra del navegador a
// 24 px), la barra se aprieta (`data-apretada`).
//
// Si no caben en la barra, los destinos y el buzón van abajo
// (`navegacion-inferior.component.ts`); en las salas de publicación y de
// votación, la marca cede su sitio a la salida al Inicio (modo concentrado).
//
// La barra y la banda van clavadas arriba, y su alto se publica en
// `--alto-barra-aplicacion` para que anclas y foco no queden debajo (WCAG
// 2.4.11). En pantalla baja (`baja`, styles.css) no se clavan.
@Component({
  selector: 'app-barra-aplicacion',
  imports: [RouterLink, IconoComponent, DiaDemoComponent, MenuComponent, DiaComponent],
  host: { class: 'sticky top-0 baja:relative z-30 flex flex-col print:hidden' },
  template: `
    @if (armazon.visible()) {
      <!-- Por encima de lo que cuelga de ella: el menú de la cuenta, abierto,
           cae sobre la banda, y los botones de esta no lo atraviesan. -->
      <header class="relative z-10 bg-fondo border-b border-texto">
        <div data-barra class="@container/barra marco h-14 flex items-center gap-3 lg:gap-5">
          @if (armazon.concentrado()) {
            <!-- Modo concentrado: sin navegación de abajo, esta es la salida.
                 Se sale al margen para alinear la flecha con el texto, sin
                 pisar la zona segura. -->
            <a data-salida [routerLink]="armazon.inicio()"
              class="ml-[max(-0.5rem,env(safe-area-inset-left,0px)-var(--aire-izquierdo))] inline-flex items-center gap-0.5 min-h-diana pl-1 pr-2.5 rounded-control text-pequeno font-semibold text-texto encima:bg-superficie-hundida transition-colors">
              <app-icono nombre="angulo-izquierda" [tamano]="16" clase="flecha hacia-atras" />Inicio
            </a>
          } @else {
            <a data-logotipo [routerLink]="armazon.inicio()" class="diana font-serif text-titulo-4 text-texto shrink-0">Zovilop</a>
          }
          @if (!armazon.telefono()) {
            <span data-casa aria-hidden="true" class="w-px h-6 shrink-0 bg-borde"></span>
            <!-- Hasta dos renglones, entera en «title». Se oculta con su raya
                 si los destinos no le dejan sitio (styles.css). -->
            <span data-casa [title]="casa()" class="min-w-0 line-clamp-2 text-pequeno text-texto-suave">{{ casa() }}</span>
          }
          @if (armazon.escritorio()) {
            <nav aria-label="Principal" class="shrink-0">
              <ul class="flex items-center">
                @for (d of destinosDeLaBarra(); track d.ruta) {
                  <li><a [routerLink]="d.ruta" class="destino" [attr.aria-current]="armazon.esActual(d) ? 'page' : null">{{ d.rotulo }}</a></li>
                }
              </ul>
            </nav>
          }

          <div class="ml-auto flex items-center gap-2 shrink-0">
            <!-- La chapa de la DEMO no dice la fase: la dicen la banda y el
                 calendario. -->
            <button type="button" data-desplegar-dia (click)="alternar()"
              [attr.aria-expanded]="estado.abierta()" [attr.aria-controls]="estado.abierta() ? 'dia-demo' : null"
              [attr.data-dia-movido]="servicio.diaFijado() ? '' : null"
              class="inline-flex items-center gap-1.5 min-h-9 dedo:min-h-diana pl-2.5 pr-2 rounded-control border border-dashed border-demo-borde bg-demo-fondo text-demo text-pequeno encima:border-demo transition-colors">
              <span class="sr-only">Día de la</span>
              <span class="font-semibold">DEMO</span>
              <!-- En los teléfonos más estrechos el día se oculta a la vista;
                   lo dice la hoja. -->
              <span class="chapa-dia tabular-nums"><span aria-hidden="true">· </span><span class="sr-only">, </span><app-dia [fecha]="servicio.hoy()" /></span>
              @if (servicio.diaFijado()) {
                <span data-senal class="w-1.5 h-1.5 rounded-full bg-demo" aria-hidden="true"></span>
                <span class="sr-only">, día movido</span>
              }
              <app-icono [nombre]="estado.abierta() ? 'angulo-arriba' : 'angulo-abajo'" [tamano]="16" />
            </button>
            @if (buzon(); as b) {
              <span class="relative flex">
                <a mensajeria [routerLink]="b.ruta" [attr.aria-label]="armazon.nombreDelBuzon()"
                  [attr.aria-current]="armazon.esActual(b) ? 'page' : null" [attr.data-pista]="armazon.nombreDelBuzon()"
                  class="buzon w-10 h-10 dedo:w-diana dedo:h-diana rounded-control flex items-center justify-center transition-colors pista pista-frase">
                  <app-icono [nombre]="b.icono" [tamano]="20" />
                </a>
                @if (armazon.cuentaDelBuzon(); as n) {
                  <span data-insignia-nuevos aria-hidden="true" class="insignia absolute -top-0.5 -right-0.5">{{ n }}</span>
                }
              </span>
            }
            <!-- El rol, a la vista junto a las iniciales (en el teléfono, si
                 cabe) y en el nombre del botón en todos los anchos: cada acto
                 se firma con él, y en la DEMO se cambia a menudo. -->
            <app-menu (abiertoChange)="cierre.desistir()" [rotulo]="iniciales() + ', ' + rol() + ': tu cuenta'" [iniciales]="iniciales()"
              [detalle]="servicio.miRol() ?? ''" [nota]="servicio.enModoParticipacion() ? 'modo participación' : ''">
              <div class="px-4 pt-2 pb-3 mb-1 border-b border-borde">
                <p class="text-pequeno font-semibold text-texto">{{ servicio.miNombre() }}</p>
                <p class="text-micro text-texto-suave">{{ rol() }}</p>
                <p class="text-micro text-texto-suave">{{ casa() }}</p>
              </div>
              <a routerLink="/mi-perfil" class="entrada-menu"><app-icono nombre="usuario" [tamano]="20" />Mi perfil</a>
              <a routerLink="/ayuda" class="entrada-menu"><app-icono nombre="interrogacion" [tamano]="20" />Centro de ayuda</a>
              <a [routerLink]="'/manual/' + manual()" class="entrada-menu"><app-icono nombre="libro" [tamano]="20" />{{ tituloDelManual() }}</a>
              @if (servicio.tieneModoParticipacion()) {
                <div class="my-1 border-t border-borde"></div>
                @if (servicio.enModoParticipacion()) {
                  <button type="button" class="entrada-menu" (click)="armazon.cambiarDeModo(false)"><app-icono nombre="flecha-izquierda" [tamano]="20" />Volver al modo {{ servicio.miRol() }}</button>
                } @else {
                  <button type="button" class="entrada-menu" (click)="armazon.cambiarDeModo(true)"><app-icono [nombre]="iconoDelModoParticipacion" [tamano]="20" />Cambiar al modo participación</button>
                }
              }
              <div class="my-1 border-t border-borde"></div>
              <!-- Con algo a medias, el primer clic dice qué se descarta, sin
                   plegar el menú, y el segundo cierra («CierreDeSesion»). La
                   región está siempre en el panel y cambia su texto. -->
              <p data-descartes role="status" [class]="cierre.descartes() ? 'px-4 pt-1 pb-2 text-pequeno text-texto' : 'sr-only'">{{ cierre.descartes() }}</p>
              <button type="button" class="entrada-menu" [attr.data-no-pliega]="cierre.avisara() ? '' : null" (click)="cierre.pulsar($event)"><app-icono nombre="salir" [tamano]="20" />{{ cierre.rotulo() }}</button>
            </app-menu>
          </div>
        </div>
      </header>
      <!-- Detrás de la barra también en el documento: el lector de pantalla
           la lee tras la chapa que la abre. -->
      <app-dia-demo />
    }
  `
})
export class BarraAplicacionComponent {
  readonly servicio = inject(PolivozService);
  readonly cierre = new CierreDeSesion(this.servicio);
  readonly armazon = inject(Armazon);
  readonly estado = inject(EstadoDelDia);
  readonly iconoDelModoParticipacion = ICONO_DEL_MODO_PARTICIPACION;
  private readonly inyector = inject(Injector);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    // El alto de lo clavado, o cero si no se clava.
    const host = this.raiz;
    const html = document.documentElement;
    const soltarElAlto = publicarAltoClavado(host, '--alto-barra-aplicacion');

    // La casa se mide al pintarse una pieza nueva (los destinos, la casa al
    // salir del teléfono), antes de que se vea, y luego al fotograma siguiente
    // de cada cambio de tamaño de la barra o de sus piezas. Lo que decide mueve
    // la página: la casa que no va en la barra la dice la miga del Inicio, y la
    // página la miden también la barra de guardar y la vuelta del historial.
    // Moverla mientras el navegador reparte las medidas aplazaría las suyas con
    // el error «ResizeObserver loop completed with undelivered notifications».
    let pedido = 0;
    const piezas = new ResizeObserver(() => {
      pedido ||= requestAnimationFrame(() => { pedido = 0; this.medirCasa(); });
    });
    const observadas = new WeakSet<Element>();
    // Cuando los destinos bajan o vuelven a la barra, se mide otra vez: quizá
    // la casa cabe, o ellos no. Si están abajo por falta de sitio, se mira a
    // cada pintado si lo medido sigue valiendo (`revisarPedido`), que no mueve
    // nada.
    let enLaBarra: boolean | null = null;
    afterEveryRender(() => {
      const barra = host.querySelector<HTMLElement>('[data-barra]');
      if (!barra) { this.medirCasa(); return; }
      let nuevas = false;
      for (const e of [barra, ...barra.children]) {
        if (!observadas.has(e)) { observadas.add(e); piezas.observe(e); nuevas = true; }
      }
      const ahora = this.armazon.escritorio();
      if (nuevas || ahora !== enLaBarra) this.medirCasa();
      else if (!ahora) this.revisarPedido(barra);
      enLaBarra = ahora;
    });
    inject(DestroyRef).onDestroy(() => {
      soltarElAlto(); piezas.disconnect(); cancelAnimationFrame(pedido);
      html.removeAttribute('data-casa-en-la-barra');
    });
  }

  // La casa va entera y con sitio, o no va: se le da lo que dejan las demás
  // piezas, que no encogen, y si no llega a 7rem o su nombre no cabe en dos
  // renglones se oculta con su raya (`data-sin-casa`, styles.css). La raíz lo
  // indica (`data-casa-en-la-barra`): si la barra no la lleva, la enseña la
  // miga del Inicio.
  private medirCasa() {
    const html = document.documentElement;
    const barra = this.raiz.querySelector<HTMLElement>('[data-barra]');
    if (!barra) {
      html.removeAttribute('data-casa-en-la-barra');
      return;
    }
    const piezas = [...barra.children] as HTMLElement[];
    // En el teléfono, el rol junto a las iniciales, si cabe: antes que
    // quitarlo, la chapa calla el día, que dice su hoja, y si hace falta la
    // barra se aprieta. Si ni así cabe, se queda en el nombre del botón y en
    // el menú, y la barra vuelve a lo de antes. Desde 640 px va siempre, y lo
    // que cede es la casa.
    barra.removeAttribute('data-apretada');
    barra.removeAttribute('data-sin-dia');
    barra.removeAttribute('data-sin-rol');
    let libre = this.libre(barra, piezas);
    if (libre < -0.5 && matchMedia('(width < 40rem)').matches && barra.querySelector('[data-rol-en-la-barra]')) {
      barra.setAttribute('data-sin-dia', '');
      libre = this.libre(barra, piezas);
      if (libre < -0.5) {
        barra.setAttribute('data-apretada', '');
        libre = this.libre(barra, piezas);
      }
      if (libre < -0.5) {
        barra.removeAttribute('data-sin-dia');
        barra.removeAttribute('data-apretada');
        barra.setAttribute('data-sin-rol', '');
        libre = this.libre(barra, piezas);
      }
    }
    // Sin los destinos, lo demás puede no caber ni sin la casa: la marca, la
    // chapa y la cuenta piden 13,4rem, y a 320 px con la letra del navegador a
    // 24 px la barra deja 11,3. Entonces se aprieta (styles.css), lo que se
    // decide midiéndola sin apretar, en el mismo fotograma.
    if (!this.armazon.escritorio() && libre < -0.5) {
      barra.setAttribute('data-apretada', '');
      libre = this.libre(barra, piezas);
    }
    this.medirDestinos(barra, libre);
    if (!piezas.some(e => e.hasAttribute('data-casa'))) {
      html.removeAttribute('data-casa-en-la-barra');
      return;
    }
    // Con la casa van dos piezas más, su raya de 1 px y ella, y dos huecos.
    const sitio = libre - 2 * (parseFloat(getComputedStyle(barra).columnGap) || 0) - 1;
    const cabe = sitio >= 7 * remEnPx() && this.entera(barra, sitio);
    barra.toggleAttribute('data-sin-casa', !cabe);
    html.toggleAttribute('data-casa-en-la-barra', cabe);
  }

  // Lo que deja la barra sin la casa: las demás piezas no encogen.
  private libre(barra: HTMLElement, piezas: HTMLElement[]): number {
    const estilo = getComputedStyle(barra);
    const hueco = parseFloat(estilo.columnGap) || 0;
    const otras = piezas.filter(e => !e.hasAttribute('data-casa'));
    const ocupan = otras.reduce((n, e) => n + e.getBoundingClientRect().width, 0);
    return barra.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight)
      - ocupan - (otras.length - 1) * hueco;
  }

  // Los destinos van en la barra si caben con lo demás, sin la casa, que cede
  // antes. Si no, se pide al armazón el ancho de ventana con que cabrían, y
  // hasta tenerlo van abajo (`armazon.ts`). Abajo no se miden: se mira si lo
  // pedido sigue valiendo, y arriba se olvida lo que ya no vale.
  private medirDestinos(barra: HTMLElement, libre: number) {
    if (this.armazon.escritorio() && libre < -0.5) this.armazon.pedido.set({ ancho: Math.ceil(window.innerWidth - libre), firma: this.firma(barra) });
    else this.revisarPedido(barra);
  }

  private revisarPedido(barra: HTMLElement) {
    const pedido = this.armazon.pedido();
    if (pedido && pedido.firma !== this.firma(barra)) this.armazon.pedido.set(null);
  }

  // De qué depende lo que piden los destinos y lo demás, sin medir nada: quién,
  // en qué modo y con qué destinos, el día movido y la letra de la barra, con
  // su espaciado. Nada de ello cambia con los destinos arriba o abajo.
  private firma(barra: HTMLElement): string {
    const s = getComputedStyle(barra);
    return [this.rol(), this.iniciales(), this.servicio.diaFijado(), ...this.armazon.destinos().map(d => d.rotulo),
      s.fontSize, s.fontFamily, s.letterSpacing, s.wordSpacing].join('|');
  }

  // Si el nombre de la casa cabe en dos renglones del sitio que le queda. Se
  // mide un molde, sin el corte y fuera de la vista: oculta, la casa no tiene
  // caja que medir.
  private entera(barra: HTMLElement, sitio: number): boolean {
    const casa = barra.querySelector<HTMLElement>('[data-casa][title]');
    if (!casa) return false;
    const molde = casa.cloneNode(true) as HTMLElement;
    molde.classList.remove('line-clamp-2');
    Object.assign(molde.style, { display: 'block', position: 'absolute', visibility: 'hidden', width: `${sitio}px` });
    barra.append(molde);
    const estilo = getComputedStyle(molde);
    const renglon = parseFloat(estilo.lineHeight) || 1.5 * parseFloat(estilo.fontSize);
    const renglones = molde.getBoundingClientRect().height / renglon;
    molde.remove();
    return renglones < 2.5;
  }

  // Los destinos del rol, menos el buzón, que va aparte.
  readonly destinosDeLaBarra = computed(() => this.armazon.destinos().filter(d => !d.buzon));
  readonly buzon = computed(() => this.armazon.escritorio() ? this.armazon.destinos().find(d => d.buzon) ?? null : null);

  readonly casa = computed(() => {
    if (this.servicio.miRol() === 'Propietario') return ROTULO_DEL_SERVICIO;
    return this.servicio.conectada() ? this.servicio.nombreDeLaCasa() : 'Sin visita en curso';
  });

  readonly rol = computed(() => (this.servicio.miRol() ?? '')
    + (this.servicio.enModoParticipacion() ? ', modo participación' : ''));

  readonly iniciales = computed(() => inicialesDe(this.servicio.miNombre()));

  readonly manual = computed(() => manualDelRol(this.servicio.miRol()));
  readonly tituloDelManual = computed(() => entradaDelManual(this.manual())?.titulo ?? 'Manuales de uso');

  // En el teléfono la hoja cae sobre la página y el foco entra en ella; desde
  // 640 px la banda se abre debajo, en el flujo, y el foco se queda en la chapa,
  // como en cualquier revelación.
  alternar() {
    // Lo que se abre a mano entra con su gesto (dia-demo.component.ts).
    this.estado.aMano.set(!this.estado.abierta());
    if (this.armazon.telefono()) {
      const abrir = !this.estado.hoja();
      this.estado.hoja.set(abrir);
      if (abrir) this.estado.enfocar('#dia-demo button', this.inyector);
      return;
    }
    this.estado.plegar(!this.estado.plegada());
  }
}
