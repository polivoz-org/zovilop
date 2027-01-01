# Seguridad

Zovilop es una DEMO con datos ficticios, sin cuentas reales que proteger. Como
no tiene servidor, el estado se guarda en la pestaña y las reglas se ejecutan en
el navegador de quien la visita, que puede saltárselas con sus herramientas. Un
servicio real necesitaría un servidor que las aplicara, y lo demás que reúne
[Lo que le falta para un comicio real](zovilop/README.md#lo-que-le-falta-para-un-comicio-real).

Sin personal dedicado, no hay canal de avisos ni habrá arreglos, tampoco en las
dependencias, de modo que este documento se dirige a quien continúe el código o
audite un comicio. En una copia, `npm audit --omit=dev` busca los avisos de
seguridad de lo que llega al navegador. El
[vocabulario de los manuales](zovilop/manuales/README.md#vocabulario) define las
palabras con sentido propio, como cotejar, acuse, eslabón o semilla.

## Quién podría alterar qué, y qué lo delata

| Quién | Qué podría hacer | Qué lo delata |
|---|---|---|
| El operador del servicio | Cambiar un voto, una contribución o un acta después de publicarlos | Las huellas que alguien anotó al publicarse, las cadenas del libro y del registro y las pruebas que conserva el dispositivo de cada cual, descritas en [Tus comprobantes](zovilop/auditoria.md#tus-comprobantes) |
| El operador del servicio | Añadir a alguien al censo, o quitarlo, sin escribir sus actas | El verificador, que compara el censo con el registro administrativo, donde constan el alta y el cotejo de cada cuenta, la emisión de su código y el ámbito de cada comicio |
| El operador del servicio | Escribir un acta imposible, como el cotejo de quien no coteja, un cargo que nadie podía dar o un ámbito cambiado con la sala de publicación abierta | El verificador, que recorre el registro en su orden y comprueba qué podía firmar cada cual en cada acta |
| El operador del servicio | Escoger la semilla del sorteo después de ver la lista | Su compromiso, que el registro administrativo anota antes de que haya lista o votos. Lo contiene también el calendario que cada cual se lleva a su agenda |
| Quien vota | Repetir un duelo, juzgar su propia contribución o pasar del techo | La sala de Transparencia y el verificador, que comprueban esas reglas con el libro publicado |
| Quien quiera borrar un voto o reescribir un acta | Hacerlo pasar por un derecho al olvido que nadie ejerció | El registro, porque todo olvido de verdad deja en él su acta, con la última fila del libro y la huella de lo que tachó |
| Quien quiera borrar el voto de otra persona | Aprovechar un olvido de verdad, y poner la fila de ese voto a nombre de quien se fue | Los acuses y los testigos, porque el eslabón de cada fila ata el número del censo de quien votó |

Como aquí quien prueba la DEMO controla también el servicio, solo vale lo que se
comprueba fuera de la DEMO, con `zovilop/herramientas/verificar.mjs` y los
documentos descargados, como explica
[la guía de auditoría](zovilop/auditoria.md).

## Lo que nada delata

Las alteraciones de la tabla dejan rastro. Las de esta lista, no. Cada entrada
enlaza entre paréntesis el pasaje que la explica:

- **La página que cada cual abre.** Como es a la vez el servicio y el
  dispositivo de quien firma y vota, saca la sal de cada contribución y guarda
  los acuses y los testigos. Quien la sirviera cambiada podría escoger las sales
  y, con ellas, el reparto; guardar comprobantes falsos, o dar a descargar un
  verificador que lo aprobara todo
  ([Lo que le falta para un comicio real](zovilop/README.md#lo-que-le-falta-para-un-comicio-real)).
- **Una persona inventada, o que no sabe que tiene cuenta.** Quien coteja (un
  Gestor, el Anfitrión o, al desplegar la casa, el personal del servicio) podría
  cotejar a alguien que no existe, o a un miembro que no ha pedido el alta, y
  votar con su cuenta. Solo lo avala quien firmó ese cotejo, y ningún documento
  lo desmiente. El segundo caso lo descubre quien lea ese nombre en el censo y
  le pregunte
  ([El registro dice cómo entró cada cuenta](zovilop/funcionamiento.md#el-registro-dice-cómo-entró-cada-cuenta)).
- **Cuándo se sirve un duelo.** Con la semilla, el servicio puede elegir si
  sirve un duelo antes o después de que se cierre un bloque de votos y, con
  ello, los pesos con que se sortea
  ([El sorteo, paso a paso](zovilop/README.md#el-sorteo-paso-a-paso)).
- **El número de la última contribución, y los del censo.** Con la ayuda del
  último firmante, el operador del servicio escogería el número público de esa
  contribución y el flujo del sorteo. Con la de quien haga el último cotejo,
  escogería además qué flujo recibe cada votante
  ([Compromiso de congelación](zovilop/funcionamiento.md#compromiso-de-congelación)).
- **Una historia falsa, si nadie guardó la verdadera.** Con la semilla, el
  operador del servicio podría volver del revés cualquier voto, sacar los duelos
  que le siguen e inventar sus votos. También podría añadir a alguien al censo,
  con sus actas, o ejercer el olvido de quien no lo pidió, y reescribir con él
  un acta que diera por tachada. Si nadie guardó una huella, un testigo, unos
  comprobantes o, de esa acta, el registro de antes, los documentos cuadran
  igual ([Lo que no puede saber](zovilop/auditoria.md#lo-que-no-puede-saber)).
- **Un alta, una firma o un voto que el servicio no admite.** El operador del
  servicio podría rechazar el acto de una persona concreta, o retrasarlo hasta
  que venciera su plazo. Lo rechazado no consta en ningún documento, y el
  dispositivo solo guarda pruebas de lo que se anotó
  ([Lo que no puede saber](zovilop/auditoria.md#lo-que-no-puede-saber)).
- **Un acuerdo para votar, o una presión.** No rompen ninguna regla. El libro,
  con la hora y el votante de cada voto, deja ver las señales de un acuerdo,
  pero ninguna lo prueba
  ([Lo que el libro deja ver](zovilop/auditoria.md#lo-que-el-libro-deja-ver)).
  Quien manda sobre otros puede además leer en él cómo votó cada cual
  ([No existe el voto secreto](zovilop/manuales/participante.md#no-existe-el-voto-secreto)).

## Lo que se puede averiguar

Estos datos no se publican, o se borraron, pero se pueden averiguar:

- **La semilla, para el operador del servicio.** Como la genera él al convocar,
  la conoce antes del cierre y sabe qué pareja recibirá cada cual. Un azar que
  nadie conociera de antemano le impediría escoger el flujo del sorteo, pero no
  conocerlo mientras se vota
  ([Lo que le falta para un comicio real](zovilop/README.md#lo-que-le-falta-para-un-comicio-real)).
- **Los votos y los mensajes, para el operador del servicio.** Los guarda él, y
  el sorteo pondera cada duelo con los votos ya emitidos. En un servicio real,
  los conocería antes del cierre y, con ellos, la clasificación provisional
  ([Lo que le falta para un comicio real](zovilop/README.md#lo-que-le-falta-para-un-comicio-real)).
- **El sentido de un voto anulado.** Rehacer el sorteo devuelve el duelo de cada
  fila que anuló un olvido, y casi siempre solo un sentido del voto reproduce el
  resto del libro
  ([Derecho al olvido](zovilop/funcionamiento.md#derecho-al-olvido)).
- **El nombre que borró un olvido.** Lo revelan el censo de entonces, comparado
  con el de hoy, y la huella que alguien anotó de un documento sin sal, si
  prueba nombres con ella
  ([Derecho al olvido](zovilop/funcionamiento.md#derecho-al-olvido)).
- **El orden provisional.** Como el sorteo favorece a las preferidas del grupo,
  basta contar las contribuciones de los duelos propios para intuir cuáles van
  por delante, y unos pocos que junten los suyos lo ven mejor
  ([Los cinco roles](zovilop/funcionamiento.md#los-cinco-roles)).

## Al abrir un documento descargado

Un documento descargado podría ejecutar algo al abrirse en una hoja de cálculo.
Por eso lo que empieza como una fórmula, en una celda o tras un punto y coma,
recibe delante un apóstrofo, según
[El CSV y su cabecera](zovilop/README.md#el-csv-y-su-cabecera).

## Al seguir una sesión guardada

La sesión guardada es el único fichero que la aplicación lee de quien la usa, y
copia el servicio entero, con los códigos personales de todas las cuentas, que
en la DEMO son ficticios. La pantalla de acceso la valida entera antes de
cargarla, y rechaza la que no es una sesión, la de otra versión, la dañada y la
que pesa demasiado. `zovilop/herramientas/estropear.mjs` explora lo que esa
puerta deja pasar.

## Lo que protege la página publicada

La página publicada no pide nada fuera de su origen y solo ejecuta los guiones
que trae, como detalla, medida a medida,
[el README del proyecto](zovilop/README.md#lo-que-protege-la-página-publicada).
El código va atado a `index.html` por su huella, salvo el de cada sala en los
navegadores más antiguos que admite la DEMO, que no la comprueban. Ese código,
el propio `index.html`, los manuales y el verificador dependen solo de la
conexión cifrada (HTTPS).
