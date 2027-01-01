# Comprobaciones

Las comprobaciones vigilan tres cosas: que las reglas del comicio se cumplan en
el servicio, y no solo en la pantalla; que la interfaz se lea y se use en
cualquier tamaño, con el ratón, el teclado o el dedo, y que la documentación
diga lo que hace el código. Las de las reglas llaman al servicio como podría
hacerlo cualquiera desde la consola del navegador, y exigen que se niegue cuando
corresponde.

Según lo que busques:

- para ejecutarlas, [Cómo se ejecutan](#cómo-se-ejecutan),
  [En GitHub](#en-github) y [Cuánto tardan](#cuánto-tardan);
- para escribir una, [Cómo esperan](#cómo-esperan) y
  [Qué son y qué no son](#qué-son-y-qué-no-son);
- para saber qué vigila una que falla,
  [Las reglas que más importan](#las-reglas-que-más-importan) y
  [Todas, una por una](#todas-una-por-una);
- para buscar fallos sin afirmar nada,
  [Herramientas exploratorias](#herramientas-exploratorias).

<!-- indice:inicio -->
- [Cómo se ejecutan](#cómo-se-ejecutan)
  - [Las unitarias](#las-unitarias)
- [En GitHub](#en-github)
- [Cuánto tardan](#cuánto-tardan)
- [Cómo esperan](#cómo-esperan)
- [Qué son y qué no son](#qué-son-y-qué-no-son)
- [Herramientas exploratorias](#herramientas-exploratorias)
- [Las reglas que más importan](#las-reglas-que-más-importan)
- [Todas, una por una](#todas-una-por-una)
<!-- indice:fin -->

## Cómo se ejecutan

Las comprobaciones recorren la aplicación entera, que tiene que estar servida, y
se ejecutan desde `zovilop/`:

```bash
# en una terminal
npm run dev
# en otra
npm run pruebas
# solo algunas
npm run pruebas firma cotejo
# solo las que no abren navegador, sin servidor
npm run pruebas -- --sin-navegador
```

`npm run dev` sirve en el puerto 4310, donde mira el ejecutor de las
comprobaciones (`ejecutar.mjs`). Antes de lanzar la primera, el ejecutor busca
un Chromium (el de Playwright o, si falta, uno de `PLAYWRIGHT_BROWSERS_PATH` o
del sistema) y comprueba que arranca y que la aplicación responde. La cabecera
de la ejecución indica qué navegador usa y avisa si no es el que espera
Playwright, porque, con otra compilación, las que miden píxeles pueden obtener
otro resultado.

Durante el desarrollo, ejecuta solo las comprobaciones que miran tus cambios,
con el ejecutor (`npm run pruebas techo`) o sueltas (`node pruebas/techo.mjs`).
Las que no abren navegador, como `node pruebas/nucleo.mjs`, no necesitan
servidor y tardan segundos.

Durante la ejecución, no conviene guardar ningún fichero de los que se sirven
(`main.ts`, `src/`, `index.html`, los manuales, `public/` o
`herramientas/verificar.mjs`). `npm run dev` lo recompila y lo cambia en las
pestañas abiertas, casi siempre recargándolas, y la comprobación que iba por la
mitad falla. En cambio, las comprobaciones y las demás herramientas no se
sirven, y se pueden tocar.

Las variables de entorno ajustan la ejecución:

- `ZOVILOP_CHROME` fija el navegador; `ZOVILOP_MOTOR`, el motor (`chromium`,
  `firefox` o `webkit`), y `ZOVILOP_URL`, la dirección.
- `ZOVILOP_PLAZO` fija el plazo de cada comprobación en segundos, media hora por
  defecto y como mucho 2.147.483, el máximo de `setTimeout`. La que lo agota
  falla e indica por dónde iba. Antes, un vigía de `comun.mjs` da por fallida la
  que lleva un minuto con la pestaña sin contestar, y anota en qué pantalla
  estaba.
- `ZOVILOP_PILA=1` añade al aviso del vigía la pila de JavaScript. Como activa
  el depurador en cada pestaña, todo va más despacio.
- `ZOVILOP_REGISTROS` indica una carpeta donde el ejecutor deja la salida
  completa de las que fallan. La integración continua (CI) la publica junto al
  registro del servidor.
- `ZOVILOP_AZAR` pide a la unitaria `azar` otras historias, para explorar a
  mano: `7:500` es la de la semilla 7 con quinientos actos, y `1-40:500`, las de
  las cuarenta primeras, una tras otra.
- `ZOVILOP_MIL=1` añade a `diseno` la fila de mil contribuciones y las cifras de
  la divergencia «propia».
- `ZOVILOP_ESPERAS=1` enseña cada espera de una comprobación suelta.
- `ZOVILOP_NODE_DEL_VERIFICADOR` fija con qué Node ejecuta el verificador la
  unitaria `verificar`.

Una comprobación falla si sale con un código distinto de cero, si escribe un
renglón `FALLO`, si la corta una señal o si no afirma nada. El resumen recoge,
de cada una que falla, hasta cuatro renglones `FALLO` con su sección, y de la
que se interrumpe por un error, cuál y dónde iba.

En segundos, `npm run tipos` comprueba el TypeScript, pero de las plantillas se
encarga `compila`, con `strictTemplates` y sin admitir ningún diagnóstico. Los
módulos puros, los que funcionan sin Angular, se compilan aparte, con
`tsconfig.puros.json`, que rechaza lo que Node no puede borrar al cargarlos.

`npm run rapidas` encadena lo mismo que el trabajo sin navegador de GitHub (las
unitarias, los tipos y las comprobaciones que no abren navegador) y se detiene
si fallan las unitarias o los tipos. Como no necesita navegador ni servidor,
ejecútalo antes de subir un cambio.

### Las unitarias

Las unitarias son otra familia, la de [`tests/`](tests/). No las ejecuta
`npm run pruebas`, sino el ejecutor de pruebas de Node (`node --test`), sin
navegador ni servidor:

```bash
# las unitarias
npm run unitarias
# una sola
node --test pruebas/tests/publicacion.test.mjs
```

No manejan la aplicación, sino que transpilan un componente o un módulo suelto,
lo cargan con un `@angular/core` simulado y comprueban su lógica (la navegación,
el teclado de la barra de confirmación, la búsqueda). Así aíslan piezas que una
comprobación del producto entero no alcanza, y tardan segundos. De transpilar y
cargar se encarga `tests/arnes.mjs`, que no es una prueba.

Solo se simula lo que no funciona en Node sin el resto de Angular, que son los
decoradores, las entradas (`input`), lo que espera al pintado (`viewChild`,
`effect` y `afterNextRender`) y la inyección (`inject` y sus fichas). En cambio,
las señales sí son las suyas, porque un `computed` simulado, recalculado en cada
lectura, daría por buena una derivada que en la aplicación quedaría desfasada.
Por lo mismo, el doble del servicio ofrece señales donde la pantalla las lee.

Diez, como `acceso`, `navegacion` o `perfil`, cargan una pantalla o una de sus
piezas. Otras, que no simulan Angular, cargan módulos que no lo importan:
`agenda` prueba el fichero de calendario que cada cual se lleva; `calendario`,
en qué fase cae un comicio, y `convocatoria`, el texto con que se difunde.
`recordatorios` prueba los avisos que enumera el perfil; `signos`, que ningún
renglón separe una cifra de su unidad, y `estilo`, cada regla de sí o no de la
norma y la medida de la prosa.

Tampoco lo simulan `libro-publicado`, `lista-publicada` y `registro-publicado`,
que rehacen las comprobaciones de Transparencia desde el archivo que ofrece
descargar:

- el libro de Comparaciones;
- la lista de Contribuciones, con sus sales y sus hojas, y la congelada;
- el número de cada contribución y de cada persona;
- la cadena del registro administrativo, con sus dos sellos, y el censo que se
  deduce de él.

`sesion` comprueba el validador del estado guardado, la única entrada del
servicio, pues de `sessionStorage` vuelve JSON sin tipos.

Cinco cargan el servicio real, con sus módulos puros:

- `fachada` abre y cierra la sesión, mueve el día, guarda, repone y descarta lo
  guardado, y hace latir el reloj a mano. Finge la pestaña en `sesion.ts`, por
  donde la fachada toca el almacén. Prueba cada acto que espera a guardarse con
  un almacén que no deja escribir nada, otro lleno y otro al que le falta un
  carácter. En ninguno se da el acto por hecho ni queda nada a medias, y el
  aviso sigue ahí. Comprueba también:
  - que cada acto se niega, sin cambiar nada, si su regla da un motivo;
  - que un borrador que no cabe se avisa;
  - que el olvido tacha el nombre en los borradores ajenos;
  - que los testigos se guardan con el cierre o no se guardan;
  - que dos registros de la misma **casa** (la organización que celebra el
    comicio) contienen sus actas comunes en el mismo orden, con la misma sal y
    la misma hoja, como promete el README para compararlos;
  - que ninguna huella confirma un nombre, aunque se prueben todos los de la
    casa en las actas y en la contribución que tachan varios olvidos.
- `verificar` fabrica con esa fachada los cinco documentos de un comicio y
  ejecuta sobre ellos `herramientas/verificar.mjs`, que no importa nada de la
  aplicación. Exige que cuadren enteros:
  - los de un comicio concluido, también tras un olvido en plena Votación, tras
    el cierre o con el techo bajado por un olvido;
  - los de uno en que algo se firma con el día de la DEMO movido atrás;
  - los de un comicio convocado aparte, con su propio ámbito;
  - los de uno con un nombre o un vínculo que contiene los signos con que las
    actas separan sus partes (dos puntos, una flecha, un punto entre espacios);
  - los comprobantes de quien votó y firmó.

  También los de uno a la escala del diseño, Polivoz
  ([10.5281/zenodo.18703650](https://doi.org/10.5281/zenodo.18703650)), con mil
  contribuciones y veinte mil votos, que tiene que auditar en menos de un
  minuto, con cada emparejamiento rehecho del sorteo. Con los tres que se
  descargan mientras se vota (el censo, el registro y la lista congelada),
  comprueba lo que puede, deja lo demás sin comprobar y sale con 2. En los dos
  casos, el informe acaba con el recuento que cita la guía de auditoría.

  Después toca cada documento como lo haría quien quisiera colar algo (un voto
  del revés, otra semilla, una firma ajena al censo…), también rehaciendo las
  hojas, las cadenas y los sellos. Cada cambio lo tiene que delatar la regla
  rota o el comprobante que lo ve. Donde solo una regla lo delata (un olvido
  fingido, un acta de quien no podía firmarla, un voto tras el cierre…), debe
  fallar ella sola, pues, si dejara de mirar, nada más lo vería.

  Lo que no se puede comprobar se avisa sin fallar, como la huella de un censo
  en que un olvido tachó una fila o un calendario de una zona horaria que ese
  Node no conoce. Con `--estricto`, sale con 2. Sin uno de los cinco documentos,
  sus reglas quedan sin comprobar, ni en verde ni por fallo, y uno suelto falla
  solo por lo que se ve en él.

  Cada informe pasa además por una criba, que no deja un plural pegado a un 1 ni
  una cifra sin leer. El verificador se ejecuta dentro de la propia prueba y,
  con `ZOVILOP_NODE_DEL_VERIFICADOR`, en un proceso de ese Node, que no necesita
  cargar la aplicación, para probar el más antiguo que admite.
- `azar` encadena actos de todos los roles sin guion (altas, cotejos, firmas,
  votos, olvidos, nombramientos, convocatorias…), con el día de la DEMO movido
  adelante y atrás y el reloj real que corre. Cada semilla repite siempre la
  misma historia.

  Tras cualquiera, recargar tiene que dejar el mismo estado, y cada acto con
  plazo debe llevar una hora de la fase en que cabía. Los documentos de cada
  comicio tienen que pasar además el verificador y las reglas de Transparencia,
  sin que la huella de ningún acta ni contribución confirme el nombre de quien
  se fue. Si algo falla, indica la semilla, el acto y los anteriores.
- `referentes-publicados` fabrica igual el censo, Contribuciones, el libro y
  Referentes, y los comprueba como Transparencia. En un comicio concluido,
  también tras un olvido, la clasificación, la participación y la visibilidad se
  deducen del libro, pero ya no con otra puntuación, otra firma, dos puestos
  cambiados, otra cuenta con voto u otro suelo.
- `transparencia` cambia datos de esa fachada (un voto, una persona del censo,
  un duelo, la semilla), como podría hacerlo quien la guarda. La cabecera de la
  sala debe indicar qué falla y en qué documento, y callar cuando un olvido o un
  cambio de nombre lo explican. Rehace también el sorteo, con un olvido en plena
  Votación y con filas tocadas.

`ejecutor` lanza `ejecutar.mjs` con un `playwright` falso para comprobar sus
argumentos, su veredicto y sus resúmenes. Prueba también la vigilancia de cada
pestaña, que está en `comun.mjs`. `argumentos` prueba aparte el lector de
opciones de las herramientas, que sale con el código 2 ante una opción que no
encaja.

## En GitHub

GitHub ejecuta las comprobaciones con `.github/workflows/comprobaciones.yml`:

- **Con cada subida a `main` y a la rama de un *pull request* (PR)**, ejecuta lo
  mismo que `npm run rapidas`. Las comprobaciones las elige el ejecutor
  (`--sin-navegador`), así que una nueva entra sin tocar el flujo. Un paso que
  falla no oculta el resultado de los demás.

  La unitaria del verificador lo ejecuta también con el Node más antiguo que
  admite, el 16.9, porque quien audita usa el que tenga. Al avanzar `main` y a
  mano, `diseno` añade la fila de mil contribuciones. Una rama sin *pull
  request* no se comprueba, para no comprobar dos veces cada subida.
- **Con las demás versiones de Node**, repite lo mismo en otro trabajo, con la
  última de cada versión mayor que admite `engines`, porque las comprobaciones
  dependen de cómo borra Node los tipos y de sus datos de zonas horarias, que
  fijan las fronteras del calendario. Ningún otro depende de este, así que un
  fallo propio de una de ellas no frena los de navegador.
- **La auditoría de dependencias** ocupa un trabajo propio, que lee
  `package-lock.json` sin instalar nada. Puede fallar sin cambios en el código,
  el día que se publique un aviso, y tampoco depende de ella ningún trabajo.
- **En cada *pull request***, ejecuta además los recorridos críticos, y todas si
  el PR toca algo que comparten todas las pantallas o todas las comprobaciones:
  - las dependencias o la versión de Node;
  - los estilos compartidos o las piezas de `src/components/ui/`;
  - la raíz de la aplicación (`main.ts`, `src/app.routes.ts`, `index.html` y
    `src/app.component.ts`);
  - `comun.mjs` o `ejecutar.mjs`;
  - la siembra (`src/services/datos-demo.ts`) o la configuración de la
    compilación.

  Los recorridos críticos son estos:

  <!-- criticas:inicio -->
  `acceso`, `ambito`, `firma`, `eleccion`, `espera`, `reposo`, `fase`,
  `recarga`, `olvidocasa`, `nombres`, `clave`, `guardia` y `paquete`.
  <!-- criticas:fin -->

  Otros cambios añaden comprobaciones a los recorridos críticos:
  - Un PR que toca el servicio (`src/services/`) añade las que cazan en él los
    fallos que los recorridos no ven:

    <!-- del-servicio:inicio -->
    `cerrojos`, `techo`, `factura`, `correo`, `dialogo`, `permisos`, `altas`,
    `rechazo`, `apreton`, `ajustes`, `puertas`, `secreto`, `cotejo`,
    `caducidad`, `marco`, `rotacion`, `sello`, `rehacer`, `sorteo`, `libro` y
    `afectada`.
    <!-- del-servicio:fin -->
  - Uno que toca `public/` (el icono, su copia en PNG para iOS y el manifiesto)
    o `herramientas/icono.mjs`, que genera esa copia, añade `ajustes` y
    `concordancia`.
  - Uno que toca los manuales (`manuales/`) añade `manuales`, que los compara
    con el servicio, y las que miden su texto pintado (`medida`, `enteras`,
    `desborde` y `movil`). La guía de auditoría (`auditoria.md`) añade solo
    la primera, que también la compara.
  - Uno que toca una sala con comprobaciones propias, como Transparencia,
    Comunicación o la votación, las añade. Añade también, como exige `compila`,
    las que importan sus módulos para calcular el valor esperado (como el
    comicio de ejemplo de la portada) o leen su texto (como la ayuda).
  - Uno que cambia o añade una comprobación la ejecuta también.

  La lista se deduce de los ficheros que cambia el PR, con el origen de los
  movidos. Si git no puede decir cuáles son, el paso falla en vez de ejecutar
  solo los recorridos críticos. La regla está en `herramientas/seleccion.mjs`,
  que `compila` prueba.

  En local, esa herramienta enumera qué comprobaciones ejecutaría el PR de una
  rama, y por qué. Cuenta también los cambios sin confirmar:

  ```bash
  # las que ejecutaría el PR
  node herramientas/seleccion.mjs --desde origin/main
  ```
- **Cuando `main` avanza**, se ejecutan todas. Entre ellas, las que afirman
  medidas del texto pintado son las primeras que pueden diferir entre GitHub y
  local: `manuales`, `documentos`, `guias`, `ranuras`, `movil`, `calles`,
  `enteras`, `medida`, `respaldo`, `tapado`, `orden`, `casillas`, `dedo`,
  `desborde`, `ajustes` y `comicios`. El navegador no es la misma compilación, y
  el sistema pone los caracteres que no traen las tipografías de la DEMO. Otras
  leen también cajas del navegador, con más holgura, y un fallo suyo solo en
  GitHub puede venir de lo mismo.

  `barrido`, `acceso`, `eleccion` y `firma` se ejecutan también con el Firefox y
  el WebKit de Playwright (`ZOVILOP_MOTOR=firefox` o `webkit`, también a mano).
  Lo hacen en un trabajo informativo, cuyo fallo se ve, pero no pone la
  ejecución en rojo. Lo que solo ofrece Chromium, con su protocolo de
  depuración, como la letra del navegador o la red lenta, queda para las demás.

  En los tres, la barra de desplazamiento no ocupa sitio. Playwright la oculta
  en Chromium y en Firefox, y `nuevaPagina` la oculta en WebKit, que con ella
  maquetaría a 1024 px como a 1018.
- **Los trabajos con navegador** sirven la aplicación con
  `herramientas/servir.mjs`, que espera a que responda. El de la batería llama
  al ejecutor con `--con-navegador`, que omite las que no abren navegador,
  porque ya han pasado, con el mismo código, en el trabajo del que depende.
- **Al avanzar `main` y en los PR que tocan algo que se ve en las capturas**, la
  batería saca además una tanda corta de capturas, en tema claro y a 390 px.
  Cuentan como tales los cambios en lo que comparten todas las pantallas, en las
  salas, en el servicio y su siembra, en los manuales, en `public/` y en
  `herramientas/capturas.mjs`.

  La regla es `CAPTURAS`, también en `herramientas/seleccion.mjs`, y la misma
  orden, con `--capturas`, la aplica en local. La tanda no afirma nada, pero
  falla si algún escenario no se deja capturar. Las capturas se guardan como
  artefacto del trabajo, para la revisión.
- **A mano**, desde la pestaña «Actions», se ejecutan todas o las que se pidan,
  en la rama que se elija, para que pase por todas antes de integrarse.
- **Cada semana**, ejecuta lo que no abre navegador, con la auditoría, que puede
  traer avisos nuevos aunque el código no cambie. GitHub suspende esta ejecución
  en un repositorio público que pasa sesenta días sin actividad, y se reactiva
  en la pestaña «Actions».

Como no afirman nada sabido de antemano, `estropear` y la sonda no se ejecutan
en GitHub, sino a mano, antes de publicar, con la aplicación servida y las
variantes que convenga (`--tactil`, `--teclado`, `--sin-almacen`, otra zona
horaria, otro día…).

En cada paso que lo usa, el ejecutor escribe también su resumen en la página de
la ejecución (`GITHUB_STEP_SUMMARY`, que pone GitHub). Contiene el veredicto, el
detalle de las que fallan, como en la consola, y, plegados, el tiempo y el
resultado de cada una.

## Cuánto tardan

Casi todas recorren pantallas en un navegador, y su duración depende de la
máquina. La más lenta es `legible`, que mide el contraste de cada texto en las
pantallas de los cinco roles, en los dos temas y con más contraste. El plazo que
el ejecutor da a cada una (`ZOVILOP_PLAZO`) está pensado para ella.

Tras ella, `accesible`, `ajustes`, `movil`, `eleccion`, `documentos` y
`cerrojos` tardan varios minutos cada una, y su cabecera explica en qué se les
van. La batería entera no debe pasar de unas dos horas de CPU, una media hora
con cuatro.

El ejecutor lanza tantas a la vez como CPU haya, y `npm run pruebas -- --jobs N`
fija otro número. Los resultados aparecen según terminan, y al final, lo que ha
tardado la batería.

## Cómo esperan

Las comprobaciones esperan a la condición que les interesa, no un plazo fijo
(`waitForTimeout`, o un `setTimeout` que resuelve una promesa). Si una falla en
otra máquina, alargar la espera solo desplaza el problema y alarga la batería.

**Las esperas de quietud consultan también al enrutador.** Desde una página que
ya está en `URL`, `page.goto(URL + '/#/algo')` no desmonta el documento y, si la
ruta es de carga diferida, Angular deja montada la pantalla anterior, quieta,
mientras carga su trozo. Por eso `quieto`, `asentado` y `desplazamientoAcabado`
exigen que no haya navegación en curso y que la barra de direcciones esté en la
ruta pedida (`ALCANZADA`, en `comun.mjs`).

Como las demás esperas no lo miran, tras navegar, `hasta` sigue a un `quieto`, o
su condición nombra algo que la pantalla anterior no tiene.

Hay una primitiva para cada momento, además de las esperas fijas:

- **`quieto(p)`**, después de navegar. Exige que `main` tenga contenido antes
  de empezar a contar, porque una pantalla vacía también está quieta, y que no
  se declare ocupada (`aria-busy`). Tras ella sobra un `asentado`.
- **`asentado(p, ms)`**, después de pulsar o teclear. Si el efecto del clic
  tarda, la pantalla anterior sigue quieta, así que compara la firma de la
  pantalla (cuánto texto y cuántos nodos) con la de la espera anterior. `ms` no
  es una espera, sino el límite si el clic no cambia nada, contado en sondeos
  para que una máquina cargada conceda más tiempo.
- **`dosFotogramas(p)`**, tras un cambio que no toca el DOM, como desplazar la
  ventana, apartar el ratón, añadir una hoja de estilos o cambiar el ancho
  (`alAncho`, que espera además la quietud). En el primer fotograma, responden
  los oyentes y los observadores, y en el segundo, ya se ha pintado lo que
  cambiaron.
- **`desplazamientoAcabado(p)`**, tras un desplazamiento suave. Vuelve cuando la
  ventana y lo enfocado, incluidas las cajas que se desplazan por su cuenta,
  llevan tres fotogramas sin moverse. Si acaban de moverse, pide además un rato
  de quietud y, donde el motor lo da, el aviso de que han parado (`scrollend`).
  Como el desplazamiento suave tarda en arrancar, espera también a que empiece,
  y un segundo quieto significa que no tenía adónde ir.
- **`transicionesAcabadas(p)`**, antes de leer un color o una opacidad. Los
  fundidos no tocan el DOM, y un color leído a medias aparece en oklab o con
  otra opacidad. Vuelve cuando no queda en marcha ninguna animación que acabe.
- **`hasta(p, condición)`**, cuando se sabe qué estado toca (el duelo servido,
  el botón apagado, el diálogo cerrado con el foco de vuelta). `asentado` no
  distingue dos estados con la misma forma («concierne a 2 personas» y «a 3»),
  pero `hasta` pregunta por el estado y vuelve en cuanto llega, o devuelve
  `false` y deja que falle la aserción. `hastaQueElServicio` pregunta lo mismo
  al servicio.
- **`ventana(p, ms, motivo)`**, para mirar un rato que algo no pase, como un
  contador que sigue subiendo, la pantalla recargada que salta o la región viva
  que habla durante la cuenta atrás. Ninguna condición dice cuándo dejar de
  mirar, así que es una espera fija, y `compila` exige su motivo.
- **Esperas fijas**, las menos. Unas miden los píxeles de un difuminado, que no
  toca el DOM, y preguntarle contestaría antes de tiempo. Las demás imitan un
  ritmo o una demora, como la pausa entre dos pulsaciones de la confirmación
  deslizante, un doble clic, un dedo posado en un rótulo y dos tardanzas
  impuestas a propósito. Cada una anota su motivo al lado, como exige `compila`.

Como la firma de la pantalla solo habla del DOM, no sabe si una operación larga
ha terminado. Así, en `olvidocasa`, la barra que confirma el olvido cambia la
pantalla enseguida, pero el trabajo acaba segundos después. Por eso se espera a
su efecto, que la sesión se cierre.

Para ver qué hace cada espera, ejecuta la comprobación suelta con
`ZOVILOP_ESPERAS=1` (el ejecutor solo enseña la salida de las que fallan):

```bash
# suelta, con el detalle de cada espera
ZOVILOP_ESPERAS=1 node pruebas/olvidocasa.mjs
```

Cada espera indica desde qué renglón se pidió, cuánto tardó, si acabó porque la
pantalla cambió o por techo, y con qué firmas. Cada `hasta` indica además si
llegó, y cada ventana, qué mira. Un `hasta` cuya condición lanza un error lo
declara siempre.

Al terminar, un resumen de los `asentado` por sitio marca los que acaban siempre
por techo, que no esperan nada y conviene cambiar por la primitiva que
corresponda.

## Qué son y qué no son

**Casi ninguna es una prueba unitaria.** Manejan un navegador con Playwright,
entran por la pantalla de acceso con un rol y una fase, y desde ahí llaman al
servicio y leen el DOM. Son lentas y sensibles a los cambios de interfaz, pero
comprueban el producto entero, no una función aislada.

Unas pocas no abren navegador:

- `compila` mira lo que el navegador no ve: si la aplicación compila para
  producción y qué contiene el paquete (`paquete`). También lee el código
  fuente, con un módulo de `compila/` por tema:
  - el sistema de diseño (`diseno`);
  - lo que se decide en un solo sitio (`un-solo-sitio`);
  - el flujo de CI (`flujo`);
  - la prosa de los README frente al código (`documentacion`);
  - las normas del código fuente (`fuente`);
  - las de las propias comprobaciones (`guiones`).
- `nucleo` y `reglas` comprueban funciones deterministas, que no dependen de una
  sesión ni de una pantalla. `nucleo` mira la huella, el CSV, el barajado y el
  emparejamiento ponderado, y `reglas` mira a quién concierne un comicio, qué
  cuenta como voto y qué marco y qué configuración son admisibles, entre otras.
- `escenario` comprueba que los datos con que arranca la DEMO describen algo
  posible y son los mismos cualquier día, pues, con el reloj medio año más
  tarde, solo se mueven sus fechas, no las hojas ni el reparto del libro.
- `diseno` no pregunta si el servicio se niega cuando debe, sino si el algoritmo
  se comporta como el del diseño de origen. Es la única que contrasta el sorteo
  con cifras ajenas a este proyecto.

  Simula mil quinientos comicios por cada una de tres ratios y compara los seis
  índices del §9.3 con los que el diseño publica en su Apéndice B, que calculó
  otro simulador, escrito en R y C++. Lo hace con los dos sorteos, el del
  diseño, que no mira quién vota, y el de la DEMO, que no le propone a nadie la
  suya. Con `ZOVILOP_MIL=1` compara además la fila de mil contribuciones, con
  diez comicios por ratio y los cuatro índices que se miden en cada comicio. Y
  vuelve a medir cuánto acierta la regla según la Metodología.

Para comprobarlas así, las funciones deterministas están fuera de la clase del
servicio, en módulos sin Angular como `src/services/nucleo.ts`. Node carga
TypeScript borrando los tipos, y no admite un `@Injectable`, un «enum» ni una
importación de tipos sin marcar. `npm run tipos` vigila el «enum» y la
importación, y `compila` carga cada módulo puro, que con un decorador no se
cargaría.

**Ninguna comprobación usa un lector de pantalla.** Las que miran la
accesibilidad, como `accesible`, `orden` o `nombres`, leen el árbol de
accesibilidad y el DOM, y cada lector los interpreta a su manera. Por eso lo que
se oye lo revisa una persona, a mano, con NVDA, VoiceOver y TalkBack, al firmar,
al votar y al ejercer el olvido.

**Los errores imprevistos también son fallos.** Cada pestaña que abren se vigila
(`vigilar`, en `comun.mjs`), también la que se abre desde otra. Se vigilan las
excepciones de la página; los errores y avisos de la consola, los del navegador
y los de Angular, como el NG0100; los recursos que no llegan, y el bucle de
ResizeObserver, que el navegador no lleva a la consola.

Con cualquiera de ellos falla la comprobación que lo vio, aunque sus aserciones
pasen. Lo que Firefox atribuye al código del propio Playwright (Juggler, en
`chrome://juggler/`) no cuenta, porque no procede de la DEMO.

**Manipulan el estado y lo devuelven.** Varias necesitan una situación que los
datos sembrados no traen (un alta declinada, una contribución retirada), y la
fabrican escribiendo en el almacén del servicio.

Escriben en un comicio o una casa, por su identificador (`enComicio`, `enCasa`);
en un miembro de una casa, por su nombre (`enMiembro`), o en la sesión
(`_sesion`). El estado es de la pestaña y se va con ella al cerrarla, pero si
otra parte sigue en la misma, lo fabricado se deshace antes.

Si lo fabricado cambia lo que un comicio ya publicó (su lista o su censo
congelados, su libro cerrado) y tiene que constar como publicado, le quitan esa
frontera y dejan que se escriba otra vez (`alDia`).

**Cada una explica por qué existe.** La cabecera de su fichero indica qué vigila
y por qué importa, para decidir, cuando falla, si se arregla ella o el código.
Una nueva empieza por ahí, pide `ok` y `fin` a `banco()` (`comun.mjs`) y, si
vigila una sala, entra en `REGLAS` (`herramientas/seleccion.mjs`).

## Herramientas exploratorias

Un guion que solo escribe observaciones termina en cero y parece aprobar, así
que `ejecutar.mjs` cuenta las aserciones de cada comprobación y rechaza la que
no tiene ninguna.

Lo exploratorio, que no sabe de antemano qué encontrará, está en
`herramientas/`:

- `capturas.mjs` fotografía las pantallas y mide el contraste de sus textos y
  controles con el medidor de `legible` (`MEDIDOR`, en `comun.mjs`). Cada
  escenario declara qué debe verse en él. Si la ruta redirige o eso no se ve, no
  lo fotografía y la tanda acaba con error.
- `sonda.mjs` recorre la aplicación al azar, entrando con cada rol y fase, y
  pulsa, escribe, va atrás y cambia el ancho. Tras cada paso, apunta los
  indicios de un fallo, como un error en la consola, un «undefined» a la vista,
  una referencia ARIA rota, el foco perdido o tapado o algo que se sale de su
  caja. Su recorrido fijo, «Votar», vota una docena de veces con el procesador
  frenado y mide cuánto tarda en pintarse la respuesta a confirmar un voto y a
  cambiar de pantalla, sin umbral, para comparar antes y después de un cambio.
- `estropear.mjs` guarda una sesión, le cambia un valor sin cambiarle el tipo,
  la carga y recorre las pantallas, por si algo que la validación deja entrar
  rompe alguna.
- `estilo.mjs` mide la prosa de cada documento (la longitud de sus oraciones,
  sus signos, su legibilidad) frente a las bandas de su género
  (`diseno/estilo.md`). `compila` hace cumplir sus reglas de sí o no.

Un hallazgo solo indica dónde mirar, y si es un fallo, se arregla y se añade
como aserción a una comprobación.

## Las reglas que más importan

Las comprobaciones de esta tabla miran las reglas del comicio en el servicio,
donde se deciden. La tabla resume qué impide cada una, y la cabecera de su
fichero lo detalla. Las comprobaciones de la interfaz están en
[Todas, una por una](#todas-una-por-una).

| Comprobación | Qué impide |
|---|---|
| `firma` | publicar en nombre de otra persona, sin la cuenta activada, como Técnico o con la lista congelada, y borrar la contribución ajena |
| `puertas` | entrar en la casa de otra organización, desplegar una sin ser del personal del servicio, asignarse un rol o repartirlos |
| `guardia` | que la visita del Técnico se anuncie sin que él la vea ni pueda terminarla, que se abran dos a la vez o que siga de visita quien dejó de ser Técnico |
| `secreto` | leer el código personal de otra persona en el estado de su cuenta, en el censo de su casa o en el del servicio |
| `cotejo` | cotejarse a sí mismo, dejar sin activar la cuenta de quien ya votó y tocar el censo publicado |
| `permisos` | que un roce de la rueda sobre el selector destituya a alguien, que ceder el gobierno de una casa no diga a quién releva, o que un rol de confianza vaya a una cuenta sin cotejar |
| `techo` | votar por encima del techo, común a todo el censo para que publicar no cueste votos |
| `espera` | emitir el voto antes de que el duelo cumpla sus treinta segundos, por cualquier camino |
| `reposo` | firmar antes de que la sala de publicación cumpla sus cinco minutos, por cualquier camino |
| `cerrojos` | votar dos veces el mismo duelo, sin la cuenta activada o fuera de plazo; arbitrar en causa propia; escribir a otra organización o leer lo suyo; leer lo que el rol, la fase o un alta sin cotejar no permiten, o que una lectura pública cambie cuando otra persona pide un duelo, vota o edita |
| `ambito` | declarar un comicio restringido a ningún vínculo, que no concerniría a nadie y, abierta la Publicación, ya no podría corregirse |
| `marco`, `clave`, `rotacion` | configurar fuera del marco del servicio, y que la clave de alta se reparta o se renueve mal |
| `caducidad` | que la exposición pública sea perpetua, o que quien organiza mueva el plazo del olvido programado |
| `documentos`, `libro`, `actas` | que un documento público no cuadre con lo votado sin que la sala lo advierta, que se imprima a medias, que comprobar lo propio exija buscarlo a mano, que el servicio reescriba una fila sin que el acuse lo delate, o que quien votó o firmó no pueda llevarse sus comprobantes |
| `sello` | que se altere el libro sin dejar rastro, que un olvido se confunda con una manipulación o explique un documento que no muestra su rastro, que un registro rehecho con sus dos sellos no lo delate el testigo del dispositivo, o que la semilla se sirva antes del cierre o no corresponda a la huella que la comprometía |
| `rehacer` | que el libro prometa un sorteo que no lo produjo, o que la cadena de eslabones no se pueda rehacer con un SHA-256 ajeno a la aplicación. Un sorteo escrito aparte, con la semilla publicada, tiene que producir los mismos emparejamientos y la misma clasificación, también tras un olvido |
| `sorteo` | que la sala explique el emparejamiento con cifras que no son las reales, que revele los pesos de las dos contribuciones que alguien tiene delante, o que el lado de cada una dependa de su mérito y no de una moneda |
| `altas` | que el registro administrativo cuente una historia imposible, o que una cuenta del censo no tenga las actas por las que entró |
| `escenario` | que los datos con que arranca la DEMO (los censos, las contribuciones, las actas y los dos libros), que no han pasado por el servicio, describan algo que este no habría admitido, o que cambien con el día en que se abre más allá de sus fechas |
| `reglas` | que una regla del comicio se rompa sin que nadie lo note hasta que `main` avance: a quién concierne un comicio, qué cuenta como voto, cuál es el techo de votos, qué configuración es admisible, quién nombra a quién, cuánto cuesta un comicio o qué se lleva quien ejerce el olvido, o que el servicio deje de escribir algún tipo de acta |
| `nucleo` | que la huella deje de ser la de la norma, que el CSV deje de escapar una comilla, que el barajado deje de repartir por igual, o que el sorteo deje de seguir al mérito o se sesgue de lado |
| `recarga` | que la aplicación recuerde al recargar algo distinto de lo que guardó, o que un estado guardado que ya no sirve deje la pantalla a medias en vez de descartarse. El estado se guarda en `sessionStorage`, en la clave `zovilop-estado`, con su versión dentro (`VERSION_DEL_ESTADO`), como el fichero de la sesión |

Casi todas se saltan la pantalla y llaman al servicio, y lo que así no aparece
se busca de otros modos:

- **Escribir y releer la documentación.** Describir lo que hace la plataforma
  obliga a comprobarlo. Lo que un manual necesita advertir suele ser lo que el
  producto debería impedir.
- **Comparar lo que la pantalla ofrece con lo que el servicio admite.** Saltarse
  la pantalla encuentra lo que el servicio deja pasar sin deber, pero no lo que
  niega sin motivo. Una guarda de más no rompe nada visible, y cierra un camino
  legítimo.
- **Comparar el código con el diseño, punto por punto.** Cuando una regla habla
  de proporciones, como la de no sesgar el lado en que aparece cada
  contribución, la comprobación tiene que contar.
- **Hacer lo que haría quien audita.** Preguntar al servicio no basta si
  contesta bien a todo. Por eso `rehacer` usa su propio sorteo, escrito aparte,
  y el registro administrativo se lee de arriba abajo, preguntando si su
  historia pudo ocurrir.

## Todas, una por una

Esta tabla, que reescribe `npm run documentacion`, nombra cada una con la
primera frase de su fichero.

<!-- comprobaciones:inicio -->
| Comprobación | De qué va |
|---|---|
| `accesible` | Un auditor automático de accesibilidad no encuentra infracciones en ninguna pantalla. |
| `acceso` | La pantalla de acceso, rol y después fase, no nombra ninguna organización: cada rol llega a donde debe y cada fase, a la casa que la enseña. |
| `actas` | El registro administrativo se consulta por texto, por materia y por actor. |
| `afectada` | A quien concierne un acta del registro se le dice en su Inicio: quién la firmó y cuándo, qué hizo, qué le cambia y a quién escribir si algo no le cuadra. |
| `ajustes` | Los ajustes del aparato se aplican al elegirlos y siguen puestos al volver. |
| `altas` | Los documentos publicados cuentan una historia posible de cada cuenta. |
| `ambito` | El Anfitrión convoca comicios en su casa y declara a quién concierne cada uno, y de ese ámbito se deriva el censo. |
| `apreton` | El alta se recorre entera, de la clave a la activación, sin cotejos de oficio ni firmas inventadas. |
| `aviso` | El aviso de que esto es una DEMO sale una vez por pestaña, dice lo que se encargó y no se puede apartar durante tres segundos. |
| `ayudarol` | La ayuda cambia con el rol, pero las reglas no. |
| `barrido` | Cada rol entra por su puerta: los de casa, en todas las casas, y los del servicio, en el servicio. |
| `busqueda` | Una búsqueda sin nada que enseñar dice qué se buscó y dónde, igual en todas las listas, y si lo buscado sale en otra parte, lleva allí. |
| `caducidad` | El olvido programado es un plazo y un derecho: nadie lo mueve, y vencido, los documentos dejan de publicarse. |
| `calles` | Ningún texto justificado se queda en una caja estrecha. |
| `casillas` | Los destinos de la navegación de abajo se reparten la barra a partes iguales, y cada uno se pulsa en toda su parte. |
| `cerrojos` | El servicio se niega por sí mismo a lo que la pantalla no ofrece. |
| `clave` | Sin la clave de alta nadie crea su cuenta, ni siquiera pendiente de cotejo. |
| `comicios` | Los comicios de una casa no se mezclan: cada uno tiene su censo, su calendario y sus votos. |
| `compila` | La aplicación compila para producción sin diagnósticos, y su fuente cumple lo que se vigila sin navegador. |
| `concordancia` | Lo que la ayuda y las pantallas cuentan es lo que el servicio hace. |
| `correo` | Los cinco roles comparten una sola correspondencia. |
| `cotejo` | Nadie coteja su propia cuenta, ni siquiera un Gestor. |
| `dedo` | Con el dedo, todo lo que se pulsa suelto mide 44 × 44 px como poco, y ninguna diana pisa lo que se ve de otra. |
| `desborde` | Nada de lo que escribe la gente se sale de su caja, aunque una palabra sea más larga que el renglón. |
| `desplazamiento` | Entre una ruta y la siguiente, la pantalla se apaga y se vuelve a encender mirando adonde toca. |
| `dialogo` | El redactor de mensajes es un modal también para quien no lo ve. |
| `diseno` | La aplicación reproduce las cifras que el diseño predice. |
| `documentos` | El compromiso de cada documento público se lee, su tabla se entiende y en papel sale entero, apretado como un libro. |
| `eleccion` | Los gestos de la sala de votación, elegir lado, cambiar de idea y deshacer, responden cada uno a lo suyo. |
| `encima` | Todo lo que se pulsa o se escribe responde al puntero: con el ratón encima, se ve distinto. |
| `enteras` | Ninguna palabra ni cifra se parte por en medio, lo que abre renglón empieza a ras y lo de cada renglón va en su línea base. |
| `escenario` | El escenario sembrado es posible. |
| `espera` | Entre el duelo y su voto pasan al menos treinta segundos. |
| `factura` | Se paga por comicio celebrado, no por mes, y con el techo de votos que la sala de votación impone. |
| `fase` | La fase de un comicio se dice igual en todas partes, y en el Inicio una sola vez. |
| `firma` | La firma la pone el servicio, no quien la teclea. |
| `guardia` | El Inicio del Técnico hace de parte de guardia, y cada sala tiene su guardián. |
| `guias` | Las cinco guías contestan cada pregunta de entrada, como el Apéndice I del diseño, y cada pregunta se entiende sola. |
| `husos` | Un documento sellado no depende de quien lo mira, ni de su huso horario. |
| `legible` | Lo que la aplicación enseña se puede leer. |
| `libro` | El libro de Comparaciones se consulta por contribución y por votante. |
| `manuales` | Los manuales dicen lo que el servicio hace, en lo que se puede comprobar. |
| `marco` | Al estrechar el marco del servicio, la pantalla dice a quién descoloca. |
| `medida` | Ningún texto corrido pasa de su medida. |
| `movil` | El teléfono no rompe ninguna pantalla, de pie o tumbado. |
| `nombres` | Cada campo de las pantallas de configuración se anuncia con su nombre, y los campos sin los que su acto no se hace, como obligatorios. |
| `nucleo` | El núcleo calculable da lo que debe, comprobado sin navegador. |
| `numeracion` | El número de la primera columna significa en cada sala lo que dice su rótulo. |
| `olvidocasa` | En una casa con varios comicios, el derecho al olvido borra a quien se va, solo en esa casa, y no mueve a nadie más. |
| `orden` | El tabulador y el lector de pantalla siguen el orden que se ve, y en ninguna pantalla saltan atrás (WCAG 2.4.3 y 1.3.2). |
| `panel` | El Inicio dice lo que te queda por hacer, y «Ahora», el plazo entero: primero el cierre y después lo que queda. |
| `paquete` | El paquete de producción arranca y se recorre, servido tal cual se publicaría. |
| `paso` | Lo que se mueve va a uno de tres pasos y con una curva, y el anillo del foco llega al instante. |
| `pendiente` | Lo que se teclea en una pantalla de configuración se conserva hasta guardarlo, y no se guarda solo. |
| `permisos` | En la administración de permisos, un acto grave pide un gesto deliberado. |
| `puertas` | Solo despliega una casa, la visita o reparte sus roles quien debe. |
| `ranuras` | En los Inicios y los carteles, cada icono, cifra, barra y botón está en su sitio. |
| `ratio` | La ratio de votos es un tope: el Anfitrión escribe 20 y, con siete contribuciones, su gente vota 15. |
| `recarga` | La aplicación recuerda lo suyo al recargar la página, y aparta lo guardado que no le sirve. |
| `rechazo` | Declinar un alta ordena la cola, y el censo solo lleva cuentas cotejadas. |
| `reglas` | Las reglas del comicio se cumplen preguntadas directamente: sin navegador, sin servidor y sin sesión abierta. |
| `rehacer` | El reparto se rehace desde los documentos publicados. |
| `reposo` | Entre abrir la sala de publicación y firmar pasan al menos cinco minutos. |
| `respaldo` | La página no salta cuando llega la letra. |
| `rotacion` | Renovar la clave de alta de la organización corta una filtración sin romper lo ya hecho. |
| `secreto` | El código personal es un secreto entre quien coteja en la casa y su titular. |
| `sello` | La huella del libro de Comparaciones compromete su archivo, y el libro explica por qué deja de coincidir. |
| `sorteo` | La sala enseña del sorteo lo cierto, y calla lo que diría quién va ganando. |
| `tablon` | Lo que el Anfitrión dice a toda la casa a la vez llega desde el tablón de Comunicación. |
| `tapado` | Lo clavado no tapa el control que recibe el foco (WCAG 2.4.11), ni en parte (2.4.12). |
| `techo` | El techo de votos es común a todo el censo, y así publicar no cuesta votos. |
| `terceros` | Nada sale de la aplicación, y la letra que se pinta es la que se diseñó. |
| `tramos` | Los listados largos se pintan por tramos, lo que no se ve se encuentra y al bajar por ellos no se pierde qué dice cada columna. |
| `verificacion` | La Verificación deja a los Gestores terminar el cotejo antes de que se publique el censo. |
| `vinculo` | El vínculo con la casa decide en qué comicios entra una persona. |
<!-- comprobaciones:fin -->
