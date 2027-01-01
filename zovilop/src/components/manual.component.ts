import { Component, ElementRef, Injector, OnDestroy, afterNextRender, computed, effect, inject, linkedSignal, signal, untracked, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { BotonDirective } from './ui/boton.directive';
import { RecuadroComponent } from './ui/recuadro.component';
import { PieComponent } from './ui/pie.component';
import { HtmlSueltoDirective } from './ui/html-suelto.directive';
import { iconoSuelto } from './ui/icono.component';
import { vigilarCarril } from './ui/carril.directive';
import { MANUALES, entradaDelManual, manualDelRol } from './manuales';
import { documentoDelManual, seccionesCon } from './secciones-del-manual';
import type { DocumentoDelManual, SeccionDelManual } from './secciones-del-manual';
import { terminosDe } from './ui/busqueda';
import { PISTA_DEL_BUSCADOR } from './ui/rotulos';
import { citaCorta } from '../services/nucleo';
import { marcarTexto, desmarcarTexto } from './ui/marcar-texto';
import { atajosActivos, esAtajo, irAlCampo } from './ui/atajo';
import { Historial } from './ui/historial';
import { alBotonSiCae, enfocarElContenido } from './ui/foco';
import { aLaVista, banda, desplazamiento, trasPintar, seguirLaLectura } from './ui/vista';
import { Aviso } from './ui/aviso.component';
import { BarraPublicaComponent } from './ui/barra-publica.component';
import { PolivozService } from '../services/polivoz.service';
import { ROLES } from '../services/tipos';

// Los manuales se leen dentro de la aplicación: un enlace a GitHub sacaría de
// ella a quien pide ayuda. El .md del repositorio se copia al publicar y se
// pide aquí. Dirección, fichero y título están en `manuales.ts`; las secciones
// del documento, en `secciones-del-manual.ts`.
//
// Se leen también sin sesión, para conocer un puesto antes de entrar en la
// DEMO: con la barra de las lecturas, como el manifiesto, sin la miga de la
// ayuda, que pide sesión, y con la entrada a la DEMO al pie.

// La señal de una petición: se cancela con la de quien la pide (la visita, la
// búsqueda) o al pasar `ms`. Es `AbortSignal.any([señal, AbortSignal.timeout(ms)])`
// escrito a mano: `any` llegó a Safari en la 17.4 y a Firefox en la 124, y la
// DEMO funciona desde Safari 17 y Firefox 121 (README, «Navegadores»), donde no
// se abriría ningún manual. Al cancelarse, deja de oír a las dos.
function conPlazo(senal: AbortSignal, ms: number): AbortSignal {
  const control = new AbortController();
  for (const s of [senal, AbortSignal.timeout(ms)]) {
    if (s.aborted) {
      control.abort(s.reason);
      break;
    }
    s.addEventListener('abort', () => control.abort(s.reason), { once: true, signal: control.signal });
  }
  return control.signal;
}

// Una búsqueda en el manual abierto: lo buscado, sus palabras de dos letras o
// más (sin ninguna, no hay qué buscar) y las secciones donde salen todas. Si no
// salen en ninguna, o se busca desde el índice, que es buscar en todos, se
// consultan los demás manuales, y lo que dicen llega después (`EnLosDemas`).
interface Busqueda {
  readonly consulta: string;
  readonly terminos: readonly string[];
  readonly enTodos: boolean;
  readonly halladas: readonly SeccionDelManual[];
}
interface EnLosDemas {
  readonly hallados: readonly OtroManual[];
  readonly sinConsultar: readonly OtroManual[];
  readonly consultados: number;
}
interface OtroManual { readonly clave: string; readonly titulo: string }

// Un párrafo del aviso de la búsqueda, en trozos: texto, o un enlace a otro
// manual con la búsqueda hecha (`deLosDemas`).
interface TrozoDelAviso { readonly texto: string; readonly href?: string }
interface Parrafo { readonly trozos: readonly TrozoDelAviso[]; readonly deLosDemas?: boolean }
export const leidoDe = (parrafo: Parrafo) => parrafo.trozos.map(t => t.texto).join('');

// Lo que dice el aviso, párrafo a párrafo, con lo que dicen los demás manuales
// (`otros`), si ya llegó. Lo buscado se cita corto; entero, va en la dirección.
// Los botones a las secciones encontradas van tras el primero.
export function parrafosDe(b: Busqueda, otros: EnLosDemas | null): Parrafo[] {
  const citada = citaCorta(b.consulta);
  const frase = (texto: string): Parrafo => ({ trozos: [{ texto }] });
  // Sin palabras de dos letras o más, se dice con el mismo aviso: callado,
  // «Buscar» parecería no hacer nada, y ya habría quitado la búsqueda anterior.
  if (!b.terminos.length) return [frase(`«${citada}» no tiene ninguna palabra de dos letras o más: escribe al menos una para buscar.`)];
  const n = b.halladas.length;
  // Lo que solo sale por sus claves no lleva escrito lo buscado, y se dice.
  const sale = b.halladas.some(({ texto }) => b.terminos.every(p => texto.includes(p))) ? 'sale en' : 'sale, con otras palabras, en';
  const primera = b.enTodos ? frase(`Buscando «${citada}» en los manuales…`)
    : frase(n ? `«${citada}» ${sale} ${n === 1 ? 'una sección' : n + ' secciones'} de este manual:` : `«${citada}» no sale en este manual.`);
  if (!otros) return [primera];
  const lista = (manuales: readonly OtroManual[]) =>
    manuales.map(m => `el ${m.titulo}`).join(', ').replace(/, ([^,]*)$/, ' ni $1');
  const fallo = otros.sinConsultar.length
    ? `No se ha podido consultar ${lista(otros.sinConsultar)}: vuelve a buscar para intentarlo de nuevo.`
    : '';
  if (otros.hallados.length) {
    const donde: Parrafo = { deLosDemas: true, trozos: [
      { texto: b.enTodos ? `«${citada}» sale en ` : 'Sí sale en ' },
      ...otros.hallados.flatMap((m, i) => [
        ...(i ? [{ texto: i === otros.hallados.length - 1 ? ' y en ' : ', en ' }] : []),
        { texto: `el ${m.titulo}`, href: `#/manual/${m.clave}?buscar=${encodeURIComponent(b.consulta)}` }
      ]),
      { texto: fallo ? `. ${fallo}` : '.' }
    ] };
    return b.enTodos ? [donde] : [primera, donde];
  }
  if (b.enTodos) {
    return [frase(!otros.sinConsultar.length ? `«${citada}» no sale en ningún manual.`
      : otros.sinConsultar.length === otros.consultados ? 'No se ha podido consultar ningún manual: vuelve a buscar para intentarlo de nuevo.'
      : `«${citada}» no sale en los manuales que se han podido consultar. ${fallo}`)];
  }
  return fallo ? [primera, frase(fallo)] : [primera];
}

// Lo que no es texto del documento y no se marca al buscar, para que botones e
// índices conserven su nombre accesible.
const SIN_MARCAR = 'nav, button, form, .al-indice, [data-busqueda]';

@Component({
  selector: 'app-manual',
  imports: [BotonDirective, RecuadroComponent, RouterLink, PieComponent, HtmlSueltoDirective, NgTemplateOutlet, BarraPublicaComponent],
  host: { '(document:keydown)': 'atajo($event)' },
  template: `
    <div class="pantalla">
      @if (!conSesion()) {
        <app-barra-publica lectura="/manual/indice" />
      }
      <div role="status" aria-live="polite" class="sr-only">
        {{ estado() === 'cargando' ? 'Abriendo el manual…' : estado() === 'listo' ? 'Abierto: ' + titulo() + '.' : 'No se ha podido abrir este manual.' }}
      </div>
      <!-- Lo que encuentra la búsqueda: el aviso de la página nace con su frase y
           no se anunciaría, así que la frase pasa por esta región, siempre
           puesta. Repetida, se vacía y vuelve, como el aviso flotante. -->
      <p role="status" aria-live="polite" data-anuncio-busqueda class="sr-only">{{ anuncioBusqueda.texto() }}</p>
      <!-- Mientras llega el documento, ocupa la pantalla entera, para que el
           pie no asome abajo y se vaya al llegar: es un salto que el
           navegador cuenta (CLS) al abrir un manual sin pulsar nada, al
           recargarlo o desde el buscador. -->
      <main [attr.aria-busy]="estado() === 'cargando'" class="cuerpo-pantalla" [class.min-h-dvh]="estado() === 'cargando'">
        <div class="w-full">
          <!-- La miga lleva a la ayuda, de donde se llega; el título es el
               del documento. Sin sesión no hay ayuda que abrir. -->
          @if (conSesion()) {
            <a data-miga data-no-imprimir routerLink="/ayuda" class="block w-fit enlace-suave diana text-pequeno mb-1">Centro de ayuda</a>
          }

          <!-- Sin el documento, la página no se queda sin título: lleva el
               del manual pedido, oculto, para quien recorre los encabezados,
               mientras llega o si no llega. A la vista queda el texto de la
               espera o el aviso: un título visible saltaría de columna al
               llegar el índice. -->
          @if (estado() !== 'listo') {
            <h1 class="sr-only">{{ titulo() }}</h1>
          }

          @switch (estado()) {
            @case ('cargando') {
              <p class="text-center text-pequeno text-texto-suave">Abriendo el manual…</p>
            }
            @case ('roto') {
              <app-recuadro tono="aviso" titulo="No se ha podido abrir este manual">
                @if (!entrada()) {
                  <p>
                    No hay ningún manual en la dirección <span class="sello">{{ pedido() }}</span>.
                  </p>
                } @else {
                  <p>
                    No se ha podido cargar <span class="sello">{{ entrada()?.md }}</span>.
                    Puedes intentarlo de nuevo. El resto de la aplicación sigue disponible.
                  </p>
                }
                @if (entrada()) {
                  <button accion type="button" data-reintentar (click)="reintentar()" zvBoton="secundario" [tamano]="36">Reintentar carga</button>
                }
                <a accion routerLink="/manual/indice" class="enlace diana font-semibold">Ver el índice de manuales</a>
              </app-recuadro>
            }
            @case ('listo') {
              @if (documento(); as doc) {
                <!-- El aviso de la búsqueda: con el índice, bajo su buscador;
                     sin él, bajo el título. Sin región viva: la frase la
                     anuncia «anuncioBusqueda». -->
                <ng-template #avisoDeLaBusqueda>
                  @if (aviso(); as a) {
                    <div class="busqueda-manual" data-busqueda>
                      @for (p of a.parrafos; track $index; let primero = $first) {
                        <p [attr.data-otros-manuales]="p.deLosDemas ? '' : null">@for (t of p.trozos; track $index) {@if (t.href) {<a [href]="t.href">{{ t.texto }}</a>} @else {{{ t.texto }}}}</p>
                        @if (primero && a.halladas.length) {
                          <ul role="list">
                            @for (s of a.halladas; track s) {
                              <li><button type="button" [attr.data-seccion]="s.id" (click)="irA(s.id)">{{ s.titulo }}</button></li>
                            }
                          </ul>
                        }
                      }
                      <button type="button" data-quitar-busqueda class="quitar" (click)="quitarBusqueda()">Quitar la búsqueda</button>
                    </div>
                  }
                </ng-template>

                <!-- Una columna de bloques, cada uno una fila de su rejilla: el
                     cuerpo de cada sección va suelto entre su título y su pie
                     («zvHtmlSuelto»). El marcado es propio, pero pasa por el
                     saneado de Angular, sin «bypassSecurityTrustHtml». -->
                <article #articulo class="manual" (click)="alPulsar($event)">
                  <h1 id="entrada">{{ doc.entrada.titulo }}</h1>
                  @if (!conIndice()) {
                    <ng-container [ngTemplateOutlet]="avisoDeLaBusqueda" />
                  }
                  <ng-container [zvHtmlSuelto]="doc.entrada.html" />
                  <!-- Con cuatro secciones o más, el buscador y el índice, tras
                       un filete antes de la primera; desde 1024 px, en su
                       columna fija. Las entradas son botones, no enlaces: un
                       fragmento sería una navegación completa del enrutador;
                       el botón lleva a la sección y pone el foco en su
                       encabezado. -->
                  @if (conIndice()) {
                    <div class="lateral-manual">
                      <!-- La misma búsqueda que la ayuda abre con «?buscar=». En
                           el índice de manuales se busca en todos. -->
                      <form role="search" class="buscar-manual" data-buscar-manual (submit)="alBuscar($event, campo.value)">
                        <label for="buscar-en-manual" class="epigrafe">{{ pedido() === 'indice' ? 'Buscar en todos los manuales' : 'Buscar en este manual' }}</label>
                        <div>
                          <!-- Atajo «/»: se anuncia en el campo y se muestra solo
                               con teclado, mientras los atajos de una tecla
                               estén encendidos (la hoja de estilos esconde la
                               tecla con «data-sin-atajos» en la raíz) y el campo
                               esté vacío: sin texto de muestra, lo dice
                               «con-texto», y no «:placeholder-shown». -->
                          <input #campo class="entrada" id="buscar-en-manual" type="search" name="buscar"
                                 [value]="buscada()" [class.con-texto]="conTexto()" (input)="conTexto.set(campo.value !== '')"
                                 [attr.aria-keyshortcuts]="atajosActivos() ? '/' : null">
                          <kbd class="atajo" aria-hidden="true" [title]="PISTA">/</kbd>
                          <!-- Secundario: una página sin acto no lleva primario. -->
                          <button type="submit" zvBoton="secundario">Buscar</button>
                        </div>
                      </form>
                      <ng-container [ngTemplateOutlet]="avisoDeLaBusqueda" />
                      <nav class="indice-manual" aria-label="En este manual">
                        <p class="epigrafe">En este manual</p>
                        <ol>
                          @for (s of doc.secciones; track s; let i = $index) {
                            <li><button type="button" [attr.data-seccion]="s.id" [attr.aria-current]="enLectura() === i ? 'location' : null" (click)="irA(s.id)">{{ s.titulo }}</button></li>
                          }
                        </ol>
                      </nav>
                    </div>
                  }
                  @for (s of doc.secciones; track s) {
                    @if (s.raya) {
                      <hr>
                    }
                    <h2 [id]="s.id">{{ s.titulo }}</h2>
                    <ng-container [zvHtmlSuelto]="s.html" />
                    <!-- Al pie de cada sección, con el índice, un botón vuelve a
                         él con el foco en su entrada, y otro copia el enlace a
                         la sección: en el teléfono la barra no siempre está a
                         mano. Sus nombres dicen de qué sección. El punto va en
                         una caja con el botón de delante: tras un botón, que
                         es una caja en línea, el renglón se puede partir, y el
                         punto abriría renglón. -->
                    @if (conIndice()) {
                      <p class="al-indice">
                        <span role="status" class="copiado">{{ copiada() === s.id ? copia.texto() : '' }}</span>
                        <span class="par"><button type="button" [attr.aria-label]="'Copiar el enlace a «' + s.titulo + '»'" (click)="copiarEnlace(s.id)">Copiar el enlace</button><span>&nbsp;·</span></span>&ngsp;<button type="button" [attr.data-al-indice]="s.id" [attr.aria-label]="'Volver al índice desde «' + s.titulo + '»'" (click)="volverAlIndice(s.id)">Volver al índice</button>
                      </p>
                    }
                  }
                </article>
              }

              <!-- Al ancho del texto. La letra pequeña va en los enlaces: en la
                   fila, max-w-lectura se mediría con ella. Si no caben juntos,
                   van uno bajo otro. No se imprime. Sin sesión, en lugar de
                   la ayuda, la entrada a la DEMO: la de un manual de puesto,
                   con ese rol ya pulsado («probar»). -->
              <div data-no-imprimir class="pie-manual mt-12 pt-6 border-t border-borde flex flex-wrap justify-between gap-x-4 gap-y-2 dedo:gap-y-6 max-w-lectura">
                @if (pedido() !== 'indice') {
                  <a routerLink="/manual/indice" class="enlace-suave diana text-pequeno font-semibold">Todos los manuales</a>
                }
                @if (conSesion()) {
                  <a routerLink="/ayuda" class="enlace-suave diana text-pequeno font-semibold">Centro de ayuda</a>
                } @else {
                  <a data-probar routerLink="/login" [queryParams]="probar()" class="enlace-suave diana text-pequeno font-semibold">{{ probar() ? 'Probar el puesto en la DEMO' : 'Entrar en la DEMO' }}</a>
                }
              </div>
            }
          }
        </div>
      </main>

      <app-pie />
    </div>
  `
})
export class ManualComponent implements OnDestroy {
  private raiz = inject<ElementRef<HTMLElement>>(ElementRef);
  private ruta = inject(ActivatedRoute);
  private inyector = inject(Injector);
  private enrutador = inject(Router);
  private historial = inject(Historial);
  private readonly articuloRef = viewChild<ElementRef<HTMLElement>>('articulo');
  private readonly campo = viewChild<ElementRef<HTMLInputElement>>('campo');
  private articulo() { return this.articuloRef()?.nativeElement ?? null; }

  readonly PISTA = PISTA_DEL_BUSCADOR;
  readonly atajosActivos = atajosActivos;

  // La clave sigue al enrutador: pasar a otro manual reutiliza el componente.
  private clave = toSignal(this.ruta.paramMap, { requireSync: true });
  // También `?buscar=`, por el mismo motivo. `aplicada` es la búsqueda pintada;
  // las navegaciones quietas del buscador la escriben igual y no repiten nada.
  private consultaDeLaDireccion = toSignal(this.ruta.queryParamMap, { requireSync: true });
  private aplicada = '';
  // Hasta que el documento tiene índice, remisiones y búsqueda inicial, la
  // búsqueda de la dirección la aplica la carga, no el efecto.
  private preparado = false;
  private visitada = '';

  readonly estado = signal<'cargando' | 'listo' | 'roto'>('cargando');
  readonly documento = signal<DocumentoDelManual | null>(null);
  // El índice, el buscador y las vueltas al pie de cada sección, solo con
  // cuatro secciones o más.
  readonly conIndice = computed(() => (this.documento()?.secciones.length ?? 0) >= 4);
  // Lo que lleva escrito el buscador: lo de la dirección, también al cambiarla.
  readonly buscada = computed(() => this.consultaDeLaDireccion()?.get('buscar') ?? '');
  // Si el campo lleva algo escrito: entonces la tecla «/» no se pinta en él. Lo
  // que llega en la dirección lo escribe; teclear o vaciarlo, también.
  readonly conTexto = linkedSignal(() => this.buscada() !== '');
  readonly busqueda = signal<Busqueda | null>(null);
  readonly enLosDemas = signal<EnLosDemas | null>(null);
  readonly aviso = computed(() => {
    const b = this.busqueda();
    return b && { parrafos: parrafosDe(b, this.enLosDemas()), halladas: b.halladas };
  });
  // La frase de la búsqueda, para el lector de pantalla.
  readonly anuncioBusqueda = new Aviso();
  // La sección en lectura, por su puesto, o -1 (`seguirLaLectura`).
  readonly enLectura = signal(-1);
  // Lo que dice «Copiar el enlace», al lado del botón de la sección copiada.
  readonly copia = Object.assign(new Aviso(), { seQueda: true });
  readonly copiada = signal('');
  private readonly intento = signal(0);

  reintentar() { this.intento.update(n => n + 1); }

  readonly pedido = computed(() => this.clave().get('fichero') ?? 'indice');
  readonly entrada = computed(() => entradaDelManual(this.pedido()));
  readonly titulo = computed(() => this.entrada()?.titulo ?? 'Manual');

  // Con sesión o sin ella. Sin ella, el pie lleva a la DEMO, y el de un manual
  // de puesto, con su rol en la dirección: el acceso lo pulsa por quien llega.
  readonly conSesion = inject(PolivozService).haySesion;
  readonly probar = computed(() => {
    const rol = ROLES.find(r => manualDelRol(r) === this.pedido());
    return rol ? { rol } : null;
  });

  constructor() {
    // Un efecto, no una carga única, por lo mismo que `clave`.
    effect((onCleanup) => {
      const control = new AbortController();
      onCleanup(() => control.abort());
      this.intento();
      const entrada = this.entrada();
      untracked(() => this.olvidar());
      if (!entrada) { this.estado.set('roto'); return; }
      void this.cargar(entrada.md, control.signal);
    });
    // La búsqueda que pida la dirección con el manual ya pintado (`?buscar=`).
    effect(() => {
      const pedida = this.consultaDeLaDireccion()?.get('buscar')?.trim() ?? '';
      if (this.estado() !== 'listo' || !this.preparado || pedida === this.aplicada) return;
      untracked(() => {
        this.limpiarBusqueda();
        if (pedida) this.buscarTrasPintar(pedida);
      });
    });
    // Lo mismo con `?seccion=`. Los saltos internos la marcan como visitada antes
    // de escribirla.
    effect(() => {
      const seccion = this.consultaDeLaDireccion()?.get('seccion') ?? '';
      if (this.estado() !== 'listo' || !this.preparado || !seccion || seccion === this.visitada) return;
      const destino = untracked(() => this.cabecera(seccion));
      // Al acabar la navegación, la raíz vuelve arriba y enfoca el título tras el
      // pintado; el salto espera al fotograma siguiente. Con «atrás» no se salta:
      // la raíz devuelve a donde se estaba.
      if (!destino) return;
      afterNextRender(() => requestAnimationFrame(() => {
        if (!this.historial.deVuelta) this.llevarA(destino, 'auto');
      }), { injector: this.inyector });
    });
  }

  // Lo del manual de antes, que no sigue en el nuevo.
  private olvidar() {
    this.documento.set(null);
    this.estado.set('cargando');
    this.busqueda.set(null);
    this.enLosDemas.set(null);
    this.enLectura.set(-1);
    this.copiada.set('');
    this.preparado = false;
    this.aplicada = '';
    this.visitada = '';
    this.consultaALosDemas?.abort();
    this.soltarLectura?.();
    this.soltarLectura = undefined;
    this.soltarCarriles();
  }

  // Cada visita tiene su cancelación, aunque repita fichero (A → B → A). La
  // limpieza del efecto la dispara también al salir de la página.
  private async cargar(md: string, signal: AbortSignal) {
    try {
      // Si la conexión se detiene, vence el plazo y se ofrece reintentar.
      const peticion = conPlazo(signal, 15_000);
      const respuesta = await fetch(`manuales/${md}`, { signal: peticion });
      if (!respuesta.ok) throw new Error(`${respuesta.status}`);
      const texto = await respuesta.text();
      peticion.throwIfAborted();
      const documento = documentoDelManual(texto, this.pedido());
      const fuera = this.focoFuera();
      this.documento.set(documento);
      this.estado.set('listo');
      // La búsqueda de la dirección se pinta con el documento.
      const consulta = this.ruta.snapshot?.queryParamMap.get('buscar')?.trim();
      const busqueda = consulta ? this.buscar(consulta) : null;
      afterNextRender(() => {
        this.rematar();
        // Con `?seccion=` se va a ella, salvo al volver con «atrás».
        const pedida = this.ruta.snapshot?.queryParamMap.get('seccion');
        const destino = pedida && this.cabecera(pedida);
        if (destino && !this.historial.deVuelta) this.llevarA(destino, 'auto');
        this.seguirLaLectura();
        if (busqueda) this.marcarYSaltar(busqueda, false);
        this.enfocarTitulo(fuera);
        this.preparado = true;
      }, { injector: this.inyector });
    } catch {
      if (signal.aborted) return;
      this.estado.set('roto');
      // Si tampoco llega al reintentarlo, el botón pulsado ya no está, y el
      // foco pasa al que lo releva.
      alBotonSiCae(() => this.raiz.nativeElement.querySelector<HTMLElement>('[data-reintentar]') ?? undefined, this.inyector);
    }
  }

  // Lo que se pone con el documento ya pintado, casi todo porque el saneado no
  // lo dejaría escribir:
  //   - cada tabla se llama como su sección, y va en una caja desplazable que
  //     se nombra por sus columnas; en el teléfono va en fichas (styles.css),
  //     con el nombre de su columna en cada celda;
  //   - cajas y bloques preformateados son enfocables mientras desbordan, para
  //     moverlos con el teclado;
  //   - los enlaces de fuera llevan la flecha en diagonal, pegada a su última
  //     palabra (el saneado quitaría el `<svg>`);
  //   - desde 1024 px, con el índice al lado, el manual es una rejilla de dos
  //     columnas: cada pieza es una fila de la segunda, y el lateral ocupa la
  //     primera entera para quedar fijo en todo el manual.
  private carriles: Array<() => void> = [];
  private soltarCarriles() {
    this.carriles.forEach((soltar) => soltar());
    this.carriles = [];
  }
  private rematar() {
    const articulo = this.articulo();
    if (!articulo) return;
    const titulos = [...articulo.querySelectorAll(':scope > :is(h1, h2)')];
    for (const tabla of articulo.querySelectorAll('table')) {
      const suyo = titulos.filter((t) => t.compareDocumentPosition(tabla) & Node.DOCUMENT_POSITION_FOLLOWING).at(-1);
      if (suyo) tabla.setAttribute('aria-labelledby', suyo.id);
      const columnas = [...tabla.querySelectorAll('th')].map((th) => th.textContent?.trim() ?? '');
      tabla.querySelectorAll('tbody tr').forEach((fila) => [...fila.children].forEach((celda, i) => {
        if (columnas[i]) celda.setAttribute('data-rotulo', columnas[i]);
      }));
      const carril = tabla.closest<HTMLElement>('.carril-manual');
      if (carril) this.carriles.push(vigilarCarril(carril, 'Tabla: ' + columnas.filter(Boolean).join(', ')));
    }
    for (const bloque of articulo.querySelectorAll<HTMLElement>('pre')) {
      this.carriles.push(vigilarCarril(bloque, 'Texto preformateado'));
    }
    for (const pieza of articulo.querySelectorAll('a[target="_blank"] > .whitespace-nowrap')) {
      pieza.append(iconoSuelto(document, 'flecha-fuera', 20, 'flecha hacia-fuera inline ml-0.5 align-[-0.125em]'), '\u2060');
    }
    const lateral = articulo.querySelector<HTMLElement>(':scope > .lateral-manual');
    if (lateral) lateral.style.gridRow = `1 / span ${articulo.children.length - 1}`;
  }

  // El encabezado de una sección, o el título si es la entrada.
  private cabecera(id: string): HTMLElement | null {
    return this.articulo()?.querySelector<HTMLElement>(`:scope > :is(h1, h2)#${CSS.escape(id)}`) ?? null;
  }

  // Saltar a una sección la escribe en la dirección, para poder compartirla.
  // Es una navegación quieta (ver `app.component`) que reemplaza la entrada del
  // historial: «atrás» sigue saliendo del manual.
  irA(id: string) {
    const destino = this.cabecera(id);
    if (!destino) return;
    void this.enrutador.navigate([], { relativeTo: this.ruta, queryParams: { seccion: id }, queryParamsHandling: 'merge', replaceUrl: true, info: 'quieta' });
    this.llevarA(destino, desplazamiento());
  }

  // Las remisiones del texto («la sección 8 explica…») saltan como el índice.
  // Con modificadores o un botón distinto del principal, el navegador abre el
  // enlace aparte; el salto es solo para el clic simple.
  alPulsar(evento: MouseEvent) {
    const enlace = (evento.target as Element | null)?.closest?.('a[href]');
    if (!(enlace instanceof HTMLAnchorElement)) return;
    const [ruta, consulta = ''] = enlace.hash.split('?');
    const id = new URLSearchParams(consulta).get('seccion');
    if (ruta !== `#/manual/${this.pedido()}` || !id || !this.cabecera(id)) return;
    if (evento.button !== 0 || evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
    evento.preventDefault();
    this.irA(id);
  }

  // Busca `consulta` en las secciones (también la entrada) y dice en cuáles sale,
  // con un botón a cada una; si no sale en ninguna, la busca en los demás
  // manuales. El aviso lo pinta la plantilla; lo encontrado se marca después
  // (`marcarYSaltar`).
  private buscar(consulta: string): Busqueda {
    const doc = this.documento();
    const terminos = terminosDe(consulta).filter(t => !t.startsWith('#') && t.length > 1);
    this.aplicada = consulta;
    const enTodos = terminos.length > 0 && this.pedido() === 'indice';
    const halladas = enTodos || !terminos.length || !doc ? [] : seccionesCon(doc, terminos);
    const busqueda: Busqueda = { consulta, terminos, enTodos, halladas };
    this.busqueda.set(busqueda);
    this.enLosDemas.set(null);
    this.anuncioBusqueda.di(leidoDe(parrafosDe(busqueda, null)[0]));
    if (!halladas.length && terminos.length) void this.buscarEnLosDemas(busqueda);
    return busqueda;
  }

  // Desde el buscador o con otra `?buscar=`: ya pintado el aviso, se marca y se
  // va a la primera sección encontrada, siempre.
  private buscarTrasPintar(consulta: string) {
    const busqueda = this.buscar(consulta);
    afterNextRender(() => this.marcarYSaltar(busqueda, true), { injector: this.inyector });
  }

  // Marca cada aparición en el texto, no en el índice ni en los botones; desde
  // el índice de manuales, nada, porque busca en los demás. De varias palabras,
  // solo las de cuatro letras o más, si hay alguna: «de» o «la» saldrían
  // por todas partes, también dentro de otras. Y va a la primera sección
  // encontrada, salvo al llegar si la dirección pide otra o se vuelve con
  // «atrás». Si entretanto se buscó otra cosa, nada.
  private marcarYSaltar(busqueda: Busqueda, siempre: boolean) {
    const articulo = this.articulo();
    if (!articulo || this.busqueda() !== busqueda) return;
    const largas = busqueda.terminos.filter(t => t.length > 3);
    if (!busqueda.enTodos && busqueda.terminos.length) marcarTexto(articulo, largas.length ? largas : busqueda.terminos, SIN_MARCAR);
    const alLlegar = !this.ruta.snapshot?.queryParamMap.get('seccion') && !this.historial.deVuelta;
    const primera = busqueda.halladas[0] && this.cabecera(busqueda.halladas[0].id);
    if (primera && (siempre || alLlegar)) this.llevarA(primera, 'auto');
  }

  // Busca también en los demás manuales y dice en cuáles aparece, con enlace a
  // la búsqueda; desde el índice, es toda la búsqueda. Con el mismo criterio
  // (`seccionesCon`), para que lo ofrecido coincida con lo que allí se
  // encuentra. Las peticiones tienen plazo y se cancelan si cambia la búsqueda.
  private consultaALosDemas?: AbortController;
  private async buscarEnLosDemas(busqueda: Busqueda) {
    this.consultaALosDemas?.abort();
    const control = new AbortController();
    this.consultaALosDemas = control;
    const senal = conPlazo(control.signal, 10_000);
    const consultados = Object.entries(MANUALES).filter(([clave]) => clave !== 'indice' && clave !== this.pedido());
    const resultados = await Promise.all(consultados.map(async ([clave, entrada]) => {
      try {
        const respuesta = await fetch(`manuales/${entrada.md}`, { signal: senal });
        if (!respuesta.ok) throw new Error(`${respuesta.status}`);
        const sale = seccionesCon(documentoDelManual(await respuesta.text(), clave), busqueda.terminos).length > 0;
        return { clave, titulo: entrada.titulo, sale };
      } catch {
        return { clave, titulo: entrada.titulo, sale: null };
      }
    }));
    // Si entretanto se buscó otra cosa, este aviso ya no está.
    if (control.signal.aborted || this.busqueda() !== busqueda) return;
    const otros: EnLosDemas = {
      hallados: resultados.filter(r => r.sale === true),
      sinConsultar: resultados.filter(r => r.sale === null),
      consultados: resultados.length
    };
    this.enLosDemas.set(otros);
    // Lo que se añade: desde el índice, la frase entera; desde un manual, la de
    // después de «no sale en este manual», si hay.
    const parrafos = parrafosDe(busqueda, otros);
    const dicho = busqueda.enTodos ? parrafos[0] : parrafos[1];
    if (dicho) this.anuncioBusqueda.di(leidoDe(dicho));
  }

  alBuscar(evento: Event, valor: string) {
    evento.preventDefault();
    const consulta = valor.trim();
    if (!consulta) { this.quitarBusqueda(); return; }
    this.limpiarBusqueda();
    void this.enrutador.navigate([], { relativeTo: this.ruta, queryParams: { buscar: consulta, seccion: null }, queryParamsHandling: 'merge', replaceUrl: true, info: 'quieta' });
    this.buscarTrasPintar(consulta);
  }

  private limpiarBusqueda() {
    this.aplicada = '';
    this.consultaALosDemas?.abort();
    this.busqueda.set(null);
    this.enLosDemas.set(null);
    const articulo = this.articulo();
    if (articulo) desmarcarTexto(articulo);
  }

  quitarBusqueda() {
    this.limpiarBusqueda();
    const campo = this.campo()?.nativeElement;
    if (campo) campo.value = '';
    this.conTexto.set(false);
    void this.enrutador.navigate([], { relativeTo: this.ruta, queryParams: { buscar: null }, queryParamsHandling: 'merge', replaceUrl: true, info: 'quieta' });
    const titulo = this.articulo()?.querySelector<HTMLElement>(':scope > h1');
    if (titulo) {
      if (!titulo.hasAttribute('tabindex')) titulo.setAttribute('tabindex', '-1');
      titulo.focus();
    }
  }

  async copiarEnlace(id: string) {
    const enlace = `${location.origin}${location.pathname}#/manual/${this.pedido()}?seccion=${encodeURIComponent(id)}`;
    let dicho: string;
    try {
      await navigator.clipboard.writeText(enlace);
      dicho = 'Enlace copiado. ';
    } catch {
      dicho = 'No se ha podido copiar: el enlace es ' + enlace + ' ';
    }
    this.copiada.set(id);
    this.copia.di(dicho);
  }

  volverAlIndice(desde: string) {
    const indice = this.articulo()?.querySelector<HTMLElement>('nav.indice-manual');
    const entrada = indice?.querySelector<HTMLElement>(`[data-seccion="${CSS.escape(desde)}"]`);
    if (!indice || !entrada) return;
    // Con el índice fijo en su columna, basta con mostrar su entrada. Si no, se
    // sube a su principio, salvo que así la entrada quede por debajo de lo que
    // se ve, bajo la navegación de abajo o fuera de la ventana: un índice largo
    // en el teléfono, con la letra grande. Entonces la entrada va al centro,
    // con su anillo.
    if (getComputedStyle(indice.closest('.lateral-manual') ?? indice).position === 'sticky') {
      entrada.scrollIntoView({ block: 'nearest' });
    } else {
      const { arriba, abajo } = banda();
      const sitio = abajo - arriba;
      const cabe = entrada.getBoundingClientRect().bottom + 8 - indice.getBoundingClientRect().top <= sitio;
      (cabe ? indice : entrada).scrollIntoView({ behavior: desplazamiento(), block: cabe ? 'start' : 'center' });
    }
    entrada.focus({ preventScroll: true });
  }

  private llevarA(destino: HTMLElement, comportamiento: ScrollBehavior) {
    this.visitada = destino.id;
    if (!destino.hasAttribute('tabindex')) destino.setAttribute('tabindex', '-1');
    destino.scrollIntoView({ behavior: comportamiento, block: 'start' });
    destino.focus({ preventScroll: true });
  }

  atajo(evento: KeyboardEvent) {
    const campo = this.campo()?.nativeElement;
    if (campo && esAtajo('/', evento)) irAlCampo(evento, campo);
  }

  // La sección en lectura lleva «aria-current» en el índice: la última cuyo
  // encabezado pasó un cuarto de pantalla bajo la barra, o la última al final
  // del documento. Se pinta solo desde 1024 px.
  private soltarLectura?: () => void;
  private seguirLaLectura() {
    const articulo = this.articulo();
    const caja = articulo?.querySelector<HTMLElement>(':scope > .lateral-manual');
    if (!articulo || !caja) return;
    const secciones = [...articulo.querySelectorAll<HTMLElement>(':scope > h2')];
    const entradas = [...caja.querySelectorAll<HTMLElement>('nav.indice-manual [data-seccion]')];
    let anterior = -1;
    this.soltarLectura = seguirLaLectura(() => secciones, (actual) => {
      this.enLectura.set(actual);
      if (actual === anterior) return;
      anterior = actual;
      // Si la caja no cabe, se desplaza para mostrar la entrada en curso, solo al
      // cambiar de sección para no interferir con el desplazamiento manual.
      const entrada = entradas[actual];
      if (!entrada || getComputedStyle(caja).position !== 'sticky') return;
      const e = entrada.getBoundingClientRect(), c = caja.getBoundingClientRect();
      if (e.top < c.top) caja.scrollTop -= c.top - e.top + 16;
      else if (e.bottom > c.bottom) caja.scrollTop += e.bottom - c.bottom + 16;
    });
  }

  ngOnDestroy() {
    this.soltarCarriles();
    this.soltarLectura?.();
    this.consultaALosDemas?.abort();
    this.anuncioBusqueda.calla();
    this.copia.calla();
  }

  // Foco al título del manual, que llega después de la navegación. Solo si el
  // foco sigue en `main` o cayó en el cuerpo (como tras «Reintentar carga»).
  // Con «atrás», el foco va a lo primero que se vea (`enfocarElContenido`), ya
  // pintado: la raíz devuelve la página a la altura en que se dejó cuando el
  // documento la alarga, al medirla (`historial.ts`).
  //
  // Si el foco estaba a la vista fuera de `main` (en el pie, tras tabular más
  // allá de la página aún vacía), lo que llega encima lo empuja miles de
  // píxeles abajo, y Chromium, con la página arriba del todo, no ancla el
  // desplazamiento: se trae de vuelta.
  private enfocarTitulo(fuera: HTMLElement | null) {
    const main = this.raiz.nativeElement.querySelector<HTMLElement>('main');
    const activo = document.activeElement;
    if (fuera && activo === fuera) { aLaVista(fuera); return; }
    if (activo !== main && activo !== document.body) return;
    const enfocar = () => { if (document.activeElement === activo) enfocarElContenido(this.raiz.nativeElement); };
    if (this.historial.deVuelta) trasPintar(enfocar); else enfocar();
  }

  // Lo enfocado que se ve, fuera de `main`.
  private focoFuera(): HTMLElement | null {
    const activo = document.activeElement as HTMLElement | null;
    if (!activo || activo === document.body) return null;
    if (this.raiz.nativeElement.querySelector('main')?.contains(activo)) return null;
    const r = activo.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight ? activo : null;
  }
}
