# Cómo se trabaja en el código

Esta DEMO se entrega una sola vez y no acepta cambios. Si quieres continuarla,
llévate el código y trabaja en él por tu cuenta, sin pedir permiso. Los textos,
los comentarios del código y los mensajes de los *commits* están en español.

## Antes de tocar nada

[Ejecución local](zovilop/README.md#ejecución-local) explica cómo servir la
DEMO, y [Cómo funciona la DEMO](zovilop/funcionamiento.md) cuenta qué hace y por
qué. [Dónde está cada regla](zovilop/README.md#dónde-está-cada-regla) indica qué
fichero tocar, y [Publicación](zovilop/README.md#publicación) señala qué
direcciones cambiar en una copia.

Con las reglas del comicio y el formato de los documentos, cualquiera puede
auditar un comicio, así que todo cambio en ellos incluye su comprobación y su
texto. El README del proyecto justifica
[cada diferencia](zovilop/README.md#relación-con-el-diseño-de-origen) con el
diseño de origen, Polivoz
([10.5281/zenodo.18703650](https://doi.org/10.5281/zenodo.18703650)). Añade a
esa tabla las tuyas, con su porqué.

## Al cambiar el código

1. En `zovilop/`, ejecuta `npm run rapidas`, que reúne las unitarias, los tipos
   y las comprobaciones sin navegador.
2. Con la aplicación servida, ejecuta las comprobaciones con navegador que miran
   tus cambios. `node herramientas/seleccion.mjs --desde <rama de partida>` las
   enumera con su porqué, y el README de las comprobaciones explica
   [cómo se ejecutan](zovilop/pruebas/README.md#cómo-se-ejecutan). Antes de dar
   algo por bueno, pasa la batería entera con `npm run pruebas`.
3. Si cambias un README, `zovilop/funcionamiento.md`, la guía de auditoría o el
   código del que sale un bloque generado, como la cabecera de una comprobación,
   reescribe esos bloques con `npm run documentacion`. Si no están al día,
   `compila` falla.
4. Si cambia la forma de la sesión guardada, sube `VERSION_DEL_ESTADO`
   (`zovilop/src/services/sesion.ts`), para que una sesión de otra versión se
   rechace en vez de leerse mal.
5. Si cambias lo que se oye (un texto, un nombre accesible, el orden de una
   pantalla), recórrelo con un lector de pantalla (NVDA, VoiceOver o TalkBack)
   al firmar, al votar y al ejercer el olvido, porque ninguna comprobación lo
   oye.
6. Si cambias el escenario, edita `zovilop/src/services/datos-demo.ts`, que solo
   contiene datos. Sus nombres y sus cifras los citan también los manuales,
   `zovilop/funcionamiento.md`, la guía de auditoría y las comprobaciones.

Cuando una comprobación falla, su cabecera explica por qué existe y ayuda a
decidir si se arregla ella o el código. Ninguna se desactiva para que un cambio
pase.

## Los *commits*

Cada cambio va en su propio *commit*. El asunto lo resume en 72 caracteres como
mucho, con mayúscula inicial, sin prefijo ni punto y con el verbo en presente y
en tercera persona, como un acta («Corrige el techo de votos»). El cuerpo,
breve, explica qué cambia, por qué y cómo se comprobó, y el pie indica si lo
hizo una IA.

## La licencia

Lo escrito en el repositorio se ofrece bajo la licencia 0BSD, con el texto legal
en [`LICENSE`](LICENSE), así que lo que hagas con ello es tuyo. Las tipografías,
los iconos y las demás dependencias conservan sus licencias, como explica el
[README](README.md#licencia).

## El estilo

- Comillas latinas («…»), sin anidar, pues lo que iría entre comillas dentro de
  otras se reescribe, o se cita en código si es un texto literal.
- Con mayúscula inicial, las fases (Registro, Votación…), los roles
  (Participante, Gestor…) y las pantallas (Transparencia, Comunicación…).
- Las cifras, con coma decimal y punto de millares desde las cinco cifras (1234;
  12.345); las horas, «a las 12:00».
- De tú, a quien usa la DEMO.
- Textos claros y concisos, pero no telegráficos, con cada oración enlazada con
  la anterior y los dos puntos ante una lista, una cita, un ejemplo o una
  explicación. Los comentarios del código, con frases completas.
- Los incisos, con comas o paréntesis.
- Cada acto, con quién lo hace, en lugar de «hay que».
- Sin «todavía», «sin embargo» ni exclamaciones.

La norma entera, con el porqué de cada regla, sus ejemplos y las bandas de cada
género, está en [`zovilop/diseno/estilo.md`](zovilop/diseno/estilo.md).
`npm run rapidas` hace cumplir sus reglas de sí o no, y
`node herramientas/estilo.mjs` mide la prosa de cada documento sin detener nada.

Un modelo de IA ha escrito o revisado buena parte de los textos, porque la DEMO
se ha hecho con Claude Code. La norma vale igual para todos.
