import { Component, DestroyRef, Injector, computed, effect, inject, signal, untracked } from '@angular/core';
import { BotonDirective } from './ui/boton.directive';
import { IconoComponent } from './ui/icono.component';
import { RouterLink } from '@angular/router';
import { PolivozService } from '../services/polivoz.service';
import { Armazon } from './ui/armazon';
import type { Fase, Rol } from '../services/polivoz.service';
import { DIAS_DE_OLVIDO, ESPERA_DE_LA_FIRMA_EN_LETRA, ESPERA_DEL_VOTO_EN_LETRA, parejasDistintas, contribucionesParaRatio, tiempoDeVotar } from '../services/reglas';
import { SEMANAS_EN_LETRA } from '../services/calendario';
import { CODIGO_EN_LETRA } from '../services/alta';
import { conMillares } from '../services/cifras';
import { citaCorta } from '../services/nucleo';
import { BuscadorComponent } from './ui/buscador.component';
import { coincide, estorbo, mismosTerminos, noSale, terminosDe } from './ui/busqueda';
import { MarcadoComponent } from './ui/marcado.component';
import { manualDelRol } from './manuales';
import type { GrupoDelDirectorio } from '../services/tipos';
import { escribirA } from './vistas-de-comunicacion';
import { Impresion } from './ui/impresion';
import { alLlegarAlFragmento } from './ui/indice-local.component';
import { Historial, delRetrato, esBusqueda } from './ui/historial';
import { rotuloDePublicar, rotuloDeVotar } from './ui/rotulos';
import { salidaDeLaSesion, type Salida } from './ui/salida';
import { seguirAlBoton } from './ui/vista';
import { PieComponent } from './ui/pie.component';
import { EncabezadoComponent, migaDeLaCuenta } from './ui/encabezado.component';
import { DISENO_DE_POLIVOZ } from './ui/direcciones';
import { EN_EL_REPOSITORIO, LO_QUE_LE_FALTA } from './ui/en-el-repositorio';

// Centro de ayuda (menú de la cuenta): preguntas frecuentes del puesto con su
// buscador y, al lado, los pasos del rol, el manual, a quién acudir (el canal
// de contacto y denuncia) y la documentación (Apéndice F.6 del diseño).

// Una pregunta de una línea y su respuesta de tres a cinco.
interface Faq { q: string; a: string; }

// Un paso del rol. Solo los de quien participa llevan fase.
interface Paso { t: string; d: string; fase?: Fase; }

// Tres bloques, iguales para los cinco roles, de cinco preguntas cada uno.
const BLOQUES = ['El terreno', 'Tu parte', 'Los límites'];

// Un enlace a un grupo del directorio, con el nombre que le da el buzón.
interface Enlace { fragmento?: string; texto: string }
const escribe = (grupo: GrupoDelDirectorio): Enlace => ({ fragmento: grupo, texto: escribirA(grupo) });

// A quién acudir, por rol: el texto, lo que añade si el problema es un Técnico
// (solo si el servicio tiene alguno) y los enlaces, por orden.
interface Recurso { titulo: string; texto: string; siEsUnTecnico?: string; enlaces: Enlace[] }
const A_QUIEN_ACUDIR = 'A quién acudir';

// Lo que quien se queja no debería tener que adivinar: cada buzón es de su
// titular, y una queja no la lee la persona de quien trata.
const LO_LEEN_DOS = 'Escríbelo con tu nombre: solo lo leeréis tú y quien lo reciba, y no se publica. En uso real, podría leerlo también el operador del servicio.';

@Component({
  selector: 'app-ayuda',
  imports: [BotonDirective, IconoComponent, RouterLink, PieComponent, EncabezadoComponent, BuscadorComponent, MarcadoComponent],
  template: `
    <div class="pantalla">
      <main class="cuerpo-pantalla">
        <app-encabezado [miga]="miga()" titulo="Centro de ayuda"
          frase="Respuestas breves a las dudas de tu puesto. La explicación completa está en tu manual." />

        <!-- En el teléfono, las preguntas van antes que los pasos: primero se
             busca la duda. -->
        <div class="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,var(--container-lectura))_minmax(18rem,1fr)] lg:gap-12 lg:items-start">

          <section aria-labelledby="preguntas-frecuentes" class="min-w-0 filete">
            <h2 id="preguntas-frecuentes" class="text-titulo-4 text-texto mb-4">Preguntas frecuentes</h2>
            <!-- Busca también en las respuestas: la palabra suele estar donde se
                 contesta, no donde se pregunta. -->
            <app-buscador class="mb-6" idCampo="buscar-preguntas" rotulo="Buscar en las preguntas"
              [nota]="pista()" [resultado]="resultadoBusqueda()" [estorbo]="estorbo()" [(consulta)]="consulta" />
            <!-- Sin resultados, se ofrece la misma búsqueda en el manual. -->
            @if (consulta().trim() && !gruposVisibles().length) {
              <p data-al-manual class="-mt-3 mb-6 text-pequeno text-texto-suave">
                <a [routerLink]="manual()" [queryParams]="{ buscar: consulta().trim() }" class="enlace font-semibold text-texto">Buscar «{{ consultaCitada() }}» en el Manual del {{ servicio.miRol() }}</a>, más extenso que esta ayuda.
              </p>
            }
            @for (grupo of gruposVisibles(); track grupo.titulo) {
              <h3 data-bloque class="epigrafe mb-3 mt-8 first-of-type:mt-0">{{ grupo.titulo }}</h3>
              <div class="border-y border-borde filas-separadas">
                @for (faq of grupo.faqs; track faq.q) {
                  <div #fila class="scroll-mb-2">
                    <!-- «aria-expanded»: la flecha que gira no llega al lector de
                         pantalla. La pregunta se parte dentro de la palabra que
                         no le quepa, y la flecha no se sale de la fila. -->
                    <button type="button" (click)="alternar(faq.q, fila)" [attr.aria-expanded]="abierta(faq.q)" class="fila-pulsable w-full flex items-center justify-between gap-4 py-4 text-left">
                      <span class="min-w-0 font-semibold text-pequeno text-texto"><app-marcado [texto]="faq.q" [terminos]="terminos()" /></span>
                      <app-icono nombre="angulo-abajo" [tamano]="16" [clase]="abierta(faq.q) ? 'text-texto-suave shrink-0 giro rotate-180 print:hidden' : 'text-texto-suave shrink-0 giro print:hidden'" />
                    </button>
                    <!-- En papel, todas y enteras (styles.css): la hoja no se
                         despliega. -->
                    @if (abierta(faq.q) || impresion.enCurso()) {
                      <p data-respuesta class="pb-5 text-pequeno text-texto animate-despliegue"><app-marcado class="block max-w-lectura" [texto]="faq.a" [terminos]="terminos()" /></p>
                    }
                  </div>
                }
              </div>
            }
          </section>

          <div class="min-w-0 space-y-6">
            <!-- Los pasos del rol: los de participar (también para Gestor y
                 Anfitrión en modo participación) o los del cargo. -->
            <section data-pasos aria-labelledby="pasos-del-rol" class="filete">
              <h2 id="pasos-del-rol" class="text-titulo-4 text-texto">{{ bloqueInicial().titulo }}</h2>
              <ol role="list" class="mt-5 space-y-5">
                @for (paso of bloqueInicial().pasos; track paso.t; let i = $index) {
                  <li class="flex gap-3" [attr.aria-current]="enCurso(paso) ? 'step' : null">
                    <span aria-hidden="true" data-chapa="paso" class="numero-de-paso" [class]="enCurso(paso) ? 'chapa-acento' : 'chapa-contorno'">{{ i + 1 }}</span>
                    <div class="min-w-0" [class.pt-1]="paso.fase">
                      @if (paso.fase) {
                        <p class="text-micro font-semibold mb-0.5" [class]="enCurso(paso) ? 'text-texto' : 'text-texto-suave'">{{ paso.fase }}@if (enCurso(paso)) { · en curso}</p>
                      }
                      <h3 class="text-base font-semibold text-texto">{{ paso.t }}</h3>
                      <p class="mt-1 max-w-lectura text-pequeno text-texto-suave">{{ paso.d }}</p>
                    </div>
                  </li>
                }
              </ol>
              <!-- El manual va con los pasos, que lo resumen, y el vocabulario
                   con él: las respuestas usan las palabras de la aplicación.
                   Solo el manual lleva el icono del libro: con él, el
                   vocabulario no cabría a 320 px con la letra grande y el
                   espaciado («ajustes»). -->
              <a [routerLink]="manual()" class="enlace-suave diana mt-6 icono-delante gap-2 text-pequeno font-medium">
                <app-icono nombre="libro" [tamano]="16" />
                Manual del {{ servicio.miRol() }}
                <app-icono nombre="flecha-derecha" [tamano]="16" clase="flecha" />
              </a>
              <div class="mt-3 dedo:mt-6">
                <a routerLink="/manual/indice" [queryParams]="{ seccion: 'vocabulario' }" class="enlace-suave diana inline-flex items-center gap-2 text-pequeno font-medium">
                  Vocabulario de la aplicación
                  <app-icono nombre="flecha-derecha" [tamano]="16" clase="flecha" />
                </a>
              </div>
              <div class="mt-5 pt-5 border-t border-borde">
                <a data-despedida [routerLink]="cierre().ruta" [fragment]="cierre().fragmento" zvBoton class="w-full sm:w-auto">
                  {{ cierre().texto }}
                  <app-icono nombre="flecha-derecha" [tamano]="16" clase="flecha" />
                </a>
              </div>
            </section>

            <!-- A quién acudir depende del rol: con enlaces comunes, el Gestor y
                 la Dirección se escribirían a sí mismos. -->
            <section data-recurso aria-labelledby="recurso" class="filete">
              <h2 id="recurso" class="text-titulo-4 text-texto">{{ recurso().titulo }}</h2>
              <p class="mt-2 max-w-lectura text-pequeno text-texto-suave">{{ recurso().texto }}</p>
              @if (recurso().privacidad; as privacidad) {
                <p class="mt-2 max-w-lectura text-pequeno text-texto-suave">{{ privacidad }}</p>
              }
              <!-- Los enlaces son actos: en papel no se pulsan. Con el dedo, cada
                   uno es un renglón de 44 px, y la lista va sin hueco. -->
              <ul role="list" data-no-imprimir class="mt-4 space-y-2 dedo:space-y-0 text-pequeno font-semibold">
                @for (e of recurso().enlaces; track e.texto) {
                  <li><a routerLink="/comunicacion" [fragment]="e.fragmento" class="enlace-limpio inline-flex items-center gap-2 dedo:min-h-diana text-texto">{{ e.texto }}<app-icono nombre="flecha-derecha" [tamano]="16" clase="flecha" /></a></li>
                }
              </ul>
            </section>

            <section aria-labelledby="documentacion" class="filete">
              <h2 id="documentacion" class="text-titulo-4 text-texto">Documentación</h2>
              <p class="mt-2 text-pequeno text-texto-suave">
                Por qué existe el diseño y cómo funciona, de lo más llano a lo más técnico.
              </p>
              <ul role="list" class="mt-4 space-y-2 dedo:space-y-0 text-pequeno font-semibold">
                <li><a routerLink="/manifiesto" class="enlace-limpio inline-flex items-center gap-2 dedo:min-h-diana text-texto">Manifiesto<app-icono nombre="flecha-derecha" [tamano]="16" clase="flecha" /></a></li>
                <li><a routerLink="/metodologia" class="enlace-limpio inline-flex items-center gap-2 dedo:min-h-diana text-texto">Metodología algorítmica<app-icono nombre="flecha-derecha" [tamano]="16" clase="flecha" /></a></li>
                <!-- Enlace externo: abre otra pestaña, sin acceso a esta
                     (noopener), y lo avisa con la flecha y en texto oculto. -->
                <li><a [href]="DISENO" target="_blank" rel="noopener" class="enlace-limpio inline-flex items-center gap-2 dedo:min-h-diana text-texto">El diseño completo: Polivoz (CC0)<app-icono nombre="flecha-fuera" [tamano]="16" clase="flecha hacia-fuera" /><span class="sr-only"> (se abre en otra pestaña)</span></a></li>
              </ul>
              <!-- Los buzones de la correspondencia son del escenario: lo
                   que se escribe ahí no sale de la pestaña. Lo dice la DEMO,
                   con su marca (en papel no sale). -->
              <p data-buzones-del-escenario class="mt-5 nota-demo">
                <span class="recuadro-marca">DEMO</span>
                <span>Los buzones del escenario no los lee nadie: lo que escribas en ellos no sale de esta pestaña.</span>
              </p>
              <div data-lo-que-le-falta class="mt-6">
                <h3 class="text-pequeno font-semibold text-texto">Lo que le falta para un comicio real</h3>
                <ul role="list" class="mt-2 border-y border-borde filas-separadas">
                  @for (f of faltas; track f.q) {
                    <li #fila data-falta class="scroll-mb-2">
                      <button type="button" (click)="alternar(f.q, fila)" [attr.aria-expanded]="abierta(f.q)" class="fila-pulsable w-full flex items-center justify-between gap-4 py-3 text-left">
                        <span class="min-w-0 font-semibold text-pequeno text-texto">{{ f.q }}</span>
                        <app-icono nombre="angulo-abajo" [tamano]="16" [clase]="abierta(f.q) ? 'text-texto-suave shrink-0 giro rotate-180 print:hidden' : 'text-texto-suave shrink-0 giro print:hidden'" />
                      </button>
                      @if (abierta(f.q) || impresion.enCurso()) {
                        <p class="pb-4 max-w-lectura text-pequeno text-texto animate-despliegue">{{ f.a }}</p>
                      }
                    </li>
                  }
                </ul>
                <p class="mt-3 text-pequeno font-semibold">
                  <a [href]="EN_EL_REPOSITORIO.faltas" target="_blank" rel="noopener" class="enlace-limpio inline-flex items-center gap-2 dedo:min-h-diana text-texto">Cada una, explicada en el README<app-icono nombre="flecha-fuera" [tamano]="16" clase="flecha hacia-fuera" /><span class="sr-only"> (se abre en otra pestaña)</span></a>
                </p>
              </div>
            </section>
          </div>
        </div>
      </main>

      <app-pie />
    </div>
  `
})
export class AyudaComponent {
  servicio = inject(PolivozService);
  private readonly armazon = inject(Armazon);
  protected readonly impresion = inject(Impresion);

  readonly miga = computed(() => migaDeLaCuenta(this.servicio));
  readonly DISENO = DISENO_DE_POLIVOZ;
  readonly faltas = LO_QUE_LE_FALTA;
  readonly EN_EL_REPOSITORIO = EN_EL_REPOSITORIO;

  // Las abiertas se guardan por pregunta: el índice se repite en cada bloque.
  readonly abiertas = signal<ReadonlySet<string>>(new Set());
  abierta(q: string): boolean { return this.abiertas().has(q); }

  // Al abrirla, se trae a la vista su fila, con la respuesta que sale debajo.
  private readonly inyector = inject(Injector);
  alternar(q: string, fila?: HTMLElement) {
    const nuevas = new Set(this.abiertas());
    if (!nuevas.delete(q)) nuevas.add(q);
    this.abiertas.set(nuevas);
    if (fila && nuevas.has(q)) seguirAlBoton(fila, this.inyector);
  }

  // Con cuatro resultados o menos, la búsqueda los abre; con más, quedan
  // plegados. Borrar la búsqueda los pliega. Las de la otra lista
  // (`LO_QUE_LE_FALTA`), que no se buscan, siguen como estaban. La primera
  // pasada respeta las que vuelven guardadas. Solo sigue a lo buscado: las
  // respuestas cambian también con la fase, y mover el día no ha de plegar lo
  // que se está leyendo.
  readonly abrirLoEncontrado = effect(() => {
    const terminos = this.terminos();
    if (this.respetarLasAbiertas) { this.respetarLasAbiertas = false; return; }
    untracked(() => {
      const encontradas = this.gruposVisibles().flatMap(g => g.faqs.map(f => f.q));
      const abrir = terminos.length && encontradas.length <= 4 ? encontradas : [];
      this.abiertas.update(a => new Set([...this.faltas.map(f => f.q).filter(q => a.has(q)), ...abrir]));
    });
  });

  // Con «atrás», «adelante» o al recargar vuelve como se dejó, igual que los
  // demás buscadores (`Historial`): lo buscado y las preguntas abiertas. Si no,
  // seguir un enlace de la página y volver la dejaría vacía y plegada.
  private readonly dejado = inject(Historial).retratarse(
    () => ({ consulta: this.consulta(), abiertas: [...this.abiertas()] }), inject(DestroyRef));
  private respetarLasAbiertas = false;
  constructor() {
    // Quien llega con `#recurso`, desde un aviso de Transparencia («quien la
    // anotó puede reclamarlo»), cae en «A quién acudir» y no arriba.
    alLlegarAlFragmento();
    const consulta = delRetrato(this.dejado, 'consulta', esBusqueda);
    if (consulta !== undefined) this.consulta.set(consulta);
    const abiertas = delRetrato(this.dejado, 'abiertas',
      (v): v is string[] => Array.isArray(v) && v.length <= 100 && v.every(esBusqueda));
    if (abiertas) {
      const hay = new Set([...this.grupos().flatMap(g => g.faqs.map(f => f.q)), ...LO_QUE_LE_FALTA.map(f => f.q)]);
      this.abiertas.set(new Set(abiertas.filter(q => hay.has(q))));
      this.respetarLasAbiertas = true;
    }
  }

  // ---- Lo que cambia con el rol ----
  //
  // Cambia el oficio (qué haces, qué no y a quién acudes); las reglas del
  // comicio son las mismas para todos y se escriben una vez.

  // Participar, en cuatro fases del comicio: la entrada en el censo, sin la que
  // no se firma ni se vota, y lo que se hace dentro, con la firma y la autoría
  // pública, no solo el duelo. El paso de la Votación dice, mientras se vota,
  // cuántas comparaciones caben en el comicio y lo que piden.
  private readonly participar = computed((): { titulo: string; pasos: Paso[] } => ({
    titulo: 'Cómo participar',
    pasos: [
      { fase: 'Registro', t: 'Entra en el censo', d: `Crea tu cuenta con la clave de alta de tu casa. Quien coteja comprueba tu identidad y tu vínculo con la casa, y te entrega en mano un código personal de ${CODIGO_EN_LETRA}, con el que activas tu cuenta. El cotejo ha de ser antes de que se abra la Votación, que fija el censo.` },
      { fase: 'Publicación', t: 'Firma tu contribución', d: `Escribe una sola contribución, breve (un sentimiento, una reflexión o una propuesta), y fírmala con tu nombre completo. Firmar pide ${ESPERA_DE_LA_FIRMA_EN_LETRA} desde que entras, para que no firmes de corrido. Aprovéchalos para pasarla por los tres filtros que se atribuyen a Sócrates. Puedes editarla o retirarla mientras la sala siga abierta.` },
      { fase: 'Votación', t: 'Compara de dos en dos', d: `Te tocan dos contribuciones al azar, nunca la tuya. Votar pide ${ESPERA_DEL_VOTO_EN_LETRA} desde que sale el duelo. Mientras corren, las firmas están tapadas, para que leas el contenido antes de saber quién lo firma. Elige la que te parezca mejor y confírmalo deslizando la barra. No hay empates ni abstenciones.${this.cuantasCaben()}` },
      { fase: 'Clasificación', t: 'Descubre el consenso', d: 'Muchos juicios sueltos componen un orden por mérito. Al cerrarse la votación, se publican a la vez la clasificación, cada voto y cada firma, para que cualquiera pueda auditarla. Por eso tu voto es público y lleva tu nombre.' }
    ]
  }));

  // Las comparaciones que caben en el comicio de la sesión (su techo) y lo que
  // piden. Solo en la Votación: antes, el techo cambia con cada firma y diría
  // cuántas van, y después ya no se vota. Si no cabe ninguna, no se dice.
  private cuantasCaben(): string {
    const techo = this.servicio.limiteEfectivo();
    if (techo <= 0 || this.servicio.fase() !== 'Votación') return '';
    return techo === 1 ? ` En este comicio cabe un duelo: ${tiempoDeVotar(1)}.`
      : ` En este comicio caben hasta ${conMillares(techo)} duelos: ${tiempoDeVotar(techo)}, en una vez o en varias.`;
  }

  enCurso(paso: Paso): boolean {
    return !!paso.fase && paso.fase === this.servicio.fase();
  }

  // Botón final: la salida de la sesión (`salidaDeLaSesion`), la sala que la
  // fase tiene abierta o, si no hay ninguna, el Inicio; un destino fijo
  // llevaría a salas cerradas. Las salas, con el nombre del acto de «Ahora».
  readonly cierre = computed((): Salida => {
    const salida = salidaDeLaSesion(this.servicio, this.armazon.inicio());
    const cuenta = this.servicio.actividadPropia();
    // Con lo firmado y sin tiempo para otra firma, solo queda releerlo.
    if (salida.ruta === '/publicar') return { ...salida, texto: rotuloDePublicar(cuenta.firmadas, this.servicio.cabeUnaFirma() && this.servicio.conBorradorPropio()) };
    if (salida.ruta === '/votar') return { ...salida, texto: rotuloDeVotar(cuenta.votosDados) };
    return salida;
  });

  // El oficio de cada cargo, que va primero mientras se ejerce. Participar no
  // es un cargo: quien participa empieza por `participar`.
  private readonly oficios: Readonly<Record<Exclude<Rol, 'Participante'>, { titulo: string; pasos: Paso[] }>> = {
    'Gestor': {
      titulo: 'Tu trabajo en la puerta',
      pasos: [
        { t: 'Coteja con la persona delante', d: 'Compruebas su identidad y el vínculo que declaró, que decide en qué comicios entra. El cotejo se firma con tu nombre.' },
        { t: 'Entrega su código en mano', d: `Al cotejar emites un código personal de ${CODIGO_EN_LETRA} y se lo das a su titular, que activa con él su cuenta.` },
        { t: 'Vacía la cola antes del censo', d: 'Tienes hasta que se abre la Votación del comicio, que fija su censo. Lo que nadie cotejó se queda fuera de ese censo, sin castigo, y entra en los siguientes si se coteja después.' }
      ]
    },
    'Anfitrión': {
      titulo: 'Tu papel en la casa',
      pasos: [
        { t: 'Convoca con su calendario', d: `Eliges cuándo empiezan las ${SEMANAS_EN_LETRA} del comicio, una por fase, y hasta que se abra su Publicación declaras a quién concierne, entre los vínculos de tu casa.` },
        { t: 'Fija sus parámetros', d: 'La ratio de votos, la extensión de las contribuciones y el umbral de participación, dentro del marco del servicio. La extensión se fija al abrirse la Publicación, y la ratio y el umbral, al abrirse la Votación.' },
        { t: 'Reparte la clave y nombra a quien coteja', d: 'Repartes la clave de alta y, si circula de más, la renuevas. Nombras a los Gestores, que cotejan las cuentas igual que tú. Nada de eso alcanza a lo que se dice o se vota dentro.' }
      ]
    },
    'Técnico': {
      titulo: 'Tu trabajo de campo',
      pasos: [
        { t: 'Atiende a quien lo pide', d: 'Inicio lista las casas que piden atención, cada una con su motivo, sin esperar a que nadie te avise.' },
        { t: 'Entra, y que se te vea', d: 'Entras en cualquier casa sin pedir permiso, pero diciendo por qué. A cambio, el Inicio de cada miembro anuncia la visita con tu nombre y el motivo, y el registro administrativo de la casa guarda, firmados, el comienzo y el fin.' },
        { t: 'Repón lo que falte, y nada más', d: 'Despliegas las casas nuevas, cada una con su primer comicio, y nombras otro Anfitrión cuando una casa te lo pide. Lo que se publica, se vota o se configura dentro no te corresponde.' }
      ]
    },
    'Propietario': {
      titulo: 'Tu papel en el servicio',
      pasos: [
        { t: 'Pon el marco, no las reglas', d: 'Acotas los votos, los caracteres y el umbral que cada Anfitrión puede configurar. Dentro de ese marco, cada casa decide su comicio sin consultarte.' },
        { t: 'Delega el trabajo de campo', d: 'Nombras Técnicos, y son ellos quienes visitan las organizaciones, despliegan las nuevas con su primer comicio y nombran otro Anfitrión donde hace falta.' },
        { t: 'Cobra por comicio celebrado', d: 'La cuenta de cada comicio se cierra el día en que concluye, con las cifras de ese día. No hay cuota mensual.' }
      ]
    }
  };

  bloqueInicial() {
    const rol = this.servicio.miRol();
    if (rol === null || rol === 'Participante' || this.servicio.enModoParticipacion()) return this.participar();
    return this.oficios[rol];
  }

  // A quién acudir: a quien puede arreglarlo (Apéndice F.6). Las dudas y el
  // cotejo, al Gestor o, sin Gestor, al Anfitrión; los fallos técnicos, al
  // Técnico; la mala fe, a quien nombra o releva a quien la comete: la de un
  // Gestor, al Anfitrión; la del Anfitrión, a los Técnicos, y la de un Técnico,
  // a la Dirección, que los nombra. La Dirección solo se propone para eso: para
  // lo demás anularía la delegación en los Técnicos. Quien participa acude a
  // quien coteja en su casa, que depende de ella (`recurso`). Lo que se diga
  // del Técnico (`siEsUnTecnico`) se calla si el servicio no tiene ninguno.
  private readonly recursos: Readonly<Record<Exclude<Rol, 'Participante'>, Recurso>> = {
    'Gestor': {
      titulo: A_QUIEN_ACUDIR,
      texto: 'Los Gestores sois el canal de vuestra casa, y el vuestro es el Anfitrión, que os nombró. Si el problema es él, los Técnicos, que entran sin su permiso y pueden nombrar a otro.',
      siEsUnTecnico: ' Si es un Técnico, la Dirección, que los nombra.',
      enlaces: [escribe('anfitrion'), escribe('tecnicos'), escribe('propietario')]
    },
    'Anfitrión': {
      titulo: A_QUIEN_ACUDIR,
      texto: '¿Fallos técnicos, una casa que no puedes reparar o actos de mala fe? Los Técnicos son tu soporte, pues no necesitan tu permiso y llegan a lo que tú no alcanzas.',
      siEsUnTecnico: ' Si el problema es uno de ellos, la Dirección, que los nombra.',
      enlaces: [escribe('tecnicos'), escribe('propietario')]
    },
    'Técnico': {
      titulo: A_QUIEN_ACUDIR,
      texto: 'Lo que veas en una visita y no podáis resolver ni la casa ni tú, llévalo a la Dirección, de la que dependes.',
      enlaces: [escribe('propietario')]
    },
    'Propietario': {
      titulo: 'Lo que te escriben',
      texto: 'Te escriben sobre todo tus Técnicos, que son quienes visitan las casas, y las casas, cuando el problema es uno de ellos o cuando no hay ninguno. Lo que se resuelve en una casa no sube hasta ti. Eres la última instancia del servicio y no tienes a quién acudir.',
      // Sin grupo: lo que le escriben está en su buzón.
      enlaces: [{ texto: 'Leer la correspondencia recibida' }]
    }
  };

  // El ejemplo del buscador, bajo el campo, con palabras del oficio de cada
  // rol: cada una encuentra alguna de sus preguntas.
  private readonly pistas: Readonly<Record<Rol, string>> = {
    'Participante': 'firma, empate u olvido',
    'Gestor': 'código, vínculo o plazo',
    'Anfitrión': 'clave, umbral o hitos',
    'Técnico': 'visita, permiso o relevo',
    'Propietario': 'marco, factura o garantía'
  };

  pista() {
    return `Busca una palabra, como ${this.pistas[this.rol()]}.`;
  }

  // El rol de la sesión. La ayuda no se abre sin ella (su guardián): en el
  // instante en que se cierra, antes de retirarse la pantalla, queda la guía de
  // quien participa.
  private rol(): Rol {
    return this.servicio.miRol() ?? 'Participante';
  }

  manual() {
    return `/manual/${manualDelRol(this.servicio.miRol())}`;
  }

  // Quien participa acude primero a quien coteja en su casa (`quienCoteja`); a
  // quien es Gestor o Anfitrión de ella, aunque entre como Participante, se le
  // proponen los suyos (`rolPropio`), no escribirse a sí mismo. Un Gestor que
  // aún no activó su cuenta no coteja, y la casa no deja por eso de tenerlo.
  //
  // Quien escribe una queja ha de saber, antes de escribirla, que no la leerá
  // aquel de quien se queja (`LO_LEEN_DOS`), y va en su propio párrafo: la
  // Dirección, que no escribe quejas, no lo necesita.
  recurso(): { titulo: string; texto: string; privacidad: string; enlaces: Enlace[] } {
    const recurso = this.recursoDelRol();
    const privacidad = recurso.titulo === A_QUIEN_ACUDIR ? LO_LEEN_DOS : '';
    if (this.servicio.hayRolDelServicio('Técnico')) {
      return { titulo: recurso.titulo, texto: recurso.texto + (recurso.siEsUnTecnico ?? ''), privacidad, enlaces: recurso.enlaces };
    }
    // Sin Técnicos en el servicio no hay delegación que proteger ni Técnico de
    // quien quejarse: lo que se les escribiría va a la Dirección, que los
    // nombra.
    const sinTecnicos = recurso.enlaces.some(e => e.fragmento === 'tecnicos')
      ? ' Hoy el servicio no tiene Técnicos: los nombra la Dirección.' : '';
    const enlaces = recurso.enlaces.map(e => e.fragmento === 'tecnicos' ? escribe('propietario') : e);
    return { titulo: recurso.titulo, texto: recurso.texto + sinTecnicos, privacidad,
      enlaces: enlaces.filter((e, i) => enlaces.findIndex(o => o.fragmento === e.fragmento) === i) };
  }

  private recursoDelRol(): Recurso {
    const primera = this.servicio.quienCoteja();
    const sinGestor = this.servicio.reparteDeLaCasa().gestores === 0
      ? 'Tu casa no tiene Gestor' : 'Ningún Gestor de tu casa ha activado aún su cuenta';
    const rol = this.servicio.rolPropio();
    if (rol !== null && rol !== 'Participante') return this.recursos[rol];
    return primera.rol === 'Gestor'
      ? { titulo: A_QUIEN_ACUDIR,
          texto: '¿Dudas persistentes o actos de mala fe? Acude a los Gestores de tu casa o, si el problema es uno de ellos, al Anfitrión, que los nombra. ¿Fallos técnicos, o el problema es el Anfitrión? A los Técnicos, que atienden la casa sin pertenecer a ella.',
          siEsUnTecnico: ' Si es un Técnico, a la Dirección, que los nombra.',
          enlaces: [escribe('gestores'), escribe('anfitrion'), escribe('tecnicos'), escribe('propietario')] }
      : { titulo: A_QUIEN_ACUDIR,
          texto: `¿Dudas persistentes o actos de mala fe? ${sinGestor}: acude al Anfitrión, que coteja las altas. ¿Fallos técnicos, o el problema es él? A los Técnicos, que atienden la casa sin pertenecer a ella.`,
          siEsUnTecnico: ' Si es un Técnico, a la Dirección, que los nombra.',
          enlaces: [escribe(primera.grupo), escribe('tecnicos'), escribe('propietario')] };
  }

  // ---- Las cinco guías ----
  //
  // Quince preguntas por rol, sin repetirse, en los mismos tres bloques. Cada
  // pregunta se entiende sola, porque se lee con la respuesta plegada y desde
  // el buscador, y cada respuesta abre con un veredicto breve, como en el
  // Apéndice I del diseño de origen.
  //
  // Las cifras salen del comicio de la sesión (lo vigila `concordancia`).
  // Solo valen con la lista congelada; antes se da la regla con la ratio y el
  // ejemplo de los manuales, con siete.
  get guias(): Record<Rol, Faq[]> {
    const vivas = this.servicio.contribucionesVivas();
    const mias = this.servicio.comparacionesPosibles();          // las que juzga quien firma
    const ajenas = parejasDistintas(vivas);                     // las del comicio entero
    const techo = this.servicio.limiteEfectivo();
    const ratio = this.servicio.config().votosPorParticipante;
    const congelada = this.servicio.listaCongelada();
    // Sin techo no vota nadie, como dice la sala.
    const sinPareja = vivas >= 2
      ? `Con ${vivas} contribuciones vigentes, a quien firmó no le queda ninguna pareja que juzgar`
      : `${vivas ? 'Con una sola contribución vigente' : 'Sin contribuciones vigentes'} no hay pareja que comparar`;
    const techoComun = !congelada
      ? `Con una ratio de ${ratio}, todos votaréis ${ratio === 1 ? 'una vez' : 'hasta ' + ratio + ' veces'}, hayáis firmado o no, si al abrirse la Votación compiten al menos ${contribucionesParaRatio(ratio)} contribuciones; con menos, el techo baja para todos a la vez.`
      : techo
        ? `Con ${vivas} contribuciones y una ratio de ${ratio}, todos votáis ${techo === 1 ? 'una vez' : 'hasta ' + techo + ' veces'}, hayáis firmado o no.`
        : `${sinPareja}, así que nadie vota, haya firmado o no.`;
    const reparto = congelada && vivas >= 3
      ? `entre ${vivas}, en dos de cada ${vivas}. A quien firma le ${mias === 1 ? 'queda 1 pareja posible' : 'quedan ' + conMillares(mias) + ' parejas posibles'} en lugar de ${conMillares(ajenas)}, y ninguna en causa propia.`
      : `entre siete, en dos de cada siete. Con siete, a quien firma le quedarían ${parejasDistintas(6)} parejas posibles en lugar de ${parejasDistintas(7)}, y ninguna en causa propia.`;
    return {

    'Participante': [
      // El terreno
      { q: '¿Un comicio decide algo por mayoría?',
        a: 'No. Descubre un orden, pues las contribuciones se enfrentan de dos en dos, y la suma de esos juicios compone una clasificación por mérito percibido. En cada duelo, eliges cuál de las dos te parece mejor o, si el comicio plantea un enunciado, cuál le responde mejor. El resultado no obliga a nadie, y un comicio no sirve para elegir cargos.' },
      { q: '¿Cuántas contribuciones puedo firmar en un comicio?',
        a: 'Una. Cada miembro del censo firma una sola contribución, de extensión acotada por su Anfitrión, y todas compiten en igualdad, sin hilos, ni respuestas, ni «me gusta». Publicar es voluntario, como votar, y quien no firma nada también juzga, con un voto que pesa igual.' },
      { q: '¿Pesa más el voto de quien publica?',
        a: `No, pesa lo mismo, como el de un Gestor o el del Anfitrión. El techo de votos es común a todo el censo y lo fija lo que alcanza a juzgar quien firma. ${techoComun} Si publicar restara votos, a quien quisiera pesar en el recuento le convendría no publicar.` },
      { q: '¿Por qué quien firma alcanza a juzgar menos duelos?',
        a: `Porque lo suyo no se juzga. Tu contribución queda fuera del sorteo cuando quien vota eres tú. Entre cien mil contribuciones, la propia caería en dos de cada cien mil duelos y daría igual; ${reparto}` },
      { q: '¿Los duelos que me tocan salen al azar?',
        a: 'Sí, pero no a ciegas. El emparejamiento es un sorteo ponderado, en el que cada contribución pesa su puntuación (votos a favor más uno, entre votos en contra más uno). Así, las mejores acaban midiéndose entre sí, pero ninguna deja de entrar en el sorteo, y un mismo duelo no se te repite nunca.' },

      // Tu parte
      { q: '¿Puedo empatar o abstenerme si ninguna de las dos me convence?',
        a: 'No hay empates ni abstenciones, y un voto confirmado no se deshace ni se corrige. Sí puedes dejar de votar cuando quieras, y esa pareja te espera al volver. El empate vaciaría el voto de información, pues unos empatarían casi siempre y otros decidirían por ellos. Y quien pudiera saltarse duelos elegiría en cuáles no queda retratado.' },
      { q: '¿Se publica mi voto con mi nombre?',
        a: `Sí, y a la vista de todos, porque aquí no hay voto secreto. Al cerrarse la votación, cada voto se publica con la firma de quien lo emitió, de modo que el favoritismo sistemático se lee en el documento y en Comparaciones compruebas que los tuyos están todos. Toda tu casa lo lee durante ${DIAS_DE_OLVIDO} días, hasta el olvido programado. Si necesitas anonimato, esta plataforma no te sirve.` },
      { q: '¿Puedo corregir mi contribución después de firmarla?',
        a: `Sí, puedes editarla o retirarla mientras dure la Publicación. Editar es volver a firmar, con otra espera de ${ESPERA_DE_LA_FIRMA_EN_LETRA}. Al abrirse la Votación, la lista se congela con su huella SHA-256, y tu texto ya no se toca.` },
      { q: '¿Y si, después de todo, prefiero no haber participado?',
        a: `Puedes irte. El derecho al olvido lo ejerces en «Mi perfil», con «Eliminar mi rastro», en cualquier fase, también con el comicio concluido, y con él tu contribución sale de la clasificación y tus votos quedan anulados. El olvido programado, en cambio, llega solo, a los ${DIAS_DE_OLVIDO} días de cerrarse la votación, cuando los documentos dejan de publicarse, y no borra nada. Ninguno de los dos alcanza lo que otros descargaron antes.` },
      { q: '¿Qué queda de mí en los documentos publicados si me voy?',
        a: 'Constancias anónimas. Las listas conservan lo imprescindible para que las cuentas sigan cuadrando (que hubo una contribución, que hubo un voto), sin tu nombre, y con eso basta para comprobar que nada desapareció sin dejar rastro. Aun así, como el sorteo se repite con lo publicado, quien lo rehaga casi siempre puede deducir el sentido de cada voto anulado.' },

      // Los límites
      { q: '¿Puede alguien ver resultados parciales antes del cierre?',
        a: 'Nadie, ni de tu casa ni del personal del servicio. Contribuciones, comparaciones y clasificación se publican juntas al cerrarse la votación, nunca durante, pues con marcadores provisionales votar tarde valdría más que votar pronto. El censo, en cambio, se publica antes, ya congelado. En uso real, sí los conocería el operador del servicio, que guarda los votos.' },
      { q: '¿Basta con registrarme para estar en el censo?',
        a: 'No, hacen falta dos pasos. La clave de alta hace nacer la cuenta, y el cotejo de tu identidad te pone en el censo de los comicios que te alcanzan, si llega antes de su Votación. El tercero, activar la cuenta con el código del cotejo, te da el voto. Si quien coteja en tu casa declina tu alta, lo ves en tu Inicio y en tu perfil, con su motivo y su nombre. Desde tu Inicio, puedes escribir para que la devuelvan a la cola.' },
      { q: '¿Se sabrá cuál fue la peor contribución?',
        a: 'Nadie la nombra. Referentes publica solo el primer cuarto de la clasificación, y Contribuciones va barajada y sin puntuaciones, así que no hay una lista de peores. De las menos vistas, Referentes solo cuenta cuántas veces aparecieron en un duelo (el índice de libertad de expresión), sin decir cuáles. Aun así, quien cuente los votos publicados sabrá el orden entero, el precio de que todo sea auditable.' },
      { q: '¿Puede el personal del servicio entrar en mi cuenta?',
        a: 'No. Nadie actúa en nombre de otra persona, porque cada acto lleva la firma de quien lo ejerce. El Técnico que visita tu organización consulta sus documentos públicos, sus avisos y su registro administrativo, y puede nombrar otro Anfitrión. Tu contribución y tus votos los lee cuando se publican, como toda la casa, y tus mensajes, nunca. Su visita se anuncia con su nombre, su hora y su motivo.' },
      { q: '¿Cómo compruebo por mi cuenta que lo publicado no se ha tocado?',
        a: 'Con una orden en tu ordenador. Descarga el documento en Transparencia y ejecuta sha256sum sobre el archivo (en un Mac, shasum -a 256, y en Windows, certutil -hashfile con el archivo y SHA256). Ha de dar la huella SHA-256 de su sello, que una coma alterada cambiaría entera. Compárala también con la que anotaste al publicarse, pues si el servicio cambiara las dos, solo tu copia lo delataría.' }
    ],

    'Gestor': [
      // El terreno
      { q: '¿El Gestor arbitra el comicio?',
        a: 'No, vigila la entrada. Tu trabajo es que el censo diga la verdad, que cada cuenta corresponda a una persona real de la casa y que su vínculo sea el que es. Lo que se publique, se vote y se ordene dentro no pasa por tus manos.' },
      { q: '¿Qué compruebo al cotejar una cuenta?',
        a: 'Su identidad y su vínculo. La identidad, en persona o con un documento, y el vínculo (su departamento, su equipo) se cotejan en el mismo acto, firmado con tu nombre en el registro administrativo de la casa.' },
      { q: '¿Por qué no basta con el vínculo que declara la persona?',
        a: 'Porque decide dónde entra. El ámbito de cada comicio se declara por vínculos, y a quien pudiera escribir el suyo le bastaría cambiarlo la víspera para entrar en el censo que quisiera. Mientras nadie lo coteja, figura como declarado, y la cuenta no entra en ningún censo, porque el código se emite siempre con el vínculo cotejado.' },
      { q: '¿Quien no pasa por el cotejo se queda fuera del censo?',
        a: 'Sí, sin que nadie lo expulse. Al censo publicado solo pasan las cuentas cotejadas, y la que nadie ha mirado queda fuera por omisión, no por castigo. La persona conserva su cuenta, pero no tiene sitio en la lista sellada con la que se vota.' },
      { q: '¿Para qué sirve declinar un alta?',
        a: 'Para ordenar tu cola, no para excluir a nadie. Declinar separa lo que ya has mirado de lo que aún no, con un motivo firmado que lee toda la casa, también la persona. No le quita nada, porque su cuenta ya estaba fuera del censo, y cualquier Gestor o el Anfitrión de tu casa puede devolverla a la cola. Si acude al cotejo, entra.' },

      // Tu parte
      { q: '¿Cómo llega el código personal a su destinatario?',
        a: `De tu mano a la suya. Al cotejar, emites un código personal de ${CODIGO_EN_LETRA} y se lo entregas a su titular. El acto se registra, pero el código, no. En el registro público consta que lo emitiste para esa persona, nunca cuál era.` },
      { q: '¿Puedo activar yo la cuenta que acabo de cotejar?',
        a: 'No, porque ese es el tercer paso. Tú das el segundo (compruebas y entregas) y el último lo da quien recibe el código, al introducirlo. Así, ninguna cuenta queda activada sin un acto de la persona a la que pertenece. El código no caduca, pero tu cola sí tiene su plazo.' },
      { q: '¿Cuánto tengo para vaciar la cola pendiente?',
        a: 'Hasta la Votación de cada comicio. La Verificación es una semana sin altas nuevas por ese comicio, para cotejar las que llegaron a tiempo, y en la Publicación aún se coteja. Al abrirse su Votación, el censo se fija, con su huella, y nunca se publica uno provisional. Lo que cotejéis después cuenta para los comicios de la casa que aún no hayan fijado el suyo.' },
      { q: '¿Puedo corregir un vínculo que cotejé mal?',
        a: 'Sí, también si esa persona ya figura en un censo publicado, y la corrección se firma con tu nombre, igual que el cotejo. Ese censo conserva el vínculo que tenía, y el nuevo cuenta en los comicios que aún no han fijado su censo. Pero no puedes sacar del ámbito de un comicio a quien ya firmó en él sin que retire antes su contribución.' },
      { q: '¿Y si alguien de un censo ya fijado ha perdido su código?',
        a: 'Le emites otro, que anula el anterior. Con él activa su cuenta y vota hasta el cierre, porque ya figuraba en el censo. Si agota sus cinco intentos, su alta vuelve a tu cola, y la cotejas otra vez. A una cuenta ya activada no se le emite otro, porque la dejaría sin activar.' },

      // Los límites
      { q: '¿Puedo publicar y votar en el comicio que gestiono?',
        a: 'Sí, y sin cambiar de cuenta, porque la tuya pertenece a la casa antes que a tu cargo. Desde Inicio pasas al modo participación, firmas tu contribución y emites tus votos con tu nombre. El techo y las reglas son los mismos que para cualquiera.' },
      { q: '¿Puedo emitirme a mí mismo el código personal?',
        a: 'No, y es la misma regla por la que nadie juzga su propia contribución. Tu cuenta la coteja otro Gestor o el Anfitrión, que responde de ti con su firma como tú respondes de los demás. Tampoco cotejas tu vínculo ni declinas tu alta, y hasta que activas tu cuenta, no cotejas a nadie.' },
      { q: '¿Queda constancia de lo que hago?',
        a: 'De todo, y desde el primer día. Cada cotejo, cada código emitido, cada alta declinada y cada corrección de vínculo se escriben con tu nombre y su fecha en el registro administrativo, que es público en todo momento.' },
      { q: '¿A quién acudo si el Anfitrión de mi casa actúa mal?',
        a: 'Primero, al propio Anfitrión, si cabe entenderse, y si no, al soporte técnico. Un Técnico entra en cualquier casa sin permiso de su Anfitrión y puede nombrar a otro, la vía que no pasa por él. Escríbelo con tu nombre, pues él no lo leerá.' },
      { q: '¿Puede el servicio deshacer un cotejo mío?',
        a: 'No. El Técnico que visita tu casa no coteja altas, porque se lo niega el servicio, y no solo la pantalla. Tampoco lo deshace nadie de la casa, pues de lo que firmaste solo se corrige el vínculo, con el nombre de quien lo corrige. Si un cotejo fue un error, el Anfitrión puede dejar a esa persona fuera de cada comicio que aún no haya abierto su Publicación.' }
    ],

    'Anfitrión': [
      // El terreno
      { q: '¿El Anfitrión se elige por votación?',
        a: 'No, lo nombra un Técnico. Es el trabajo de campo que la Dirección delega, porque hay una sola y muchas casas que atender. Como no te elige nadie de dentro, tu poder se limita a convocar y configurar los comicios, nombrar Gestores y cotejar como uno de ellos.' },
      { q: '¿Qué queda en mis manos como Anfitrión?',
        a: 'El calendario, los parámetros y la entrada. Decides cuándo empieza cada comicio que convocas y, si quieres que pregunte algo, su enunciado. Fijas su ratio de votos, la extensión de sus contribuciones y su umbral, dentro del marco del servicio. También la entrada depende de ti, pues repartes la clave de alta, nombras Gestores y, si no hay ninguno, te toca cotejar a ti. Nada de eso alcanza a lo que se dice o se vota dentro.' },
      { q: '¿Abarcan todos mis comicios a la casa entera?',
        a: 'No, si no quieres. Cada comicio declara su ámbito entre los vínculos de tu casa (un departamento, un equipo), y su censo se deriva de ahí. La pantalla te indica a cuánta gente alcanzaría antes de declararlo, y si alguien ha de entrar o quedarse fuera al margen de su vínculo, la excepción queda a la vista con tu nombre.' },
      { q: '¿Puedo tener varios comicios abiertos a la vez?',
        a: 'Sí, y son independientes. Comparten las cuentas de la casa, y nadie se da de alta dos veces, pero cada uno tiene su calendario, sus parámetros, su ámbito y sus documentos, con su propia huella. Lo que se dice en uno no se ve desde otro.' },
      { q: '¿Puedo convocar un comicio discretamente, sin anunciarlo?',
        a: 'No, y no es un descuido. Toda la organización sabe que un comicio existe y a quién concierne, y puede entrar a leerlo, también sus votos cuando se publican, aunque firmar y votar queda para su censo. Sin esa publicidad, cualquiera podría convocar en secreto con el censo que quisiera.' },

      // Tu parte
      { q: '¿Quién decide en qué fase está hoy el comicio?',
        a: 'El calendario, que fija quien convoca: tú o, en el primer comicio de la casa, quien la despliega. La fase se deriva de los hitos, y ningún rol la cambia, tampoco el tuyo, pues mover el día es solo de la DEMO. Así, nadie adelanta ni retrasa un cierre, y cualquiera puede comprobar en las fechas publicadas por qué una sala está abierta o cerrada.' },
      { q: '¿Puedo mover algún hito del calendario?',
        a: 'No, ninguno. Si las fechas no te sirven, convoca otro comicio, renombra este («Sin efecto: …») y pide a tu casa que no firme ni vote en él. El calendario se fija al convocar, y así se le anuncia a tu gente. Un hito vencido es además un compromiso emitido (el censo publicado, la lista congelada, los resultados abiertos), y reabrirlo desharía una huella que ya circula.' },
      { q: '¿Para qué sirve el umbral de participación?',
        a: 'Para pesar el resultado. Es la parte de las cuentas con voto que la casa quiere que vote, y la fijas tú. Transparencia lo enseña desde el principio, y la participación real, al cerrarse la votación, porque a mitad sería un resultado parcial. No invalida nada, pues Referentes solo indica si la participación lo alcanza, y la casa decide qué hace con el resultado.' },
      { q: '¿Cómo aviso a toda la casa a la vez?',
        a: 'Desde Comunicación, en «Avisos de la casa». Lo que publiques lo lee toda tu casa, en ese tablón y entero en su Inicio hasta que lo dé por leído. Va firmado y fechado, y no se retira, así que, si algo cambia, publica otro. Con la clasificación publicada, un aviso puede ser la respuesta de la casa a sus Referentes, que aparece además en Referentes, en «Respuesta de la casa». Así, quien votó sabe qué se hará con el resultado.' },
      { q: '¿Y si la clave de alta circula más de la cuenta?',
        a: 'La renuevas en Configuración. No es un secreto (la conocéis todos los miembros), sino el primero de los tres pasos, sin el que nadie de fuera puede llenar vuestra cola de altas inventadas. Al renovarla, la anterior deja de valer al instante, y las cuentas ya creadas siguen como estaban.' },

      // Los límites
      { q: '¿Puedo nombrar Técnicos, además de Gestores?',
        a: 'No. Tu alcance llega a Participantes y Gestores, y ni asciendes a nadie a Técnico ni tocas a quien ya lo es. Como el soporte no puede depender de la casa a la que atiende, lo nombra la Dirección, aunque sea tu casa la que lo necesita.' },
      { q: '¿Puedo nombrar a quien me releve?',
        a: 'Solo puedes pedírselo a un Técnico, desde Comunicación. Una casa tiene un solo Anfitrión, nombrado por un Técnico, y nombrar a otro releva a quien lo fuera. Si eligieras tú a tu relevo, el cargo se heredaría dentro de la casa, sin nadie de fuera que respondiera de ese nombramiento.' },
      { q: '¿Puedo impedir que un Técnico entre en mi casa?',
        a: 'No, pero cada visita deja dos actas, la de su comienzo, con quién entró y por qué, y la de su fin, y nadie puede quitarlas sin que se note, tampoco el servicio. Al terminar, tu Inicio resume qué firmó mientras duraba. Lo que el Técnico alcanza está acotado y no lo decide él. Si algo no te cuadra, escribe a la Dirección, que lo nombra, con el acta delante.' },
      { q: '¿Participo en el comicio que yo mismo configuro?',
        a: 'Sí, como cualquiera. Firmas tu contribución, votas con tu nombre y te rige el mismo techo que a todos. Fijar el calendario no te da ningún voto de más. Tampoco a ti se te propone tu contribución en causa propia, y tus comparaciones se publican al cierre con las demás.' },
      { q: '¿Veo los votos antes que el resto de la casa?',
        a: 'No. Nada se publica hasta el cierre, tampoco para ti, y no existe una vista de administrador sobre el recuento. La única ventaja del cargo es administrativa, y se escribe con tu nombre en un registro que cualquiera puede leer.' }
    ],

    'Técnico': [
      // El terreno
      { q: '¿Pertenezco a las organizaciones que atiendo?',
        a: 'No. Como soporte, entras desde fuera, y en ninguna firmas ni votas. Tu cuenta es de la casa en que te nombraron, que te tiene en su censo sin voto, y no te das de alta en otra. Tu nombre aparece en su registro administrativo por tus visitas, despliegues y relevos, nunca en sus comparaciones.' },
      { q: '¿Necesito el permiso de la casa para entrar en ella?',
        a: 'No, y es deliberado. Con un permiso de por medio, bastaría que un Anfitrión lo revocara y se ausentara para dejar a su organización sin nadie capaz de repararla. En lugar de permiso, presencia visible.' },
      { q: '¿Se sabe cuándo estoy dentro de una casa?',
        a: 'Sí, mientras dura la visita. El Inicio de cada miembro de la organización la anuncia con tu nombre, su hora y el motivo que escribes al entrar. Su comienzo y su fin se firman en el registro administrativo, que es público. Al terminar, el Inicio de cada miembro resume qué firmaste en ella.' },
      { q: '¿Qué alcanzo dentro de una casa?',
        a: 'Lo público, y poco más. Consultas sus documentos, su registro administrativo y sus avisos, escribes a sus responsables y puedes nombrar otro Anfitrión. No publicas, ni votas, ni cotejas altas, ni cambias la configuración, ni alcanzas las contribuciones sin publicar, los votos en curso o la correspondencia de nadie. El servicio rechaza esos actos aunque se le pidan directamente.' },
      { q: '¿Cómo sé a qué casa me toca acudir?',
        a: 'Te lo dice Inicio, que enumera las organizaciones que piden atención y por qué. Puede ser una casa sin Anfitrión, con el suyo sin activar, sin Gestor, con el censo corto, con el comicio inviable o con la participación por debajo de su umbral. De las seis, las dos primeras son tuyas, y en las demás escribes a su Anfitrión sin visitarla.' },

      // Tu parte
      { q: '¿Qué nace cuando despliego una casa?',
        a: `Una casa casi vacía. Nacen con ella su primer comicio en estado Programado (${SEMANAS_EN_LETRA}, una por fase) y la cuenta de su Anfitrión, pendiente de activación. El inicio, el día de cierre y la zona horaria los confirmas al desplegar, en Espacios, y cada fase cambia a las 12:00 de esa zona. El censo nace con su Anfitrión, su único miembro, y no hay contribuciones ni votos.` },
      { q: '¿El primer Anfitrión de una casa nace sin cotejar?',
        a: 'No, entra como todos. Al desplegar la casa, le entregas su código personal, y ha de activarlo antes de configurar nada. Ninguna identidad tiene una entrada propia, ni siquiera la primera de cada casa, porque por ahí entraría alguien sin cotejo.' },
      { q: '¿Cotejo identidades, como un Gestor?',
        a: 'Solo la del Anfitrión fundacional, al desplegar su casa. Después no emites códigos personales, salvo a él, si agotó sus intentos o no recibió el de otro Técnico. Mientras en su casa aún no coteje nadie, su fila te ofrece «Reemitir código». Para cualquier otra cuenta, el servicio se niega, porque coteja quien conoce a la persona y responde de ella. A ti te toca quien funda la casa, como a los Gestores, los Participantes.' },
      { q: '¿Cómo nombro a otro Anfitrión en una casa?',
        a: 'En Permisos, durante una visita, nombras a otra persona del censo con la cuenta activada, también a uno de sus Gestores. Hacerlo releva a quien lo fuera, porque una casa tiene un solo Anfitrión. El relevado conserva su cuenta, su contribución y sus votos. Los dos actos quedan firmados con tu nombre, y el relevo, con el motivo que escribes al confirmarlo.' },
      { q: '¿Puedo deshacer un relevo que no debí hacer?',
        a: 'Sí, con el mismo acto en sentido contrario. Vuelves a nombrar a quien lo era, y en el registro se leen la ida y la vuelta, cada una con su motivo y su fecha. Nada se borra ni se enmienda en silencio. Lo que no se deshace es el cargo de antes, pues el relevado vuelve a Participante, también si entró como Gestor, y devolverle ese cargo le corresponde al Anfitrión repuesto.' },

      // Los límites
      { q: '¿Puedo nombrar a otro Técnico si tengo demasiadas casas?',
        a: 'No, a los Técnicos los nombra la Dirección. Tú solo nombras Anfitriones, entre los Participantes y los Gestores de la casa que visitas, y quien deja el cargo vuelve a Participante. Si no llegas a todas, escribe a la Dirección y dile qué casas tienes pendientes.' },
      { q: '¿Puedo leer la correspondencia de la casa que visito?',
        a: 'Solo lo del soporte. Escribes a sus responsables, también sin visitarla, y lees y contestas lo que te escriben a ti, pero no lo que sus miembros se dicen entre ellos o dirigen a su Anfitrión. De visita, en cambio, lees los avisos de la casa, como ellos.' },
      { q: '¿Puedo votar en el comicio que acabo de desplegar?',
        a: 'No, pero de visita lees sus documentos cuando se publican. No estás en su censo, así que no hay techo que gastar ni contribución que firmar. Si votaras, el soporte tendría voz en la deliberación de sus clientes, y se perdería la independencia entre quien sostiene la plataforma y quien la usa.' },
      { q: '¿Y si una casa me pide algo que no puedo hacer?',
        a: 'Le dices quién puede. La configuración y los Gestores son de su Anfitrión, y una contribución solo la retira quien la firmó. A la Dirección, de la que dependes, le trasladas lo que es suyo, el marco del servicio y los Técnicos. Lo que no está en tu alcance no se resuelve estirándolo, porque el alcance acotado es lo que te deja entrar sin pedir permiso.' },
      { q: '¿Quién vigila lo que hago en cada visita?',
        a: 'La casa que visitas. No hay un visto bueno previo, sino el aviso de tu visita mientras dura, con su motivo. Después, su Inicio resume qué firmaste en ella, y su registro administrativo lo guarda. La Dirección no lo lee, pero le llega lo que la casa le escriba, con el acta como prueba.' }
    ],

    'Propietario': [
      // El terreno
      { q: '¿La Dirección gobierna los comicios de sus clientes?',
        a: 'No, pone el marco. Acotas los mínimos y los máximos (ratio de votos, extensión de las contribuciones, umbral de participación), y dentro de ellos cada Anfitrión configura su comicio sin consultarte. Vender la plataforma no da derecho a dirigir lo que se dice dentro.' },
      { q: '¿Y si estrecho el marco con comicios ya en marcha?',
        a: 'No se reescribe ninguno, pero el que no quepa queda fuera del marco. Lo que aún no esté fijado tendrá que caber cuando su Anfitrión lo cambie, y lo fijado, como una ratio en ejercicio, se mantiene hasta el final. Antes de guardar, la pantalla te enumera cuáles son y te pide confirmarlo, pues sin ese aviso decidirías a ciegas sobre organizaciones que no has visitado.' },
      { q: '¿Cuántas casas puede atender una Dirección?',
        a: 'Tantas como atiendan sus Técnicos. Hay una sola Dirección, y el trabajo de campo (desplegar casas, visitarlas y nombrar a sus Anfitriones) es de ellos. Los nombras tú, en Permisos, entre quienes ya activaron su cuenta y no están cotejados en otra casa, porque el personal no vota en ninguna. Lo tuyo es el marco, el precio y la última instancia.' },
      { q: '¿Puedo nombrar Anfitriones directamente?',
        a: 'Puedes, pero no es la vía. Conservas el alcance completo (Participante, Gestor, Anfitrión y Técnico) como reserva, para que un servicio que se quedara sin Técnicos pudiera nombrar a otro Anfitrión y no dejar a una casa parada.' },
      { q: '¿Me llega lo que ocurre dentro de una casa?',
        a: 'Solo en parte. Recibes la correspondencia que las organizaciones y tus Técnicos dirigen a la Dirección, y ves el censo de cada casa, con el rol y el vínculo de cada persona. De lo que se delibera, se publica y se vota, solo te llega cuántas contribuciones y votos suma cada comicio, nunca qué dicen ni de quién son.' },

      // Tu parte
      { q: '¿Cómo se cobra el servicio a una organización?',
        a: 'Por comicio celebrado, no por mes, y según lo que participa su gente. Si nadie publica ni vota, no cuesta nada, y con la participación completa se paga el máximo por persona. Los votos se miden sobre el techo de la sala, lo que cada cual pudo votar, y no sobre la ratio que fijó el Anfitrión. Una organización convoca cuando tiene algo que decidir, y una cuota mensual la obligaría a pagar lo que no usa o a convocar para amortizarla.' },
      { q: '¿Cuándo se cierra la cuenta de un comicio?',
        a: 'El día en que concluye, con las cifras de entonces (su censo, sus contribuciones, sus votos y la tarifa que regía), guardadas junto a la factura. No queda ninguna abierta las semanas siguientes.' },
      { q: '¿Puede moverse sola una factura ya emitida?',
        a: 'No, porque se congela. Si se recalculara, quien ejerciera su derecho al olvido semanas más tarde reescribiría una factura de hacía un mes. El censo y la lista se congelan al abrirse la Votación, y los resultados, al concluir, con la cuenta.' },
      { q: '¿Distingo lo ya facturado de lo que aún está por cerrar?',
        a: 'Sí, son dos cifras distintas, nunca una suma. Lo facturado corresponde a comicios concluidos y no se mueve, y lo que está en curso es una estimación de los abiertos, que cambiará hasta que concluyan.' },
      { q: '¿Y si un Técnico mío actúa mal en una casa?',
        a: 'Te lo escribe la casa, y lo relevas. Su registro no lo lees, pero cada visita se firma en él, con el nombre del Técnico y las horas, así que la queja te llega con la prueba delante. Como a los Técnicos los nombras tú, también los retiras tú.' },

      // Los límites
      { q: '¿Puedo leer las contribuciones de una organización cliente?',
        a: 'No, ni las contribuciones, ni los votos, ni la correspondencia interna, porque dirigir la infraestructura no da acceso a lo que se dice dentro de ella. Lo que un comicio publica se sirve a su casa, que lo descarga con su huella para quien quiera auditarlo.' },
      { q: '¿Puedo cotejar un alta si su casa se atasca?',
        a: 'No, ninguna de tus pantallas lo ofrece, ni siquiera para su Anfitrión fundacional. Si agota sus intentos o su código no le llega, uno de tus Técnicos le emite otro, en Espacios, mientras en su casa aún no coteje nadie. Cotejar es de quien conoce a quien entra y responde de ello con su firma. Si la casa se atasca con su Anfitrión ya activo, le faltan Gestores, y nombrarlos le toca a él.' },
      { q: '¿Puedo participar en algún comicio?',
        a: 'En ninguno, pero ves el estado y la cuenta de cada uno. La Dirección no pertenece a ninguna organización cliente, así que no tiene censo en el que estar, ni vínculo que cotejar, ni contribución que firmar. Quien fija el marco y cobra por el servicio no debe tener voz en el resultado que vende.' },
      { q: '¿Y si una organización deja de confiar en el servicio?',
        a: 'Se marcha con sus documentos. Cada uno se descarga en CSV con su huella SHA-256, así que lo publicado se verifica y se conserva fuera de aquí. Para lo que cada casa descargó y guardó a tiempo, es una garantía que no depende de la buena conducta del servicio.' },
      { q: '¿Quién revisa mis decisiones?',
        a: 'Nadie por encima. Por eso cada nombramiento tuyo se firma en el registro administrativo de la casa afectada, y cada cambio del marco, en el de todas. Cada casa lee el suyo en Transparencia, en cualquier fase, y lo que no revisa una jerarquía puede revisarlo cualquiera de sus miembros.' }
    ]
    };
  }

  grupos() {
    const guia = this.guias[this.rol()];
    return BLOQUES.map((titulo, i) => ({ titulo, faqs: guia.slice(i * 5, i * 5 + 5) }));
  }

  readonly consulta = signal('');
  // La búsqueda se cita corta en el enlace al manual; entera va en la
  // dirección.
  readonly consultaCitada = computed(() => citaCorta(this.consulta().trim()));
  readonly terminos = computed(() => terminosDe(this.consulta()), { equal: mismosTerminos });

  // Si una pregunta responde a unos términos: la lista y la palabra que la
  // vacía (`estorbo`) preguntan lo mismo.
  private readonly responde = (terminos: readonly string[], f: Faq): boolean => coincide(terminos, [f.q, f.a]);
  readonly gruposVisibles = computed(() => {
    const terminos = this.terminos();
    return this.grupos()
      .map(g => ({ ...g, faqs: g.faqs.filter(f => this.responde(terminos, f)) }))
      .filter(g => g.faqs.length > 0);
  });
  readonly estorbo = computed(() => estorbo(this.grupos().flatMap(g => g.faqs), this.terminos(), this.responde));

  readonly resultadoBusqueda = computed(() => {
    const total = this.grupos().reduce((n, g) => n + g.faqs.length, 0);
    if (!this.terminos().length) return `Hay ${total} preguntas, en tres bloques.`;
    const n = this.gruposVisibles().reduce((m, g) => m + g.faqs.length, 0);
    // Se cita el título de la tarjeta, que cambia con el rol.
    // La Dirección no tiene a quién acudir: su tarjeta es lo que le escriben.
    // Lo que no sale se dice como en las listas: qué se buscó y dónde.
    if (n === 0) return noSale(this.consulta(), 'en las preguntas')
      + ' Si tu duda no está aquí, tienes también «Lo que le falta para un comicio real»'
      + (this.servicio.rolPropio() === 'Propietario' ? ' y la documentación.' : `, la documentación y «${this.recurso().titulo}».`);
    return n === 1 ? `Contesta a la búsqueda una pregunta de ${total}.` : `Contestan a la búsqueda ${n} preguntas de ${total}.`;
  });
}
