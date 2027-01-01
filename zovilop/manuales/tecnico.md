# Manual del Técnico

Eres personal del servicio y, a diferencia de los demás roles, entras en las
casas de otras organizaciones. Una **casa** es una organización cliente, como un
ateneo, una coral o una asociación de vecinos, y puede tener varios comicios a
la vez.

Un **comicio** es una votación entera, del registro a los resultados, con sus
fechas y sus votantes. El [vocabulario](README.md#vocabulario) explica las demás
palabras propias de la DEMO.

Participantes, Gestores y Anfitriones pertenecen a una casa, así que están en su
censo, publican y votan. Tú, en cambio, entras en cualquiera desde fuera, de
visita, cuando hace falta. No publicas ni votas, porque quien sostiene la
infraestructura no decide el resultado.

Tu cuenta es de la casa en que te nombraron, y su censo te incluye, sin voto.

---

## 1. Tu oficio, en dos actos

**Desplegar casas.** Das de alta una organización, con su primer comicio y su
Anfitrión fundacional.

**Nombrar otro Anfitrión.** Cuando una casa te lo pide, porque el suyo se va o
no la atiende, nombras a otro, que lo releva.

Con ellos haces el trabajo de campo que delega la Dirección del servicio (en la
pantalla de acceso, el Propietario), porque hay una sola para muchas
organizaciones.

---

## 2. Entras sin pedir permiso, y se te ve entrar

**No pides permiso a nadie para entrar en una casa.** Si dependiera del
Anfitrión, una sola persona podría dejar sin ayuda a toda su organización, con
solo negar el permiso y ausentarse.

**Pero dices por qué entras.** Al pulsar «Visitar», en Espacios o, si la casa
pide atención, en tu Inicio, escribes el motivo, en 60 caracteres como mucho.
Sin él no se abre la visita, pero no se te pide para pasar a otro comicio de la
misma casa.

A cambio, tu visita se ve mientras ocurre. En el Inicio de cada miembro de la
casa, un aviso da tu nombre, tu hora de entrada, el motivo y lo que alcanzas y
lo que no.

Tu entrada, con su motivo, y tu salida se firman en su registro administrativo.
Al terminar, el Inicio de cada miembro cotejado resume cuándo fue la visita, por
qué y qué actas firmaste en ella.

---

## 3. Qué alcanzas durante una visita, y qué no

El aviso promete esto a la casa, y el servicio lo hace cumplir.

**Alcanzas:**

- **Los documentos públicos.** Los del comicio, los mismos que ven los miembros
  de la casa.
- **El registro administrativo.** Quién cotejó a quién, quién configuró qué,
  quién entró y cuándo.
- **Los avisos de la casa.** Los publica su Anfitrión para todos sus miembros.
- **Nombrar otro Anfitrión.** El nuevo releva al que haya.
- **Tu propia correspondencia.** La de todas las casas, en un mismo buzón.

**No alcanzas:**

- **Las contribuciones sin publicar.** La sala de publicación y la de votación
  están cerradas para tu rol, y al cierre las lees en Transparencia, como los
  miembros de la casa.
- **Los votos en curso.** Se publican al cierre, en el libro de Comparaciones,
  también para ti.
- **La correspondencia de nadie más.** Solo ves la tuya.
- **La configuración del comicio.** Es del Anfitrión.
- **El cotejo de cuentas.** Corresponde a la casa.

Al terminar, finalizas la visita y dejas la casa, pues sin visita en curso no
estás dentro de ninguna. Si cierras sesión o visitas otra casa, la visita
también termina, y la pantalla te lo advierte antes.

---

## 4. Desplegar una casa

<!-- también: crear una organización -->

Desplegar es dar de alta una casa con su primer comicio, en la pantalla de
Espacios, con «Desplegar una casa». Necesitas:

- Un nombre de 48 caracteres como mucho, que no exista en el servicio ni sea de
  los que reserva («Servicio Zovilop», «Dirección de Zovilop» e «Identidad
  olvidada»). Cambiar solo las mayúsculas, las tildes o el alfabeto no lo hace
  distinto.
- El nombre y los apellidos de quien funda la casa, en 80 caracteres como mucho.
  No pueden ser los tuyos, se escriban como se escriban, porque a esa persona la
  cotejas tú, y nadie coteja lo suyo. Tampoco los de otro Técnico, que
  gobernaría una casa cliente, ni uno de los tres nombres que reserva el
  servicio.
- Su vínculo con la organización (departamento o equipo), que cotejas con su
  identidad, en 40 caracteres como mucho. Si no escribes ninguno, es «General».
- La zona horaria acordada con la organización y el día de la semana en que se
  cierra cada fase.
- El inicio de la fase de Registro, entre las doce próximas fechas de ese día,
  con la de hoy si aún no son las 12:00 en esa zona. La pantalla te enseña las
  cinco fases con sus fechas.
- La confirmación de esas fechas, en su casilla. Nada vale hasta que confirmas,
  y cualquier cambio retira la confirmación.

El acta que fija a quién concierne un comicio, su **ámbito**, nombra a personas
y vínculos, separados por comas. Por eso, ni el nombre del Anfitrión ni su
vínculo contienen una coma seguida de espacio, ni las marcas con que esa acta
deja a alguien dentro o fuera por su nombre, como `· dentro pese al ámbito:`.
Tampoco un vínculo se llama «Toda la organización».

Con el despliegue nacen:

- La organización, con su propia clave de alta.
- Su primer comicio, que la abarca entera, en estado **Programado** hasta el
  inicio. Registro, Verificación, Publicación y Votación duran una semana cada
  una, con los cambios de fase a las 12:00 de la zona elegida.
- Su Anfitrión fundacional, con la cuenta pendiente de activar.

El Anfitrión fundacional entra como todos. Cotejas quién es y su vínculo, en
persona o con un documento delante, y entregas su código a esa persona y a nadie
más. En la DEMO, lo lee en su Inicio y, al introducirlo, activa su cuenta.

Haces con los Anfitriones lo que los Gestores con los Participantes, pues
ninguna cuenta entra sin que alguien firme que comprobó quién había detrás. De
ese cotejo arranca la cadena de confianza de la casa, y por eso es tu acto de
más consecuencias.

Lees el código al desplegar la casa y, hasta que se usa, también en su fila de
Espacios («Código por entregar»), por si no llegó y se lo das otra vez. Si agota
sus cinco intentos, y en la casa aún no coteja nadie, esa fila ofrece «Reemitir
código».

A los demás Técnicos, que no ven el código, la fila les ofrece «Reemitir código»
también mientras está sin usar, porque quien desplegó la casa quizá ya no esté
en el servicio. El nuevo código es otro cotejo, que firma quien lo emite y anula
el anterior, y se confirma como en la sala de Verificación, con «Sí, reemitir el
código».

---

## 5. Nombrar otro Anfitrión

Durante la visita, el menú te ofrece la pantalla de Permisos. En ella asignas un
solo rol, el de Anfitrión, y quien lo deja vuelve a Participante. A los
Gestores, en cambio, los nombra su Anfitrión, que sabe a quién quiere cotejando
las altas.

**Solo a una cuenta activada.** Sin activarla, la persona nueva no podría
administrar la casa, así que el servicio no le concede la anfitrionía hasta que
use su código.

**También a un Gestor.** Quien ya coteja las altas de la casa suele ser su mejor
relevo. En su fila, solo eliges Anfitrión, y no lo devuelves a Participante ni
nombras Gestores.

Si era el único Gestor, seguirá cotejando las altas como Anfitrión hasta que
nombre a otro. Al deshacer el relevo, en cambio, vuelve a Participante, y
devolverle el cargo de Gestor le corresponde al Anfitrión repuesto.

**Una casa, un Anfitrión.** Nombrar a otro releva al que había, así que la
pantalla te recuerda a quién relevas y te pide el motivo, obligatorio y de 60
caracteres como mucho. En el registro administrativo, donde la casa ve quién
cambió qué, se firman el nombramiento y el relevo, este con su motivo («Releva
de la anfitrionía a *Nombre*: *motivo*»).

---

## 6. El diagnóstico de casas

Tu Inicio es tu parte de guardia, en este orden:

1. La casa en que estás de visita, si lo estás.
2. Las casas sin Anfitrión, o con uno que no ha activado su cuenta.
3. Las demás que tienen algo con remedio, empezando por la de plazo más corto.
4. Los mensajes que te han escrito y aún no has leído.
5. Al final, las que tienen algo sin remedio: el censo corto ya fijado, el
   comicio inviable y la participación baja.

En el parte, cada casa que pide atención tiene un botón para entrar, y Espacios
enumera las mismas incidencias. Son seis, y solo cuentan si indican un problema
real:

| Incidencia | Cuándo cuenta | De quién es |
|---|---|---|
| **Sin Anfitrión** | Siempre | Tuya |
| **Anfitrión sin activar** | Siempre; grave desde que se abre el Registro | Tuya |
| **Sin Gestor** | Siempre | De su Anfitrión |
| **Censo corto** | Desde la Publicación y mientras nadie haya votado, con menos de tres cuentas con voto: las de su censo ya activadas o, concluido el comicio, las que lo tenían al cierre | De la casa |
| **Comicio inviable** | Con la lista ya congelada con menos de tres contribuciones, o con menos de tres vigentes tras un derecho al olvido y sin ningún voto | De la casa |
| **Participación del 42 %, umbral del 60 %** | En Clasificación, con las cifras de ese comicio, si no llegó a su umbral; no en uno inviable, donde nadie pudo votar | De la casa |

«Sin Gestor» aparece como «Gestor sin activar» cuando la casa tiene Gestores,
pero ninguno ha activado aún su cuenta, y tampoco es tuya.

Mientras se forma, un censo corto es lo normal, pues hasta en la Publicación se
cotejan y se activan cuentas. Hacen falta tres porque cada contribución pide un
firmante distinto con voto y, con menos de tres contribuciones, nadie vota. Con
dos cuentas, por tanto, el comicio es inviable aunque firmen las dos.

«Censo corto», «Comicio inviable» y la participación son de un comicio, así que
dejan el parte cuando este cumple su olvido programado y ya no publica nada. Las
demás, sobre quién gobierna la casa y quién coteja sus altas, siguen mientras
duren.

De las dos tuyas, «Sin Anfitrión» no debería darse, pues nadie quita el puesto a
un Anfitrión sin nombrar a otro. Lo habitual es reponerlo cuando la casa te lo
pide.

La otra, «Anfitrión sin activar», aparece en toda casa recién desplegada. Hasta
que su Anfitrión fundacional active la cuenta con el código que le entregas, no
configura, no nombra Gestores ni coteja altas, y «Sin Gestor» indica que nadie
puede cotejarlas.

En las demás, escribes a su Anfitrión sin visitar la casa, con «Escribir al
Anfitrión», en cada comicio del parte, o en Espacios, con «Escribir».

---

## 7. Tu correspondencia

**Comunicación**, en el menú, tiene dos vistas: el **Buzón**, con los mensajes
que recibes y envías, y el **Directorio**, con la Dirección, los demás Técnicos
y los responsables de cada casa. De visita se suma una tercera, los **Avisos de
la casa**.

«Escribir», en cada persona del directorio, y «Responder», en cada mensaje
recibido, abren el redactor. «Ver la conversación», en un mensaje con otros de
la misma persona, junta los recibidos y los enviados en esa casa. Con quien está
en dos casas, tienes dos conversaciones.

**Un buzón para todas las casas.** Desde cualquiera, con visita o sin ella, tu
correspondencia es la misma, y cada mensaje indica de qué organización es.

**Un mensaje es de dos.** Lo leéis tú y quien lo recibe, y nadie más, ni la casa
ni la Dirección. No se publica, va firmado con tu nombre y tiene 500 caracteres
como mucho. En uso real, podría leerlo también el operador del servicio.

**A quién escribes.** En una casa, escribes a sus responsables (su Anfitrión y
sus Gestores), también sin visitarla. El directorio reúne los de todas, y el
parte del diagnóstico y Espacios te ofrecen escribir a cada Anfitrión.

A quien solo participa no le abres conversación, pero le contestas cuando te
escribe. Con la Dirección y los demás Técnicos os escribís como personal del
servicio, en mensajes que no son de ninguna casa y que el buzón rotula «Servicio
Zovilop».

**Lo que te escriben.** Tu grupo del directorio dice «Soporte técnico y quejas
sobre el Anfitrión», así que las casas te escriben cuando algo falla o cuando el
problema es su Anfitrión. Las quejas sobre ti las recibe la Dirección, que te
nombró, y no las lees.

**Lo que no te alcanza.** No lees, ni siquiera de visita, lo que los miembros de
una casa se dicen entre ellos o escriben a su Anfitrión. Sus avisos, en cambio,
sí los lees durante la visita, como ellos.

**Lo que dejas a medias** se guarda como borrador de esa conversación mientras
dura la sesión, y su fila del directorio lo señala. Si ya no puedes escribir a
esa persona, la pantalla te enseña lo escrito. Cerrar la sesión lo descarta,
pero antes te avisa.

---

## 8. Lo que no puedes hacer, y por qué

- **Publicar o votar.** Tu puesto es externo a la organización cliente, y el
  servicio lo comprueba también si lo pides directamente. Tampoco puedes en la
  casa en que te nombraron, aunque su censo te incluya. En las demás, ni te das
  de alta ni nadie te emite el código de un alta anterior, porque ninguna te
  cuenta con voto.
- **Cotejar cuentas.** No emites códigos, no cotejas vínculos ni declinas altas,
  tampoco en la casa que atiendes. Solo cotejas al Anfitrión fundacional, que
  nunca eres tú, al desplegar su casa, y otra vez si agota sus intentos o si no
  le llegó el código que emitió otro Técnico.
- **Configurar comicios.** El servicio, y no solo la pantalla, te impide cambiar
  la ratio, el ámbito o cualquier otro ajuste del Anfitrión.
- **Nombrar Gestores o Técnicos.** A los Gestores los nombra su Anfitrión, y a
  los Técnicos, la Dirección.
- **Abrir conversación con quien solo participa.** Quien atiende el servicio no
  se dirige por su cuenta a quien vota, así que solo le contestas cuando te
  escribe.
- **Tocar el marco del servicio.** Los márgenes dentro de los que cada casa se
  configura son de la Dirección.
- **Ejercer el derecho al olvido mientras seas Técnico.** Como tus visitas,
  despliegues y nombramientos son la constancia de quién atendió cada casa,
  antes tiene que relevarte la Dirección. Después, esa constancia sigue a tu
  nombre en las demás casas que atendiste, pero, en la tuya, todo lo que
  firmaste, también de visita, pasa a «Identidad olvidada». Tus mensajes de
  servicio se quedan donde están, con esa misma firma.

---

## 9. Cuando algo va mal

- **Una casa te pide otro Anfitrión.** Es tu trabajo, así que entra y nómbralo.
  Quien deja el cargo conserva su cuenta.
- **Una casa aparece sin Anfitrión.** No debería darse, pero si se da, también
  te toca, así que entra y nombra uno.
- **Una casa aparece sin Gestor.** No te toca, y mientras tanto las altas las
  coteja su Anfitrión. Escríbele, pues es quien nombra a los Gestores.
- **Un comicio aparece «inviable».** Ya no tiene arreglo, porque la lista está
  congelada, pero díselo a su Anfitrión para el siguiente.
- **Desplegaste una casa por error, o escribiste mal quién la funda.** Ningún
  acto lo corrige. No entregues el código. Si hace falta, despliega otra con
  otro nombre, porque el de la primera sigue ocupado.
- **Te piden desde una casa que toques su configuración.** No puedes, porque, si
  pudieras, alguien te lo pediría sin que su organización se enterara. En su
  lugar, explica qué ajuste necesitan y quién puede hacerlo.
- **Te piden que retires una contribución.** No la alcanzas, pues retirarla es
  de su autor mientras la sala esté abierta, y después le queda el derecho al
  olvido. Un servicio real tendría que poder apartar la que insulta o expone a
  otra persona, con constancia en el registro administrativo, como explica
  [Lo que le falta para un comicio real](../README.md#lo-que-le-falta-para-un-comicio-real).
- **Te piden algo que es de la Dirección, como ampliar el marco.** Trasládaselo
  a ella, de la que dependes.
- **Necesitas mirar algo sin dejar rastro.** No es posible, porque toda visita
  se registra a cambio de entrar sin pedir permiso.

---

## 10. Qué es regla y qué es escenario

Las secciones de este manual cuentan la regla, que comprueba el servicio. Estas
son las concesiones de la DEMO:

- **El Anfitrión fundacional ve su código en Inicio**, como cualquier titular en
  la DEMO. En uso real, se lo entregas tú.
- **En una casa nueva, puedes ser dos personas**, su Anfitrión, que entra por
  «Programado», y `Juan Bonito Bueno`, el único que se da de alta en la DEMO. Su
  comicio no llega a votarse, porque hacen falta tres contribuciones. Para
  llevar uno hasta los resultados, sigue
  [Un comicio entero, paso a paso](README.md#un-comicio-entero-paso-a-paso).
- **El escenario no empieza vacío.** Trae cuatro casas y seis comicios, que
  cubren las cinco fases. En el Ateneo, trae también algunos mensajes, que
  llegan leídos, con la pregunta de su Anfitriona sobre cómo convocar la
  comisión y tu respuesta.
- **La visita se ve en el Inicio de cada miembro de la casa mientras dura.**
  Para comprobarlo, visita el Ateneo de Valdebruma, vuelve atrás con el
  navegador hasta la pantalla de acceso, sin cerrar la sesión, y entra como
  Participante en la fase de Votación.

  No contradice la [sección 3](#3-qué-alcanzas-durante-una-visita-y-qué-no),
  porque la visita es estado de la casa, no de tu sesión. Terminarla es un acto
  («Finalizar visita», visitar otra casa o cerrar sesión), y volver a la
  pantalla de acceso no lo es. Al entrar de nuevo como Técnico, la retomas en la
  casa donde la dejaste, con la hora de tu entrada.
- **Puedes mover el día** con la chapa DEMO (la etiqueta que enseña el día) y
  ver cómo cambia tu diagnóstico. Aun así, volver atrás no deshace lo hecho.
- **Lo que haces se guarda en la pestaña.** Al cerrarla, se pierde, salvo que
  guardes antes la sesión en un fichero, desde la pantalla de acceso. Reiniciar
  la DEMO devuelve el escenario de partida.

---

Zovilop es una DEMO de [Polivoz](https://doi.org/10.5281/zenodo.18703650), su
diseño de origen (CC0), del que se aparta en algunos puntos.

El servicio aplica las reglas de este manual, y las comprobaciones de
[la carpeta `pruebas/`](../pruebas/) vigilan que las cumpla.
