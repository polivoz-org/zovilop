# Para los agentes de IA

Lo imprescindible para trabajar en este código. Lo demás está en
[`CONTRIBUTING.md`](CONTRIBUTING.md) y en los README, que no se repiten aquí.

## Dónde está cada parte

- La aplicación, sus comprobaciones y sus herramientas, en
  [`zovilop/`](zovilop/), desde donde se ejecutan las órdenes.
- Las reglas del comicio, en `zovilop/src/services/`, y
  [dónde está cada una](zovilop/README.md#dónde-está-cada-regla), en el README
  del proyecto; el sorteo, las huellas y la regla de mérito, en `nucleo.ts`.
- Lo que hace la DEMO y por qué, regla a regla, en
  [`zovilop/funcionamiento.md`](zovilop/funcionamiento.md).
- Las comprobaciones, en `zovilop/pruebas/`, y
  [qué vigila cada una](zovilop/pruebas/README.md#todas-una-por-una), en su
  README.

## Las órdenes

- `npm ci`: instala las versiones fijadas en `package-lock.json`, con Node.js
  `^22.22.3 || ^24.15.0 || >=26.0.0`.
- `npm run rapidas`: unitarias, tipos y comprobaciones sin navegador, tras cada
  cambio.
- `npm run dev`: sirve la aplicación en http://localhost:4310.
- `npx playwright install chromium`: el navegador de las comprobaciones.
- `node herramientas/seleccion.mjs --desde <rama de partida>`: qué
  comprobaciones con navegador piden los cambios.
- `node pruebas/<nombre>.mjs`: una de ellas, con la aplicación servida;
  `npm run pruebas`, todas, en una media hora.
- `npm run documentacion`: reescribe los índices y las tablas generados.

## Las reglas de trabajo

- Todo en español: los textos, los comentarios y los mensajes de los *commits*,
  con la forma que fija [`CONTRIBUTING.md`](CONTRIBUTING.md#los-commits) y un
  pie que diga que los hizo una IA.
- Los textos y los comentarios siguen
  [`zovilop/diseno/estilo.md`](zovilop/diseno/estilo.md): `npm run rapidas`
  aplica sus reglas de sí o no.
- El texto, la comprobación y el código de una regla cambian a la vez.
- Ninguna comprobación se desactiva para que un cambio pase.
- Nada que parezca real: las personas, las organizaciones y los lugares del
  escenario son ficticios.
