# Zovilop: DEMO de Polivoz

<!-- definicion:inicio -->
**Diálogo democratizador.** En tu organización, cada cual puede firmar una
contribución y votar las de los demás, de dos en dos; el consenso sale de esos
votos, auditables uno a uno.
<!-- definicion:fin -->

Zovilop es una DEMO de Polivoz, un diseño de dominio público
([10.5281/zenodo.18703650](https://doi.org/10.5281/zenodo.18703650), con `.pdf`,
`.R` y `.cpp`). No lo implementa tal cual, sino que enseña cómo se usaría, con
fases, roles y permisos propios y con la transparencia y los derechos que pide
el diseño, sobre un escenario ficticio.

Como no hay servidor, el estado se guarda en el navegador. La DEMO se prueba sin
instalar nada en https://polivoz.org/, y [Publicación](#publicación) explica
cómo se publica.

El [vocabulario](manuales/README.md#vocabulario) define las palabras con sentido
propio. La **casa** es la organización que celebra el comicio, y el **comicio**,
una votación entera, del registro a los resultados. **Cotejar** es comprobar que
alguien es quien dice ser, en persona o con un documento delante.

Cada rol tiene además un manual en [`manuales/`](manuales/), que la DEMO enlaza
desde el Centro de ayuda y deja leer sin entrar.

Este README sirve a varios lectores:

- **Para saber qué hace la DEMO y por qué**,
  [Cómo funciona la DEMO](funcionamiento.md) y, al final de este documento,
  [en qué se aparta del diseño](#relación-con-el-diseño-de-origen).
- **Para auditar un comicio sin la aplicación**, la
  [guía de auditoría](auditoria.md), con el verificador. El contenido de cada
  documento se fija en [El sorteo, paso a paso](#el-sorteo-paso-a-paso) y
  [Formato de los documentos](#formato-de-los-documentos).
- **Para construir un servicio real a partir de ella**,
  [Lo que le falta para un comicio real](#lo-que-le-falta-para-un-comicio-real)
  y [Convenciones de la DEMO](#convenciones-de-la-demo). Estas separan lo que
  solo se hace por ser una DEMO, como mover el día, de lo que valdría también en
  un servicio real, como fechar en UTC los documentos sellados.
- **Para ejecutarla o cambiarla**, [Ejecución local](#ejecución-local),
  [Publicación](#publicación), [Cómo está hecha](#cómo-está-hecha) y
  [Dónde está cada regla](#dónde-está-cada-regla).
- **Para buscar sus puntos débiles**, [`SECURITY.md`](../SECURITY.md), que reúne
  quién podría alterar qué, qué lo delata y lo que nada delata, con un enlace al
  pasaje que lo explica.

Cuando una comprobación vigila lo que se afirma, este README y
[Cómo funciona la DEMO](funcionamiento.md) la nombran entre paréntesis, como
(`escenario`). Cada una es un guion de [`pruebas/`](pruebas/), que la tabla
[Todas, una por una](pruebas/README.md#todas-una-por-una) resume en una frase.
Las que se citan como unitarias están en [`pruebas/tests/`](pruebas/tests/), y
las explica [Las unitarias](pruebas/README.md#las-unitarias).

<!-- indice:inicio -->
- [Lo que le falta para un comicio real](#lo-que-le-falta-para-un-comicio-real)
- [Convenciones de la DEMO](#convenciones-de-la-demo)
- [Ejecución local](#ejecución-local)
- [Publicación](#publicación)
  - [Lo que protege la página publicada](#lo-que-protege-la-página-publicada)
  - [Puesta en marcha del repositorio](#puesta-en-marcha-del-repositorio)
- [Cómo está hecha](#cómo-está-hecha)
- [Dónde está cada regla](#dónde-está-cada-regla)
- [El sorteo, paso a paso](#el-sorteo-paso-a-paso)
- [Formato de los documentos](#formato-de-los-documentos)
  - [El CSV y su cabecera](#el-csv-y-su-cabecera)
  - [Fechas, cifras y textos](#fechas-cifras-y-textos)
  - [Las actas](#las-actas)
  - [El ámbito y el censo](#el-ámbito-y-el-censo)
  - [Las columnas](#las-columnas)
  - [Hojas, lista y cadenas](#hojas-lista-y-cadenas)
  - [La cadencia y la clasificación](#la-cadencia-y-la-clasificación)
- [Relación con el diseño de origen](#relación-con-el-diseño-de-origen)
<!-- indice:fin -->

## Lo que le falta para un comicio real

La DEMO es un prototipo inacabado y sin garantías, que enseña el diseño en uso,
no un servicio que se pueda contratar. En ella, una sola página reúne los
papeles que este README atribuye al servicio y al dispositivo de cada cual. Para
un comicio real faltan:

- **Un servidor.** Sin él, el servicio y sus reglas se ejecutan en el navegador
  de quien prueba la DEMO, que puede saltárselas. Aquí solo enseñan qué tendría
  que comprobar el servidor, y no la pantalla, como explica
  [Los cinco roles](funcionamiento.md#los-cinco-roles). También haría falta para
  un comicio grande, porque una pestaña de Chrome guarda unos cinco millones de
  caracteres, donde caben unos catorce mil votos, los de setecientas personas
  con 20 cada una.

  A cambio, quien administrara ese servidor vería los mensajes y, antes del
  cierre, también los votos, porque el sorteo los necesita.
- **Un plan para las caídas.** Como ningún plazo se alarga, un servicio real
  tendría que decidir qué hace si falla antes de un cierre, y guardar copias de
  lo que anota.
- **Un dispositivo que cada cual pueda comprobar.** La misma página que hace de
  servicio guarda la sal de cada contribución, los acuses y los testigos. Esas
  pruebas solo valen si la página es la del código publicado, y nada lo
  comprueba al abrirla, como reconoce
  [Convenciones de la DEMO](#convenciones-de-la-demo).
- **Un azar que nadie conozca.** El operador del servicio conoce la semilla del
  sorteo antes de que se congele la lista. Solo lo evitaría un azar público que
  nadie conociera de antemano, como el número que publicará una baliza de azar
  (drand, por ejemplo) a una hora fijada al convocar. La DEMO, sin red, no
  consulta ninguna, y deja así el resquicio que describe
  [Compromiso de congelación](funcionamiento.md#compromiso-de-congelación).
- **Una firma que solo pueda poner su titular.** Aquí, la firma es el nombre de
  la sesión, que anota el servicio, y no una firma electrónica. Con una clave
  guardada solo en el dispositivo de cada persona, el operador del servicio no
  podría atribuirle un texto o un voto que no emitió.
- **Un testigo ajeno al servicio.** Las huellas y los sellos los guarda quien
  publica los documentos, y un cambio rehecho en todos solo lo delata quien
  anotó los de antes. Un servicio real los publicaría además donde no pudiera
  cambiarlos, como un registro público con sello de tiempo.
- **Unos comprobantes que firme el servicio.** Los que guarda el dispositivo de
  cada persona le descubren un cambio, pero no lo demuestran ante otros, porque
  el servicio no los firma y cualquiera podría inventarlos. Tampoco queda
  ninguno de lo que el servicio rechaza.
- **Un identificador que no sea el nombre, y una identidad para todo.** En la
  DEMO, una persona es la misma en dos casas si se llama igual, como explican
  las [Convenciones de la DEMO](#convenciones-de-la-demo), y tiene una cuenta en
  cada una. Por lo mismo, dos personas que se llaman igual no caben en la misma
  casa. El diseño, en cambio, pide que cada persona tenga una sola identidad
  para toda su actividad (Apéndice F.2).
- **Una contraseña.** El diseño prevé que cada cual entre con la suya y la
  cambie en sus ajustes (Apéndices F.2 y F.7). En la DEMO, se entra sin ella,
  eligiendo un rol.
- **El asistente que contesta.** El diseño prevé uno de IA que responda dudas en
  el sitio y por correo electrónico (Apéndice G), y la DEMO no lo tiene.
- **Los vídeos.** El diseño pide un portal pedagógico con textos breves, vídeos
  y gráficos interactivos (Apéndice F.10). La DEMO tiene los textos, un comicio
  de ejemplo y una calculadora de la puntuación, pero ningún vídeo.
- **Una sesión para cada cual.** El fichero que guarda la sesión copia el
  servicio entero, con todas las casas y sus códigos personales. En un servicio
  real, cada cual se llevaría solo lo suyo.
- **El correo electrónico.** Los recordatorios que enumera el perfil no se
  envían.
- **El cobro.** La DEMO calcula el precio de cada comicio y cierra su factura,
  pero no cobra a nadie ni recoge los datos fiscales que esa factura pediría.
- **Una forma de apartar lo que insulta o expone a otros.** En la DEMO, nadie
  retira la contribución de otra persona. Un servicio real tendría que poder
  apartar la que insulta o publica datos personales ajenos, con constancia en el
  registro administrativo. Sería otra divergencia, pues el diseño no admite más
  censura que la de los votos (§9.3.4 y Apéndice E.3).
- **Una forma de corregir errores.** Ningún acto deshace un cotejo, corrige el
  nombre de una cuenta, da de baja a quien deja la organización ni retira un
  comicio o una casa creados por error. Los manuales del
  [Anfitrión](manuales/anfitrion.md#13-cuando-algo-va-mal) y del
  [Técnico](manuales/tecnico.md#9-cuando-algo-va-mal) solo ofrecen rodeos.
- **El encaje en la protección de datos.** Un comicio publica para toda la
  organización, con nombre, lo que cada cual escribe y cómo vota. En un
  sindicato o en un partido, eso revela afiliación u opiniones políticas, que el
  Reglamento General de Protección de Datos (RGPD) de la Unión Europea protege
  como categorías especiales (artículo 9). Un servicio real tendría que fijar
  quién responde del tratamiento (la organización, el servicio o los dos), con
  qué base jurídica se publica y cómo se informa a cada cual antes de firmar.

  También tendría que fijar cuánto se conserva lo que deja de publicarse, porque
  el olvido programado no borra nada y el registro administrativo no caduca. Y
  tendría que dar a cada cual una copia de lo suyo (artículos 15 y 20), que la
  DEMO solo ofrece de sus votos y de su contribución.

  La DEMO ya trae piezas para ello, como el ámbito de cada comicio y, del
  diseño, el [olvido programado](funcionamiento.md#olvido-programado) y el
  [derecho al olvido](funcionamiento.md#derecho-al-olvido). Pero este último no
  equivale al derecho de supresión (artículo 17), porque conserva filas, números
  y huellas, de los que casi siempre se deduce el sentido de un voto y, a veces,
  el nombre. Esto no es asesoramiento jurídico.
- **Una regla para los menores.** La autoría y el voto con nombre alcanzarían
  también a menores, como en el censo de un centro de estudios. Un servicio real
  tendría que decidir si los admite y con qué resguardos.

## Convenciones de la DEMO

- **El día se puede mover**, y con él la fase, para que se vea que esta se
  deriva del calendario. La chapa DEMO (la etiqueta de la barra que enseña el
  día) abre una banda para cambiarlo, desplegada de entrada salvo en el teléfono
  y en pantalla baja, donde sacaría el duelo de la vista. «Siguiente fase»
  avanza hasta el próximo cambio de fase del comicio que se mira.

  Cada acto se fecha con el día de la DEMO y la hora real, y las esperas del
  duelo y de la firma corren con el reloj real. Como el registro y el libro no
  retroceden, si el día vuelve atrás, lo siguiente se fecha justo después de lo
  último que contienen.

  Mover el día es solo de la DEMO, no una potestad de ningún rol. Un botón del
  Anfitrión que adelantara la fase contradiría lo que la aplicación promete, que
  nadie mueve un plazo. Retroceder no deshace lo hecho:
  - Un comicio en Clasificación no retrocede, pues sus documentos ya están
    publicados.
  - Uno con duelos servidos no vuelve antes de su Votación, porque se sortearon
    con su lista.
  - Uno con contribuciones firmadas no vuelve antes de su Publicación.
  - Ninguno reabre una fase que el registro administrativo de su casa ya dejó
    atrás. Si la última acta es de la Verificación, la fase de Registro sigue
    cerrada. Si es de la fase de Registro, el comicio sí puede volver a estar
    Programado: lo que se haga entonces se fecha tras esa acta, en una fase que
    también lo admite.
  - Una factura emitida no se recalcula.

  Mover el día afecta a todos los comicios del servicio. Si un salto lleva
  alguno a Clasificación, la banda avisa antes, porque eso solo se deshace
  reiniciando la DEMO (`fase`). Por el camino, los miembros del escenario no
  firman ni votan, de modo que un comicio seguido desde su Registro concluye sin
  más actos que los de quien prueba la DEMO.
- **Sin servidor.** El estado inicial se crea en memoria y se guarda en
  `sessionStorage`, que sobrevive a la recarga y se borra al cerrar la pestaña.
  La pantalla de acceso deja reiniciar la DEMO y guardar la sesión en un fichero
  para seguirla en otra pestaña u otro día. Si un teléfono cierra el navegador
  por su cuenta, la pestaña vuelve sin su sesión, y el acceso lo advierte
  (`recarga`).

  Ese fichero copia el servicio entero, con la versión de su formato. Lo
  guardado con otra no se migra, sino que se descarta, y un aviso lo advierte en
  la pestaña y en la pantalla de acceso. Como la DEMO publicada no cambia, las
  sesiones guardadas en ella se pueden retomar siempre.

  Aquí, el dispositivo de cada cual es la misma página que hace de servicio. En
  un servicio real, sería un código que cada cual pudiera comparar con el
  publicado, empezando por la huella de `index.html`, que ata la de todo su
  código, como explica
  [Lo que protege la página publicada](#lo-que-protege-la-página-publicada).

  Casi todos los actos se dan por hechos solo cuando se guardan, también cotejar
  una cuenta, nombrar a alguien o ejercer el olvido. Si el navegador no deja
  guardar uno, la pantalla lo advierte, todo sigue como estaba y lo escrito se
  conserva para repetirlo cuando se pueda (`recarga`).

  Los demás se dan por hechos sin esperar a guardarse:
  - los que solo cambian la sesión, como entrar, cerrarla, cambiar de comicio en
    la misma casa, también de visita, o pasar al modo participación;
  - los que mueven el día;
  - los que abren la sala de publicación o adelantan su reloj;
  - los que encienden o apagan los recordatorios por correo electrónico.

  Si alguno de ellos no se guarda, o no cabe un borrador, un aviso lo indica y
  ofrece reintentarlo.

  Lo anotado por el servicio, la prueba del dispositivo y los borradores se
  guardan juntos o no se guardan. La prueba es la hoja de lo firmado, el acuse y
  el justificante del voto o los testigos del cierre y del registro.

  Así, al recargar no hay una prueba sin su acto, que acusaría en falso, ni un
  voto sin la suya. A cambio, mientras una parte no quepa, las demás tampoco se
  guardan. Si lo guardado no se puede releer, se descarta, y con ello esas
  pruebas.
- **Navegadores.** Son los que admite Angular (Baseline «ampliamente disponible»
  en la fecha de su versión), más lo que pide la hoja de estilos (`:has()`,
  desde Firefox 121). Con Angular 22, son Chrome y Edge desde la 119, Firefox
  desde la 121 y Safari desde la 17. En el iPhone y el iPad, donde a finales de
  2026 todos usan el motor de Safari, eso exige iOS 17 o iPadOS 17. La pantalla
  de acceso los enumera, y `compila` vigila que coincidan con este README.

  Si la aplicación no arranca (sin JavaScript, con un navegador más antiguo o
  porque falla la descarga), la página lo explica en lugar de quedarse en
  blanco. Cuando el navegador no deja guardar nada, la DEMO funciona en la
  memoria de la pestaña, y la pantalla de acceso lo advierte.

  Si Chrome traduce la página, lo que cambia después aparece también traducido
  (`eleccion`).
- **La fase se actualiza al momento.** Una pestaña abierta ve cambiar la fase a
  las 12:00 del día en que toca, y las salas se abren y se cierran solas
  (`espera` y `reposo`).
- **Los documentos sellados se fechan en UTC**, como indican sus columnas. Con
  la hora local, el mismo libro tendría una huella en Londres y otra en Madrid.
  Por lo mismo, las cifras se escriben en un idioma fijo (`husos` y `nucleo`).
  En las pantallas, cada plazo se expresa en la zona del comicio, que se nombra
  si la del navegador es otra («a las 12:00, hora de Madrid»). Las demás horas,
  como la de un mensaje, siguen la del navegador.
- **Un aviso recibe a quien llega.** Cubre la portada una vez por pestaña,
  explica que esto es una DEMO y no se puede cerrar hasta pasados tres segundos
  (`aviso`).
- **La portada enseña cada idea con su ejemplo.** Bajo la definición hay cuatro
  bandas, cada una con su frase, su figura y su regla. Son un duelo de prueba;
  un comicio de ejemplo, por dentro, donde los votos, y no la fama, reparten la
  atención (§6 del diseño); las cinco fases de un comicio, y el voto del duelo
  tal como queda en el libro de Comparaciones. Su texto es el mismo en el
  teléfono y en el ordenador (`movil`), y
  [`diseno/portada.md`](diseno/portada.md) justifica cada parte.
- **Acceso en dos pasos: rol y fase.** Primero se elige el rol, de una
  organización (Participante, Gestor, Anfitrión) o del servicio (Técnico y
  Propietario, que no necesitan el segundo paso). Después se elige la fase, que
  determina la casa. Para una primera vez, un botón da a la vez los dos pasos
  del recorrido más corto, el de Participante en la fase de Votación, y acaba en
  su sala.

  La sesión encarna a quien ejerce ese rol allí (el Gestor de la Coral es Tomás
  Vela) y, como Participante, a la cuenta ficticia «Juan Bonito Bueno». Lo que
  se puede hacer con esa cuenta depende de la fase: crearla, si el Registro
  sigue abierto; activarla, con el código personal; entrar, si ya está activada,
  o nada, si el Registro se cerró sin ella. En las casas del escenario, el
  código es `123456`, y una cuenta creada durante la sesión nace pendiente de
  cotejo (`acceso` y `apreton`).

  Un enlace puede dar ya los dos pasos, como
  `#/login?rol=Gestor&fase=Verificación`, y la pantalla pregunta el que falte.
- **Varias casas en un mismo servicio.** Cada una guarda su censo, su registro
  administrativo, su mensajería y sus comicios. El Técnico no entra en ninguna
  sin un soporte en curso (`puertas`), y nunca en la cuenta de nadie.

  El primer comicio de una casa desplegada durante la sesión nace Programado,
  para que su Anfitrión fundacional pueda activar su cuenta (`fase`). En ella,
  quien prueba la DEMO solo puede ser dos personas, su Anfitrión fundacional y
  «Juan Bonito Bueno». El formulario que la despliega avisa de que con dos
  contribuciones no se vota (`apreton`).
- **El nombre identifica a la persona.** Como la DEMO no tiene otro
  identificador, quien está censado en dos casas es la misma persona en las dos.
  Por eso un nombre aparece una sola vez en cada censo y ningún acto lo cambia.

  El derecho al olvido borra ese nombre de todo lo de la casa desde la que se
  ejerce, también de los mensajes con el personal del servicio. En cambio, quien
  tiene cuenta en otra casa la conserva (`olvidocasa`). Un servicio real
  separaría la cuenta del nombre, aunque los documentos sellados seguirían
  citando nombres.
- **Las listas largas se muestran por tramos**, con un botón para las filas
  siguientes, salvo el buzón y el directorio de Comunicación, que van enteros.
  El buscador filtra siempre la lista entera, y la descarga contiene el
  documento completo (`tramos`).

## Ejecución local

Requisitos: Node.js `^22.22.3 || ^24.15.0 || >=26.0.0`, el rango que admite
Angular 22. Todas esas versiones cargan TypeScript sin opciones, y así las
comprobaciones importan el servicio. Con otra versión, `npm ci` se niega a
instalar (`engine-strict`, en `.npmrc`).

Las comprobaciones piden además git y bash, también las que no abren navegador,
porque `compila` ejecuta con ellos, en un repositorio de prueba, el paso de
GitHub que elige qué comprueba un *pull request*. En Windows, los trae Git para
Windows, en Git Bash.

La versión de referencia es la de `.nvmrc`, de la serie 26, que recibe
correcciones hasta abril de 2029. A la 22 se le acaban en abril de 2027, y a la
24, un año después. La integración continua (CI) usa la de referencia y repite
lo que no abre navegador con la última de cada versión mayor.
[En GitHub](pruebas/README.md#en-github) explica qué comprueba y cuándo.

Para ver la DEMO bastan dos órdenes, desde esta carpeta (`zovilop/`), como todas
las de este README:

```bash
# instala las versiones fijadas en package-lock.json
npm ci
# sirve la aplicación en http://localhost:4310
npm run dev
```

Para comprobarla sin navegador ni servidor, ejecuta esta orden antes de subir un
cambio:

```bash
# unitarias, tipos y comprobaciones sin navegador: lo primero que ejecuta GitHub
npm run rapidas
```

Para pasar todas las comprobaciones, también las que abren un navegador, usa
otra terminal, con la aplicación servida:

```bash
# navegador para las comprobaciones
npx playwright install chromium
# todas las comprobaciones, en una media hora con cuatro CPU
npm run pruebas
```

Estas son las demás órdenes:

```bash
# las unitarias, sin navegador ni servidor
npm run unitarias
# avisos de seguridad de lo que llega al navegador
npm audit --omit=dev
# el paquete publicable, en dist/
npm run build
# compila ese paquete y lo sirve en http://localhost:4320
npm run preview
# reescribe lo generado: índices, tablas y valores de index.html
npm run documentacion
```

En Linux, `npx playwright install --with-deps chromium` instala también las
bibliotecas del sistema. Para usar un Chromium ya instalado, indícalo en
`ZOVILOP_CHROME` (en PowerShell, `$env:ZOVILOP_CHROME = 'C:\ruta\chrome.exe'`).

Conviene `npm ci` y no `npm install`, porque instala exactamente lo fijado y
falla si `package.json` y el *lockfile* no coinciden. `compila` pone techo al
peso del paquete, con poco margen, y una dependencia más nueva puede rebasarlo.

## Publicación

La DEMO de https://polivoz.org/ se publicó una sola vez, a mano. Es el paquete
de `npm run build` de la versión del 1 de enero de 2027, que pasó antes la
batería entera, servido tal cual con Cloudflare Workers, sin analítica ni nada
que añada guiones o reescriba la página.

Su dirección es la de `DEMO_PUBLICADA` (`src/components/ui/direcciones.ts`). La
repiten `package.json`, la ficha de cita y las etiquetas de `index.html` con que
se compone la tarjeta de un enlace compartido, y `compila` vigila que coincidan.

El día de la entrega figura en la única entrada de
[`CHANGELOG.md`](../CHANGELOG.md) y en la ficha de cita, y `compila` comprueba
que coincidan. Como la compilación no anota fecha ni *commit*, los mismos
ficheros dan siempre el mismo paquete, también sin confirmar o sin git.

Por eso se puede comprobar, sin fiarse de nadie, que una página publicada sale
de este código. Con el Node de `.nvmrc`, las dos huellas han de ser la misma, y
la de `index.html` ata la de todo el código:

```bash
# la huella del índice que sale de este código
npm ci && npm run build && sha256sum dist/index.html
# la del índice de la página publicada
curl -s https://polivoz.org/ | sha256sum
```

En macOS, la huella se calcula con `shasum -a 256`, como en el
[paso 2](auditoria.md#2-comprobar-cada-huella) de la guía de auditoría.

Para publicar una copia:

1. Cambia la dirección de la DEMO y la del código en `direcciones.ts`, en las
   tres comprobaciones que las dan por escrito (`pruebas/aviso.mjs`,
   `pruebas/compila/un-solo-sitio.mjs` y `pruebas/tests/verificar.test.mjs`) y
   donde avise `npm run rapidas`. Esa orden detecta los enlaces, pero no el
   nombre suelto, que aparece en el README de la raíz y en
   [`CHANGELOG.md`](../CHANGELOG.md).
2. Pasa la batería entera y, con `npm run preview`, compila el paquete y míralo.
3. Sube el contenido de `dist/` a un servidor con HTTPS, con `licencias/` y
   `3rdpartylicenses.txt`, que tienes que conservar.
4. Configura ese servidor para que envíe las cabeceras de
   [`public/_headers`](public/_headers), que Cloudflare aplica sin más, y
   conteste a una dirección que no existe con `404.html`, que lleva a la
   portada. En los recursos estáticos de un Worker, eso último pide
   «not_found_handling» en «404-page»; si no, la respuesta llega vacía.

Como las rutas van tras una almohadilla (`/#/votar`) y la base de la página es
su propia carpeta (`<base href="./">`), el mismo paquete funciona en la raíz de
un dominio y en una carpeta, sin que el servidor reescriba nada. En una carpeta,
cambia el enlace de `404.html` y las rutas de `_headers`, que parten de la raíz.
Cloudflare solo sirve ficheros y ve cuáles se piden, como cualquier servidor
web, pero lo que se hace en la DEMO se queda en la pestaña.

Las imágenes del README de la raíz, en [`imagenes/`](imagenes/), y la tarjeta
de un enlace compartido (`public/tarjeta.png`) son capturas de la DEMO, con su
reloj, su azar y su lengua fijos. Cuando cambia lo que enseñan, las rehace
`node herramientas/imagenes.mjs`, con la aplicación servida.

### Lo que protege la página publicada

Para que la página publicada no pida nada fuera de su origen ni ejecute guiones
ajenos, la protegen estas medidas, cada una con su comprobación.

Las tipografías (Inter, Newsreader e IBM Plex Mono) se sirven con la aplicación,
no desde un servicio de tipografías, para no ceder a terceros la dirección IP de
nadie ni depender de la red. La monoespaciada solo se descarga en las pantallas
que la usan. `terceros` comprueba que ninguna pantalla pida nada fuera de su
origen, y `respaldo` vigila que la letra de respaldo no mueva los renglones al
llegar la definitiva.

El paquete publicado incluye una política de seguridad de contenidos (CSP)
estricta, que añade la compilación (`security.autoCsp`, en `angular.json`). Con
ella, solo se ejecutan los guiones de `index.html`, identificados por su huella,
y lo que estos cargan. `ng serve` no la aplica.

Otra política, escrita en `index.html` y activa también en desarrollo, limita
imágenes, estilos, tipografías y conexiones al propio origen y no deja enviar
formularios. `compila` comprueba que el paquete contenga las dos, y `paquete`
confirma que bloquean el código colado en un atributo y una imagen externa.

La integridad de subrecursos ata a `index.html`, por su huella, todo el código
(`"subresourceIntegrity": true`, en la configuración de producción de
`angular.json`). La SHA-384 de cada guion va en el cargador que añade la CSP; la
de la hoja de estilos, en su enlace, y la de cada trozo que llega después, en un
mapa de importación. El navegador no ejecuta ni aplica nada que no coincida.

El mapa lo aplican Chrome y Edge desde la versión 127, Firefox desde la 138 y
Safari desde la 18. En los anteriores que admite la DEMO, y para los manuales,
el verificador y el propio `index.html`, solo la conexión cifrada (HTTPS)
asegura que nadie los cambie por el camino. `compila` comprueba que cada huella
sea la de su fichero, y `paquete`, que ni el guion principal ni el trozo de una
sala se ejecutan si alguien los altera.

Las cabeceras de cada respuesta están en [`public/_headers`](public/_headers),
que Cloudflare aplica y `npm run preview` también; otro servidor las necesita en
su configuración. Impiden que otra página incruste la DEMO en la suya, algo que
una política escrita en `index.html` no puede pedir, y guardan en el navegador
los ficheros que llevan su huella en el nombre. También hacen que el navegador
no diga de dónde viene al seguir un enlace ni adivine el tipo de un fichero.
`paquete` comprueba que todas lleguen.

El paquete procede, además, de una instalación que no ejecuta los guiones de las
dependencias (los apaga el `.npmrc` del proyecto, como `--ignore-scripts` en la
CI), para que una dependencia comprometida no ejecute nada al instalarse. Esos
guiones no hacen falta, porque las dependencias de código nativo traen su
binario en un paquete opcional. `compila` comprueba que ninguna instalación los
ejecute.

### Puesta en marcha del repositorio

Parte de la presentación del repositorio está en los ajustes de GitHub, que no
viajan con el código y que ninguna comprobación vigila. Se ponen a mano, y estos
son los del original. Cada copia pone su propia dirección y decide si admite
incidencias y cambios:

| Ajuste de GitHub | Valor | Qué depende de él |
|---|---|---|
| «Description», en «About» | `Demo de Polivoz. Arquitectura que permite publicar, votar e identificar el mensaje de mayor consenso entre 100.000 con tasas de acierto del 45% al 77% en simulaciones por ordenador (DOI: 10.5281/zenodo.18703650). Comparación por pares (A vs. B) y un algoritmo minimalista (sin IA) para el diálogo interno en grandes grupos.` | Lo primero que se lee del repositorio, en GitHub y en un buscador. |
| «Website», en «About» | https://polivoz.org/ | Que la cabecera del repositorio enlace la DEMO. |
| «Topics», en «About» | Las «keywords» de [`CITATION.cff`](../CITATION.cff), tal como están, pues ya siguen la forma que admite GitHub (minúsculas, sin tildes y con guiones en lugar de espacios) | Que el repositorio aparezca al buscar por tema. |
| «Social preview», en «General», dentro de «Settings» | [`public/tarjeta.png`](public/tarjeta.png) | La tarjeta de un enlace al repositorio. La de un enlace a la DEMO la pone `index.html`. |
| «Issues», en «Features», dentro de «Settings» | Desmarcado | Que nadie abra una incidencia que nadie atenderá: el README de la raíz dice que no se piden opiniones ni se aceptan cambios, y [`SECURITY.md`](../SECURITY.md) añade que no hay un canal para avisar de un fallo. |
| «Pull requests», en «Features», dentro de «Settings» | Desmarcado | Que nadie proponga un cambio que nadie aceptará, según el README de la raíz. |

## Cómo está hecha

Para quien abre el código por primera vez:

- **`src/`** es la aplicación, en Angular y sin servidor. `main.ts`, junto a la
  carpeta, la arranca; `src/app.routes.ts` define sus rutas y los guardianes que
  las abren, y `src/app.component.ts` es el armazón, con la barra de arriba, la
  de abajo en el teléfono y la tableta, y los avisos. El sistema de diseño,
  sobre Tailwind, es `src/styles.css`.
- **`src/components/`** contiene las pantallas, una por fichero. Dentro,
  `transparencia/` reúne los cinco documentos y lo que los relee del archivo, y
  `ui/`, las piezas comunes (el sello, los avisos, los botones, los iconos).
- **`src/services/`** contiene el servicio. Su fachada, `polivoz.service.ts`,
  guarda el estado en señales y lo pone en la pestaña. A su lado están los
  módulos que deciden, sin Angular.
- **Las pantallas** leen las señales de la fachada y le piden los actos
  (`votar`, `publicar`, `ejercerElOlvido`…). La fachada comprueba la regla en su
  módulo, escribe lo hecho, con su acta si va al registro administrativo, y
  guarda. Ninguna pantalla cambia el estado por su cuenta.
- **Lo que no cambia no se recalcula.** Un latido despierta la interfaz cada
  segundo, pero cada valor derivado solo se recalcula si cambia lo que lee, y
  cada componente solo se repinta si cambia lo suyo (`tramos` y `compila`).
- **Lo que funciona sin Angular** son los módulos de `src/services/` salvo la
  fachada, los lectores de los documentos de `transparencia/` y las piezas de
  las pantallas que no lo usan, como los rótulos o los avisos. Las
  comprobaciones y las herramientas `capturas`, `documentacion`, `estilo`,
  `estropear` y `sonda` los cargan tal cual en Node, y `tsconfig.puros.json` los
  enumera. El verificador, a propósito, no carga ninguno.
- **El arranque** cabe, con Angular 22, en un solo guion y no espera a ningún
  otro. Si la compilación lo partiera, `compila` exigiría que `index.html`
  anunciara todos los trozos, para que el navegador los pidiera mientras lee la
  página. `paquete` exigiría, además, que ninguno retrasara el arranque con una
  red lenta.
- **Fuera de `src/`** están las comprobaciones (`pruebas/`), los guiones de
  apoyo (`herramientas/`), los manuales, que la aplicación sirve y pinta
  (`manuales/`), lo que se publica tal cual (`public/`), las decisiones de
  diseño (`diseno/`) y las imágenes del README de la raíz (`imagenes/`). Junto a
  este README, `funcionamiento.md` explica qué hace la DEMO, y `auditoria.md`,
  cómo auditar un comicio.

## Dónde está cada regla

Las decisiones (quién entra en un comicio, qué voto vale, cuánto cuesta) están
en los módulos sin Angular de `src/services/`, que se comprueban sin navegador,
con `npm run rapidas`. Una regla nueva se añade al módulo al que corresponde,
según esta tabla:

<!-- modulos:inicio -->
| Módulo | Qué decide |
|---|---|
| `nucleo.ts` | La huella, el CSV, el barajado, el sorteo, la regla de mérito, el orden de la clasificación y los ordinales. |
| `cifras.ts` | Cómo se escribe una cifra: millares, decimales y plural. |
| `texto.ts` | Cómo se guarda y se mide un texto libre: en una línea o en renglones, sin lo que no se ve. |
| `moneda.ts` | Las monedas, y cómo se escribe un importe. |
| `reglas.ts` | A quién concierne un comicio, qué es un voto, el recuento, el techo de votos, el marco y la configuración (y quién los cambia), las fases, qué se publica en cada una y las esperas. |
| `calendario.ts` | Las cuatro semanas de un comicio, su fase y cómo se suman días. |
| `reloj.ts` | Con qué instante se decide y se fecha lo que pasa en un comicio. |
| `ics.ts` | El calendario de un comicio, para la agenda de cada cual; lo compone su sección de los Inicios, que se cargan aparte. |
| `roles.ts` | Quién nombra a quién, quién participa y en qué sala, qué le ofrece el modo participación a un cargo y quién visita una casa o la lee por dentro. |
| `alta.ts` | La clave de alta, el cotejo, el código personal y qué cuentas lee cada cual. |
| `miembros.ts` | Quién es de una casa: su fila en el censo y su cuenta. |
| `comicios.ts` | Cómo se llaman las casas, sus comicios y los vínculos, cómo nacen y quién entra en un comicio. |
| `censo.ts` | Quién está en el censo de un comicio y quién tiene voto. |
| `congelacion.ts` | Lo que un comicio publica al abrirse su Votación, sus números y desde cuándo rige cada techo de votos. |
| `firma.ts` | Quién firma, cuándo se guarda una contribución y qué queda sin firmar. |
| `votacion.ts` | Qué duelo se le debe a cada cual, cuántos le quedan y qué voto vale. |
| `cabecera.ts` | Lo que dicen las cabeceras del libro y de Referentes, y cómo se leen. |
| `actas.ts` | Qué guarda un acta del registro, de qué trata y cómo se lee. |
| `olvido.ts` | Qué se lleva quien ejerce el derecho al olvido. |
| `mensajeria.ts` | Quién lee qué mensaje. |
| `vigilancia.ts` | Qué casas piden atención al Técnico. |
| `factura.ts` | Lo que cuesta un comicio. |
| `sesion.ts` | Qué forma ha de tener lo guardado para volver a cargarse. |
| `comprobantes.ts` | Lo que guardó el dispositivo de cada cual, en el fichero que se lleva; lo usan solo sus salas, que se cargan aparte. |
| `convocatoria.ts` | El texto con que se difunde un comicio fuera de la aplicación; lo compone su recuadro, que se carga aparte. |
| `recordatorios.ts` | Los recordatorios por correo electrónico de cada puesto; los dice el perfil, que se carga aparte. |
| `tipos.ts` | Las formas que comparten los módulos. |
| `datos-demo.ts` | La DEMO sembrada, y solo los datos. |
<!-- modulos:fin -->

`npm run documentacion` escribe la tabla a partir de la cabecera del servicio, y
`compila` exige que esa cabecera nombre todos los módulos. Lo que tendría un
servidor (las casas, los comicios, lo que se deriva de ellos y el reloj de cada
uno) comparte clase con la sesión, y `compila` vigila que no toque ni esta ni lo
guardado en la pestaña.

Las frases que un documento contiene y Transparencia relee del archivo se
escriben una sola vez, y el lector de cada una se deriva de la función que la
compone (`lectorDe`, en `texto.ts`). Son las cabeceras del libro y de
Referentes, la prosa de las filas del libro y las actas que busca en el
registro. El verificador las lee por su cuenta, letra a letra, así que quien las
cambie o las traduzca tiene que hacerlo también en él.

## El sorteo, paso a paso

Con esta descripción, se puede rehacer fuera de la aplicación cada
emparejamiento del libro de Comparaciones, el número público de cada
contribución y, mientras ningún olvido tache un nombre en el censo, el de cada
persona. Lo hacen `herramientas/verificar.mjs`, con los documentos descargados,
y `rehacer`, con otro sorteo escrito aparte, que no comprueba el número de cada
persona. `nucleo` comprueba que los vectores de esta sección son los que calcula
el servicio.

**Cada comicio tiene su semilla**, 64 dígitos hexadecimales (256 bits) sacados
al azar al convocar, que la cabecera del libro publica al concluir el comicio.
Desde la convocatoria, un acta del registro administrativo, que firma el
servicio, publica su huella SHA-256, la del texto de esos 64 dígitos. Como la
cabecera del libro cita esa acta, quien guardó el registro o el calendario
comprueba que la semilla publicada es la comprometida.

La otra entrada del sorteo es la huella de la lista congelada, que
Contribuciones publica al abrirse la Votación, con la lista de sus hojas, y que
la cabecera del libro repite.

**El generador es el SHA-256 en modo contador.** Cada comicio tiene un flujo con
el que numera la lista, «numeracion», y uno de emparejamientos por cada votante,
«sorteo», que incluye su número del censo *c*.

La extracción *k* de un flujo, contando desde uno, es el SHA-256 del texto
«numeracion:semilla:lista:*k*» o «sorteo:semilla:lista:*c*:*k*», con la semilla
y la huella de la lista en minúsculas y *c* y *k* en decimal. Sus trece primeros
dígitos hexadecimales, leídos como un entero de 52 bits y divididos por 2⁵², dan
un número *u* en [0, 1). En Python:

```python
u = int(hashlib.sha256(f"sorteo:{semilla}:{lista}:{c}:{k}".encode()).hexdigest()[:13], 16) / 2**52
```

Con la semilla «0123456789abcdef» cuatro veces seguidas (su huella empieza por
a8ae6e6e) y la lista de huella e3b0c442… (la del texto vacío), las seis primeras
extracciones del sorteo del número 1 del censo son 0,8011052482, 0,6083733017,
0,0142175743, 0,6385161132, 0,9294548331 y 0,7103897997.

La semilla entra en cada extracción y no se deduce de ellas, así que, mientras
sea secreta, ningún votante sabe cuál viene. La lista entra porque no existía
cuando se sacó la semilla.

Como el operador del servicio sí conoce la semilla, cada votante tiene su flujo.
Con uno para todo el comicio, gastado en el orden del libro, el servicio podría
escoger la pareja de cualquiera adelantando o retrasando duelos ajenos, y el
libro se reharía igual.

Con uno por votante, la pareja de cada cual solo depende de sus propios duelos y
de los pesos del bloque vigente. Abierta la Votación, al servicio solo le queda
escoger si sirve un duelo antes o después de que se cierre un bloque.

**Cada votante consume su flujo en el orden de sus filas del libro**, desde la
extracción 1. Cada emparejamiento propuesto toma las extracciones que necesita,
también el que no votó y el anulado después, y ninguna se gasta sin dejar su
fila.

**El libro** tiene una fila por acto, en orden cronológico. La del
emparejamiento dice «A vs. B», con los números públicos en el orden en que se
enseñaron, y la del voto, «Gana X».

Las dos contienen el número del censo de quien vota y el mismo par, que une el
voto con su emparejamiento. La fila que anula un derecho al olvido dice «Anulado
por derecho al olvido».

**El bombo** son las contribuciones vigentes, en el orden de su número público,
sin la de quien vota. Cada una pesa (*F* + 1) / (*C* + 1), con los votos a favor
(*F*) y en contra (*C*) que tenía al cerrarse el último bloque, pues los pesos
se recalculan cada *m* votos emitidos (la cadencia que fija la cabecera) y
entretanto no cambian. Con *W* la suma de los pesos, un emparejamiento se sortea
así:

1. **La primera contribución.** Con una extracción *u*, se parte de *u*·*W* y se
   le resta el peso de cada contribución, en el orden del bombo. Sale la primera
   con la que el resto queda en cero o por debajo.
2. **La segunda.** Sale igual, con otra extracción, desde *u*·(*W* − *wᵢ*), con
   *wᵢ* el peso de la primera, que se salta.
3. **Sin repetir.** Si quien vota ya juzgó esa pareja, en cualquier orden, se
   vuelve al paso 1. Cada intento gasta dos extracciones, y hay cien intentos.
4. **El lado.** Con otra extracción, si *u* < 0,5, la primera va a la izquierda
   del «vs.» y, si no, a la derecha.
5. **La reserva.** Si los cien intentos no encuentran una pareja libre, se
   enumeran las libres en el orden del bombo, por la primera de las dos y luego
   por la segunda. Cada una pesa *wᵢ*·*wⱼ*·(1/(*W* − *wᵢ*) + 1/(*W* − *wⱼ*)), un
   valor proporcional a la probabilidad de que la den los pasos 1 y 2. Con *P*
   la suma de esos pesos, una extracción elige una con el mismo recorrido, desde
   *u*·*P*, y otra decide el lado como en el paso 4.

Las cuentas son en coma flotante de doble precisión (IEEE 754), las de Python y
JavaScript, y en el orden en que se escriben:

- cada peso, con una división;
- *W*, sumando los pesos desde cero en el orden del bombo;
- *W* − *wᵢ*, con una sola resta;
- el peso de cada pareja, de izquierda a derecha;
- *P*, sumando esos pesos en el orden en que se enumeran.

Restar no equivale a acumular. Con los pesos 1/2, 6/5, 5/2, 6/5 y 1, *W* es 6,4,
y con *u* = 0,84375, *u*·*W* es 5,4. Si se restan, tras la cuarta queda un resto
de 2,2·10⁻¹⁶, y sale la quinta; si se acumulan, la cuarta llega justo a 5,4, y
saldría ella.

Si por redondeo el resto no llega a cero, sale la última admisible. Una pareja
entregada a la primera gasta tres extracciones, y una de la reserva, doscientas
dos.

**Un duelo, de principio a fin.** Con la semilla y la lista del ejemplo de las
extracciones, el número 1 del censo pide su primer duelo a un bombo de cinco
contribuciones, ninguna suya, de números públicos 1 a 5 y con los pesos del
ejemplo del redondeo, que suman *W* = 6,4:

1. La primera extracción por *W* da 5,1270…, y tras restar los pesos de la 1,
   la 2 y la 3 quedan 0,9270…: la cuarta lo deja en −0,2729…, y sale la 4.
2. Sin la 4, *W* − *w₄* es 5,2. La segunda extracción por 5,2 da 3,1635…, y
   tras restar los pesos de la 1 y la 2 quedan 1,4635…: la tercera lo deja en
   −1,0364…, y sale la 3.
3. El número 1 aún no ha juzgado esa pareja, así que vale.
4. La tercera extracción no llega a 0,5: la primera, la 4, va a la izquierda.

El libro anota «4 vs. 3», y el siguiente emparejamiento de ese votante empieza
por su cuarta extracción.

**Un derecho al olvido** no impide rehacer el sorteo, porque su acta en el
registro administrativo indica en qué punto del libro se ejerció. El acta
empieza por «Ejerce el derecho al olvido (número *k* del censo, tras la fila *f*
del libro)» y, si tachó un nombre, sigue con los cambios. El olvido cae así
entre la fila *f* y la siguiente, aunque compartan su segundo.

Si aún no hay filas, el acta dice «antes de la primera fila del libro». Si quien
se va no figura en ese censo, o este aún no se ha publicado, empieza solo por
«Ejerce el derecho al olvido», y el sorteo no cambia.

Las filas que anula conservan su sitio, su hora y el número *k*, y las de cada
duelo comparten un par, rehecho sobre la primera de ellas. De cada par, la
primera fila fue un emparejamiento y la segunda, si la hay, su voto.

Hasta el acta, cuentan como lo que eran, de modo que el emparejamiento sale como
cualquier otro y el voto pesa con su sentido, que ya no se publica. Vale el
sentido que reproduce el resto del libro, y si lo reproducen los dos,
cualquiera. Cuando se van varios que votaron seguidos, los sentidos posibles
pueden ser demasiados para probarlos todos, y entonces el verificador avisa e
indica hasta qué fila del libro llegó.

Si el olvido llega en plena Votación, desde la fila siguiente a *f* la
contribución de *k* deja de estar vigente, y dejan de contar los votos que
emitió *k*. Los que otros dieron en duelos con esa contribución siguen contando,
también en el peso de su rival. El duelo con ella que alguien tuviera sin votar
se queda sin voto, y a esa persona se le sortea otro.

Los bloques se cuentan con los votos que quedan, y los pesos son los de los
primeros ⌊*v*/*m*⌋·*m* de ellos, con *v* los que quedan antes de cada
emparejamiento. Así, el corte puede retroceder, y algún voto ajeno, dejar de
pesar hasta que se cierre otro bloque.

Las filas hasta la *f* tienen una hora no posterior a la del acta, y las de
después, no anterior, como comprueban Comparaciones y el verificador.

**El número público procede del otro flujo**, el de la numeración. La lista
congelada son las hojas de las contribuciones, de menor a mayor y cada una con
su puesto, sin texto ni firma.

Su huella SHA-256 es la de la congelación, sobre los octetos exactos que
describe [Hojas, lista y cadenas](#hojas-lista-y-cadenas). Contribuciones
publica al cierre la sal y la hoja de cada una.

Con el flujo «numeracion» de la semilla y esa huella, se baraja la lista 1, 2,
…, *n* por Fisher–Yates hacia atrás. Para *i* de *n* − 1 a 1, contando los
puestos desde cero, se intercambian el *i* y el ⌊*u*·(*i* + 1)⌋, cada vez con la
extracción siguiente. El número público de la hoja *k* de la lista congelada es
el puesto, contado desde uno, en que queda *k*.

Con la semilla y la lista del ejemplo de las extracciones y diez
contribuciones, el barajado da 1, 5, 7, 10, 2, 4, 3, 9, 6, 8: el número público
2 es la quinta hoja de la lista congelada.

**El censo se numera con un congruencial lineal**, porque se publica numerado y
no guarda ningún secreto. Los ocho primeros dígitos hexadecimales de la huella
del censo alfabético, que describe
[Hojas, lista y cadenas](#hojas-lista-y-cadenas), son la semilla *a*.

Cada extracción multiplica *a* por `1664525`, le suma `1013904223`, se queda con
el resto de dividir por 2³² y devuelve *a* / 2³². Con ella se baraja igual. Con
la semilla 2f4c3b1a y diez personas, el barajado da 3, 9, 6, 7, 5, 4, 1, 10, 2,
8: el número 1 es la tercera del censo alfabético.

## Formato de los documentos

Las huellas se calculan sobre los octetos exactos de cada documento y, algunas,
sobre textos que no se descargan (el censo alfabético y la fila de cada hoja o
eslabón).

La lista congelada se descarga mientras se vota y, al concluir el comicio, se
rehace con las hojas de Contribuciones. `nucleo` comprueba que los ejemplos y
las frases de esta sección son los del servicio.

### El CSV y su cabecera

**El CSV se codifica en UTF-8, sin marca de orden de bytes (BOM).** Cada celda
se escribe entre comillas dobles, con la comilla de dentro doblada, y las de una
fila se separan con comas. Entre filas hay un salto de línea LF, sin retorno de
carro ni salto tras la última, y la primera contiene los nombres de las
columnas.

El punto y coma divide cada celda en trozos. El que empieza por `=`, `+`, `-`,
`@`, tabulador, retorno de carro o apóstrofo, tras sus comillas si las lleva,
recibe delante un apóstrofo, que se quita al leerlo. Así, no lo ejecuta ninguna
hoja de cálculo, separe por la coma o por el punto y coma, y lo firmado se
recupera entero. Un documento con las celdas «Dijo "sí"», «=1+1», «👩‍💻 ok» y
«Uno;"-2"» se escribe de este modo:

```csv
"ID","Texto"
"1","Dijo ""sí"""
"2","'=1+1"
"3","👩‍💻 ok"
"4","Uno;'""-2"""
```

Su SHA-256 es 2d5be2a6c6b7cdafefd4eba8614810ab071e918a67d08b7a104d32f58c8f694e.
El `csv.writer` de Python, con sus opciones por defecto, escribe otros octetos
(comillas solo donde hacen falta, CRLF) y cambia la huella. Con
`quoting=csv.QUOTE_ALL` y `lineterminator="\n"`, escribe los mismos, salvo el
último salto de línea y, en las cabeceras, las comillas de la almohadilla.

**La cabecera** del libro de Comparaciones y la de Referentes, los únicos
documentos que la tienen, preceden a la fila de las columnas, con una línea por
frase. Cada línea contiene una almohadilla, la única celda sin comillas, y la
frase en la siguiente, con las mismas reglas (`#,"semilla del sorteo: …"`). Un
lector de CSV tiene que saltárselas (en pandas, `comment='#'`).

Cada frase aparece en su orden y una sola vez, salvo la que baja el techo de
votos, repetida por cada olvido que lo bajó. Una frase de más, aunque se lea
bien, no es de la aplicación.

Estas son las frases del libro, en un comicio de la casa «Ateneo», con puntos
suspensivos en el lugar de cada huella:

```text
comparaciones · Asamblea general · Ateneo
261 acciones ordenadas cronológicamente: 124 emparejamientos propuestos, 121 votos emitidos y 16 filas anuladas por derecho al olvido
la Votación se abrió el 29/03/2026 10:00:00 UTC y se cerró el 05/04/2026 10:00:00 UTC
semilla del sorteo: …
su huella SHA-256, comprometida al convocarse el comicio en el acta 5 del registro administrativo (01/03/2026 10:00:00 UTC): …
huella de la lista congelada, que entra en cada extracción: …
huella del censo congelado al abrirse la Votación, que da su número a cada votante: …
los pesos del sorteo se rehacen cada 1 voto (§9.1 del diseño)
la cadencia sale de 7 contribuciones vigentes y 180 encuentros previstos: 12 personas del censo por un techo de 15
techo de votos por votante, común a todo el censo: 15, con la ratio de 20 fijada al abrirse la Votación y 7 contribuciones vigentes
desde el acta 61 del registro administrativo (01/04/2026 18:05:12 UTC), con 6 contribuciones vigentes, el techo baja a 10
nadie llegó a votar 3 de esos emparejamientos
el registro administrativo llevaba 60 actas al abrirse la Votación; el eslabón de la última era …
el registro administrativo llevaba 61 actas al cerrarse la votación; el eslabón de la última era …
cada fila lleva una sal al azar, una hoja y un eslabón: la hoja es el SHA-256 de la sal, dos puntos y sus celdas de acción y par, como se publican, y el eslabón, el del eslabón de la anterior, dos puntos y sus celdas de fecha, hora, votante y hoja; la primera encadena con la huella de la lista congelada, y una fila anulada pierde su sal y conserva su hoja
```

Las filas anuladas, el techo que baja y los emparejamientos sin votar solo se
cuentan si los hubo, y lo que es uno solo va en singular («1 acta», «1
contribución vigente»).

El comicio y la casa figuran con el nombre de hoy, el último que les asignan
[sus actas](#las-actas). El nombre de la casa se lee en el acta de su despliegue
y en cada acta que la renombra; el del comicio, en la última convocatoria
anterior al acta de su semilla y, desde ahí, en cada acta que lo renombra.

El registro contiene también las convocatorias de los demás comicios de la casa.
Si antes de la semilla no hay ninguna, el comicio nació con la casa, como
`Primer comicio`.

Cuando la casa, el comicio o un vínculo llevan el nombre de una persona y su
olvido lo tacha, el resultado puede coincidir con otro. Entonces se le añade un
número (`Comisión de Identidad olvidada (2)`). Si vuelve a coincidir, se le
añade otro más. Las actas de antes no lo recogen.

Un nombre puede contener las palabras de esas actas (`» como «`, por ejemplo),
así que no se parten por ellas, sino que se leen con lo ya dicho en el registro.
Cada cambio empieza por el nombre anterior, y el nuevo se extiende hasta la
comilla final.

En el despliegue, el Anfitrión fundacional es el del acta de su código, que se
firma a la vez, y la casa es lo que queda entre las comillas. El ámbito que se
declara después de nacer el comicio sigue al nombre que este tiene entonces.

Tras el cierre, el libro solo varía por un cambio de nombre o por un olvido que
anula filas o que tacha, dentro del nombre de la casa o del comicio, el de una
persona. Lo anota entonces al final de su cabecera:

- la huella publicada al cierre, con su fecha;
- la advertencia de que la de este archivo ya no puede coincidir;
- la lista de lo que ha cambiado, un cambio por línea tras una semirraya («–») y
  un espacio, o el aviso de que nada de lo que consta lo explica.

Así, con un cambio de nombre:

```text
huella SHA-256 publicada al cierre: …64 cifras hexadecimales… (05/04/2026)
la huella de ESTE archivo ya no coincide con aquella, ni puede volver a coincidir, porque la lleva dentro
lo que ha cambiado desde entonces:
– el comicio se llamaba «Asamblea general» y hoy se llama «Asamblea de otoño»
```

Con los nombres de entonces en la primera línea de la cabecera, y sin las que se
le añadieron al final, el archivo recupera la huella publicada. Si se anularon
filas o se tachó un nombre, ya no, porque falta lo que decían.

Las frases de Referentes, en el comicio del ejemplo, son estas:

```text
participación: 9 de 11 cuentas con voto, el 81 %, truncado
umbral de participación, fijado al abrirse la Votación: 60 %, que la participación alcanza
cuentas con voto, por su número del censo: 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12
índice de libertad de expresión, sobre 6 contribuciones vigentes: el 95 % ha recibido al menos 31 visualizaciones, con 0 apartadas, y la menos vista, 31 visualizaciones
```

Si no se llega al umbral, la segunda acaba en «que la participación no alcanza».
Tiene voto, lo haya usado o no, la cuenta del censo que al cerrarse la votación
estaba activada y con un rol de la casa, y la que borró un olvido ya no lo
tiene. De *n* contribuciones vigentes, el índice aparta las ⌊*n*/20⌋ que menos
veces aparecieron en el libro, y el suelo son las veces que apareció la
siguiente.

### Fechas, cifras y textos

**Las fechas y las horas** se escriben en UTC, «DD/MM/AAAA» y «HH:MM:SS». Solo
el acta del calendario usa la zona del comicio, que nombra, y repite el cierre
en UTC.

**Las cifras** que cuentan algo se escriben en español, con coma decimal y punto
de millares desde las cinco cifras («1234», «12.345»), como la ratio en las
actas que declaran o cambian la configuración. Prescinden del punto los
ordinales (un «ID», el número de un acta o del censo), los porcentajes y, en la
cabecera del libro, el techo y la ratio.

**Cada sal** son 32 dígitos hexadecimales en minúscula, 128 bits al azar, y no
se repite en su documento.

**Los textos libres** son cada contribución, cada vínculo y cada nombre, también
el del comicio y el de la casa. Se escriben en una línea, como se leen:

- sin controles;
- sin más blanco que el espacio, nunca dos seguidos ni en los bordes;
- en forma compuesta (NFC);
- sin nada de lo que no se ve, salvo las uniones y los selectores que cambian
  cómo se pinta lo de al lado (los de un emoji, un ideograma o una escritura que
  liga sus letras).

Una contribución lleva de 11 caracteres (puntos de código) al tope que su
comicio fijó antes de abrir la sala de publicación. Solo puede pasarlo aquella
en la que un olvido tachó un nombre, porque «Identidad olvidada» ocupa 18.

La contribución que un olvido retira con la lista ya congelada figura en
Contribuciones como `[Retirada por su autor]`, sin sal, pero con su número, su
firma y su hoja. Por eso nadie puede firmar ese texto.

### Las actas

Cada clase de acta se escribe siempre con las mismas palabras, aquí con puntos
suspensivos en el lugar de cada dato. Quien coteja es un Gestor o el Anfitrión,
con su cuenta activada y nunca sobre la suya. Estas son las que cambian una
cuenta:

| Acta | Quién la firma | Cómo deja la cuenta |
|---|---|---|
| `Despliega la casa «…» y asigna el rol Anfitrión a …` | un Técnico o la Dirección; es la primera del registro | la de quien la funda, sin cotejar y como Anfitrión |
| `Crea su cuenta de Participante` | su titular | sin cotejar |
| `Coteja el vínculo de …: …` | quien coteja | con ese vínculo |
| `Corrige el vínculo de …: … → …` | quien coteja | con el segundo vínculo en lugar del primero |
| `Emite código personal para …` | quien coteja | cotejada |
| `Activa su cuenta con su código personal` | su titular | activada para siempre |
| `Agota los intentos de su código personal, que queda anulado: el alta vuelve a la cola` | su titular | sin cotejar, hasta que recibe otro código |
| `Declina el alta de …: …` y `Devuelve a la cola el alta de …` | quien coteja | sin cotejar |
| `Asigna el rol … a …` | el Anfitrión, los de Participante y Gestor; un Técnico de visita, el de Anfitrión, y la Dirección, todos | con ese rol; solo el de Técnico no es de la casa |
| `Releva de la anfitrionía a …: …` | un Técnico de visita o la Dirección, que en la siguiente nombra a otra persona | como Participante |
| `Ejerce el derecho al olvido…` | «Identidad olvidada» | borrada, si la nombraban las actas que cita |

Mientras en su casa no coteje nadie, al Anfitrión lo cotejan un Técnico o la
Dirección, que firma como «Dirección de Zovilop».

Las demás no cambian ninguna cuenta. Las cinco primeras se firman a la vez, en
este orden, al convocar un comicio, y el que nace con la casa no tiene la de la
convocatoria ni la del ámbito:

| Acta | Quién la firma |
|---|---|
| `Convoca el comicio «…»` | el Anfitrión |
| `Declara su ámbito: …` | el Anfitrión |
| `Fija el calendario: cuatro semanas desde el 08/03/2026 a las 12:00 (Europe/Madrid); la votación cierra el 05/04/2026 a las 12:00, en UTC 2026-04-05T10:00:00.000Z` | el Anfitrión o quien despliega la casa |
| `Compromete la semilla del sorteo: su huella SHA-256 es …` | «Servicio Zovilop» |
| `Declara la configuración del comicio: 20 votos por participante, un máximo de 500 caracteres y un umbral de participación del 60 %` | quien fija el calendario |
| `Actualiza la configuración del comicio: votos por participante de 20 a 15; máximo de caracteres de 500 a 400; umbral de participación del 60 % al 55 %` | el Anfitrión, solo con lo que cambia |
| `Declara el ámbito de «…»: …`, `Fija el enunciado: «…»`, `Retira el enunciado`, `Renombra el comicio «…» como «…»`, `Renombra la organización «…» como «…»` y `Renueva la clave de alta` | el Anfitrión |
| `Inicia la visita a «…»: …` y `Finaliza la visita` | el Técnico que la hace |
| `Actualiza el marco del servicio: …` | la Dirección, solo con lo que cambia, como «votos por participante, del margen de 10 a 30 al de 10 a 25» |

### El ámbito y el censo

**El ámbito** figura en su acta tras `Declara su ámbito: ` o tras
`Declara el ámbito de «…»: `, y es «Toda la organización» o los vínculos
separados por una coma y un espacio. Detrás se enumeran las excepciones, si las
hay, cada lista tras su marca (` · dentro pese al ámbito: ` o
` · fuera pese al ámbito: `) y con los nombres separados igual.

Ningún vínculo se llama «Toda la organización», con las mayúsculas, las tildes y
el alfabeto que sean, ni contiene esa coma con su espacio o una marca. Tampoco
las admite el nombre de un Anfitrión fundacional, el único que se escribe a
mano. Así, el acta se lee sin dudas.

El primer comicio de cada casa nace sin declarar el suyo, y es de toda la
organización hasta que un acta lo cambie.

**El censo y las cuentas con voto** se deducen de [las actas](#las-actas) de
cada cuenta. El censo son las cuentas cotejadas a las que alcanza el ámbito, con
las actas que cuenta el sello de la apertura. Las cuentas con voto son las del
censo que, con las actas que cuenta el sello del cierre, están activadas y
tienen un rol de la casa.

### Las columnas

Cada documento tiene estas columnas, y sus filas siguen este orden:

| Documento | Columnas | Filas |
|---|---|---|
| Censo | «ID» (el número del censo), «Nombre y apellidos» y «Vínculo» | por número, con «Identidad olvidada» y una raya («—») en la fila de quien se fue |
| Contribuciones | «ID» (el número público), «Contribución», «Firma» (el número del censo de quien la firmó), «Sal» y «Hoja» | por número |
| Comparaciones | «ID», «Fecha (UTC)», «Hora (UTC)», «Acción», «Votante» (un número del censo), «Par», «Sal», «Hoja» y «Eslabón» | en orden cronológico |
| Referentes | «#» (el puesto), «Pts», «Vis» (las veces que apareció en el libro), «ID» (el número público), «Contribución» y «Firma» | por puesto |
| Registro administrativo | «ID», «Fecha (UTC)», «Hora (UTC)», «Actor», «Acción», «Sal», «Hoja» y «Eslabón» | en el orden en que se firmó |

Cada archivo se llama como su documento y su comicio, en minúsculas, sin tildes
y con guiones (`referentes-asamblea-general.csv`), salvo el censo, que es
`participantes-asamblea-general.csv`, y el registro administrativo, que es
`administracion-asamblea-general.csv`.

### Hojas, lista y cadenas

**La hoja de una contribución** es el SHA-256 de su sal, el signo de dos puntos
(«:») y dos celdas, escritas como en un documento, con el nombre de quien la
firma y su texto. El nombre es el que da el censo al número de la firma, que no
va en la hoja porque al firmar aún no hay números.

Con la sal ffeeddccbbaa99887766554433221100, la contribución de Zoe Martín
resume

```text
ffeeddccbbaa99887766554433221100:"Zoe Martín","'+Fuentes en la plaza."
```

en la hoja 450dc0144bcb75b9e915b88080bd8ec1ffd0278c408df86fc8e7d864a0efbea4.

**La lista congelada** son sus hojas de menor a mayor, cada una con su puesto,
en CSV con las columnas «ID» y «Hoja», y su SHA-256 es la huella de la
congelación. Con tres contribuciones:

| Sal | Quien firma | Texto firmado | Hoja |
| --- | --- | --- | --- |
| 00112233445566778899aabbccddeeff | Bruno Díaz | Abrir la sala a las ocho. | bd14dfafb7174ee0bc3d788406e7aa4cae65942d6068d8d8650fad4a44879031 |
| 0123456789abcdef0123456789abcdef | Ángela Ruiz | Grabar los ensayos, como dijo Zoe Martín. | 46a82a2760f8bff6f0c6ac48e33f881161782ce5670e3d5c96e66eeb7b7721f3 |
| ffeeddccbbaa99887766554433221100 | Zoe Martín | +Fuentes en la plaza. | 450dc0144bcb75b9e915b88080bd8ec1ffd0278c408df86fc8e7d864a0efbea4 |

la lista congelada es

```csv
"ID","Hoja"
"1","450dc0144bcb75b9e915b88080bd8ec1ffd0278c408df86fc8e7d864a0efbea4"
"2","46a82a2760f8bff6f0c6ac48e33f881161782ce5670e3d5c96e66eeb7b7721f3"
"3","bd14dfafb7174ee0bc3d788406e7aa4cae65942d6068d8d8650fad4a44879031"
```

y su huella, ee3b1806fd8fddccce527c90658b1081d48446efdbeb6692445dedc5027ee05e.
Con la semilla del ejemplo de «El sorteo, paso a paso», el barajado da 2, 1, 3:
el número público 1 es la segunda hoja de la lista, la de Ángela Ruiz; el 2, la
de Zoe Martín, y el 3, la de Bruno Díaz.

**El censo alfabético** ordena las filas del censo por el nombre, carácter a
carácter por su punto de código (el orden de los octetos UTF-8: el de
`sorted()` en Python o `LC_ALL=C sort`), y las numera desde uno en ese orden,
con las columnas del censo publicado. Con tres personas:

```csv
"ID","Nombre y apellidos","Vínculo"
"1","Bruno Díaz","Coro"
"2","Zoe Martín","Vecina"
"3","Ángela Ruiz","Socia 12"
```

Su huella es fa46858a49c6d2a74b9318de6dbe66e39fc0aee69a815f692d075844a6f82836,
así que la semilla del congruencial es fa46858a. Con ella, el barajado da 2, 3,
1: el número 1 del censo es Zoe Martín; el 2, Ángela Ruiz, y el 3, Bruno Díaz.

La cabecera del libro no cita esa huella, sino la del censo publicado. Si un
olvido tacha después un nombre en él, ya no se rehacen ni esas dos huellas ni
los números, que siguen siendo los mismos.

**La hoja de un acta del registro** es el SHA-256 de su sal, dos puntos y sus
celdas de fecha, hora, actor y acción, escritas como en el documento. Su eslabón
es el SHA-256 del eslabón del acta anterior, dos puntos y la hoja. Para la
primera acta, el eslabón anterior es el texto vacío.

Con la sal 89abcdef0123456789abcdef01234567, la primera acta resume

```text
89abcdef0123456789abcdef01234567:"01/03/2026","10:00:00","Ana Ruiz","Despliega la casa «Ateneo» y asigna el rol Anfitrión a Bruno Díaz"
```

en la hoja a9769fcf73c673e7f31a24aadf31b18f3f0478c800f53e8616abcf24dece71da, y
su eslabón es el SHA-256 de «:» y esa hoja:
6d8daebc21248fcebf2cfa4a26f00ec58b3728a8683f7e24c2a7894f09cd974a.

**La huella de lo que tacha un olvido** acredita cómo queda. El acta o la
contribución que cambia conserva su hoja, con la que la cadena y la lista
congelada se siguen comprobando enteras, y recibe otra sal, al azar. La huella
es la hoja que resulta de esa sal, con la misma cuenta que cualquier otra.

El acta del olvido la escribe tras cada acta y cada contribución que cambió,
primero las actas y después las contribuciones, cada lista de menor a mayor:
«…; cambia el acta 3 (queda con la huella …) y la contribución 12 (queda con la
huella …)».

Quien lee una fila rehace su hoja con la sal y las celdas que publica. Tiene que
obtener la que figura en ella o, si la cita algún olvido, la huella que le pone
el último, y entonces la fila contiene «Identidad olvidada». Si obtiene otra,
alguien la cambió.

Si Zoe Martín se fuera, el acta en que creó su cuenta, la del 01/03/2026 a las
10:05:00, conservaría su hoja, y con la sal nueva
76543210fedcba9876543210fedcba98, el olvido la citaría con la huella de

```text
76543210fedcba9876543210fedcba98:"01/03/2026","10:05:00","Identidad olvidada","Crea su cuenta de Participante"
```

que es 3ce5c1633f723cc34cd2a4144279586ec6915e4176164815d7edc7b440b56f81. Y a la
contribución 1, que la nombra y firma Ángela Ruiz, con la sal nueva
456789abcdef0123456789abcdef0123, la citaría con la huella de

```text
456789abcdef0123456789abcdef0123:"Ángela Ruiz","Grabar los ensayos, como dijo Identidad olvidada."
```

que es 3809fdd2203b2ce35ec6e18357ecc8f39f14805eecb0aac24f442c0718fd116b.

Esas huellas siguen en el registro, pero con ellas nadie prueba nombres. Si
después se va otra persona a la que la fila también nombra, la fila cambia otra
vez de sal, y la primera huella ya no se puede rehacer. Tampoco se publica la
sal de una contribución hasta que concluye el comicio, para que, en plena
Votación, nadie deduzca de la huella quién firma el texto que tiene delante en
un duelo.

La contribución a la que se tacha un nombre antes de congelarse la lista pierde
su sal sin recibir otra, porque aún no tiene número con que citarla. Solo vale
si el registro anota un olvido entre el nacimiento del comicio y la apertura de
la Votación.

**El registro de cada comicio es una vista del de su casa**, con su propia
numeración desde 1 y su propia cadena desde el texto vacío. Reúne:

- todas las actas de la casa, también las anteriores a su convocatoria (altas,
  cotejos, códigos, nombramientos, convocatorias, visitas, olvidos…);
- las suyas, de su ámbito, su nombre, su enunciado, su configuración, su
  calendario y su semilla;
- las del marco del servicio, desde su primera acta propia.

Las actas de la casa aparecen en los registros de todos sus comicios en el mismo
orden, con la misma sal y la misma hoja, y así se comparan dos de ellos. Si el
de un comicio convocado después contara otra historia de la casa, sus hojas no
casarían con las del anterior, que ya comprometieron sus sellos y los testigos
de quienes lo vieron.

La excepción es el acta de un olvido, porque su frase habla de cada comicio:

- el número que quien se fue tenía en su censo, con la última fila de su libro;
- el ordinal de cada acta que cambió en ese registro;
- el número de cada contribución de ese comicio que cambió.

**El par** de un duelo son los quince primeros dígitos del SHA-256 del votante,
la acción y «fecha hora» de su primera fila, cada uno con su longitud en
caracteres y dos puntos delante, unidos por «|». La fila de su voto repite el
par. El número 3 del censo, emparejado con «1 vs. 2» el 01/03/2026 a las
10:00:00, lleva el par de «1:3|7:1 vs. 2|19:01/03/2026 10:00:00»,
8884579b317ad8e.

**La hoja de una fila del libro** es el SHA-256 de su sal, dos puntos y sus
celdas de acción y par, escritas como en el documento. Su eslabón es el SHA-256
del eslabón de la anterior, dos puntos y sus celdas de fecha, hora, votante y
hoja. La primera encadena con la huella de la lista congelada.

Con la sal fedcba9876543210fedcba9876543210, esa fila resume

```text
fedcba9876543210fedcba9876543210:"1 vs. 2","8884579b317ad8e"
```

en la hoja 43066a94858f73d052aea4be55b1c0425a94e1d497c7c73f95bbddd04ec7e505.
Como primera tras la lista congelada de tres contribuciones, resume

```text
ee3b1806fd8fddccce527c90658b1081d48446efdbeb6692445dedc5027ee05e:"01/03/2026","10:00:00","3","43066a94858f73d052aea4be55b1c0425a94e1d497c7c73f95bbddd04ec7e505"
```

en el eslabón 1ec61ad520cbfc8680642ea59f881d3e3b92dff0ac6c7a0f075017ff01439e24.

Una fila anulada por un olvido pierde su sal y conserva su hoja, que sin la sal
no revela nada, y el par de su duelo se rehace sobre la primera fila anulada. Su
eslabón se rehace como el de cualquier otra, porque su fecha, su hora y su
votante siguen a la vista, y si se pusiera a nombre de otro número, ya no
coincidiría.

### La cadencia y la clasificación

**La cadencia de los pesos**, *m*, se deduce de lo publicado: *m* = máx(1, *V*)
/ ln(máx(2, *N*·*T*)), redondeado al entero más cercano (las mitades, hacia
arriba) y al menos uno. *V* son las contribuciones vigentes y *T*, el techo de
votos, los dos al abrirse la Votación, y *N*, las personas del censo. El techo
es mín(ratio, (*V* − 1)(*V* − 2) / 2), y cero con menos de tres contribuciones.

La cabecera del libro anota las tres cifras, y Comparaciones comprueba que *m*
se deduce de ellas, que *V* y *T* son las de la línea del techo y que *N* son
las filas del censo publicado. Con 21 vigentes, 25 personas y un techo de 15,
*m* = 21 / ln(375) = 3,54…, que da 4.

**La clasificación** ordena las contribuciones vigentes por su puntuación, (*F*
+ 1) / (*C* + 1), comparada en cruz con enteros, y a igual puntuación, por su
número público. Referentes publica el primer cuarto, las ⌊*n*/4⌋ primeras de las
*n*, y al menos una si hay alguna.

**«Pts»** es la puntuación con dos decimales. Parte del decimal más corto que
equivale al mismo número en coma flotante (`repr()` en Python, `String()` en
JavaScript), redondeado a dos decimales con las mitades hacia arriba.

Redondear el valor binario exacto, como hacen `printf` o `f"{x:.2f}"` en Python,
produce a veces otra cifra. En los documentos, 5/8 sale «0,63» y 3/40, «0,08»;
con esas funciones, `0.62` y `0.07`.

En Python, la cuenta es
`Decimal(repr(x)).quantize(Decimal("0.01"), ROUND_HALF_UP)`. La aplicación lo
escribe con código propio, sin las funciones de formato del navegador, para que
la huella del documento no dependa de su versión.

## Relación con el diseño de origen

El PDF de Polivoz es la especificación conceptual y estadística, con la
actualización por bloques y seis índices, que `polivoz-org.R` y `simulador.cpp`
evalúan por simulación. El *Alias Method* solo aparece en el código de esa
simulación. La DEMO se aparta de Polivoz a propósito en los puntos de la tabla,
que explica para cada uno qué dice el diseño (con su sección o apéndice), qué
hace la DEMO y por qué.

El diseño no dice quién organiza un comicio ni cuánto dura. Los cinco roles, las
cuatro semanas, el Registro, la Verificación y el registro administrativo son de
la DEMO. Están, en cambio, las diez páginas que esboza el diseño (Apéndice F),
aunque sin contraseña ni vídeos, como recoge
[Lo que le falta para un comicio real](#lo-que-le-falta-para-un-comicio-real).

Cuenta como divergencia lo que contradice al diseño y también lo que el diseño
calla y la DEMO decide, si cambia lo que se vota, se publica o se mide. Donde el
código aplica una, un comentario la nombra con su clave, como divergencia
«propia», y `compila` exige que cada clave del código tenga su fila y cada fila
su sitio en el código.

| Clave | El diseño | La DEMO | Por qué |
|---|---|---|---|
| «propia» | Su simulador sortea entre todas las contribuciones, también la de quien vota. | A nadie se le propone su propia contribución. | Con pocas contribuciones, la propia aparecería a menudo y el conflicto de interés sería estructural. |
| «ratio» | Estudia de 10 a 30 votos por publicación (§9 y §9.2), y su simulador hace votar a tantas personas como publicaciones. | La ratio es de votos por participante, y el techo de votos, común a todo el censo, no pasa de las parejas que puede juzgar quien firma. | Con el techo común, publicar no cuesta influencia. |
| «encuentros» | La cadencia de los pesos divide los candidatos entre ln(candidatos · ratio esperada) (§9.1 y Apéndice H). | Cuenta los encuentros como personas del censo por el techo de votos. | En la DEMO, vota todo el censo, haya firmado o no, y nadie más veces que el techo. |
| «reserva» | Si cien intentos no encuentran una pareja libre, su simulador da por buena la última. | Sortea entre las parejas libres, cada una con su peso. | Así, nadie juzga dos veces la misma pareja, como pide el §9.1. |
| «lineal» | Su simulador sortea con el *Alias Method* y, si la segunda contribución sale igual que la primera once veces seguidas, toma la siguiente del vector. | Sortea con un recorrido lineal ponderado, y la segunda contribución sale en proporción a su peso entre las demás. | La tabla del *Alias Method* admite varias construcciones, y con cada una la misma semilla daría otro libro. |
| «lado» | Muestra la publicación A «en la mitad izquierda o superior de la pantalla», y la B, en la otra (§9), sin decir cuál de las dos sorteadas es A. Su simulador no tiene lados. | Otra extracción decide el lado de cada una. | La mejor puntuada sale primera más veces, y sin ese sorteo tendería a la izquierda, donde cualquier sesgo de posición se sumaría a su puntuación. |
| «esperas» | No fija ninguna, y quiere que aportar una reflexión «cueste muy poco» (§2) y que el voto sea «rápido» (§9.3.5). | El voto espera treinta segundos desde que se sirve el duelo, y la firma, cinco minutos desde que se entra en la sala de publicación. | Son un mínimo de esfuerzo, no una prueba de lectura. |
| «antifaz» | Separa el mensaje de quien lo emite (§6) y quiere que quien vota pueda «contextualizar el mensaje conociendo su autoría» (§7). | El servicio sirve el duelo sin las firmas y las entrega, las dos a la vez, al cumplirse la espera. | La primera lectura se hace sin firma, y el voto, con ella. |
| «ámbito» | Pide un voto «universal» (Apéndice E.4). | Un comicio puede concernir solo a ciertos vínculos, el Anfitrión incluye o excluye a personas concretas, y el personal del servicio no vota. | No todo lo que decide una casa concierne a todos sus departamentos, y quien sostiene el servicio no decide el resultado. |
| «censo» | No pide ninguno, aunque prevé un portal de registro con «una identidad única» (Apéndice F.2). | Solo entra en el censo la cuenta que otra persona ha cotejado. La casa lee con nombres el censo, desde la Votación, y el registro administrativo, siempre. | Sin ellos, no se sabría quién podía votar ni quién lo admitió. |
| «enunciado» | Prescinde de «preguntas arbitrarias y pretenciosas» (§7) y pide una publicación «de temática libre» (Apéndice E.3). | El Anfitrión puede fijar, hasta la Publicación, una pregunta que aparece sobre la caja de escribir y sobre cada duelo. | Una casa suele convocar para decidir algo concreto. |
| «extensión» | Pide una publicación «extensa» (Apéndice E.3), sin cifra. | Un comicio nace con un tope de 500 caracteres, el marco de fábrica admite de 100 a 1000, y el texto ocupa un solo párrafo. | Cada duelo pide leer dos contribuciones enteras, y cada casa ajusta el tope. |
| «mínimo» | No fija ninguno. | Una contribución necesita al menos 11 caracteres, y ninguna casa lo cambia. | Un «De acuerdo» no ofrece nada que juzgar. |
| «lista» | «Vencido el período, un listado de las publicaciones que serán objeto de votación» (Apéndice F.8). | Al abrirse la Votación, se publican la huella y las hojas de la lista congelada. Los textos se publican al cierre. | Una lista pública a mitad de comicio dejaría escoger favorito de antemano, o ponerse de acuerdo con otros para votarlo. |
| «cuarto» | Establece una clasificación «completa» (§9). Solo su variante para ambientes de baja seguridad psicológica revela el mejor 50 % (§9.3.2). | Referentes publica el primer cuarto. | Enseñar el resto no cambiaría el resultado y expondría a sus autores. |
| «desempate» | Su clasificación «completa» (§9) no dice cómo se ordenan dos contribuciones que puntúan igual. | A igual puntuación, va primero la de número público menor. | Ese número resulta del barajado con la semilla, así que nadie lo escoge, y el orden entero se deduce del libro. |
| «apariciones» | En su simulador se vota cada duelo, así que las veces que aparece una contribución son las de sus votos, a favor y en contra. | «Vis» cuenta las veces que apareció en el libro, también en los duelos que nadie votó. | El §9.3.4 mide lo que se vio, no el apoyo. |
| «percentil» | El índice de libertad de expresión es «el valor mínimo de la visibilidad» (§9.3.4). | Referentes publica el suelo del 95 % y, al lado, el mínimo. | El mínimo depende de un solo caso. |
| «umbral» | No fija ningún umbral de participación; el único umbral que nombra es uno de puntuación, que descarta (§9). | Cada comicio fija el suyo (el 60 % al nacer, nunca por debajo del suelo del marco), y Referentes publica si la participación lo alcanza. | Una clasificación que votaron pocos no dice lo mismo, y la casa debe saberlo antes de usarla. |
| «descarga» | Pide una página para la consulta «interna y sin exportación» de la puntuación y la clasificación (Apéndice F.5). | Los cinco documentos de Transparencia se descargan en CSV con su huella. | Para rehacer un reparto hacen falta los datos, no una pantalla. |
| «plazo» | Reconoce un olvido programado (Apéndices E.3 y E.4), pero no le pone plazo. | Los documentos de un comicio dejan de publicarse a los 180 días naturales del cierre de la votación, los mismos en todas las casas. | El olvido es un derecho del decálogo, y una casa que pudiera alargar el plazo lo vaciaría. |
| «olvido» | Pide que se pueda eliminar «la cuenta y cualquier dato asociado a la misma» (Apéndice F.7). | Quien se va anula sus votos y retira su contribución, y lo conservado queda sin su nombre. | Sin lo conservado, no cuadrarían las cuentas de los demás. |

El coste de cada una, y cómo se comprueba:

- **«propia».** En las diez contribuciones del Apéndice B, con veinte mil
  repeticiones y ratio 20, el liderazgo baja del 78 % al 77 %, y la visibilidad
  mínima sube de 16,5 a 18,8. Con ratio 10 y 15, el primero también baja poco, y
  la segunda sube menos. También bajan, con ratio 20, el índice de perdedor
  desconocido, del 44,9 % al 42,5 % (la última se señala con más acierto), y el
  de meritocracia, del 58,6 % al 56,8 %. `diseno` comprueba que la variante de
  la DEMO cae en las holguras que da a las cifras del Apéndice B y que la
  visibilidad mínima no baja, y con `ZOVILOP_MIL=1` rehace las cifras de ratio
  20.
- **«ratio».** Coincide con el diseño cuando todos publican y el techo llega a
  la ratio (con ratio 20, a partir de ocho contribuciones). Si publica solo una
  parte, cada contribución recibe más votos que en la simulación. Con sesenta
  personas y ratio 20, el comicio reúne 1200 votos, y si publican quince, son 80
  por contribución, cuatro veces la ratio (`techo`).
- **«encuentros».** Cuando todo el censo firma y el techo es la ratio, las dos
  cuentas coinciden. Con las cifras de
  [la cadencia de los pesos](#la-cadencia-y-la-clasificación) (21 vigentes, 25
  personas y un techo de 15), la letra del diseño daría 21 / ln(315) = 3,65…,
  también 4 al redondear (`reglas` y el verificador).
- **«reserva».** Solo actúa cuando las parejas libres de quien vota pesan tan
  poco que cien intentos no dan con ninguna, algo propio de pocas
  contribuciones, sobre todo si casi todos prefieren las mismas. `nucleo`
  comprueba que el reparto por la reserva sigue los pesos, y la unitaria
  `verificar`, que el verificador saca de ella las mismas parejas.
- **«lineal».** Con decenas de contribuciones, el *Alias Method* tampoco
  costaría menos. Los dos repartos solo se separan cuando una contribución
  acapara casi todo el peso. Con pesos 8, 1 y 1, en casi el 9 % de los duelos
  que abre la de peso 8 (0,8¹¹), el simulador le asigna por pareja la siguiente
  del vector, y la DEMO, una de las otras dos según su peso. `nucleo` comprueba
  que la semilla no determina una tabla de alias.
- **«lado».** Cada duelo gasta una extracción más, que no cambia quién se
  empareja. `nucleo` y `sorteo` comprueban que la mejor puntuada cae a la
  izquierda la mitad de las veces.
- **«esperas».** Votar y firmar cuesta más de lo que quiere el diseño, pues
  veinte duelos exigen al menos diez minutos, y una firma, cinco, aunque se
  traiga el texto escrito. Ninguna casa configura las esperas (`espera` y
  `reposo`).
- **«antifaz».** Durante la espera, quien vota lee sin la autoría que el §7
  quiere a la vista, y la recupera antes de votar (`concordancia` y `secreto`).
  El estilo de un texto puede delatar a quien lo firmó, como advierte el manual
  del Participante.
- **«ámbito».** Quien queda fuera puede leer el comicio, pero ni firma ni vota
  en él. El Anfitrión podría elegir a quién deja fuera, y por eso el ámbito y
  cada excepción se firman en el registro administrativo, que lee toda la casa,
  y se fijan al abrirse la Publicación (`ambito` y el verificador).
- **«censo».** Se ve también quién no firmó y quién no votó. El registro
  administrativo, con sus nombres, no tiene olvido programado, así que solo lo
  tacha el derecho al olvido (`rechazo`, `altas` y `caducidad`).
- **«enunciado».** Nada impide firmar sobre otro asunto, pero cada duelo pide
  elegir la que mejor responde, y esa contribución compite en desventaja. Sin
  enunciado, el tema sigue siendo libre (`comicios`, `reglas` y el verificador).
- **«extensión».** Una idea que pida más caracteres que el tope no cabe entera,
  ni una lista en varios renglones. Cada casa ajusta el tope dentro del marco
  hasta que se abre la Publicación, que lo deja fijo porque desde entonces se
  firma con él (`reglas`).
- **«mínimo».** «Más bancos», con sus diez caracteres, no se puede firmar,
  aunque se entienda. El mínimo cabe en cualquier tope que admita el marco, que
  no baja de 50 caracteres (`reglas`).
- **«lista».** Mientras se vota, nadie lee la lista entera. Quien firmó
  comprueba con su hoja que la suya está, y los demás esperan al cierre
  (`cerrojos`).
- **«cuarto».** Comparaciones publica todos los votos, y con ellos cualquiera
  rehace la clasificación entera (`nucleo` y `rehacer`). Con veinte
  contribuciones y otras tantas personas que agotan sus veinte votos, la de
  mayor consenso está en el cuarto publicado al menos el 96 % de las veces
  (`diseno`).
- **«desempate».** Si el empate cae en el corte del cuarto, el número decide
  cuál entra en Referentes, y su pie lo indica. Si nadie vota, todas empatan y
  el número decide, sin un solo voto, cuál se publica, con la advertencia de que
  nadie votó (`nucleo` y el verificador).
- **«apariciones».** Como un duelo servido se vio aunque nadie lo votara, el
  abandonado también cuenta en el índice de libertad de expresión, que se
  calcula con «Vis» (`reglas` y `documentos`).
- **«percentil».** Desde veinte contribuciones, el suelo aparta una de cada
  veinte, las menos vistas, y Referentes indica cuántas. Como sus autores son
  los que vigila el índice del diseño, el mínimo se publica al lado (`reglas`).
- **«umbral».** El veredicto puede leerse como un cuórum, pero no lo es, porque
  por debajo la clasificación se publica igual, y la casa decide qué hace con
  ella. El umbral se fija al abrirse la Votación, para que nadie lo ajuste a la
  participación que ve venir (`reglas` y el verificador).
- **«descarga».** La descarga, que comprueban `sello` y `documentos`, escapa al
  olvido programado (Apéndices E.3 y E.4).
- **«plazo».** Ninguna casa lo acorta, tampoco para un comicio delicado. Vencido
  el plazo, el comicio ya no se audita en la DEMO, sino con los documentos que
  se hayan descargado antes (`caducidad`).
- **«olvido».** El borrado no es entero, porque rehacer el sorteo devuelve casi
  siempre qué votó quien se fue, y el censo de entonces, comparado con el de
  hoy, revela quién era. Lo conservado (filas, números y huellas) sigue
  cuadrando sin su nombre (`rehacer`, `olvidocasa` y el verificador).
