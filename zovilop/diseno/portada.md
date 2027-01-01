# La portada

La portada pública es la ruta `/`, que pinta
`src/components/portada.component.ts`. Los `inicio-*.component.ts` son los
Inicios de cada rol, no la portada.

Según lo que busques:

- para cambiar un texto, [Las bandas](#las-bandas) y [Los textos](#los-textos);
- para cambiar una figura o un movimiento, [Las figuras](#las-figuras) y
  [El movimiento](#el-movimiento);
- para probar un cambio,
  [A cada ancho, en los dos temas y en papel](#a-cada-ancho-en-los-dos-temas-y-en-papel)
  y [Lo que vigilan las comprobaciones](#lo-que-vigilan-las-comprobaciones);
- para saber el porqué, [Decisiones](#decisiones).

## Objetivo

Quien llega sin cuenta ni contexto tiene que poder entrar en la DEMO y entender
en una visita:

- qué es Zovilop;
- qué gesto pide y qué hace ese gesto;
- cuánto dura un comicio;
- qué se publica, para quién y con qué coste personal.

La portada busca el equilibrio entre lo que enseña y lo que cuesta entenderla,
con tres criterios:

- **Accesibilidad cognitiva.** Se entiende con poca atención, poca memoria y
  poca soltura con las pantallas, porque da una idea cada vez, con palabras
  corrientes, pocas decisiones a la vez y nada que recordar de la vista
  anterior.
- **Sin infoxicación.** Así llama el diseño, Polivoz
  ([10.5281/zenodo.18703650](https://doi.org/10.5281/zenodo.18703650), §3), a la
  abundancia de información que deja a quien la recibe indeciso, en vez de
  informado. La portada la evita repartiendo en alturas su contenido, sin
  reducirlo.
- **Pedagogía.** Enseña en el orden en que se aprende, primero lo concreto y
  después la regla, y cada idea con su ejemplo a la vista.

Usa el sistema de la aplicación, con los *tokens* de `styles.css`, dos de sus
tres tipografías (Inter y Newsreader), las piezas de `src/components/ui/` y el
tono de documento público. Todo se alinea con el margen de la barra, nada se
centra y no hay halos, degradados ni ilustraciones. Se ve entera en papel y en
los dos temas.

## A quién habla y qué tiene que entender

La portada habla primero a quien decide si su organización adopta el diseño, y
después a quien participaría en ella. Su lector es cualquier adulto, sin
conocimientos previos ni vocabulario, y se piensa antes en quien tiene poca
soltura digital y en quien lee con dificultad. De cada vista lee los títulos y
los botones, así que la portada se entiende solo con ellos.

Al cabo de un minuto, quien llega sabe cinco cosas, por este orden:

| Lo que debe saber | Dónde lo dice |
|---|---|
| Qué problema resuelve Polivoz, y para quién | La definición y la frase de «El gesto» |
| Cómo se vota un duelo | El duelo de muestra |
| Que es una DEMO sin servidor, con datos ficticios | La nota de la cabecera |
| Por dónde seguir | El botón, en la cabecera y en el cierre |
| Que cualquiera puede auditar el resultado | La definición y la auditoría pública |

Y hay ocho que no debe creer:

| Lo que no debe creer | Dónde se deshace |
|---|---|
| Que gana lo más votado | La regla de «Quién te lee» |
| Que el voto con nombre es un descuido | La frase y el porqué de «Sin anonimato» |
| Que el algoritmo decide por la gente | La regla, que cabe en una línea, y la prueba |
| Que nadie puede comprobar el sorteo | La auditoría pública |
| Que es un servicio que se contrata | La nota de la cabecera |
| Que sirve para elegir cargos | El porqué de «El calendario manda» |
| Que sirve para un voto que deba ser secreto | La advertencia de «Sin anonimato» |
| Que lo que escribe sale de su navegador | La nota de la cabecera |

Las dos ideas del método que más cuesta enseñar piden figura. Una es que juzgar
de dos en dos basta para ordenar muchas contribuciones, y la otra, que el sorteo
asigna más duelos a las mejor valoradas sin olvidar las demás.

## Los principios

La portada busca transmitir confianza, sencillez y rigor, por ese orden.

- **Una idea por banda, en tres alturas.** Son la frase, a tamaño de título, la
  figura y el párrafo. Quien lee solo las frases se lleva el argumento entero;
  quien mira las figuras, el mecanismo, y quien lee los párrafos, sus razones.
  El detalle queda plegado o en las lecturas largas, con su enlace.
- **Primero lo concreto.** Cada banda da, por este orden, la frase llana, su
  porqué, el ejemplo (la figura), la regla exacta y dónde comprobarlo.
- **Un solo ejemplo, de principio a fin.** El duelo, las barras y la fila del
  libro son de un mismo comicio de ejemplo, con sus mismos números.
- **Cada figura enseña una pieza real de la plataforma**, y una frase a la vista
  la explica.
- **Nada se mueve solo.** El movimiento responde a un gesto de quien lee.
- **La misma portada a cualquier ancho.** Cambia la disposición, no el
  contenido.
- **Letra de lectura.** El texto necesario para entender mide 16 px o más, y a
  12 solo hay rótulos. A 14 va el acompañamiento, que son las cifras y las
  frases de las figuras, la nota de la DEMO, lo plegado, las lecturas y la
  dedicatoria.
- **Una decisión cada vez.** Un solo botón principal por vista, y una sola
  entrada a la DEMO.
- **Cada ventaja, con su coste.** Junto a lo que el método promete, se advierte
  que la clasificación puede fallar y que el voto lleva nombre.

## La composición

Arriba está la barra pública (`src/components/ui/barra-publica.component.ts`),
la misma del manifiesto y la metodología, con la marca, los enlaces a las tres
lecturas (el manifiesto, la metodología y los manuales) y, a la derecha,
«Acceder» o, con sesión, la sala abierta o el Inicio. En la portada, no se queda
fija, y la marca no es un enlace, porque llevaría adonde ya se está. En el
teléfono, solo conserva el manifiesto, y el cierre enlaza las tres.

Siguen la cabecera, cuatro bandas numeradas y el cierre:

| # | Banda | La frase | La figura | Lleva a |
|---|---|---|---|---|
| | La cabecera | «Descubramos el consenso», con la definición | | El acceso |
| 1 | El gesto | «Puntuar cientos de contribuciones desborda a cualquiera. Elegir entre dos, no» | El duelo de muestra | |
| 2 | Quién te lee | «Lo que más convence se lee más, y nada deja de sortearse» | Un comicio de ejemplo, por dentro | La metodología |
| 3 | El calendario manda | «Las salas se abren y se cierran solas, en fechas ya fijadas» | Las cinco fases de un comicio | |
| 4 | Sin anonimato | «Aquí se firma lo que se escribe y lo que se vota» | Un voto en el libro de Comparaciones | El manual del Participante |
| | El cierre | «Recórrelo antes de decidir nada» | | El acceso y las tres lecturas |

Las cuatro bandas siguen el voto del duelo, que se emite, mueve dos
puntuaciones, cabe en una semana del calendario y queda en el libro con su
número.

Todo descansa sobre el fondo de la página, y solo el cierre y el pie usan el
color de la tinta. Así, la papeleta del duelo se ve como en la sala, y quien
entra la reconoce.

Las cuatro bandas tienen la misma anatomía, en una sola columna a cualquier
ancho:

1. Un filete, como el de las secciones de los Inicios.
2. El número de la banda y su epígrafe, que es su título para el lector de
   pantalla.
3. La frase, a tamaño de título, en doce palabras como mucho.
4. Su porqué, donde la frase no lo incluye ya, en un párrafo de tres oraciones
   como mucho, al ancho de lectura.
5. La figura, tras un filete de pelo y sin caja, con su frase a la vista.
6. La regla, con sus garantías o su prueba, y el enlace a la lectura que la
   desarrolla, si la hay.

Desde 1280 px, el número y el epígrafe pasan a un raíl al margen. Solo tienen
hoja las dos papeletas del duelo, que se pulsan.

## Las bandas

### La cabecera

Enseña qué es Zovilop, para quién y cómo se entra, y nada más.

- El epígrafe, «Diálogo democratizador», y el título, «Descubramos el consenso»,
  que es lo más grande de la página y crece con la ventana hasta 80 px
  (`--text-portada`).
- La definición, bajo el título, en letra de entradilla desde 640 px y en el
  color del texto. Sus palabras son las de `index.html` y las del manifiesto
  web.
- «Entrar en la DEMO», el único botón principal de la primera vista.
- Junto al botón, una nota que presenta la DEMO: «Es una DEMO de Polivoz, con
  datos ficticios: lo que hagas no sale de tu navegador».

En las seis ventanas que mide `movil`, la primera vista contiene el título, la
definición y el botón. De la primera banda se ve lo que cabe debajo, que a 1400
× 900 son la frase y las dos tarjetas del duelo y, en un teléfono tumbado, nada
o casi nada.

Con la letra muy grande, en el teléfono más estrecho se ven el título y la
definición, porque entender qué es va antes que entrar. Para entrar, la barra ya
ofrece «Acceder». A 568 × 320, con esa letra no cabe ni la definición entera.

### 1 · El gesto

Enseña cómo se vota un duelo y por qué se vota así.

La figura es el duelo de muestra, y su frase aclara qué es y qué se pide: «Dos
contribuciones de ejemplo, sin sus firmas: las destapa un reloj. Pruébalo: elige
una». Nombra el reloj antes de que se elija, para que nadie crea que el clic
destapa, y retira la invitación al elegir.

Cada tarjeta reproduce la papeleta de la sala (`papeleta`, en `styles.css`), con
su número y su botón arriba, el texto en medio y, al pie, la firma, tapada con
una barra difuminada hasta el destape. Como en la sala, se elige entera, y queda
recuadrada en tinta con «Elegida».

El primer clic arranca un reloj que destapa las dos firmas a la vez, a los cinco
segundos. La cuenta atrás se calcula con la hora y no restando un segundo por
latido, porque, con la pestaña dormida, los latidos se paran.

Bajo la pareja está lo que deja el voto, un marcador y un renglón:

- **El marcador.** Dos barras con la puntuación de cada una, con las barras de
  la calculadora de la metodología. Empiezan en 1,00 y, al elegir, la elegida
  pasa a 2,00 y la otra, a 0,50. Las dos comparten escala, y las cifras las
  calcula `puntuacion`.
- **El renglón.** Uno solo, con tres estados. Antes de elegir, anuncia que las
  dos empiezan con la misma puntuación; con el reloj en marcha, cuánto falta
  para el destape y que se puede cambiar de lado, y después: «El reloj ha
  destapado las dos a la vez; en la sala, tarda más. Si confirmaras allí este
  voto, deslizando una barra, la 3 subiría a 2,00 y la 8 bajaría a 0,50». Tras
  el destape, «Repetir el duelo» lo sirve de nuevo.

Cierra la banda la regla del duelo: «Un duelo son dos contribuciones de tu
organización, sorteadas, y nunca la tuya. Lo que escribes se lee antes que tu
firma, y no hay empate ni abstención».

Cada botón se llama como en la sala («Votar públicamente por la contribución
3»). El lector de pantalla oye el arranque del reloj y, al destape, de quién es
cada firma y lo que dejaría el voto, con las cifras del renglón. En cambio, el
marcador no se oye, porque lo dicen el anuncio y el renglón.

Destapar no mueve nada, porque el renglón guarda, desde que se elige, el sitio
de su estado más largo con su propio texto, invisible, que no se oye ni se
imprime. Desde 1024 px, lo guarda desde el principio, y tampoco elegir mueve lo
que sigue. Si el renglón queda bajo el borde al elegir, la página baja lo justo
para verlo entero, sin que la elegida pierda su cabecera.

### 2 · Quién te lee

Enseña las dos ideas difíciles, el reparto de la atención y el orden que resulta
de él. Su porqué las compara con una red social: «En una red social, los buenos
días de una cuenta conocida reciben millones de visitas, y los de una
desconocida, cuatro. Aquí todas las contribuciones empiezan igual, y el sorteo
de cada duelo saca más a las de más puntuación».

La figura es [un comicio de ejemplo](#el-comicio-de-ejemplo), por dentro, con
sus diez contribuciones, de más a menos puntuación, y en cuántos duelos ha
salido cada una, en tres momentos que elige quien lee.

Bajo la figura va la regla, con palabras: «La regla entera cabe en una línea. No
gana la que más votos reúne, sino la que más tiene a favor por cada uno en
contra». La línea se pliega tras «¿Cómo se calcula?», con la pieza de las notas
(`app-desplegable`), que contiene la fórmula, como fracción, y su ejemplo, que
es el voto del duelo con su cuenta.

La fórmula se oye como se lee («dividido entre» donde va la raya, «Puntuación»
donde pone «Pts») y ocupa un solo renglón, entre dos filetes de pelo. A quien la
ve, «Pts» le muestra su nombre entero en una pista, al pasar el ratón, enfocarla
o tocarla. `compila` ata el suavizado escrito al de `nucleo.ts`.

La prueba empieza por su cifra, «Entre el 45 % y el 77 %», en renglón propio, y
sigue con sus límites: «No siempre acierta, pues la de mayor consenso puede
quedar segunda, y qué hacer con el resultado lo decide la organización». También
enlaza las simulaciones del diseño y la metodología.

### 3 · El calendario manda

Enseña cuánto dura un comicio y quién lo gobierna. El porqué glosa la palabra:
«Un comicio, que así se llama aquí la votación entera, no elige cargos, sino que
ordena contribuciones. Dura una semana por fase, sus fechas se fijan al
convocarlo y ningún voto se publica hasta el cierre».

La figura son las cinco fases de un comicio a media Votación, con `app-fases`, y
su frase indica en cuál está.

Las fases son las del calendario interior (`hitosDelCalendario`), las de
`FASES_CON_SEMANA` y la Clasificación. Así, un nombre que cambie allí cambia
aquí, y una nota que falte no compila. El ejemplo, la Votación, lo fija
`faseDelEjemplo`.

Cada nota empieza por cuándo, con su punto (de «Semana 1» a «Semana 4», y «Al
cierre» en la Clasificación), y después explica qué hace en esa fase quien
participa. El nombre de cada fase mide 16 px, y su nota, 14.

### 4 · Sin anonimato

Enseña qué cuesta la apuesta, qué la limita y a quién no le sirve. La figura es
el voto del duelo, como queda en el libro de Comparaciones. La tabla del libro
(`app-tabla-comparaciones`) pinta la fila con `sinFiltro`, para que sus fichas
se lean y no se pulsen.

Antes de jugar, es el primer voto del comicio de ejemplo sobre esa pareja, de
otra persona del censo. Al elegir, pasa a ser el segundo, con lo elegido y la
marca «Tú». La hora es la de cuando se sirvió el duelo, en UTC, como en el
libro.

Según su frase, lo lee toda la organización, también quien decide sobre el
sueldo de otros, y el censo dice de quién es cada número. Ahí está el riesgo del
voto con nombre. Debajo están las tres garantías, con los títulos de
«Transparencia y derechos», en
[`funcionamiento.md`](../funcionamiento.md#transparencia-y-derechos):

- **Auditoría pública.** Con lo publicado, cualquiera de la organización puede
  rehacer el sorteo y la clasificación (`rehacer`).
- **Olvido programado.** Vencido su plazo, el libro deja de publicarse
  (`caducidad`).
- **Derecho al olvido.** Quien lo ejerce se lleva su nombre, su contribución y
  sus votos (`olvidocasa`). Ningún olvido borra las copias ya descargadas.

La advertencia se lee entre dos filetes de tinta, a tamaño de título: «Si
necesitas anonimato, o si opinar en voz alta tiene un coste en tu organización,
esta plataforma no te sirve». Nombra los dos casos, como el README de la raíz.
Tras ella, un enlace lleva a «Lo que queda de ti, a la vista de todos», en el
manual del Participante, donde se cuenta entero.

### El cierre

Enseña por dónde seguir, con una sola decisión: «Recórrelo antes de decidir
nada», el texto y «Entrar en la DEMO», que lleva al acceso. Las **casas** (las
organizaciones que celebran los comicios), los comicios y las fases que cuenta
el texto los compara `concordancia` con lo que siembra el servicio.

Debajo, tras «O léelo antes», están las tres lecturas de la barra (`LECTURAS`),
con su forma, para que el teléfono las enlace todas. Las siguen el sello de
dominio público del diseño, con su leyenda entera, y el pie, con «Zovilop» y sin
«©», pues el código se ofrece sin condiciones (`LICENSE`). No muestra versión ni
fecha, que figuran en el registro de cambios y la ficha de cita.

## Las figuras

Las cuatro se componen con las piezas del sistema (texto, filetes, cajas de la
hoja de estilos y los iconos de `app-icono`), sin dibujos propios ni lienzo. Así
heredan los dos temas y la letra de quien lee. Sus barras usan el atributo de
las proporciones (`data-proporcion`), que la hoja repinta con colores forzados y
conserva en papel.

Comparten un alfabeto de cinco signos, que quien entra vuelve a encontrar en
las salas:

| Signo | Qué dice | Dónde está |
|---|---|---|
| La ficha | El número de una contribución | `ficha.directive.ts` |
| La barra | Una cantidad que se compara, dicha en su rótulo | El marcador del duelo y la metodología |
| La papeleta | Una contribución que se juzga, con su firma al pie | La sala de votación |
| El punto | Una fase del calendario | `fases.component.ts` |
| La fila | Un voto publicado | El libro de Comparaciones |

Tres reglas valen para todas:

- **Una frase a la vista explica la figura.** Es también lo que oye el lector de
  pantalla.
- **El color no dice nada que no digan la forma o el texto.** Las barras del
  comicio de ejemplo usan la tinta, y las del marcador del duelo, el gris de los
  controles. El acento azul marca la barra de la elegida, la fase en curso y la
  fila con «Tú».
- **En papel, el estado que más enseña.** El duelo aparece como se dejó, sin la
  invitación a elegir ni la cuenta atrás, que en papel no sirven. El comicio de
  ejemplo aparece al cierre y sin sus opciones, y la fórmula, desplegada, como
  las demás notas de la aplicación.

### El comicio de ejemplo

El comicio de ejemplo es la figura de «Quién te lee», y sus cifras las calcula
`src/components/comicio-de-ejemplo.ts`. Enseña por dentro un comicio entero, con
diez personas, diez contribuciones y los 20 votos de cada una, 200 en total.

Diez contribuciones son las menos que simula el diseño, y 20 votos, la mayor de
las tres ratios con que las simula (Apéndice A). Con menos, no serviría, porque,
con siete, los 15 votos de cada persona agotan sus parejas, y todas acaban
saliendo lo mismo.

- **De dónde salen sus cifras.** Las calcula el sorteo del servicio
  (`sortearPar`), con los bloques de `tamanoDeBloque`, un azar sembrado
  (`azarSembrado`) y una preferencia fija, como los votos del escenario, por la
  que gana la favorita, salvo sorpresas periódicas. Nadie juzga su propia
  contribución ni repite pareja. Nada se escribe a mano, y `diseno` lo recuenta
  voto a voto, sin navegador.
- **Qué se ve.** Son diez renglones, de más a menos puntuación. Cada uno
  contiene la ficha de su contribución, una barra que mide en cuántos duelos ha
  salido y esa cifra. Las barras comparten escala en los tres momentos, la de la
  que más sale al cierre. Las dos del duelo de muestra, la 3 y la 8, son las dos
  que más convencen en él.
- **Los tres momentos.** «Al empezar», con los primeros 20 votos; «A mitad», con
  100, y «Al cierre», con los 200 (`MOMENTOS_DEL_EJEMPLO`). Se eligen con la
  pieza de opciones de la aplicación (`app-opciones`), que son radios. La figura
  abre por «Al cierre», para enseñar el resultado a quien no la toque.
- **Lo que dice cada momento.** Al empezar, que aún manda el azar, con los
  duelos de la que más ha salido y de la que menos. A mitad, en cuántos ha
  salido la primera y en cuántos la última, y que en un comicio eso no se ve
  hasta el cierre. Al cierre, las dos cifras, que ninguna ha dejado de leerse y
  que ese orden es la clasificación.
- **Lo que se oye.** La lista, con el número de cada contribución y sus duelos,
  y la frase, que se anuncia al cambiar de momento. Las barras no se oyen,
  porque repiten la cifra.

Al cierre, la primera ha salido en más del doble de duelos que la última, y la
que menos había salido en los primeros votos no acaba la última, como comprueba
`diseno`.

## El movimiento

La portada se mueve poco, y siempre en respuesta a un gesto de quien lee:

| Qué se mueve | Cuándo | Cómo |
|---|---|---|
| El recuadro de la papeleta elegida | Al elegir | El paso breve |
| Las firmas que se destapan | A los cinco segundos del primer clic | De una vez |
| Las dos barras del marcador | Al elegir | `crece`, el paso largo |
| Las diez barras del comicio de ejemplo | Al cambiar de momento | `crece`, el paso largo |
| Los renglones que cambian de orden | Al cambiar de momento | Sin viaje: cada uno aparece ya en su sitio |
| La fórmula | Al desplegarla | El de lo plegado, el paso largo |

- Las duraciones y la curva son las del sistema, que vigila `paso`. Nada se
  demora, nada se repite en bucle y nada arranca al desplazar la página ni al
  entrar una banda en la vista.
- Con el movimiento reducido, cada estado llega sin transición.
- Ningún movimiento retrasa un acto ni una lectura, y el foco y el lector de
  pantalla se quedan donde estaban.

## Los textos

- **La voz.** Es la propia de Zovilop, con frases llanas y directas, en segunda
  persona, con el porqué de cada regla y sin tono de anuncio.
- **La medida.** Los párrafos tienen tres oraciones como mucho, y ninguna
  oración pasa del tope de su género en [`estilo.md`](estilo.md). Este no le
  fija una longitud media, porque la medida cuenta también los rótulos.
- **El vocabulario.** De las nueve palabras con sentido propio que presenta la
  portada, cuatro son esenciales (contribución, duelo, comicio y libro de
  Comparaciones) y se glosan donde aparecen. Las demás son sorteo, puntuación,
  fase, censo y olvido, y el cierre lleva a los manuales, que guardan el
  vocabulario. Lo que firma cada cual es siempre una «contribución», y la
  organización, «organización».
- **Un solo nombre para cada concepto.** El peso de una contribución en el
  sorteo es su puntuación, y la portada lo llama solo así.
- **Las cifras.** De las del diseño, solo la prueba, con sus cuatro cifras en
  una frase. Las del ejemplo proceden de su cuenta, y la única operación escrita
  es la del voto del duelo, plegada con la fórmula.
- **Las objeciones.** Se contestan en la exposición, sin formularlas: el voto
  con nombre, en el porqué de «Sin anonimato»; el sorteo que favorece a las
  primeras, en la frase y la figura de «Quién te lee», y el operador del
  servicio, en la auditoría pública.

## La accesibilidad

El objetivo es el nivel AA de las Pautas de Accesibilidad para el Contenido Web
(WCAG 2.2), con lo que la aplicación cumple de más. La portada añade lo que pide
la comprensión:

- **Títulos que anuncian el contenido** (2.4.6). Cada banda tiene su encabezado,
  y el esquema de la página es la lista de sus epígrafes.
- **Una sola secuencia** (1.3.2 y 2.4.3). El orden del documento, el de la vista
  y el del tabulador son el mismo a cualquier ancho.
- **Nada se mueve sin pedirlo** (2.2.2), y lo que se mueve se apaga con el
  movimiento reducido.
- **Ningún significado depende solo del color** (1.4.1).
- **Letra, ancho y espaciado.** La página se lee al 200 %, a 320 px de ancho y
  con el espaciado de quien lee (1.4.4, 1.4.10 y 1.4.12), sin desplazarse de
  lado.
- **Pocas decisiones a la vez.** Cada vista ofrece un solo botón principal, y el
  comicio de ejemplo, una elección entre tres.
- **Nada que recordar.** Cada banda se entiende sin haber leído ni jugado la
  anterior. Quien no elige en el duelo ve el ejemplo en las demás, no un hueco.

Las comprobaciones leen el árbol de accesibilidad, y no lo que una voz hace con
él. Por eso, quien cambia la portada revisa a mano, con un lector de pantalla,
lo que solo se oye: el encabezado de cada banda, la lista y la frase del comicio
de ejemplo y la fórmula desplegada.

## A cada ancho, en los dos temas y en papel

- **De 320 a 639 px.** Todo va en una columna, también las cinco fases. Las dos
  papeletas se apilan hasta que su columna mide 448 px, y la fila del libro pasa
  a ficha.
- **Desde 640 px.** Las fases se ponen en fila, y las garantías, en tres
  columnas. La frase de cada banda sube un tamaño.
- **Desde 1024 px.** La letra de los párrafos sube a entradilla, y la frase de
  cada banda, a su tamaño mayor.
- **Desde 1280 px.** El número y el epígrafe de cada banda pasan al raíl.
- **En pantalla baja.** La cabecera tiene menos aire, para que quepa en la
  primera vista.
- **En los dos temas y con colores forzados.** No hay zonas propias, salvo el
  cierre y el pie, que tienen su `.dark`.
- **En papel.** Cada párrafo sale entero en su hoja, y cada figura, en el estado
  que más enseña. No sale nada de lo que se pulsa, y el cierre toma los colores
  de la hoja.

## Los topes

La portada debe respetarlos recién abierta y sin jugar su duelo, y la medida de
cada versión la anota la comprobación que la vigila:

| Qué se mide | El tope | Lo vigila |
|---|---|---|
| Palabras a la vista | 750, las mismas a cualquier ancho | `movil` |
| Palabras de la cabecera | 60 | `movil` |
| Palabras en la primera vista, a 1400 × 900 | 130 | `movil` |
| Mandos en la primera vista, a 1400 × 900 | 7 | `movil` |
| Texto a 12 px | Solo rótulos, de seis palabras como mucho | `legible` |
| Texto a 14 px | Solo en las figuras, la nota de la DEMO, lo plegado, las lecturas y la dedicatoria | `legible` |
| Palabras de la frase de una banda | 12 | `ranuras` |
| Entradas a la DEMO en el cierre | Una | `acceso` |
| Alto a 390 × 844 | Seis pantallas | `movil` |
| Alto a 1400 × 900 | Cinco pantallas | `movil` |
| Paquete inicial | El que hace saltar el aviso, en `angular.json` | La compilación, que avisa |

El teléfono muestra la portada entera, así que mide casi seis pantallas. Para
caber en cinco, tendría que perder una banda o renunciar a la letra de lectura.

## Lo que vigilan las comprobaciones

| Comprobación | Qué exige de la portada |
|---|---|
| `movil` | Sin desplazar se ven el título, la definición y «Entrar en la DEMO», en seis ventanas; con la letra muy grande, en el teléfono más estrecho, el título y la definición. Dice lo mismo a cualquier ancho, y cumple sus topes de palabras, de mandos y de pantallas |
| `eleccion` | El duelo se juega como en la sala, y lo que oye el lector coincide con lo que se ve. El marcador pinta lo que dirá el renglón, en su proporción; lo que deja el voto queda junto a las tarjetas, y elegir y destapar no mueve la página más de lo necesario. La cuenta plegada es exacta. El comicio de ejemplo se recorre en tres momentos, que elige quien lee, y nada avanza solo. Al volver, todo sigue como se dejó |
| `ranuras` | Las cuatro bandas tienen la misma anatomía; las figuras, la fórmula, el calendario y las garantías van sin caja y tras sus filetes, y el cierre enseña las lecturas con la forma de la barra |
| `acceso` | La barra es la del manifiesto y la metodología; en la portada no se queda fija ni marca ninguna lectura, y en el teléfono conserva el manifiesto. El cierre ofrece una sola entrada a la DEMO, sin rol, y las tres lecturas de la barra |
| `concordancia` | La definición es la de `index.html` y la del manifiesto web; el duelo no ata el destape a la elección; el calendario pinta las fases que dice; el cierre cuenta lo que siembra el servicio, y las cifras del comicio de ejemplo, en sus filas, sus barras y sus frases, son las de su cuenta. La fila del libro es uno de sus votos |
| `diseno` | Los votos del comicio de ejemplo caben en las reglas de la sala, su clasificación es la de esos votos y lo que afirman sus frases es cierto |
| `compila` | Solo clases del sistema. La regla de mérito escrita es la de `nucleo.ts`, y la portada no cuenta las cifras de las reglas (las semanas, la espera, los días del olvido). La fila del libro la pinta su tabla, cada garantía en negrita es un apartado de «Transparencia y derechos», en `funcionamiento.md`, y ninguna pantalla pone «©» |
| `documentos` | En papel, ningún párrafo partido entre dos hojas ni un título al pie de una; el duelo no remite a lo que falta; el comicio de ejemplo aparece al cierre, y la fórmula, desplegada. «Quién te lee» lleva a la metodología y enlaza las simulaciones |
| `paso` | Lo que se mueve usa uno de los tres pasos del sistema. Las barras del comicio de ejemplo crecen al paso largo y, con el movimiento reducido, llegan de una vez |
| `guardia` | El aviso de una dirección que no existe se distingue sobre el cierre y el pie, que van en la tinta |
| `legible`, `accesible`, `orden`, `medida`, `enteras`, `respaldo`, `terceros`, `paquete` | Contraste en los dos temas y en colores forzados, la letra de lectura en lo que hace falta leer, cero infracciones de axe, la fórmula se oye como fracción, el orden de lectura es el que se ve, nada viene de fuera de su origen y la portada se pinta en el paquete de producción |
| `desplazamiento` | La portada, que suele ser la primera pantalla, se ve de inmediato: el armazón (las barras y los avisos que rodean cada pantalla) solo oculta el salto de las siguientes |
| `aviso` | El aviso de que esto es una DEMO cubre la portada una vez por pestaña y no se puede cerrar hasta pasados tres segundos |
| `libro`, `husos`, `olvidocasa` | Sin `sinFiltro`, la tabla del libro se comporta como siempre en Transparencia; en `husos`, la hora indica su huso |
| `rehacer`, `caducidad`, `olvidocasa` | Lo que prometen las tres garantías |
| `paquete` | La cabecera que trae escrita `index.html` dice lo mismo que la suya, en el mismo sitio |

`compila` lee este documento como los README, así que lo que cita entre comillas
invertidas tiene que existir en el código. Las capturas
(`herramientas/capturas.mjs`) fotografían la portada recién abierta (`portada`)
y jugada (`portada-jugada`), y el acceso en sus dos pasos (`acceso` y
`acceso-fase`).

## Decisiones

- **La cabecera, escrita también en `index.html`.** Con la red de un teléfono,
  la aplicación tarda tres segundos en llegar, y la página estaría en blanco.
  Así se lee desde el principio, y sus enlaces ya sirven.
- **Sin hilo ni índice de la página.** Con cuatro bandas numeradas, un índice
  repetiría sus títulos.
- **Las bandas, con raíl, solo desde 1280 px.** Más estrecho, la fila del libro
  no llegaría a su medida y pasaría a ficha.
- **Lo que deja el voto, con marcador y renglón.** Las barras se entienden sin
  leer y se mueven al elegir. El renglón, que es lo que oye el lector de
  pantalla, cuenta lo que ellas no pueden, que el voto se confirma en la sala.
- **El sitio del renglón se guarda con su propio texto invisible.** Un alto fijo
  se queda corto con la letra muy grande. En el teléfono, antes de elegir, no se
  guarda, porque sería un hueco bajo el marcador.
- **La cuenta del voto y la fórmula, plegadas.** Son el detalle de la regla, que
  ya se dice con palabras. Plegar las bandas, en cambio, escondería las figuras,
  lo que más enseña.
- **«Pts» en la fórmula, con su nombre en una pista.** Con «Puntuación»
  entera, la fracción no cabe en un renglón a 320 px.
- **La red social, en el porqué y sin figura.** A la comparación le basta una
  frase, y la figura se reserva para lo que la prosa no alcanza.
- **El comicio de ejemplo mide duelos, y no puntuaciones.** A escala, la
  puntuación de las últimas se queda en un punto, y la figura diría que quedan
  fuera del sorteo.
- **Sus momentos los elige quien lee.** Un vídeo o una animación que avanzara
  sola no dejaría el ritmo a quien lee, y pediría pausa y otra forma de
  mantenerse. Un recorrido por pasos, con «Siguiente», impondría un orden y
  escondería lo demás.
- **Su lista se oye.** Solo con la frase, el lector de pantalla no sabría qué
  contribución queda primera.
- **Las garantías, al pie del libro, sin tarjetas.** Tres tarjetas pesarían más
  que la fila que acompañan, y en ninguna se pulsa nada.
- **La advertencia, sin color de aviso.** Es una condición, no un error ni un
  peligro.
- **La advertencia nombra también el coste de opinar.** A quien no puede
  opinar en voz alta, el voto con nombre le cuesta lo mismo que a quien
  necesita anonimato.
- **El calendario, en la columna de su banda.** A todo el ancho, rompería el
  raíl.
- **En papel, el filete de cada banda acompaña a su epígrafe.** En la rejilla,
  Chromium deja la raya sola al pie de una hoja.
- **Los roles, en el acceso y no en el cierre.** Los enseña su primer paso, y si
  se repitieran en el cierre, serían cinco entradas más en el momento de
  decidir.
- **Sin la conclusión del manifiesto.** El argumento de «Quién te lee» lo cierra
  la prueba, con sus límites, y al manifiesto lleva el cierre.
- **Sin una segunda página que explique cómo funciona.** Las lecturas largas
  ya existen, y la portada las enlaza.
- **Sin tabla que compare con la encuesta y el voto por puntos.** La diferencia
  con el voto por puntos se dice en «El gesto», y la de la encuesta, en el
  manifiesto.
- **Sin el precio por comicio.** La portada presenta la DEMO de un diseño, y un
  precio la haría pasar por un servicio que se contrata.
- **Sin las cifras de las reglas.** De ellas, la portada solo cuenta que en la
  sala la espera es más larga, que un comicio dura una semana por fase y que el
  libro se olvida al vencer su plazo. Los treinta segundos, las cuatro semanas y
  los 180 días los citan la sala, el calendario, el README y los manuales.
- **Sin sello de documento con su huella.** Pediría IBM Plex Mono, y `terceros`
  exige que la portada no la cargue.
- **Lo que se deja a la vista se guarda en su entrada del historial, no en la
  pestaña.** El duelo jugado, el momento del ejemplo y la fórmula vuelven con
  «atrás», «adelante» y al recargar, pero no por un enlace. Si se guardaran en
  la pestaña, el voto de una visita aparecería en la siguiente.
- **La leyenda del sello, entera.** Es la dedicatoria del diseño al dominio
  público, y resumirla cambiaría su sentido. Se cita letra a letra, entre
  comillas y atribuida al diseño, también su «usted».
- **La fila del libro, con el componente y no con una réplica**, que se
  quedaría desfasada sin que nada fallara.
- **En papel, cada párrafo entero.** Con huérfanas y viudas, Chromium deja solo
  el último renglón de un párrafo corto en la hoja siguiente.
