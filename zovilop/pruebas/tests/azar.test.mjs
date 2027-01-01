// Una DEMO entera al azar: actos de todos los roles por la puerta del servicio,
// con el día movido adelante y atrás y el reloj real que corre, sin guion.
//
// Las demás comprobaciones recorren lo que alguien pensó en probar. Aquí nadie
// lo piensa: cada semilla da una historia, siempre la misma, y de cualquiera se
// exige lo que la DEMO promete de todas:
//   - recargar la página deja el mismo estado, que no se rechaza;
//   - cada acto con plazo lleva una hora de la fase en que cabía;
//   - los documentos de cada comicio pasan `herramientas/verificar.mjs` sin un
//     solo fallo, y las reglas que recuenta Transparencia, también;
//   - ningún documento cambia sin que lo que consta lo explique;
//   - y la huella de ningún acta ni contribución confirma el nombre de quien se
//     fue.
//
// `ZOVILOP_AZAR=1-40:500` prueba las cuarenta primeras semillas con quinientos
// actos cada una, y `7:500`, solo la séptima, para explorar a mano. Un fallo
// dice su semilla, el acto y los que lo precedieron.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { basename, join } from 'node:path';
import { angularFingido, cargar, cargarLaFachada, conPestana, nombresConfirmados, pestana, susModulos } from './arnes.mjs';
import { faseDelCalendario } from '../../src/services/calendario.ts';
import { FASES } from '../../src/services/reglas.ts';

const SEGUNDO = 1000, MINUTO = 60 * SEGUNDO, HORA = 60 * MINUTO, DIA = 24 * HORA;

// La zona, el reloj y el azar del servicio, fijos: la misma semilla da la misma
// historia, se ejecute donde y cuando se ejecute.
process.env.TZ = 'Europe/Madrid';
let ahora = 0;
Date.now = () => ahora;
// Números de 0 a 1 desde una semilla (mulberry32).
const flujo = (semilla) => () => {
  semilla = semilla + 0x6D2B79F5 | 0;
  let t = Math.imul(semilla ^ semilla >>> 15, 1 | semilla);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
let octeto = () => 0;
crypto.getRandomValues = (octetos) => octetos.map(() => 256 * octeto());

const { modulos, fachada } = await cargarLaFachada();
const DE_TRANSPARENCIA = await susModulos('src/components/transparencia/comprobaciones.ts');

// Los documentos que ofrece descargar el comicio de la sesión, por su fichero:
// los cinco, si concluyó; mientras se vota, el censo, el registro y la lista
// congelada, y antes, el registro.
function documentosDe(s) {
  const cuales = s.resultadosPublicos() ? ['participantes', 'contribuciones', 'comparaciones', 'referentes', 'administracion']
    : s.censoPublico() ? ['participantes', 'administracion'] : ['administracion'];
  const documentos = Object.fromEntries(cuales.map((d) => [s.sellado(d).fichero, s.sellado(d).csv]));
  return s.censoPublico() && !s.resultadosPublicos() ? { ...documentos, [s.ficheroDeLaListaCongelada()]: s.listaCongeladaCSV() } : documentos;
}

// Lo que falla en el informe del verificador, ejecutado en este proceso y sobre
// los documentos en memoria: con un proceso por comicio, se irían los segundos
// en arrancarlos.
function fallosDelVerificador(documentos) {
  let informe = '';
  const fin = new Error('process.exit');
  const fs = { statSync: () => ({ isDirectory: () => true }), readdirSync: () => Object.keys(documentos),
    readFileSync: (ruta) => Buffer.from(documentos[basename(ruta)]) };
  try {
    cargar('herramientas/verificar.mjs', { 'node:crypto': { createHash }, 'node:fs': fs, 'node:path': { basename, join } }, {
      TextDecoder, console: { log: (texto) => { informe = texto; }, error: assert.fail },
      process: { versions: process.versions, argv: ['node', 'verificar.mjs', 'comicio', '--json'], exit: () => { throw fin; } }
    });
  } catch (e) { if (e !== fin) throw e; }
  return JSON.parse(informe).comprobaciones.filter((c) => c.estado === 'falla').map((c) => `verificar.mjs, ${c.grupo}: ${c.regla}: ${c.detalle}`);
}

// Y lo que falla en Transparencia, con la sesión de quien la lee: las reglas
// que recuenta y cada documento que ya no da su huella sin que un olvido lo
// explique.
function fallosDeTransparencia(s) {
  const { ComprobacionesPublicadas } = cargar('src/components/transparencia/comprobaciones.ts', (nombre) =>
    nombre === '@angular/core' ? angularFingido({ inject: () => s }) : nombre.endsWith('/polivoz.service') ? {} : DE_TRANSPARENCIA.get(nombre));
  const c = new ComprobacionesPublicadas();
  return [
    ...c.veredicto().fallan.map((d) => `Transparencia, ${d.rotulo}: ${d.dicho}`),
    ...['participantes', 'contribuciones', 'referentes'].filter((d) => s.sellado(d).alterado && c.porQueCambio(d) !== 'olvido')
      .map((d) => `Transparencia, ${d}: ya no da su huella, y nada lo explica (${c.porQueCambio(d)})`)
  ];
}

// Cada acto con plazo que escribió la DEMO, con una hora de la fase en que
// cabía: una fila del libro, de la Votación; una firma, de la Publicación; el
// ámbito, el enunciado y la extensión, de antes de ella; la ratio y el umbral,
// de antes de la Votación, y un alta, del Registro de algún comicio de su casa.
function fueraDePlazo(s) {
  const comicios = Object.values(s._comicios()), casas = Object.values(s._casas());
  const en = (c, t) => faseDelCalendario(c.calendario, t), antes = (c, t, fase) => FASES.indexOf(en(c, t)) < FASES.indexOf(fase);
  const mal = (que, c, t) => `fuera de plazo: ${que} de ${c.nombre}, el ${new Date(t).toISOString()} (${en(c, t)})`;
  return [
    ...comicios.flatMap((c) => [
      ...c.libro.filter((f) => f.escrita !== undefined && en(c, f.fechada) !== 'Votación').map((f) => mal(`la fila ${f.n}`, c, f.fechada)),
      ...c.contribuciones.filter((p) => en(c, p.firmada) !== 'Publicación').map((p) => mal(`la firma ${p.id}`, c, p.firmada))
    ]),
    ...casas.flatMap((casa) => casa.registro.filter((a) => a.escrita !== undefined).flatMap((a) => {
      const suyos = comicios.filter((c) => c.casa === casa.id), c = suyos.find((x) => x.id === a.comicio);
      const hasta = ['ambito', 'enunciado'].includes(a.tipo) || (a.tipo === 'configuracion' && a.cambios.includes('caracteres')) ? 'Publicación'
        : a.tipo === 'configuracion' ? 'Votación' : null;
      return hasta && !antes(c, a.fechada, hasta) ? [mal(`el acta de ${a.tipo}`, c, a.fechada)]
        : a.tipo === 'alta' && !suyos.some((x) => en(x, a.fechada) === 'Registro') ? [mal('un alta', suyos[0], a.fechada)] : [];
    }))
  ];
}

// La historia de una semilla: el servicio que la lleva y lo que se le hace.
function historia(semilla, actos) {
  const azar = flujo(semilla), entero = (n) => Math.floor(azar() * n), quiza = (p) => azar() < p, elige = (lista) => lista[entero(lista.length)];
  octeto = flujo(~semilla);
  const almacen = pestana(), diario = [];
  let { s, despertar } = fachada({ almacen, globales: { Date } });

  const pasa = (ms) => { ahora += Math.round(ms); };
  const comicios = () => Object.values(s._comicios()), casas = () => Object.values(s._casas());
  const enFase = (fase, cumple = () => true) => elige(comicios().filter((c) => s.faseDe(c.id) === fase && cumple(c)))?.id;
  const cualquiera = () => elige(comicios()).id;
  const gente = (casa, cumple = () => true) => Object.entries(s.cuentasDe(casa)).filter(([, c]) => cumple(c)).map(([n]) => n);
  const conVoto = (id) => { const cs = s.cuentasDe(s.casaDelComicio(id)); return s.censoDe(id).map((u) => u.nombre).filter((n) => cs[n]?.estado === 'VERIFICADA'); };
  // La sesión de quien participa, con su puesto: la puerta de la DEMO solo abre
  // la de su cuenta, y esta es igual con otro nombre. Un Gestor o un Anfitrión,
  // en el modo participación; un Técnico no participa.
  const encarna = (nombre, id) => {
    const rol = s.cuentasDe(s.casaDelComicio(id))[nombre]?.rol;
    if (!rol || rol === 'Técnico') return false;
    s._sesion.set({ nombre, puesto: rol, comicio: id, modoParticipacion: rol !== 'Participante' });
    return true;
  };
  // Quién hace cada cosa o a quién se le hace: la mitad de las veces, alguien de
  // los últimos actos. Lo que se tuerce suele juntar varios de la misma persona.
  const recientes = [], idos = [];
  const alguno = (nombres) => {
    const quien = (quiza(0.5) ? elige(nombres.filter((n) => recientes.includes(n))) : undefined) ?? elige(nombres);
    recientes.unshift(quien);
    recientes.length = 5;
    return quien;
  };
  const nadie = 'nadie que lo haga', motivo = () => elige(['Lo pide la junta', 'No consta en el padrón', `Lo dice ${alguien()}`]);
  const alguien = () => elige(gente(elige(casas()).id)) ?? 'Nadie';
  const vinculo = () => elige(['Coro', 'Biblioteca', 'Taller: tarde → noche', `Equipo de ${alguien()}`, elige(gente(elige(casas()).id)) ?? '']);
  const ambito = () => {
    const suyos = gente(s.casaActiva()), algunos = () => suyos.filter(() => quiza(0.05));
    return { vinculos: quiza(0.5) ? null : s.vinculosDeLaCasa().filter(() => quiza(0.7)), incluidos: algunos(), excluidos: algunos() };
  };
  const texto = () => `${elige(['Abrir la sala a las ocho', 'Comprar dos atriles', 'Ensayar los martes'])}, como dijo ${alguien()} el día ${entero(1000)}.`;

  // Cada acto, con su peso: elige quién lo hace y dónde, lo intenta y devuelve
  // lo que le contestó el servicio. Que se niegue también cuenta.
  const ACTOS = {
    'viaja': [14, () => {
      const dias = quiza(0.02) ? 190 : elige([-14, -7, -3, -1, -1, 1, 1, 2, 3, 7, 'fase', 'hoy', 'hoy', 'hoy', 'hoy']);
      const id = cualquiera();
      if (dias === 'fase' && !encarna(elige(gente(s.casaDelComicio(id))), id)) return nadie;
      return `${dias}: ${dias === 'hoy' ? s.volverAHoy() : s.viajarDias(dias === 'fase' ? s.diasDeFase() : dias)}`;
    }],
    'espera': [6, () => {
      // Horas, días o hasta el borde de una frontera cualquiera.
      const frontera = Date.parse(elige(elige(comicios()).calendario.limites)) - ahora + elige([-31, -29, -1, 0, 1]) * SEGUNDO;
      const cuanto = frontera > 0 && frontera < 10 * DIA && quiza(0.4) ? frontera : elige([HORA, 5 * HORA, DIA, 3 * DIA]) * azar();
      pasa(cuanto);
      s.latir();
      return `${(cuanto / HORA).toFixed(1)} h`;
    }],
    'se da de alta': [4, () => { const id = enFase('Registro') ?? cualquiera(); return s.crearCuenta(vinculo(), id, s.casa(s.casaDelComicio(id)).claveDeAlta); }],
    'coteja': [5, () => { const id = cualquiera(); return s.entrarConRol(elige(['Gestor', 'Anfitrión']), id) ? s.cotejarVinculo(alguno(gente(s.casaActiva())), vinculo()) : nadie; }],
    'emite un código': [6, () => {
      const id = cualquiera();
      if (!s.entrarConRol(elige(['Gestor', 'Anfitrión']), id)) return nadie;
      return !!s.emitirCodigo(alguno(gente(s.casaActiva(), (c) => c.estado !== 'VERIFICADA')) ?? s.miNombre()) || 'sin código';
    }],
    'activa su cuenta': [6, () => {
      const id = cualquiera(), quien = alguno(gente(s.casaDelComicio(id), (c) => c.estado === 'CODIGO_EMITIDO'));
      if (!encarna(quien, id)) return nadie;
      const { codigo } = s.miCuenta();
      return quiza(0.8) ? s.activarConCodigo(codigo) : Array.from({ length: 1 + entero(6) }, () => s.activarConCodigo('000000')).at(-1);
    }],
    'declina un alta': [2, () => s.entrarConRol('Gestor', cualquiera()) ? s.rechazarAlta(elige(gente(s.casaActiva(), (c) => c.estado === 'PENDIENTE')) ?? '', motivo()) : nadie],
    'la devuelve': [2, () => s.entrarConRol('Gestor', cualquiera()) ? s.deshacerRechazo(elige(gente(s.casaActiva(), (c) => c.estado === 'RECHAZADA')) ?? '') : nadie],
    'nombra': [6, () => {
      const casa = elige(casas()).id, manda = quiza(0.6), rol = elige(['Participante', 'Gestor', ...(manda ? ['Anfitrión', 'Técnico'] : [])]);
      if (manda) s.entrarConRol('Propietario');
      else if (!s.entrarConRol('Anfitrión', elige(comicios().filter((c) => c.casa === casa)).id)) return nadie;
      return `${rol}: ${s.nombrar(casa, alguno(gente(casa)) ?? '', rol, motivo())}`;
    }],
    'visita una casa': [3, () => {
      if (!s.entrarConRol('Técnico')) return nadie;
      const visita = s.visitarComicio(cualquiera(), motivo());
      if (quiza(0.4)) s.nombrar(s.casaActiva(), elige(gente(s.casaActiva())) ?? '', 'Anfitrión', motivo());
      return quiza(0.5) ? s.terminarVisita() : visita;
    }],
    'cierra la sesión': [2, () => { s.cerrarSesion(); return 'ok'; }],
    'renueva la clave': [2, () => s.entrarConRol('Anfitrión', cualquiera()) ? !!s.renovarClave() : nadie],
    'reemite el código del fundador': [1, () => (s.entrarConRol('Propietario'), !!s.reemitirAlFundador(elige(casas()).id))],
    'configura': [6, () => s.entrarConRol('Anfitrión', cualquiera()) ? s.configurarComicio(elige([{ votosPorParticipante: 5 + entero(20) },
      { umbralParticipacion: 50 + entero(30) }, { maxCaracteres: 200 + entero(300) }])) : nadie],
    'cambia el marco': [1, () => (s.entrarConRol('Propietario'), s.configurarServicio(elige([{ umbralParticipacionMin: 10 + entero(30) },
      { precioMaxPorUsuario: 1 + entero(4) }, { moneda: elige(['EUR', 'MXN', 'CLP']) }])))],
    'renombra': [3, () => {
      if (!s.entrarConRol('Anfitrión', cualquiera())) return nadie;
      return elige([s.renombrarComicio, s.renombrarCasa])(elige([`Homenaje a ${alguien()}`, `Reunión ${entero(100)}`]));
    }],
    'enuncia': [2, () => s.entrarConRol('Anfitrión', cualquiera()) ? s.enunciarComicio(elige(['', `¿Qué debe ${alguien()}?`])) : nadie],
    'declara el ámbito': [3, () => {
      const id = cualquiera();
      return s.entrarConRol('Anfitrión', id) ? s.declararAmbito(id, ambito()) : nadie;
    }],
    'convoca': [2, () => {
      if (comicios().length > 11 || !s.entrarConRol('Anfitrión', cualquiera())) return nadie;
      const inicio = elige(s.iniciosConvocables(elige(['UTC', 'Europe/Madrid', 'America/Bogota']), entero(7), 3));
      return s.convocarComicio(`Comicio ${entero(1000)}`, inicio);
    }],
    'despliega': [1, () => {
      if (casas().length > 6 || !s.entrarConRol(elige(['Técnico', 'Propietario']))) return nadie;
      return s.desplegar(`Casa ${entero(1000)}`, `Persona ${entero(1000)}`, elige(s.iniciosConvocables('Europe/Madrid', entero(7), 3, false)), vinculo());
    }],
    'firma': [12, () => {
      const id = enFase('Publicación');
      if (!id || !encarna(alguno(conVoto(id)), id) || s.abrirSalaDeFirma() === null) return nadie;
      if (quiza(0.5)) s.saltarEsperaDeFirmaEnLaDemo(); else pasa((5 + azar()) * MINUTO);
      const firma = s.publicar(texto());
      if (quiza(0.8)) s.cerrarSalaDeFirma();
      return firma;
    }],
    'retira': [2, () => { const id = enFase('Publicación'); return id && encarna(elige(s.comicio(id).contribuciones)?.firmante, id) ? s.retirar() : nadie; }],
    'vota': [20, () => {
      // Con menos de tres contribuciones no hay duelo que servir.
      const id = enFase('Votación', (c) => c.contribuciones.filter((p) => p.estado === 'vigente').length > 2);
      let votos = 0;
      for (let k = entero(6); id && k >= 0; k--) {
        if (!encarna(alguno(conVoto(id)), id)) return nadie;
        const par = s.proponerComparacion();
        // Alguno se queda servido y sin votar.
        if (!par || quiza(0.1)) continue;
        pasa((30 + 20 * azar()) * SEGUNDO);
        const [gana, pierde] = quiza(0.5) ? par : [par[1], par[0]];
        if (s.votar(gana.id, pierde.id) === 'ok') votos++;
      }
      return `${id ? s.comicio(id).nombre : nadie}: ${votos}`;
    }],
    'avisa': [1, () => s.entrarConRol('Anfitrión', cualquiera()) ? s.avisar(texto(), elige(['casa', 'comicio', 'referentes'])) : nadie],
    'escribe': [2, () => {
      const id = cualquiera(), casa = s.casaDelComicio(id);
      if (quiza(0.3)) s.entrarConRol('Propietario'); else if (!encarna(elige(gente(casa)), id)) return nadie;
      return s.enviar(elige(gente(casa)) ?? '', texto(), 'participantes', casa);
    }],
    'ejerce el olvido': [4, () => {
      const id = cualquiera(), quien = alguno(gente(s.casaDelComicio(id), (c) => c.rol === 'Participante'));
      const hecho = encarna(quien, id) ? s.ejercerElOlvido() : nadie;
      if (hecho === 'ok') idos.push(quien);
      return `${quien}: ${hecho}`;
    }]
  };
  const bombo = Object.entries(ACTOS).flatMap(([nombre, [peso]]) => Array(peso).fill(nombre));

  // Guarda, recarga la página, como quien la vuelve a abrir, y sigue en ella.
  // La de antes, que guardó lo mismo, abre los documentos de cada comicio con
  // la sesión de su Anfitrión, en otra pestaña. Los que no han cambiado no se
  // vuelven a mirar, ni los de un comicio concluido porque solo crezca su
  // registro: eso, al final.
  const vistos = new Map();
  function revisa(alFinal) {
    despertar();
    const antes = JSON.stringify(s.estadoEntero()), rechazo = modulos.get('./sesion').motivoDeRechazo(JSON.parse(antes)), lee = s;
    ({ s, despertar } = fachada({ almacen, globales: { Date } }));
    const fallos = rechazo ? [`al recargar, lo guardado se rechaza: ${rechazo}`] : JSON.stringify(s.estadoEntero()) !== antes ? ['al recargar, el estado cambia'] : [];
    fallos.push(...fueraDePlazo(s));
    conPestana(pestana(), () => {
      for (const c of comicios()) {
        if (!lee.entrarConRol('Anfitrión', c.id)) continue;
        // Caducados, se publicarían otra vez al volver el día a hoy.
        if (lee.documentosCaducados()) lee.volverAHoy();
        const documentos = documentosDe(lee), registro = lee.sellado('administracion').fichero;
        const suma = JSON.stringify(lee.resultadosPublicos() && !alFinal ? { ...documentos, [registro]: '' } : documentos);
        if (vistos.get(c.id) === suma) continue;
        vistos.set(c.id, suma);
        fallos.push(...[...fallosDelVerificador(documentos), ...fallosDeTransparencia(lee), ...nombresConfirmados(lee, idos).map((n) => `una huella confirma que se fue ${n}`)]
          .map((f) => `${c.id} «${c.nombre}» (${lee.fase()}): ${f}`));
      }
    });
    return fallos;
  }

  conPestana(almacen, () => {
    for (let n = 1; n <= actos; n++) {
      pasa(quiza(0.2) ? 0 : azar() * 2 * MINUTO);
      const nombre = elige(bombo), respuesta = ACTOS[nombre][1]();
      diario.push(`${n}. [${new Date(ahora).toISOString().slice(0, 16)}, DEMO ${s.hoy()}] ${s.miNombre() || 'sin sesión'} ${s.miRol() ?? ''} en ${s.comicioActivo() || '—'}: ${nombre} → ${respuesta}`);
      if (n % 25 && n < actos) continue;
      const fallos = revisa(n === actos);
      assert.ok(!fallos.length, `semilla ${semilla}, tras el acto ${n}:\n${fallos.join('\n')}\n\nLos últimos:\n${diario.slice(-60).join('\n')}`);
    }
  });
}

const pedidas = /^(\d+)(?:-(\d+))?:(\d+)$/.exec(process.env.ZOVILOP_AZAR ?? '1-3:100');
assert.ok(pedidas, '`ZOVILOP_AZAR` pide semillas y actos, como «1-40:500»');
const [, desde, hasta, actos] = pedidas.map(Number);
for (let semilla = desde; semilla <= (hasta || desde); semilla++) {
  test(`una historia al azar, con la semilla ${semilla}, deja un estado que se recarga y unos documentos que cuadran`, async () => {
    // Un turno, para que salga el resultado de la anterior: así, al explorar, se
    // ve por dónde va.
    await new Promise((sigue) => { setImmediate(sigue); });
    // Cada semilla abre la DEMO otro día del año, y la siembra se ancla a él.
    ahora = Date.UTC(2026, 0, 1 + semilla * 23 % 365, 9, 17);
    modulos.set('./datos-demo', await import(`../../src/services/datos-demo.ts?semilla=${semilla}`));
    historia(semilla, actos);
  });
}
