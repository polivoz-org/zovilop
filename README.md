# Zovilop: DEMO de Polivoz

<!-- definicion:inicio -->
**Diálogo democratizador.** En tu organización, cada cual puede firmar una
contribución y votar las de los demás, de dos en dos; el consenso sale de esos
votos, auditables uno a uno.
<!-- definicion:fin -->

Por ejemplo, un ateneo pregunta a sus miembros qué debería cambiar en el próximo
curso. Cada uno firma una respuesta breve y, durante una semana, compara de dos
en dos las de los demás. Al cierre, se publican todas las respuestas y todos los
votos, con el nombre de cada cual, y se destacan las mejor valoradas.

Zovilop (Polivoz al revés) es una DEMO navegable de Polivoz, un diseño de
dominio público para el diálogo interno de las organizaciones
([10.5281/zenodo.18703650](https://doi.org/10.5281/zenodo.18703650)).

**[Prueba la DEMO en tu navegador](https://polivoz.org/)**, sin instalar nada ni
darte de alta. Eliges con qué rol entras: Participante, que firma y vota;
Gestor, que comprueba identidades; Anfitrión, que convoca y configura; Técnico,
que da soporte, o Propietario, que dirige el servicio. En los tres primeros,
eliges también la fase del **comicio** (así se llama aquí la votación entera,
del registro a los resultados).

Para un primer recorrido, entra
[como Participante en la fase de Votación](https://polivoz.org/#/login?rol=Participante&fase=Votación).
Ahí activas una cuenta ya creada, con el código que enseña la DEMO, y votas. Las
organizaciones y las personas son ficticias y, como no hay servidor, nada de lo
que haces sale de tu navegador.

Por lo mismo, la DEMO no sirve para un comicio de verdad: cada pestaña es una
copia aparte, y dos personas no pueden coincidir en la misma votación.

![La portada de la DEMO, con un duelo de ejemplo ya jugado.](zovilop/imagenes/portada.png)

*La portada: «Descubramos el consenso» y un duelo ya jugado, con la contribución
elegida, las firmas destapadas y la puntuación que dejaría ese voto a cada una.*

En un comicio, cada miembro puede firmar una sola contribución, un texto breve
con un sentimiento, una reflexión o una propuesta. Después compara las ajenas en
**duelos**, de dos en dos (A o B). Nadie está obligado a firmar ni a votar.

Con los votos de esos duelos, un algoritmo auditable decide cuánto se ve cada
contribución y compone la clasificación. La IA no interviene en ninguno de los
dos pasos, aunque la DEMO se ha hecho con Claude Code.

Cada comicio dura cuatro semanas, una por fase: el Registro, la Verificación, la
Publicación y la Votación. Después, la Clasificación publica los resultados. Con
20 votos por persona, la cifra de partida, votar lleva entre diez y veinte
minutos.

Con menos de tres contribuciones no se vota, y con menos de ocho nadie llega a
los 20 votos. El diseño simula comicios de diez, mil y cien mil contribuciones
(§9.2 de su PDF), y la DEMO trae ya creados seis, de cuatro asociaciones
pequeñas, para que puedas recorrerlos enteros.

**Sin anonimato.** Cada contribución y cada voto se publican con el nombre de su
autor. Cualquiera de la organización puede leerlos, también quien decide sobre
el empleo, el sueldo o la evaluación de los demás.

Si necesitas anonimato, o si opinar en voz alta tiene un coste en tu
organización, esta plataforma no te sirve, como explica el manual del
Participante en
[No existe el voto secreto](zovilop/manuales/participante.md#no-existe-el-voto-secreto).
Tampoco sirve para elegir cargos, porque un comicio ordena contribuciones, no
personas.

La exposición tiene dos límites. Con
[el olvido programado](zovilop/manuales/participante.md#10-el-olvido-programado),
los documentos de un comicio dejan de publicarse a los 180 días naturales del
cierre de la votación. Con
[el derecho al olvido](zovilop/manuales/participante.md#11-el-derecho-al-olvido),
quien lo ejerce anula sus votos, retira su contribución y tacha su nombre de lo
publicado.

Ninguno de los dos alcanza las copias ya descargadas, y quien rehaga el sorteo
con lo publicado
[casi siempre puede deducir](zovilop/funcionamiento.md#derecho-al-olvido) el
sentido de un voto anulado. El registro administrativo de la organización, con
sus altas y sus cargos, no caduca, aunque el derecho al olvido tacha también en
él el nombre de quien se va.

![La sala de votación de la DEMO, con dos contribuciones frente a frente.](zovilop/imagenes/votacion.png)

*La sala de votación: dos contribuciones de la Asamblea general del Ateneo de
Valdebruma, con sus firmas. Al elegir una, la barra de confirmar anuncia cuál
gana, y el voto se emite al deslizarla.*

<!-- indice:inicio -->
- [Por dónde empezar](#por-dónde-empezar)
- [Por qué](#por-qué)
- [Estado](#estado)
- [En tu ordenador](#en-tu-ordenador)
- [Contenido](#contenido)
- [El diseño de origen](#el-diseño-de-origen)
- [Continuar la DEMO por tu cuenta](#continuar-la-demo-por-tu-cuenta)
- [Cómo citar la DEMO](#cómo-citar-la-demo)
- [Licencia](#licencia)
<!-- indice:fin -->

## Por dónde empezar

| Si quieres… | Empieza por |
|---|---|
| Verla funcionar | [La DEMO publicada, como Participante en la fase de Votación](https://polivoz.org/#/login?rol=Participante&fase=Votación): un duelo, treinta segundos de espera y un voto que se confirma deslizando una barra. Después, como Anfitrión, [en Verificación](https://polivoz.org/#/login?rol=Anfitrión&fase=Verificación) para configurar un comicio y [en Clasificación](https://polivoz.org/#/login?rol=Anfitrión&fase=Clasificación) para ver lo que publica cuando concluye. Para seguir uno de principio a fin, [un comicio entero, paso a paso](zovilop/manuales/README.md#un-comicio-entero-paso-a-paso). |
| Entender el diseño | [El manifiesto](https://polivoz.org/#/manifiesto) y [la metodología](https://polivoz.org/#/metodologia), que se leen sin entrar en la DEMO; después, [el diseño](https://doi.org/10.5281/zenodo.18703650) y [en qué se aparta de él la DEMO](zovilop/README.md#relación-con-el-diseño-de-origen). |
| Saber si sirve a tu organización | [Lo que decide quien convoca](zovilop/manuales/anfitrion.md#1-lo-que-decides-en-una-pantalla), [lo que queda de cada cual a la vista de todos](zovilop/manuales/participante.md#8-lo-que-queda-de-ti-a-la-vista-de-todos) y [lo que le falta para un comicio real](zovilop/README.md#lo-que-le-falta-para-un-comicio-real). |
| Auditar un comicio | [La guía de auditoría](zovilop/auditoria.md), para comprobar las huellas de los documentos, leerlos y ejecutar el verificador. El contenido exacto de cada documento lo fijan [el sorteo paso a paso](zovilop/README.md#el-sorteo-paso-a-paso) y [el formato de los documentos](zovilop/README.md#formato-de-los-documentos). |
| Construir un servicio real a partir de ella | [Lo que le falta para un comicio real](zovilop/README.md#lo-que-le-falta-para-un-comicio-real) y [las convenciones de la DEMO](zovilop/README.md#convenciones-de-la-demo), que separan lo que hace solo por ser una DEMO; después, la fila de «Programar». |
| Programar | [En tu ordenador](#en-tu-ordenador), [cómo funciona la DEMO](zovilop/funcionamiento.md), [dónde está cada regla](zovilop/README.md#dónde-está-cada-regla), [cómo está hecha](zovilop/README.md#cómo-está-hecha), [las comprobaciones](zovilop/pruebas/README.md) y [cómo se trabaja en el código](CONTRIBUTING.md). |

El [vocabulario de los manuales](zovilop/manuales/README.md#vocabulario) define
las palabras con sentido propio, como cotejar, techo, huella o **casa**, que es
la organización que celebra el comicio.

## Por qué

Muchos sistemas de recomendación persiguen la atención, y los mensajes
estridentes la captan con facilidad. En cambio, Polivoz busca los de mayor
consenso, con muchos juicios breves y públicos.

Como puntuar decenas de mensajes del 1 al 10 desbordaría a cualquiera, se elige
entre A y B. Cientos o miles de esas elecciones componen un orden de
preferencias. No es una encuesta: quien convoca puede plantear una pregunta,
pero las respuestas las escribe cada miembro.

Las simulaciones del diseño miden cuánto acierta el algoritmo (su índice de
liderazgo, §9.3.3 y Apéndice A). En ellas, con cien mil contribuciones, acierta
cuál es la de mayor consenso entre el 45 % y el 77 % de las veces, cuando al
azar acertaría una de cada cien mil. Con diez contribuciones, un tamaño más
cercano al de los comicios de la DEMO, acierta entre el 59 % y el 82 % de las
veces, frente a una de cada diez al azar.

La cifra más baja es la del caso más difícil, con menos comparaciones por
persona y contribuciones de calidad parecida. La más alta es la del más fácil,
con más comparaciones y calidades más desiguales.

En todas las simulaciones, votan tantas personas como contribuciones compiten.
Son votantes simulados, que comparten una misma escala de calidad, y no un grupo
real.

La autoría y el voto públicos son el precio de Polivoz, y también su argumento.
Según el diseño, la transparencia puede poner fin al miedo a fracasar (§5), y la
autoría pública aporta contexto y responsabilidad a la crítica (§8).
[El manifiesto](https://polivoz.org/#/manifiesto) y
[la metodología](https://polivoz.org/#/metodologia) de la DEMO lo desarrollan.

![El libro de Comparaciones de un comicio concluido, en la DEMO.](zovilop/imagenes/comparaciones.png)

*El libro de Comparaciones de un comicio concluido: cada duelo, con la fecha y
la hora en que se sirvió, la pareja, la elegida y el número de quien votó. Los
ID saltan de dos en dos, porque en el documento cada duelo ocupa dos filas, la
del emparejamiento y la del voto.*

## Estado

La DEMO se entrega tal cual y una sola vez, como semilla de un *software*
completo que podrá construir quien quiera, pues ni el diseño ni este código
ponen condiciones. Es un prototipo inacabado, sin garantías, planes ni plazos,
no un servicio que se pueda contratar.

La DEMO publicada es la de [polivoz.org](https://polivoz.org/), en la versión
del 1 de enero de 2027, la única de [`CHANGELOG.md`](CHANGELOG.md). Cualquier
otra dirección sirve una copia, que puede haber cambiado.

Antes de publicarse, pasó la batería entera de comprobaciones, que recorre las
pantallas de los cinco roles en un navegador real, como detalla
[su README](zovilop/pruebas/README.md#todas-una-por-una).

## En tu ordenador

Necesitas Node.js 22 (desde la 22.22.3), 24 (desde la 24.15.0) o 26 en adelante.
La de referencia es la 26, la que más soporte tiene por delante. Con cualquier
otra, incluidas la 23 y la 25, `npm ci` se niega a instalar.

Las comprobaciones piden además git y bash, que en Windows trae Git para
Windows. [Ejecución local](zovilop/README.md#ejecución-local) reúne las demás
órdenes.

<!-- arranque:inicio -->
Para ver la DEMO en tu ordenador, con el código ya descargado (`git clone` o el
ZIP que da GitHub) y desde la carpeta de este README:

```bash
# la carpeta de la aplicación
cd zovilop
# instala las versiones fijadas en package-lock.json
npm ci
# sirve la aplicación en http://localhost:4310
npm run dev
```

Para comprobarla deprisa, sin navegador ni servidor:

```bash
# la carpeta de la aplicación
cd zovilop
# unitarias, tipos y comprobaciones sin navegador: lo primero que ejecuta GitHub
npm run rapidas
```

Y con un navegador, en otra terminal y con la aplicación servida:

```bash
# la carpeta de la aplicación
cd zovilop
# navegador para las comprobaciones
npx playwright install chromium
# todas las comprobaciones, en una media hora con cuatro CPU
npm run pruebas
```
<!-- arranque:fin -->

## Contenido

| Ruta | Contenido |
|---|---|
| [`zovilop/README.md`](zovilop/README.md) | La DEMO: lo que le falta, cómo ejecutarla y dónde está cada regla; el sorteo y el formato de los documentos, para auditar un comicio, y en qué se aparta del diseño. |
| [`zovilop/funcionamiento.md`](zovilop/funcionamiento.md) | Qué hace la DEMO y por qué: la firma y el voto, las fases, los roles, el precio y lo que se publica. |
| [`zovilop/auditoria.md`](zovilop/auditoria.md) | La guía de auditoría: comprobar los documentos de un comicio sin la aplicación, con el verificador. |
| [`zovilop/manuales/`](zovilop/manuales/) | Un manual por rol y el vocabulario; la DEMO los enseña en [`#/manual`](https://polivoz.org/#/manual), sin entrar. |
| [`zovilop/pruebas/README.md`](zovilop/pruebas/README.md) | Las comprobaciones: qué vigila cada una y cómo se ejecutan. |
| [`zovilop/herramientas/`](zovilop/herramientas/) | Guiones de apoyo: verificar los documentos de un comicio, servir la aplicación, regenerar la documentación, sacar capturas, medir el estilo de los textos y explorar al azar. |
| [`zovilop/diseno/`](zovilop/diseno/) | Decisiones de diseño de la portada y del calendario, y la norma de estilo de los textos. |
| [`zovilop/src/`](zovilop/src/) | La aplicación: Angular, sin servidor y con el estado en el navegador. El sorteo, las huellas y la regla de mérito, que puntúa cada contribución, están en `src/services/nucleo.ts`. |
| [`.github/workflows/`](.github/workflows/) | Las comprobaciones de GitHub, que describe [En GitHub](zovilop/pruebas/README.md#en-github). |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Cómo se trabaja en el código, para quien lo continúe por su cuenta. |
| [`AGENTS.md`](AGENTS.md) | Lo imprescindible para los agentes de IA que trabajen en el código. |
| [`SECURITY.md`](SECURITY.md) | Quién podría alterar un comicio, qué lo delata y lo que nada delata. |
| [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) | Con qué espíritu se entrega. |
| [`CHANGELOG.md`](CHANGELOG.md) | Lo que trae esta versión, la única. |

## El diseño de origen

[El diseño](https://doi.org/10.5281/zenodo.18703650), Polivoz, consta de tres
ficheros (`.pdf`, `.R` y `.cpp`) que describen el algoritmo y lo evalúan por
simulación. Zovilop lo convierte en una aplicación y se aparta de él en una
veintena de puntos, que el
[README del proyecto](zovilop/README.md#relación-con-el-diseño-de-origen)
enumera con su motivo.

## Continuar la DEMO por tu cuenta

El código está en
[github.com/polivoz-org/zovilop](https://github.com/polivoz-org/zovilop). Aunque
no se piden opiniones ni se aceptan cambios, cualquiera puede llevárselo y
continuarlo por su cuenta.

## Cómo citar la DEMO

[`CITATION.cff`](CITATION.cff) contiene la ficha de la DEMO, con la que GitHub
compone la cita de «Cite this repository». Como esa cita omite el DOI del
diseño, añádelo
([10.5281/zenodo.18703650](https://doi.org/10.5281/zenodo.18703650)).

## Licencia

El código y la documentación de este repositorio se ofrecen bajo la licencia
0BSD, con el texto legal en [`LICENSE`](LICENSE). Así, cualquiera puede leer
cómo funciona, copiarlo y cambiarlo sin pedir permiso ni citar.

El diseño, Polivoz, es de dominio público (CC0 1.0 Universal). La DEMO no lleva
esa licencia porque CC0 deja fuera las patentes, y hay organizaciones que por
eso no la admiten en un programa.

Las dependencias (Angular, Tailwind, Playwright y el resto de
[`zovilop/package.json`](zovilop/package.json)) conservan sus licencias, como
los iconos de Heroicons ([MIT](zovilop/public/licencias/heroicons/LICENSE)) y
las tipografías Inter, Newsreader e IBM Plex Mono (SIL Open Font License). Quien
publique una copia tiene que conservar los textos de esas licencias, que el
paquete trae en `licencias/` y `3rdpartylicenses.txt`.
