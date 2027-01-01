import { Component, ElementRef, Injectable, Injector, afterNextRender, computed, inject, linkedSignal, signal } from '@angular/core';
import { NavigationStart, Router, RouterLink } from '@angular/router';
import { IconoComponent } from './icono.component';
import { PolivozService } from '../../services/polivoz.service';
import { Armazon } from './armazon';
import { plegarSiSaleElFoco } from './dialogo.directive';
import { faseDelCalendario, zonaConocidaDelNavegador } from '../../services/calendario';
import { DiaComponent } from './dia.component';
import { unidad } from '../../services/cifras';
import { guardarEn, leerGuardado } from '../../services/sesion';
import { enfocarTrasPintar } from './foco';
import { seguirAlBoton } from './vista';
import { segundoClic } from './atajo';

// El día de la DEMO y la fase, que se deriva del calendario.
//
// No es un poder de ningún rol: está en el armazón, con el aspecto de la DEMO
// (violeta, contorno a trazos y su marca) y la letra de la interfaz, no la
// monoespaciada del sello, que pediría otra descarga. Se anuncia mientras dura
// porque algunas consecuencias no se deshacen.
//
// La chapa del día está en la barra (`barra-aplicacion.component.ts`) y abre y
// pliega lo de aquí, que va debajo en el documento. Desde 640 px es una banda
// bajo la barra; en el teléfono, una hoja sobre la página. El estado
// compartido está aquí.

// El plegado se guarda por pestaña en `sessionStorage`, como toda la DEMO, y
// sin almacén dura lo que la pestaña sin recargar. Por defecto, desplegada,
// para que se vea que el día se mueve, salvo en pantalla baja (el teléfono
// tumbado, la página ampliada): allí sus cien píxeles sacarían de la vista el
// duelo, que la sala encoge para que se lea entero. La hoja del teléfono nace
// cerrada y se cierra al navegar: ocupa media vista.
@Injectable({ providedIn: 'root' })
export class EstadoDelDia {
  private static readonly CLAVE = 'zovilop.diaDemoPlegada';
  private readonly armazon = inject(Armazon);
  // Lo que se eligió a mano en esta pestaña, o nada.
  private readonly elegida = signal(leerGuardado<boolean | null>(EstadoDelDia.CLAVE,
    guardado => guardado === 1 ? true : guardado === 0 ? false : null, null));
  // Sin elegir, la banda sigue al alto. Al bajar con el foco dentro, se queda
  // abierta, como la hoja al pasar al teléfono: cerrarla perdería el foco.
  private readonly enPantallaBaja = linkedSignal({
    source: this.armazon.baja,
    computation: (baja) => baja && !document.activeElement?.closest('#dia-demo')
  });
  readonly plegada = computed(() => this.elegida() ?? this.enPantallaBaja());
  // Al pasar al teléfono (al girarlo, al estrechar la ventana), la hoja se abre
  // solo si el foco ya está en la banda: con él dentro, se perdería al
  // cerrarla; con él fuera, la hoja caería encima de lo enfocado y, como el
  // foco no ha estado en ella, no la cerraría al salir.
  readonly hoja = linkedSignal({
    source: this.armazon.telefono,
    computation: (telefono) => telefono && !!document.activeElement?.closest('#dia-demo')
  });

  // Abierta a mano, la banda o la hoja entra con la animación de despliegue;
  // al cargar la pantalla ya está. Se apaga al acabar, para que el armazón no
  // la repita al volver a montarse.
  readonly aMano = signal(false);

  // Abierta: la banda desplegada desde 640 px, o la hoja en el teléfono.
  readonly abierta = computed(() => this.armazon.telefono() ? this.hoja() : !this.plegada());

  constructor() {
    inject(Router).events.subscribe(e => { if (e instanceof NavigationStart) this.hoja.set(false); });
  }

  plegar(si: boolean) {
    this.elegida.set(si);
    guardarEn(EstadoDelDia.CLAVE, si ? 1 : 0);
  }

  // El control pulsado desaparece; sin esto el foco caería al <body>. Lo que
  // se enfoca puede ir fuera de la banda (en la barra).
  enfocar(selector: string, inyector: Injector) {
    enfocarTrasPintar(document.body, inyector, selector);
  }
}

@Component({
  selector: 'app-dia-demo',
  imports: [IconoComponent, DiaComponent, RouterLink],
  host: { class: 'block', '(keydown.escape)': 'escape($event)', '(document:click)': 'clicFuera($event)', '(document:pointerup)': 'clicFuera($event)', '(focusout)': 'focoFuera($event)' },
  template: `
    @if (estado.abierta()) {
      <!-- Región con nombre: está fuera de la barra y del contenido. -->
      <aside id="dia-demo" aria-label="Día de la DEMO" [attr.data-dia-movido]="servicio.diaFijado() ? '' : null"
        class="bg-fondo max-sm:bg-superficie max-sm:absolute max-sm:inset-x-0 max-sm:top-full max-sm:shadow-2"
        [class.max-sm:cae-de-la-barra]="porQue()" [class.animate-despliegue]="estado.aMano()" (animationend)="estado.aMano.set(false)">
        <div class="text-demo border-b border-dashed border-demo-borde">
        <!-- El botón de plegar queda aparte, a la derecha del primer renglón,
             para no bajar solo a otro renglón. -->
        <div class="marco py-3 sm:py-1 flex items-start gap-4 text-micro">
        <div class="flex-1 min-w-0 flex flex-wrap items-center gap-x-4 gap-y-2">
          <!-- En el teléfono y con el dedo, sin la marca: ya la dice la chapa.
               Delante de los controles, en una tableta de pie los bajaría de
               renglón según lo que midiera su aviso, y el segundo toque caería
               en otro botón. -->
          <span class="font-semibold max-sm:hidden dedo:hidden">DEMO</span>

          <!-- Los controles van delante de lo que cambia de ancho, para que
               «día movido» no los desplace entre dos toques. Si no caben en un
               renglón, se reparten de dos en dos: en uno, a 320 px con la letra
               del navegador a 24 px, la muy grande y el espaciado de quien
               lee, «+7» quedaría bajo el botón de cerrar. -->
          <span class="flex flex-wrap items-center gap-2">
            <span class="self-start flex flex-wrap items-center gap-1">
              <!-- El nombre entero sale por «data-pista» («title» tarda y no
                   sale en táctil); el «aria-label» empieza por lo visible
                   (WCAG 2.5.3). -->
              <button type="button" data-mover="-7" (click)="mover(-7)" [class]="boton" data-pista="Retroceder una semana" aria-label="−7: retroceder una semana">−7</button>
              <button type="button" data-mover="-1" (click)="mover(-1)" [class]="boton" data-pista="Retroceder un día" aria-label="−1: retroceder un día">−1</button>
              <!-- Los que llegan a la Clasificación avisan antes de pulsar,
                   como «Siguiente fase». -->
              <button type="button" data-mover="1" (click)="mover(1, $event)" [class]="boton + (avisoDe(1) ? ' pista-frase' : '')"
                [attr.data-pista]="'Avanzar un día' + (avisoDe(1) ? '. ' + avisoDe(1) : '')" aria-label="+1: avanzar un día"
                [attr.aria-describedby]="avisoDe(1) ? 'concluye-con-1' : null">+1</button>
              <button type="button" data-mover="7" (click)="mover(7, $event)" [class]="boton + (avisoDe(7) ? ' pista-frase' : '')"
                [attr.data-pista]="'Avanzar una semana' + (avisoDe(7) ? '. ' + avisoDe(7) : '')" aria-label="+7: avanzar una semana"
                [attr.aria-describedby]="avisoDe(7) ? 'concluye-con-7' : null">+7</button>
              <!-- Qué mueven, en el teléfono y en la tableta: con el dedo no
                   sale el globo, y sin esto serían cuatro cifras sueltas. Al
                   oído ya lo dice el nombre de cada botón. -->
              <span aria-hidden="true" class="hidden dedo:inline ml-1 font-semibold">días</span>
            </span>

            <!-- Salta hasta la próxima frontera de fase del comicio activo
                 (12:00 de su zona), en jornadas enteras. Desde la Votación,
                 avisa antes de pulsar: en la Clasificación el comicio
                 concluye, y eso no se deshace al volver. Con «self-start»,
                 los días y él siguen arriba, en su sitio, aunque el aviso de al
                 lado lleve más renglones. -->
            @if (diasHastaLaSiguienteFase(); as dias) {
              <button type="button" data-siguiente-fase (click)="mover(dias, $event)" [class]="botonConRotulo + ' self-start pista pista-frase'"
                [attr.data-pista]="pistaDeLaSiguienteFase(dias) + (avisoDe(dias) ? '. ' + avisoDe(dias) : '')"
                [attr.aria-label]="'Siguiente fase: ' + pistaDeLaSiguienteFase(dias).toLowerCase()"
                [attr.aria-describedby]="avisoDe(dias) ? 'concluye-con-la-fase' : null">
                Siguiente fase<app-icono nombre="flecha-derecha" [tamano]="14" clase="flecha" />
              </button>
            }
            <!-- Con el ratón o el teclado lo dice el globo. Con el dedo, el
                 globo de lo que se pulsa no sale, y un toque concluiría el
                 comicio sin aviso: por eso va también a la vista, breve y
                 junto a los botones, para no alargar la hoja. Y también en la
                 página que traduce el navegador, que no traduce los globos: le
                 pone a la raíz «translated-ltr», o «-rtl». La frase entera es la
                 que se oye, y cada botón tiene la suya: uno concluye solo el
                 comicio que se mira, otro también los de otras casas, que
                 mover el día concluye igual aunque no estén en pantalla. Van
                 ocultas del todo («hidden»): se oyen con su botón, que las cita
                 en su descripción, y no al recorrer la página, donde saldrían
                 seguidas, dos veces la misma. -->
            @if (avisoDe(1); as aviso) { <span id="concluye-con-1" hidden>{{ aviso }}</span> }
            @if (avisoDe(7); as aviso) { <span id="concluye-con-7" hidden>{{ aviso }}</span> }
            @if (diasHastaLaSiguienteFase(); as dias) {
              @if (avisoDe(dias); as aviso) { <span id="concluye-con-la-fase" hidden>{{ aviso }}</span> }
            }
            @if (aLaVista(); as breve) {
              <span data-concluye-a-la-vista aria-hidden="true" class="hidden dedo:block [[class*=translated-]_&]:block flex-1 min-w-32 text-pequeno font-semibold">{{ breve }}</span>
            }
          </span>

          <span role="status" aria-live="polite" aria-atomic="true" class="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span class="sr-only">Día de la DEMO:</span>
            <!-- Con el día de la semana y no en ISO: el calendario cierra
                 siempre el mismo día. -->
            <span class="font-semibold tabular-nums"><app-dia [fecha]="servicio.hoy()" entera /></span>
            <!-- La hora, porque las fases cambian a las 12:00 de cada zona.
                 Oculta a la región viva, que la anunciaría cada minuto; va
                 aparte, en sr-only. Cada punto va con lo que lo precede, para
                 no abrir renglón. -->
            <span data-hora class="tabular-nums" aria-hidden="true">{{ hora() }}@if (enOtraZona()) {&ngsp;en tu zona}@if (servicio.fase() || servicio.diaFijado()) {<span class="ml-2">·</span>}</span>
            @if (servicio.fase(); as fase) {
              <!-- Al oído, una coma en lugar de cada punto, que se oculta.
                   Programado no es una fase, sino el estado de antes. -->
              <span><span class="sr-only">, </span>{{ fase === 'Programado' ? 'comicio' : 'fase' }} <strong>{{ fase }}</strong>@if (servicio.diaFijado()) {<span aria-hidden="true" class="ml-2">·</span>}</span>
            }
            <!-- El día movido se dice en texto, no solo con color. -->
            @if (servicio.diaFijado()) {
              <strong><span class="sr-only">, </span>día movido</strong>
            }
          </span>
          <span class="sr-only">Hora en tu zona: {{ hora() }}</span>

          <!-- Las consecuencias del viaje en una frase y el porqué a un clic.
               De vuelta en la fecha real, el rastro que quedó. El botón no
               cambia de sitio en la plantilla, para no perder el foco. -->
          @if (aviso(); as a) {
            <div data-aviso-del-viaje class="min-w-0" [class.basis-full]="porQue()">
              <p [class]="porQue() ? '' : 'inline'">
                <span class="font-semibold">{{ a === 'rastro' ? 'Has vuelto a la fecha real, pero el viaje dejó rastro' : seQueda() ? 'Sigue en ' + servicio.fase() + ': lo hecho no se deshace' : 'Las fases cambian solas, y avanzar deja rastro' }}</span>.@if (porQue()) { {{ a === 'rastro' ? 'Lo hecho sigue hecho:' : (seQueda() ? 'Las fases cambian' : 'Cambian') + ' a las 12:00 de la zona de cada comicio, y nadie las decreta.' }}}
              </p>
              @if (porQue()) {
                @if (a === 'movido') {
                  <p class="mt-1 max-w-lectura">En uso real, los días pasan solos. Aquí los mueves tú, y los demás miembros de las casas, que son del escenario, no firman ni votan por el camino. Al volver:</p>
                }
                <ul class="my-1 max-w-lectura list-disc pl-5 space-y-0.5">
                  <li>Un comicio con contribuciones firmadas no vuelve antes de la Publicación.</li>
                  <li>Uno con duelos servidos se queda en la Votación.</li>
                  <li>Uno que llegó a la Clasificación sigue concluido, y su factura no se recalcula.</li>
                  <li>Ninguno reabre una fase que el registro de su casa ya dejó atrás.</li>
                </ul>
                @if (seQueda() && !servicio.viajeConEfectos()) {
                  <!-- El enlace vuelve también a hoy: con «Volver a hoy», este
                       porqué se va, y el enlace con él. -->
                  <p class="inline">Para ver otra fase, <a routerLink="/login" (click)="servicio.volverAHoy()" class="enlace font-semibold">vuelve a hoy y elígela en la pantalla de acceso</a>.</p>
                } @else {
                  <p class="inline">Para borrar el rastro, reinicia la DEMO desde la <a routerLink="/login" class="enlace font-semibold">pantalla de acceso</a>.</p>
                }
              }
              <span>&ngsp;</span><button #botonPorQue type="button" data-por-que (click)="alternarPorQue(botonPorQue)" [attr.aria-expanded]="porQue()"
                class="enlace font-semibold">{{ porQue() ? 'Menos' : 'Por qué' }}</button>
            </div>
          }

          <!-- «Volver a hoy», tras el aviso: al irse no deja nada en su
               sitio. Delante, el aviso subiría a ocuparlo, y con el dedo su
               «Por qué» quedaría bajo el dedo que acaba de pulsar. Desde
               640 px, al final del renglón: al principio lo taparía el globo
               del salto recién pulsado, que se quedaría con el primer clic. -->
          @if (servicio.diaFijado()) {
            <button type="button" data-volver-a-hoy (click)="volver()" [class]="botonConRotulo + ' sm:ml-auto'">Volver a hoy</button>
          }
        </div>

          <!-- Plegar la banda o cerrar la hoja, como la chapa; el foco va a
               ella. -->
          <button type="button" (click)="cerrar()" aria-expanded="true" aria-controls="dia-demo"
            [attr.aria-label]="armazon.telefono() ? 'Cerrar el día de la DEMO' : 'Plegar el día de la DEMO'"
            [attr.data-pista]="armazon.telefono() ? 'Cerrar' : 'Plegar'"
            class="shrink-0 w-7 h-7 dedo:w-diana dedo:h-diana flex items-center justify-center rounded-control border border-demo encima:bg-demo-fondo transition-colors pista">
            <app-icono [nombre]="armazon.telefono() ? 'cerrar' : 'angulo-arriba'" [tamano]="16" />
          </button>
        </div>
        </div>
      </aside>
    }
  `
})
export class DiaDemoComponent {
  readonly servicio = inject(PolivozService);
  readonly armazon = inject(Armazon);
  readonly estado = inject(EstadoDelDia);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly inyector = inject(Injector);

  // El aviso del viaje: día movido o vuelta con rastro. El porqué se repliega
  // cuando cambia el aviso.
  readonly aviso = computed<'movido' | 'rastro' | null>(() =>
    this.servicio.diaFijado() ? 'movido' : this.servicio.viajeConEfectos() ? 'rastro' : null);
  readonly porQue = linkedSignal({ source: this.aviso, computation: () => false });
  // Si el comicio que se mira no sigue al día hacia atrás: lo hecho en él lo
  // deja en su fase (`instanteDe`, en el servicio), con otra en el calendario
  // para la fecha de la banda. Sin decirlo, retroceder parecería no hacer nada.
  // Sin rastro del viaje, lo hecho es casi siempre lo sembrado, que tampoco se
  // va al reiniciar la DEMO: el porqué no aconseja reiniciarla, sino que dice
  // dónde se ve otra fase.
  readonly seQueda = computed(() => {
    const calendario = this.servicio.calendario();
    return !!calendario && faseDelCalendario(calendario, this.servicio.ahora()) !== this.servicio.fase();
  });
  // Lo desplegado va delante de su botón, que baja con ello: la página sigue al
  // botón.
  alternarPorQue(boton: HTMLElement) {
    this.porQue.update(v => !v);
    seguirAlBoton(boton, this.inyector);
  }

  escape(e: Event) {
    if (!this.armazon.telefono() || !this.estado.hoja()) return;
    e.stopPropagation();
    this.cerrar();
  }

  // También al soltar el puntero, por Safari en iPhone (`menu.component.ts`).
  clicFuera(e: MouseEvent) {
    if (!this.armazon.telefono() || !this.estado.hoja()) return;
    if ((e.target as Element).closest?.('#dia-demo, [data-desplegar-dia]')) return;
    this.estado.hoja.set(false);
  }

  // El foco que sale de la hoja con el tabulador, o a otro control, la cierra
  // también: lo enfocado al principio de la página quedaría debajo (WCAG
  // 2.4.11), y su Escape, que es de la hoja, ya no la alcanzaría. No la cierra
  // si va a la chapa, que la cierra al pulsarse y si no la volvería a abrir, ni
  // si sube a una ventana abierta encima, como la lista de atajos
  // (`plegarSiSaleElFoco`, como «Más» y el menú de la cuenta).
  focoFuera(e: FocusEvent) {
    if (this.armazon.telefono() && this.estado.hoja())
      plegarSiSaleElFoco(e, this.raiz.nativeElement, () => this.estado.hoja.set(false), '[data-desplegar-dia]');
  }

  cerrar() {
    if (this.armazon.telefono()) this.estado.hoja.set(false);
    else this.estado.plegar(true);
    this.estado.enfocar('[data-desplegar-dia]', this.inyector);
  }

  // Contorno en violeta pleno: el de la DEMO es decorativo y no basta como
  // frontera de botón. Los de rótulo no llevan `pista`: sin `data-pista`
  // sacarían un globo vacío.
  readonly boton = 'w-8 h-7 dedo:w-diana dedo:h-diana rounded-control border border-demo font-semibold tabular-nums '
    + 'encima:bg-demo-fondo transition-colors pista';
  readonly botonConRotulo = 'inline-flex items-center gap-2 min-h-7 dedo:min-h-diana px-3 rounded-control border border-demo font-semibold '
    + 'encima:bg-demo-fondo transition-colors';

  // La hora con que se deciden las fases, en la zona de quien mira. Si la del
  // comicio es otra, lo indica, porque las fases cambian a las 12:00 de esa.
  private readonly formatoDeHora = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' });
  readonly hora = computed(() => this.formatoDeHora.format(this.servicio.ahora()));
  private readonly zonaDeQuienMira = zonaConocidaDelNavegador();
  readonly enOtraZona = computed(() => {
    const calendario = this.servicio.calendario();
    return !!calendario && calendario.huso !== this.zonaDeQuienMira;
  });

  // Cuántas jornadas faltan para que cambie la fase del comicio que se mira; 0
  // cuando ya no le queda frontera por delante, y a quien no mira ninguno (la
  // Dirección, el Técnico sin visita), que también puede mover el día.
  readonly diasHastaLaSiguienteFase = computed(() => this.servicio.diasDeFase());

  // El globo dice cuántos días; el nombre accesible antepone el rótulo
  // (WCAG 2.5.3).
  pistaDeLaSiguienteFase(dias: number): string {
    return `Avanzar ${unidad(dias, 'día', 'días')}, hasta que cambie la fase`;
  }

  // La Clasificación concluye el comicio y no vuelve atrás (`instanteDe`).
  // Llegan a ella «Siguiente fase» desde la Votación y +1 o +7 cuando no
  // quedan más días; +7, también desde el final de la Publicación con algún
  // cambio de hora (`diasHastaQueConcluyan`). Y mover el día concluye a la
  // vez todos los del servicio que lleguen a ella (`alDia`), estén o no en
  // pantalla: cada salto dice si concluye el que se mira y cuántos más. A quien
  // no mira ninguno, la Dirección o el Técnico sin visita, también.
  concluye(dias: number): { este: boolean; otros: number } {
    const llegan = this.servicio.diasHastaQueConcluyan().filter(c => c.dias > 0 && dias >= c.dias);
    const este = llegan.some(c => c.id === this.servicio.comicioActivo());
    return { este, otros: llegan.length - (este ? 1 : 0) };
  }
  // La frase de cada botón, o nada si no concluye ninguno; en la página solo
  // está, oculta, la del botón que la cita, para que el lector de pantalla no
  // la lea de corrido.
  readonly CONCLUYE = 'En la Clasificación, el comicio concluye: se cierra su factura y ya no vuelve atrás, aunque vuelvas a hoy.';
  avisoDe(dias: number): string {
    const { este, otros } = this.concluye(dias);
    if (!este && !otros) return '';
    if (!otros) return this.CONCLUYE;
    const mas = otros === 1 ? 'otro de la DEMO' : `otros ${otros} de la DEMO`;
    if (este) return `En la Clasificación, el comicio concluye, y este salto concluye también ${mas}: cada uno cierra su factura y ya no vuelve atrás, aunque vuelvas a hoy.`;
    return otros === 1
      ? 'Este salto concluye un comicio de la DEMO, que llega a su Clasificación: cierra su factura y ya no vuelve atrás, aunque vuelvas a hoy.'
      : `Este salto concluye ${otros} comicios de la DEMO, que llegan a su Clasificación: cada uno cierra su factura y ya no vuelve atrás, aunque vuelvas a hoy.`;
  }
  // Con el dedo, donde no sale el globo, el aviso breve a la vista: basta mirar
  // el salto que más avanza de los que se ofrecen. Del comicio que se mira dice
  // que es para siempre, porque «Volver a hoy» parece deshacerlo. A quien no
  // mira ninguno no le dice «otros», sino cuántos.
  readonly aLaVista = computed(() => {
    const { este, otros } = this.concluye(Math.max(7, this.diasHastaLaSiguienteFase()));
    const [otro, otroComicio, uno] = otros === 1 ? ['otro', 'otro comicio', 'un comicio'] : ['otros', 'otros comicios', `${otros} comicios`];
    return este ? `La Clasificación concluye el comicio para siempre${otros ? `, y ${otro} de la DEMO` : ''}.`
      : otros ? `Avanzar concluye ${this.servicio.comicioActivo() ? otroComicio : uno} de la DEMO.` : '';
  });

  // El segundo clic de un doble clic mueve el día como el primero, salvo si
  // concluye un comicio: lo mandó la misma mano antes de que el botón avisara,
  // y «Siguiente fase», desde la Publicación, se saltaría la Votación para
  // siempre.
  mover(dias: number, evento?: Event) {
    if (segundoClic(evento) && this.avisoDe(dias)) return;
    this.servicio.viajarDias(dias);
    this.retenerFoco();
  }

  volver() {
    this.servicio.volverAHoy();
    this.retenerFoco();
  }

  // Mover el día puede quitar el botón pulsado; el foco pasa al siguiente
  // control y no al principio de la página. En Safari, el botón pulsado no lo
  // tenía, y no se pierde: pasárselo a «Siguiente fase» dejaría el comicio a
  // una tecla de concluir.
  private retenerFoco() {
    const banda = this.raiz.nativeElement;
    if (!banda.contains(document.activeElement)) return;
    afterNextRender(() => {
      if (document.activeElement && document.activeElement !== document.body) return;
      (banda.querySelector<HTMLElement>('[data-siguiente-fase]')
        ?? banda.querySelector<HTMLElement>('[data-volver-a-hoy]')
        ?? banda.querySelector<HTMLElement>('[data-mover="1"]'))?.focus();
    }, { injector: this.inyector });
  }
}
