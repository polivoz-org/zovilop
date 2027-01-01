import { resaltar } from './busqueda';

// Marca lo buscado en HTML que no pinta Angular (el manual): recorre los nodos
// de texto y envuelve cada aparición en el mismo <mark> que `app-marcado`.
//
// Lo que caiga dentro del selector `excluir` no se marca, para que botones e
// índices conserven su nombre accesible.
export function marcarTexto(raiz: HTMLElement, terminos: readonly string[], excluir: string): number {
  const recorrido = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => n.parentElement?.closest(excluir) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
  });
  const nodos: Text[] = [];
  for (let n = recorrido.nextNode(); n; n = recorrido.nextNode()) nodos.push(n as Text);
  let marcas = 0;
  for (const nodo of nodos) {
    const trozos = resaltar(nodo.data, terminos);
    if (!trozos.some(t => t.marca)) continue;
    const fragmento = document.createDocumentFragment();
    for (const t of trozos) {
      if (!t.marca) { fragmento.append(t.texto); continue; }
      const marca = document.createElement('mark');
      marca.className = 'marca-busqueda';
      marca.textContent = t.texto;
      fragmento.append(marca);
      marcas++;
    }
    nodo.replaceWith(fragmento);
  }
  return marcas;
}

// Deshace las marcas y vuelve a unir los nodos de texto partidos.
export function desmarcarTexto(raiz: HTMLElement) {
  for (const marca of raiz.querySelectorAll('mark.marca-busqueda')) {
    const padre = marca.parentNode;
    marca.replaceWith(marca.textContent ?? '');
    padre?.normalize();
  }
}
