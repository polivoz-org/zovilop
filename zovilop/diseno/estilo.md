# El estilo de los textos

Esta norma rige los textos de Zovilop (la interfaz, los manuales, los README y
los comentarios del código), para que se entiendan a la primera. Deben ser
claros y concisos, pero no telegráficos, porque una lectura algo más larga y
natural cansa menos que una en la que cada palabra es un dato. Tienen voz
propia. De la de Polivoz
([10.5281/zenodo.18703650](https://doi.org/10.5281/zenodo.18703650)), el diseño
de origen, toman el ritmo regular y el enlace entre oraciones, y dejan lo demás
para las citas.

La norma tiene tres partes. Las reglas de sí o no (las palabras, los giros y los
signos que no se escriben) las hace cumplir `compila`, en `npm run rapidas`, con
las listas de [`herramientas/estilo.mjs`](../herramientas/estilo.mjs). Lo que va
entre comillas latinas, en código o en un bloque de cita es una cita o un
ejemplo, y no cuenta. Las que dependen del sentido, como las de las mayúsculas,
las vigila quien revisa el texto. Los rasgos de frecuencia (la longitud y el
ritmo de las oraciones, los signos, los gerundios) los mide
`node herramientas/estilo.mjs`, que solo informa.

Según lo que busques:

- para escribir un texto, [Las reglas de sí o no](#las-reglas-de-sí-o-no) y
  [Lo que decide el sentido](#lo-que-decide-el-sentido);
- para medirlo, [Las bandas de cada género](#las-bandas-de-cada-género);
- para cambiar la norma, [Cómo se cambia](#cómo-se-cambia).

Si dos reglas chocan, manda la más concreta y, entre dos iguales, la exactitud,
la accesibilidad, la claridad y la concisión, por ese orden. Lo que la norma no
dice lo resuelven la *Ortografía*, la *Gramática* y el *Libro de estilo* de la
RAE y la ASALE y, si tampoco lo tratan, el texto más cercano del mismo género.

## Las reglas de sí o no

Cada regla lleva su porqué, un ejemplo que la cumple y otro que no.

### Las que comparte con el diseño

- **«Aún», nunca «todavía».** Una sola palabra para lo mismo, la del diseño. Sí:
  «Aún no se ha publicado»; no: «Todavía no se ha publicado».
- **«Solo» y los demostrativos, sin tilde.** La tilde no aclara nada que no
  aclare la frase. Sí: «Solo vota quien está en el censo» y «Este es tu acuse»;
  no: «Sólo vota quien está en el censo» y «Éste es tu acuse».
- **Ningún «importante».** Dice que algo importa sin explicar por qué, y lo útil
  es el porqué. Sí: «Guarda el acuse, porque con él compruebas tu voto»; no: «Es
  importante guardar el acuse».
- **Ninguna exclamación.** El tono lo da lo que se dice, no el signo. Sí: «Tu
  voto cuenta»; no: «¡Tu voto cuenta!».

### El léxico

- **«Pero» y «aunque».** Bastan para oponer, sin «sin embargo», «no obstante»,
  «pese a», «a pesar de» ni «si bien». Se queda «pese al ámbito», la marca con
  que los documentos anotan una excepción. Sí: «Pero el voto es público»; no:
  «Sin embargo, el voto es público».
- **«En cambio», y no «mientras que».** Contrapone en una segunda oración, en
  vez de juntar las dos partes en una sola. Sí: «El Gestor tiene voto. El
  Técnico, en cambio, no»; no: «El Gestor tiene voto, mientras que el Técnico
  no».
- **«Los dos», y no «ambos».** Si conviene distinguirlos, se repite el nombre de
  cada uno. Sí: «Los dos firman el acta»; no: «Ambos firman el acta».
- **«Solo».** Una palabra para la restricción, y no «tan solo», «únicamente» ni
  «solamente». Sí: «Vota solo quien está en el censo»; no: «Únicamente vota
  quien está en el censo».
- **«Usar», y no «utilizar».** Es el verbo corriente. Sí: «Usa el verificador»;
  no: «Utiliza el verificador».
- **El verbo preciso.** «Realizar», «efectuar», «llevar a cabo» y «proceder a»
  no dicen qué se hace. Sí: «El Gestor coteja la cuenta»; no: «El Gestor realiza
  el cotejo».
- **«Estar», y no «hallarse»**, que dice lo mismo con más pompa. Sí: «El mérito
  está en los votos»; no: «El mérito se halla en los votos».
- **Dónde, sin «a nivel».** La locución no añade nada. Sí: «Se cuenta en cada
  casa»; no: «Se cuenta a nivel de la casa».
- **Lo que pasa.** «Facilitar», «habilitar», «fomentar» y «promover» prometen
  un efecto; se cuenta el hecho. Sí: «En la DEMO, cada cual firma una
  contribución»; no: «La DEMO fomenta la participación».
- **Ni «fundamental» ni «crucial».** Como «importante», valoran sin mostrar, y
  en su lugar se dice qué pasaría sin ello. Sí: «Sin la sal, una contribución
  breve se adivinaría por su huella»; no: «La sal es fundamental».
- **En español.** Los latinismos tienen su forma corriente. Sí: «Una regla para
  la ocasión»; no: «Una regla ad hoc».
- **Sin jerga de producto.** «Usuario final», «caso de uso», «escalabilidad» o
  «retroalimentación» se dicen con palabras de todos. Sí: «Recoge lo que opina
  la casa»; no: «Recoge la retroalimentación de la casa».
- **Sin calcos del inglés.** «Soportado» por «admitido», «en base a» o «hace
  sentido» traducen palabra por palabra una forma inglesa que en español se dice
  de otro modo. Sí: «Los navegadores que admite Angular»; no: «Los navegadores
  soportados por Angular».
- **Sin valores proclamados.** «Democrático», «meritocrático» o «solidario» los
  juzga quien lee, y la DEMO los enseña. Sí: «Cada voto queda a la vista de la
  casa»; no: «Un sistema democrático y solidario».
- **Sin valorar lo propio.** «Robusto», «elegante» o «minimalista» se dejan a
  quien lee; se describe. Sí: «Un sorteo que cualquiera repite con la semilla»;
  no: «Un sorteo robusto y elegante».
- **Frases hechas, solo las transparentes.** Las que no se entienden palabra por
  palabra («al pie de la letra», «el talón de Aquiles») confunden a quien
  aprende español o lee con un traductor. Sí: «No lo implementa tal cual»; no:
  «No lo implementa al pie de la letra».
- **«Cosa», solo para anunciar una enumeración.** «Dos cosas» presenta lo que
  sigue; en lo demás, el nombre preciso dice de qué se habla. Se mira en los
  documentos y en las pantallas, no en los comentarios del código. Sí:
  «Bastaría con firmar, retirar y firmar otro texto»; no: «Bastaría con firmar,
  retirar y firmar otra cosa».

### El vocabulario

Cada concepto tiene un solo nombre en los README, los manuales, las pantallas y
los comentarios, el de su pantalla o su documento. Quien compara una pantalla
con su manual, o el libro descargado con el informe del verificador, busca la
misma palabra, y un sinónimo le hace creer que se habla de otro. Por eso cada
regla fija el término y veta sus sinónimos, salvo en los identificadores del
código.

En un manual, las palabras con que alguien buscaría una sección y que ella no
escribe van tras su título, en un comentario invisible que lee el buscador:
`<!-- también: contraseña -->`.

- **«Sala de publicación» y «sala de votación».** Se llaman como su título, y no
  «sala de firma», «de redacción», «de votar» o «de voto». Sí: «Firma en la sala
  de publicación»; no: «Firma en la sala de firma».
- **«Encuentros previstos».** Es la cifra de la que sale la cadencia de los
  pesos, como la escribe la cabecera del libro. Sí: «Con 375 encuentros
  previstos»; no: «Con 375 encuentros esperados».
- **Una fila «anulada».** La fila que deja un derecho al olvido dice «Anulado
  por derecho al olvido» en su columna «Acción», y así la nombran la cabecera
  del libro, las pantallas y el verificador. Sí: «Dos filas se anularon»; no:
  «Dos filas se anonimizaron».
- **El «puesto» en la clasificación.** Lo usan la columna «#» de Referentes, los
  manuales y el informe del verificador. Se mira en los manuales y en las
  pantallas, porque en el código hay otras posiciones. Sí: «El puesto se publica
  con la clasificación»; no: «La posición se publica con la clasificación».
- **El «techo» de votos.** Es lo más que puede votar cada persona, y así lo
  llaman la sala, los manuales y la factura; lo que se gasta es un voto. Sí: «Un
  duelo abandonado no gasta ningún voto»; no: «Un duelo abandonado no gasta
  cupo».
- **La «clave de alta» y el «código personal».** La clave es la misma para toda
  la casa y el código es de cada persona. Con otro nombre, se confunden. Sí:
  «Teclea la clave de alta»; no: «Teclea la clave de la casa».
- **Una cuenta «activada».** Lo está la de quien introdujo su código personal;
  lo que se verifica son los documentos. Sí: «Una cuenta activada publica y
  vota»; no: «Una cuenta verificada publica y vota».

### La gramática

- **Quién lo hace, y no «hay que»** ni sus demás tiempos («había que», «habría
  que»), que no lo dicen. Sí: «Un Gestor tiene que cotejar la cuenta»; no: «Hay
  que cotejar la cuenta».
- **El futuro o el presente, y no «ir a» con infinitivo.** Sí: «Retiras tu
  contribución»; no: «Vas a retirar tu contribución».
- **El presente, y no el condicional de cortesía.** Sí: «Puedes escribir al
  Gestor»; no: «Podrías escribir al Gestor».
- **El subjuntivo, en «-ra», y no en «-se».** Es una sola forma para lo mismo.
  Sí: «Si la sala se cerrara antes, lo diría»; no: «Si la sala se cerrase antes,
  lo diría».
- **«Que» y «lo que», y no «el cual» ni «lo cual».** Sí: «El acta, que firma el
  servicio»; no: «El acta, la cual firma el servicio».
- **Una preposición, y no un gerundio hecho locución.** «Incluyendo»,
  «dependiendo de» y «teniendo en cuenta» dejan su sitio a «con», «según» o
  «salvo». Sí: «Según la fase, el botón cambia»; no: «Dependiendo de la fase, el
  botón cambia».
- **De tú.** A quien usa la DEMO se le tutea, también a la Dirección y al
  personal del servicio. Sí: «Puedes votar»; no: «Usted puede votar».
- **En tercera persona.** El repositorio no habla como un «nosotros», sino que
  dice quién hace qué, salvo en dos lemas, el título de la portada y el
  subtítulo del manifiesto. Sí: «El verificador no importa nada de la
  aplicación»; no: «Nuestro verificador no importa nada».
- **«Cada persona», «cada cual» o «quien», y no «uno mismo»**, que no dice de
  quién se habla. En los manuales, mejor «cada persona». Sí: «Cada persona
  activa su cuenta»; no: «Su cuenta la activa uno mismo».

### El discurso

- **Reescribir.** Si hace falta «es decir», la primera formulación no servía.
  Sí: «El duelo es la pareja que se compara»; no: «El duelo, es decir, la pareja
  que se compara».
- **Conectores que dicen la relación.** «En este sentido», «en este contexto» y
  «y es que» enlazan sin decir cómo. Va uno por oración, y no el mismo en la
  siguiente. La segunda causa va delante, con «como», o detrás, con «pues». Sí:
  «Por eso importa la ratio»; no: «En este sentido, la ratio importa».
- **«Aun así».** Un solo concesivo en cabeza de oración. Sí: «Aun así, nadie ve
  el resultado antes»; no: «Con todo, nadie ve el resultado antes».
- **«Por eso» y «También», tras un punto.** «Así que» va dentro de la oración, y
  «además», también. Sí: «También se sella la lista»; no: «Además, se sella la
  lista».
- **Sin marcadores de charla.** «Eso sí» no añade nada. Sí: «Algo se intuye»;
  no: «Algo se intuye, eso sí».
- **Sin fórmulas de realce.** «Nótese» o «cabe destacar» anuncian lo que la
  frase ya dice. Sí: «El voto es público»; no: «Cabe destacar que el voto es
  público».
- **Sin los giros de la redacción automática.** «Un abanico de», «un sinfín de»
  o «juega un papel» no dicen cuánto ni cuál. Sí: «Ofrece cuatro opciones»; no:
  «Ofrece un abanico de opciones».
- **Sin fórmulas de asistente.** «No dudes en», «lamentamos» o «gracias por tu
  paciencia» son de un servicio de atención, no de una herramienta. Sí:
  «Escribe al Gestor»; no: «No dudes en escribir al Gestor».

### La ortotipografía

- **Comas o paréntesis para los incisos, y breves.** El que no cabe en un
  renglón pide su propia oración. La raya queda para separar un título de su
  subtítulo y para la consola, y los lectores de pantalla la leen de maneras
  distintas. Sí: «Nadie, tampoco tú, los conoce»; no: «Nadie —tampoco tú— los
  conoce» ni «Nadie — tampoco tú — los conoce».
- **Las palabras, enteras.** Sin abreviaturas, salvo «vs.» en «A vs. B». Una
  sigla que quien lee pueda no conocer se desarrolla la primera vez («política
  de seguridad de contenidos (CSP)»). Sí: «Los roles y las fases»; no: «Los
  roles, las fases, etc.».
- **El número de orden, con su palabra.** En la prosa va entero, y en la
  cabecera de una columna, «#», con «Número de fila» como nombre accesible,
  porque «n.º» es una abreviatura más. Sí: «Eres el número 12 del censo»; no:
  «Eres el n.º 12 del censo».
- **Las cifras, con coma decimal y punto de millares desde las cinco.** Es la
  grafía de los documentos sellados, que la escriben con código propio, y una
  sola para todo, aunque la *Ortografía* separe los millares con un espacio: con
  dos, quien lee el informe del verificador no encuentra en el libro la cifra
  que busca. El código y sus ejemplos usan el punto decimal. La regla mira las
  de cuatro dígitos, que son las que se escapan. Sí: «Desde 1024 px, en dos
  columnas»; no: «Desde 1.024 px, en dos columnas».
- **«Polivoz», en redonda.** Es el nombre del diseño; el título completo de la
  obra, al citarla, sí va en cursiva. Sí: «Lo cuenta Polivoz»; no: «Lo cuenta
  *Polivoz*».
- **Los intervalos, con palabras.** Se escriben «de … a …», también en las
  actas, porque la raya o el guion entre dos cifras se leen de maneras
  distintas, o se callan. `compila` lo busca en los manuales y las pantallas, y
  `reglas`, en el acta del marco, la única que escribe intervalos. Sí: «Una
  ratio de 10 a 30»; no: «Una ratio de 10–30» ni «Una ratio de 10-30».
- **Las rutas y los pasos, en prosa.** El único separador es «·», entre datos de
  un renglón; ni una flecha ni «›» se leen. Sí: «Abre Comunicación, en Avisos de
  la casa»; no: «Abre Comunicación → Avisos de la casa».
- **Comillas sin anidar.** Lo que iría entre comillas dentro de otras se
  reescribe, o se cita en código si es un texto literal. Sí: «Cada cambio es un
  acta, que empieza por su verbo»; no:
  `Cada cambio es un acta («Fija el enunciado: «…»»)`.
- **El punto, fuera de las comillas.** En todo lo que se lee, también cuando lo
  citado acaba en el suyo; las abreviaturas («vs.») lo conservan, y el texto
  literal cuyo punto cuenta, porque entra en una huella, se cita en código. Sí:
  `La portada dice «Descubramos el consenso».`; no:
  `La portada dice «Descubramos el consenso.»`.
- **Comillas latinas, en todos los textos.** También se usan en los comentarios
  del código y en los *commits*, porque son las del diseño, y una sola grafía se
  busca y se oye igual en todas partes. Las inglesas y las rectas quedan para el
  código y los datos que las exigen. `compila` las busca en los documentos y en
  el texto de las pantallas. Sí: `Pulsa «Confirmar»`; no: «Pulsa "Confirmar"».
- **«En la DEMO» y «En uso real», con coma si van delante.** Delante, distinguen
  de un vistazo lo que solo pasa aquí de lo que pasaría en un comicio de verdad,
  y lo mismo «En un servicio real». Para no abrir así varias oraciones seguidas,
  también pueden ir dentro. `compila` mira la coma en los documentos y en las
  pantallas. Sí: «En uso real, la repartes tú»; no: «En uso real la repartes
  tú».
- **Los extranjerismos crudos, en cursiva.** Una palabra de otra lengua sin
  adaptar se marca, como en el diseño, para que se lea como lo que es; la que
  tiene un equivalente corriente se dice en español («me gusta», y no *likes*).
  `compila` vigila en los documentos los que usa el repositorio. Sí: «Los
  mensajes de los *commits*»; no: «Los mensajes de los commits».
- **El porcentaje, separado de la cifra.** Con un espacio, como pide la
  ortografía académica, porque el signo se lee como una palabra, «por ciento».
  Las citas del diseño conservan su grafía, entre comillas. Sí: «Un umbral del
  60 %»; no: «Un umbral del 60%».
- **Los ordinales, en letra.** «Primer comicio», «tercera semana», porque la
  cifra con letra volada es una abreviatura más, y el lector de pantalla la
  pronuncia de maneras distintas. Sí: «Quedó en el tercer puesto»; no: «Quedó en
  el 3.º puesto».
- **Renglones de ochenta columnas.** La prosa de los documentos de Markdown se
  parte a ochenta columnas, salvo en las tablas, el código y el enlace que solo
  no cabe, porque uno más largo se lee mal en una terminal y en un *diff*.
  `compila` lo comprueba aparte.

### La interfaz y los manuales

- **En las pantallas, solo punto, coma y dos puntos.** Un texto que se lee de
  pasada no se detiene en un punto y coma ni salta un paréntesis, y lo que iría
  en ellos es una oración aparte o un inciso entre comas. Quedan fuera la
  portada, el manifiesto, la metodología y la ayuda, que se leen de corrido y
  tienen su banda, y el aviso de la DEMO, un texto encargado. Tampoco cuentan lo
  que solo se oye, las fórmulas ni el «(UTC)» de las columnas que copian la
  cabecera de un documento. Sí: «La sala se cierra el lunes. Vota antes»; no:
  «La sala se cierra el lunes; vota antes».
- **Los mandos, por su rótulo.** Un texto nombra un botón o un campo por lo que
  dice, no por su sitio ni por su color, porque el sitio cambia con el aparato,
  y ni uno ni otro sirven a quien no ve la pantalla. La especificación del
  README del proyecto, que describe dónde está cada pieza, queda fuera. Sí:
  «Pulsa el botón de los atajos de teclado»; no: «Pulsa el botón del pie».
- **Sin «cuyo» en la interfaz.** En una pantalla, se lee de pasada, y se
  reformula con otra oración. Sí: «Los comicios que aún no han fijado su
  censo»; no: «Los comicios cuyo censo aún no se ha fijado».
- **El diseño, sin el número de sus partes.** Los manuales y las pantallas lo
  citan por su asunto; los README y `funcionamiento.md` indican la sección, y la
  metodología y el manifiesto, que son su explicación y su argumento, también.
  Sí: «Según el diseño»; no: «Según el Apéndice G del diseño».

### Las excepciones

Las reglas no tienen tolerancia, y lo que una no deja pasar se reescribe. No
cuentan las voces ficticias del contenido sembrado, a las que solo se les pide
ortografía, pues cada una escribe a su manera, con sus exclamaciones o su
«sólo». Los comentarios de esos ficheros sí siguen la norma. Una excepción se
anotaría en `EXCEPCIONES`, con el texto exacto y su porqué, y `compila` exige
que cada una siga haciendo falta.

## Lo que decide el sentido

Estas reglas dependen de lo que se nombra, que una lista de palabras no
distingue, pues «la Votación» y «la votación» se escriben con las mismas letras.

### La oración

- **La condición, delante y con su verbo.** Se expresa con «si» o «cuando», y no
  en un gerundio ni en un participio, que obligan a buscar de qué hablan y
  quedan para el modo («deslizando la barra») y para los hitos del calendario
  («cerrada la votación»). Sí: «Si alguien cambiara el texto, la hoja no
  saldría»; no: «Cambiado el texto, la hoja no saldría».
- **La coma, tras el complemento que abre la oración.** Desde seis palabras, o
  si sin ella se lee pegado a lo que sigue. Si es más breve, la decide quien
  escribe. No la lleva el que pide el verbo («En la hoja va el nombre», «Para
  ver la DEMO bastan dos órdenes»). Sí: «Con menos de tres contribuciones en la
  lista, el comicio no se vota»; no: «Con menos de tres contribuciones en la
  lista el comicio no se vota».
- **Los dos puntos, ante lo que anuncian.** En la prosa extensa, presentan una
  lista, una cita, una fórmula o un ejemplo. También pueden unir una oración con
  la que la explica, una vez por párrafo como mucho. Dos oraciones sin esa
  relación van con un punto. Sí: «No es un cuórum: por debajo, la clasificación
  se publica igual»; no: «El voto es público: la sala se cierra a las 12:00».
- **Más de cuatro elementos o de tres pasos, en una lista**, salvo los nombres
  sueltos, como los de unas comprobaciones. Todos sus miembros tienen la misma
  forma, para que nadie pierda la cuenta. Sí: los cinco documentos, uno por
  renglón; no: «Las lees, esperas, eliges una y confirmas».
- **El último miembro de una serie con punto y coma, tras una coma.** Los demás
  se separan con punto y coma porque llevan comas dentro, y al último ya lo
  anuncia la conjunción. Sí: «la del Anfitrión, a los Técnicos, y la de un
  Técnico, a la Dirección»; no: «la del Anfitrión, a los Técnicos; y la de un
  Técnico, a la Dirección».

### Las mayúsculas y las fechas

- **Con mayúscula inicial, las fases, los roles y las pantallas.** Nombran una
  pieza de la aplicación, y la mayúscula la separa del acto o de la persona: «la
  Votación» es la fase, y «la votación», el acto de votar; «Transparencia» es la
  pantalla, y «el registro administrativo», un documento. Los roles la llevan
  siempre, también en plural, y los títulos, solo en su primera palabra y en los
  nombres propios. «DEMO» va en mayúsculas, salvo en el aviso, que es un texto
  encargado; «la Dirección», con mayúscula, y los demás conceptos («el
  servicio», «la casa», «el olvido programado»), con minúscula. Sí: «El Gestor
  coteja tu alta antes de la Votación»; no: «El gestor coteja tu alta antes de
  la votación».
- **Las horas, «a las 12:00».** Con los minutos y sin «h», como las escriben la
  aplicación y sus documentos, y la zona, por su nombre corriente («hora de
  Madrid»). Las fechas, con el mes en letra en la prosa, como «DD/MM/AAAA» en la
  aplicación y los documentos, y en ISO («2027-01-01») en el registro de
  cambios. Sí: «La fase cambia a las 12:00»; no: «La fase cambia a las 12 h».

### Las cifras

- **En letra las cifras de las reglas; en número, las magnitudes y los
  ajustes.** «Treinta segundos» o «cinco minutos» son reglas que nadie cambia, y
  se leen como una palabra más; «180 días», «500 caracteres» o «20 votos» son
  cantidades que se miden, se configuran o se comparan, y se buscan de un
  vistazo. Sí: «Cada voto espera treinta segundos, con una ratio de 20»; no:
  «Cada voto espera 30 segundos, con una ratio de veinte».
- **En número lo que refiere, en letra lo que cuenta.** «La sección 8» o «el
  paso 3» nombran un sitio; «los tres pasos» o «las cinco fases», una cantidad.
  Sí: «Los tres pasos de la sección 2»; no: «Los 3 pasos de la sección dos».
- **Las proporciones, con una fracción en la prosa.** «Una de cada veinte» o «el
  primer cuarto de la clasificación» se entienden sin hacer la cuenta. El
  porcentaje queda para las tablas y los documentos, que comparan cifras, y para
  lo que no tiene una fracción redonda («entre el 45 % y el 77 % de las veces»).
  Sí: «La propia sale en dos de cada siete duelos»; no: «La propia sale en el
  28,6 % de los duelos».
- **Las unidades y las fórmulas, según quién lee.** Con palabras en los manuales
  y las pantallas, y con símbolos y letras en la documentación técnica («300
  ms»), donde las variables van en cursiva. Sí: «Espera 4 minutos y 32
  segundos»; no: «Espera 4:32».

### Las palabras y los tiempos

- **«Archivo» para lo que se descarga, «fichero» para lo demás.** El archivo es
  el documento público de un comicio, el CSV con su huella; fichero es el de la
  sesión, el de los comprobantes o uno del repositorio. Así, quien busca el
  archivo que audita no lo confunde con uno del código. Sí: «Descarga el archivo
  y guarda tus comprobantes en un fichero»; no: «Descarga el fichero y guarda
  tus comprobantes en un archivo».
- **Cotejar, verificar, comprobar.** Se coteja una identidad o un alta; se
  verifican los documentos, con el verificador; se audita un comicio, y lo demás
  se comprueba o se compara. «Verificación» nombra solo la fase y su sala. Así,
  quien lee «cotejar» sabe que alguien miró a una persona. Sí: «Transparencia
  compara tus comprobantes con lo publicado»; no: «Transparencia coteja tus
  comprobantes con lo publicado».
- **La sala, la fase, el comicio y el plazo, con sus verbos.** Una sala o una
  fase se abre y se cierra, un comicio empieza y concluye, y un plazo vence. Con
  un verbo fijo para cada uno, no se confunden. «Al concluir» lleva su sujeto
  («al concluir el comicio»), salvo si es el de la oración. Sí: «Al cerrarse la
  votación, se publica la clasificación»; no: «Al concluir la votación, se
  publica la clasificación».
- **«Marco», solo el del servicio.** Es un término de la DEMO («marco del
  servicio», «Marco de garantías»), y en otro sentido se confundiría con él. Sí:
  «Funcionan en Node sin el resto de Angular»; no: «Funcionan en Node sin el
  resto del marco».
- **El futuro para un hito venidero, en la interfaz.** Lo que aún no ha pasado
  se anuncia en futuro, con su fecha y su hora, y el presente queda para lo que
  pasa, porque «se abre» se leería como algo que ya ocurre. Sí: «La Votación se
  abrirá el 30/09/2026 a las 12:00»; no: «La Votación se abre el 30/09/2026 a
  las 12:00».
- **Lo que puede cambiar, con su fecha o su versión.** Una cifra o un hecho que
  el tiempo mueve (los navegadores admitidos, cuánto tarda la batería) indica
  cuándo se midió o con qué versión, porque «hoy» no dice qué día. Sí: «Con
  Angular 22, son Chrome y Edge desde la 119»; no: «Hoy son Chrome y Edge desde
  la 119».
- **La activa, o «se», y no la pasiva con «ser»**, que deja al final a quien
  actúa, o lo calla. Una lista de palabras no la separa de un adjetivo («es
  privado»). Sí: «Un Gestor coteja la cuenta»; no: «La cuenta es cotejada por un
  Gestor».

### Los mensajes

- **Un error, con qué pasó, por qué y qué hacer.** Quien lo lee quería hacer
  algo, y con saber que no se ha hecho no le basta para seguir. Si lo suyo se
  conserva, también se dice. Sí: «No se ha podido retirar la contribución.
  Comprueba que la sala de publicación siga abierta. Tu texto se conserva»; no:
  «No se ha podido retirar la contribución».
- **Una confirmación, con el acto en sus dos botones.** Tras un «Sí» o un «No»,
  cada botón dice lo que hace, y se entiende sin volver a la pregunta, también
  al oírlo. Sí: «Sí, reiniciar» y «No, dejarla como está»; no: «Aceptar» y
  «Cancelar».
- **Una negativa o una espera, con lo que se puede hacer.** Quien la lee quiere
  seguir. Sí: «No hay abstenciones, pero puedes dejar de votar» y «Espera 12
  segundos para votar»; no: «No hay abstenciones» y «Quedan 12 segundos».

### Las marcas

- **Los rótulos, entre comillas y sin negrita.** Un texto cita un rótulo de la
  interfaz como lo escribe la pantalla, entre comillas, también el de una
  herramienta de terceros, en su inglés («Actions»). La negrita queda para el
  rótulo de un párrafo, el término que se define y la advertencia, pues, con dos
  marcas para lo mismo, quien busca el rótulo no sabe cuál es la suya. Sí:
  `se apaga en «Mi perfil»`; no: `se apaga en **Mi perfil**`.
- **La negrita, para la advertencia entera.** Fuera del rótulo de un párrafo y
  del término que se define, la negrita marca una advertencia, con la oración
  entera y una por sección como mucho. El énfasis de una palabra lo da la frase,
  no la letra, pues, con muchas negritas, ninguna destaca. Sí:
  `**El código es secreto.** Lo ven su titular…`; no:
  `El código es **secreto**. Lo ven su titular…`.
- **Los rótulos de los pasajes comunes, de un repertorio.** Cada uno abre su
  pasaje en todos los manuales que lo cuentan, y solo la redacción se adapta al
  rol, para que quien lee dos lo encuentre en el mismo sitio. `compila` lo
  comprueba de «Un mensaje es de dos», «Lo que te escriben», «Lo que dejas a
  medias», «La mensajería no se apaga», «Lo que alcanza», «Lo que no alcanza» y
  «Si una visita no te cuadra». En cualquier sección caben, además, «Por qué»,
  «Qué pasa», «Qué no pasa» y «Un límite». Sí:
  `**Lo que alcanza.** Los documentos públicos…`; no:
  `**Lo que un Técnico de visita alcanza.** Los documentos públicos…`.

### Los documentos

- **El diseño, con su DOI la primera vez.** La primera cita del diseño en cada
  documento incluye su DOI, para que se encuentre sin el enlace; las demás
  enlazan las palabras «el diseño», que se leen mejor que una cifra. Letra a
  letra solo lo citan la portada, el manifiesto, la metodología y la tabla de
  divergencias. Los manuales, que lo citan por su asunto, lo enlazan en su pie,
  pues el DOI es una cifra sin espacios que no cabe en un teléfono con la letra
  más grande. Sí: «Polivoz (10.5281/zenodo.18703650) propone…», y después «según
  el diseño»; no: el DOI en cada cita.
- **Las secciones, numeradas solo si hace falta.** Se numeran las de un texto
  que remite a ellas por número, como los manuales («la sección 8»), o que
  describe un procedimiento, como el recorrido de la guía de auditoría; en los
  demás, el número no aporta nada. Sí: «2. Comprobar cada huella», en la guía;
  no: «3. Ejecución local», en el README.
- **El nombre de una sección, con su enlace o entre comillas.** El enlace ya lo
  separa de la frase, y las comillas solo lo hacen cuando no lo lleva; con las
  dos, el nombre queda marcado dos veces. Sí:
  `[Los documentos](#los-documentos)` o «Los documentos», sin enlace; no:
  `[«Los documentos»](#los-documentos)`.
- **Por su nombre, y no por su sitio.** «Arriba», «más abajo», «lo anterior» o
  «lo que sigue» dejan su lugar al nombre de lo que señalan: la sección, con su
  enlace, o un demostrativo junto a lo que presenta. Un texto se lee a trozos,
  desde un buscador o un enlace, y lo que estaba arriba ya no lo está. Sí:
  `Lo de [Los documentos](#los-documentos) deja rastro` y «Estas son las
  concesiones de la DEMO:»; no: «Lo de arriba deja rastro».
- **Las remisiones, dentro de la oración.** La que lleva a otra sección o a otro
  documento va en la oración, con su verbo, para que se sepa qué hay allí antes
  de ir, y no al final y entre paréntesis. Las partes del diseño y las
  comprobaciones, que se citan como fuente, van entre paréntesis («la
  visibilidad mínima (§9.3.4)»). Sí:
  `como cuenta [Los documentos](#los-documentos)`; no:
  `([Los documentos](#los-documentos))`.
- **Las órdenes, con su frase y su comentario.** Un bloque de órdenes sigue a
  una frase que lo presenta, acabada en dos puntos. Cada orden tiene encima, en
  su renglón, un comentario breve, en minúscula y sin punto: quien copia una
  sola sabe qué hace, y detrás, la terminal de un Mac lo tomaría por más
  argumentos de la orden. Tampoco lleva paréntesis ni comillas rectas, que esa
  terminal leería como suyos, y `compila` comprueba las dos reglas. Sí:
  `# sirve la aplicación` y, debajo, `npm run dev`, tras «Para ver la DEMO:»;
  no: `npm run dev # sirve la aplicación`, ni la orden sola, bajo un título.
- **El documento largo abre con su definición y una guía de lectura.** Declara
  qué es, en una oración, y a qué lector sirve cada parte, para que nadie lo lea
  entero buscando lo suyo. Sí: «Este README sirve a varios lectores: para
  auditar un comicio sin la aplicación, …»; no: abrir con el primer apartado.

### Los *commits* y el registro de cambios

- **El asunto de un *commit*, como un acta.** El verbo en presente y en tercera
  persona, porque dice lo que el cambio hace, como un acta lo que firma; en 72
  caracteres como mucho, con mayúscula inicial y sin punto ni prefijo. Sí:
  «Corrige el techo de votos»; no: `fix: techo de votos.`.
- **El cuerpo, en la prosa del repositorio.** Explica en pocas líneas qué
  cambia, por qué y cómo se comprobó, con las palabras de los documentos, y al
  pie, si lo hizo una IA. Sí: «El techo se calculaba con la ratio; ahora, con
  las contribuciones vigentes. Comprobado con `npm run rapidas`»; no: una lista
  de ficheros tocados.
- **El registro de cambios, en presente impersonal.** Cuenta qué trae la versión
  para quien la usa, no qué hizo alguien. Sí: «Se publica en polivoz.org»; no:
  «Se publicó en polivoz.org».

## Las bandas de cada género

La herramienta mide la prosa de cada documento sin el código, las tablas, los
títulos, los rótulos en negrita que abren un párrafo, los bloques que se
escriben solos, como el índice, ni lo que solo lee el lector de pantalla. Cuenta
cada cita (lo que va entre comillas) como una palabra, y una oración acaba en
punto o en el cierre de una interrogación o de una exclamación.

Lo raro se cuenta por mil palabras (‰), y lo que se reparte entre las oraciones
o las pausas, en porcentaje. El ritmo lo da la variación de la longitud, la
desviación típica dividida entre la media, que en el diseño es del 40 %. La
legibilidad es el índice INFLESZ, con las sílabas contadas por reglas, y entre
65 y 80 es «bastante fácil». Una casilla vacía es un rasgo sin meta en ese
género.

<!-- bandas:inicio -->
| Rasgo | Manifiesto y metodología | Manuales | Portada | Ayuda | Pantallas | README de la raíz | Documentación técnica | Especificación | Comunidad | Fichas | Comentarios del código |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Palabras por oración (media) | de 18 a 21 | de 14 a 17 |  |  |  | de 18 a 21 | de 18 a 21 |  | de 18 a 21 |  |  |
| Variación de la longitud de la oración | hasta el 50 % | hasta el 50 % |  |  |  | hasta el 50 % | hasta el 50 % |  | hasta el 50 % |  |  |
| Oraciones de diez palabras o menos | del 5 % al 15 % | del 15 % al 30 % |  |  |  |  |  |  |  |  |  |
| Oraciones de cuarenta palabras o más | hasta el 5 % | hasta el 5 % | hasta el 5 % | hasta el 5 % | hasta el 5 % | hasta el 5 % | hasta el 5 % | hasta el 5 % | hasta el 5 % | hasta el 5 % |  |
| Palabras por párrafo (media) | de 40 a 60 | menos de 40 |  |  |  | de 40 a 60 | de 40 a 60 |  |  |  |  |
| Párrafos de más de cien palabras o cinco oraciones | ninguno | ninguno | ninguno | ninguno | ninguno | ninguno | ninguno | ninguno | ninguno | ninguno |  |
| Bloques de más de tres oraciones | ninguno | ninguno | ninguno |  | ninguno | ninguno | ninguno | ninguno | ninguno |  |  |
| Gerundios | en torno a 1 ‰ | en torno a 1 ‰ | de 1 a 2 ‰ | de 1 a 2 ‰ | de 1 a 2 ‰ | en torno a 1 ‰ | en torno a 1 ‰ |  |  |  | en torno a 1 ‰ |
| Intensificadores («muy», «sumamente»…) | menos de 1 ‰ | menos de 1 ‰ | menos de 1 ‰ | menos de 1 ‰ |  | menos de 1 ‰ | menos de 1 ‰ | menos de 1 ‰ | menos de 1 ‰ | menos de 1 ‰ |  |
| Coma y punto, entre todas las pausas | del 75 % al 95 % | del 75 % al 95 % | del 75 % al 95 % | del 75 % al 95 % |  | del 75 % al 95 % | del 75 % al 95 % | del 75 % al 95 % | del 75 % al 95 % |  |  |
| Punto y coma | menos de 4 ‰ | menos de 4 ‰ | menos de 4 ‰ | menos de 4 ‰ |  | menos de 4 ‰ | menos de 4 ‰ |  | menos de 4 ‰ |  |  |
| Dos puntos | menos de 5 ‰ | menos de 5 ‰ |  |  |  | menos de 5 ‰ | menos de 5 ‰ |  |  |  |  |
| Legibilidad (INFLESZ) | de 65 a 80 | de 65 a 80 | de 65 a 80 | de 65 a 80 | de 65 a 80 | de 65 a 80 | de 65 a 80 |  |  |  |  |
| Palabras de la oración más larga | hasta 50 | hasta 35 | hasta 35 | hasta 35 | hasta 35 | hasta 50 | hasta 50 | hasta 50 | hasta 50 | hasta 50 |  |
<!-- bandas:fin -->

Cada género reúne estos documentos, con su ruta desde la carpeta del proyecto
(los de la raíz del repositorio, con `../`):

<!-- generos:inicio -->
- **Manifiesto y metodología.** `src/components/manifiesto.component.ts` y
  `src/components/metodologia.component.ts`.
- **Manuales.** `manuales/participante.md`, `manuales/gestor.md`,
  `manuales/anfitrion.md`, `manuales/tecnico.md` y `manuales/propietario.md`.
- **Portada.** `src/components/portada.component.ts`.
- **Ayuda.** `src/components/ayuda.component.ts`.
- **Pantallas.** Las plantillas y las frases de los demás ficheros de
  `src/components/`.
- **README de la raíz.** `../README.md`.
- **Documentación técnica.** `README.md` (sin «El sorteo, paso a paso» y
  «Formato de los documentos»), `funcionamiento.md`, `pruebas/README.md`,
  `auditoria.md`, `diseno/calendario.md` y `diseno/portada.md`.
- **Especificación.** `README.md` (solo «El sorteo, paso a paso» y «Formato de
  los documentos»).
- **Comunidad.** `../CONTRIBUTING.md`, `../SECURITY.md`, `../CODE_OF_CONDUCT.md`
  y `../CHANGELOG.md`.
- **Fichas.** `diseno/estilo.md`, `manuales/README.md` y `../AGENTS.md`.
- **Comentarios del código.** Los comentarios de los guiones de `src/`,
  `herramientas/` y `pruebas/`.
- **Sembrado.** Sin metas: `src/services/datos-demo.ts` y
  `src/components/transparencia/muestra.ts`.
<!-- generos:fin -->

Las bandas son metas, no topes. La medida solo informa, así que un texto que se
lee bien y sale de su banda se decide caso por caso, y una queja de lectura
obliga a revisar el texto, cumpla o no.

Un bloque de texto de las pantallas no pasa de tres oraciones, porque se lee de
una vez, entre rótulos y botones, y lo que no cabe en tres se parte o se pliega.
El rótulo en negrita que abre un párrafo («El reparto») lo nombra, y no cuenta
como una de ellas.

Tampoco pasa de tres un párrafo de la prosa extensa (los manuales, los
documentos del repositorio, la portada, el manifiesto y la metodología), porque
uno más largo pide toda la atención de una vez, y quien vuelve a él tarda en
encontrar lo que buscaba. Un elemento de una lista, que se busca suelto, puede
llegar a cien palabras o cinco oraciones, y el que pasa se parte en párrafos con
su sangría. En la ayuda y en las fichas, hechas de listas, no se mide.

Sobre unas pocas oraciones, la medida no dice nada, y los textos breves (un
rótulo, un aviso, un acta) se vigilan con las reglas de sí o no.

Como las fichas (esta norma, el índice de los manuales con su vocabulario y
`AGENTS.md`) son listas de entradas breves y de forma fija, se miden aparte, sin
meta de longitud media, de legibilidad ni de pausas.

Tampoco tienen meta de longitud media la portada, donde la medida cuenta también
los rótulos; la ayuda, con respuestas de tres a cinco líneas, ni las pantallas,
que mezclan frases sueltas con párrafos explicativos y solo en estos buscan de
14 a 17 palabras. En la especificación del README del proyecto, manda la
precisión de cada paso, con los topes de toda lectura larga, salvo el del punto
y coma, que cierra los elementos de sus listas.

En cualquier género, una oración puede pasar del tope si es una definición
formal o una regla que perdería sus condiciones al partirse, pero una
enumeración se parte en una lista. Con `--detalle`, la herramienta lista las que
pasan de él y los párrafos largos.

## Cómo se cambia

Cada cambio de estilo toca un rasgo en todo el repositorio (por ejemplo, los
«hay que»), y su mensaje lo ilustra con dos o tres frases de antes y de después.
La ortotipografía y el léxico se reescriben sin más; la sintaxis, con una
propuesta antes. Un texto nuevo nace con la norma, aunque conviva con el resto
de un documento que aún no la cumple; lo ya escrito se adapta cuando se toca por
otro motivo.

`node herramientas/estilo.mjs --desde origin/main` mide cuánto mueve un cambio
cada rasgo. Los principales son la media de la oración, sus extremos (las de
diez palabras o menos, las de cuarenta o más y las que pasan del tope), los
párrafos largos y la legibilidad. Mientras un texto no alcance su banda, un
cambio que lo toca no lo aleja de ella en esos rasgos más que su margen, y la
orden marca lo que se aleja más. El margen es la décima parte de la distancia
entre los percentiles 5 y 95 del rasgo entre los documentos de Zovilop.

Una regla o una banda nuevas incluyen en el mismo cambio su porqué en este
documento, su ejemplo y su comprobación.
