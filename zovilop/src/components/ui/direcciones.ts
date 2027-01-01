// Las direcciones de fuera que la aplicación enlaza, escritas una vez.
// `compila` exige que nadie más las escriba y que el README de la raíz,
// `package.json`, la ficha de cita y la página den las mismas. Sin Angular: lo
// cargan las unitarias y las herramientas.

// El diseño de Polivoz: el PDF, el guion de R y el simulador, con su DOI.
export const DISENO_DE_POLIVOZ = 'https://doi.org/10.5281/zenodo.18703650';

// El repositorio público de la DEMO, y su rama principal, la que no se borra.
export const CODIGO_DE_LA_DEMO = 'https://github.com/polivoz-org/zovilop';
const RAMA_PRINCIPAL = 'main';

// La DEMO publicada, para probarla sin instalar nada: la raíz de polivoz.org,
// que sirve tal cual el paquete de `npm run build` (README, «Publicación»).
export const DEMO_PUBLICADA = 'https://polivoz.org/';

// La dirección en GitHub, en la rama principal, de un enlace relativo escrito
// en un documento del repositorio: `../pruebas/`, desde los manuales
// (`zovilop/manuales/`), es la carpeta de las comprobaciones. Una carpeta (acaba
// en barra) se abre como árbol, y un fichero, como documento; el ancla se
// conserva.
export function enElRepositorio(enlace: string, desde = 'zovilop/manuales/'): string {
  const url = new URL(enlace, `https://repositorio/${desde}`);
  const camino = url.pathname.replace(/^\//, '');
  const tipo = camino === '' || camino.endsWith('/') ? 'tree' : 'blob';
  return `${CODIGO_DE_LA_DEMO}/${tipo}/${RAMA_PRINCIPAL}/${camino.replace(/\/$/, '')}${url.hash}`;
}
