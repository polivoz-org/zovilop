// Las salas se descargan cuando se entra en ellas, no al abrir la página. Sin
// diferirlas, irían todas en el paquete inicial, con código que la mayoría no
// ejecutará. `angular.json` pone techo a ese paquete, y `compila`, a cada sala
// diferida (`TECHO_DE_UNA_SALA_DIFERIDA_KB`).
//
// La portada y el acceso (con el aviso de la DEMO) se cargan de inmediato:
// diferirlos cambiaría peso por una espera en blanco. Lo inmediato no usa
// `@angular/forms`, que iría entero en el paquete inicial: el acceso usa
// señales.
//
// Los guardianes deciden antes de la descarga: a quien no le corresponde una
// sala no se le envía su código. Es por peso y por no ofrecer salas cerradas,
// no por seguridad: los trozos son ficheros estáticos que cualquiera puede
// pedir, y lo que protege está en el servicio.
import { Routes, Route, Router, PreloadingStrategy, TitleStrategy, RouterStateSnapshot, ActivatedRouteSnapshot, BaseRouteReuseStrategy, DefaultUrlSerializer, UrlTree, PRIMARY_OUTLET } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { AccesoComponent } from './components/acceso.component';
import { PortadaComponent } from './components/portada.component';
import { Injectable, effect, inject, signal } from '@angular/core';
import { EMPTY, Observable, catchError } from 'rxjs';
import { PolivozService } from './services/polivoz.service';
import { esRolDeCasa } from './services/roles';
import { ROLES_QUE_COTEJAN } from './services/alta';
import { enumeracion } from './services/nucleo';
import { entradaDelManual } from './components/manuales';
import { documentoDeTransparencia, loPublicadoDe } from './components/transparencia/pestanas';
import { rotuloDeLaVista } from './components/vistas-de-comunicacion';
import { AvisoDeNavegacion, ConstanciaDeLlegada } from './components/ui/aviso.component';
import { DestinoTrasAcceder, DestinoTrasEntrar } from './components/ui/destino';
import { direccionParecida, sinEscapesRotos } from './components/ui/errata';
import { Historial } from './components/ui/historial';
import { Armazon, cuentaCorta, type Decide, type Decision, type EntradaDeMenu, type Guardian } from './components/ui/armazon';
import { TRANSPARENCIA_SIN_COTEJO } from './components/ui/rotulos';
import { ROLES, type Rol } from './services/tipos';

// Cada sala decide con una regla sin efectos (`Decide`, en `armazon.ts`): si se
// abre o, si no, adónde lleva y con qué aviso. Su guardián (`guardian`) aplica
// lo decidido, y el armazón pregunta esa misma regla: el menú no ofrece salas
// cerradas.

// Sin sesión, toda sala lleva al acceso, que explica el motivo y, al entrar,
// vuelve al destino pedido (ver `DestinoTrasEntrar`). Con `roles`, el aviso
// dice para quién es la página.
//
// A quien ya estaba en ella no se le dice para quién es, sino que el navegador
// ha perdido su sesión (`Historial.sinMemoria`). Pasa cuando un teléfono lo
// cierra mientras se usa otra aplicación y, al volver, recarga la pestaña.
const aLaPuerta = (ruta: ActivatedRouteSnapshot, estado: RouterStateSnapshot, roles: readonly Rol[] | null) => {
  inject(DestinoTrasEntrar).apuntar(estado.url, roles, nombreDeLaRuta(ruta, estado));
  if (inject(Historial).sinMemoria) inject(ConstanciaDeLlegada).di('No se ha podido recuperar la sesión anterior: el navegador no la ha conservado. La DEMO se ha iniciado de nuevo.');
  else inject(AvisoDeNavegacion).di(roles
    ? `Esa página es solo para ${losRoles(roles)}: entra con ${roles.length > 1 ? 'uno de ellos' : 'él'} y llegarás a ella.`
    : 'Esa página pide entrar con un rol: elige uno y llegarás a ella.');
  return inject(Router).createUrlTree(['/login']);
};

// Nombre de la sala pedida (el de la pestaña), para que el acceso diga adónde
// llevará. Si el título no es un texto, se omite.
const nombreDeLaRuta = (ruta: ActivatedRouteSnapshot, estado: RouterStateSnapshot): string | null => {
  const titulo = ruta.routeConfig?.title;
  const valor = typeof titulo === 'function' ? (titulo as (r: ActivatedRouteSnapshot, e: RouterStateSnapshot) => unknown)(ruta, estado) : titulo;
  return typeof valor === 'string' ? valor : null;
};

// El título de la página de una dirección sin parámetros: el de su ruta o, si
// es un manual, el suyo. Si no tiene, la dirección.
const tituloDe = (direccion: string): string => {
  const titulo = rutas.find(r => r.path === direccion)?.title;
  if (typeof titulo === 'string') return titulo;
  const manual = direccion.match(/^manual\/(.+)$/);
  return (manual && entradaDelManual(manual[1])?.titulo) || direccion;
};

// «el rol Gestor», «los roles Participante, Gestor y Anfitrión».
const losRoles = (roles: readonly Rol[]) => (roles.length < 2 ? 'el rol ' : 'los roles ') + enumeracion(roles);

// Las decisiones. Con sesión, a quien no le toca la página se le lleva a su
// Inicio y se le dice por qué.
const ABRE: Decision = { abre: true };
const alAcceso = (roles: readonly Rol[] | null = null): Decision => ({ abre: false, a: 'acceso', roles });
const aInicio = (porque: string): Decision => ({ abre: false, a: 'inicio', aviso: `${porque}: estás en Inicio.` });

// El guardián de una sala: aplica lo que decide su regla, y la lleva consigo
// para que el armazón la pregunte (`Guardian`). A Espacios se va para acceder
// a una casa, y de ahí se vuelve a la sala pedida (`DestinoTrasAcceder`).
const guardian = (decide: Decide): Guardian => Object.assign((ruta: ActivatedRouteSnapshot, estado: RouterStateSnapshot) => {
  const servicio = inject(PolivozService);
  const decision = decide(servicio);
  if (decision.abre) {
    if (decision.participando !== undefined) servicio.cambiarModoParticipacion(decision.participando);
    return true;
  }
  if (decision.a === 'acceso') return aLaPuerta(ruta, estado, decision.roles);
  if (decision.a === 'espacios') inject(DestinoTrasAcceder).apuntar(estado.url, null, nombreDeLaRuta(ruta, estado));
  inject(AvisoDeNavegacion).di(decision.aviso);
  return inject(Router).createUrlTree([decision.a === 'espacios' ? '/espacios' : inject(Armazon).inicio()]);
}, { decide });

// Con sesión, con el rol que sea.
const conSesion = guardian((s) => s.haySesion() ? ABRE : alAcceso());

// Guardián por rol: cada sala se abre solo a los roles que la necesitan, para
// que ninguno concentre el arbitraje. Incluye los Inicios de rol. Un acceso no
// autorizado vuelve, con aviso, al Inicio de la sesión.
//
// `esFuncionDeRol` marca las salas propias del rol (publicar y votar son de
// todos). Entrar en una devuelve al modo de rol a quien estaba en modo
// participación.
const porRol = (roles: readonly Rol[], esFuncionDeRol = false) => guardian((s) => {
  if (!s.haySesion()) return alAcceso(roles);
  const rol = s.miRol();
  if (!rol || !roles.includes(rol)) return aInicio(`Esa página es solo para ${losRoles(roles)}`);
  return esFuncionDeRol ? { abre: true, participando: false } : ABRE;
});

// Inicio de participación: el del Participante y el del modo participación de
// Gestores y Anfitriones, que se activa al entrar en él. Técnico y Propietario
// no participan: se les avisa en lugar de redirigir sin más.
//
// Sin sesión, la puerta dice para quién es, como en Transparencia: sin la lista
// de roles, el acceso se lo prometería también al Técnico y a la Dirección, que
// al entrar volverían a su Inicio. Esa lista es la de quienes publican y votan,
// los roles de una casa, porque se participa en la propia (`esRolDeCasa`), y la
// usan también las salas de votación y de publicación.
const ROLES_QUE_PARTICIPAN: readonly Rol[] = ROLES.filter(esRolDeCasa);
const deQuienParticipa = guardian((s) => {
  if (!s.haySesion()) return alAcceso(ROLES_QUE_PARTICIPAN);
  if (s.miRol() === 'Participante') return ABRE;
  return s.tieneModoParticipacion() ? { abre: true, participando: true } : aInicio('Esa página es de quien vota en una casa');
});

// Salas de una casa concreta. Sin dónde operar solo está el Técnico sin visita
// en curso (`conectada`): se le envía a elegir una.
const enSuCasa: Decide = (s) => {
  if (!s.haySesion()) return alAcceso();
  return s.conectada() ? ABRE
    : { abre: false, a: 'espacios', aviso: 'Esa página es de una casa concreta: visita una y llegarás a ella.' };
};

// Transparencia es de una casa, y la Dirección no está en ninguna: de cada
// comicio ve los agregados del servicio (manual del Propietario). Por eso su
// guardián decide con la lista de roles, y no solo con `enSuCasa`: sin sesión,
// el acceso la anuncia antes de entrar, y con sesión, `enSuCasa` dejaría pasar
// a la Dirección, que opera desde fuera (`conectada`).
//
// Y es de sus miembros: el alta sin cotejar no la lee (`leeLaCasa`), así que ni
// se le ofrece ni se le abre. Ni en el menú ni en los enlaces de las pantallas,
// que preguntan esta misma regla (`Armazon.abriria`).
const ROLES_DE_TRANSPARENCIA: readonly Rol[] = ['Participante', 'Gestor', 'Anfitrión', 'Técnico'];
const deTransparencia = guardian((s) => {
  if (!s.haySesion()) return alAcceso(ROLES_DE_TRANSPARENCIA);
  const rol = s.miRol();
  if (!rol || !ROLES_DE_TRANSPARENCIA.includes(rol)) return aInicio('Transparencia es de cada casa, y la Dirección no está en ninguna');
  if (s.conectada() && !s.leeLaCasa()) return aInicio(TRANSPARENCIA_SIN_COTEJO);
  return enSuCasa(s);
});

// Precarga: con el módulo ya en memoria, la primera visita no espera a la
// descarga. Solo se precarga lo que no tiene guardián (`canActivate`), las
// lecturas públicas: precargar las salas con guardián enviaría código a quien
// no le corresponde, y `guardia` lo comprueba.
//
// Si una de esas lecturas no llega, se calla: la pantalla en que se está no ha
// fallado, y sin esto el aviso de los errores que nadie previó lo diría y no se
// precargaría nada más. Se vuelve a pedir en la navegación siguiente o al
// abrirla, y si tampoco llega entonces, lo dice el aviso de la pantalla que no
// se abre.
@Injectable({ providedIn: 'root' })
export class PrecargarLasPublicas implements PreloadingStrategy {
  preload(ruta: Route, cargar: () => Observable<unknown>): Observable<unknown> {
    return ruta.canActivate ? EMPTY : cargar().pipe(catchError(() => EMPTY));
  }
}

// Cómo lee el enrutador las direcciones: como Angular, salvo que no falla ante
// lo que no sabe leer. Angular da un error, y se acabaría en la portada sin
// aviso (NG04018). Un «%» roto se toma por texto (`sinEscapesRotos`). La que
// ni así se lee (un paréntesis sin cerrar) o no es una ruta sin más se toma por
// una que no existe: lleva a Inicio o, sin sesión, a la portada, y lo dice.
@Injectable({ providedIn: 'root' })
export class DireccionTolerante extends DefaultUrlSerializer {
  override parse(url: string): UrlTree {
    const legible = sinEscapesRotos(url);
    return this.leer(url) ?? this.leer(legible)
      ?? super.parse('/' + comoTexto(decodeURIComponent(legible).replace(/^\/+/, '')));
  }

  private leer(url: string): UrlTree | null {
    try {
      const arbol = super.parse(url);
      return rutaSinMas(arbol) ? arbol : null;
    } catch {
      return null;
    }
  }
}

// Cuándo conserva el enrutador la pantalla en que se está: como Angular, salvo
// el acceso cuando la dirección pide otro rol u otra fase («#/login?rol=…»).
// Conservado, no atendería al enlace que se pega en su misma pestaña, porque
// lee la dirección al crearse. Creado de nuevo, lo pulsa como al llegar, y con
// «atrás» y «adelante» vuelve como se dejó (`acceso.component.ts`).
@Injectable({ providedIn: 'root' })
export class ReusoDeLaPantalla extends BaseRouteReuseStrategy {
  override shouldReuseRoute(futura: ActivatedRouteSnapshot, actual: ActivatedRouteSnapshot): boolean {
    const pide = futura.queryParamMap, pedia = actual.queryParamMap;
    return super.shouldReuseRoute(futura, actual)
      && !(futura.routeConfig?.path === 'login' && pide.has('rol') && ['rol', 'fase'].some(p => pide.get(p) !== pedia.get(p)));
  }
}

// Los paréntesis piden salidas con nombre («#/panel(aux:x)», con la que fallaría
// la navegación entera) o grupos dentro de la ruta («#/votar/(x)», que acabaría
// en un error al redirigir), y la aplicación no tiene ni lo uno ni lo otro.
function rutaSinMas(arbol: UrlTree): boolean {
  const { [PRIMARY_OUTLET]: ruta, ...otras } = arbol.root.children;
  return !Object.keys(otras).length && !Object.keys(ruta?.children ?? {}).length;
}

// Un tramo de dirección que dice el texto tal cual: también los paréntesis,
// que `encodeURIComponent` deja y el enrutador lee como grupos.
const comoTexto = (texto: string) =>
  encodeURIComponent(texto).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());

// Título de la pestaña por pantalla (WCAG 2.4.2). En la DEMO, importa más:
// cada pestaña tiene su sesión.
//
// Cada ruta da su `title` y aquí se añade la marca. Transparencia añade el
// documento (el del fragmento o, sin él, el último publicado); Comunicación, la
// vista (buzón, directorio o avisos de la casa), y el manual, cuál. La portada
// usa el del `index.html`.
//
// Delante, entre paréntesis, los mensajes sin leer, con la misma cota que el
// sobre («9+»); nada sin sesión.
@Injectable({ providedIn: 'root' })
export class TituloDeLaPantalla extends TitleStrategy {
  private readonly titulo = inject(Title);
  private readonly servicio = inject(PolivozService);
  private readonly portada = this.titulo.getTitle();
  private readonly pantalla = signal(this.portada);

  constructor() {
    super();
    effect(() => {
      const servicio = this.servicio;
      const nuevos = cuentaCorta(servicio.haySesion() ? servicio.mensajesNuevos() : 0);
      this.titulo.setTitle((nuevos ? `(${nuevos}) ` : '') + this.pantalla());
    });
  }

  override updateTitle(estado: RouterStateSnapshot) {
    const pantalla = this.buildTitle(estado);
    if (!pantalla) {
      this.pantalla.set(this.portada);
      return;
    }
    let hoja = estado.root;
    while (hoja.firstChild) hoja = hoja.firstChild;
    const seccion = (hoja.data['seccion'] as ((fragmento: string | null, servicio: PolivozService) => string | undefined) | undefined)
      ?.(estado.root.fragment, this.servicio);
    this.pantalla.set(`${seccion ? seccion + ' · ' : ''}${pantalla} — Zovilop`);
  }
}

// Entradas de menú: rótulo, icono del teléfono y en qué menús se ofrecen
// (`armazon.ts`). El acceso lo decide el guardián. El menú sigue el orden de
// las rutas: Inicio, lo que se hace en la casa y lo que se consulta.
const inicio = (en: EntradaDeMenu['en']): EntradaDeMenu => ({ rotulo: 'Inicio', icono: 'casa', en, inicio: true });

export const rutas: Routes = [
  // Las pantallas sin sesión van sin armazón.
  { path: '', component: PortadaComponent, data: { armazon: false } },
  { path: 'login', component: AccesoComponent, title: 'Acceso', data: { armazon: false } },
  {
    path: 'panel',
    title: 'Inicio de participación',
    data: { menu: inicio(['participacion']) },
    loadComponent: () => import('./components/inicio-participacion.component').then(m => m.InicioParticipacionComponent),
    canActivate: [deQuienParticipa]
  },
  {
    path: 'panel-gestor',
    title: 'Inicio del Gestor',
    data: { menu: inicio(['Gestor']) },
    loadComponent: () => import('./components/inicio-gestor.component').then(m => m.InicioGestorComponent),
    canActivate: [porRol(['Gestor'], true)]
  },
  {
    path: 'panel-anfitrion',
    title: 'Inicio del Anfitrión',
    data: { menu: inicio(['Anfitrión']) },
    loadComponent: () => import('./components/inicio-anfitrion.component').then(m => m.InicioAnfitrionComponent),
    canActivate: [porRol(['Anfitrión'], true)]
  },
  {
    path: 'panel-tecnico',
    title: 'Inicio del Técnico',
    data: { menu: inicio(['Técnico']) },
    loadComponent: () => import('./components/inicio-tecnico.component').then(m => m.InicioTecnicoComponent),
    canActivate: [porRol(['Técnico'], true)]
  },
  {
    path: 'panel-propietario',
    title: 'Inicio del Propietario',
    data: { menu: inicio(['Propietario']) },
    loadComponent: () => import('./components/inicio-propietario.component').then(m => m.InicioPropietarioComponent),
    canActivate: [porRol(['Propietario'], true)]
  },
  {
    path: 'publicar',
    title: 'Sala de publicación',
    // Publicar y votar ocupan la pantalla en el teléfono: sin navegación
    // inferior y con salida al Inicio arriba. En el orden del comicio, como el
    // calendario y el Inicio: primero se publica y después se vota.
    data: { concentrado: true, menu: { rotulo: 'Publicar', icono: 'contribucion', en: ['participacion'] } satisfies EntradaDeMenu },
    loadComponent: () => import('./components/publicacion.component').then(m => m.PublicacionComponent),
    canActivate: [porRol(ROLES_QUE_PARTICIPAN)]
  },
  {
    path: 'votar',
    title: 'Sala de votación',
    data: { concentrado: true, menu: { rotulo: 'Votar', icono: 'balanza', en: ['participacion'] } satisfies EntradaDeMenu },
    loadComponent: () => import('./components/votacion.component').then(m => m.VotacionComponent),
    canActivate: [porRol(ROLES_QUE_PARTICIPAN)]
  },
  {
    // Configurar la casa y sus comicios es del Anfitrión.
    path: 'espacio',
    title: 'Configuración',
    data: { menu: { rotulo: 'Configuración', icono: 'engranaje', en: ['Anfitrión'] } satisfies EntradaDeMenu },
    loadComponent: () => import('./components/configuracion.component').then(m => m.ConfiguracionComponent),
    canActivate: [porRol(['Anfitrión'], true)]
  },
  {
    path: 'espacios',
    title: 'Espacios',
    data: { menu: { rotulo: 'Espacios', icono: 'cuadricula', en: ['Técnico'] } satisfies EntradaDeMenu },
    loadComponent: () => import('./components/espacios.component').then(m => m.EspaciosComponent),
    canActivate: [porRol(['Técnico'], true)]
  },
  {
    path: 'servicio',
    title: 'Servicio',
    data: { menu: { rotulo: 'Servicio', icono: 'engranaje', en: ['Propietario'] } satisfies EntradaDeMenu },
    loadComponent: () => import('./components/servicio.component').then(m => m.ServicioComponent),
    canActivate: [porRol(['Propietario'], true)]
  },
  {
    path: 'permisos',
    title: 'Permisos',
    // Al Técnico, solo durante una visita. En el teléfono del Anfitrión va a
    // «Más».
    data: { menu: { rotulo: 'Permisos', icono: 'llave', en: ['Anfitrión', 'Técnico', 'Propietario'], enMas: ['Anfitrión'] } satisfies EntradaDeMenu },
    // El Propietario da cualquier rol menos el suyo; el Anfitrión, el de
    // Gestor, y el Técnico, el de Anfitrión.
    loadComponent: () => import('./components/permisos.component').then(m => m.PermisosComponent),
    canActivate: [porRol(['Propietario', 'Anfitrión', 'Técnico'], true), guardian(enSuCasa)]
  },
  {
    path: 'verificacion',
    title: 'Verificación',
    data: { menu: { rotulo: 'Verificación', icono: 'cotejo', en: ROLES_QUE_COTEJAN } satisfies EntradaDeMenu },
    // La sala es de quienes cotejan: el Gestor y también el Anfitrión, porque
    // una casa recién desplegada no tiene Gestor.
    loadComponent: () => import('./components/verificacion.component').then(m => m.VerificacionComponent),
    canActivate: [porRol(ROLES_QUE_COTEJAN, true)]
  },
  {
    path: 'auditoria',
    title: 'Transparencia',
    data: { seccion: (fragmento: string | null, servicio: PolivozService) => documentoDeTransparencia(fragmento, loPublicadoDe(servicio)),
      menu: { rotulo: 'Transparencia', icono: 'documento', en: ['participacion', 'Gestor', 'Anfitrión', 'Técnico'], enMas: ['Anfitrión'] } satisfies EntradaDeMenu },
    loadComponent: () => import('./components/transparencia/transparencia.component').then(m => m.TransparenciaComponent),
    canActivate: [deTransparencia]
  },
  {
    path: 'comunicacion',
    title: 'Comunicación',
    data: { seccion: rotuloDeLaVista, menu: { rotulo: 'Comunicación', icono: 'sobre', en: ['participacion', 'Gestor', 'Anfitrión', 'Técnico', 'Propietario'] } satisfies EntradaDeMenu },
    loadComponent: () => import('./components/comunicacion.component').then(m => m.ComunicacionComponent),
    canActivate: [conSesion]
  },
  // Las lecturas públicas, sin guardián.
  {
    path: 'manifiesto',
    title: 'Manifiesto',
    data: { armazon: false },
    loadComponent: () => import('./components/manifiesto.component').then(m => m.ManifiestoComponent)
  },
  {
    path: 'metodologia',
    title: 'Metodología algorítmica',
    data: { armazon: false },
    loadComponent: () => import('./components/metodologia.component').then(m => m.MetodologiaComponent)
  },
  {
    path: 'ayuda',
    title: 'Centro de ayuda',
    loadComponent: () => import('./components/ayuda.component').then(m => m.AyudaComponent),
    canActivate: [conSesion]
  },
  {
    // Un manual por rol, y su índice con el vocabulario: sin guardián, como el
    // manifiesto y la metodología, para conocer un puesto antes de entrar en la
    // DEMO. Con sesión van en el armazón; sin ella, con la barra de las
    // lecturas (`manual.component.ts`).
    path: 'manual/:fichero',
    title: (ruta: ActivatedRouteSnapshot) => entradaDelManual(ruta.paramMap.get('fichero') ?? 'indice')?.titulo ?? 'Manual',
    loadComponent: () => import('./components/manual.component').then(m => m.ManualComponent)
  },
  { path: 'manual', redirectTo: 'manual/indice' },
  {
    path: 'mi-perfil',
    title: 'Mi perfil',
    loadComponent: () => import('./components/perfil.component').then(m => m.PerfilComponent),
    canActivate: [conSesion]
  },
  // El Inicio de quien esté en la sesión, con el rol que sea; sin nadie dentro,
  // el acceso. Seguir una sesión guardada arranca aquí. Vale solo la dirección
  // exacta: «inicio/x» no existe, y se dice.
  { path: 'inicio', pathMatch: 'full', redirectTo: () => {
    const servicio = inject(PolivozService);
    return servicio.haySesion() ? inject(Armazon).inicio() : '/login';
  } },
  // Dirección inexistente: a la portada o, con sesión, al Inicio, con aviso. Si
  // se parece a una sala («#/votr»), lleva a ella; su guardián decide. «inicio»
  // no cuenta: depende de la sesión, y sin parecido se llega a lo mismo.
  { path: '**', redirectTo: ({ url }) => {
    const servicio = inject(PolivozService);
    const aviso = inject(AvisoDeNavegacion);
    const escrita = url.map(s => s.path).join('/');
    const parecida = direccionParecida(escrita, rutas.flatMap(r =>
      r.path && !r.path.includes(':') && r.path !== '**' && typeof r.redirectTo !== 'function' ? [r.path] : []));
    if (parecida) {
      // Una redirección («manual») se resuelve aquí: el enrutador no encadena
      // redirecciones del mismo nivel. El aviso nombra la página de llegada.
      const { redirectTo } = rutas.find(r => r.path === parecida)!;
      const destino = typeof redirectTo === 'string' ? redirectTo : parecida;
      aviso.di(`«${escrita}» no existe, pero se parece a «${parecida}»: estás en «${tituloDe(destino)}».`);
      return destino;
    }
    const conSesion = servicio.haySesion();
    aviso.di(`Esa dirección no existe: estás ${conSesion ? 'en Inicio' : 'en la portada'}.`);
    return conSesion ? inject(Armazon).inicio() : '';
  } }
];
