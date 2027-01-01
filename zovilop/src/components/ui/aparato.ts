// Las preferencias del aparato, como datos: los temas y las letras que se
// eligen en el perfil, las claves con que se guardan en `localStorage` y el
// color de la barra del navegador. Sin Angular ni el navegador: las aplica
// `preferencias.ts`, y las comprobaciones y las herramientas las guardan como
// el perfil antes de cargar la página. El guion de arranque de `index.html`,
// que no puede importar, las lleva escritas entre sus marcas: las escribe
// `npm run documentacion` desde aquí, y `compila` exige que estén al día.

export const TEMAS = [
  { valor: 'sistema', rotulo: 'Sistema' },
  { valor: 'claro', rotulo: 'Claro' },
  { valor: 'oscuro', rotulo: 'Oscuro' }
] as const;
export type Tema = typeof TEMAS[number]['valor'];

// Lo que se guarda de cada tema, y lo que lleva la raíz en `data-tema`: `dark`
// y `light`. Del de fábrica, nada: sin clave se sigue al sistema.
export const TEMA_GUARDADO = { oscuro: 'dark', claro: 'light' } as const;
export const temaGuardado = (tema: Tema): string | null => tema === 'sistema' ? null : TEMA_GUARDADO[tema];
export const temaDeLoGuardado = (guardado: string | null | undefined): Tema =>
  guardado === TEMA_GUARDADO.oscuro ? 'oscuro' : guardado === TEMA_GUARDADO.claro ? 'claro' : 'sistema';

// Porcentaje sobre el tamaño de letra del navegador, no en su lugar. Por eso
// ninguna letra de la aplicación va en píxeles. La normal no se guarda.
export const LETRAS = [
  { valor: 'normal', rotulo: 'Normal', escala: '' },
  { valor: 'grande', rotulo: 'Grande', escala: '112.5%' },
  { valor: 'muy-grande', rotulo: 'Muy grande', escala: '125%' }
] as const;
export type Letra = typeof LETRAS[number]['valor'];
export const esLetra = (valor: unknown): valor is Letra => LETRAS.some(l => l.valor === valor);

// Lo que se guarda del corrector y de los atajos apagados. Encendidos, que es
// lo de fábrica, nada.
export const APAGADO = 'no';

// Las claves llevan el prefijo de la aplicación, como lo que guarda en la
// pestaña. `localStorage` es de todo el origen: sin prefijo, publicada en uno
// compartido (una página de proyecto de GitHub Pages comparte
// `usuario.github.io`), la DEMO leería el `theme` de otra aplicación, y la
// otra, el suyo.
export const CLAVES_DEL_APARATO = {
  tema: 'zovilop.tema', letra: 'zovilop.letra', corrector: 'zovilop.corrector', atajos: 'zovilop.atajos'
} as const;

// El fondo de lo que queda arriba: la cabecera, que va sobre la página, en
// cada tema (arena-100 y slate-950) y, en la puerta, su escenario, igual en los
// dos (slate-950).
export const COLOR_BARRA = { claro: '#f8f6f0', oscuro: '#020618', escenario: '#020618' } as const;

// Lo que dura el fundido al cambiar de tema con la página abierta: el paso
// largo de la hoja (`--paso-largo`), tras el que se quita su clase
// (`theme-transition`). `compila` lo ata a la hoja.
export const FUNDIDO_DEL_TEMA_MS = 300;
