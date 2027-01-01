// Los destinos de la navegación de abajo se reparten la barra a partes
// iguales, y cada uno se pulsa en toda su parte.
//
// En el teléfono y en la tableta, los destinos del rol van en la navegación de
// abajo. Cada uno es una casilla, y las casillas se reparten la barra: a partes
// iguales mientras quepan los rótulos y, si alguno no cabe en la suya, esa
// mide lo que pide y las demás se reparten el resto (styles.css). Así lo de
// cada destino, icono y rótulo, va en el centro de su parte, y los destinos, a
// un mismo paso. Si se repartiera el hueco alrededor de cada rótulo, el paso
// dependería de los rótulos: a 768 px, de «Publicar» a «Votar» habría 112 px, y
// de «Transparencia» a «Comunicación», 150.
//
// Aquí se mide la barra de los cinco roles a once tamaños, de pie y tumbados,
// y con la letra grande, muy grande y la del navegador a 24 px, que la obligan
// a apretarse. Las casillas cubren la fila, crecen igual salvo la que no cabe,
// llevan lo suyo en el centro, se pulsan en cualquier punto y llevan a lo
// largo la raya del destino en curso. La cuenta del buzón no toca el rótulo.
//
// Y se pulsa de verdad en el borde de una casilla. Primero, el detector se
// prueba con casos puestos a propósito.
import { entrar, abrirNavegador, quieto, svc, transicionesAcabadas, letraDelNavegador, dosFotogramas, letraDeLaCasa } from './comun.mjs';

const { ok, nuevaSesion, ir, fin } = await abrirNavegador({ width: 768, height: 1024 });

// La raya deja a cada lado de su casilla 0,375rem: 6 px con la letra de
// fábrica, y más con la grande.
const AIRE = 0.375;

// La barra medida en la página. De cada casilla: dónde está, lo que mide sin
// crecer (`flex: none`, solo para medir), lo que se pulsa en nueve puntos de
// ella, lo suyo (icono y rótulo a la vista), la raya si es la del destino en
// curso y la cuenta del buzón si la lleva. Y de la fila entera, lo que se
// pulsa cada 2 px, arriba, en medio y abajo: entre una casilla y otra no ha de
// quedar nada que no pulse un destino.
const MEDIR = () => {
  const ul = document.querySelector('.navegacion-inferior');
  if (!ul) return null;
  const caja = (r) => ({ izq: r.left, der: r.right, arriba: r.top, abajo: r.bottom });
  const e = getComputedStyle(ul), r = ul.getBoundingClientRect();
  const lis = [...ul.children];
  const minimos = lis.map((li) => {
    const antes = li.getAttribute('style');
    li.style.setProperty('flex', 'none', 'important');
    const ancho = li.getBoundingClientRect().width;
    if (antes === null) li.removeAttribute('style'); else li.setAttribute('style', antes);
    return ancho;
  });
  const casillas = lis.map((li, n) => {
    const c = li.getBoundingClientRect();
    const enlace = li.querySelector(':scope > .destino-inferior');
    const rotulo = enlace.querySelector('.destino-rotulo');
    const icono = enlace.querySelector('.destino-icono').getBoundingClientRect(), ro = rotulo.getBoundingClientRect();
    const visto = ro.width > 1;
    const muertos = [];
    for (const x of [c.left + 1.5, (c.left + c.right) / 2, c.right - 1.5]) {
      for (const y of [c.top + 1.5, (c.top + c.bottom) / 2, c.bottom - 1.5]) {
        const t = document.elementFromPoint(x, y);
        if (!t || t.closest('.destino-inferior') !== enlace) muertos.push(`${Math.round(x - c.left)},${Math.round(y - c.top)}`);
      }
    }
    let raya = null;
    if (enlace.matches('[aria-current="page"], [data-actual]')) {
      const p = getComputedStyle(enlace, '::before'), en = enlace.getBoundingClientRect();
      raya = { izq: en.left + parseFloat(p.left), der: en.right - parseFloat(p.right) };
    }
    const ins = li.querySelector('[data-insignia-nuevos]');
    const cuenta = ins ? { insignia: caja(ins.getBoundingClientRect()), sobre: caja(enlace.querySelector('.destino-icono svg').getBoundingClientRect()),
                           rotulo: visto ? caja(ro) : null } : null;
    return { nombre: (rotulo.textContent || '').trim(), ...caja(c), ancho: c.width, minimo: minimos[n],
             enlace: caja(enlace.getBoundingClientRect()),
             grupo: { izq: visto ? Math.min(icono.left, ro.left) : icono.left, der: visto ? Math.max(icono.right, ro.right) : icono.right },
             muertos, raya, cuenta };
  });
  const fila = { izq: r.left + parseFloat(e.paddingLeft), der: r.right - parseFloat(e.paddingRight) };
  const barrido = { puntos: 0, muertos: [] };
  for (let x = fila.izq + 1; x < fila.der - 1; x += 2) {
    for (const y of [r.top + 2, (r.top + r.bottom) / 2, r.bottom - 2]) {
      barrido.puntos++;
      if (!document.elementFromPoint(x, y)?.closest('.destino-inferior')) barrido.muertos.push(Math.round(x - fila.izq));
    }
  }
  return { reparto: ul.dataset.reparto, fila, barrido, casillas,
           baja: matchMedia('(height < 30rem)').matches, rem: parseFloat(getComputedStyle(document.documentElement).fontSize) };
};

const r1 = (x) => Math.round(x * 10) / 10;
// Lo que se exige de una barra medida: cada propiedad, con lo que la incumple.
const juzgar = (m) => {
  const cs = m.casillas, n = cs.length, sitio = m.fila.der - m.fila.izq;
  const malo = {};
  const apunta = (clave, que) => (malo[clave] ||= []).push(que);
  // Sin franjas: de borde a borde de la fila, cada casilla donde acaba la otra.
  const bordes = [m.fila.izq, ...cs.slice(0, -1).map((c) => c.der)];
  cs.forEach((c, i) => { if (Math.abs(c.izq - bordes[i]) > 0.5) apunta('franjas', `${r1(c.izq - bordes[i])} px antes de «${c.nombre}»`); });
  if (Math.abs(m.fila.der - cs[n - 1].der) > 0.5) apunta('franjas', `${r1(m.fila.der - cs[n - 1].der)} px tras «${cs[n - 1].nombre}»`);
  // A partes iguales: las que crecen, iguales entre sí y no más que las que
  // no crecen; y si lo de todas cabe en una parte igual, todas iguales.
  const crecen = cs.filter((c) => c.ancho > c.minimo + 0.5), quietas = cs.filter((c) => c.ancho <= c.minimo + 0.5);
  if (crecen.length && Math.max(...crecen.map((c) => c.ancho)) - Math.min(...crecen.map((c) => c.ancho)) > 1) {
    apunta('partes', `crecen a ${crecen.map((c) => `${r1(c.ancho)} («${c.nombre}»)`).join(', ')}`);
  }
  for (const q of quietas) {
    if (crecen.some((c) => c.ancho > q.ancho + 0.5)) apunta('partes', `«${q.nombre}» no crece de sus ${r1(q.ancho)} px y otras sí`);
  }
  if (Math.max(...cs.map((c) => c.minimo)) <= sitio / n + 0.5 && Math.max(...cs.map((c) => c.ancho)) - Math.min(...cs.map((c) => c.ancho)) > 1) {
    apunta('partes', `cabe todo en partes de ${r1(sitio / n)} px y miden ${cs.map((c) => r1(c.ancho)).join(', ')}`);
  }
  // Lo suyo, en el centro de su casilla.
  for (const c of cs) {
    const desvio = (c.grupo.izq + c.grupo.der) / 2 - (c.izq + c.der) / 2;
    if (Math.abs(desvio) > 1) apunta('centro', `«${c.nombre}» a ${r1(desvio)} px del centro`);
  }
  // Pulsable entera: el enlace cubre su casilla y la pulsa en sus nueve puntos,
  // y a lo largo de la fila todo pulsa un destino.
  if (m.barrido.muertos.length) {
    const xs = [...new Set(m.barrido.muertos)];
    apunta('pulsable', `${xs.length} px de la fila no pulsan nada (desde ${xs.slice(0, 6).join(', ')}${xs.length > 6 ? '…' : ''})`);
  }
  for (const c of cs) {
    if (Math.abs(c.enlace.izq - c.izq) > 0.5 || Math.abs(c.enlace.der - c.der) > 0.5 || c.muertos.length) {
      apunta('pulsable', `«${c.nombre}» (${r1(c.enlace.der - c.enlace.izq)} de ${r1(c.ancho)} px${c.muertos.length ? `; no se pulsa en ${c.muertos.join(' ')}` : ''})`);
    }
  }
  // La raya del en curso, a lo largo de su parte.
  const aire = AIRE * m.rem;
  for (const c of cs.filter((c) => c.raya)) {
    if (Math.abs(c.raya.izq - c.izq - aire) > 0.5 || Math.abs(c.der - c.raya.der - aire) > 0.5) {
      apunta('raya', `sobre «${c.nombre}», de ${r1(c.raya.izq - c.izq)} a ${r1(c.raya.der - c.izq)} px de una casilla de ${r1(c.ancho)}`);
    }
  }
  // La cuenta del buzón, en la esquina del sobre y sin tocar el rótulo: al
  // lado, con 2 px de aire; debajo, sin bajar a él.
  for (const c of cs.filter((c) => c.cuenta)) {
    const { insignia: i, sobre: s, rotulo: ro } = c.cuenta;
    const esquina = i.izq < s.der && i.der > s.der && i.arriba < s.arriba && i.abajo > s.arriba;
    const libre = !ro || (m.baja ? i.der + 2 <= ro.izq : i.abajo <= ro.arriba);
    if (!esquina || !libre) apunta('cuenta', `${esquina ? '' : 'fuera de la esquina del sobre'}${!esquina && !libre ? ' y ' : ''}${libre ? '' : 'sobre el rótulo'}`);
  }
  return malo;
};
const PROPIEDADES = ['franjas', 'partes', 'centro', 'pulsable', 'raya', 'cuenta'];

// Lo que se mide se mide quieto, con el ratón fuera de la barra. Apartarlo no
// toca el DOM: dos fotogramas para que el estilo se rehaga y empiecen los
// fundidos de lo que deja de estar encima, y que acaben.
const medir = async (page) => {
  await page.mouse.move(1, 1);
  await dosFotogramas(page);
  await transicionesAcabadas(page);
  return page.evaluate(MEDIR);
};

// Un mensaje nuevo para quien mira, para que el buzón lleve su cuenta.
const conCuenta = async (page) => {
  await svc(page, (s) => {
    s.enCasa(s.casaActiva(), _c => ({ ..._c, correo: ((l) => [...l, { id: 'prueba-casillas', de: { miembro: 'Juan Pérez' }, para: { miembro: s.miNombre() }, grupo: 'gestores',
      cuerpo: 'Una duda con mi código.', enviado: Date.now(), escrita: Date.now() }])(_c.correo) }));
    return null;
  });
  await quieto(page);
};

console.log('\n— El detector ve lo que no se reparte —');
{
  // Sobre la barra buena, cada defecto puesto con una hoja de estilo: el
  // detector ha de ver ese y solo ese.
  const CASOS = [
    ['la barra como es', '', []],
    ['el hueco repartido alrededor de cada rótulo', '.navegacion-inferior { justify-content: space-around; } .navegacion-inferior > li { flex: 0 0 auto !important; }', ['franjas', 'partes', 'pulsable']],
    ['una casilla que crece más que las otras', '.navegacion-inferior > li:first-child { flex-grow: 3 !important; }', ['partes']],
    ['un enlace a la medida de lo suyo', '.navegacion-inferior > li > .destino-inferior { grid-column: 2 !important; }', ['pulsable', 'raya']],
    ['lo suyo arrimado a un lado', '.navegacion-inferior > li { grid-template-columns: 0 auto 1fr !important; }', ['centro']],
    ['la raya sobre lo suyo y no sobre su parte', '.destino-inferior::before { inset-inline: 35% !important; }', ['raya']],
    ['la cuenta lejos del sobre', '.navegacion-inferior [data-insignia-nuevos] { left: -2rem !important; }', ['cuenta']],
    ['la cuenta sobre el rótulo', '.navegacion-inferior [data-insignia-nuevos] { top: 1.5rem !important; }', ['cuenta']]
  ];
  const page = await ir('Gestor', 'Votación');
  await conCuenta(page);
  const vistos = [];
  for (const [que, css, espera] of CASOS) {
    const hoja = css ? await page.addStyleTag({ content: css }) : null;
    const m = await medir(page);
    const salen = PROPIEDADES.filter((p) => juzgar(m)[p]);
    vistos.push({ que, bien: salen.join() === espera.join(), salen });
    if (hoja) await hoja.evaluate((h) => h.remove());
  }
  const mal = vistos.filter((v) => !v.bien);
  ok(mal.length === 0, `el detector ve en cada caso lo suyo y nada más (${vistos.length - mal.length} de ${vistos.length})`
    + (mal.length ? ': ' + mal.map((v) => `${v.que} → ${v.salen.join(', ') || 'nada'}`).join('; ') : ''));
  await page.close();
}

console.log('\n— Cada destino, una parte de la barra, de pie y tumbado —');
const vistas = [];
{
  const TAMANOS = [[320, 568], [360, 740], [390, 844], [430, 932], [568, 320], [667, 375], [700, 900], [768, 1024], [844, 390], [932, 430], [1023, 768]];
  const ROLES = [['Participante', 'Votación'], ['Gestor', 'Votación'], ['Anfitrión', 'Votación'], ['Técnico', null], ['Propietario', null]];
  for (const [rol, fase] of ROLES) {
    const page = await ir(rol, fase, null, { viewport: { width: 390, height: 844 } });
    if (rol === 'Gestor') await conCuenta(page);
    for (const [ancho, alto] of TAMANOS) {
      await page.setViewportSize({ width: ancho, height: alto });
      const m = await medir(page);
      if (m) vistas.push({ rol, tamano: `${ancho} × ${alto}`, letra: '', m });
    }
    await page.close();
  }
  // Con la letra que elige quien lee, la barra se aprieta: un solo rótulo,
  // ninguno o casillas por debajo de su mínimo.
  for (const [rol, fase, ancho, alto, letra] of [['Participante', 'Votación', 390, 844, 'grande'], ['Anfitrión', 'Votación', 390, 844, 'muy-grande'],
    ['Participante', 'Votación', 320, 568, 'muy-grande'], ['Gestor', 'Votación', 667, 375, 'muy-grande']]) {
    const page = await ir(rol, fase, null, { viewport: { width: ancho, height: alto } });
    if (rol === 'Gestor') await conCuenta(page);
    await letraDeLaCasa(page, letra);
    vistas.push({ rol, tamano: `${ancho} × ${alto}`, letra, m: await medir(page) });
    await page.close();
  }
  // Y la del navegador a 24 px, a 320: ni sin rótulos caben las cinco.
  {
    const page = await nuevaSesion({ viewport: { width: 320, height: 568 } });
    await letraDelNavegador(page, 24);
    await entrar(page, 'Participante', 'Votación');
    vistas.push({ rol: 'Participante', tamano: '320 × 568', letra: 'del navegador a 24 px', m: await medir(page) });
    await page.close();
  }

  const nombre = (v) => `${v.rol} a ${v.tamano}${v.letra ? ` (letra ${v.letra.replace('-', ' ')})` : ''}`;
  const juicios = vistas.map((v) => ({ v, malo: juzgar(v.m) }));
  const con = (p) => juicios.filter((j) => j.malo[p]).map((j) => `${nombre(j.v)}: ${j.malo[p].slice(0, 3).join('; ')}`);
  const repartos = [...new Set(vistas.map((v) => v.m.reparto))];
  const tumbadas = vistas.filter((v) => v.m.baja).length;
  ok(vistas.length >= 60 && ['entero', 'apretado', 'sin-rotulos', 'justo'].every((r) => repartos.includes(r)) && tumbadas >= 15,
     `medidas ${vistas.length} barras, ${tumbadas} tumbadas, en sus cuatro repartos: ${repartos.join(', ')}`);
  const sinFranjas = con('franjas');
  ok(sinFranjas.length === 0, `  en todas, las casillas cubren la fila de borde a borde, sin franjas entre ellas` + (sinFranjas.length ? ': ' + sinFranjas.join(' | ') : ''));
  const partes = con('partes');
  const iguales = vistas.filter((v) => Math.max(...v.m.casillas.map((c) => c.ancho)) - Math.min(...v.m.casillas.map((c) => c.ancho)) <= 1).length;
  ok(partes.length === 0 && iguales >= 40,
     `  a partes iguales: en ${iguales} todas miden lo mismo; en las demás, las que no crecen es porque lo suyo no cabe en la parte de las otras` + (partes.length ? ': ' + partes.join(' | ') : ''));
  const centro = con('centro');
  ok(centro.length === 0, `  lo de cada destino, icono y rótulo, va en el centro de su casilla` + (centro.length ? ': ' + centro.join(' | ') : ''));
  const pulsable = con('pulsable');
  const puntos = vistas.reduce((n, v) => n + v.m.casillas.length * 9, 0), fila = vistas.reduce((n, v) => n + v.m.barrido.puntos, 0);
  ok(pulsable.length === 0, `  cada destino se pulsa en toda su casilla, y en la fila no queda franja que no pulse nada: en ${puntos} puntos de las casillas, su destino, y en ${fila} a lo largo de la fila, uno`
     + (pulsable.length ? ' — no: ' + pulsable.join(' | ') : ''));
  const raya = con('raya');
  const rayas = vistas.filter((v) => v.m.casillas.some((c) => c.raya)).length;
  ok(raya.length === 0 && rayas >= 60, `  la raya del destino en curso va a lo largo de su parte, a ${AIRE * 16} px de cada borde con la letra de fábrica, en las ${rayas} que la llevan` + (raya.length ? ': ' + raya.join(' | ') : ''));
  const cuenta = con('cuenta');
  const cuentas = vistas.filter((v) => v.m.casillas.some((c) => c.cuenta));
  ok(cuenta.length === 0 && cuentas.length >= 12 && cuentas.some((v) => v.m.baja),
     `  la cuenta del buzón va en la esquina del sobre sin tocar su rótulo, de pie y tumbada (${cuentas.length} barras)` + (cuenta.length ? ': ' + cuenta.join(' | ') : ''));

  // Las cifras que lo dicen: el paso entre los centros de lo de cada destino.
  const pasos = (v) => {
    const centros = v.m.casillas.map((c) => (c.grupo.izq + c.grupo.der) / 2);
    return centros.slice(1).map((x, i) => Math.round(x - centros[i]));
  };
  const de = (rol, tamano) => vistas.find((v) => v.rol === rol && v.tamano === tamano && !v.letra);
  const tableta = de('Participante', '768 × 1024'), gestor = de('Gestor', '390 × 844'), tumbado = de('Gestor', '844 × 390');
  ok(Math.max(...pasos(tableta)) - Math.min(...pasos(tableta)) <= 1 && Math.max(...pasos(gestor)) - Math.min(...pasos(gestor)) <= 1
     && Math.max(...pasos(tumbado)) - Math.min(...pasos(tumbado)) <= 1,
     `  y van a un paso: los cinco del Participante a 768 × 1024, a ${pasos(tableta).join(', ')} px; los cuatro del Gestor a 390 × 844, a ${pasos(gestor).join(', ')}, y tumbados a 844 × 390, a ${pasos(tumbado).join(', ')}`);
  const apretada = de('Participante', '390 × 844');
  const anchos = apretada.m.casillas.map((c) => Math.round(c.ancho));
  ok(apretada.m.reparto === 'entero' && pasos(apretada).every((p) => p >= 62),
     `  a 390 × 844, el Participante lleva sus cinco rótulos: «Transparencia» y «Comunicación» piden ${anchos.slice(-2).join(' y ')} px, y los otros tres se reparten el resto, ${anchos.slice(0, 3).join(', ')}: a pasos de ${pasos(apretada).join(', ')}`);
}

console.log('\n— Y se pulsa de verdad entre dos destinos —');
{
  // En la tableta, entre los iconos de «Publicar» y «Votar», que van en el
  // orden del comicio: a 3 px de la mitad, del lado de «Votar», lejos de su
  // icono y de su rótulo. La página va a la sala.
  const page = await ir('Participante', 'Votación', '/#/panel');
  const punto = await page.evaluate(() => {
    const centro = (rotulo) => {
      const li = [...document.querySelectorAll('.navegacion-inferior > li')].find((l) => l.textContent.trim() === rotulo);
      const g = li.querySelector('.destino-icono').getBoundingClientRect();
      return { x: (g.left + g.right) / 2, y: (g.top + g.bottom) / 2 };
    };
    const votar = centro('Votar'), publicar = centro('Publicar');
    const lado = Math.sign(votar.x - publicar.x);
    return { x: (votar.x + publicar.x) / 2 + 3 * lado, y: votar.y, lejos: Math.round(Math.abs(publicar.x - votar.x) / 2 - 3), antes: lado > 0 };
  });
  await page.mouse.click(punto.x, punto.y);
  await quieto(page);
  const ruta = await page.evaluate(() => location.hash);
  ok(ruta === '#/votar' && punto.antes, `a 768 × 1024, «Publicar» va antes que «Votar», y pulsar entre los dos, a ${punto.lejos} px del centro de «Votar», lleva a su sala: ${ruta}`);
  await page.close();
}

await fin();
