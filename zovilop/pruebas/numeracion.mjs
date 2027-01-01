// El número de la primera columna significa en cada sala lo que dice su rótulo.
//
// «Identificador» es el número que el sorteo reparte al publicar el censo de un
// comicio: va en el documento sellado, lo acredita la huella y no se mueve con
// el derecho al olvido. En las tablas de administración, «Número de fila» es el
// de cada fila, contado de arriba abajo tras ordenar, y no el identificador. Se
// comprueban los dos lados.
//
// Y que su columna vaya a lo que lleva: ensanchada para que el globo de su
// rótulo cupiera en ella, quitaría sitio a las de al lado.
import { URL, svc, abrirNavegador, quieto, leerCSV, pasarPorElRotulo, GLOBO, alAncho } from './comun.mjs';

const { ok, ir, fin } = await abrirNavegador({ width: 1400, height: 1300 });

// El rótulo de la primera columna y los pares número/nombre de la primera tabla.
const leerPrimeraTabla = (page, donde = 'table') => page.evaluate((donde) => {
  const tabla = document.querySelector(donde);
  if (!tabla) return { rotulo: null, filas: [] };
  const th = tabla.querySelector('thead th');
  return {
    rotulo: th ? th.getAttribute('aria-label') : null,
    pista: th ? th.getAttribute('data-pista') : null,
    // El nombre, de su pieza (`app-marcado`): de la celda entera se leería
    // pegado a lo que lo sigue («Tú», «Escribir» o el vínculo).
    filas: [...tabla.querySelectorAll('tbody tr')].map(tr => {
      const c = [...tr.querySelectorAll('td')];
      return c.length >= 3 ? { n: c[0].textContent.trim(), nombre: c[1].querySelector('app-marcado')?.textContent.trim() ?? '' } : null;
    }).filter(Boolean)
  };
}, donde);

// Mensaje distinto al pasar y al fallar, para que no se contradiga cuando
// X = «Identificador».
const rotulo = (t, debido, donde) => ok(
  t.rotulo === debido && t.pista === debido,
  t.rotulo === debido && t.pista === debido
    ? `${donde} rotula «${debido}», para quien lee y para quien pasa por encima`
    : `${donde} debía rotular «${debido}» y rotula ${JSON.stringify(t.rotulo)} / ${JSON.stringify(t.pista)}`);

// El número es el de su fila, de arriba abajo. Una tabla vacía falla.
const esDeSuFila = (t, donde) => {
  const mal = t.filas.map((f, i) => ({ fila: i + 1, lleva: f.n, quien: f.nombre }))
                     .filter(p => p.lleva !== String(p.fila));
  ok(t.filas.length > 0 && mal.length === 0,
     mal.length
       ? `${donde}: ${mal.length} de ${t.filas.length} filas llevan otro número: ` +
         mal.slice(0, 4).map(p => `la ${p.fila} enseña ${p.lleva} (${p.quien})`).join('; ')
       : `${donde}: cada fila lleva su número, del 1 al ${t.filas.length}`);
};

console.log('\n— Transparencia: aquí la palabra tiene dueño —');
{
  const page = await ir('Participante', 'Votación', '/#/auditoria');
  const t = await leerPrimeraTabla(page);
  rotulo(t, 'Identificador', 'el censo publicado');
  const censo = leerCSV(await svc(page, (s) => s.sellado('participantes').csv)).slice(1);
  ok(censo.length > 0 && JSON.stringify(t.filas.map(f => [f.n, f.nombre])) === JSON.stringify(censo.map(f => [f[0], f[1]])),
     `y es el de su documento, en las ${censo.length} personas: ${t.filas.slice(0, 4).map(f => f.n + '=' + f.nombre).join(', ')}…`);
  await page.close();

  // Que cada comparación entre en el documento con dos filas y que filtrarla no
  // la renumere lo comprueba `libro`.
  const libro = await ir('Participante', 'Clasificación', '/#/auditoria#comparaciones');
  const c = await leerPrimeraTabla(libro);
  rotulo(c, 'Identificador del emparejamiento', 'la tabla de comparaciones');
  const pares = leerCSV(await svc(libro, (s) => s.sellado('comparaciones').csv)).slice(1).filter(f => / vs\. /.test(f[3]));
  ok(c.filas.length > 0 && c.filas.every((f, i) => f.n === pares[i]?.[0]),
     `y sus ${c.filas.length} filas a la vista llevan el de su documento: ${c.filas.slice(0, 4).map(f => f.n).join(', ')}…`);
  await libro.close();
}

console.log('\n— Verificación: numera filas de la casa, que no es el censo de un comicio —');
{
  const page = await ir('Gestor', 'Verificación', '/#/verificacion');

  const t = await leerPrimeraTabla(page);
  rotulo(t, 'Número de fila', 'el censo de la casa');
  esDeSuFila(t, 'el censo de la casa');

  // El censo de la casa es mayor que el del comicio: hay quien no tiene
  // identificador.
  const censo = await svc(page, (s) => s._censoNumerado().map(u => ({ id: u.id, nombre: u.nombre })));
  const casa = t.filas.map(f => f.nombre);
  const fuera = casa.filter(n => !censo.some(c => c.nombre === n));
  ok(fuera.length > 0,
     `${fuera.length} de las ${casa.length} personas de la casa no están en el censo del comicio, así que no tienen identificador que enseñar: ${fuera.join(', ')}`);

  // Y de las que están, alguna lleva otro número en pantalla.
  const comunes = t.filas
    .map(f => ({ nombre: f.nombre, pantalla: f.n, id: censo.find(c => c.nombre === f.nombre)?.id }))
    .filter(p => p.id !== undefined);
  const distintas = comunes.filter(p => p.pantalla !== String(p.id));
  ok(comunes.length > 0 && distintas.length > 0,
     distintas.length
       ? `y de las ${comunes.length} que sí están, ${distintas.length} llevan otro número: ` +
         distintas.map(p => `${p.nombre} es ${p.pantalla} aquí y ${p.id} en el censo`).join('; ')
       : `las ${comunes.length} coinciden con su identificador: lo que es esta columna ha de pensarse de nuevo`);

  console.log('\n— Comunicación: cada pestaña vuelve a empezar por el 1 —');
  const porPestana = {};
  for (const frag of ['participantes', 'anfitrion']) {
    await page.goto(URL + '/#/comunicacion#' + frag); await quieto(page);
    porPestana[frag] = await leerPrimeraTabla(page);
  }

  for (const [frag, t] of Object.entries(porPestana)) {
    rotulo(t, 'Número de fila', 'el directorio de ' + frag);
    esDeSuFila(t, 'el directorio de ' + frag);
  }

  const conGente = Object.entries(porPestana).filter(([, t]) => t.filas.length > 0);
  ok(conGente.length === 2,
     `las dos pestañas listan a alguien: ${conGente.map(([f, t]) => f + ' ' + t.filas.length).join(', ')}`);

  // Dos personas con el mismo número en la misma casa: no es un identificador.
  const primeras = conGente.map(([frag, t]) => ({ frag, n: t.filas[0].n, nombre: t.filas[0].nombre }));
  ok(primeras.length === 2 && primeras[0].n === primeras[1].n && primeras[0].nombre !== primeras[1].nombre,
     `y las dos empiezan por el ${primeras[0]?.n}: ${primeras.map(p => p.nombre + ' en ' + p.frag).join(' y ')}`);

  await page.close();
}

console.log('\n— Permisos en ámbito de servicio: una persona, tantos números como casas —');
{
  const page = await ir('Propietario', null, '/#/permisos');

  // Cada tabla numera sus filas: los responsables, en la suya, y en la de
  // debajo los participantes, entre los que hay quien está en varias casas.
  const r = await leerPrimeraTabla(page, '[data-responsables] table');
  rotulo(r, 'Número de fila', 'la tabla de los responsables del servicio');
  esDeSuFila(r, 'la tabla de los responsables del servicio');
  const t = await leerPrimeraTabla(page, '[data-participantes] table');
  rotulo(t, 'Número de fila', 'el reparto de roles del servicio');

  // La numeración no se reinicia en las cabeceras de casa.
  esDeSuFila(t, 'el reparto de roles del servicio');

  const repetidas = [...new Set(t.filas.map(f => f.nombre))]
    .map(nombre => ({ nombre, nums: t.filas.filter(f => f.nombre === nombre).map(f => f.n) }))
    .filter(p => p.nums.length > 1);
  ok(repetidas.length > 0 && repetidas.every(p => new Set(p.nums).size === p.nums.length),
     repetidas.length
       ? `y quien tiene cuenta en varias casas sale con un número por casa: ` +
         repetidas.map(p => `${p.nombre} es ${p.nums.join(', ')}`).join('; ')
       : 'nadie tiene cuenta en dos casas, y no hay caso que mirar');

  await page.close();
}

// La columna del número va a lo que lleva. Ensanchada a lo que pide su globo
// (7rem), mediría 112 px y partiría lo de su lado en más renglones. Se mira
// donde la tabla anda justa de sitio, que es donde se nota: la columna ha de ir
// a su número más ancho o a su rótulo con su relleno, medidos con la tabla a su
// ancho natural (`max-content`) y la columna sin ancho mínimo.
//
// Y su nombre entero, en el globo, que sale de verdad, con el ratón: centrado
// si así guarda medio rem con la ventana o con el marco que lo recorte, y si
// no, corrido lo justo. Los de Transparencia los mide `documentos`.
console.log('\n— Y la columna del número va a lo que lleva, con su nombre entero en el globo —');
{
  const MEDIR = () => [...document.querySelectorAll('main table')]
    .filter((t) => t.checkVisibility() && getComputedStyle(t).display === 'table' && t.tHead?.rows[0]?.cells[0]?.matches('th.pista'))
    .map((t) => {
      const cab = [...t.tHead.rows[0].cells];
      const ancho = (c) => c.getBoundingClientRect().width;
      const real = cab.map(ancho);
      // Lo que pide cada columna por lo que lleva, sin el ancho mínimo que se
      // le ponga: si ese la ensancha, es lo que se busca.
      const primeras = [...t.rows].map((r) => r.cells[0]).filter(Boolean);
      t.style.setProperty('width', 'max-content', 'important');
      primeras.forEach((c) => c.style.setProperty('min-width', '0px', 'important'));
      const suyo = cab.map(ancho), natural = t.getBoundingClientRect().width;
      primeras.forEach((c) => c.style.removeProperty('min-width'));
      t.style.removeProperty('width');
      return { rotulo: cab[0].getAttribute('aria-label'), numero: Math.round(real[0]), suyo: Math.round(suyo[0]),
               justa: natural > t.closest('.marco-tabla').clientWidth + 1,
               apretadas: cab.filter((c, i) => real[i] < suyo[i] - 1).map((c) => c.firstChild?.textContent.trim() || c.textContent.trim()) };
    });
  const SALAS = [
    ['Gestor', 'Verificación', ['verificacion', 'comunicacion#participantes', 'comunicacion#anfitrion']],
    ['Anfitrión', 'Votación', ['permisos']],
    ['Propietario', null, ['permisos']],
    ['Técnico', null, ['espacios']],
    ['Participante', 'Clasificación', ['auditoria#participantes', 'auditoria#contribuciones', 'auditoria#comparaciones', 'auditoria#referentes', 'auditoria#administracion']],
  ];
  const ANCHURAS = [768, 1024], cuentas = Object.fromEntries(ANCHURAS.map((a) => [a, { tablas: 0, justas: 0, globos: 0 }]));
  for (const [rol, fase, rutas] of SALAS) {
    const page = await ir(rol, fase);
    for (const anchura of ANCHURAS) {
      const van = cuentas[anchura];
      await alAncho(page, anchura, 1000);
      for (const ruta of rutas) {
        await page.goto(URL + '/#/' + ruta); await quieto(page);
        const medidas = await page.evaluate(MEDIR);
        for (const m of medidas) {
          van.tablas++;
          if (!m.justa) continue;
          van.justas++;
          ok(m.numero <= m.suyo + 1,
             `a ${anchura} px, en #/${ruta} (${rol}), la tabla anda justa de sitio (aprietan ${m.apretadas.join(', ')}), y la columna «${m.rotulo}» va a lo que lleva: mide ${m.numero} px, y lo suyo son ${m.suyo}`);
        }
        if (ruta.startsWith('auditoria')) continue;
        const rotulos = page.locator('main table thead tr > th.pista:first-child');
        for (let i = 0; i < await rotulos.count(); i++) {
          const th = rotulos.nth(i);
          if (!(await th.isVisible())) continue;
          // Si no sale, lo dice `visto`.
          await pasarPorElRotulo(page, th);
          const g = await th.evaluate(GLOBO);
          van.globos++;
          ok(g.visto && g.cubre && g.justo && g.sobraIzq >= g.aire - 1 && g.sobraDer >= g.aire - 1,
             `  en #/${ruta}, el globo de «${g.rotulo}» dice «${g.pista}» entero y cubre el centro del rótulo, ${g.cabria ? 'centrado' : `corrido ${Math.round(g.corrido)} px`}, con ${Math.round(g.sobraIzq)} px a la izquierda y ${Math.round(g.sobraDer)} a la derecha`);
        }
      }
    }
    await page.close();
  }
  for (const [anchura, { tablas, justas, globos }] of Object.entries(cuentas)) {
    ok(tablas >= 12 && justas > 0 && globos >= 6,
       `a ${anchura} px, ${justas} de las ${tablas} tablas con número andan justas de sitio, y se sacaron ${globos} globos de su rótulo`);
  }
}

await fin();
