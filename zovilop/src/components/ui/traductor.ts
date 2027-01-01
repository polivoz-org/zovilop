// La página, al día también si el navegador la traduce. El traductor de Chrome
// quita cada nodo de texto y pone en su sitio un <font> con el texto traducido,
// y Angular sigue escribiendo en el que quitó, que ya no se ve. Sin esto, el
// duelo siguiente saldría con los textos del anterior, la barra de confirmar
// diría el número de la otra contribución, la cuenta atrás se pararía, y lo que
// Angular quita seguiría a la vista.
//
// Cuando Angular escribe en un nodo quitado, el nodo vuelve a su sitio, y el
// traductor, que atiende a lo que aparece, lo traduce otra vez. Cuando lo quita,
// se va también su traducción. Quien no traduce no nota nada: la aplicación no
// escribe ningún <font>.
export function seguirAlTraductor(raiz: Node) {
  const traducciones = new WeakMap<Node, ChildNode>(), conSuTexto = new WeakSet<Node>();
  const escritos = new MutationObserver(cambios => {
    for (const { target } of cambios) if (!target.isConnected) traducciones.get(target)?.replaceWith(target);
  });
  new MutationObserver(cambios => {
    for (const { addedNodes, removedNodes, previousSibling, nextSibling } of cambios) {
      if (!removedNodes.length) continue;
      // El <font> entra en lugar del texto o, antes de que salga, a su lado,
      // donde puede estar también el de otro.
      const traduccion = [...addedNodes, previousSibling, nextSibling].find(n => n?.nodeName === 'FONT' && !conSuTexto.has(n)) as ChildNode | undefined;
      if (!traduccion) continue;
      for (const texto of removedNodes) {
        if (!(texto instanceof Text)) continue;
        traducciones.set(texto, traduccion);
        conSuTexto.add(traduccion);
        escritos.observe(texto, { characterData: true });
        texto.remove = () => { traduccion.remove(); Text.prototype.remove.call(texto); };
      }
    }
  }).observe(raiz, { childList: true, subtree: true });
}
