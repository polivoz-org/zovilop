# Calendario de cuatro semanas

El calendario de cada comicio, fijado al convocarlo, es la única fuente de sus
fechas. La configuración no las copia, la fase no se guarda y el marco del
servicio no tiene rangos de duración. Lo garantizan `convocarComicio` y
`desplegar`, y los comicios sembrados nacen con el suyo.

## La regla

Cada comicio dura cuatro semanas de calendario (Registro, Verificación,
Publicación y Votación), sin semanas intermedias ni prórrogas. Al cerrarse la
Votación, se publican los resultados.

Todas las fronteras caen a las 12:00 locales del día de cierre, que elige la
organización. Se propone el de su último calendario y, la primera vez, el
domingo. El inicio se escoge entre las fechas de ese día de la semana.

Cuatro semanas son 28 días de calendario, no un mes, y no siempre 672 horas. La
duración no fija la frecuencia, pues cada organización convoca cuando quiere.
Tampoco prorroga nada el umbral de participación, que solo informa.

## Compromiso temporal

La zona horaria que se propone es la del último calendario de la organización o,
si aún no tiene ninguno, la del navegador, y se enseña antes de convocar. Como
una organización puede tener gente en varias, manda la zona declarada del
comicio, no la del dispositivo que lo consulta.

Al convocar se fijan:

- los cinco instantes UTC y los desplazamientos horarios usados;
- la fecha local de inicio, la zona y el día de cierre;
- la versión del calendario.

Convocar después otro comicio con otra zona u otro día no cambia los ya
convocados. Como los instantes quedan guardados, tampoco una actualización de
las reglas horarias reinterpreta un compromiso anterior.

`restaurarCalendario` recibe datos sin tipo, exige el esquema completo y compara
cada límite con su fecha local y su desplazamiento guardado. Rechaza versiones
desconocidas, campos de más, fechas sin normalizar y fronteras incoherentes, y
devuelve una copia inmutable sin recalcular nada. La coherencia no prueba la
autenticidad, que exigiría una firma y un servidor.

Antes de resolver cada instante, las semanas se suman sobre el calendario local.
Si una frontera local no existe o es ambigua, la convocatoria se rechaza en vez
de mover el plazo sin avisar.

## Fronteras y esperas

Los intervalos incluyen su inicio y excluyen su final. Así, antes del primer
límite, el comicio está Programado; en el instante exacto de cada cierre, se
abre la fase siguiente, y en el último, la Clasificación.

Solo se propone un acto si su espera puede cumplirse antes del cierre. Con un
final a las 12:00:00, ya no se sirve un duelo nuevo a las 11:59:30, pues sus
treinta segundos no acabarían a tiempo, ni empieza una espera de firma a las
11:55:00.

La espera ya iniciada se mide desde su propio inicio, y recargar la página no la
reinicia. La de la firma, en cambio, vuelve a empezar al entrar en la sala, al
firmar y al retirar.

La DEMO usa el reloj del navegador, que no garantiza nada, pero con un servidor
mandaría el suyo.

## Integración

- **Persistencia.** Cada comicio guarda su calendario, que se restaura como una
  copia inmutable. No se lee una sesión con un comicio sin calendario, ni una en
  que falte, o esté dos veces, el acta que lo fija.
- **Lectura.** Las fases (Programado incluido), los vencimientos, las esperas,
  las fechas que se enseñan y el comienzo del olvido leen el mismo calendario.
  Las salas y los documentos citan cada plazo con su hora («el 30/09/2026 a las
  12:00») y, si no es la del navegador, con la zona del comicio. Los actos
  consultan el reloj al ejecutarse, y un latido por segundo actualiza las
  pantallas.
- **Olvido programado.** Los documentos dejan de publicarse a los 180 días
  naturales del cierre de la votación, a las 12:00 de la zona del comicio, como
  cada frontera. Los días se cuentan en su calendario, porque, en jornadas de 24
  horas, un cambio de hora por medio lo dejaría a las 11:00 o a las 13:00. Si
  esas 12:00 no existen o se repiten en la zona, cuentan jornadas de 24 horas,
  para que el olvido llegue igual.
- **Mover el día.** El salto suma días naturales (de 23 a 25 horas, según caiga
  un cambio de hora), porque, con jornadas fijas de 24 horas, el que cruza uno
  se desviaría una hora. Los compromisos no se tocan. La banda de la DEMO
  muestra la hora, pues, el día de un cierre, la fase depende de si ya son las
  12:00 en la zona del comicio. «Siguiente fase» avanza hasta pasar la próxima
  frontera, y no más, para que ningún clic se salte una fase.
- **Convocatoria.** «Convocar otro comicio» y el despliegue de una **casa**, la
  organización que celebra el comicio, comparten un formulario
  (`app-calendario-convocatoria`), con el inicio, la zona de la base IANA del
  navegador, el día de cierre y la confirmación expresa de las cuatro semanas.

  El inicio no se teclea, sino que `iniciosConvocables` ofrece las doce próximas
  fechas del día escogido cuyas 12:00 aún no han llegado en la zona
  (`INICIOS_CONVOCABLES`), el mismo límite que exige el servicio. Se propone el
  primero que deja dos días de antelación
  (`ANTELACION_DEL_INICIO_PROPUESTO_MS`), se avisa si se elige uno anterior, y
  cualquier cambio retira la confirmación.

  La vista previa señala la semana que un cambio de hora alarga o acorta y, si
  el navegador está en otra zona, a qué hora local se abre el Registro.
- **Guardado.** El servicio rechaza inicios pasados y valores inválidos antes de
  tocar el estado y, si falla el guardado, deshace la convocatoria entera, o la
  casa entera en un despliegue. Los hitos fijados son de solo lectura, y el acta
  que los compromete, «Fija el calendario», está en el registro administrativo,
  bajo el filtro «Comicio».
- **Siembra.** Cada comicio trae su compromiso con la hora de Madrid
  (`CALENDARIOS`, en `datos-demo.ts`), contado desde el día en que se abre la
  DEMO, para que conserve su fase. En cada casa, las fases cambian el día de la
  semana en que se abrió su primer Registro, también las de su segundo comicio.
  Cada acto sembrado se escribe en hora de Madrid y cae dentro de su fase desde
  cualquier zona, como comprueba `escenario` con los instantes fijados.

## Comprobación del núcleo

El núcleo del calendario lo comprueba una unitaria, que se ejecuta desde
`zovilop/`:

```bash
# sin navegador ni servidor
node --test pruebas/tests/calendario.test.mjs
```

Cubre:

- los cambios de hora, de una hora y de media, y las zonas con desplazamientos
  fraccionarios;
- el cambio de año, el año bisiesto y las fechas omitidas;
- las fronteras, al milisegundo, y las esperas;
- los inicios que se ofrecen al convocar y las horas locales de la siembra;
- la independencia de la zona del proceso.

En GitHub se ejecuta con la versión de referencia de Node, la de `.nvmrc`, y con
la última de cada versión mayor que admite `engines`, porque cada una trae sus
datos de zonas.
