# Cómo funciona la DEMO

Este documento explica qué hace la DEMO y por qué, regla a regla, sobre su
escenario ficticio. Sirve para entenderla sin recorrerla entera y para saber qué
promete antes de cambiarla. Cuando una comprobación vigila lo que se afirma, la
nombra entre paréntesis, como hace [el README](README.md) del proyecto.

El [vocabulario](manuales/README.md#vocabulario) define las palabras con sentido
propio, y
[Relación con el diseño de origen](README.md#relación-con-el-diseño-de-origen)
explica en qué se aparta la DEMO de Polivoz
([10.5281/zenodo.18703650](https://doi.org/10.5281/zenodo.18703650)).

<!-- indice:inicio -->
- [Firmar y votar](#firmar-y-votar)
- [Las cinco fases](#las-cinco-fases)
- [Organización y comicio](#organización-y-comicio)
- [Los cinco roles](#los-cinco-roles)
- [La correspondencia interna](#la-correspondencia-interna)
- [El precio: por comicio, no por mes](#el-precio-por-comicio-no-por-mes)
- [Transparencia y derechos](#transparencia-y-derechos)
  - [Auditoría pública](#auditoría-pública)
  - [El libro de Comparaciones se puede rehacer](#el-libro-de-comparaciones-se-puede-rehacer)
  - [Cada fila del libro encadena las anteriores, y quien vota se lleva el acuse](#cada-fila-del-libro-encadena-las-anteriores-y-quien-vota-se-lleva-el-acuse)
  - [Quien vota guarda también sus justificantes y el testigo del cierre](#quien-vota-guarda-también-sus-justificantes-y-el-testigo-del-cierre)
  - [La semilla se compromete al convocar y se publica al concluir](#la-semilla-se-compromete-al-convocar-y-se-publica-al-concluir)
  - [El archivo dice lo mismo que la pantalla](#el-archivo-dice-lo-mismo-que-la-pantalla)
  - [Ninguna celda se ejecuta en una hoja de cálculo](#ninguna-celda-se-ejecuta-en-una-hoja-de-cálculo)
  - [El registro dice cómo entró cada cuenta](#el-registro-dice-cómo-entró-cada-cuenta)
  - [El registro administrativo también se encadena](#el-registro-administrativo-también-se-encadena)
  - [La participación y la clasificación se pueden comprobar](#la-participación-y-la-clasificación-se-pueden-comprobar)
  - [Los documentos admiten consultas](#los-documentos-admiten-consultas)
  - [Comparaciones comprueba las reglas del libro](#comparaciones-comprueba-las-reglas-del-libro)
  - [Cada acta registra un cambio](#cada-acta-registra-un-cambio)
  - [Compromiso de congelación](#compromiso-de-congelación)
  - [Los compromisos del calendario no cambian](#los-compromisos-del-calendario-no-cambian)
  - [Olvido programado](#olvido-programado)
  - [Derecho al olvido](#derecho-al-olvido)
- [La interfaz](#la-interfaz)
<!-- indice:fin -->

## Firmar y votar

En un comicio, cada miembro de la organización puede firmar una sola
contribución y votar en público en **duelos**, cada uno entre dos contribuciones
ajenas (A o B). Firmar y votar es voluntario.

Cuánto se ve cada contribución depende de su puntuación,
`(votos a favor + 1) / (votos en contra + 1)`, y del sorteo. Este pondera con
ella las parejas, actualiza los pesos por bloques de votos y no repite ningún
emparejamiento para un mismo votante.

**A nadie se le propone su propia contribución.** Como el simulador del diseño
sortea las parejas sin mirar quién vota, la propia aparece en dos de cada cien
mil duelos si hay cien mil contribuciones, y en dos de cada siete si hay siete.
La DEMO, en cambio, la excluye (`cerrojos`), así que a quien firma le quedan
menos parejas posibles (con esas siete, 15 en lugar de 21).

**Publicar no cuesta votos.** Si cada cual tuviera su propio techo, con esas
siete contribuciones y una ratio de 20, quien no firma votaría 20 veces, y quien
firma, solo 15. Contribuir le restaría un cuarto de su peso.

Por eso el techo de votos es común a todo el censo: es el de los firmantes, que
son los que menos parejas tienen. Con siete contribuciones, todos pueden votar
15 veces. Se calcula con las contribuciones vigentes, y una retirada lo baja
para todos si las que quedan no alcanzan para la ratio (`techo` y `ratio`).

**En cada duelo, juzgar cuesta treinta segundos**, contados desde que se sirve.
Mientras tanto, la sala enseña la cuenta atrás, la barra de confirmar no
responde y las dos firmas siguen tapadas (`espera` y `secreto`).

El libro de Comparaciones publica las dos horas de cada duelo, la del
emparejamiento y la del voto, que revelan cuánto tardó cada persona. Sin espera,
un voto de tres segundos se leería como desprecio. Con ella, ninguno tarda menos
de treinta.

Ninguna casa puede cambiar esa espera, ni las reglas de no repetir
emparejamientos y de no juzgar en causa propia, pues una protección configurable
podría bajarse a cero.

**En la sala de publicación, firmar cuesta cinco minutos**, contados desde que
se entra. Es un mínimo, no un plazo para escribir, y solo empieza si cabe entero
antes del cierre. Mientras corre, la sala enseña la cuenta atrás y la barra de
confirmar no responde (`reposo`).

Esta espera es más larga que la del duelo porque cada persona firma una sola
contribución, con su nombre. Sin ella, las tres preguntas que la sala plantea
antes de firmar (¿es verdadero?, ¿es bueno?, ¿es útil?) se contestarían en diez
segundos.

El reloj vuelve a cero al entrar en la sala y al firmar (editar es volver a
firmar), no al recargar. Retirar es inmediato, porque nadie debe esperar para
quitar lo suyo, pero también reinicia el reloj: si no, bastaría con firmar,
retirar y firmar otro texto. Esa espera tampoco se configura, y el atajo
«adelantar el reloj de la sala» existe solo en la DEMO.

Firmar, editar y retirar no deja acta y, como la lista que se congela reúne solo
las contribuciones vigentes, de lo que se retira a tiempo no queda rastro.

**El índice de libertad de expresión se publica como percentil, con el mínimo al
lado.** El diseño lo define como la visibilidad mínima (§9.3.4). La DEMO publica
el suelo del 95 %, el mayor *X* tal que al menos el 95 % de las contribuciones
aparecieron *X* veces o más.

Desde veinte contribuciones, Referentes añade el mínimo y cuántas aparta el
suelo, que son una de cada veinte. Con menos de veinte no aparta ninguna, y el
suelo coincide con el mínimo (`reglas`). Las tres cifras figuran en la cabecera
del documento, el verificador las rehace con el libro y la divergencia
[«percentil»](README.md#relación-con-el-diseño-de-origen) explica el porqué.

## Las cinco fases

La fase se deriva del calendario, y nadie la cambia a mano (`fase`). El
calendario lo fija el Anfitrión al convocar el comicio o, en el primero de una
casa, el personal del servicio que la despliega. Dura cuatro semanas y cambia de
fase a las 12:00, como detalla [`diseno/calendario.md`](diseno/calendario.md).

De la fase depende qué salas están abiertas:

| Fase | Se abre | Qué permite |
|---|---|---|
| Registro | en la fecha de inicio fijada al convocar | crear cuentas; los Gestores empiezan a cotejarlas |
| Verificación | al cerrarse el Registro | terminar de cotejar las altas que llegaron a tiempo; ya no se admiten otras por este comicio |
| Publicación | al cerrarse la Verificación | firmar, editar o retirar la contribución propia; los Gestores siguen cotejando |
| Votación | al cerrarse la Publicación; se publica el censo congelado y se congela la lista de contribuciones (huellas SHA-256) | votar hasta el techo común |
| Clasificación | al cerrarse la Votación | leer y auditar los resultados, ya publicados |

**El censo congelado solo incluye cuentas cotejadas.** Una cuenta sin cotejar
existe, pero no publica, no vota ni figura en él. Cotejan los Gestores y el
Anfitrión, cada cual desde que activa su cuenta, y nadie coteja la suya
(`cotejo`, `rechazo` y `cerrojos`).

La cuenta de un Gestor la coteja otro Gestor o el Anfitrión. La del Anfitrión la
coteja un Gestor o, si no lo hay, el personal del servicio (un Técnico o la
Dirección, el rol que la pantalla de acceso llama Propietario). La tarjeta de
cada cuenta pendiente indica a quién acudir.

Para dejar fuera un alta inventada, basta con no cotejarla. Declinarla despeja
la cola, pero exige un motivo, que no caduca y que toda la casa lee en el
registro administrativo, con el nombre de la persona.

Solo se declina un alta aún en la cola, si su titular no figura en un censo
publicado ni tiene un cargo, que antes debe dejar. Un alta declinada vuelve a la
cola con otra acta, sin borrar la primera. La persona afectada ve en su perfil
el motivo y quién lo firmó, y puede escribirle.

**Entre el Registro y la Publicación hay una pausa.** Durante la Verificación,
ya no se crean cuentas por este comicio y los Gestores cotejan las que llegaron
a tiempo. Así, quien se dio de alta en plazo puede llegar cotejado a la
Publicación, con toda la semana para firmar.

Como la cuenta es de la casa, la cola solo recibe altas nuevas si otro de sus
comicios está aún en Registro. El censo se publica una sola vez, al abrirse la
Votación. Los cotejos posteriores cuentan para los comicios que aún no lo hayan
fijado (`verificacion` y `cotejo`).

Como los hitos vencidos no se pueden cambiar, un comicio solo enseña la fase en
la que está. Por eso la DEMO trae ya creado al menos uno en cada fase, y la
pantalla de acceso pregunta por la fase, no por la casa:

| Fase | Organización | Comicio | Anfitrión | Qué se ve |
|---|---|---|---|---|
| Registro | Club Alpino Brezalta | Programa de salidas | Marcos Belda | comicio recién desplegado, censo aún abierto |
| Verificación | Coral de Torrecierzo | Junta de temporada | Rosa Iglesias | Registro cerrado, cotejo en curso |
| Publicación | Coral de Torrecierzo | Repertorio de temporada | Rosa Iglesias | sala de publicación abierta, 3 contribuciones firmadas |
| Votación | Ateneo de Valdebruma | Asamblea general | Lucía Méndez | comicio en curso: 55 contribuciones, 427 votos emitidos |
| Clasificación | Asociación Vecinal Puente Verde | Prioridades del barrio | Elsa Carrión | comicio concluido: 21 contribuciones, 259 votos y resultados públicos |

Los calendarios del escenario son los de una convocatoria normal, con la hora de
Madrid, pero cuentan desde el día en que se abre la DEMO, para que el tiempo no
los lleve todos a Clasificación. Así, la Votación del Ateneo se abrió hace cinco
días y se cerrará pasado mañana (`escenario`).

Los duelos del escenario salen del sorteo de verdad, con su semilla (unitaria
`verificar`), pero se inventa quién vota, cuándo y qué elige. Cada contribución
tiene una calidad fija y oculta, y sale elegida la mejor, salvo alguna sorpresa.

La aplicación habría admitido, paso a paso, la historia con que llega cada casa.
La Dirección o un Técnico despliegan la casa y cotejan a quien la funda. Las
demás cuentas se dan de alta en un Registro, reciben su código al cotejarse su
vínculo y se activan con él antes de cualquier nombramiento.

En Puente Verde, un vecino ejerció su derecho al olvido antes de fijarse el
censo, y el registro de la casa enseña qué rastro deja quien se va. Todo ello lo
comprueban `escenario` y `altas`.

El Ateneo trae también algunos mensajes, para que su buzón no se abra vacío. El
servicio los habría admitido todos, y figuran como leídos porque son de días
anteriores. Los que se escriben en la DEMO se añaden después (`escenario`).

## Organización y comicio

La DEMO separa la organización del comicio (`comicios`), y así representa una
casa real, con departamentos, equipos y varios comicios:

| | Organización | Comicio |
|---|---|---|
| Qué guarda | censo, roles, clave de alta, registro administrativo, mensajes, avisos | enunciado, ámbito, calendario, configuración, contribuciones, votos |
| Cuántos hay | las que despliegue el servicio | los que la casa convoque, también varios a la vez |
| Una persona | se da de alta y la cotejan una vez | participa en aquellos cuyo ámbito la incluye |

**El ámbito.** Cada comicio declara si concierne a toda la organización o solo a
ciertos vínculos (el departamento o el equipo de cada cual). Su censo se deriva
del de la casa y del ámbito, y nadie se apunta ni pide entrar. El Anfitrión
puede incluir o excluir a alguien en concreto, y cada excepción se firma y se
publica (`ambito`).

El Anfitrión elige el ámbito entre los vínculos cotejados de su casa y los que
declaran las altas por cotejar y, antes de guardar, ve a cuánta gente alcanza.
Hasta la Publicación, que lo congela, puede cambiarlo, pero no dejarlo sin
vínculos, porque el comicio quedaría vacío sin remedio.

Los vínculos se comparan letra a letra, mayúsculas y tildes incluidas, así que
quien tuviera el suyo con otra grafía quedaría fuera del ámbito que lo nombra.
Por eso, al cotejar o al declarar un ámbito, el vínculo que solo difiere de otro
de la casa en mayúsculas, tildes o blancos se guarda como ella lo escribe
(`cotejo` y `reglas`). Si lo teclea quien coteja, un aviso se lo advierte.

Un comicio nuevo nace Programado y dura cuatro semanas desde su inicio, que se
elige entre las doce próximas fechas del día de la semana en que se cierra cada
fase. Antes de confirmarlo, la convocatoria enseña las cinco fases con sus
fechas (`fase`). El nombre de una casa o de un comicio tiene 48 caracteres como
mucho, y el de quien funda la casa, 80, porque incluye sus apellidos.

Dos nombres que se leen igual son el mismo, aunque cambien las mayúsculas, las
tildes o el alfabeto. En una casa, dos comicios tampoco se distinguen solo por
los signos, porque sus documentos se descargarían con el mismo nombre, como
«participantes-asamblea-general.csv» (`reglas`).

El Anfitrión renombra su casa y sus comicios en cualquier fase, y cada cambio
deja un acta con el nombre anterior y el nuevo. Una casa no puede tomar el de
otra (`cerrojos`) ni uno de los que reserva el servicio («Servicio Zovilop»,
«Dirección de Zovilop» e «Identidad olvidada»).

**El enunciado.** Es la pregunta, el encargo o el tema que plantea el comicio
(«¿Qué debería cambiar el Ateneo en el próximo curso?»). Aparece bajo el título
del Inicio, sobre la caja donde se escribe la contribución, sobre cada duelo
(«Elige la que mejor responde a: …») y, al concluir el comicio, en
Contribuciones y en Referentes, con «Responden a: …» (`comicios`).

Es opcional (sin él, el tema es libre) y ocupa una línea de 120 caracteres como
mucho. El Anfitrión puede fijarlo, cambiarlo o retirarlo hasta la Publicación,
que lo congela, porque las contribuciones ya le responden. De ello queda un
acta, que empieza `Fija el enunciado:` o dice `Retira el enunciado`.

**El vínculo.** Como decide en qué comicios entra cada cual, se coteja. Si
bastara con declararlo, quien lo cambiara la víspera entraría en el censo de un
comicio ajeno.

La persona declara su vínculo al darse de alta, en 40 caracteres como mucho, y
un Gestor lo coteja a la vez que su identidad, al emitir su código. Hasta
entonces, la cuenta está pendiente y no figura en ningún censo. Corregirlo
después es otro acto firmado, con el valor anterior y el nuevo.

La corrección solo cuenta en los comicios que aún no han fijado su censo. En los
demás, cada persona conserva el vínculo que tenía al abrirse la Votación. No se
admite la corrección que saque del ámbito a quien ya firmó, porque su
contribución quedaría en la lista sin fila en el censo: antes tiene que
retirarla (`vinculo` y `ambito`).

**Lo que ve la casa.** Toda la organización sabe qué comicios hay y a quién
conciernen, con sus excepciones, y así nadie convoca uno ni escoge su censo en
secreto. De cualquier comicio puede leer el registro administrativo en todo
momento, y el censo y los demás documentos, cuando se publican, aunque solo
firman y votan quienes figuran en su censo (`ambito`).

El Ateneo de Valdebruma celebra a la vez su asamblea general (toda la casa, en
Votación) y su comisión de local y servicios (algunos vínculos, en Publicación),
cada una con su calendario y con su censo, derivado del de la casa. Juan Bonito
Bueno, la cuenta con que se entra como Participante, figura en el de la
asamblea, pero en la comisión solo puede leer, porque su vínculo es «General».

**El alta.** Son tres pasos: la clave de alta, el cotejo de la identidad con un
código personal y la activación por su titular. El Anfitrión fundacional no usa
la clave, porque su cuenta la crea quien despliega la casa, pero los otros dos
pasos no tienen excepciones, tampoco para él ni para la cuenta con que se entra
como Participante (`apreton`). El código personal no consta en el acta ni
caduca, y vale hasta que se usa, se reemite o agota sus cinco intentos.

**La clave.** Cada organización tiene la suya, y sin ella nadie se da de alta.
Son seis caracteres de un alfabeto sin `0/O` ni `1/I/L`, porque se dicta en una
mesa de altas. Impide que alguien ajeno llene de altas inventadas la cola de
Verificación, pero no es secreta.

El Anfitrión la ve en su configuración. Los Gestores la ven en Inicio mientras
algún comicio de la casa está en Registro.

El Anfitrión puede renovarla en cualquier momento, y la anterior deja de valer
al instante, sin que cambien las cuentas ya creadas. De la renovación queda
acta, pero no de la clave (`clave` y `rotacion`).

Bajo la clave, se puede copiar la convocatoria del comicio de la sesión,
mientras espera su Registro o está en él, para difundirlo fuera de la
aplicación. Indica qué plantea, a quién concierne (sin nombres), las fechas, los
tres pasos de la entrada con sus plazos y que el voto es público.

## Los cinco roles

| Rol | Pertenece a | Función | ¿Publica y vota? |
|---|---|---|---|
| Participante | organización | publicación y voto | sí |
| Gestor | organización | cotejo de las altas, con su código, para toda la casa | sí (modo participación) |
| Anfitrión | organización | configuración de sus comicios dentro del marco; nombra Gestores | sí (modo participación) |
| Técnico | servicio | despliegue de casas, cotejo del Anfitrión fundacional, soporte a distancia y nombramiento de otro Anfitrión | no |
| Propietario (la Dirección) | servicio | marco del servicio y precio máximo por participante y comicio; nombra Técnicos | no |

Nadie asigna roles por encima de su alcance, ninguna casa se queda sin Anfitrión
y todo acto administrativo se firma y se fecha en un registro público
(`permisos` y `reglas`).

Un solo Propietario no puede atender el trabajo de campo de varias casas, y por
eso ese trabajo lo hace el Técnico. Hace con quien funda cada casa lo que los
Gestores con los Participantes: coteja su identidad y responde de ella.

Cuando una casa lo pide, también nombra a otro Anfitrión, que releva al
anterior, y firma el motivo en un acta. Solo se nombra Anfitrión o Técnico a
quien ya activó su cuenta.

El personal del servicio no publica, no vota ni ocupa cargos en ninguna casa,
tampoco en la propia. Por eso no se nombra Técnico a quien tiene una cuenta
cotejada o un cargo en otra, ni a quien ha empezado a votar o ha firmado en un
comicio sin concluir de la suya. Tampoco se funda una casa, se admite un alta ni
se emite un código a nombre de un Técnico (`permisos` y `cerrojos`).

**Los actos graves se confirman.** Elegir un rol en el desplegable solo lo
propone, y el cambio se firma en un segundo paso («Sí, nombrar Gestor»). Como
nombrar Anfitrión releva al actual, su confirmación indica además a quién releva
y en qué registro quedará firmado, y pide un motivo para el acta (`permisos`).

También hay un segundo paso para emitir un código personal («Sí, emitir el
código»), renovar la clave de alta, declinar un alta, publicar un aviso y
guardar un marco que deja fuera algún comicio más. Votar, firmar o retirar una
contribución y ejercer el derecho al olvido se confirma deslizando una barra
(`panel`). El motivo de un relevo, el de un alta declinada y el de una visita
tienen 60 caracteres como mucho, porque el acta los firma en una línea.

**Quien recibe un acto lo sabe.** El registro se publica a toda la casa, pero
nadie tiene por qué leerlo entero. Por eso el Inicio avisa a cada persona de lo
que otro firma sobre ella, como su nombramiento o su relevo, la corrección de su
vínculo, la vuelta de su alta a la cola o su exclusión por nombre de un comicio.

El aviso indica quién lo firmó y cuándo, qué cambia para ella y a quién escribir
si algo no le cuadra. Suele ser quien lo firmó, pero si ya dejó ese cargo es el
Anfitrión, y si es personal del servicio, la Dirección. También enlaza el
registro del comicio en que está la persona o, si el acta la excluye de otro,
indica en cuál figura.

Por su cargo, los Gestores reciben un aviso si se renueva la clave de alta, que
reparten ellos, y el Anfitrión, si el marco deja fuera un comicio abierto de su
casa. El aviso permanece hasta que se da por leído, y los del escenario llegan
leídos (`afectada`).

**El Inicio enseña lo pendiente en cada comicio.** A quien participa le
recuerda, en el comicio de su sesión, los duelos por juzgar en una Votación o el
borrador sin firmar en una Publicación. Los Gestores y el Anfitrión, que abren
el Inicio de su cargo, lo leen al cambiar al modo participación.

En el Inicio de cada rol de la casa, si hay más de un comicio, «Comicios de la
casa» los enumera todos, con su ámbito, su censo y su fase. Junto a los que no
son el de la sesión, indica también lo que espera a la persona, si está en su
censo, como unos votos o un borrador sin firmar.

A quien tiene una contribución a medias, el Inicio le ofrece «Seguir con mi
borrador». Ese borrador solo se guarda en la sesión (`comicios` y `firma`).

**Las reglas están en el servicio, no en la pantalla.** Si la única defensa
fuera el guardián de la ruta, bastaría con llamar al servicio por otro camino.
Por eso el servicio comprueba los permisos en cada acto, sea cotejar, firmar,
votar o asignar un rol, y las pantallas solo dejan de ofrecer lo que no
corresponde.

Lo mismo ocurre con las lecturas, pues cada dato se sirve solo a quien lo ve en
alguna pantalla, y el duelo se reduce al número público y el texto. Las
[comprobaciones](pruebas/) llaman al servicio como lo haría cualquiera desde la
consola del navegador y exigen que se niegue cuando corresponde. `cerrojos` lo
hace rol por rol.

**En esta DEMO, quien la prueba puede saltarse las reglas**, porque se ejecutan
en su navegador. Un servidor que las aplique es lo primero que enumera [Lo que
le falta para un comicio real](README.md#lo-que-le-falta-para-un-comicio-real).

**El Técnico tiene un deber de vigilancia.** Si la Publicación se cierra con
menos de tres contribuciones, nadie vota (con dos, quien firmó una no tiene
ninguna pareja que juzgar), y puede que nadie lo advierta. Por eso el Inicio del
Técnico, su parte de guardia, señala las casas que piden atención:

- sin Anfitrión, lo que no debería darse, o con uno que no ha activado su
  cuenta;
- sin un Gestor que haya activado su cuenta;
- con menos de tres cuentas que puedan votar, desde la Publicación y mientras
  nadie haya votado;
- con un comicio inviable, que congeló su lista con menos de tres contribuciones
  o al que un derecho al olvido dejó con menos de tres y sin ningún voto;
- con la participación por debajo del umbral.

Las señales informan, pero no confieren autoridad ni adelantan el resultado,
pues la inviabilidad se declara sin recuento y la participación solo aparece en
Clasificación. Las de la casa se muestran desde su despliegue y duran tanto como
el problema. Las de un comicio esperan a la fase que las convierte en problema y
desaparecen con su olvido programado (`guardia` y `reglas`).

Hasta el cierre, se calla quién va por delante, pero no los totales. La sala de
votación publica cuántos votos suma el comicio, y la configuración del
Anfitrión, cuántas contribuciones hay firmadas. Con el techo, de los votos se
deduce cuántas personas han votado como mínimo.

**Aun así, el orden se entrevé, y evitarlo exigiría cambiar el diseño.** Como el
sorteo pondera por mérito, las preferidas del grupo aparecen más. Por eso basta
contar las contribuciones de los duelos propios para intuir cuáles van por
delante, y unos pocos que junten los suyos lo ven mejor.

Que el orden se entrevea es el precio de que el resultado se afine donde
importa. En cambio, no se sirve lo que lo revelaría con exactitud, como el peso
de cada contribución, su recuento y las veces que ha salido. Tampoco se sirven
los duelos de los demás ni la semilla del sorteo (`cerrojos`, `sorteo` y
`sello`).

**El soporte no pide permiso, pero se ve.** Si la asistencia técnica dependiera
del Anfitrión, este podría negarla o ausentarse y dejar la casa sin nadie que la
repare. Por eso la visita del Técnico no se autoriza, sino que se anuncia en el
Inicio de cada miembro mientras dura, con el motivo que escribe al entrar.

El comienzo y el fin de la visita se firman (`puertas`). La visita termina
también si el Técnico visita otra casa o cierra la sesión, como advierte antes
la pantalla. Al terminar, el Inicio de cada miembro cotejado resume cuándo fue,
por qué y qué actas firmó el Técnico.

El Técnico solo accede a documentos públicos, actas, avisos de la casa y su
propia correspondencia, nunca a contribuciones sin publicar, votos en curso ni
mensajes ajenos (`afectada` y `cerrojos`).

## La correspondencia interna

Aparte del comicio, cada casa tiene un canal de mensajes. El directorio de la
sala de Comunicación se divide en cinco pestañas (Dirección, Técnicos,
Anfitrión, Gestores y Participantes), cada una con sus personas, un botón para
escribirles y una frase que explica para qué. Esas frases dirigen cada queja a
quien indica «A quién acudir», en el Centro de ayuda.

Las dudas y el cotejo corresponden a los Gestores. La mala fe se denuncia ante
quien nombró a la persona o puede relevarla: ante el Anfitrión, si es un Gestor;
ante los Técnicos, si es el Anfitrión, y ante la Dirección, si es un Técnico
(`correo` y `ayudarol`).

Un mensaje admite 500 caracteres, un límite que aplica el servicio y no solo el
contador, y una respuesta cita el original. Si se cierra el redactor sin
enviarlo, el mensaje se guarda como borrador, que sobrevive a una recarga y se
borra al cerrar la sesión. Si su destinatario ya no puede recibirlo, la pantalla
lo enseña para copiarlo.

**Cada buzón es de su titular.** Recibidos y Enviados reúnen solo los mensajes
de quien mira, y el servicio no sirve más (`cerrojos`). El redactor lo advierte
antes de escribir («Solo lo leeréis tú y …: no se publica»), porque, donde los
votos y las actas son públicos, quien denuncia a su Anfitrión debe saber que
este no lo leerá. En un servicio real, sí podría leerlo quien administrara el
servidor.

La Dirección recibe mensajes de todas las casas, y el Técnico, aunque puede
entrar en todas, ve solo lo suyo. Cada mensaje indica de qué casa es. Los que se
cruza el personal llevan el rótulo «Servicio Zovilop», un nombre que ninguna
casa puede usar.

**Una conversación se lee seguida.** Bajo un mensaje con otros de la misma
persona, «Ver la conversación» reúne lo recibido de ella y lo enviado, de lo más
antiguo a lo más reciente (con quien está en dos casas, son dos conversaciones).
Se lee entera, sin buscador, y «Ver el buzón entero» vuelve a la lista
(`correo`).

**Los mensajes no son el sitio de la publicación ni del voto.** Mientras un
comicio de la casa se publica o se vota, el redactor recuerda a quien escribe a
un Participante que no cuente qué contribución firmó ni pida el voto.

El duelo se sirve sin firmas y la lista no se publica hasta el cierre, para que
nadie escoja favorito de antemano. Aun así, el recordatorio solo advierte, y no
cierra el canal (`correo`).

**La mensajería no se puede desactivar**, ni en la casa ni en el marco del
servicio. El canal del Técnico es también el de denuncia, porque quien tiene un
problema con su Anfitrión debe poder escribir a alguien por encima de él
(`correo` y `marco`).

**Los avisos de la casa son de todos.** Además del buzón, Comunicación tiene un
tablón de avisos del Anfitrión a toda la casa, firmados y fechados. Lo leen los
miembros cotejados y el Técnico de visita, y los nuevos aparecen enteros en el
Inicio de cada miembro hasta que los da por leídos.

Con la clasificación publicada, un aviso puede ser la respuesta de la casa a sus
Referentes, porque quien votó debe saber qué se hará con el resultado.
Transparencia la muestra en «Respuesta de la casa».

Como un acta, un aviso no se retira. Los cambios se anuncian en otro, y el
olvido solo tacha el nombre de quien lo ejerce (`tablon` y `reglas`).

**El destino se comprueba en el servicio.** La pantalla solo ofrece gente de la
casa y personal del servicio, y cualquier otro destino se rechaza aunque se
nombre, como el buzón de otra casa o alguien que no podría leer el mensaje. El
dirigido a un nombre mal escrito tampoco se da por enviado (`cerrojos` y
`correo`).

**Una cuenta sin cotejar solo escribe a quien coteja y al servicio, y no lee los
documentos de la casa.** La clave de alta no es secreta, así que una cuenta
pendiente puede ser un alta inventada, y una declinada es la que no cuadraba.
Hasta que alguien la coteje, solo escribe a los Gestores y al Anfitrión de su
casa y al servicio, y contesta a quien le escriba (`correo`).

Esa cuenta tampoco lee lo que la casa publica con nombres (el censo, el registro
administrativo, los ámbitos, los resultados), aunque el comicio haya concluido.
Solo recibe su fila, a quién acudir y, del comicio, su enunciado, su calendario
y sus cifras. De una visita de soporte ve el aviso mientras dura, con el nombre
del Técnico y su motivo (`cerrojos`).

**El personal escribe a los responsables, y a quien participa le contesta.** Los
responsables de cada casa son su Anfitrión y sus Gestores, de los que el Técnico
solo lee quiénes son, para escribirles sin visitarla, desde el directorio, la
pantalla de Espacios o el parte de guardia. A un Participante, en cambio, el
Técnico y la Dirección solo le contestan, porque el servicio rechaza que le
abran conversación aunque lo nombren (`correo`).

**Quien coteja escribe a las altas.** Como las conversaciones son de la casa, la
pestaña de Participantes reúne a los del censo de todos sus comicios, y no solo
a los del comicio por el que se entra.

A quien coteja, la pestaña le enseña la casa entera, también las altas por
cotejar y las declinadas, con el estado de cada cuenta sin activar. Quien coteja
puede escribirles además desde la cola de Verificación («Escribir»), pues el
código se entrega en mano, pero lo que falta o el motivo de declinar se cuenta
por escrito (`correo`).

**Los recordatorios.** El perfil enumera los de cada puesto: en una casa, los
avisos de la agenda del comicio, lo pendiente de leer y, para quien coteja, las
altas que esperan cotejo; para el personal del servicio, solo sus mensajes sin
leer. La DEMO no envía ninguno por correo electrónico (unitaria
`recordatorios`).

## El precio: por comicio, no por mes

Para el diseño, el precio de la herramienta debería depender de cuánto mejora la
organización que la usa. Como eso no se puede medir en un caso real, lo calcula
con los usuarios, un máximo por usuario y su actividad (Apéndice G):

```text
precio = usuarios · (precio máximo / usuario) · √(publicaciones/usuarios · votos/(usuarios · límite de votos))
```

Sin actividad no hay coste y, con la actividad máxima, se paga el máximo
acordado. La Dirección lo fija, hasta 1.000.000 por participante y comicio y con
cuatro decimales como mucho. Con cero, el servicio es gratuito.

El diseño no precisa cada cuánto se cobra, pero los términos de la fórmula son
los de un comicio. La DEMO la aplica a cada comicio celebrado, y no por meses,
porque una organización delibera cuando tiene algo que decidir. Con una
suscripción, pagaría lo que no usa o convocaría para amortizarla.

El precio se calcula, pero no se cobra. La Dirección ve la fórmula resuelta para
cada comicio, con cuatro decisiones de la DEMO (`factura`).

**Los usuarios son el censo del comicio**, con la cuenta activada o no, sin los
Técnicos ni las identidades olvidadas.

**Ninguno de los dos cocientes pasa de uno**, para que nadie pague más que el
máximo acordado.

**El «límite de votos» es el techo que aplica la sala**, no la ratio que escribe
el Anfitrión. Con pocas contribuciones, el techo recorta una ratio alta, y
dividir entre ella mediría la participación sobre un máximo inalcanzable.

En el «Repertorio de temporada» (tres contribuciones, ratio 20), cada persona
vota una sola vez. Si se midiera sobre la ratio, una asamblea que votara entera
pagaría algo más de una quinta parte de lo debido (√0,05 ≈ 0,22). Cuenta el
techo vigente al abrirse la Votación, aunque un derecho al olvido lo baje
después.

**La factura se cierra el día en que concluye el comicio**, con las cifras y la
tarifa de ese día. Un derecho al olvido posterior descuenta la contribución y
los votos de quien se va, pero no cambia la factura emitida, y otro precio
máximo solo afecta a los comicios abiertos. Por eso la pantalla del servicio
separa lo facturado (los concluidos) de lo estimado (los que están en curso).

## Transparencia y derechos

### Auditoría pública

El censo, las contribuciones, las comparaciones, los referentes y el registro
administrativo se descargan en CSV con su huella SHA-256. La
[guía de auditoría](auditoria.md#2-comprobar-cada-huella) explica con qué orden
se comprueba en cada sistema. Los filtros solo cambian la vista, y la descarga
contiene siempre el documento completo.

El registro administrativo se lee en todo momento, al día. Los demás indican
desde cuándo y hasta cuándo se publican. El censo congelado aparece al abrirse
la Votación, y los otros tres, al concluir el comicio, para que ningún dato
parcial condicione el voto.

Al pie del sello de cada documento, la sala comprueba sus reglas con el archivo
que ofrece descargar. En los cuatro documentos del comicio, la primera regla
exige que ese archivo siga dando la huella con que se publicó o que conste por
qué no.

Bajo el título, la sala resume el veredicto de los publicados con «Los cinco
documentos cuadran» o con cuántas reglas fallan, en cuál y ante quién se
reclama. Si no ha podido rehacer el sorteo, lo advierte en vez de darlos por
buenos (`sello`, `documentos` y la unitaria `transparencia`).

### El libro de Comparaciones se puede rehacer

El libro registra con su hora cada voto y cada emparejamiento, también los que
nadie votó. Su [cabecera](README.md#el-csv-y-su-cabecera) contiene la semilla
del sorteo, la cadencia de los pesos y el techo de votos. Con ella y la lista de
contribuciones, cualquiera repite el reparto según
[El sorteo, paso a paso](README.md#el-sorteo-paso-a-paso), reconstruye la
clasificación y comprueba que nadie pasó del techo (`rehacer` y `techo`).

`herramientas/verificar.mjs` lo hace con los cinco documentos descargados, como
explica [la guía de auditoría](auditoria.md#el-verificador).

### Cada fila del libro encadena las anteriores, y quien vota se lleva el acuse

Cada fila contiene una sal (128 bits al azar), una hoja y un eslabón. La hoja es
el SHA-256 de la sal, la acción y el par. El eslabón es el SHA-256 del eslabón
anterior, la fecha, la hora, el votante y la hoja, y el primero parte de la
huella de la lista congelada (`rehacer`).

Al votar, el dispositivo guarda el eslabón del voto, que es su acuse. Al
concluir el comicio, Transparencia lo busca en el libro publicado y rehace la
cadena (`libro`).

La huella del archivo acredita el libro publicado al cierre, y los acuses
acreditan el que había cuando votó cada persona. Si el servicio reescribiera una
fila, aunque rehiciera los eslabones, el libro ya no contendría el acuse de
quien votó después.

Hasta el cierre, las sales son secretas, para que dos votantes que junten sus
acuses no rehagan por tanteo las filas ajenas de en medio. Como un olvido borra
la sal de las filas que anula y conserva su hoja, la cadena sigue entera y lo
tachado no se deduce de ella (`olvidocasa`).

El eslabón ata además el número del censo de quien votó, así que la fila de otra
persona, puesta a nombre de una identidad olvidada, no cuadra con los acuses de
después ni con los testigos. Una fila anulada solo vale si el registro anota el
olvido de su número, porque, si no, quien quisiera borrar un voto lo daría por
anulado.

### Quien vota guarda también sus justificantes y el testigo del cierre

Cada duelo servido y cada voto emitido dejan en su dispositivo el ID de su fila,
lo que vio en ella y su eslabón. Con ellos, Transparencia comprueba que el libro
le atribuye esas filas, tal como las vio, y ninguna otra desde la primera. Así
se descubriría un voto que no emitió, uno escrito del revés o un duelo sorteado
a su nombre sin enseñárselo.

Si la sesión sigue abierta cuando se cierra la votación, el dispositivo anota
además cuántas filas suma el libro y el eslabón de la última, para probar que
nadie añadió después ninguna, aunque le pusiera una hora anterior (`libro`).
Todo ello se guarda en la pestaña y se descarga desde «Tus comprobantes», en
Comparaciones y, agotados los votos, también en la sala de votación. La guía de
auditoría explica [cómo se comprueban](auditoria.md#tus-comprobantes).

### La semilla se compromete al convocar y se publica al concluir

Cada comicio saca su semilla al nacer (256 bits al azar), y su huella SHA-256
consta en un acta del registro administrativo, la que sigue a la del calendario.
El acta la firma el servicio («Servicio Zovilop»), que sacó la semilla, y no
quien convoca, para que ningún olvido la cambie y el registro siga confirmando
el compromiso. Desde entonces, Transparencia enseña esa huella, y la repite el
calendario que cada cual se lleva a su agenda.

La semilla es secreta hasta que se cierra la votación, porque con ella
cualquiera sabría qué pareja recibiría al pedir un duelo y esperaría a la que
quisiera. Tampoco se sirve antes el par que une en el libro las dos filas de un
duelo, pues quien probara combinaciones sabría quién recibió qué pareja
(`cerrojos`).

Al cierre, la cabecera del libro publica la semilla y cita el acta. Cualquiera
comprueba así que corresponde a esa huella y que reproduce el reparto (`sello` y
`rehacer`).

### El archivo dice lo mismo que la pantalla

Una contribución se lee igual en la sala y en el archivo, porque su texto se
limpia una sola vez, al firmarlo. Se pasa a una línea, los blancos repetidos se
reducen a uno y no se guardan los caracteres de control ni los invisibles, salvo
los que cambian cómo se pinta lo visible, como las uniones de un emoji («👩‍💻»),
que enumera [Fechas, cifras y textos](README.md#fechas-cifras-y-textos).

Así, quien guarda la semilla no puede probar variantes invisibles de una
contribución hasta dar con la huella de la lista que le convenga (`reglas`).

### Ninguna celda se ejecuta en una hoja de cálculo

Lo que una hoja de cálculo podría ejecutar recibe delante un apóstrofo, y así se
lee como texto. Se mira al principio de cada celda y tras cada punto y coma, por
donde suele partirla la hoja configurada en español. Qué signos lo piden y cómo
se recupera lo firmado lo fija
[El CSV y su cabecera](README.md#el-csv-y-su-cabecera) (`nucleo`).

### El registro dice cómo entró cada cuenta

De cada nombre del censo, el registro administrativo contiene el acta del código
que se le emitió y, si activó su cuenta, la de su activación (`altas`). Así, las
actas forman una cadena que empieza en quien despliega la casa. Como las firma
el servicio en nombre de quien actuó, acreditan qué registró el servicio, no qué
suscribió la persona.

Con las actas que había al abrirse la Votación, Participantes rehace el censo y
señala quién sobra o falta. El censo son las cuentas cotejadas a las que alcanza
el ámbito, cada una con su último vínculo. Las actas son las que contó el sello
de la apertura, y la última tiene que ser anterior a ella.

El verificador hace lo mismo, exige además que cada acta la firmara quien podía
y avisa si el sello dejó fuera alguna de antes.

Solo quien firmó el cotejo de una cuenta avala que detrás haya alguien, y si se
lo inventó, ningún documento lo delata.

### El registro administrativo también se encadena

Cada acta contiene, según
[Hojas, lista y cadenas](README.md#hojas-lista-y-cadenas), una sal al azar, una
hoja que la resume y un eslabón que encadena las anteriores, de modo que quien
anote el último puede comprobar después todas ellas. Al abrirse la Votación y al
concluir el comicio, el servicio sella el registro, y la cabecera del libro
repite los dos sellos. Transparencia los compara con el registro de hoy y exige
que cada uno acabe en un acta anterior a su hora y que el del cierre no cuente
menos actas que el de la apertura.

Pero los sellos los guarda el mismo servicio que publica el registro. Si
rehiciera a la vez la cadena y los sellos, no dejaría rastro en ellos. Por eso
el dispositivo de cada cual anota su testigo del registro (cuántas actas suma el
de su comicio y el eslabón de la última) cuando firma un acta y cuando, con su
sesión abierta, se abre o se cierra la Votación (`sello`).

El dispositivo guarda el último testigo de cada comicio y no lo cambia por el de
un registro rehecho. Con él, el Registro administrativo comprueba que el acta de
ese número conserva su eslabón («Igual que lo anotó tu dispositivo»).

Un olvido que tacha un nombre en un acta conserva su hoja y le asigna otra sal.
Así, la cadena sigue entera y la hoja no confirma el nombre a quien lo adivine.

El acta del olvido cita cada una de las que cambió con la huella de cómo queda,
la hoja que resulta de su sal nueva, que no coincidiría si alguien la
reescribiera después. Si otro olvido vuelve a tocarla, cambia también de sal, y
la huella del primero no confirma el nombre que tacha el segundo.

### La participación y la clasificación se pueden comprobar

La cabecera de Referentes publica la participación (truncada, para que el
redondeo no dé por alcanzado un umbral que no se alcanzó), el número del censo
de cada cuenta con voto, el umbral fijado al abrirse la Votación y el veredicto.
Con el libro, en la pantalla y sin recurrir al servicio, Referentes rehace la
participación y la clasificación, y exige que quien votó esté entre esas
cuentas.

Cada voto suma uno a favor a la contribución que gana y uno en contra a la que
pierde. Cada emparejamiento suma una visualización a las dos. Si algo no se
deduce del libro, Referentes indica qué (`documentos`).

### Los documentos admiten consultas

En Comparaciones, al pulsar una contribución se ven sus duelos y su balance, y
al pulsar un votante, sus votos, con un enlace a su fila del censo, que lo
identifica. Al filtrar, cada fila conserva su número.

Como cada tabla lee el mismo archivo que ofrece descargar, quien comprueba en
ella sus votos y anota la huella ha leído ese documento y no otro (`libro` y
`documentos`).

### Comparaciones comprueba las reglas del libro

La sala las mira sobre el archivo descargable, sin el código que las aplica. Son
la del §9.1, que ningún emparejamiento se repita; la de la DEMO, que nadie
juzgue en causa propia (divergencia «propia»), y estas del servicio:

- el techo, un duelo abierto a la vez y la espera de cada voto;
- ningún voto en un duelo al que un olvido ya había quitado una de sus dos
  contribuciones, que tampoco cuenta como abierto;
- las fechas y el censo de cada fila;
- ningún duelo servido a treinta segundos o menos del cierre;
- el orden de las filas, la cadencia, la cadena de eslabones y los dos sellos
  del registro;
- cada fila anulada, con su olvido, y cada olvido, en su sitio del libro.

El techo y las fechas figuran en la cabecera del libro, y el umbral y las
cuentas con voto, en la de Referentes. El verificador comprueba que sean los del
registro y que cada acta la firmara quien podía y a tiempo. También comprueba
que cada contribución sea de una cuenta activada del censo y no pase de su
máximo, y que ningún texto lleve nada invisible. Solo él mira que cada par salga
de su duelo, que ninguna sal se repita y que las cabeceras no digan nada de más.

Comparaciones comprueba también, esta vez con el código del servicio (unitaria
`transparencia`), que la semilla sea la que se comprometió al convocar y que
cada emparejamiento se derive de ella. De los votos que anuló un olvido, prueba
los dos sentidos. Si son demasiados para una pantalla, avisa de que no ha podido
rehacer el sorteo, y lo intenta entonces el verificador, que llega más lejos.

A quien votó en el dispositivo con que la abre, la sala le indica además si el
libro cuadra con su acuse, sus justificantes y su testigo del cierre (`libro`).

### Cada acta registra un cambio

Guardar sin modificar nada no deja acta. La de la configuración indica qué cifra
cambió y cómo («umbral de participación del 60 % al 55 %»). Cada comicio declara
además las tres con que nace («20 votos por participante, un máximo de 500
caracteres y un umbral de participación del 60 %»), y así el registro recoge
siempre las que rigen (`actas`).

### Compromiso de congelación

Al abrirse la Votación, se publica la lista congelada, solo con sus hojas, junto
a su huella. El texto y la sal de cada contribución se publican al concluir el
comicio. Como cada hoja es el SHA-256 del texto, de la sal y del nombre de quien
firma, desde la apertura ni un texto ni su firma cambian sin que se note.

La sal (32 dígitos hexadecimales al azar) la genera el dispositivo de quien
firma, no el servicio, que podría escogerla a su conveniencia. En esta DEMO, ese
dispositivo es
[la misma página que hace de servicio](README.md#lo-que-le-falta-para-un-comicio-real).
Con lo publicado al cierre, cualquiera rehace las hojas y la lista (`documentos`
y `libro`).

Quien firma guarda en su dispositivo la hoja de su contribución, con su sal y su
texto. Transparencia comprueba que figura en la lista congelada mientras se vota
y, al concluir el comicio, en Contribuciones.

Sin las sales, las hojas no revelan nada a nadie más. Por eso, con la lista sola
no se distingue un texto tachado por un olvido de uno cambiado, pero su autor sí
puede.

De la huella y la semilla sale el barajado que asigna a cada contribución su
número público. Ese número no depende del orden de llegada ni del alfabeto, y
nadie puede deshacer el barajado mientras la semilla sea secreta.

Antes de la congelación, la huella y los números cambian con cada firma, edición
o retirada. No se sirven, ni siquiera a cada autor el número de su contribución,
porque revelarían quién anda por la sala. Con ellos, además, quien firmara el
último retocaría su texto hasta dar con el número que quisiera.

Queda un resquicio, pues el operador del servicio conoce la semilla y, con la
ayuda del último firmante, escogería el número de esa contribución y el flujo
del sorteo. Con la de quien haga el último cotejo, escogería además qué flujo
recibe cada votante, porque los números del censo salen de barajarlo con su
propia huella, y basta otro vínculo para cambiarla. Solo lo evitaría
[un azar que nadie conociera](README.md#lo-que-le-falta-para-un-comicio-real) al
congelarse la lista.

### Los compromisos del calendario no cambian

El servicio, y no la pantalla del Anfitrión, garantiza que lo fijado no cambie.
Al abrirse la Publicación, se fijan el enunciado, el ámbito y la extensión de
las contribuciones; al abrirse la Votación, la ratio de votos y el umbral.

El servicio guarda entonces esas dos cifras, que repiten los documentos
sellados. De ellas, y no de la configuración, se derivan el techo y el
veredicto. Una configuración fuera de su marco no se guarda (`reglas`, `techo` y
`marco`).

### Olvido programado

Desde el cierre de la votación, los documentos de un comicio se publican durante
180 días naturales. Después no se borra nada, pero dejan de estar expuestos,
para que nadie cargue indefinidamente con lo que opinó.

Es una garantía del decálogo del diseño (Apéndices E.3 y E.4), que no le pone
plazo. Los 180 días los fija la DEMO, iguales en todas las casas, sin que nadie
los configure (`caducidad`).

### Derecho al olvido

Quien lo ejerce anula sus votos y retira su contribución (`olvidocasa`), y solo
quedan las constancias anónimas imprescindibles para auditar. Su nombre se borra
del censo, de las actas, de las excepciones de un ámbito y de los textos ajenos
(contribuciones, mensajes, avisos y borradores de la pestaña). También se borra
del nombre de la casa, de los vínculos y del nombre y el enunciado de sus
comicios.

A nadie se le borra lo que no pidió borrar. Los mensajes y los avisos de quien
se va se quedan en los buzones y en el tablón de los demás, firmados por
«Identidad olvidada». Lo que otros le escribieron sigue entre lo enviado por
cada persona, sin su nombre.

A quien tiene un rol de confianza se le releva antes, y su perfil indica quién
puede hacerlo. Lo que un Técnico firmó en otras casas sigue a su nombre, como
constancia de quién las atendió.

Quien se va no renumera a los demás, porque los números de personas y
contribuciones se fijan al abrirse la Votación. Los suyos se quedan en su sitio,
sin nombre ni texto.

Las contribuciones a las que afecta un olvido conservan su hoja, así que la
lista congelada se sigue comprobando entera. En cambio, pierden la sal con que
se firmaron, y sin ella la hoja no confirma nada a quien adivine el texto o el
nombre tachado:

- **La de quien se fue** se retira sin recibir otra sal, y ningún olvido la cita
  desde entonces.
- **Las que citaban su nombre** reciben otra sal, si ya tenían número. El acta
  del olvido cita cada una con la huella de cómo queda, la hoja que resulta de
  esa sal, y así quien la firmó confirma con
  [sus comprobantes](auditoria.md#tus-comprobantes) que solo cambió el nombre.

Ninguno de los dos cambios vale si el registro no anota el olvido que lo
explica.

Transparencia conserva las huellas publicadas, enseña al lado la del documento
vigente y explica la diferencia, para distinguir el ejercicio de un derecho de
una manipulación. Solo atribuye el cambio a un olvido si el registro anota
alguno desde que se publicó el documento y este muestra su rastro (filas
anuladas, nombres tachados o una contribución retirada).

Referentes es la excepción, pues publica solo el primer cuarto de la
clasificación, y un olvido puede cambiarle las cifras sin dejarle ese rastro.
Por eso le basta con que quien se fue figurara en el censo del comicio (`sello`
y la unitaria `transparencia`).

Con las huellas publicadas, quien pruebe un nombre donde el documento no tenía
sal, como en el censo, en Referentes o en la cabecera del libro, puede confirmar
que es el que falta. En el censo, lo revelan también sus números, que resultan
de barajar los nombres. Un servicio real añadiría una sal a cada documento y a
ese barajado.

El rastro de un olvido descarta una manipulación que no se disfrace de olvido,
pero no una que lo imite: sin el documento de entonces, no se sabe qué más
cambió. Un cambio de nombre no deja esa duda. Con los nombres de entonces, y sin
las líneas que lo anotan, el libro tiene que reproducir la huella publicada.

Si nada explica el cambio, Transparencia y el propio archivo lo declaran. Un
olvido tampoco explica que los números del censo no vayan de uno en uno, pues no
mueve ninguno.

Tras un olvido posterior al cierre, Referentes enseña, junto a los de hoy, los
que se publicaron al concluir el comicio, con sus votos de entonces. El cierre
los guarda sin sus textos, que se leen tachados de la lista.

El olvido sigue además tres reglas:

- **El nombre se tacha como palabra entera**, tal como figura en la cuenta o, si
  lleva apellido, también con otras mayúsculas, tildes o espacios. Si se va una
  Ana, «Anabel» no se toca, y la Ana María de cualquier censo del servicio sigue
  entera, porque los nombres del censo están amparados. Uno compuesto que no
  figura en ninguno (citado en una contribución o en un mensaje) pierde la parte
  que coincide, y un apodo no se tacha.

  Si dos vínculos, comicios o casas quedaran escritos igual, el que cambia
  recibe un número («Equipo de Identidad olvidada (2)»), que solo recogen las
  actas de después (`reglas` y `olvidocasa`).
- **La anulación anota la fila estable del censo, la que el barajado no mueve,
  y no el nombre.** De lo contrario, dos «Identidad olvidada» se confundirían, y
  una contribución de un documento sellado podría cambiar de autor.
- **El voto deja de contar, pero se puede deducir.** Como el sorteo es repetible
  a propósito, rehacerlo con la semilla publicada devuelve el duelo de cada fila
  anulada, y casi siempre solo un sentido del voto reproduce el resto del libro.
  Si se compara el censo de entonces con el de hoy, se deduce también quién se
  fue. `rehacer` ejecuta ese ataque, que no tiene arreglo mientras el sorteo sea
  repetible. Tampoco lo evita guardar la semilla hasta el cierre, porque un
  olvido posterior encuentra el libro ya publicado con ella.

## La interfaz

La interfaz imita lo que publica, un registro con actas, censo y huellas, y no
un panel de control.

- **Materia.** Es la del papel y la tinta, con fondo cálido, hojas algo más
  blancas para lo que se apoya en él (un aviso, un campo, la papeleta de un
  duelo) y tinta negra azulada. El tema oscuro la invierte.
- **Forma.** Es la de un impreso, con filetes en lugar de cajas. Un filete de
  tinta abre la página, cada sección y cada tabla; uno fino separa las filas, y
  uno doble rodea la huella de cada documento público, como un sello de
  registro. Las esquinas son casi rectas en lo que rotula o se elige, y redondas
  en las personas, lo que se desliza con el dedo y los puntos de una secuencia.
- **Color.** El acento azul marca, sobre todo, lo que firma (la barra que
  confirma un voto o una contribución), lo que está en curso (como el acto
  pendiente) y lo propio. También señala lo nuevo, lo encendido, un número que
  se pulsa, «Por qué» y el anillo del foco. Lo elegido se recuadra en tinta. El
  gris distingue lo secundario; la sombra, lo que flota, y el rojo, el error y
  el acto que rechaza o borra.
- **Orden.** Cada pantalla se lee por secciones, con un epígrafe («Calendario»,
  «En este comicio», «Documentos públicos») y filas de la misma forma, con
  icono, título, cifra o estado («2 por cotejar») y una frase. La caja se
  reserva para el acto pendiente («Ahora») y los avisos. Una sala cerrada
  explica qué pasa, hasta cuándo y qué hacer mientras tanto.
- **Sin repeticiones.** La fase se anuncia una vez, en el calendario, y el plazo
  del acto, en «Ahora» (`fase`). Cada acto se llama igual en todas partes y en
  cualquier rol («Escribir mi contribución», «Seguir votando», «Cotejar las
  altas»).
- **Sobriedad.** De los datos de una tabla solo destacan las filas de quien
  mira, con un tinte, y las cifras que se comparan se alinean a la derecha. La
  explicación de una lista se lee al pie, bajo «Cómo se hace», y la de un
  control, debajo de él o plegada tras «Por qué». Las opciones excluyentes se
  eligen en radios, y las que se suman, en filtros.
- **Búsquedas.** Sin resultados, el buscador repite qué se buscó y dónde («no
  sale en el censo»). Si los hay en otra parte (otro grupo del directorio, el
  otro buzón, la lista sin su filtro), indica cuántos y lleva allí. En
  Contribuciones, donde la firma es un número, a quien busca un nombre lo remite
  a Participantes (`busqueda`).
- **Letra.** Los títulos y la contribución que se escribe o se juzga usan una
  letra con remate, y la firma, cursiva. Lo que se copia tal cual se compone en
  monoespaciada, y lo que se compara, con cifras tabulares.

  La letra de lo que se pulsa mide 14 px como poco, salvo en el pie de página y
  en los atajos de la DEMO. La de 12 px se reserva para los rótulos y los datos
  que no hace falta leer para actuar, como las fichas de un número o lo que en
  el teléfono acompaña a un icono. Ninguna frase se escribe en ella, salvo las
  citas, el pie de página y las notas de la DEMO, en su color (`legible`).
- **El rol, a la vista.** La barra superior muestra el rol junto a las
  iniciales, porque cada acto se firma con él, y en la DEMO se cambia a menudo.
  Si en un teléfono estrecho no cabe, lo indican el menú de la cuenta y el
  nombre de su botón. En el teléfono y la tableta, los destinos del rol ocupan
  una barra al pie (`ajustes`).
- **Tacto.** Con el dedo, lo que se pulsa responde en al menos 44 × 44 px
  alrededor de su centro (2.5.5 de las Pautas de Accesibilidad para el Contenido
  Web, WCAG), salvo los enlaces dentro de una frase. Dos toques seguidos no
  amplían la página (`dedo`).
- **Teclado.** Sirve a la participación accesible que pide el decálogo del
  diseño (Apéndice E.2). El foco se ve (WCAG 2.4.7), sigue el orden de lectura
  (2.4.3 y 1.3.2) y no queda atrapado (2.1.2). El primer Tab lleva a «Saltar al
  contenido», y al cambiar de pantalla, el foco pasa al título (`orden`,
  `accesible` y `desplazamiento`).

  La barra de confirmación se maneja con las flechas. La lista de atajos se abre
  con «?», y en ella se pueden desactivar los de una tecla (WCAG 2.1.4).
- **Movimiento.** Lo que se pulsa o se escribe cambia al pasar el ratón o al
  apretarlo con el dedo. Las transiciones usan tres duraciones y una sola curva,
  y, con movimiento reducido, no hay animaciones (`encima`, `paso` y `legible`).
- **Accesibilidad.** El objetivo es el nivel AA de WCAG 2.2. El contraste se
  mide en las pantallas de los cinco roles y en los dos temas. Con más
  contraste, el texto supera 7:1 (WCAG 1.4.6), y con colores forzados, los
  controles siguen a la vista. Junto a un botón desactivado por campos
  incompletos, un renglón enumera cuáles faltan y lleva a ellos. Un lector de
  pantalla anuncia cuál es cada tabla y de quién es cada fila, y los documentos
  se imprimen enteros (`accesible`, `legible` y `documentos`).
- **Preferencias.** El perfil guarda en el dispositivo el tema, el tamaño de la
  letra y el corrector, como pide el Apéndice F.7, y también los atajos de una
  tecla. Con la letra muy grande o el texto más espaciado (WCAG 1.4.12), nada se
  sale de la pantalla desde 320 px de ancho, y una tabla que no cabe pasa a
  fichas (`ajustes`).
