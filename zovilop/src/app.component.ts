import { Component, ElementRef, Injector, afterNextRender, effect, inject, signal, untracked } from '@angular/core';
import { RouterOutlet, Router, NavigationStart, NavigationEnd, NavigationCancel, NavigationError, RouteConfigLoadEnd } from '@angular/router';
import { PolivozService } from './services/polivoz.service';
import { BarraAplicacionComponent } from './components/ui/barra-aplicacion.component';
import { NavegacionInferiorComponent } from './components/ui/navegacion-inferior.component';
import { Armazon } from './components/ui/armazon';
import { AtajosComponent } from './components/ui/atajos.component';
import { AvisoDeNavegacion, ConstanciaDeLlegada } from './components/ui/aviso.component';
import { Historial } from './components/ui/historial';
import { Recarga } from './components/ui/recarga';
import { FalloInesperado } from './components/ui/fallo-inesperado';
import { descargarFichero, sinDescarga } from './components/ui/descarga';
import { enfocarElContenido } from './components/ui/foco';
import { OtraVezDirective } from './components/ui/otra-vez.directive';

// Si una dirección es la de la sala de publicación (`/publicar`, en
// `app.routes.ts`), lleve o no consulta o fragmento.
const esLaSalaDeFirma = (url: string): boolean => url.split(/[?#;]/)[0] === '/publicar';

// La raíz: avisos de la sesión, el armazón (barra superior y navegación
// inferior) y la pantalla en curso. Al navegar solo se apaga y enciende el
// contenido.
@Component({
  selector: 'app-root',
  imports: [OtraVezDirective, RouterOutlet, BarraAplicacionComponent, NavegacionInferiorComponent, AtajosComponent],
  // Columna de al menos el alto de la ventana, con el pie abajo. Es el
  // contenedor `pagina`: sus consultas se miden en rem, que sigue a la letra
  // elegida (styles.css). Si una tabla se ve en filas o en fichas lo decide su
  // propio marco.
  host: { class: '@container/pagina flex flex-col min-h-dvh' },
  template: `
    <!-- Primer elemento del tabulador, visible solo con foco: lleva al título
         de la pantalla. Es un botón porque un ancla cambiaría la ruta, que va
         tras la almohadilla. -->
    <button type="button" data-saltar class="saltar-al-contenido boton boton-primario boton-44 shadow-2"
      (click)="enfocarContenido(true)">Saltar al contenido</button>
    <!-- El aviso presente al llegar (sesión no recuperada), arriba y a lo
         ancho. «alert», porque nace con su texto, y una región «status» que
         llega ya escrita no suele anunciarse. Los que responden a una acción
         flotan abajo, en la columna del final. -->
    @if (servicio.sesionDescartada() && !descarteLeido()) {
      <section class="aviso-de-sesion">
        <div>
          <p role="alert">No se ha podido recuperar la sesión anterior: {{ servicio.descartadaDeOtraVersion() ? 'es de otra versión de la DEMO, que esta no sabe leer' : 'estaba dañada' }}. La DEMO se ha iniciado de nuevo.</p>
          <button type="button" class="enlace diana mt-2" (click)="entendido()">Entendido</button>
        </div>
      </section>
    }
    <!-- La constancia del olvido recién ejercido (quien lo ejerció ya no es de
         la casa, y no puede comprobarlo en otro sitio) o de que el navegador no
         ha conservado la sesión («aLaPuerta»), arriba y a lo ancho como el
         aviso de la sesión, hasta que se descarta o se va a otra página.
         «alert», porque llega una vez y de improviso. -->
    @if (constancia.texto(); as texto) {
      <section data-constancia aria-label="Aviso de la sesión" class="aviso-de-sesion">
        <div>
          <p role="alert">{{ texto }}</p>
          <button type="button" class="enlace diana mt-2" (click)="descartarConstancia()">Entendido</button>
        </div>
      </section>
    }
    <!-- Barra superior con la banda del día, fuera del router-outlet: es de
         la sesión, no de una pantalla. -->
    <app-barra-aplicacion />
    <!-- Al cambiar de pantalla, se apaga para ocultar el salto de
         desplazamiento, no la espera: se apaga con el destino ya montado, y
         mientras se descarga sigue a la vista la pantalla anterior. Se apaga
         de golpe y se enciende en el paso breve (120 ms, styles.css).
         Hasta que llega la primera pantalla no se ve: su HTML entra al
         activarse la ruta, antes de que Angular lo complete y pinte la barra,
         y el navegador lo pintaría arriba un instante para bajarlo luego el
         alto de la barra (94 px al recargar con sesión). -->
    <div data-pantalla
      [class.invisible]="!yaHayPantalla()"
      [class.opacity-0]="enTransicion()"
      [class.transition-opacity]="!enTransicion()"
      class="w-full flex-1 flex flex-col"
    >
      <router-outlet></router-outlet>
    </div>
    <!-- Si la descarga tarda, una raya arriba y un anuncio en una región
         permanente. Antes de 300 ms no se muestra, para no parpadear. -->
    @if (cargando()) {
      <div aria-hidden="true" data-cargando class="barra-cargando fixed top-0 inset-x-0 h-1 z-[60] overflow-hidden bg-superficie-hundida">
        <div class="h-full w-2/5 bg-primario"></div>
      </div>
    }
    <div role="status" class="sr-only">{{ cargando() ? 'Abriendo la pantalla…' : '' }}</div>
    <app-navegacion-inferior />
    <app-atajos />
    <!-- Avisos de respuesta (navegación, guardado), flotando abajo sobre la
         navegación del teléfono: visibles desde cualquier punto y sin empujar
         la página. En columna, los más duraderos al fondo. Los que esperan
         respuesta («data-reserva») reservan el espacio que tapan. -->
    <div data-avisos-abajo class="fixed entre-bordes bottom-[calc(var(--reserva-abajo,0px)+1rem)] z-50 flex flex-col items-center gap-2 pointer-events-none print:hidden">
      <!-- Aviso de navegación: «alert», porque llega una vez y de improviso. No
           usa <app-aviso>, cuya región chocaría con la de cada pantalla. -->
      @if (avisoDeNavegacion.texto()) {
        <div role="alert" data-aviso-navegacion class="burbuja animate-fade-in">{{ avisoDeNavegacion.texto() }}</div>
      }
      <!-- Pantalla que no se pudo abrir (normalmente, su código no llegó por la
           red). El foco va a «Seguir aquí», porque reintentar recarga y perdería
           lo escrito. Dice qué conserva la recarga: la sesión, si está
           guardada; sin almacén se pierde, y si algo sigue sin guardar, solo
           eso. Región con nombre, para que se lea entero al recibir el
           foco: fuera de «main», como toda esta columna, un grupo quedaría
           fuera de todo punto de referencia. -->
      @if (salaFallida()) {
        <section data-sala-fallida data-reserva aria-labelledby="sala-fallida" (keydown.escape)="seguirAqui()"
          class="aviso-flotante pointer-events-auto animate-fade-in">
          <div id="sala-fallida">
            <p class="font-semibold">No se ha podido abrir esa pantalla.</p>
            <p>Puede que se haya cortado la conexión. Reintentar vuelve a cargar esa pantalla, {{ loQueConservaRecargar() }}</p>
          </div>
          <div class="flex flex-wrap gap-4 dedo:gap-y-5 mt-2">
            <button type="button" class="enlace diana font-semibold" (click)="reintentarSala()">Reintentar</button>
            <!-- Sin pantalla anterior (falló la primera), seguir aquí dejaría
                 la página en blanco: se ofrece ir a Inicio. -->
            <button type="button" data-seguir-aqui class="enlace diana" (click)="seguirAqui()">{{ yaHayPantalla() ? 'Seguir aquí' : 'Ir a Inicio' }}</button>
          </div>
        </section>
      }
      <!-- Guardado fallido, hasta que se guarda. «alert» sin tomar el foco: el
           voto se reconfirma desde su barra. Cada intento fallido se cuenta,
           para que el aviso cambie y vuelva a oírse. -->
      @if (servicio.guardadoFallido()) {
        <section data-guardado-fallido data-reserva role="alert" class="aviso-flotante pointer-events-auto animate-fade-in">
          <p class="font-semibold">No se han podido guardar los cambios.</p>
          <!-- Del voto habla este aviso: los demás actos los dice su pantalla
               («noSeGuardo»), con lo que toca hacer. -->
          <p>Mantén esta pestaña abierta. Un voto que no se haya guardado sigue pendiente: vuelve a confirmarlo.</p>
          <div class="flex flex-wrap gap-4 dedo:gap-y-5 mt-2">
            <button type="button" class="enlace diana font-semibold" (click)="reintentarGuardado()">Reintentar guardado</button>
            <button type="button" class="enlace diana" (click)="descargarCopia()">Descargar la sesión</button>
          </div>
          <p class="text-pequeno mt-2">El fichero incluye las cuentas y los mensajes de esta DEMO.</p>
          <!-- Si la copia tampoco se descarga, se dice aquí, en cada intento
               fallido. -->
          @if (copiasFallidas(); as veces) {
            <p *zvOtraVez="veces" class="text-pequeno font-semibold mt-2">{{ sinDescarga('Descargar la sesión') }}</p>
          }
          @if (servicio.intentosFallidos(); as veces) {
            <p data-reintento-fallido class="text-pequeno font-semibold mt-2">{{ veces === 1 ? 'Otro intento' : veces + ' intentos más' }}, y tampoco se ha podido guardar.</p>
          }
        </section>
      }
      <!-- Un error que nadie previó («FalloInesperado»): la pantalla puede
           haber quedado a medias, y recargar la vuelve a abrir. «alert» sin
           tomar el foco, como el guardado fallido: quien está a media tarea
           decide. Si lo que falló fue abrir una pantalla, ya lo dice su
           aviso, con su reintento. -->
      @if (fallo.hay() && !salaFallida()) {
        <section data-fallo-inesperado data-reserva role="alert" class="aviso-flotante pointer-events-auto animate-fade-in">
          <p class="font-semibold">Algo ha fallado en esta pantalla.</p>
          <p>Puede que no enseñe lo último que hiciste. Recargar la vuelve a abrir, {{ loQueConservaRecargar() }}</p>
          <div class="flex flex-wrap gap-4 dedo:gap-y-5 mt-2">
            <button type="button" class="enlace diana font-semibold" (click)="recarga.deCero()">Recargar</button>
            <button type="button" class="enlace diana" (click)="apartarElFallo()">Seguir aquí</button>
          </div>
        </section>
      }
    </div>
  `
})
export class AppComponent {
  // Con `private`, que solo existe al compilar: las comprobaciones y la sonda
  // leen por aquí la navegación en curso y las rutas (`ALCANZADA`, en
  // `pruebas/comun.mjs`).
  private enrutador = inject(Router);
  private inyector = inject(Injector);
  private raiz = inject<ElementRef<HTMLElement>>(ElementRef);
  // Pública: la usan la plantilla y las comprobaciones, que acceden al servicio
  // por la raíz.
  servicio = inject(PolivozService);
  readonly armazon = inject(Armazon);
  readonly avisoDeNavegacion = inject(AvisoDeNavegacion);
  readonly constancia = inject(ConstanciaDeLlegada);
  private historial = inject(Historial);
  readonly recarga = inject(Recarga);
  // Lo que ningún aviso previó (`fallo-inesperado.ts`).
  readonly fallo = inject(FalloInesperado);
  enTransicion = signal(false);
  // Si ya ha llegado alguna pantalla: la primera no se apaga.
  readonly yaHayPantalla = signal(false);
  // Carga lenta y pantalla fallida (su dirección, para reintentar).
  readonly cargando = signal(false);
  readonly salaFallida = signal<string | null>(null);
  // Foco de origen (para «Seguir aquí»), vigía de los avisos y alto reservado.
  private focoDeOrigen: Element | null = null;
  private vigiaDeAbajo?: ResizeObserver;
  private reservado = 0;
  // Foco al aparecer el aviso de guardado fallido o el de un error inesperado.
  private focoAntesDelFallo: Element | null = null;
  private esperaDeCarga?: ReturnType<typeof setTimeout>;
  // La última navegación que empezó: solo su cancelación o su fallo reponen la
  // vista anterior.
  private ultimaNavegacion = 0;
  // Navegación en curso y última terminada, la única que enciende la pantalla.
  private navegacionEnCurso: number | null = null;
  private vistaPendiente = -1;
  // Navegación quieta (`info: 'quieta'`): cambia la dirección sin mover la
  // pantalla. Va en `info` y no en `state`, que el historial guarda: con
  // `state`, «atrás» o recargar también saldrían quietos.
  private navegacionQuieta = -1;

  constructor() {
    // Una sesión recién seguida desde un fichero arranca en su Inicio, y se
    // dice al llegar. El aviso se apunta antes de la primera navegación, para
    // que sea de esa página (`AvisoDeNavegacion`).
    const seguida = this.servicio.sesionSeguida();
    if (seguida) this.avisoDeNavegacion.di(this.anuncioDeLaSesion(seguida));
    // Lo que tapa la navegación inferior (`styles.css`).
    effect(() => document.documentElement.style.setProperty('--reserva-abajo', this.armazon.reservaAbajo()));
    // Al fallar el guardado: se anota el foco y, ya pintado el aviso, se reserva
    // lo que tapa.
    effect(() => {
      if (!this.servicio.guardadoFallido()) return;
      this.focoAntesDelFallo = document.activeElement;
      afterNextRender(() => this.vigilarAvisos(), { injector: this.inyector });
    });
    // Si salir de la pestaña pierde algo (`salirPierdeAlgo`), el navegador pide
    // confirmación antes, con su propio texto: no admite otro.
    window.addEventListener('beforeunload', evento => {
      if (!this.servicio.salirPierdeAlgo()) return;
      evento.preventDefault();
      evento.returnValue = '';
    });
    // Cerrar la sesión lleva a la portada, la cierre quien la cierre: la barra,
    // el perfil tras el olvido o quien llame al servicio sin pasar por ninguna
    // pantalla. Se sigue la cuenta de los cierres (`cierresDeSesion`), y no la
    // sesión, que tras cerrar y volver a entrar en el mismo acto sigue abierta.
    let cierres = this.servicio.cierresDeSesion();
    effect(() => {
      const ahora = this.servicio.cierresDeSesion();
      if (ahora === cierres) return;
      cierres = ahora;
      untracked(() => this.enrutador.navigate(['/']));
    });
    // Al avisar de un error inesperado, también se anota el foco y se reserva
    // lo que tapa.
    effect(() => {
      if (!this.fallo.hay()) return;
      this.focoAntesDelFallo = document.activeElement;
      afterNextRender(() => this.vigilarAvisos(), { injector: this.inyector });
    });
    this.enrutador.events.subscribe(evento => {
      if (evento instanceof NavigationStart) {
        this.ultimaNavegacion = evento.id;
        this.navegacionEnCurso = evento.id;
        this.terminarCarga();
        if (this.enrutador.currentNavigation()?.extras.info === 'quieta') {
          this.navegacionQuieta = evento.id;
          return;
        }
        this.recordarPanel();
        this.historial.salir(evento);
        this.focoDeOrigen = document.activeElement;
        // Si la nueva pantalla tarda, se avisa: sin respuesta visible, el clic se
        // repite.
        this.esperaDeCarga = setTimeout(() => {
          if (this.navegacionEnCurso === evento.id) this.cargando.set(true);
        }, 300);
      } else if (evento instanceof RouteConfigLoadEnd) {
        // Tras la descarga se guarda de nuevo la altura: pudo cambiar durante la
        // espera.
        if (this.navegacionEnCurso !== null) {
          this.recordarPanel();
          this.historial.recordar();
        }
      } else if (evento instanceof NavigationEnd) {
        this.terminarCarga();
        this.navegacionEnCurso = null;
        this.salaFallida.set(null);
        this.avisoDeNavegacion.llegaA(evento.urlAfterRedirects);
        this.constancia.llegaA(evento.urlAfterRedirects);
        this.historial.llegar(evento.id === this.navegacionQuieta);
        const primera = !this.yaHayPantalla();
        this.yaHayPantalla.set(true);
        // La sala de publicación que estaba en pantalla al dejar la pestaña
        // cuenta como recargada solo si la carga arranca en ella; si arranca en
        // otra, la visita siguiente será una entrada (`abrirSalaDeFirma`). La
        // sala se monta antes de este final, y decide con la marca aún puesta.
        if (primera && !esLaSalaDeFirma(evento.urlAfterRedirects)) this.servicio.cerrarSalaDeFirma();
        if (evento.id === this.navegacionQuieta) return;
        const url = evento.urlAfterRedirects;
        this.vistaPendiente = evento.id;
        // Apagar con el destino montado, antes de pintarse. La primera pantalla
        // no se apaga: no hay otra que ocultar, y apagada se vería con un paso
        // breve de retraso (`--paso-breve`, styles.css) y el navegador no la
        // contaría como lo más grande pintado (LCP).
        if (!primera) this.enTransicion.set(true);

        // Colocar y encender cuando el destino esté pintado (`afterNextRender`, no
        // un plazo fijo). El inyector hace falta fuera del contexto de inyección.
        afterNextRender(() => {
          // Con la primera a la vista, sobra la cabecera escrita en `index.html`.
          document.querySelector('[data-primera-vista]')?.remove();
          // Otra pantalla puede haber sustituido a esta antes de pintarse.
          if (evento.id !== this.vistaPendiente) return;
          this.colocar(url);
          this.enTransicion.set(false);
          // El enlace de origen desaparece con la pantalla: el foco pasa al
          // contenido, para seguir con Tab y anunciar el destino sin desplazar.
          // Si para mostrar el foco el navegador desplaza la página (el título
          // bajo la navegación de abajo), la página se queda donde la deja.
          const y = window.scrollY;
          this.enfocarContenido();
          if (window.scrollY !== y) this.historial.moverA(window.scrollY);
          // El documento de Transparencia que se abre por un número
          // («?censo=55», desde una firma) baja después lo justo para que se
          // vea la primera fila que le responde: en una ventana baja quedaría
          // fuera, y el enlace parecería no contestar.
          if (url.startsWith('/auditoria?') && !this.historial.deVuelta) {
            document.querySelector('main .fila-cuerpo')?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
          }
        }, { injector: this.inyector });
      } else if ((evento instanceof NavigationCancel || evento instanceof NavigationError)
          && evento.id === this.ultimaNavegacion) {
        // Guardián o carga fallida: queda la vista anterior. La carga fallida
        // se avisa.
        this.terminarCarga();
        this.navegacionEnCurso = null;
        this.historial.reponer();
        if (evento instanceof NavigationError) {
          this.salaFallida.set(evento.url);
          console.error(`No se ha podido abrir ${evento.url}:`, evento.error);
          afterNextRender(() => this.mostrarSalaFallida(), { injector: this.inyector });
        }
      }
    });
  }

  // De qué fichero viene la sesión, quién está dentro y dónde. Sin nadie dentro,
  // queda el acceso.
  private anuncioDeLaSesion(fichero: string): string {
    const s = this.servicio;
    if (!s.haySesion()) return `Sigues la sesión de «${fichero}», sin nadie dentro: elige un rol para entrar.`;
    const rol = s.miRol();
    const modo = s.enModoParticipacion() ? ' en modo participación' : '';
    const donde = rol === 'Propietario' ? ''
      : !s.conectada() ? ', sin una visita en curso'
      : `, en «${s.nombreDelComicio()}» de ${s.nombreDeLaCasa()}`;
    return `Sigues la sesión de «${fichero}»: ${s.miNombre()}, como ${rol}${modo}${donde}.`;
  }

  private terminarCarga() {
    clearTimeout(this.esperaDeCarga);
    this.cargando.set(false);
  }

  // La ruta de un Inicio (`/panel`, `/panel-gestor`…), sin consulta ni
  // fragmento, o '' si la dirección es de otra pantalla. Cuáles son Inicios lo
  // dice la tabla de rutas (`Armazon.esInicio`).
  private deInicio(url: string): string {
    const ruta = url.split(/[?#]/)[0];
    return this.armazon.esInicio(ruta) ? ruta : '';
  }

  // «Atrás» y «adelante» restauran la posición; el Inicio, su altura guardada;
  // el resto empieza arriba.
  private colocar(url: string) {
    if (this.historial.colocar()) return;
    const inicio = this.deInicio(url);
    if (inicio) {
      window.scrollTo({ top: this.alturasDeInicio.get(this.alturaDe(inicio)) ?? 0, behavior: 'auto' });
    } else {
      window.scrollTo(0, 0);
    }
  }

  // Desplazamiento de cada Inicio al salir de él, para volver al mismo sitio:
  // la pantalla se destruye, y la raíz no. La clave lleva la ruta, quién mira,
  // con qué rol y en qué comicio, y cuántas veces se ha cerrado la sesión: otra
  // persona, otro modo u otra entrada empiezan arriba sin vaciar nada.
  private readonly alturasDeInicio = new Map<string, number>();
  private alturaDe(inicio: string): string {
    const s = this.servicio;
    return JSON.stringify([s.cierresDeSesion(), s.miNombre(), s.miRol(), s.comicioActivo(), inicio]);
  }

  // Altura del Inicio al salir de él, guardada con su ruta.
  private recordarPanel() {
    const inicio = this.deInicio(this.enrutador.url);
    if (inicio) this.alturasDeInicio.set(this.alturaDe(inicio), window.scrollY);
  }

  // Lo que recargar conserva de la sesión, dicho tras «vuelve a cargar…».
  loQueConservaRecargar(): string {
    return this.servicio.soloEnMemoria ? 'pero este navegador no deja guardar la sesión: se perdería lo hecho en esta pestaña.'
      : this.servicio.recargarPierdeAlgo() ? 'pero lo que no se ha podido guardar se perdería.'
      : 'y la sesión de esta pestaña se conserva.';
  }

  // Reintentar recarga en la dirección pedida: sin recargar, el navegador repite
  // el fallo del módulo sin pedirlo otra vez. La sesión se conserva si está
  // guardada, y el aviso dice si no; el estado de la entrada se borra, porque es
  // de la pantalla anterior (`historial.ts`).
  reintentarSala() {
    const url = this.salaFallida();
    if (url) this.recarga.deCero(url);
  }

  // Con el aviso pintado: foco en «Seguir aquí» y reserva de espacio.
  private mostrarSalaFallida() {
    const aviso = this.raiz.nativeElement.querySelector<HTMLElement>('[data-sala-fallida]');
    if (!aviso) return;
    aviso.querySelector<HTMLElement>('[data-seguir-aqui]')?.focus({ preventScroll: true });
    this.vigilarAvisos();
  }

  // Mientras haya avisos que esperan respuesta, su alto se reserva en
  // `--reserva-avisos`: el foco no queda tapado (WCAG 2.4.11) y el pie deja
  // hueco. Sin avisos, vuelve a cero.
  //
  // Se reserva un fotograma después: el hueco alarga la página, que también
  // miden otras piezas, y alargarla mientras el navegador reparte las medidas
  // daría el error «ResizeObserver loop completed with undelivered
  // notifications».
  private vigilarAvisos() {
    const columna = this.raiz.nativeElement.querySelector<HTMLElement>('[data-avisos-abajo]');
    if (!columna || this.vigiaDeAbajo) return;
    let pedido = 0;
    const vigia = new ResizeObserver(() => { pedido ||= requestAnimationFrame(reservar); });
    const reservar = () => {
      pedido = 0;
      const alto = columna.querySelector('[data-reserva]') ? columna.offsetHeight : 0;
      document.documentElement.style.setProperty('--reserva-avisos', alto ? `calc(${alto}px + 1rem)` : '0px');
      const crece = alto > this.reservado;
      this.reservado = alto;
      if (crece) this.destaparFoco(columna);
      if (!alto) {
        vigia.disconnect();
        this.vigiaDeAbajo = undefined;
      }
    };
    vigia.observe(columna);
    this.vigiaDeAbajo = vigia;
  }

  // Si al crecer tapan el elemento con foco, se desplaza para mostrarlo. A lo
  // que ya estaba fuera de la vista no lo tapan: traerlo se llevaría lo que se
  // acaba de enseñar, como el error que el acceso da en lo alto de su tarjeta.
  private destaparFoco(columna: HTMLElement) {
    const foco = document.activeElement as HTMLElement | null;
    if (!foco?.isConnected || foco === document.body || columna.contains(foco)) return;
    const r = foco.getBoundingClientRect(), avisos = columna.getBoundingClientRect();
    if (r.bottom > avisos.top && r.top < avisos.bottom) foco.scrollIntoView({ block: 'nearest' });
  }

  // La copia de la sesión, la salida que el aviso ofrece si no se puede guardar.
  readonly copiasFallidas = signal(0);
  readonly sinDescarga = sinDescarga;
  descargarCopia() {
    if (descargarFichero(this.servicio.ficheroDeLaSesion())) this.copiasFallidas.set(0);
    else this.copiasFallidas.update(n => n + 1);
  }

  // Si el reintento sale bien, el foco vuelve a donde estaba al aparecer el
  // aviso, o al título. Si no, el aviso cuenta el intento.
  reintentarGuardado() {
    if (this.servicio.guardarYa()) this.devolverElFoco();
  }

  // «Seguir aquí» se lleva el aviso del error inesperado con su botón.
  apartarElFallo() {
    this.fallo.apartar();
    this.devolverElFoco();
  }

  // A donde estaba al aparecer el aviso que se va o, si ya no está, al título.
  private devolverElFoco() {
    const origen = this.focoAntesDelFallo as HTMLElement | null;
    if (origen?.isConnected && origen !== document.body && !origen.closest('[data-avisos-abajo]')) origen.focus({ preventScroll: true });
    else this.enfocarContenido();
  }

  // «Entendido» se lleva el aviso de la sesión no recuperada con su botón: el
  // foco va al título. La sesión sigue descartada: lo que cambia es que el
  // aviso ya se leyó.
  readonly descarteLeido = signal(false);
  entendido() {
    this.descarteLeido.set(true);
    this.enfocarContenido();
  }
  // Y la constancia de llegada, igual.
  descartarConstancia() {
    this.constancia.calla();
    this.enfocarContenido();
  }

  // «Seguir aquí» (o Escape): el foco vuelve al enlace de origen o, si ya no
  // existe o era el propio aviso, al título. Si falló la primera pantalla no hay
  // ninguna en la que seguir: «Ir a Inicio» lleva a él.
  seguirAqui() {
    this.salaFallida.set(null);
    if (!this.yaHayPantalla()) { this.enrutador.navigateByUrl(this.armazon.inicio()); return; }
    const origen = this.focoDeOrigen as HTMLElement | null;
    if (origen?.isConnected && origen !== document.body && !origen.closest('[data-sala-fallida]')) origen.focus({ preventScroll: true });
    else this.enfocarContenido();
  }

  // Foco al título sin desplazar; desde «Saltar al contenido», desplazando.
  enfocarContenido(desplazar = false) {
    enfocarElContenido(this.raiz.nativeElement, desplazar);
  }
}
