// El reparto se rehace desde los documentos publicados.
//
// El libro de Comparaciones publica en su cabecera la semilla del sorteo, que
// se guardó en secreto hasta el cierre y se comprometió desde la convocatoria
// con su huella: con ella y la lista de contribuciones, cualquiera puede
// repetir el sorteo y comprobar que los emparejamientos servidos son los que
// salían.
//
// El sorteo de abajo está escrito aparte a propósito: usar la función del
// servicio solo lo compararía consigo mismo. Los datos salen de los documentos
// publicados, no de las señales.
import { URL, svc, abrirNavegador, quieto, volverAEntrar, enTabla, huellaHex, hojaRehecha, extraccionRehecha } from './comun.mjs';

const { ok, ir, fin } = await abrirNavegador({ width: 1200, height: 900 });

// ---------------------------------------------------------------------------
// El sorteo, reimplementado desde su especificación: «El sorteo, paso a paso»,
// en el README.

// El generador: el SHA-256 en modo contador. La extracción k del flujo del
// sorteo de quien tiene el número c del censo son los trece primeros dígitos
// hexadecimales del SHA-256 de «sorteo:semilla:lista:c:k», divididos por 2^52,
// con la semilla y la huella de la lista congelada que da la cabecera. Cada
// votante gasta el suyo.
const flujo = (semilla, lista, votante) => {
  let k = 0;
  return () => extraccionRehecha('sorteo', semilla, lista, votante, ++k);
};
// Los flujos de todos los votantes de una lectura del libro, cada uno con lo
// que lleva gastado.
const flujos = (semilla, lista) => {
  const fuentes = new Map(), gastadas = {};
  const azarDe = (votante) => {
    if (!fuentes.has(votante)) fuentes.set(votante, flujo(semilla, lista, votante));
    const fuente = fuentes.get(votante);
    return () => { gastadas[votante] = (gastadas[votante] ?? 0) + 1; return fuente(); };
  };
  return { azarDe, gastadas };
};
// Las mismas cuentas por votante, en cualquier orden de claves.
const mismasCuentas = (a, b) => {
  const claves = Object.keys(a ?? {});
  return claves.length === Object.keys(b ?? {}).length && claves.every(k => a[k] === b[k]);
};
const suma = (cuentas) => Object.values(cuentas ?? {}).reduce((s, n) => s + n, 0);

// Una extracción: dos contribuciones del bombo, ponderadas por su puntuación del
// último bloque cerrado, sin repetir duelo, y una moneda que decide el lado.
const sortearPar = (pesos, yaJuzgado, azar) => {
  if (pesos.length < 2) return null;
  const total = pesos.reduce((s, w) => s + w, 0);

  const extraer = (excluido = -1) => {
    const disponible = excluido < 0 ? total : total - pesos[excluido];
    if (!(disponible > 0)) return -1;
    let r = azar() * disponible;
    for (let i = 0; i < pesos.length; i++) {
      if (i === excluido) continue;
      r -= pesos[i];
      if (r <= 0) return i;
    }
    for (let i = pesos.length - 1; i >= 0; i--) if (i !== excluido) return i;
    return -1;
  };

  const alAzar = (i, j) => (azar() < 0.5 ? [i, j] : [j, i]);

  for (let intento = 0; intento < 100; intento++) {
    const i = extraer();
    if (i < 0) continue;
    const j = extraer(i);
    if (j < 0) continue;
    if (!yaJuzgado(i, j)) return alAzar(i, j);
  }

  const libres = [];
  let pesoLibre = 0;
  for (let i = 0; i < pesos.length; i++) {
    for (let j = i + 1; j < pesos.length; j++) {
      if (yaJuzgado(i, j)) continue;
      // Proporcional a la probabilidad de que lo den las dos extracciones.
      const w = pesos[i] * pesos[j] * (1 / (total - pesos[i]) + 1 / (total - pesos[j]));
      pesoLibre += w;
      libres.push([i, j, w]);
    }
  }
  if (!libres.length) return null;
  let restante = azar() * pesoLibre;
  for (const [i, j, w] of libres) {
    restante -= w;
    if (restante <= 0) return alAzar(i, j);
  }
  const [ui, uj] = libres[libres.length - 1];
  return alAzar(ui, uj);
};

// ---------------------------------------------------------------------------
// Los documentos, tal como se descargan del comicio ya concluido.
const page = await ir('Participante', 'Clasificación');
await page.goto(URL + '/#/auditoria'); await quieto(page);
const d = await svc(page, s => ({
  casa: s.nombreDeLaCasa(),
  comparaciones: s.sellado('comparaciones').csv,
  contribuciones: s.sellado('contribuciones').csv,
  // La cadencia de la sala solo se compara con la del CSV; el reparto se
  // rehace con lo publicado.
  mSegunLaSala: s.bloqueSorteo().m,
  // El registro administrativo, con el acta que comprometió la semilla al
  // nacer el comicio, y la huella de la congelación, que Contribuciones
  // publica desde la Votación.
  registro: s.sellado('administracion').csv,
  congelacion: s.listaHuellaPublicada(),
  // Cuenta interna, no publicada: al final se compara con la rehecha para ver
  // si el flujo avanzó sin dejar fila.
  consumidasSegunElServicio: s.comicio(s.comicioActivo()).extracciones
}));
// El tercer documento, la clasificación publicada, solo se compara al final,
// con su cabecera, que dice la participación; y el censo, que da el número de
// cada cual.
const referentesCSV = await svc(page, (s) => s.sellado('referentes').csv);
const referentesPublicados = enTabla(referentesCSV);
const censoPublicado = enTabla(await svc(page, (s) => s.sellado('participantes').csv));
// La frase sobre la visibilidad, leída de la pantalla, no del componente.
await page.goto(URL + '/#/auditoria#referentes'); await quieto(page);
const sala = await page.locator('main').innerText();
const fraseDelSuelo = (sala.match(/[^.]*al menos \d+ visualizaci[^.]*\./) || [''])[0].trim();
// Y la del mínimo, que la sala da al lado desde veinte vigentes.
const fraseDelMinimo = (sala.match(/El diseño lo define como la visibilidad mínima[^.]*\./) || [''])[0].trim();
await page.close();

console.log(`\n— Los documentos de «${d.casa}» dicen con qué se sortea —`);

const cabecera = d.comparaciones.split('\n').filter(l => l.startsWith('#'));
const dice = cabecera.join('\n').match(/semilla del sorteo:\s*([0-9a-f]{64})\b/);
ok(!!dice, `el archivo dice con qué semilla se sorteó: «${(dice || [])[0] || cabecera.join(' | ')}»`);
const semilla = dice[1];
// La semilla da la huella que comprometió el acta que cita el archivo, la del
// registro administrativo, que se publica al día desde que nació el comicio:
// no se escogió después. La huella se lee del registro, no de la pantalla.
const diceHuella = cabecera.join('\n').match(/su huella SHA-256, comprometida al convocarse el comicio en el acta (\d+) del registro administrativo \([^)]*\):\s*([0-9a-f]{64})/);
const actaDeLaSemilla = diceHuella && enTabla(d.registro).find(fila => fila.ID === diceHuella[1]);
const comprometida = (actaDeLaSemilla?.['Acción'].match(/^Compromete la semilla del sorteo: su huella SHA-256 es ([0-9a-f]{64})$/) || [])[1] ?? '';
ok(!!diceHuella && huellaHex(semilla) === comprometida && diceHuella[2] === comprometida,
   `y da la huella comprometida en el acta ${diceHuella?.[1]} del registro administrativo: ${comprometida.slice(0, 16)}…`);
// La huella de la lista que entra en cada extracción: la de la congelación.
const diceLista = cabecera.join('\n').match(/huella de la lista congelada, que entra en cada extracción:\s*([0-9a-f]{64})/);
const huellaLista = diceLista?.[1] ?? '';
ok(huellaLista === d.congelacion, `con la huella de la lista congelada, la que Contribuciones publica: ${huellaLista.slice(0, 16)}…`);

// La cadencia, leída del archivo, no del servicio.
const diceBloque = cabecera.join('\n').match(/pesos del sorteo se rehacen cada\s*(\d+)\s*votos?/);
ok(!!diceBloque, `el archivo dice cada cuántos votos se rehacen los pesos: «${(diceBloque || [])[0] || cabecera.join(' | ')}»`);
const m = parseInt(diceBloque[1], 10);
ok(m === d.mSegunLaSala,
   `y es la misma cadencia con la que sorteó el servicio: ${m} votos`);

const contribuciones = enTabla(d.contribuciones);
const libro = enTabla(d.comparaciones);
ok(contribuciones.length > 1, `la lista publica ${contribuciones.length} contribuciones con su autoría`);
ok(libro.length > 1, `y el libro, ${libro.length} filas`);

// La cadena del libro, rehecha sobre el archivo tal cual, renglón a renglón:
// cada hoja es el SHA-256 de la sal, dos puntos y las celdas de acción y par, y
// cada eslabón, el del anterior, dos puntos y las de fecha, hora, votante y
// hoja; el primero sale de la huella de la lista congelada. Las celdas, con sus
// comillas y sin leerlo como CSV, porque ninguna lleva una coma: es lo que dice
// la cabecera, y lo que rehace quien guardó su acuse.
{
  const explica = cabecera.join('\n').includes('cada fila lleva una sal al azar, una hoja y un eslabón: la hoja es el SHA-256 de la sal, dos puntos y sus celdas de acción y par, '
    + 'como se publican, y el eslabón, el del eslabón de la anterior, dos puntos y sus celdas de fecha, hora, votante y hoja; la primera encadena con la huella de la lista congelada');
  const renglones = d.comparaciones.split('\n').filter(r => r && !r.startsWith('#'));
  const columnas = renglones.shift();
  // De la fila anulada por un olvido no se rehace la hoja, porque no publica su
  // sal, pero sí el eslabón.
  let anterior = huellaLista, rotos = 0;
  for (const r of renglones) {
    const [, fecha, hora, accion, votante, par, sal, hoja, eslabon] = r.split(',');
    const daSuHoja = accion === '"Anulado por derecho al olvido"' || `"${huellaHex(`${sal.slice(1, -1)}:${accion},${par}`)}"` === hoja;
    if (!daSuHoja || `"${huellaHex(`${anterior}:${fecha},${hora},${votante},${hoja}`)}"` !== eslabon) rotos++;
    anterior = eslabon.slice(1, -1);
  }
  ok(explica && columnas === '"ID","Fecha (UTC)","Hora (UTC)","Acción","Votante","Par","Sal","Hoja","Eslabón"',
     'el archivo dice cómo se encadena cada fila, y lo lleva en sus tres últimas columnas, la sal, la hoja y el eslabón');
  ok(renglones.length === libro.length && rotos === 0
     && libro.every(f => /^[0-9a-f]{32}$/.test(f.Sal) || f['Acción'] === 'Anulado por derecho al olvido'),
     `y los ${renglones.length} eslabones se rehacen desde la huella de la lista, cada uno con su sal: ninguno roto`);
}

// Y esa huella es la de la lista publicada, la de sus hojas: la de cada
// contribución, con el nombre que da el censo a su firma y su texto; todas, de
// menor a mayor, en CSV con su puesto. El auditor no depende de la cabecera
// para tenerla.
const hojas = contribuciones.map(c => c.Hoja).sort();
{
  const nombreDe = new Map(censoPublicado.map(f => [f.ID, f['Nombre y apellidos']]));
  const rotas = contribuciones.filter(c => !/^[0-9a-f]{32}$/.test(c.Sal) || hojaRehecha(c.Sal, nombreDe.get(c.Firma) ?? '', c['Contribución']) !== c.Hoja);
  ok(rotas.length === 0, `cada contribución publica su sal, y su hoja sale de ella, de quien la firma y de su texto: las ${contribuciones.length}`);
  const csv = ['"ID","Hoja"', ...hojas.map((h, i) => `"${i + 1}","${h}"`)].join('\n');
  ok(huellaHex(csv) === huellaLista, 'y la lista de esas hojas, de menor a mayor, da la huella de la congelación');
}

// Y el número de cada una sale de ahí: la lista de 1 a n, barajada por
// Fisher-Yates hacia atrás con el flujo «numeracion» de la semilla y esa
// huella; el número de la hoja k de la lista es el puesto en que queda k.
{
  const puestos = Array.from({ length: hojas.length }, (_, i) => i + 1);
  let k = 0;
  for (let i = puestos.length - 1; i >= 1; i--) {
    const j = Math.floor(extraccionRehecha('numeracion', semilla, huellaLista, ++k) * (i + 1));
    [puestos[i], puestos[j]] = [puestos[j], puestos[i]];
  }
  const numeroDe = new Map(puestos.map((p, i) => [hojas[p - 1], String(i + 1)]));
  const mal = contribuciones.filter(c => numeroDe.get(c.Hoja) !== c.ID);
  ok(mal.length === 0, `y el número de cada contribución es el puesto de su hoja en ese barajado: ${mal.length ? `fallan ${mal.map(c => c.ID).join(', ')}` : `los ${puestos.length}`}`);
}

// ---------------------------------------------------------------------------
// Rehacer el libro con una semilla: cuántos emparejamientos salen idénticos
// (pareja y lado) y cuánto flujo se gasta. El bombo es la lista publicada en su
// orden; los pesos, los votos anteriores del libro con la cadencia declarada.
// Cada extracción se compara con su fila y después se da la fila por buena,
// para que un desvío no arrastre a las siguientes.
const ids = contribuciones.map(c => c.ID);
const autorDe = new Map(contribuciones.map(c => [c.ID, c.Firma]));
const clave = (a, b) => [a, b].sort().join('|');

const rehacerCon = (queSemilla) => {
  const { azarDe, gastadas: extracciones } = flujos(queSemilla, huellaLista);

  const enBlanco = () => new Map(ids.map(id => [id, { f: 0, c: 0 }]));
  const vivo = enBlanco();
  let bloque = enBlanco();
  const juzgadosPor = new Map();   // votante → duelos que ya juzgó
  const parDe = new Map();         // identificador de par → [a, b]
  const apariciones = new Map(ids.map(id => [id, 0]));
  let emitidos = 0, comprobados = 0, iguales = 0;
  const discrepan = [];

  for (const fila of libro) {
    const accion = fila['Acción'], votante = fila.Votante;

    if (accion.includes(' vs. ')) {
      const pool = ids.filter(id => autorDe.get(id) !== votante);
      const pesos = pool.map(id => {
        const v = bloque.get(id);
        return (v.f + 1) / (v.c + 1);
      });
      const juzgados = juzgadosPor.get(votante) ?? new Set();

      const par = sortearPar(pesos, (i, j) => juzgados.has(clave(pool[i], pool[j])), azarDe(votante));
      const rehecho = par ? `${pool[par[0]]} vs. ${pool[par[1]]}` : '(el sorteo no da nada)';
      comprobados++;
      if (rehecho === accion) iguales++;
      else if (discrepan.length < 3) discrepan.push({ fila: fila.ID, libro: accion, rehecho });

      const [a, b] = accion.split(' vs. ').map(s => s.trim());
      juzgados.add(clave(a, b));
      juzgadosPor.set(votante, juzgados);
      parDe.set(fila.Par, [a, b]);
      // Apariciones de cada contribución, contadas del libro y no de los votos:
      // en lo sembrado coinciden, pero un duelo sin votar solo cuenta aquí.
      apariciones.set(a, apariciones.get(a) + 1);
      apariciones.set(b, apariciones.get(b) + 1);

    } else if (accion.startsWith('Gana ')) {
      const ganador = accion.slice(5).trim();
      const par = parDe.get(fila.Par) || [];
      const perdedor = par.find(x => x !== ganador);
      if (!perdedor) continue;
      vivo.get(ganador).f++;
      vivo.get(perdedor).c++;
      emitidos++;
      // Los pesos se rehacen solo aquí, con la cadencia de la cabecera.
      if (emitidos % m === 0) {
        bloque = new Map([...vivo].map(([id, v]) => [id, { ...v }]));
      }
    }
  }
  return { comprobados, iguales, discrepan, emitidos, extracciones, vivo, apariciones };
};

// ---------------------------------------------------------------------------
console.log('\n— Y el reparto se rehace, emparejamiento a emparejamiento —');
const conLaPublicada = rehacerCon(semilla);
{
  const r = conLaPublicada;
  ok(r.comprobados > 1, `se rehacen los ${r.comprobados} emparejamientos del libro, en su orden`);
  ok(r.iguales === r.comprobados,
     r.iguales === r.comprobados
       ? `y salen los mismos, uno a uno, con la misma contribución a cada lado: ${libro[0]['Acción']}, ${libro[2]['Acción']}, ${libro[4]['Acción']}…`
       : `${r.comprobados - r.iguales} no salen: ` + JSON.stringify(r.discrepan));
  ok(r.emitidos > 1, `con los ${r.emitidos} votos del libro pesando en el orden en que se emitieron`);
  // Mismo flujo que el servicio, votante a votante: un duelo sorteado sin fila
  // movería el de alguien.
  ok(mismasCuentas(r.extracciones, d.consumidasSegunElServicio),
     `y gasta de cada flujo lo que el servicio lleva gastado: ${suma(r.extracciones)} extracciones de ${Object.keys(r.extracciones).length} votantes, sin ninguna sin fila`);
}

// ---------------------------------------------------------------------------
console.log('\n— Y con ninguna otra semilla, que es lo que da sentido a la prueba —');
{
  // Control negativo, contra un sorteo sordo a la semilla. Con varias rivales,
  // porque el bombo va tan escorado que una puede repetir pareja por azar.
  const rivales = [];
  for (let n = 1; n <= 40; n++) {
    // Otras semillas de la misma forma, y la misma con un dígito cambiado.
    const otra = n === 1 ? semilla.slice(0, -1) + (semilla.endsWith('0') ? '1' : '0') : huellaHex(`otra semilla ${n}`);
    if (otra === semilla) continue;
    rivales.push({ otra, iguales: rehacerCon(otra).iguales });
  }
  const mejor = rivales.reduce((a, b) => (b.iguales > a.iguales ? b : a));
  const media = rivales.reduce((t, r) => t + r.iguales, 0) / rivales.length;

  ok(rivales.every(r => r.iguales < conLaPublicada.comprobados),
     `ninguna de las otras ${rivales.length} semillas rehace el libro, tampoco la publicada con su último dígito cambiado`);
  ok(mejor.iguales < conLaPublicada.comprobados / 2,
     `y ni se acerca: la mejor, ${mejor.otra.slice(0, 8)}…, rehace ${mejor.iguales} de ${conLaPublicada.comprobados}; la media son ${media.toFixed(1).replace('.', ',')}`);
}

// ---------------------------------------------------------------------------
console.log('\n— Y la clasificación también sale de esos papeles —');
{
  // Los emparejamientos comprueban el procedimiento; el resultado es la lista
  // de Referentes. Se deduce del libro y de la lista de contribuciones con la
  // regla de los manuales: puntuación, identificador menor a igualdad y el
  // primer cuarto.
  const { vivo, apariciones } = conLaPublicada;

  // Comparación cruzada y entera, como la del servicio, escrita a mano para no
  // importar la suya. El porqué está en `nucleo.ts`, junto a
  // `comparaPuntuacion`.
  const clasificacion = [...ids].sort((x, y) => {
    const a = vivo.get(x), b = vivo.get(y);
    const cruzada = (b.f + 1) * (a.c + 1) - (a.f + 1) * (b.c + 1);
    return cruzada || Number(x) - Number(y);
  });
  const cuarto = clasificacion.slice(0, Math.max(1, Math.floor(clasificacion.length / 4)));

  ok(referentesPublicados.length === cuarto.length,
     referentesPublicados.length === cuarto.length
       ? `la sala publica ${referentesPublicados.length} referentes, el cuarto de las ${clasificacion.length} contribuciones`
       : `la sala publica ${referentesPublicados.length} referentes y del cuarto salen ${cuarto.length}`);

  const contenidoDe = new Map(contribuciones.map(c => [c.ID, c['Contribución']]));
  const desviadas = referentesPublicados.map((fila, i) => {
    const id = cuarto[i];
    const v = vivo.get(id) ?? { f: 0, c: 0 };
    const pts = (v.f + 1) / (v.c + 1);
    const dichos = Number((fila.Pts || '').replace(',', '.'));
    return {
      puesto: fila['#'],
      texto: fila.ID === id && fila['Contribución'] === contenidoDe.get(id),
      autor: fila.Firma === autorDe.get(id),
      pts: Math.abs(dichos - pts) < 0.005,
      vis: Number((fila.Vis || '').replaceAll('.', '')) === apariciones.get(id),
      esperado: { id, pts: pts.toFixed(2), vis: apariciones.get(id) },
      publicado: { pts: fila.Pts, vis: fila.Vis }
    };
  });

  const mal = (campo) => desviadas.filter(d => !d[campo]);
  ok(desviadas.length > 0 && mal('texto').length === 0,
     mal('texto').length
       ? `${mal('texto').length} referentes no son las contribuciones que salen del libro`
       : `los ${desviadas.length} referentes son, uno a uno y en su orden, los que salen del libro`);
  ok(mal('autor').length === 0,
     mal('autor').length
       ? `${mal('autor').length} llevan otra autoría de la que dice la lista publicada`
       : 'con la autoría que les da la lista de contribuciones');
  ok(mal('pts').length === 0,
     mal('pts').length
       ? `${mal('pts').length} llevan otra puntuación: ` + JSON.stringify(mal('pts').slice(0, 3))
       : `y la puntuación de cada uno se rehace: ${desviadas.slice(0, 4).map(d => d.esperado.pts.replace('.', ',')).join(', ')}…`);

  // El suelo del 95 %, que en la sala va en una frase y no en la tabla:
  // apariciones ordenadas de menos a más, y la que ocupa el 5 %. El documento
  // lo lleva en su cabecera, y lo rehace el verificador.
  {
    const orden = [...ids].map(id => apariciones.get(id)).sort((a, b) => a - b);
    const suelo = orden[Math.floor(orden.length * 0.05)];
    const dicho = Number((fraseDelSuelo.match(/al menos (\d+) visualizaci/) || [])[1]);
    ok(!!fraseDelSuelo && dicho === suelo,
       !fraseDelSuelo
         ? 'la sala no dice ningún suelo de visualizaciones'
         : dicho === suelo
           ? `el suelo del 95 % que la sala publica sale del libro: ${suelo} visualizaciones («${fraseDelSuelo}»)`
           : `la sala publica un suelo de ${dicho} y del libro salen ${suelo}: ${JSON.stringify(orden)}`);

    // Y el mínimo, la cifra del diseño, que la sala da al lado desde veinte:
    // la primera de la misma lista. Con menos, es el suelo, y no lo repite.
    const minimo = Number((fraseDelMinimo.match(/aquí, (\d+) visualizaci/) || [])[1]);
    ok(orden.length < 20 ? !fraseDelMinimo : minimo === orden[0],
       orden.length < 20
         ? (fraseDelMinimo
             ? `con ${orden.length} vigentes la sala da aparte un mínimo, que es el suelo: «${fraseDelMinimo}»`
             : `con ${orden.length} vigentes el mínimo es el suelo, y la sala no lo repite`)
         : minimo === orden[0]
           ? `y el mínimo que da al lado sale del libro: ${minimo} visualizaciones («${fraseDelMinimo}»)`
           : `la sala da un mínimo de ${fraseDelMinimo ? minimo : 'ninguno'} y del libro sale ${orden[0]}`);
  }

  // «Vis» son las veces que se vio, contadas del libro y no de los votos: un
  // duelo sin votar las separa (divergencia «apariciones» del README).
  ok(mal('vis').length === 0,
     mal('vis').length
       ? `${mal('vis').length} llevan otras visualizaciones de las que el libro les cuenta: ` +
         JSON.stringify(mal('vis').slice(0, 3))
       : `y las visualizaciones son las veces que cada una salió en el libro: ${desviadas.slice(0, 4).map(d => d.esperado.vis).join(', ')}…`);
}

// ---------------------------------------------------------------------------
console.log('\n— Y el veredicto de Referentes se comprueba con lo publicado —');
{
  // Si la participación alcanza el umbral lo dice Referentes: cuántas cuentas
  // tenían voto, por su número del censo, y el umbral fijado al abrirse la
  // Votación. Quiénes votaron lo dice el libro. Sin esas cifras en un documento
  // sellado, el veredicto dependería de lo que el servicio enseñe cada día.
  const lineas = referentesCSV.split('\n').filter(l => l.startsWith('#')).map(l => l.replace(/^#,"|"$/g, ''));
  const participacion = lineas.join('\n').match(/participación: (\d+) de (\d+) cuentas con voto, el (\d+) %, truncado/);
  const umbral = lineas.join('\n').match(/umbral de participación, fijado al abrirse la Votación: (\d+) %, que la participación (alcanza|no alcanza)/);
  const conVoto = ((lineas.join('\n').match(/cuentas con voto, por su número del censo: ([\d, ]+)/) || [])[1] ?? '').split(', ').filter(Boolean);
  const enElCenso = new Set(censoPublicado.map(f => f.ID));
  const votaron = new Set(libro.filter(f => f['Acción'].startsWith('Gana ')).map(f => f.Votante));
  ok(!!participacion && conVoto.length === Number(participacion[2]) && conVoto.every(n => enElCenso.has(n)),
     `Referentes dice cuántas cuentas tenían voto, ${participacion?.[2]}, y cuáles, por su número del censo, todas en él`);
  ok(!!participacion && [...votaron].every(n => conVoto.includes(n)) && votaron.size === Number(participacion[1])
     && Number(participacion[3]) === Math.floor(100 * votaron.size / conVoto.length),
     `y votaron ${votaron.size}, las que tienen un voto en el libro, todas con voto: el ${participacion?.[3]} %, truncado`);
  const alcanzado = !!umbral && votaron.size * 100 >= Number(umbral[1]) * conVoto.length;
  ok(!!umbral && (umbral[2] === 'alcanza') === alcanzado,
     `y el veredicto sale de esas cifras y del umbral que fija: «${umbral?.[0] ?? 'nada'}»`);
}

// ---------------------------------------------------------------------------
// El derecho al olvido anula filas del libro, pero el sorteo es reproducible a
// propósito: probando los sentidos posibles de los anulados, solo uno rehace el
// resto del libro, y con él vuelven el duelo y el sentido de cada fila anulada.
// No vuelve el nombre. Lo dicen `funcionamiento.md`, el manual y el perfil; esto
// ejecuta el ataque con lo que se publica después del olvido.
console.log('\n— Y lo que anula un olvido se deduce rehaciendo el sorteo —');
{
  const quien = await ir('Participante', 'Clasificación');
  const antes = await svc(quien, (s) => {
    const yo = s.miNombre();
    const cuenta = s.estadoDeLaCuenta(yo);
    if (cuenta.estado === 'CODIGO_EMITIDO') s.activarConCodigo(cuenta.codigo);
    return { yo, numero: String(s.numeroEnElCenso({ nombre: yo })), libro: s.sellado('comparaciones').csv, olvido: s.ejercerElOlvido() === 'ok' };
  });
  // Las suyas, tal como se publicaron antes del olvido: lo que el ataque
  // tendría que recuperar.
  const suyas = new Map(enTabla(antes.libro).filter(f => f.Votante === antes.numero).map(f => [f.ID, f['Acción']]));

  // El olvido cierra la sesión; los documentos se leen desde dentro de la casa,
  // en la misma pestaña, que es la que guarda lo ocurrido.
  await volverAEntrar(quien, 'Anfitrión', 'Clasificación');
  const tras = await svc(quien, (s) => ({ libro: s.sellado('comparaciones').csv, contribuciones: s.sellado('contribuciones').csv }));
  await quien.close();
  const filas = enTabla(tras.libro);
  const lista = enTabla(tras.contribuciones);
  const idsTras = lista.map(c => c.ID);
  const autorTras = new Map(lista.map(c => [c.ID, c.Firma]));
  const esSorteo = (accion) => accion.includes(' vs. ');
  const esVotoPublico = (accion) => accion.startsWith('Gana ');
  const anuladas = filas.filter(f => !esSorteo(f['Acción']) && !esVotoPublico(f['Acción']));
  const porPar = new Map();
  for (const f of anuladas) porPar.set(f.Par, (porPar.get(f.Par) ?? 0) + 1);
  const votosAnulados = [...porPar.values()].filter(n => n === 2).length;
  ok(antes.olvido && anuladas.length === suyas.size && votosAnulados > 0,
     `${antes.yo} ejerce el olvido: sus ${suyas.size} filas quedan anuladas, ${votosAnulados} de ellas votos`);
  ok(!tras.libro.includes(antes.yo) && !tras.contribuciones.includes(antes.yo),
     'y su nombre no está en ninguno de los dos documentos');

  // El sorteo con las filas anuladas: la primera de cada par es un duelo, que
  // se rehace con el azar; la segunda, su voto, cuyo sentido dan los bits.
  // Una fila vigente que no sale corta la prueba.
  const conAnuladas = (mm, bits) => {
    const { azarDe } = flujos(semilla, huellaLista);
    const enBlanco = () => new Map(idsTras.map(id => [id, { f: 0, c: 0 }]));
    const vivo = enBlanco();
    let bloque = enBlanco(), emitidos = 0, k = 0;
    const juzgadosPor = new Map(), parDe = new Map(), rehechas = new Map();
    for (const fila of filas) {
      const accion = fila['Acción'], votante = fila.Votante;
      const anulada = !esSorteo(accion) && !esVotoPublico(accion);
      if (esSorteo(accion) || (anulada && !parDe.has(fila.Par))) {
        const pool = idsTras.filter(id => autorTras.get(id) !== votante);
        const pesos = pool.map(id => { const v = bloque.get(id); return (v.f + 1) / (v.c + 1); });
        const juzgados = juzgadosPor.get(votante) ?? new Set();
        const par = sortearPar(pesos, (i, j) => juzgados.has(clave(pool[i], pool[j])), azarDe(votante));
        if (!par) return null;
        const rehecho = `${pool[par[0]]} vs. ${pool[par[1]]}`;
        if (!anulada && rehecho !== accion) return null;
        const [a, b] = rehecho.split(' vs. ');
        juzgados.add(clave(a, b));
        juzgadosPor.set(votante, juzgados);
        parDe.set(fila.Par, [a, b]);
        if (anulada) rehechas.set(fila.ID, rehecho);
      } else {
        const par = parDe.get(fila.Par) || [];
        const ganador = anulada ? par[(bits >> k++) & 1] : accion.slice(5).trim();
        if (anulada) rehechas.set(fila.ID, `Gana ${ganador}`);
        const perdedor = par.find(x => x !== ganador);
        if (!perdedor) continue;
        vivo.get(ganador).f++;
        vivo.get(perdedor).c++;
        emitidos++;
        if (emitidos % mm === 0) bloque = new Map([...vivo].map(([id, v]) => [id, { ...v }]));
      }
    }
    return rehechas;
  };

  const desde = Date.now();
  const aciertan = [];
  for (let mm = 1; mm <= 8; mm++) {
    for (let bits = 0; bits < 2 ** votosAnulados; bits++) {
      const r = conAnuladas(mm, bits);
      if (r) aciertan.push({ mm, bits, r });
    }
  }
  const tarda = Date.now() - desde;
  ok(aciertan.length === 1,
     `de ${8 * 2 ** votosAnulados} combinaciones (${2 ** votosAnulados} sentidos por 8 cadencias), ${aciertan.length} rehace${aciertan.length === 1 ? '' : 'n'} el resto del libro, en ${tarda} ms`);
  const bien = aciertan.length === 1 && [...suyas].every(([id, accion]) => aciertan[0].r.get(id) === accion);
  ok(bien,
     bien ? `y devuelve las ${suyas.size} filas anuladas tal como eran: ${[...suyas.values()].slice(0, 2).join(', ')}…`
       : 'y no devuelve las filas anuladas tal como eran');
}

// ---------------------------------------------------------------------------
// Y un olvido en plena Votación, que cambia el sorteo desde su acta: la
// contribución de quien se va sale del bombo, los votos que emitió dejan de
// contar y los bloques se cuentan con los que quedan. Se rehace como dice el
// README: el instante, de la hora del acta en el registro; lo demás, del libro
// y la lista publicados al cierre, con el sentido de los votos anulados por
// deducir.
console.log('\n— Y un olvido en plena Votación se rehace partiendo el libro por la fila que dice su acta —');
{
  const pagina = await ir('Participante', 'Votación');
  const v = await svc(pagina, (s, atrasar) => {
    const comicio = s.comicioActivo();
    const m = s.bloqueSorteo().m;
    const emitidos = s.comicio(s.comicioActivo()).libro.filter(l => l.tipo === 'voto').length;
    const votosDe = new Map();
    for (const l of s.comicio(s.comicioActivo()).libro) if (l.tipo === 'voto') votosDe.set(l.votante, (votosDe.get(l.votante) ?? 0) + 1);
    const cuentas = s.cuentasDe(s.casaActiva());
    const firmantes = new Set(s.comicio(s.comicioActivo()).contribuciones.filter(p => p.estado === 'vigente').map(p => p.firmante));
    // Quien se va: un Participante con contribución y pocos votos, para probar
    // todos sus sentidos; mejor si al irse hace retroceder el corte.
    const candidatos = s._censoNumerado().map(u => u.nombre).sort()
      .filter(n => firmantes.has(n) && cuentas[n]?.rol === 'Participante' && cuentas[n]?.estado === 'VERIFICADA')
      .map(n => ({ n, votos: votosDe.get(n) ?? 0 })).filter(c => c.votos > 0 && c.votos <= 8);
    const retrocede = (c) => Math.floor((emitidos - c.votos) / m) < Math.floor(emitidos / m);
    const quien = (candidatos.find(retrocede) ?? candidatos[0]).n;

    // Sus filas como saldrían publicadas, para ver al final si se recuperan: con
    // el número público de cada contribución, que la lista numerada lleva junto
    // al estable.
    const publicos = new Map(s._contribucionesNumeradas().map(p => [p.estable, p.id]));
    const publico = (id) => publicos.get(id);
    const suyas = s.comicio(s.comicioActivo()).libro.flatMap((l, i) => {
      if (l.votante !== quien) return [];
      return [[String(i + 1), l.tipo === 'emparejamiento' ? `${publico(l.contendientes[0])} vs. ${publico(l.contendientes[1])}` : `Gana ${publico(l.gana)}`]];
    });
    const filasAntes = s.comicio(s.comicioActivo()).libro.length;
    s._sesion.update(z => ({ ...z, nombre: quien, puesto: 'Participante' }));
    const numero = String(s.numeroEnElCenso({ nombre: quien }));
    const olvido = s.ejercerElOlvido() === 'ok';
    const acta = s.actasDe(comicio).filter(a => a.accion.startsWith('Ejerce el derecho al olvido')).at(-1);

    // Sin esperar: el primer duelo cae en el segundo del acta, y la fila que
    // dice el acta los separa. Votan otros, hasta cruzar varios bloques.
    s.crearCuenta('', comicio);
    let votos = 0;
    for (const n of s._censoNumerado().map(u => u.nombre).sort()) {
      if (votos >= 24) break;
      if (cuentas[n]?.estado !== 'VERIFICADA') continue;
      s._sesion.update(z => ({ ...z, nombre: n, puesto: 'Participante' }));
      const par = s.proponerComparacion();
      if (!par) continue;
      atrasar(s);
      if (s.votar(par[0].id, par[1].id) === 'ok') votos++;
    }
    // La hora del acta, con milisegundos, deja antes todo lo anterior y después
    // todo lo posterior; los documentos solo dan segundos.
    const t = (x) => x.fechada;
    const libro = s.comicio(s.comicioActivo()).libro;
    const desordenadas = libro.filter((l, i) => i < filasAntes ? t(l) >= t(acta) : t(l) <= t(acta)).length;

    s.viajarDias(s.diasDeFase());
    return {
      quien, numero, olvido, acta: acta?.accion, votos, filasAntes, desordenadas, m, emitidos, suyas,
      fase: s.fase(),
      libro: s.sellado('comparaciones').csv, contribuciones: s.sellado('contribuciones').csv, registro: s.sellado('administracion').csv,
      consumidas: s.comicio(s.comicioActivo()).extracciones
    };
  });

  // Tras su número y la última fila del libro, lo que cambió al tachar su
  // nombre, si lo hay.
  ok(v.olvido && v.acta.replace(/; cambia .+$/, '')
    === `Ejerce el derecho al olvido (número ${v.numero} del censo, tras la fila ${v.filasAntes} del libro)`,
     `${v.quien} ejerce el olvido en plena Votación, y el acta lleva su número del censo y la última fila del libro: «${v.acta.slice(0, 90)}»`);
  ok(v.votos >= 2 * v.m && v.fase === 'Clasificación',
     `después votan otros ${v.votos}, más de dos bloques de ${v.m}, y el comicio concluye`);
  ok(v.desordenadas === 0,
     `y las ${v.filasAntes} filas anteriores llevan una hora anterior a la del acta, y las ${v.votos * 2} posteriores, una posterior`);

  const cab = v.libro.split('\n').filter(l => l.startsWith('#')).join('\n');
  const semillaV = (cab.match(/semilla del sorteo:\s*([0-9a-f]{64})\b/) || [])[1];
  // La de la lista congelada, que da la cabecera; tras el olvido, las hojas
  // publicadas la siguen dando: la retirada conserva la suya, sin sal.
  const listaDelFlujoV = (cab.match(/huella de la lista congelada, que entra en cada extracción:\s*([0-9a-f]{64})/) || [])[1];
  const mV = Number((cab.match(/pesos del sorteo se rehacen cada\s*(\d+)\s*votos?/) || [])[1]);
  const filasV = enTabla(v.libro);
  const listaV = enTabla(v.contribuciones);
  const hojasV = listaV.map(c => c.Hoja).sort();
  ok(huellaHex(['"ID","Hoja"', ...hojasV.map((h, i) => `"${i + 1}","${h}"`)].join('\n')) === listaDelFlujoV
     && listaV.filter(c => c.Sal === '').length >= 1,
     'tras el olvido, las hojas publicadas siguen dando la huella de la lista congelada: la retirada conserva la suya, sin sal');
  const idsV = listaV.map(c => c.ID);
  const autorV = new Map(listaV.map(c => [c.ID, c.Firma]));

  // El acta, del registro publicado: quién (su número) y cuándo (en segundos).
  const segundos = (fecha, hora) => {
    const [d, mes, a] = fecha.split('/').map(Number), [h, mi, se] = hora.split(':').map(Number);
    return Date.UTC(a, mes - 1, d, h, mi, se) / 1000;
  };
  const actaV = enTabla(v.registro).filter(a => /^Ejerce el derecho al olvido \(número \d+ del censo, tras la fila \d+ del libro\)(?:; cambia .+)?$/.test(a['Acción'])).at(-1);
  const k = actaV?.['Acción'].match(/número (\d+) del censo/)[1];
  const instante = actaV ? segundos(actaV['Fecha (UTC)'], actaV['Hora (UTC)']) : NaN;
  const esSorteo = (accion) => accion.includes(' vs. ');
  const anulada = (f) => !esSorteo(f['Acción']) && !f['Acción'].startsWith('Gana ');
  const anuladas = filasV.filter(anulada);
  const retirada = listaV.find(c => c.Firma === k)?.ID;
  const porPar = new Map();
  for (const f of anuladas) porPar.set(f.Par, (porPar.get(f.Par) ?? 0) + 1);
  const votosAnulados = [...porPar.values()].filter(n => n === 2).length;
  ok(!!actaV && anuladas.length === v.suyas.length && anuladas.every(f => f.Votante === k)
     && listaV.find(c => c.ID === retirada)?.['Contribución'] === '[Retirada por su autor]',
     `el registro publicado da el acta con su hora, y su número, ${k}, es el de las ${anuladas.length} filas anuladas `
     + `(${votosAnulados} de ellas votos) y el de la contribución retirada, la ${retirada}`);

  // Dónde cae el olvido: tras la fila que dice su acta. El reloj no lo
  // contradice: las filas anteriores no llevan una hora posterior a la suya, ni
  // las siguientes una anterior.
  const tras = Number(actaV?.['Acción'].match(/tras la fila (\d+) del libro/)?.[1] ?? NaN);
  const cuando = filasV.map(f => segundos(f['Fecha (UTC)'], f['Hora (UTC)']));
  ok(anuladas.every(f => Number(f.ID) <= tras && segundos(f['Fecha (UTC)'], f['Hora (UTC)']) <= instante)
     && tras === v.filasAntes && tras > 0 && tras < filasV.length && cuando.every((t, i) => i < tras ? t <= instante : t >= instante),
     `sus filas anuladas son todas anteriores al acta, y el olvido cae tras la fila ${tras}, la que dice su acta, sin que el reloj lo contradiga`);

  // El libro, rehecho con el olvido en la fila `en` y los sentidos de `bits`
  // para los votos anulados. Antes del olvido, sus filas cuentan como lo que
  // eran; desde él, su contribución sale del bombo y sus votos no cuentan.
  const rehacerConOlvido = (en, bits) => {
    const { azarDe, gastadas: extracciones } = flujos(semillaV, listaDelFlujoV);
    const enBlanco = () => new Map(idsV.map(id => [id, { f: 0, c: 0 }]));
    const contar = (lista) => { const t = enBlanco(); for (const { g, p } of lista) { t.get(g).f++; t.get(p).c++; } return t; };
    let vivo = enBlanco(), bloque = enBlanco(), emitidos = 0, b = 0, olvidado = false;
    let cortes = null;
    const votos = [], juzgadosPor = new Map(), parDe = new Map(), rehechas = new Map();
    for (let i = 0; i < filasV.length; i++) {
      if (i === en) {
        olvidado = true;
        const quedan = votos.filter(x => !x.anulado);
        cortes = [Math.floor(emitidos / mV) * mV, Math.floor(quedan.length / mV) * mV];
        vivo = contar(quedan);
        emitidos = quedan.length;
        bloque = contar(quedan.slice(0, cortes[1]));
      }
      const fila = filasV[i], accion = fila['Acción'], votante = fila.Votante, anulado = anulada(fila);
      if (anulado && olvidado) return null;
      if (esSorteo(accion) || (anulado && !parDe.has(fila.Par))) {
        const pool = idsV.filter(id => autorV.get(id) !== votante && !(olvidado && id === retirada));
        const pesos = pool.map(id => { const x = bloque.get(id); return (x.f + 1) / (x.c + 1); });
        const juzgados = juzgadosPor.get(votante) ?? new Set();
        const par = sortearPar(pesos, (x, y) => juzgados.has(clave(pool[x], pool[y])), azarDe(votante));
        if (!par) return null;
        const rehecho = `${pool[par[0]]} vs. ${pool[par[1]]}`;
        if (!anulado && rehecho !== accion) return null;
        if (anulado) rehechas.set(fila.ID, rehecho);
        const [a, c] = rehecho.split(' vs. ');
        juzgados.add(clave(a, c));
        juzgadosPor.set(votante, juzgados);
        parDe.set(fila.Par, [a, c]);
      } else {
        const par = parDe.get(fila.Par) || [];
        const g = anulado ? par[(bits >> b++) & 1] : accion.slice(5).trim();
        if (anulado) rehechas.set(fila.ID, `Gana ${g}`);
        const p = par.find(x => x !== g);
        if (!p) continue;
        votos.push({ g, p, anulado });
        vivo.get(g).f++; vivo.get(p).c++; emitidos++;
        if (emitidos % mV === 0) bloque = new Map([...vivo].map(([id, x]) => [id, { ...x }]));
      }
    }
    return { extracciones, cortes, rehechas };
  };

  // Con el olvido donde dice su acta, se prueba cada sentido de los votos
  // anulados: los que rehacen el libro devuelven las mismas filas.
  const aciertan = [];
  for (let bits = 0; bits < 2 ** votosAnulados; bits++) {
    const r = rehacerConOlvido(tras, bits);
    if (r) aciertan.push({ bits, r });
  }
  const lecturas = new Set(aciertan.map(a => JSON.stringify([...a.r.rehechas])));
  ok(aciertan.length > 0 && lecturas.size === 1,
     `de ${2 ** votosAnulados} lecturas, una por sentido de los votos anulados, `
     + (aciertan.length === 1 ? 'una rehace el libro entero' : `${aciertan.length} rehacen el libro entero`)
     + ` con el olvido tras la fila ${tras}`
     + (aciertan.length > 1 ? `, y ${lecturas.size === 1 ? 'todas devuelven las mismas filas anuladas' : `devuelven ${lecturas.size} lecturas distintas`}` : ''));
  const verdad = aciertan.find(a => v.suyas.every(([id, accion]) => a.r.rehechas.get(id) === accion));
  ok(!!verdad,
     `y ${aciertan.length === 1 ? 'es' : 'entre ellas está'} la que el libro tenía antes del olvido: sus ${v.suyas.length} filas, como eran`);
  const r = verdad?.r ?? aciertan[0]?.r;
  ok(!!r && mismasCuentas(r.extracciones, v.consumidas),
     `gastando de cada flujo lo que el servicio lleva gastado, ${suma(v.consumidas)} extracciones: no hubo extracción sin fila`);
  ok(!!r && r.cortes[1] < r.cortes[0],
     r ? `al olvidarse, el corte retrocede de ${r.cortes[0]} a ${r.cortes[1]} votos, contados sin los anulados` : 'el olvido no se rehace');

  // Sin la fila del acta, ninguna lectura rehace el libro: ni con el olvido
  // desde el principio ni sin él.
  const sinInstante = [0, filasV.length].flatMap(en =>
    Array.from({ length: 2 ** votosAnulados }, (_, bits) => rehacerConOlvido(en, bits))).filter(Boolean);
  ok(sinInstante.length === 0,
     `y sin la fila del acta, ninguna de las ${2 * 2 ** votosAnulados} lecturas lo rehace, con el olvido desde el principio o sin él`);

  await pagina.goto(URL + '/#/auditoria#comparaciones'); await quieto(pagina);
  const sala = await pagina.locator('main').innerText();
  ok(/cuentan como lo que eran hasta la fila que dice su acta, en el registro administrativo/.test(sala),
     'la sala dice que las anuladas cuentan hasta la fila que dice su acta');
  await pagina.close();
}

await fin();
