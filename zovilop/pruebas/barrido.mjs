// Cada rol entra por su puerta: los de casa, en todas las casas, y los del
// servicio, en el servicio. Si una no se abriera, de ese rol no se vería nada.
//
// Cada visita comprueba adónde llega y adónde la lleva Transparencia. Se abre
// con `nuevaPagina`: un error en la consola también es un fallo. El Técnico y
// la Dirección no eligen fase ni dan clave, así que no entran por una casa: se
// visitan una vez, y no una por casa, que serían cuatro visitas iguales. Se
// ejecuta en Chromium y, al avanzar `main`, también en Firefox y WebKit.
import { URL, CLAVES, abrirNavegador, quieto, asentado } from './comun.mjs';
import { CASAS } from '../src/services/datos-demo.ts';
import { ROLES } from '../src/services/tipos.ts';
import { esDelServicio, esRolDeCasa } from '../src/services/roles.ts';

const { ok, nuevaSesion, fin } = await abrirNavegador();

// Se llega a cada casa por la fase de su comicio, de la que sale también la
// clave de alta (`CLAVES`). Se escriben aquí, y han de ser las de la siembra,
// para que una casa nueva obligue a decidir cómo visitarla.
const FASE_DE = {
  'Ateneo de Valdebruma': 'Votación',
  'Coral de Torrecierzo': 'Publicación',
  'Club Alpino Brezalta': 'Registro',
  'Asociación Vecinal Puente Verde': 'Clasificación'
};
const casas = Object.keys(FASE_DE);
const sembradas = Object.values(CASAS).map((c) => c.nombre);
ok(sembradas.length === casas.length && sembradas.every((c) => casas.includes(c)),
   `se visitan las ${casas.length} casas de la siembra${sembradas.every((c) => casas.includes(c)) ? '' : `; faltan ${sembradas.filter((c) => !casas.includes(c)).join(', ')}`}`);
// Los roles, como los reparte la aplicación (`roles.ts`): los de casa se
// visitan en cada una, y los del servicio, una vez. Un rol nuevo entra solo.
const DE_CASA = ROLES.filter(esRolDeCasa);
const DEL_SERVICIO = ROLES.filter(esDelServicio);

// Adónde ha de llegar cada rol.
const PANEL_DE = {
  'Propietario': '/panel-propietario',
  'Técnico': '/panel-tecnico',
  'Anfitrión': '/panel-anfitrion',
  'Gestor': '/panel-gestor',
  'Participante': '/panel'
};

// El Técnico no tiene comicio: Transparencia lo desvía a Espacios para que no
// vea el censo de una casa ajena. La Dirección no está en ninguna: vuelve a su
// Inicio, que da los agregados del servicio. Y el alta recién creada, que nadie
// ha cotejado, no lee la casa: vuelve al suyo.
const AUDITORIA_DE = (rol, nueva) => rol === 'Técnico' ? '/espacios' : rol === 'Propietario' ? '/panel-propietario'
  : nueva ? '/panel' : '/auditoria';

// Entrar con `rol`, por la fase de `casa` si es de casa, y ver adónde llega y
// adónde lo lleva Transparencia.
const visitar = async (rol, casa) => {
  const etiqueta = casa ? `${casa.slice(0, 22)} · ${rol}` : `servicio · ${rol}`;
  const page = await nuevaSesion({ viewport: { width: 1280, height: 900 }, etiqueta });
  try {
    await page.getByRole('button', { name: new RegExp('^' + rol) }).click();
    // Rol y después fase, de la que sale la casa.
    if (casa) {
      await asentado(page, 250);
      await page.getByRole('button', { name: new RegExp('^' + FASE_DE[casa] + '$') }).click();
    }
    await asentado(page, 500);

    let nueva = false;
    if (rol === 'Participante') {
      // El alta exige la clave de alta.
      const clave = page.locator('#clave-de-alta');
      if (await clave.count()) { await clave.fill(CLAVES[FASE_DE[casa]]); await asentado(page, 350); }
      const btn = page.getByRole('button', { name: /Retomar mi cuenta|Entrar en mi cuenta|Crear cuenta/ });
      // En las cuatro casas hay puerta: no encontrarla es un fallo.
      ok(await btn.count() > 0, `${etiqueta}: hay puerta de entrada`);
      if (await btn.count()) { nueva = /Crear cuenta/.test(await btn.first().textContent()); await btn.click(); await asentado(page, 600); }
    }
    const ruta = page.url().split('#')[1] || '/';
    ok(ruta === PANEL_DE[rol], `${etiqueta}: llega a ${PANEL_DE[rol]}${ruta === PANEL_DE[rol] ? '' : ' y no a ' + ruta}`);

    await page.goto(URL + '/#/auditoria'); await quieto(page);
    const rutaAud = page.url().split('#')[1] || '/';
    const debida = AUDITORIA_DE(rol, nueva);
    ok(rutaAud === debida,
       `${etiqueta}: Transparencia lo lleva a ${debida}${nueva ? ', que su alta aún no está cotejada' : ''}${rutaAud === debida ? '' : ' y no a ' + rutaAud}`);
  } catch (e) {
    ok(false, `${etiqueta}: ${e.message.split('\n')[0].slice(0, 70)}`);
  }
  await page.close();
};

console.log('\n— Cada casa, cada rol de casa, y la puerta que le toca —');
for (const casa of casas) for (const rol of DE_CASA) await visitar(rol, casa);

console.log('\n— Y los dos roles del servicio, que no entran por ninguna casa —');
for (const rol of DEL_SERVICIO) await visitar(rol, null);

await fin();
