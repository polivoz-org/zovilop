// Lo que la ayuda y las pantallas cuentan es lo que el servicio hace.
//
// Una explicación es otro sitio donde está la regla, y puede desviarse sin que
// nada falle. Cada afirmación se contrasta llamando al servicio.
//
// Lo mismo con lo que una pantalla repite de otra: la portada dice qué es con la
// frase de la descripción de la página, y las cifras de su comicio de ejemplo
// son las de su cuenta.
import { URL, abrirNavegador, enCifras, quieto, asentado, dosFotogramas, transicionesAcabadas, hasta, svc, volverAEntrar, ventana, svcCon, comp } from './comun.mjs';
import { MOMENTOS_DEL_EJEMPLO, PERSONAS_DEL_EJEMPLO, clasificacionDelEjemplo, votosDelEjemplo } from '../src/components/comicio-de-ejemplo.ts';
import { fechaDelLimite, fechaLegible } from '../src/services/calendario.ts';
import { DIAS_DE_OLVIDO, ESPERA_DEL_VOTO_EN_LETRA, ESPERA_FIRMA_MS, ESPERA_VOTO_MS, contribucionesParaRatio } from '../src/services/reglas.ts';
import { DISENO_DE_POLIVOZ } from '../src/components/ui/direcciones.ts';

const { ok, nuevaSesion, ir, enLaSala, fin } = await abrirNavegador({ width: 1400, height: 1200 });

// Las respuestas van plegadas: se abren una a una, y se acumula lo que se lee.
const centroDeAyuda = async (page) => {
  await page.goto(URL + '/#/ayuda'); await quieto(page);
  const n = await page.locator('main button svg').count();
  let t = await page.locator('main').innerText();
  for (let i = 0; i < n; i++) {
    await page.locator('main button').nth(i).click();
    await asentado(page, 120);
    t += '\n' + await page.locator('main').innerText();
  }
  return t.replace(/\s+/g, ' ');
};

const enMain = async (page) => (await page.locator('main').innerText()).replace(/\s+/g, ' ');
const frase = (t, re) => (t.match(re) ?? ['(nada)'])[0];

// Las cifras de la guía, con su nombre en singular cuando valen uno.
const posibles = (n) => n === 1 ? 'A quien firma le queda 1 pareja posible' : `A quien firma le quedan ${n} parejas posibles`;
const veces = (n) => n === 1 ? 'una vez' : `hasta ${n} veces`;

const comoParticipante = (sala) => ir('Participante', 'Votación', sala);

// Las demás contribuciones se retiran: quedan las primeras `n` vigentes.
const quedanVigentes = (page, n) => svcCon(page, (s, n) => {
  let vivas = 0;
  s.enComicio(s.comicioActivo(), _c => ({ ..._c, contribuciones: _c.contribuciones.map(p => p.estado === 'vigente' && vivas++ < n ? p : { id: p.id, firmada: p.firmada, estado: 'retirada' }) }));
  return s.contribucionesVivas();
}, n);

console.log('\n— La contribución propia no entra en el sorteo, y la ayuda lo dice —');
{
  const page = await comoParticipante();

  // Primero la regla en el servicio: con cada autor en la sesión, se leen sus
  // derivadas, sin recalcular la fórmula, y se le sortean pares como los sortea
  // la sala (`sacarPar`, que no escribe en el libro).
  const d = await svc(page, (s) => {
    const vivas = s._contribucionesNumeradas().filter(p => !p.retirada);
    const previo = s.miNombre();
    const C = (n) => n < 2 ? 0 : n * (n - 1) / 2;
    const porAutor = [];
    for (const p of vivas) {
      s._sesion.update(z => ({ ...z, nombre: p.firmante }));
      porAutor.push({
        autor: p.firmante,
        juzgables: s.contribucionesJuzgables(),
        capacidad: C(s.contribucionesJuzgables()),   // lo que alcanza a juzgar
        techo: s.limiteEfectivo(),                    // lo que se le permite
        // ¿Le sale la suya en lo que de verdad se le sortea?
        ...(() => {
          let servidos = 0, conLaSuya = 0;
          for (let i = 0; i < 40; i++) {
            const par = s.sacarPar(Math.random);
            if (!par) continue;
            servidos++;
            if (par.some(x => x.firmante === p.firmante)) conLaSuya++;
          }
          return { servidos, conLaSuya };
        })()
      });
    }
    // Alguien que no firmó nada, para contrastar.
    const noAutor = 'Juan Bonito Bueno';
    s._sesion.update(z => ({ ...z, nombre: noAutor }));
    const sinFirmar = { juzgables: s.contribucionesJuzgables(), capacidad: C(s.contribucionesJuzgables()), techo: s.limiteEfectivo() };
    s._sesion.update(z => ({ ...z, nombre: previo }));
    return { N: vivas.length, porAutor, sinFirmar, noAutor };
  });

  const servidos = d.porAutor.reduce((n, a) => n + a.servidos, 0);
  ok(d.porAutor.every(a => a.servidos > 0) && d.porAutor.every(a => a.conLaSuya === 0),
     `a ningún autor se le propone su propia contribución: ${servidos} pares sorteados a ${d.porAutor.length} autores, `
     + `ninguno con la suya${d.porAutor.some(a => a.conLaSuya) ? ` (con ella: ${d.porAutor.filter(a => a.conLaSuya).map(a => a.autor).join(', ')})` : ''}`);
  ok(d.porAutor.every(a => a.juzgables === d.N - 1),
     `cada autor juzga ${d.N - 1} contribuciones de las ${d.N} vivas: una menos, la suya`);
  ok(d.sinFirmar.juzgables === d.N, `y quien no firmó las juzga las ${d.N}`);

  const cAutor = d.porAutor[0].capacidad, cNo = d.sinFirmar.capacidad;
  ok(cNo > cAutor,
     `el reparto de quien firma es menor: ${cAutor} duelos frente a ${cNo}, ${cNo - cAutor} de diferencia`);
  ok(d.porAutor.every(a => a.techo === d.sinFirmar.techo),
     `pero el techo de votos es común: ${d.sinFirmar.techo} para todos, firmen o no`);

  const t = await centroDeAyuda(page);
  ok(/causa propia/i.test(t), 'el Centro de ayuda aborda la cuestión');
  // Otra respuesta dice «Un mismo duelo no se te repite nunca»; aquí ha de
  // hablarse de la contribución propia.
  ok(/tu contribución queda fuera del sorteo/i.test(t), 'y dice que la propia queda fuera del sorteo');
  ok(new RegExp(`${posibles(cAutor)} en lugar de ${cNo}`, 'i').test(t),
     `y da la cifra que el servicio calcula: ${cAutor} en lugar de ${cNo}`);
  ok(new RegExp(`todos votáis ${veces(d.sinFirmar.techo)}, hayáis firmado o no`, 'i').test(t),
     `y dice que el techo es común: ${d.sinFirmar.techo} para todos`);
  await page.close();
}

console.log('\n— Antes de que se congele la lista, la Ayuda da la regla, y no un cero —');
// Las cifras de la guía solo valen con la lista congelada: antes, la lista está
// vacía o adelantaría cuántas se han firmado. Hasta entonces se da la regla, con
// la ratio del comicio, y el ejemplo de siete de los manuales. Con la lista
// congelada y sin techo, la guía dice, como la sala, que nadie vota.
{
  const C = (n) => n < 2 ? 0 : n * (n - 1) / 2;
  const EJEMPLO = `entre siete, en dos de cada siete. Con siete, a quien firma le quedarían ${C(6)} parejas posibles en lugar de ${C(7)}, y ninguna en causa propia.`;
  const CEROS = /\b0 veces\b|dos de cada 0\b|en lugar de 0\b|Con 0 contribuciones|le quedan 0\b/;
  for (const fase of ['Registro', 'Publicación']) {
    const page = await ir('Participante', fase);
    const d = await svc(page, (s) => ({ vivas: s.comicio(s.comicioActivo()).contribuciones.length, lista: s.listaCongelada(), ratio: s.config().votosPorParticipante }));
    d.para = contribucionesParaRatio(d.ratio);
    const t = await centroDeAyuda(page);
    ok(!d.lista, `en ${fase} la lista aún no se ha congelado, con ${d.vivas} firmadas`);
    ok(!CEROS.test(t), `la Ayuda no cuenta con ceros: «${frase(t, CEROS)}»`);
    ok(t.includes(`Con una ratio de ${d.ratio}, todos votaréis hasta ${d.ratio} veces, hayáis firmado o no, si al abrirse la Votación compiten al menos ${d.para} contribuciones; con menos, el techo baja para todos a la vez.`),
       `y da la regla, hasta ${d.ratio} votos si compiten al menos ${d.para}: «${frase(t, /Con (\d+ contribuciones|una ratio)[^.]*\./)}»`);
    ok(t.includes(EJEMPLO), `y el ejemplo de siete: «${frase(t, /entre [^,]+, en dos de cada[^.]*\.[^.]*\./)}»`);
    if (d.vivas) {
      ok(!new RegExp(`Con ${d.vivas} contribuciones|entre ${d.vivas},|En este comicio caben?\\b`).test(t),
         `sin adelantar cuántas se han firmado (${d.vivas}), ni con los duelos que cabrían hoy`);
    }
    await page.close();
  }
  {
    const page = await comoParticipante();
    const d = { vivas: await quedanVigentes(page, 2), techo: await svc(page, (s) => s.limiteEfectivo()) };
    const t = await centroDeAyuda(page);
    ok(d.vivas === 2 && d.techo === 0, `en la Votación, con ${d.vivas} vigentes, el techo es ${d.techo}`);
    ok(t.includes('Con 2 contribuciones vigentes, a quien firmó no le queda ninguna pareja que juzgar, así que nadie vota, haya firmado o no.'),
       `la Ayuda dice, como la sala, que nadie vota: «${frase(t, /Con \d+ contribuciones[^.]*\./)}»`);
    ok(!CEROS.test(t) && t.includes(EJEMPLO), `sin ceros, y con el ejemplo de siete: «${frase(t, CEROS)}»`);
    await page.close();
  }
}

console.log('\n— No hay abstención: ni en la sala, ni en la ayuda —');
{
  const page = await enLaSala();
  const mandos = await page.locator('app-votacion button').evaluateAll((bs) => bs.map((b) => (b.getAttribute('aria-label') ?? b.textContent).replace(/\s+/g, ' ').trim()));
  ok(mandos.length >= 2 && !mandos.some((m) => /pasa|salt|absten|empat|declin/i.test(m)),
     `con una pareja delante, la sala no ofrece pasar ni abstenerse: ${mandos.map((m) => `«${m.slice(0, 40)}»`).join(', ')}`);

  const t = await centroDeAyuda(page);
  ok(/no puedo empatar ni abstenerme|no hay empates ni abstenciones/i.test(t),
     'y la ayuda explica por qué la elección es forzosa');
  await page.close();
}

console.log('\n— Lo que la ayuda promete que el Técnico NO alcanza, el servicio lo niega —');
{
  // Lo que la ayuda dice que el soporte no puede hacer se le pide al servicio
  // con la sesión del Técnico, y ha de negarse.
  const page = await ir('Técnico');

  const t = await centroDeAyuda(page);
  ok(/No publicas, ni votas, ni cotejas altas, ni cambias la configuración/i.test(t),
     'la ayuda enumera los cuatro límites del Técnico, y se los dice a él');
  ok(/ni alcanzas las contribuciones sin publicar, los votos en curso/i.test(t),
     'y que no alcanza las contribuciones ni los votos mientras no se publican, no que nunca los lea');

  const d = await svc(page, (s) => {
    // A una persona real: con la cadena vacía, el código saldría vacío por el
    // nombre y no por el rol. Del censo de dentro: sin visita, el servicio no le
    // sirve el de ninguna casa.
    const alguien = s.censoDeLaCasaDe('1').map(u => u.nombre).find(n => n !== s.miNombre());
    const intenta = () => {
      const antes = s.comicio('1').config.votosPorParticipante;
      return {
        codigo: s.emitirCodigo(alguien),
        cotejo: [s.cotejarVinculo(alguien, 'Inventado'), s.rechazarAlta(alguien, 'porque sí')],
        // El motivo ata esto al rol: de todos los que puede dar, solo «sin
        // alcance» habla del puesto de quien lo pide.
        motivo: s.motivoSinCodigo(alguien),
        config: s.configurarComicio({ votosPorParticipante: 99 }),
        intacta: s.comicio('1').config.votosPorParticipante === antes,
        servicio: s.configurarServicio({ precioMaxPorUsuario: 99 })
      };
    };
    // Sin visita no está en ninguna casa; de visita en la de esa persona, tampoco
    // alcanza nada de eso.
    const sinVisita = intenta();
    const entra = s.visitarComicio('1', 'Revisión de soporte') === 'ok';
    return { rol: s.miRol(), aQuien: alguien, sinVisita, entra, deVisita: intenta() };
  });
  ok(d.rol === 'Técnico', 'con la sesión del Técnico puesta');
  ok(!!d.aQuien && d.entra, `y con alguien real a quien cotejarle la identidad (${d.aQuien}), en una casa que visita`);
  for (const [cuando, r] of [['sin visita', d.sinVisita], ['de visita en su casa', d.deVisita]]) {
    ok(r.codigo === '' && r.cotejo.every((x) => x === 'sin-alcance'),
       `${cuando}, no coteja altas: emitirCodigo('${d.aQuien}') devuelve vacío, y cotejarVinculo() y rechazarAlta(), «${r.cotejo.join('» y «')}»`);
    ok(r.motivo === 'sin-alcance',
       `  y por el motivo que toca (falta de alcance), no por el estado de la cuenta ni por el nombre: «${r.motivo}»`);
    ok(r.config === 'sin-alcance' && r.intacta,
       `  no cambia la configuración del comicio: configurarComicio() devuelve «${r.config}», y sigue donde estaba`);
    ok(r.servicio === 'sin-rol', `  ni la del servicio: configurarServicio() devuelve «${r.servicio}»`);
  }

  // Lo publicado, sí: el servicio le sirve las contribuciones y el libro al
  // cerrarse la votación, como a cualquiera de la casa, y la ayuda solo le
  // niega los que aún no se publican.
  const lee = await svc(page, (s) => {
    const mira = (id) => {
      const entra = s.visitarComicio(id, 'Revisión de soporte') === 'ok';
      return { entra, fase: s.fase(), contribuciones: s.contribuciones().length, libro: s.libroComparaciones().filas };
    };
    return { votando: mira('1'), concluido: mira('4') };
  });
  ok(lee.votando.entra && lee.votando.fase === 'Votación' && lee.votando.contribuciones === 0 && lee.votando.libro === 0,
     `de visita en un comicio en ${lee.votando.fase}, no le sirve contribuciones ni votos: ${lee.votando.contribuciones} y ${lee.votando.libro}`);
  ok(lee.concluido.entra && lee.concluido.fase === 'Clasificación' && lee.concluido.contribuciones > 0 && lee.concluido.libro > 0,
     `y de visita en uno concluido, sí: ${lee.concluido.contribuciones} contribuciones y ${lee.concluido.libro} filas del libro`);
  await page.close();
}

console.log('\n— La calculadora de la Metodología calcula con la regla —');
{
  const page = await comoParticipante('/#/metodologia');
  const resultado = () => page.locator('[data-resultado]').innerText();
  // Tras cada pulsación se espera al repintado: el texto se lee del DOM.
  const mas = async (lado) => { await page.getByRole('button', { name: `Un voto más ${lado}` }).click(); await quieto(page); };
  const menos = async (lado) => { await page.getByRole('button', { name: `Un voto menos ${lado}` }).click(); await quieto(page); };
  ok(/= 2,00\./.test(await resultado()), `parte de 3 a favor y 1 en contra, 2,00: «${await resultado()}»`);
  // Y dice qué es esa cifra: lo que pesa en cada extracción, frente a una sin
  // votos; sin más, se leería como otra puntuación.
  ok(/En cada extracción del sorteo, pesa 2,00 veces lo que una contribución sin votos\./.test(await resultado()),
     '  y la frase dice que es su peso en cada extracción del sorteo');
  for (let i = 0; i < 3; i++) await menos('a favor');
  await menos('en contra');
  ok(/\(0 \+ 1\) \/ \(0 \+ 1\) = 1,00\./.test(await resultado()) && /pesa lo mismo que una contribución sin votos/.test(await resultado()),
     `sin votos, 1,00: pesa lo mismo que una recién llegada: «${await resultado()}»`);
  ok(await page.getByRole('button', { name: 'Un voto menos a favor' }).getAttribute('aria-disabled') === 'true', 'y no baja de cero');
  // Con el teclado, como se pulsa un botón «aria-disabled»: el ratón de
  // Playwright se niega a pulsarlo, como quien lo ve apagado.
  await page.getByRole('button', { name: 'Un voto menos a favor' }).focus(); await page.keyboard.press('Enter'); await quieto(page);
  ok(await page.locator('[data-contador="favor"]').textContent() === '0', 'ni pulsándolo otra vez');
  for (let i = 0; i < 3; i++) await mas('en contra');
  ok(/= 0,25\./.test(await resultado()) && /pesa 0,25 veces lo que/.test(await resultado()),
     'con tres en contra, 0,25, la misma cifra que la tabla de arriba');
  // Las dos barras comparten escala: la de una sin votos mide lo que pesa
  // frente a esta. Como crecen con una transición, se miden quietas: con el
  // voto pintado y la transición acabada.
  const proporcion = async () => {
    await dosFotogramas(page); await transicionesAcabadas(page);
    const [esta, sinVotos] = await page.evaluate(() =>
      [...document.querySelectorAll('[data-calculadora] [data-proporcion] > span')].map((b) => b.getBoundingClientRect().width));
    return sinVotos / esta;
  };
  for (let i = 0; i < 10; i++) await mas('a favor');
  for (let i = 0; i < 2; i++) await menos('en contra');
  const cincoYMedio = await page.locator('[data-contador="favor"]').textContent();
  const conCincoYMedio = await proporcion();
  ok(/= 5,50\./.test(await resultado()) && Math.abs(conCincoYMedio - 1 / 5.5) < 0.02,
     `con 5,50, la barra de una sin votos mide el ${Math.round(conCincoYMedio * 100)} % de la suya: comparten escala`);
  // Mantener pulsado repite: de diez a favor a treinta sin veinte pulsaciones,
  // y al soltar se para.
  const boton = page.getByRole('button', { name: 'Un voto más a favor' });
  const caja = await boton.boundingBox();
  await page.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 2);
  await page.mouse.down();
  await page.waitForFunction(() => Number(document.querySelector('[data-contador="favor"]')?.textContent) >= 30, null, { timeout: 5000 }).catch(() => {});
  await page.mouse.up(); await quieto(page);
  const alSoltar = Number(await page.locator('[data-contador="favor"]').textContent());
  await ventana(page, 400, 'que, soltado el «+», el contador no siga subiendo');
  const quieta = Number(await page.locator('[data-contador="favor"]').textContent());
  ok(cincoYMedio === '10' && alSoltar >= 30 && quieta === alSoltar,
     `mantener pulsado el «+» repite: de ${cincoYMedio} a ${alSoltar} sin soltar, y al soltar se para (${quieta})`);
  // El tope de arriba, como el de abajo, también con el teclado: el «+»
  // apagado no suma.
  await comp(page, (c) => c.favor.set(50), 'app-metodologia'); await quieto(page);
  const tope = page.getByRole('button', { name: 'Un voto más a favor' });
  await tope.focus(); await page.keyboard.press('Enter'); await quieto(page);
  ok(await page.locator('[data-contador="favor"]').textContent() === '50' && await tope.getAttribute('aria-disabled') === 'true'
     && /\(50 \+ 1\) \/ \(1 \+ 1\)/.test(await resultado()),
     `con 50 a favor, el «+» apagado no suma ni con el teclado: «${(await resultado()).split('.')[0]}»`);

  // La documentación enlazada desde la ayuda cuenta lo que hace el producto
  // (la propia fuera del sorteo, la elección forzosa) y la actualización por
  // bloques, que retrasa los primeros votos coordinados.
  console.log('\n— La «Metodología algorítmica» describe el producto, no solo el PDF —');
  const t = (await page.locator('main').innerText()).replace(/\s+/g, ' ');

  ok(/su propia contribución, que se retira del sorteo de quien la firmó, ni dos veces la misma pareja/i.test(t), 'dice que la propia se retira del sorteo, y que ninguna pareja se repite');
  ok(new RegExp(`se destapan a la vez a los ${ESPERA_DEL_VOTO_EN_LETRA}, y vota con ellas a la vista`, 'i').test(t),
     `que las firmas se destapan antes de votar: «${t.match(/[^.]*destapan[^.]*\./)?.[0].trim() ?? '—'}»`);
  ok(/No hay empate ni abstención/i.test(t), 'y que no hay empate ni abstención');
  ok(/no se recalculan con cada voto, sino al cerrarse cada bloque/i.test(t),
     'explica la actualización por bloques, que retrasa los primeros votos coordinados');
  ok(/del bloque en curso aún no pesan/i.test(t), 'y que el bloque en curso aún no pesa');

  // Con el equivalente corriente, el mismo que la ayuda: «me gusta», y no
  // «likes», un extranjerismo que el lector de pantalla leería como si fuera
  // castellano.
  const meGusta = (t.match(/«me gusta»/g) || []).length;
  ok(meGusta >= 2 && !/\blikes\b/i.test(t), `y dice «me gusta» (${meGusta} veces), como la ayuda, y ningún «likes»`);

  // El plazo del olvido programado, como el de un derecho del decálogo, no
  // como valor configurable.
  ok(new RegExp(`${DIAS_DE_OLVIDO} días naturales`).test(t), `da los ${DIAS_DE_OLVIDO} días, que son los del servicio`);
  ok(!/por defecto/i.test(t), 'y no como un valor por defecto');
  ok(/olvido programado entre los diez derechos/i.test(t), 'sino como el derecho del decálogo que es');
  ok(/dejan de publicarse/i.test(t), 'y dice qué ocurre al vencer: dejan de publicarse');

  // Los casos del suavizado, rehechos con la fórmula escrita aparte: la tabla usa
  // la función que ordena la clasificación, y el oráculo no importa lo que juzga.
  const casos = await page.locator('main figure[data-suavizado] tbody tr').evaluateAll(trs =>
    trs.map(tr => [...tr.querySelectorAll('td')].map(td => td.textContent.trim())));
  const dos = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const malos = casos.filter(([f, c, , pts]) => pts !== dos.format((Number(f) + 1) / (Number(c) + 1)));
  ok(casos.length >= 3 && !malos.length,
     malos.length ? `casos del suavizado que no cuadran: ${malos.map(m => m.join('/')).join('; ')}`
                  : `los ${casos.length} casos del suavizado cuadran con (a favor + 1) / (en contra + 1)`);
  const leyenda = await page.locator('main figure[data-suavizado] figcaption').innerText();
  ok(casos.some(([f, c, crudo]) => crudo === 'infinito' && Number(f) > 0 && Number(c) === 0) && /infinito/.test(leyenda),
     'y enseñan el caso que el «+1» existe para evitar: un voto a favor y ninguno en contra');
  await page.close();
}

console.log('\n— La sala de votación avisa de lo que cuesta votar, y de lo que no —');
// El aviso de la sala de votación, lo último antes de votar con el nombre
// delante: el coste, que nadie ve el voto hasta el cierre y que no hay manera de
// pasar ni de corregirlo.
{
  const page = await enLaSala();
  const t = (await page.locator('main').innerText()).replace(/\s+/g, ' ');

  ok(/Tu voto es público/i.test(t), 'dice que el voto es público');
  ok(/a tu nombre/i.test(t), 'y que queda a nombre de quien lo emite');
  ok(/se publicará al cerrarse la votación\. Mientras votas, nadie ve tus votos/i.test(t),
    'dice también que se publicará al cerrarse la votación, y que antes nadie lo ve');
  ok(/no hay empate ni manera de saltarse una pareja, y un voto confirmado no se corrige/i.test(t),
    'y que no hay empate, ni manera de saltarse una pareja, ni de corregir un voto confirmado');

  // Las firmas no se destapan al elegir lado: las destapa el reloj, las dos a
  // la vez, al vencer la espera del duelo (lo comprueban `secreto`, en la sala,
  // y `cerrojos`, en el servicio). Contarlo de otro modo promete una vía que no
  // existe y esconde la única que hay: esperar.
  console.log('\n— El antifaz lo levanta el reloj, y la ayuda no cuenta otra cosa —');
  const ayuda = await centroDeAyuda(page);
  ok(/firmas/i.test(ayuda), 'el Centro de ayuda aborda el antifaz');
  ok(!/hasta que eliges|al elegir|mientras eliges|de la que has elegido/i.test(ayuda),
     'y no lo ata al clic («hasta que eliges», «mientras eliges», «al elegir»)');
  ok(/espera del duelo|treinta segundos/i.test(ayuda),
     'sino a la espera del duelo, que es lo que de verdad lo levanta');

  // Cuánto duran las dos esperas del servicio, la del voto y la de la firma: una
  // espera que la ayuda no menciona parece una avería. Las cifras se buscan en
  // palabras, como las escribe una explicación.
  const segundos = enCifras((ayuda.match(/([a-zá-úñ]+(?: y [a-zá-úñ]+)?) segundos/) || [])[1] || '');
  ok(segundos === ESPERA_VOTO_MS / 1000,
     `y dice cuánto espera un duelo: los ${ESPERA_VOTO_MS / 1000} segundos que el servicio niega (dice ${segundos})`);
  const minutos = enCifras((ayuda.match(/([a-zá-úñ]+(?: y [a-zá-úñ]+)?) minutos/) || [])[1] || '');
  ok(minutos === ESPERA_FIRMA_MS / 60000,
     `y cuánto espera la sala de publicación: ${ESPERA_FIRMA_MS / 60000} minutos (dice ${minutos})`);
  await page.close();
}

console.log('\n— Y donde el antifaz se promete, se promete bien —');
// Las tarjetas «Marco de garantías» del Propietario y del Anfitrión, donde se
// promete el antifaz, también lo atan a la espera, y las dos dicen lo mismo.
{
  const promesa = async (rol, fase, ruta) => {
    const page = await ir(rol, fase, '/#/' + ruta);
    // El rótulo y el párrafo están en hermanos: se lee el padre, la fila entera.
    const titulo = page.locator('main h3, main h4').filter({ hasText: /^Firmas difuminadas/i }).first();
    ok(await titulo.count() === 1, `${rol}: su pantalla trae la fila del antifaz`);
    const fila = (await titulo.locator('xpath=..').innerText()).replace(/\s+/g, ' ');
    // El marco entero, fila a fila, para compararlo con el de la otra.
    const marco = (await page.locator('app-marco-garantias li').allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim());
    await page.close();
    marcos[rol] = marco;
    return fila;
  };

  const marcos = {};
  const filas = {
    Propietario: await promesa('Propietario', null, 'servicio'),
    'Anfitrión': await promesa('Anfitrión', 'Registro', 'espacio')
  };

  for (const [rol, fila] of Object.entries(filas)) {
    ok(!/hasta votar|al elegir|nunca antes|hasta que eli/i.test(fila),
       `${rol}: no promete un antifaz que se levanta con el clic — «${fila.slice(0, 60)}…»`);
    ok(/espera/i.test(fila), `${rol}: lo ata a la espera`);
    ok(/las dos|a la vez/i.test(fila) && /elegido lado o no|elija|aunque no/i.test(fila),
       `${rol}: y dice que se destapan las dos, se elija lado o no`);
  }

  ok(filas.Propietario === filas['Anfitrión'],
     'y las dos pantallas prometen exactamente lo mismo, palabra por palabra');

  // No solo el antifaz: el marco entero es el mismo en las dos pantallas.
  const titulos = (m) => (m || []).map(f => f.split(' ').slice(0, 2).join(' '));
  ok(marcos.Propietario?.length >= 5 && marcos.Propietario.length === marcos['Anfitrión']?.length,
     `las dos pantallas traen las mismas garantías: ${marcos.Propietario?.length} y ${marcos['Anfitrión']?.length}`);
  ok(JSON.stringify(marcos.Propietario) === JSON.stringify(marcos['Anfitrión']),
     `y en el mismo orden, con las mismas palabras y el mismo valor: ${titulos(marcos.Propietario).join(' · ')}`);

  // La portada, lo primero que se lee, tampoco ata el destape a la elección.
  // Lo dicen el pie de su duelo, que nombra el reloj antes de que se elija, y
  // el renglón de debajo, que cambia con él: se leen antes de elegir, con el
  // reloj en marcha y destapadas, sin lo que guarda su sitio sin verse.
  const page = await nuevaSesion({ reloj: true });
  await page.goto(URL); await quieto(page);
  const delDuelo = () => page.evaluate(() => {
    let texto = '';
    for (const pieza of document.querySelectorAll('[aria-labelledby="el-gesto"] :is([data-pie-del-duelo], [data-renglon-del-duelo])')) {
      const paso = document.createTreeWalker(pieza, NodeFilter.SHOW_TEXT);
      for (let n = paso.nextNode(); n; n = paso.nextNode()) {
        if (n.parentElement.checkVisibility({ visibilityProperty: true }) && !n.parentElement.closest('.sr-only')) texto += n.data;
      }
      texto += ' ';
    }
    return texto.replace(/\s+/g, ' ').trim();
  });
  const antes = await delDuelo();
  await page.locator('main [data-texto-del-voto]').first().click(); await asentado(page, 300);
  const enMarcha = await delDuelo();
  await page.clock.runFor(5000); await hasta(page, () => !document.querySelector('main [data-duelo] [data-tapada]'));
  const destapadas = await delDuelo();
  ok(/sin sus firmas/.test(antes) && [antes, enMarcha, destapadas].every((t) => !/aparece después|al elegir|cuando eliges/i.test(t)),
     `la portada no hace de tu elección el destape, ni antes de elegir ni después: «${antes}»`);
  ok(/reloj|espera/i.test(antes), 'y nombra desde el principio lo que de verdad lo levanta');
  ok(/se destapan dentro de \d+\s+segundos/.test(enMarcha) && /cambiar de lado/.test(enMarcha) && /El reloj ha destapado las dos a la vez/.test(destapadas),
     `  que destapa las dos a la vez, y deja cambiar de lado mientras tanto: «${enMarcha}», y después, «${destapadas.replace(/^.*?(El reloj[^.;]*).*$/, '$1')}»`);
  await page.close();
}

console.log('\n— La portada dice qué es con las palabras de su descripción, y cuenta lo que siembra el servicio —');
// La definición de su cabecera es también la descripción de la página, la del
// manifiesto web y la que enseña un enlace compartido (Open Graph): copias de
// una frase, que no pueden separarse. Y su cierre cuenta las casas y los
// comicios que siembra el servicio. Los roles los presenta el acceso, y
// `acceso` mira que el cierre lleve a él.
{
  const page = await nuevaSesion();
  await page.goto(URL + '/#/'); await quieto(page);
  // Lo que siembra una sesión nueva, antes de que nada lo cambie: las casas,
  // los comicios y la fase en que está cada uno.
  const sembrado = await svc(page, (s) => ({
    casas: Object.values(s._casas()).length, comicios: Object.values(s._comicios()).length,
    fases: [...new Set(Object.values(s._comicios()).map((c) => s.faseDe(c.id)))],
    textos: Object.values(s._comicios()).flatMap((c) => c.contribuciones.map((p) => p.texto))
  }));
  const d = await page.evaluate(async () => {
    const llano = (t) => (t ?? '').replace(/\s+/g, ' ').trim();
    const manifiesto = await (await fetch(document.querySelector('link[rel="manifest"]').href)).json();
    return {
      definicion: llano(document.querySelector('main [data-definicion]')?.textContent),
      descripcion: llano(document.querySelector('meta[name="description"]')?.getAttribute('content')),
      manifiesto: llano(manifiesto.description),
      compartida: llano(document.querySelector('meta[property="og:description"]')?.getAttribute('content')),
      tituloCompartido: llano(document.querySelector('meta[property="og:title"]')?.getAttribute('content')),
      nombre: llano(manifiesto.name),
      cierre: [...document.querySelectorAll('[data-cierre] p')].map((p) => llano(p.textContent)).find((t) => /organizaciones ficticias/.test(t)) ?? '',
      dedicatoria: [...document.querySelectorAll('[data-cierre] p')].map((p) => llano(p.textContent)).find((t) => /dedicada al dominio público/.test(t)) ?? '',
      // El comicio de ejemplo de «El calendario manda»: el nombre de su lista
      // y las fases que pinta.
      calendario: {
        nombre: document.querySelector('[aria-labelledby="calendario-manda"] ol')?.getAttribute('aria-label') ?? '',
        fases: [...document.querySelectorAll('[aria-labelledby="calendario-manda"] ol [data-hito]')].map((h) => llano(h.textContent)),
        ultima: llano(document.querySelector('[aria-labelledby="calendario-manda"] ol > li:last-child [data-hito] + span')?.textContent)
      }
    };
  });
  ok(d.definicion.length > 50 && d.definicion === d.descripcion && d.definicion === d.manifiesto && d.definicion === d.compartida,
     `la portada dice qué es con las palabras de la descripción de la página, de la del manifiesto web y de la del enlace compartido: «${d.definicion}»`
     + (d.definicion !== d.descripcion ? `; la página dice «${d.descripcion}»` : '')
     + (d.definicion !== d.manifiesto ? `; el manifiesto web, «${d.manifiesto}»` : '')
     + (d.definicion !== d.compartida ? `; el enlace compartido, «${d.compartida}»` : ''));
  ok(d.tituloCompartido.length > 0 && d.tituloCompartido === d.nombre,
     `  y el enlace compartido lleva el nombre del manifiesto web: «${d.tituloCompartido}»` + (d.tituloCompartido !== d.nombre ? `, que dice «${d.nombre}»` : ''));

  // La portada y el manifiesto citan el diseño, letra a letra: su dedicatoria
  // al dominio público y la frase con que cierra. Van copiadas aquí, porque el
  // diseño no está en el repositorio, y se miran en la pantalla, con el punto
  // fuera de las comillas, como pide la norma.
  const DEDICATORIA_DEL_DISENO = 'Obra dedicada al dominio público, con la renuncia irrevocable del autor a todos sus derechos de autor a nivel mundial, '
    + 'incluyendo los derechos conexos y afines. Usted es libre de usar, copiar, modificar, distribuir e interpretar la obra, incluso con fines comerciales, '
    + 'sin necesidad de pedir permiso';
  ok(d.dedicatoria.startsWith(`«${DEDICATORIA_DEL_DISENO}». `), `la portada cita la dedicatoria del diseño, letra a letra: ${d.dedicatoria || 'no la lleva'}`);
  const CIERRE_DEL_DISENO = '…la máxima variedad de opiniones y de juicios superará con certeza la representatividad que cualquier líder carismático '
    + 'pueda ofrecer, en su individualidad';
  await page.goto(URL + '/#/manifiesto'); await quieto(page);
  const conclusion = await page.evaluate(() => (document.querySelector('main blockquote')?.textContent ?? '').replace(/\s+/g, ' ').trim());
  ok(conclusion === `«${CIERRE_DEL_DISENO}».`,
     `el manifiesto cierra con la frase con que cierra el diseño, letra a letra: ${conclusion}`);
  // Que es la frase con que cierra el diseño, y no una conclusión propia: la
  // da con su fuente, debajo.
  const fuente = await page.evaluate(() => {
    const f = document.querySelector('main blockquote + [data-fuente-de-la-conclusion]');
    if (!f?.checkVisibility()) return { dice: '', lleva: '' };
    // Lo que se ve, sin lo que solo se oye.
    const visto = f.cloneNode(true); visto.querySelectorAll('.sr-only').forEach((x) => x.remove());
    return { dice: visto.textContent.replace(/\u2060/g, '').replace(/\s+/g, ' ').trim(), lleva: f.querySelector('a')?.href ?? '' };
  });
  ok(/^Así cierra el diseño de Polivoz \(Apéndice J\)\.$/.test(fuente.dice) && fuente.lleva === DISENO_DE_POLIVOZ,
     `  y la atribuye al diseño, debajo de la cita, con su enlace: «${fuente.dice}» (${fuente.lleva || 'sin enlace'})`);

  // «Cuatro organizaciones ficticias y seis comicios»: en letra, y con las
  // cifras de la siembra.
  const cuenta = d.cierre.match(/^([a-zá-úñ]+) organizaciones ficticias y ([a-zá-úñ]+) comicios/i);
  const casas = enCifras(cuenta?.[1] ?? ''), comicios = enCifras(cuenta?.[2] ?? '');
  ok(!!cuenta && casas === sembrado.casas && comicios === sembrado.comicios,
     `y su cierre cuenta lo que siembra el servicio: ${cuenta ? `«${cuenta[1]}» organizaciones y «${cuenta[2]}» comicios` : `no lo cuenta («${d.cierre}»)`}, `
     + `y la sesión nueva trae ${sembrado.casas} y ${sembrado.comicios}`);

  // «Las cinco fases de un comicio de ejemplo» y «con las cinco fases abiertas
  // a la vez»: la lista del calendario pinta las que dice su nombre, y la
  // siembra tiene algún comicio en cada una.
  const pintadas = d.calendario.fases;
  const enLaLista = enCifras((d.calendario.nombre.match(/^Las ([a-zá-úñ]+) fases/) ?? [])[1] ?? '');
  ok(pintadas.length > 0 && enLaLista === pintadas.length,
     `y el calendario de ejemplo pinta las fases que dice su nombre: «${d.calendario.nombre}», y pinta ${pintadas.length} (${pintadas.join(', ')})`);
  // El censo sale una semana antes, al abrirse la Votación: la última nota
  // no puede decir que todo se publica al cierre.
  ok(/^Al cierre\./.test(d.calendario.ultima) && !/\btodo\b/i.test(d.calendario.ultima),
     `  y la última no dice que todo se publique al cierre: «${d.calendario.ultima}»`);
  const abiertas = d.cierre.match(/con las ([a-zá-úñ]+) fases abiertas a la vez/);
  const sinComicio = pintadas.filter((f) => !sembrado.fases.includes(f));
  ok(!!abiertas && enCifras(abiertas[1]) === pintadas.length && sinComicio.length === 0,
     `y su cierre dice que la siembra las tiene abiertas a la vez: ${abiertas ? `«${abiertas[1]}»` : `no lo dice («${d.cierre}»)`}, `
     + `y la sesión nueva trae comicios en ${sembrado.fases.join(', ')}` + (sinComicio.length ? `; sin comicio: ${sinComicio.join(', ')}` : ''));

  // «Quién te lee» enseña por dentro un comicio de ejemplo: sus contribuciones,
  // de más a menos puntuación, y en cuántos duelos ha salido cada una, en tres
  // momentos. Nada va escrito a mano: sale de la cuenta de
  // `comicio-de-ejemplo.ts`, que `diseno` recuenta voto a voto. Aquí se mira que
  // la portada pinte esa cuenta: las filas, sus barras y lo que dice la frase de
  // cada momento.
  console.log('\n— Y las cifras de su comicio de ejemplo son las de su cuenta —');
  const votos = votosDelEjemplo();
  await page.goto(URL + '/#/'); await quieto(page);
  const pintado = () => page.evaluate(() => {
    const figura = document.querySelector('[aria-labelledby="quien-te-lee"] [data-ejemplo]');
    const llano = (t) => (t ?? '').replace(/\s+/g, ' ').trim();
    // Lo que se ve de cada fila, sin lo que solo se oye.
    const visto = (e) => { const c = e.cloneNode(true); c.querySelectorAll('.sr-only').forEach((x) => x.remove()); return llano(c.textContent); };
    return {
      elegido: llano(figura.querySelector('input[type="radio"]:checked')?.closest('label')?.textContent),
      filas: [...figura.querySelectorAll('ol > li')].map((li) => {
        const [ficha, carril, cifra] = li.children;
        return { numero: Number(visto(ficha)), duelos: Number(visto(cifra)),
                 ancho: carril.firstElementChild.getBoundingClientRect().width / carril.getBoundingClientRect().width, oido: llano(li.textContent) };
      }),
      frase: llano(figura.querySelector('[data-frase-del-ejemplo]')?.textContent)
    };
  });
  const ROTULOS = ['Al empezar', 'A mitad', 'Al cierre'];
  // El tope de las barras, el mismo en los tres momentos: la que más sale al
  // cierre.
  const tope = Math.max(...clasificacionDelEjemplo(votos).map((f) => f.duelos));
  const abierta = await pintado();
  ok(abierta.elegido === ROTULOS.at(-1) && abierta.filas.length === PERSONAS_DEL_EJEMPLO,
     `la figura abre por «${abierta.elegido}», con las ${abierta.filas.length} contribuciones del ejemplo`);
  for (const [i, rotulo] of ROTULOS.entries()) {
    await page.locator('[data-ejemplo] label', { hasText: rotulo }).click();
    await hasta(page, (r) => document.querySelector('[data-ejemplo] input:checked')?.closest('label')?.textContent.trim() === r, rotulo);
    await transicionesAcabadas(page);
    const p = await pintado();
    const cuenta = clasificacionDelEjemplo(votos, MOMENTOS_DEL_EJEMPLO[i]);
    ok(JSON.stringify(p.filas.map((f) => [f.numero, f.duelos])) === JSON.stringify(cuenta.map((f) => [f.numero, f.duelos])),
       `«${rotulo}», con ${MOMENTOS_DEL_EJEMPLO[i]} votos: las filas son las de la cuenta, de más a menos puntuación (${p.filas.map((f) => `${f.numero}: ${f.duelos}`).join(', ')})`);
    ok(p.filas.every((f) => Math.abs(f.ancho - f.duelos / tope) < 0.01),
       '  cada barra mide sus duelos, a la escala de la que más sale al cierre');
    ok(p.filas.every((f) => f.oido === `Contribución ${f.numero}: ${f.duelos} ${f.duelos === 1 ? 'duelo' : 'duelos'}`),
       `  y cada fila se oye con su número y sus duelos («${p.filas[0].oido}»)`);
    // La frase: los votos del momento y las dos cifras que nombra, que al
    // empezar son la mayor y la menor, y después, las de la primera fila y la
    // última. «Ninguno», si es cero.
    const cifra = (t) => t === 'ninguno' ? 0 : Number(t);
    const dicho = p.frase.match(i === 0
      ? /^Con los primeros (\d+) votos, aún manda el azar: la que más ha salido lleva (\d+) duelos?, y la que menos, (\d+|ninguno)\.$/
      : /^Con (?:los )?(\d+) votos, la primera ha salido en (\d+) duelos?, y la última, en (\d+|ninguno)[.:]/);
    const duelos = p.filas.map((f) => f.duelos);
    const [una, otra] = i === 0 ? [Math.max(...duelos), Math.min(...duelos)] : [duelos[0], duelos.at(-1)];
    ok(!!dicho && Number(dicho[1]) === MOMENTOS_DEL_EJEMPLO[i] && cifra(dicho[2]) === una && cifra(dicho[3]) === otra,
       `  y su frase dice esas cifras: «${p.frase}»`);
    // Lo que afirma además cada una, mientras sea cierto: al cierre, que
    // ninguna ha dejado de leerse.
    if (i === ROTULOS.length - 1) ok(/ninguna ha dejado de leerse/.test(p.frase) && Math.min(...duelos) > 0,
       `  y al cierre es cierto que ninguna ha dejado de leerse: la que menos, en ${Math.min(...duelos)} duelos`);
  }

  // Un solo ejemplo: las dos del duelo de muestra son dos de sus
  // contribuciones, y la fila del libro, uno de sus votos sobre esa pareja,
  // con el ID de su emparejamiento (dos anotaciones por voto, el
  // emparejamiento y el voto). Antes de jugar, el primero, tal como quedó; al
  // elegir, el segundo, con lo que se elige y la marca «Tú».
  const delDuelo = () => page.evaluate(() => {
    const fila = document.querySelector('app-tabla-comparaciones tbody tr');
    const fichas = (clase) => [...fila.querySelectorAll(`[data-ficha="${clase}"]`)].map((f) => Number(f.textContent.trim()));
    return {
      numeros: [...document.querySelectorAll('main [data-duelo] [data-numero] [data-ficha]')].map((f) => Number(f.textContent.trim())),
      fila: { id: fichas('orden')[0], par: fichas('contribucion'), votante: fichas('persona')[0], propia: /Tú/.test(fila.textContent),
              gana: Number([...fila.querySelectorAll('span')].map((x) => x.textContent.trim().match(/^gana (\d+)$/)?.[1]).find(Boolean)) }
    };
  });
  const como = (f) => `ID ${f.id}, ${f.par.join(' vs. ')}, gana ${f.gana}, votante ${f.votante}${f.propia ? ', «Tú»' : ''}`;
  const antes = await delDuelo();
  const enElEjemplo = antes.numeros.every((n) => Number.isInteger(n) && n >= 1 && n <= PERSONAS_DEL_EJEMPLO);
  ok(antes.numeros.length === 2 && enElEjemplo, `las dos del duelo de muestra, la ${antes.numeros.join(' y la ')}, son contribuciones del ejemplo`);
  // Y sus textos son solo suyos: si uno estuviera en un comicio sembrado, allí
  // lo firmaría otra persona.
  const suyos = (await page.locator('main [data-texto-del-voto]').allTextContents()).map((t) => t.trim());
  const repetidos = suyos.filter((t) => sembrado.textos.includes(t));
  ok(suyos.length === 2 && repetidos.length === 0,
     `  y ninguno de sus dos textos está en un comicio sembrado${repetidos.length ? `: ${repetidos.join(' · ')}` : ''}`);
  const sobreEllas = votos.map((v, k) => ({ ...v, id: 2 * k + 1 })).filter((v) => antes.numeros.every((n) => v.par.includes(n)));
  const [ajeno, propio] = sobreEllas;
  ok(sobreEllas.length >= 2 && antes.fila.id === ajeno.id && antes.fila.par.join() === ajeno.par.join() && antes.fila.gana === ajeno.gana
     && antes.fila.votante === ajeno.votante && !antes.fila.propia,
     `y la fila del libro, antes de jugar, es el primer voto del ejemplo sobre esa pareja, tal como quedó (${como(antes.fila)})`);
  await page.locator('main [data-texto-del-voto]').first().click();
  await hasta(page, () => /Tú/.test(document.querySelector('app-tabla-comparaciones tbody tr')?.textContent ?? ''));
  const despues = await delDuelo();
  ok(!!propio && despues.fila.id === propio.id && despues.fila.votante === propio.votante && despues.fila.par.join() === antes.numeros.join()
     && despues.fila.gana === antes.numeros[0] && despues.fila.propia,
     `  y al elegir la primera, el segundo, con lo que se elige y la marca «Tú» (${como(despues.fila)})`);
  await page.close();
}

console.log('\n— Ninguna pantalla promete lo que el servicio niega —');
// Ni nombrar Técnicos desde el Inicio del Anfitrión, ni relevarse a sí mismo
// desde el perfil, ni publicar la contribución el día en que cierra la sala.
{
  const page = await ir('Anfitrión', 'Publicación');

  const alcance = await svc(page, (s) => s.rolesAsignables());
  const panel = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(!alcance.includes('Técnico'), `el Anfitrión no alcanza el rol de Técnico (${alcance.join(', ')})`);
  ok(!/[Nn]ombra[^.]*Técnico/.test(panel), 'y su Inicio no le ofrece nombrar Técnicos');
  ok(/Nombra Gestores/.test(panel), 'le ofrece lo que sí alcanza');

  // El perfil: nadie se releva a sí mismo, porque `nombrar` mira también su
  // rol actual, y ninguno de los cuatro está en su propio alcance.
  await page.evaluate(() => { location.hash = '#/mi-perfil'; }); await asentado(page, 1400);
  const puedeSolo = await svc(page, (s) => s.rolesAsignables().includes(s.miRol()));
  const perfil = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(puedeSolo === false, 'un Anfitrión no puede asignarse a sí mismo otro rol');
  ok(await page.locator('main a[href="#/permisos"]').count() === 0, 'y su perfil no lo manda a Permisos a relevarse');
  ok(/nadie se releva a sí mismo/.test(perfil), 'le dice que ha de relevarlo otro');
  await page.close();
}

{
  const page = await ir('Participante', 'Publicación');
  await page.evaluate(() => { location.hash = '#/publicar'; }); await asentado(page, 1400);

  const f = await svc(page, (s) => ({ calendario: s.calendario(), sale: s.resultadosPublicos(), fase: s.fase() }));
  const dmy = (frontera) => fechaLegible(fechaDelLimite(f.calendario, frontera));
  [f.cierre, f.publica] = [dmy('finPublicacion'), dmy('finVotacion')];
  ok(f.fase === 'Publicación' && f.sale === false,
     'en Publicación las contribuciones aún no salen: se publican en Clasificación');
  ok(f.cierre !== f.publica, `y las dos fechas son distintas: cierra el ${f.cierre}, publica el ${f.publica}`);

  // Con su hora: la sala cierra a las 12:00, no al acabar el día, y «puedes
  // retirarla hasta el 23» leído la mañana del 23 promete una tarde que no hay.
  const sala = await comp(page, (c) => ({ cierre: c.fechaCierre(), publica: c.fechaPublicacion() }), 'app-publicacion');
  ok(sala.cierre.startsWith(f.cierre + ' a las 12:00'), `el acuse da como último momento para retirarla el ${sala.cierre}`);
  ok(sala.publica.startsWith(f.publica + ' a las 12:00'), `y como momento de publicación el ${sala.publica}, no el del cierre`);
  await page.close();
}

console.log('\n— Los Inicios cuentan lo que dicen contar —');
// Las cifras de encabezado que se cuentan en la plantilla:
//
//   · el Técnico cuenta comicios, y no los llama casas;
//   · la Dirección cuenta personas, menos que las filas del censo (una por
//     persona y casa), que son menos que los asientos que se facturan;
//   · y el Gestor puede emitir códigos en plena Publicación: coteja en todas
//     las fases, y con el censo ya fijado, para los comicios siguientes.
{
  const page = await ir('Técnico');
  const d = await svc(page, (s) => ({ comicios: s.comiciosDelServicio().length, casas: Object.values(s._casas()).length }));
  const t = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(d.comicios !== d.casas, `hay ${d.comicios} comicios en ${d.casas} casas, que es lo que hace visible el error`);
  ok(!new RegExp(`${d.comicios} casas`).test(t), `su Inicio no llama casas a los ${d.comicios} comicios`);
  ok(new RegExp(`${d.comicios} comicios`).test(t), 'los cuenta por su nombre');
  await page.close();
}

{
  const page = await ir('Propietario');
  const d = await svc(page, (s) => {
    const e = s.estadoServicio();
    const filas = s.censoDelServicio();
    return { asientos: e.detalle.reduce((n, l) => n + l.usuarios, 0), personas: e.personas, censo: filas.length,
             distintas: new Set(filas.map(f => f.nombre)).size };
  });
  const t = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(d.personas === d.distintas,
     `las personas del servicio se cuentan una vez: ${d.personas}`);
  ok(d.censo > d.personas,
     `y las filas del censo son más, ${d.censo}, porque llevan una por persona y casa`);
  ok(d.asientos > d.censo,
     `y los asientos que se facturan más aún, ${d.asientos}, porque quien está en dos comicios de su casa paga en los dos`);
  ok(t.includes(`${d.personas} personas registradas`), 'el encabezado da las personas');
  ok(!t.includes(`${d.asientos} personas registradas`), 'y no los asientos llamándolos personas');
  // Permisos lista las filas, una por persona y casa: son cuentas, como en
  // Verificación. Llamadas personas, serían más que las del Inicio.
  await page.goto(URL + '/#/permisos'); await quieto(page);
  const recuento = (await page.locator('#buscar-permisos-resultado').innerText()).replace(/\s+/g, ' ').trim();
  ok(recuento === `Se ven ${d.censo} de ${d.censo} cuentas del servicio.`,
     `y Permisos llama cuentas a sus ${d.censo} filas, no personas: «${recuento}»`);
  await page.close();
}

{
  const page = await ir('Gestor', 'Publicación');
  const d = await svc(page, (s) => {
    const pendiente = s.censoDeLaCasa().find(u => u.cuenta.estado === 'PENDIENTE');
    return {
      fase: s.fase(),
      fijado: !!s.comicio(s.comicioActivo()).congelacion,
      // El servicio, preguntado de verdad: null significa que cabe emitirlo.
      motivo: s.motivoSinCodigo(pendiente ? pendiente.nombre : 'nadie')
    };
  });
  ok(d.fase === 'Publicación' && d.fijado === false,
     'abierta la Publicación, el censo del comicio aún no está fijado');
  ok(d.motivo === null,
     `y el servicio deja emitir el código de quien sigue en la cola (${d.motivo ?? 'cabe emitir'})`);
  await page.close();
}

console.log('\n— Con una sola, en singular —');
// Una cifra que puede valer uno se escribe en singular cuando lo vale. El caso
// solo sale en un comicio pequeño, que la DEMO no siembra, y aquí se provoca:
// un voto por participante, pocas contribuciones vigentes, un servicio con un
// solo comicio y una clasificación con una sola contribución y una sola cuenta,
// que votó. Cada página leída pasa además por la criba del final, que busca el
// plural pegado a un 1 en todo lo demás que enseña.
{
  const leidas = [];
  const MARCO_DE_UNO = (s) => s._marco.update(m => ({ ...m, votosMin: 1 }));
  const UN_VOTO = (s) => {
    s._marco.update(m => ({ ...m, votosMin: 1 }));
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, config: { ..._c.config, votosPorParticipante: 1 }, congelacion: _c.congelacion && { ..._c.congelacion, ratio: 1 } }));
  };
  // Lo que se lee y lo que se oye: los nombres accesibles también cuentan.
  const leer = async (page) => {
    const t = await enMain(page);
    const nombres = await page.locator('main').evaluate((m) =>
      [...m.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')).join(' · '));
    leidas.push(t + ' · ' + nombres);
    return t;
  };

  {
    const page = await ir('Participante', 'Publicación');
    await svc(page, UN_VOTO);
    await page.goto(URL + '/#/panel'); await quieto(page);
    const t = await leer(page);
    ok(t.includes('Emitirás un voto público, comparando dos contribuciones.'),
       `el Inicio anuncia un voto, no «hasta 1 votos públicos»: «${frase(t, /Emitirás[^.]*\./)}»`);
    await page.close();
  }

  {
    const page = await comoParticipante();
    await svc(page, UN_VOTO);
    const d = await svc(page, (s, atrasar) => {
      s.activarConCodigo(s.estadoDeLaCuenta(s.miNombre()).codigo ?? '');
      const par = s.proponerComparacion();
      if (par) { atrasar(s); s.votar(par[0].id, par[1].id); }
      return { emitidos: s.actividadPropia().votosDados, techo: s.limiteEfectivo(), id: s.numeroEnElCenso({ nombre: s.miNombre() }) };
    });
    await page.goto(URL + '/#/votar'); await quieto(page);
    const t = await leer(page);
    ok(d.emitidos === 1 && d.techo === 1,
       `con un voto por participante se emite uno y el techo se agota (${d.emitidos} de ${d.techo})`);
    ok(t.includes('Ya has emitido tu voto') && t.includes('Ese día tu voto saldrá en el libro de Comparaciones y podrás comprobar que está.'),
       `la sala da las gracias por un voto, sin «tus votos, uno a uno»: «${frase(t, /Ese día[^.]*\./)}»`);
    ok(t.includes('Es el único que el comicio admite por participante.'),
       `y dice que es el único, no «los 1»: «${frase(t, /(Son los|Es el único)[^.]*\./)}»`);

    // Cerrada la votación, en el censo su cifra enlaza a su único voto, y el
    // enlace se oye empezando por lo que se ve.
    await page.getByRole('button', { name: /hasta que cambie la fase$/ }).click();
    await asentado(page, 800);
    await page.goto(URL + '/#/auditoria#participantes'); await quieto(page);
    await leer(page);
    const fila = page.locator('app-participantes tbody tr').filter({ has: page.locator(`td span:text-is("${d.id}")`) }).first();
    const enlace = await fila.locator('a[data-votos]').getAttribute('aria-label').catch(() => null);
    ok(enlace === `1: ver en el libro de Comparaciones el voto del ${d.id}`,
       `con un voto, la cifra del censo se oye «1: ver … el voto del ${d.id}»: «${enlace}»`);
    await page.goto(URL + '/#/panel'); await quieto(page);
    await leer(page);
    const suInicio = (await page.locator('main').textContent()).replace(/\s+/g, ' ');
    ok(suInicio.includes('Tu voto está en el libro de Comparaciones, con tu número del censo.') && suInicio.includes('Así compruebas que está.'),
       `y el Inicio habla de un voto, sin «cada uno de tus votos»: «${frase(suInicio, /[^.]*está en el libro de Comparaciones[^.]*\./)}»`);
    await page.close();
  }

  {
    const page = await comoParticipante();
    const vivas = await quedanVigentes(page, 3);
    const d = await svc(page, (s) => ({ mias: s.comparacionesPosibles(), techo: s.limiteEfectivo() }));
    const t = await centroDeAyuda(page);
    leidas.push(t);
    ok(vivas === 3 && d.mias === 1 && d.techo === 1,
       `con ${vivas} contribuciones vigentes, a quien firma le queda ${d.mias} pareja y el techo es ${d.techo}`);
    ok(t.includes('todos votáis una vez, hayáis firmado o no'),
       `la Ayuda dice «una vez», no «1 veces»: «${frase(t, /todos votáis[^,]*,/)}»`);
    ok(t.includes(`${posibles(1)} en lugar de 3`),
       `y «le queda 1 pareja posible»: «${frase(t, /A quien firma le queda[^,]*,/)}»`);
      await page.close();
  }

  // El repertorio de la Coral, llevado a su Votación: compiten tres, y a quien
  // firmó una le queda una sola pareja.
  {
    const page = await ir('Anfitrión', 'Publicación');
    await page.getByRole('button', { name: /hasta que cambie la fase$/ }).click(); await asentado(page, 800);
    await page.goto(URL + '/#/votar'); await quieto(page);
    await page.getByRole('button', { name: '¿Por qué esta pareja?' }).click(); await asentado(page, 300);
    const t = await leer(page);
    ok(t.includes('existe una sola pareja, y no se te repite, tampoco en el otro orden.'),
       `la sala dice de la única pareja que no se repite: «${frase(t, /Con ellas[^.]*\./)}»`);
    await page.close();
  }

  {
    const page = await ir('Anfitrión', 'Registro');
    await svc(page, MARCO_DE_UNO);
    await page.goto(URL + '/#/espacio'); await quieto(page);
    await page.locator('#votos-por-participante').fill('1'); await asentado(page, 300);
    const para = contribucionesParaRatio(1);
    const t = await leer(page);
    ok(t.includes(`Para un voto harán falta ${para} contribuciones.`),
       `la configuración avisa de que para un voto harán falta ${para} contribuciones: «${frase(t, /Para [^.]* harán falta [^.]*\./)}»`);
    await page.close();
  }

  // Servido un duelo y sin votarlo, el dispositivo guarda una sola fila.
  {
    const page = await comoParticipante();
    await svc(page, (s) => { s.activarConCodigo(s.estadoDeLaCuenta(s.miNombre()).codigo ?? ''); s.proponerComparacion(); });
    await page.goto(URL + '/#/auditoria#comparaciones'); await quieto(page);
    await page.getByRole('button', { name: 'Tus comprobantes' }).click(); await asentado(page, 300);
    const t = await leer(page);
    ok(/1 fila que vio este dispositivo[^.]*\. Su eslabón va en el fichero que te descargas\. Esto dice:/.test(t),
       `un solo justificante no habla de «cada una»: «${frase(t, /\d+ filas? que vio este dispositivo[^:]*:/)}»`);
    await page.close();
  }

  // Y las cifras de cinco o más dígitos, con sus millares, como las escribe
  // `unidad`: el marco no tiene techo, y en el campo cabe cualquier cifra. Las
  // de cuatro, sin punto.
  {
    const page = await ir('Anfitrión', 'Registro');
    await svc(page, (s) => s._marco.update(m => ({ ...m, votosMax: 20000, caracteresMin: 1000, caracteresMax: 50000 })));
    await page.goto(URL + '/#/espacio'); await quieto(page);
    await page.locator('#votos-por-participante').fill('12345'); await asentado(page, 300);
    const para = contribucionesParaRatio(12345);
    const t = await leer(page);
    const esperada = `Para 12.345 votos harán falta ${new Intl.NumberFormat('es-ES').format(para)} contribuciones.`;
    ok(t.includes(esperada) && t.includes('Admite de 10 a 20.000.') && t.includes('Admite de 1000 a 50.000.'),
       `la configuración separa los millares desde las cinco cifras: «${frase(t, /Para [\d.]+ votos harán falta [^.]*(?:\.\d+[^.]*)*\./)}», «${frase(t, /Admite de \d+ a [\d.]+?\.(?!\d)/)}»`);
    await page.close();
  }

  {
    const page = await ir('Anfitrión', 'Publicación');
    await svc(page, MARCO_DE_UNO);
    await page.goto(URL + '/#/espacio'); await quieto(page);
    await page.locator('#votos-por-participante').fill('1'); await asentado(page, 300);
    const d = { vivas: await svc(page, (s) => s.contribucionesVivas()), para: contribucionesParaRatio(1) };
    let t = await leer(page);
    ok(d.vivas >= d.para && t.includes(`Alcanzable: ${d.vivas} contribuciones bastan para un voto.`),
       `con ${d.vivas} vigentes, bastan para un voto: «${frase(t, /Alcanzable:[^.]*\./)}»`);
    const quedan = await quedanVigentes(page, d.para - 1);
    await asentado(page, 300);
    t = await leer(page);
    ok(t.includes(`Hoy nadie podría votar: hay ${quedan} contribuciones y un voto exige ${d.para}.`),
       `y con ${quedan} ya no, sin contar con ceros: «${frase(t, /Hoy [^.]* podría votar[^.]*\./)}»`);
    await page.close();
  }

  // El Técnico se queda con un solo comicio, el primero del Ateneo, que está
  // en orden; luego lo ve la Dirección, en la misma DEMO.
  const SOLO_EL_PRIMERO = (s) => {
    s._comicios.update(t => ({ '1': t['1'] }));
    return { total: s.comiciosDelServicio().length, con: s.comiciosConIncidencias() };
  };
  {
    const page = await ir('Técnico');
    const d = await svc(page, SOLO_EL_PRIMERO);
    ok(d.total === 1 && d.con === 0, `el servicio se queda con ${d.total} comicio, con ${d.con} incidencias`);
    await page.goto(URL + '/#/panel-tecnico'); await quieto(page);
    let t = await leer(page);
    ok(t.includes('1 comicio · 1 en orden'),
       `la chapa de «Las casas» cuenta «1 comicio»: «${frase(t, /\d+ comicios? · \d+ en orden/)}»`);
    ok(t.includes('El único comicio desplegado está en orden.'),
       `y la frase habla del único: «${frase(t, /(Los \d+ comicios|El único comicio) desplegados? est[aá]n? en orden/)}»`);
    ok(t.includes('Verlo y desplegar una casa nueva'),
       `y el enlace no dice «Ver los 1»: «${frase(t, /Ver\S* [^.]{0,12}y desplegar una casa nueva/)}»`);
    await page.goto(URL + '/#/espacios'); await quieto(page);
    t = await leer(page);
    ok(t.includes('1 comicio · 1 en orden'), `Espacios lo cuenta igual: «${frase(t, /\d+ comicios? · \d+ en orden/)}»`);
    await volverAEntrar(page, 'Propietario');
    await page.goto(URL + '/#/panel-propietario'); await quieto(page);
    t = await leer(page);
    ok(t.includes('El único comicio está en orden.'),
       `y la Dirección lee «el único comicio está en orden»: «${frase(t, /(El único comicio|Los \d+ comicios) est[aá]n? en orden\.|[^.]*tienen? incidencias\./)}»`);
    // Concluido el único, no queda nada que estimar.
    await svc(page, (s) => s.viajarDias(28)); await quieto(page);
    t = await leer(page);
    ok(t.includes('1 comicio concluido') && t.includes('ningún comicio abierto') && !/abiertos?, una estimación/.test(t),
       `y, concluido, su cuenta no estima ninguno: «${frase(t, /(ningún|\d+) comicios? abiertos?(, una estimación)?/)}»`);
    await page.close();
  }

  // La Dirección deja sin Gestor la casa del comicio activo, y es lo único que
  // pide atención; luego lo ve el Técnico.
  {
    const page = await ir('Propietario');
    const d = await svc(page, (s) => {
      const id = '1', casa = s.casaDelComicio(id);
      const relevados = s.censoDeLaCasaDe(casa)
        .filter(u => s.cuentasDe(casa)[u.nombre]?.rol === 'Gestor')
        .filter(u => s.nombrar(casa, u.nombre, 'Participante') === 'ok').length;
      s._comicios.update(t => ({ [id]: t[id] }));
      return { relevados, total: s.comiciosDelServicio().length, con: s.comiciosConIncidencias() };
    });
    ok(d.relevados > 0 && d.total === 1 && d.con === 1,
       `sin sus ${d.relevados} Gestor(es), el único comicio pide atención (${d.con} de ${d.total})`);
    await page.goto(URL + '/#/panel-propietario'); await quieto(page);
    let t = await leer(page);
    ok(t.includes('El único comicio tiene incidencias.'),
       `la Dirección no lee «1 de 1 tiene»: «${frase(t, /[^.]*tienen? incidencias\./)}»`);
    await volverAEntrar(page, 'Técnico');
    await page.goto(URL + '/#/panel-tecnico'); await quieto(page);
    t = await leer(page);
    ok(t.includes('Atiende este comicio') && t.includes('1 comicio · 0 en orden'),
       `y el Técnico, «Atiende este comicio»: «${frase(t, /(Atiende|Nada)[^·]*· \d+ en orden/)}»`);
    await page.close();
  }

  // La clasificación de un comicio en el que las demás se retiraron. Y la
  // cabecera de su documento, de donde la sala saca la participación, la de una
  // casa con una sola cuenta con voto, la de quien votó primero.
  {
    const page = await ir('Participante', 'Clasificación');
    const vigentes = await quedanVigentes(page, 1);
    const vistas = await svc(page, (s) => {
      const sellado = s.sellado.bind(s), de = sellado('referentes'), votante = /Gana \d+","(\d+)"/.exec(sellado('comparaciones').csv)[1];
      const deUna = { ...de, csv: de.csv.replace(/(por su número del censo: )[\d, ]+/, (_, antes) => antes + votante) };
      s.sellado = (documento) => documento === 'referentes' ? deUna : sellado(documento);
      return s.clasificacion()[0].vistas;
    });
    await page.goto(URL + '/#/auditoria#referentes'); await quieto(page);
    const t = await leer(page);
    ok(vigentes === 1, `queda ${vigentes} contribución vigente`);
    ok(t.includes('Participación: 1 de 1 cuenta con voto ha votado'),
       `la participación cuenta «1 cuenta con voto»: «${frase(t, /Participación:[^,]*/)}»`);
    const recibidas = `${vistas} ${vistas === 1 ? 'visualización' : 'visualizaciones'}`;
    ok(t.includes(`La única contribución ha recibido ${recibidas}.`),
       `el índice habla de la única, sin «al menos»: «${frase(t, /\S+ \S+ contribuci[^.]*recibido[^.]*\./)}»`);
    ok(t.includes('se lee sobre la única vigente, la misma que esta tabla publica.'),
       `y no la opone al cuarto que no se recorta: «${frase(t, /se lee sobre[^.]*\./)}»`);
    ok(!t.includes('El diseño lo define como la visibilidad mínima'),
       'y no da aparte el mínimo del diseño, que con una sola es su misma cifra');
    await page.close();
  }

  // La criba: ningún plural pegado a un 1 en lo demás que enseñan esas páginas.
  const PLURAL_CON_UNO = /(?<![\d,.])1 (votos|comicios|veces|cuentas|contribuciones|emparejamientos|parejas|comparaciones|personas)\b|\b(los|las) 1(?![\d,.:])/gi;
  const pegados = [...new Set(leidas.flatMap(t => t.match(PLURAL_CON_UNO) ?? []))];
  ok(leidas.length >= 10 && pegados.length === 0,
     pegados.length ? `quedan plurales pegados a un 1: ${pegados.map(p => `«${p}»`).join(', ')}`
                    : `ninguna de las ${leidas.length} lecturas pega un plural a un 1`);
}

await fin();
