// Preferencias del aparato, que se eligen en el perfil: tema, tamaño de letra y
// corrector (Apéndice F.7), y los atajos de una tecla, que se apagan también en
// su lista. Se guardan en `localStorage`, no en la persona, y sobreviven a
// reiniciar la DEMO.
//
// Se aplican aquí, al elegirlas, y en el guion de arranque de `index.html`,
// para evitar un fogonazo al cargar. Ese guion no puede importar y lleva
// escritos los valores de `aparato.ts` (`npm run documentacion`); `ajustes`
// comprueba que los dos aplican lo mismo: elige y recarga. Se aplican también
// en las demás pestañas abiertas, al saber que una eligió (al final del
// fichero). Lo que se elige y dónde se guarda, como datos, está en
// `aparato.ts`.
import { signal } from '@angular/core';
import { APAGADO, CLAVES_DEL_APARATO, COLOR_BARRA, esLetra, FUNDIDO_DEL_TEMA_MS, LETRAS, temaDeLoGuardado, temaGuardado, type Letra, type Tema } from './aparato';

// Lo que el perfil enseña es lo aplicado en esta página, no lo guardado: lo
// aplica el guion de `index.html` al cargar, `aplicar…` al elegir, se pueda
// guardar o no, y `seguirLasOtrasPestanas` cuando otra elige, así que vale
// también sin almacenamiento.

// `null` borra la clave: la opción de fábrica no se guarda, para que
// «Sistema» siga al sistema también en el arranque.
function guardar(clave: string, valor: string | null) {
  try {
    if (valor === null) localStorage.removeItem(clave);
    else localStorage.setItem(clave, valor);
  } catch { /* preferencia conservada solo en esta página */ }
}

function leer(clave: string): string | null {
  try { return localStorage.getItem(clave); } catch { return null; }
}

// ---- El tema ----
//
// Lo guardado y la raíz dicen lo mismo (`temaGuardado`); sin clave se sigue al
// sistema.
export function temaElegido(): Tema {
  return temaDeLoGuardado(document.documentElement.dataset['tema']);
}

function sistemaOscuro(): boolean {
  try { return window.matchMedia('(prefers-color-scheme: dark)').matches; } catch { return false; }
}

// La barra del navegador del teléfono, del color de lo que tiene debajo: el
// escenario mientras la puerta lo pone (`data-escenario` en la raíz) y, si
// no, la cabecera del tema. Lo mismo hace el guion de `index.html`.
export function pintarBarraDelNavegador() {
  const raiz = document.documentElement;
  const color = 'escenario' in raiz.dataset ? COLOR_BARRA.escenario
    : raiz.classList.contains('dark') ? COLOR_BARRA.oscuro : COLOR_BARRA.claro;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
}

export function aplicarTema(tema: Tema) {
  ponerTema(tema);
  guardar(CLAVES_DEL_APARATO.tema, temaGuardado(tema));
}

function ponerTema(tema: Tema) {
  const oscuro = tema === 'oscuro' || (tema === 'sistema' && sistemaOscuro());
  // También en `data-tema`: el guion de `index.html` lo relee tras imprimir y
  // al cambiar el tema del sistema, aunque no se haya podido guardar.
  const raiz = document.documentElement;
  const guardado = temaGuardado(tema);
  if (guardado === null) delete raiz.dataset['tema'];
  else raiz.dataset['tema'] = guardado;
  if (oscuro !== raiz.classList.contains('dark')) fundirTema();
  if (oscuro) raiz.classList.add('dark');
  else raiz.classList.remove('dark');
  pintarBarraDelNavegador();
}

// El cambio con la página abierta, elegido aquí o en otra pestaña, funde todo
// a la vez en el paso largo (`theme-transition`, styles.css); la clase se
// quita al acabar (`FUNDIDO_DEL_TEMA_MS`). Cada cambio dispone del paso entero:
// uno anterior no corta el nuevo. Lo mismo hace el guion de `index.html` con
// el del sistema.
let fundido: ReturnType<typeof setTimeout> | undefined;
function fundirTema() {
  const raiz = document.documentElement;
  raiz.classList.add('theme-transition');
  clearTimeout(fundido);
  fundido = setTimeout(() => raiz.classList.remove('theme-transition'), FUNDIDO_DEL_TEMA_MS);
}

// ---- El tamaño de la letra ----
export function letraElegida(): Letra {
  const escala = document.documentElement.style.fontSize;
  return LETRAS.find(x => x.escala === escala)?.valor ?? 'normal';
}

export function aplicarLetra(letra: Letra) {
  ponerLetra(letra);
  guardar(CLAVES_DEL_APARATO.letra, letra === 'normal' ? null : letra);
}

function ponerLetra(letra: Letra) {
  document.documentElement.style.fontSize = LETRAS.find(x => x.valor === letra)?.escala ?? '';
}

// ---- El corrector ortográfico ----
//
// `spellcheck` se hereda desde el `html`. Si está encendido, se quita el
// atributo para que el navegador use su criterio.
export function correctorActivo(): boolean {
  return document.documentElement.getAttribute('spellcheck') !== 'false';
}

export function aplicarCorrector(activo: boolean) {
  ponerCorrector(activo);
  guardar(CLAVES_DEL_APARATO.corrector, activo ? null : APAGADO);
}

function ponerCorrector(activo: boolean) {
  if (activo) document.documentElement.removeAttribute('spellcheck');
  else document.documentElement.setAttribute('spellcheck', 'false');
}

// ---- Los atajos de una tecla ----
//
// «/» y «?», que van sin Control ni Alt. Si están apagados, la raíz lleva
// `data-sin-atajos`, que esconde la tecla pintada en los buscadores. Quien los
// escucha o los anuncia sigue el cambio con `atajosActivos`, en `atajo.ts`.
export function atajosEncendidos(): boolean {
  return !('sinAtajos' in document.documentElement.dataset);
}

export function aplicarAtajos(encendidos: boolean) {
  ponerAtajosEnLaRaiz(encendidos);
  guardar(CLAVES_DEL_APARATO.atajos, encendidos ? null : APAGADO);
}

// En la raíz: la marca de los apagados. No es `ponerAtajos` (`atajo.ts`), que
// cambia además la señal que siguen sus oyentes y guarda la preferencia.
function ponerAtajosEnLaRaiz(encendidos: boolean) {
  const raiz = document.documentElement;
  if (encendidos) delete raiz.dataset['sinAtajos'];
  else raiz.dataset['sinAtajos'] = '';
}

// ---- Lo elegido en otra pestaña ----
//
// Las preferencias son del aparato, y lo que se elige en una pestaña se aplica
// también en las demás abiertas, sin recargar. `localStorage` es común a todas,
// y el navegador avisa a las otras de lo que una guarda (`storage`; a la que
// guarda, no). Cada una relee entonces lo guardado, como el guion de arranque,
// sin volver a guardarlo, y lo cuenta en `cambiosDeOtraPestana`: quien enseña
// una preferencia o actúa según ella lo sigue para releerla en la página.
const CLAVES: readonly string[] = Object.values(CLAVES_DEL_APARATO);
const cambios = signal(0);
export const cambiosDeOtraPestana = cambios.asReadonly();

export function seguirLasOtrasPestanas(ventana: Window) {
  ventana.addEventListener('storage', e => {
    // Sin clave: la otra vació el almacén entero.
    if (e.key !== null && !CLAVES.includes(e.key)) return;
    ponerTema(temaDeLoGuardado(leer(CLAVES_DEL_APARATO.tema)));
    const letra = leer(CLAVES_DEL_APARATO.letra);
    ponerLetra(esLetra(letra) ? letra : 'normal');
    ponerCorrector(leer(CLAVES_DEL_APARATO.corrector) !== APAGADO);
    ponerAtajosEnLaRaiz(leer(CLAVES_DEL_APARATO.atajos) !== APAGADO);
    cambios.update(n => n + 1);
  });
}
