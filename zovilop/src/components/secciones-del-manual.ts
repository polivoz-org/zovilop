import { Marked } from 'marked';
import type { Token, Tokens } from 'marked';
import { conGuiones, sinTildes } from '../services/texto.ts';
import { MANUALES, anclaDeGitHub } from './manuales.ts';
import { enElRepositorio } from './ui/direcciones.ts';

// Un manual en secciones, como datos: la entrada, del título a la primera
// sección, y cada sección, de un `##` al siguiente. Cada una lleva su nombre,
// su título, su cuerpo en HTML y lo que se lee de ella, que es donde se busca,
// con sus claves, en este manual y desde los demás. Lo pinta
// `manual.component.ts`: los títulos, el índice, el buscador y los botones de
// cada sección van en su plantilla, y solo el cuerpo entra como HTML. Sin
// Angular ni el navegador: las unitarias lo cargan tal cual.

export interface SeccionDelManual {
  // El nombre de la sección en la dirección (`?seccion=`): el de su título
  // (`idDeSeccion`) o, la entrada, `entrada`.
  readonly id: string;
  readonly titulo: string;
  // El cuerpo, sin su título ni la raya que lo abre.
  readonly html: string;
  // Lo que se lee de ella, título incluido, sin tildes ni mayúsculas.
  readonly texto: string;
  // Las otras palabras con que la buscaría alguien, escritas igual (`CLAVES`).
  readonly claves: string;
  // Si el documento la abre con una raya (`---`).
  readonly raya: boolean;
}

export interface DocumentoDelManual {
  readonly entrada: SeccionDelManual;
  readonly secciones: readonly SeccionDelManual[];
}

// El nombre sale del título sin número («7. El derecho al olvido» da
// «el-derecho-al-olvido»), no del puesto: el enlace sobrevive a renumerar.
export function idDeSeccion(titulo: string, i: number): string {
  return conGuiones(titulo.replace(/^\s*\d+\.\s*/, ''), `seccion-${i + 1}`);
}

// Lo que se lee de unos tokens, como lo pinta el navegador: sin el destino de
// un enlace, el texto de una imagen ni lo que solo se oye (el «se abre en otra
// pestaña» de los enlaces de fuera). Bloque a bloque, con un espacio entre
// ellos; lo de dentro de un bloque, seguido, como se escribe. El texto de los
// tokens es el del .md, con sus entidades sin traducir; en el del código no hay
// ninguna que traducir, porque se ve tal cual.
const ENTIDADES: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" };
const sinEntidades = (texto: string) => texto.replace(/&(amp|lt|gt|quot|#39);/g, (_, e: string) => ENTIDADES[e]);
const sinEtiquetas = (html: string) => sinEntidades(html.replace(/<!--[\s\S]*?-->|<[^>]*>/g, ''));
function leido(tokens: readonly Token[]): string {
  return tokens.map((t): string => {
    switch (t.type) {
      case 'space': case 'hr': case 'def': return '';
      case 'code': return t.text;
      case 'html': return sinEtiquetas(t.text).trim();
      case 'list': return leido((t as Tokens.List).items);
      case 'table': {
        const tabla = t as Tokens.Table;
        return [tabla.header, ...tabla.rows].flatMap(fila => fila.map(c => enLinea(c.tokens))).filter(Boolean).join(' ');
      }
      // Un párrafo, un título o el texto de una lista apretada, en línea; una
      // cita o una entrada de lista, en bloques.
      case 'paragraph': case 'heading': return enLinea(t.tokens ?? []);
      case 'text': return t.tokens ? enLinea(t.tokens) : sinEntidades(t.text);
      default: return 'tokens' in t && t.tokens ? leido(t.tokens) : '';
    }
  }).filter(Boolean).join(' ');
}
function enLinea(tokens: readonly Token[]): string {
  return tokens.map((t): string => {
    switch (t.type) {
      case 'image': case 'checkbox': return '';
      case 'br': return ' ';
      case 'codespan': return t.text;
      case 'html': return sinEtiquetas(t.text);
      default:
        if ('tokens' in t && t.tokens) return enLinea(t.tokens);
        return 'text' in t && typeof t.text === 'string' ? sinEntidades(t.text) : '';
    }
  }).join('');
}

// Un manual da un solo nombre a cada concepto, y quien lo busca con otro
// («contraseña», por el código personal) no lo encontraría: esos otros van tras
// el título de su sección, en un comentario que no se ve, tampoco en GitHub.
const CLAVES = /^<!-- también: (.*?) -->\s*$/s;

// Las secciones donde está cada palabra buscada, en lo que se lee o en sus
// claves.
export const seccionesCon = ({ entrada, secciones }: DocumentoDelManual, terminos: readonly string[]): readonly SeccionDelManual[] =>
  [entrada, ...secciones].filter(({ texto, claves }) => terminos.every(p => texto.includes(p) || claves.includes(p)));

// Lo que se lee de un título escrito en Markdown, el de un `##`: su texto en
// línea, sin el marcado. Con `anclaDeGitHub` da el ancla con que GitHub lo
// enlaza desde el índice de un README (`herramientas/documentacion.mjs`).
export const leidoDelTitulo = (md: string): string =>
  enLinea((marcado.lexer(`## ${md}`)[0] as Tokens.Heading | undefined)?.tokens ?? []);

const atributo = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// La flecha del enlace de fuera va pegada a su última palabra, para que no abra
// renglón sola: esa palabra, en una caja sin cortes, donde la pone el
// componente, ya pintado (el saneado quitaría el `<svg>`). Se corta en el
// último blanco que no queda dentro de una etiqueta ni de un elemento, así que
// un enlace que no acaba en texto junta esa pieza entera
// (`la carpeta <span…><code>pruebas/</code></span>`), y el que no tiene dónde
// cortar va entero. Juntar más, el enlace entero, haría una caja que con la
// letra muy grande no cabría en el renglón.
const VACIO = /^<(?:br|img|wbr)\b/i;
function conLaUltimaPalabraJunta(html: string): string {
  let nivel = 0, corte = 0;
  for (const m of html.matchAll(/<(\/?)[a-z][^>]*>|\s+/gi)) {
    if (m[0].startsWith('<')) nivel += m[1] ? -1 : m[0].endsWith('/>') || VACIO.test(m[0]) ? 0 : 1;
    else if (nivel === 0 && m.index + m[0].length < html.length) corte = m.index + m[0].length;
  }
  return `${html.slice(0, corte)}<span class="whitespace-nowrap">${html.slice(corte)}</span>`;
}

// Markdown a HTML. Los enlaces entre .md ya van traducidos a la ruta del manual
// (`documentoDelManual`). Los que salen de `manuales/` («../pruebas/») llevan
// al repositorio público, en su rama principal (`enElRepositorio`): la
// aplicación no lo sirve, y quien lee el manual dentro tiene que poder seguir
// la remisión a las comprobaciones o al guion que verifica. Eso y lo de fuera
// (el diseño de origen, en doi.org) abren en otra pestaña, como en el pie y en
// el aviso de la DEMO: si el navegador no deja guardar datos a la página, en esta
// se perdería la sesión. Con `noopener` y el aviso para el lector de pantalla.
//
// Cada tabla, en su carril (`carril-manual`), con sus roles explícitos: en el
// teléfono va en fichas (styles.css), y `display: block` le quitaría la
// semántica. La primera celda de cada fila dice de qué es (`rowheader`). El
// enlace que va solo en su celda (el índice de los manuales) no está en el
// texto: con el dedo crece por fuera hasta los 44 px (`diana`). Su celda alarga
// su relleno de abajo para que la diana no pise la de la fila siguiente
// (`solo-enlace`, styles.css). El nombre de la columna de cada celda y la
// vigilancia del carril los pone el componente, ya pintado: el saneado quitaría
// el `data-rotulo`.
const marcado = new Marked({
  renderer: {
    link({ href, title, tokens }) {
      const destino = href.startsWith('../') ? enElRepositorio(href) : href;
      if (!/^https?:\/\//i.test(destino)) return false;
      const titulo = title ? ` title="${atributo(title)}"` : '';
      return `<a href="${atributo(destino)}"${titulo} target="_blank" rel="noopener">${conLaUltimaPalabraJunta(this.parser.parseInline(tokens))}`
        + '<span class="sr-only"> (se abre en otra pestaña)</span></a>';
    },
    table({ header, rows }) {
      const celda = (c: Tokens.TableCell, etiqueta: 'th' | 'td', rol: string) => {
        const html = this.parser.parseInline(c.tokens);
        const solo = etiqueta === 'td' && c.tokens.length === 1 && c.tokens[0].type === 'link' && html.startsWith('<a ');
        const alineada = c.align ? ` align="${c.align}"` : '';
        return `<${etiqueta} role="${rol}"${alineada}${solo ? ' class="solo-enlace"' : ''}>`
          + `${solo ? '<a class="diana" ' + html.slice(3) : html}</${etiqueta}>\n`;
      };
      const fila = (celdas: readonly Tokens.TableCell[], etiqueta: 'th' | 'td') =>
        `<tr role="row">\n${celdas.map((c, i) => celda(c, etiqueta, etiqueta === 'th' ? 'columnheader' : i ? 'cell' : 'rowheader')).join('')}</tr>\n`;
      const cuerpo = rows.length ? `<tbody role="rowgroup">\n${rows.map(r => fila(r, 'td')).join('')}</tbody>\n` : '';
      return `<div class="carril-manual"><table role="table">\n<thead role="rowgroup">\n${fila(header, 'th')}</thead>\n${cuerpo}</table></div>\n`;
    }
  }
});

// El manual de `md`, abierto en la dirección de `clave`: en secciones, con los
// enlaces traducidos. Las remisiones entre secciones están escritas como anclas
// de GitHub, para que funcionen en el repositorio; aquí van a la sección que
// nombran, con su dirección (`compila` exige que todas nombren una). Un
// `#` solo es el título; un `##`, una sección. La raya que abre una sección es
// suya, no de la de antes: la pinta la plantilla, tras la vuelta al índice de la
// anterior.
export function documentoDelManual(md: string, clave: string): DocumentoDelManual {
  // El índice que lleva el README de los manuales para GitHub, entre sus
  // marcas, no se pinta: la pantalla da el suyo desde los títulos.
  const tokens = marcado.lexer(md.replace(/<!-- indice:inicio -->[\s\S]*?<!-- indice:fin -->\n*/, ''));
  const partes: { cabecera: Tokens.Heading | null; cuerpo: Token[]; raya: boolean }[] = [{ cabecera: null, cuerpo: [], raya: false }];
  for (const t of tokens) {
    if (t.type !== 'heading' || (t as Tokens.Heading).depth !== 2) { partes[partes.length - 1].cuerpo.push(t); continue; }
    const antes = partes[partes.length - 1].cuerpo;
    while (antes.length && antes[antes.length - 1].type === 'space') antes.pop();
    const raya = antes[antes.length - 1]?.type === 'hr';
    if (raya) antes.pop();
    partes.push({ cabecera: t as Tokens.Heading, cuerpo: [], raya });
  }

  const [delTitulo, ...deLasSecciones] = partes;
  const titulos = deLasSecciones.map(p => enLinea(p.cabecera!.tokens));
  const ids = titulos.map((t, i) => idDeSeccion(t, i));
  const porAncla = new Map(titulos.map((t, i) => [anclaDeGitHub(t), ids[i]]));
  marcado.walkTokens(tokens, (t) => {
    if (t.type !== 'link') return;
    const enlace = t as Tokens.Link;
    // El ancla de otro manual, sin el número de su título, es el nombre de su
    // sección (`idDeSeccion`).
    const [documento, suAncla] = enlace.href.replace(/^\.\//, '').split('#');
    const otro = Object.entries(MANUALES).find(([, e]) => documento === e.md);
    if (otro) {
      const seccion = suAncla && idDeSeccion(decodeURIComponent(suAncla).replace(/^\d+-/, ''), 0);
      enlace.href = `#/manual/${otro[0]}${seccion ? `?seccion=${seccion}` : ''}`;
      return;
    }
    if (!enlace.href.startsWith('#') || enlace.href.startsWith('#/')) return;
    let ancla = enlace.href.slice(1);
    try { ancla = decodeURIComponent(ancla); } catch { /* se queda como venía */ }
    const id = porAncla.get(ancla);
    if (id) enlace.href = `#/manual/${clave}?seccion=${encodeURIComponent(id)}`;
  });

  // El título es el primer `#`, que pinta la plantilla, o el de `MANUALES`.
  const h1 = delTitulo.cuerpo.findIndex(t => t.type === 'heading' && (t as Tokens.Heading).depth === 1);
  const titulo = h1 < 0 ? MANUALES[clave]?.titulo ?? '' : enLinea((delTitulo.cuerpo[h1] as Tokens.Heading).tokens);
  const cuerpoDeLaEntrada = h1 < 0 ? delTitulo.cuerpo : delTitulo.cuerpo.filter((_, i) => i !== h1);
  // Las claves no se pintan: el saneado quitaría su comentario, con un aviso en
  // la consola.
  const seccion = (id: string, titulo: string, cuerpo: Token[], raya: boolean): SeccionDelManual =>
    ({ id, titulo, html: marcado.parser(cuerpo.filter(t => !CLAVES.test(t.raw))), texto: sinTildes(`${titulo} ${leido(cuerpo)}`),
      claves: sinTildes(cuerpo.map(t => CLAVES.exec(t.raw)?.[1] ?? '').join(' ').trim()), raya });
  return {
    entrada: seccion('entrada', titulo, cuerpoDeLaEntrada, false),
    secciones: deLasSecciones.map((p, i) => seccion(ids[i], titulos[i], p.cuerpo, p.raya))
  };
}
