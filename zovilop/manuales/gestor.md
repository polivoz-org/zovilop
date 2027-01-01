# Manual del Gestor

Tu trabajo no lo puede hacer una máquina. El servicio sortea parejas, cuenta
votos y abre y cierra salas, pero no puede comprobar que una persona es quien
dice ser, y eso lo haces tú. Del censo depende todo, y si está mal, ningún
algoritmo lo arregla después.

Tres palabras aparecen en cada página, y las demás las explica el
[vocabulario](README.md#vocabulario). Un **comicio** es una votación entera, del
registro a los resultados, con sus fechas y sus votantes.

Tu **casa** es la organización que lo celebra, y puede tener varios a la vez,
cada uno por su cuenta. El **censo** es la lista de las cuentas cotejadas a las
que alcanza uno de ellos, y la construyes tú.

---

## 1. Dónde encajas

Entrar en un comicio tiene tres pasos, y tú eres el segundo:

1. **La clave de alta** indica que quien se apunta la recibió de la casa, como
   explica la [sección 4](#4-la-clave-de-alta).
2. **Tu cotejo** prueba que es quien dice ser. Miras a la persona, o su
   documento, y emites un código personal.
3. **Su código, introducido por ella**, prueba que la cuenta es suya.

Tu paso impide el fraude que ninguna clave evita, el de alguien de dentro que,
con la clave legítima, se inventa una identidad o varias. También puede cotejar
el Anfitrión, para que una casa sin Gestor no se quede sin altas, pero lo normal
es que lo hagas tú.

---

## 2. Tus tres actos

<!-- también: aprobar o rechazar un alta, contraseña, DNI, verificar -->

Emites códigos, cotejas vínculos y declinas altas. Los tres actos constan
firmados con tu nombre en el registro administrativo, que toda la casa lee.
Después, nadie puede cambiar esas actas, ni las anteriores, sin que lo notes,
pues lo comprueba la pestaña Registro administrativo de la sala de Transparencia
(«Igual que lo anotó tu dispositivo»).

**Por qué.** Tras cada acto, tu dispositivo anota tu testigo del registro, con
cuántas actas suma y el eslabón de la última, una huella que depende de todas
las anteriores. Aunque alguien rehiciera la cadena entera, ese eslabón ya no
cuadraría.

### Emitir el código

En la sala de Verificación, en el menú, cotejas la identidad de cada alta, en
persona o con un documento delante, y en su fila pulsas «Emitir código» y
confirmas. Obtienes así un código personal de seis cifras, que entregas en mano,
aunque en la DEMO su titular lo lee en su Inicio.

La cola empieza por las altas sin cotejar. Delante van las que entrarían en el
primer censo que se fije y, a igual plazo, las que llevan más tiempo esperando.
Para encontrar a quien tienes delante, busca por su nombre o su vínculo.

**El código es secreto.** Lo ven su titular y quienes cotejan en esa casa con su
propia cuenta activada (tú, los demás Gestores y tu Anfitrión). El del Anfitrión
fundacional lo ve también quien se lo emitió desde el servicio.

Fuera de ellos, no lo ven los Gestores de otras casas, el resto del censo ni la
Dirección del servicio, que en la pantalla de acceso es el Propietario. Solo se
publica el acto («Emite código personal para Fulana de Tal»), con tu
firma y la fecha.

**Reemitir** está previsto para quien pierde su código antes de activar su
cuenta, y el nuevo anula el anterior, que quizá vio otra persona. Una cuenta ya
activada, en cambio, no lo admite, porque quedaría sin activar a mitad de
comicio, tal vez después de votar.

**Un código admite cinco intentos**, porque seis cifras se pueden adivinar
probando. Al quinto fallo, se anula y el alta vuelve a tu cola, así que cotejas
otra vez y entregas un código nuevo. Por lo demás, no caduca, y vale hasta que
se usa, se reemite o agota sus intentos.

### Cotejar el vínculo

El vínculo (la sección, el departamento o el equipo) decide en qué comicios
entra cada cual. Por eso no basta con lo declarado en el alta, pues quien lo
cambiara la víspera entraría en el censo de un comicio restringido.

Hasta que lo cotejas, es solo su palabra. Al emitir el código, se coteja
también, así que, si no es el suyo, corrígelo antes con «Cotejar», en su fila.
Si solo cotejas el vínculo, la cuenta sigue en la cola y no figura en ningún
censo hasta que emites el código.

Un vínculo se escribe como se quiera, en 40 caracteres como mucho. Solo tiene
tres salvedades, para que el acta de un ámbito que lo nombre no se pueda leer de
dos maneras:

- no se llama «Toda la organización», con las mayúsculas y las tildes que sean;
- no contiene una coma seguida de espacio, que en el acta separa dos vínculos;
- no contiene las marcas de las excepciones, `· dentro pese al ámbito:` y
  `· fuera pese al ámbito:`.

El servicio no admite un vínculo así, ni al darse de alta ni al cotejarlo.

Si lo que escribes solo se distingue de un vínculo de la casa por las
mayúsculas, las tildes o los blancos, se coteja el de la casa, y el aviso
anuncia «cotejado como lo escribe la casa». Como los vínculos se comparan letra
a letra, con otra grafía esa persona quedaría fuera de los ámbitos que lo
nombran.

Un vínculo ya cotejado se corrige con «Corregir», en su fila, y el cambio consta
como corrección, con el valor anterior y el nuevo.

### Declinar un alta

Una cuenta sin cotejar no entra en el censo, ni publica, ni vota, así que
declinar un alta no protege de nada. En cambio, ordena la cola, porque separa
las que nadie ha mirado de las que se miraron y no cuadraban. Aunque alguien se
invente veinte, la cola sigue mostrando cuáles quedan por mirar.

Declinar exige un motivo, de 60 caracteres como mucho, porque es una afirmación
pública sobre una persona. El acta cita su nombre y tu motivo, toda la casa la
lee en el registro administrativo y el olvido programado no la alcanza.

La persona afectada también lee el motivo, con tu nombre, en su Inicio y en su
perfil, así que escríbelo pensando en ella. Su alta vuelve con «Devolver a la
cola», otro acto firmado que no borra el primero.

Solo se declinan las altas de la cola. Una ya cotejada no se deshace, tampoco si
la cotejaste tú, porque las actas no se retiran. Una cuenta activada solo la
borra su titular, con el derecho al olvido.

Tampoco se declina la de quien tiene un cargo, como otro Gestor que agotó los
intentos de su código, y su fila no ofrece «Declinar». Como un cargo pide una
cuenta cotejada, emítele otro código, o pide al Anfitrión que lo devuelva a
Participante.

Si un cotejo fue un error (era otra persona, o se descubre después una
suplantación), díselo al Anfitrión. Con una excepción al ámbito, puede dejar a
esa persona fuera de cada comicio que aún no haya abierto su Publicación, uno a
uno.

En los demás, sigue en el censo, con su voto, y su cuenta sigue leyendo los
documentos de la casa. Tu cotejo conserva tu firma en el registro, y la
excepción, la del Anfitrión.

---

## 3. Tu plazo: hasta que cada comicio fija su censo

Al abrirse su Votación, cada comicio fija su censo y lo sella con una huella.
Las cuentas que cotejes después entran en el censo de los demás comicios de tu
casa que aún no lo hayan fijado, si su ámbito las alcanza.

El vínculo de quien ya figura en un censo publicado sí se corrige, porque ese
censo guarda el que tenía al fijarse, y su documento no cambia. Donde el censo
aún no se ha fijado, en cambio, cuenta el nuevo.

Si el vínculo nuevo saca del ámbito de un comicio a quien ya firmó en él, la
corrección no se admite, porque su contribución quedaría en la lista sin su fila
en el censo. Antes, por tanto, tiene que retirarla.

La corrección se firma al pulsar, sin pedirte confirmación. Un aviso indica en
qué censos entra la persona y de cuáles sale, o que no cambia ninguno.

| Fase | Tu trabajo |
|---|---|
| **Registro** | Repartes la clave y cotejas sobre la marcha las altas que llegan. |
| **Verificación** | Ya no se crean cuentas por este comicio, y cotejas las que llegaron. |
| **Publicación** | Sigues cotejando para este comicio y firmas tu contribución. |
| **Votación** | Su censo ya está fijado, y lo que cotejes es para otros comicios. |
| **Clasificación** | Lees los resultados, como todos. |

**En una casa con varios comicios, cada uno fija su censo a su hora, y el de
uno no cierra el de otro.** Si la asamblea ya vota y la comisión sigue en
Publicación, lo que cotejes hoy entra en la comisión, si su ámbito lo alcanza, y
no en la asamblea.

---

## 4. La clave de alta

La clave aparece en tu Inicio mientras algún comicio de la casa está en
Registro, que es cuando sirve. Como la cuenta es de la casa, se puede crear en
el Registro de cualquiera de sus comicios.

No es un secreto, porque se reparte a quien entra. Pero sin ella no nace ninguna
cuenta, y así nadie de fuera puede llenar tu cola de altas inventadas. En la
DEMO, la pantalla de acceso la enseña a quien se da de alta.

El alfabeto de la clave no contiene caracteres que se confundan (0 y O; 1, I y
L), para poder dictarla en voz alta. Solo la renueva el Anfitrión, y tu Inicio
te lo avisa, porque la que repartías ya no sirve.

Hasta que se cierra el Registro del comicio de tu sesión, «Copiar la
convocatoria», junto a la clave, te ofrece el texto entero para difundirlo por
correo electrónico o en un grupo. Explica qué se plantea, a quién concierne, las
fechas de cada fase y los tres pasos para entrar, con la clave y el plazo del
cotejo (hasta que la Votación fija el censo).

Si ningún comicio de la casa está en Registro, no ves ni la clave ni ese botón,
y la convocatoria la copia tu Anfitrión, desde su configuración.

---

## 5. También participas

Como cualquiera, firmas tu contribución y votas, y tu voto pesa lo mismo.
«Cambiar al modo participación», en tu Inicio, te lleva al Inicio de quien
participa, y «Volver al modo Gestor» te devuelve. Con varios comicios en la
casa, «Comicios de la casa» indica en cuáles de los otros te quedan votos o un
borrador sin firmar.

Las reglas son las de todos, incluidas las dos esperas. La sala de votación
tarda treinta segundos en admitir tu voto desde que te sirve el duelo, y la de
publicación, cinco minutos en dejarte firmar desde que entras.

«Añadir a mi calendario», en Inicio, lleva los plazos a tu agenda con lo tuyo en
cada fase. También te avisa al abrirse el Registro, cuando empiezan a llegar las
altas, y la víspera de que la Votación fije el censo, para que cotejes las que
queden.

En la sala de votación, juzgarás contribuciones de gente que cotejaste. No se te
pide neutralidad, sino que tus juicios sean públicos, como los de todos.

---

## 6. Acompañar

Eres la primera persona con la que trata quien se incorpora, y puedes
escribirle antes de que active su cuenta:

- para quedar con ella y entregarle el código;
- para recordarle que lo introduce su titular;
- para contarle por qué declinaste su alta, o que hasta el cotejo no figura en
  ningún censo.

«Escribir», en su fila de la cola, abre el redactor. El grupo de Participantes
del directorio te enumera también las altas sin activar, cada una con su chapa
(su etiqueta de estado).

---

## 7. Tu correspondencia

**Comunicación**, en el menú, tiene tres vistas:

- el **Buzón**, con los mensajes que recibes y envías;
- el **Directorio**, con tu casa por grupos y el servicio, sus Técnicos y la
  Dirección;
- los **Avisos de la casa**, los mensajes del Anfitrión a todos a la vez.

«Escribir», en cada persona del directorio, y «Responder», en cada mensaje
recibido, abren el redactor. «Ver la conversación», en un mensaje con otros de
la misma persona, junta los recibidos y los enviados, de lo más antiguo a lo más
reciente. El buzón es de tu casa, y el mismo para todos sus comicios.

**Un mensaje es de dos.** Lo leéis tú y quien lo recibe, y nadie más, ni el
Anfitrión, ni el Técnico de visita, ni la Dirección. No se publica, va firmado
con tu nombre y tiene 500 caracteres como mucho. En uso real, podría leerlo
también el operador del servicio.

**Lo que te escriben.** Tu grupo del directorio dice «Cotejo de cuentas y dudas
de la casa». Como una cuenta sin cotejo solo puede escribir a quien coteja y al
servicio, y contestar a quien le escriba, a menudo el primer mensaje es el tuyo,
como explica la [sección 6](#6-acompañar).

**Las quejas.** Las que alguien tenga de ti las recibe el Anfitrión, y no las
lees. Las tuyas sobre él van a los Técnicos, y sobre un Técnico, a la Dirección.
«A quién acudir», en el Centro de ayuda, te da el botón de cada uno.

**Mientras un comicio de la casa se publica o se vota**, el servicio te pide que
no cuentes a los Participantes qué contribución firmaste ni les pidas el voto, y
el redactor te lo recuerda.

**Lo que dejas a medias** se guarda como borrador de esa conversación mientras
dura la sesión, y su fila del directorio lo señala. Si ya no puedes escribir a
esa persona, la pantalla te enseña lo escrito. Cerrar la sesión lo descarta,
pero antes te avisa.

**La mensajería no se apaga.** Es el canal de contacto y de denuncia de la
casa, y no la cierra ningún ajuste.

---

## 8. Si ves un aviso de soporte técnico

Mientras alguien del servicio está conectado a tu organización, Inicio lo avisa,
con su nombre y su motivo. El Técnico entra sin pedir permiso, para que nadie
pueda dejar a la casa sin ayuda, pero, a cambio, la visita se ve mientras ocurre
y se firma en el registro administrativo. Al terminar, tu Inicio resume qué
firmó.

**Lo que alcanza.** Los documentos públicos, el registro administrativo, los
avisos de la casa y nombrar otro Anfitrión, que releva al que haya.

**Lo que no alcanza.** Las contribuciones sin publicar, los votos en curso, la
correspondencia de nadie y la configuración del comicio. Tampoco emite códigos
ni ve los que has emitido, ni coteja vínculos ni declina altas, porque el cotejo
corresponde a la casa.

**Si una visita no te cuadra**, escribe a la Dirección, que nombra a los
Técnicos, desde el enlace del aviso y con el acta de la visita como prueba.

---

## 9. Lo que no puedes hacer, y por qué

Todo esto lo comprueba el servicio, no solo la pantalla.

- **Cotejar tu propia cuenta.** Tampoco puedes emitirte tu código, cotejar tu
  vínculo ni declinar tu alta, así que pídeselo a otro Gestor o a tu Anfitrión.
- **Cotejar sin haber activado tu cuenta.** Hasta que introduces tu código, no
  consta que la cuenta sea tuya, y no avalas la de nadie.
- **Dejar sin activar una cuenta activada.** Reemitirle el código la devolvería
  al paso anterior.
- **Tocar un censo publicado.** No declinas el alta de quien figura en él ni la
  devuelves a la cola, porque la huella publicada es un compromiso. Corregir su
  vínculo, en cambio, no lo toca, pues el censo guarda el que tenía.
- **Nombrar a nadie.** Los nombramientos de tu casa los firma el Anfitrión, y el
  suyo, un Técnico, aunque la Dirección puede firmarlos todos, como reserva.
- **Configurar el comicio.** El enunciado, el calendario, la ratio de votos, la
  extensión, el umbral de participación y el ámbito son del Anfitrión. El
  calendario del primer comicio de la casa lo fija quien la despliega.
- **Ver los códigos de otras casas.** Cotejas en tu organización, no en el
  servicio entero.
- **Ejercer el derecho al olvido mientras seas Gestor.** Antes tiene que
  relevarte tu Anfitrión o la Dirección, para que la casa no pierda a un
  responsable sin que nadie lo decida. Después, lo que firmaste como Gestor se
  queda en el registro, a nombre de «Identidad olvidada».

---

## 10. Cuando algo va mal

- **Alguien dice que perdió su código.** Si aún no ha activado su cuenta,
  reemítelo, y si la activó, ya está dentro.
- **Un alta vuelve a la cola con el código anulado.** Agotó sus cinco intentos,
  así que coteja otra vez y entrega otro. Si ya figuraba en el censo de un
  comicio en Votación, sigue en él y, con el código nuevo, vota hasta su cierre.
  Tu Inicio te lo recuerda en ese comicio, no en los demás de la casa.
- **Cotejaste mal un vínculo.** Corrígelo. Si esa persona ya figura en un censo
  publicado, ese documento conserva el que tenía, y el nuevo vale para los
  comicios que aún no han fijado el suyo.
- **Declinaste un alta y era buena.** Devuélvela a la cola.
- **Una fila de la cola pide «Coteja antes su vínculo».** El vínculo declarado
  pasa ahora de 40 caracteres, porque nombraba a alguien que ejerció el derecho
  al olvido, e «Identidad olvidada» ocupa más que su nombre. Corrígelo con
  «Cotejar» y emite después el código.
- **Un comicio fijó su censo y quedaban cuentas sin cotejar.** En ese comicio,
  se quedan fuera. Cotéjalas, y entrarán en el censo de los comicios de tu casa
  que las alcancen y aún no lo hayan fijado. Para que no se repita, pide a tu
  Anfitrión más Gestores.
- **Sospechas de una serie de altas.** No las cotejes, declina con motivo las
  que hayas mirado y no cuadren, y escribe a tu Anfitrión.
- **Alguien se queja de una contribución que insulta o expone a otra persona.**
  Contéstale, aunque no puedas retirarla. En la DEMO, nadie retira la de otra
  persona, tampoco tu Anfitrión, y sigue en la lista como las demás. Un servicio
  real tendría que poder apartarla, con constancia en el registro
  administrativo, como explica
  [Lo que le falta para un comicio real](../README.md#lo-que-le-falta-para-un-comicio-real).
- **Tu Anfitrión actúa mal.** Si cabe entenderse, háblalo antes con él. Si no,
  escribe a los Técnicos, que entran sin su permiso y pueden nombrar a otro, o a
  la Dirección, que los nombra, si el problema es uno de ellos. Esos mensajes no
  los lee tu Anfitrión.

---

## 11. Qué es regla y qué es escenario

Las secciones de este manual cuentan la regla, que comprueba el servicio. Estas
son las concesiones de la DEMO:

- **El código lo lee su titular al entrar, en Inicio.** En uso real, se entrega
  en mano.
- **La clave de alta se enseña en pantalla.** En uso real, la repartes tú.
- **El escenario no empieza vacío.** Trae cuentas ya cotejadas y algunos
  mensajes, que llegan leídos, como la pregunta de un socio del Ateneo por la
  clave de alta y tu respuesta. Si entras como Participante en el Registro y
  creas tu cuenta, nace pendiente y en la cola, y la cotejas tú, como Gestor.
- **Puedes mover el día** con la chapa DEMO (la etiqueta que enseña el día) y
  ver cómo vence tu plazo. Aun así, volver atrás no deshace lo hecho.
- **Lo que haces se guarda en la pestaña.** Al cerrarla, se pierde, salvo que
  guardes antes la sesión en un fichero, desde la pantalla de acceso. Reiniciar
  la DEMO devuelve el escenario de partida.

---

Zovilop es una DEMO de [Polivoz](https://doi.org/10.5281/zenodo.18703650), su
diseño de origen (CC0), del que se aparta en algunos puntos.

El servicio aplica las reglas de este manual, y las comprobaciones de
[la carpeta `pruebas/`](../pruebas/) vigilan que las cumpla.
