# Guía para auditar un comicio

Con esta guía puedes comprobar por tu cuenta, sin fiarte de la DEMO, que cada
documento de un comicio es el que se publicó y cumple las reglas, y que de todos
ellos se deducen el reparto y la clasificación. Bastan los documentos que se
descargan de la sala de Transparencia y, para el verificador, Node.

El README del proyecto fija el contenido exacto de cada documento, con su
porqué, en [El sorteo, paso a paso](README.md#el-sorteo-paso-a-paso) y
[Formato de los documentos](README.md#formato-de-los-documentos). El
[vocabulario](manuales/README.md#vocabulario) define las palabras con sentido
propio.

Para auditar un comicio concluido, sigue
[el recorrido](#el-recorrido-paso-a-paso). Mientras se vota,
[Antes del cierre](#antes-del-cierre) indica qué se comprueba ya.

[El verificador](#el-verificador) explica qué mira cada renglón del informe, y
[el ejercicio](#un-ejercicio-cambiar-un-voto) enseña cómo se delata un voto
cambiado. Si votaste o firmaste, comprueba además
[tus comprobantes](#tus-comprobantes).

<!-- indice:inicio -->
- [Los documentos de un comicio](#los-documentos-de-un-comicio)
- [El recorrido, paso a paso](#el-recorrido-paso-a-paso)
  - [1. Descargar los documentos](#1-descargar-los-documentos)
  - [2. Comprobar cada huella](#2-comprobar-cada-huella)
  - [3. Leer los documentos](#3-leer-los-documentos)
  - [4. Ejecutar el verificador](#4-ejecutar-el-verificador)
  - [5. Comprobar lo que anotaste o te llevaste](#5-comprobar-lo-que-anotaste-o-te-llevaste)
- [Antes del cierre](#antes-del-cierre)
- [El verificador](#el-verificador)
  - [Qué comprueba](#qué-comprueba)
  - [Lo que alguien anotó o se llevó](#lo-que-alguien-anotó-o-se-llevó)
  - [Lo que contesta](#lo-que-contesta)
  - [Lo que no puede saber](#lo-que-no-puede-saber)
- [Un ejercicio: cambiar un voto](#un-ejercicio-cambiar-un-voto)
- [Lo que el libro deja ver](#lo-que-el-libro-deja-ver)
- [Tus comprobantes](#tus-comprobantes)
<!-- indice:fin -->

## Los documentos de un comicio

Transparencia publica cinco, cada uno en su pestaña, con su huella y su botón
de descarga:

- **Participantes.** Es el censo, con las cuentas cotejadas a las que alcanza el
  comicio, su número y su vínculo. Se publica al abrirse la Votación.
- **Contribuciones.** Reúne cada texto firmado, con su número, su firma y su
  **hoja**, que es el resumen (SHA-256) del texto y del nombre de quien lo
  firma, con su sal. Mientras se vota, se descarga la lista congelada, solo con
  las hojas. Al concluir el comicio, la lista entera.
- **Comparaciones.** Es el libro de cada emparejamiento y cada voto, con su
  hora, su votante, su hoja y su **eslabón**, que encadena cada fila con todas
  las anteriores. Su cabecera contiene la semilla y los demás datos para rehacer
  el sorteo. Se publica al cierre.
- **Referentes.** Contiene el primer cuarto de la clasificación, la
  participación con su veredicto y el índice de libertad de expresión. También
  se publica al cierre.
- **Registro administrativo.** Reúne las actas de la **casa**, que es la
  organización que celebra el comicio, y las del propio comicio, cada una con su
  firma, su hoja y su eslabón. Se lee siempre, al día. Como cada comicio numera
  y encadena el suyo, el número y el eslabón de un acta valen solo en el
  registro de su comicio.

Cada uno se descarga entero, en su orden, aunque en pantalla se busque o se
filtre. Los cuatro del comicio dejan de publicarse a los 180 días naturales del
cierre (el olvido programado), así que, si los quieres auditar después,
guárdalos antes, con el registro administrativo de ese día. El registro sigue
publicado, pero el de después no cuadra con ellos si alguien de su censo ejerció
el olvido, o si la casa o el comicio cambiaron de nombre.

## El recorrido, paso a paso

El recorrido tiene cinco pasos, con los documentos de un comicio concluido, y
cada paso acaba con lo que verás si el documento es el que se publicó.

### 1. Descargar los documentos

Entra en la DEMO
[como Anfitrión en la fase de Clasificación](https://polivoz.org/#/login?rol=Anfitrión&fase=Clasificación),
donde ha concluido su comicio, «Prioridades del barrio». En Transparencia, pulsa
el botón de descarga de cada una de las cinco pestañas y anota la huella que
muestra cada una, en «SHA-256:», para comprobarla en el paso 2.

Descarga también el verificador, que Transparencia ofrece cuando el comicio
concluye, al final de esa misma sala, bajo «Sin esta aplicación», con «Descargar
el verificador». Está también en el repositorio, en `zovilop/herramientas/`, y
ese es el que conviene si no te fías de la página, porque una página alterada
podría servir un verificador que lo aprobara todo.

Guárdalo todo en una carpeta nueva y vacía, como `prioridades-del-barrio` en tu
carpeta personal. Si el navegador lo deja en la de descargas, muévelo ahí. Así,
los documentos no se mezclan con otros anteriores, pues el navegador no los
sobrescribe, sino que guarda el nuevo con otro nombre («… (1).csv»).

En esa carpeta verás `verificar.mjs` y cinco archivos con el nombre del comicio:

- `participantes-prioridades-del-barrio.csv`;
- `contribuciones-prioridades-del-barrio.csv`;
- `comparaciones-prioridades-del-barrio.csv`;
- `referentes-prioridades-del-barrio.csv`;
- `administracion-prioridades-del-barrio.csv`.

### 2. Comprobar cada huella

La huella de un documento son las 64 cifras hexadecimales de su SHA-256, que
depende de todos sus octetos y cambia si cambia uno solo. Transparencia la
muestra con cada descarga, en «SHA-256:». Para comprobarla, abre una terminal,
entra en la carpeta (`cd prioridades-del-barrio`) y calcula la del archivo con
la orden de tu sistema:

```bash
# Linux
sha256sum comparaciones-prioridades-del-barrio.csv
# macOS
shasum -a 256 comparaciones-prioridades-del-barrio.csv
# Windows, en el Símbolo del sistema
certutil -hashfile comparaciones-prioridades-del-barrio.csv SHA256
# Windows, en PowerShell
Get-FileHash comparaciones-prioridades-del-barrio.csv
```

PowerShell la escribe en mayúsculas, pero es la misma. Compruébala sobre el
archivo tal como bajó, porque si lo guardas desde una hoja de cálculo, o desde
un editor que le añada un salto de línea al final, ya es otro, aunque no cambie
ningún dato.

Tiene que salir la misma huella que en Transparencia, cifra a cifra, pues una
sola distinta indica que el archivo no es el que se publicó. Repítelo con los
otros cuatro, o compara las que escribe el informe del verificador, en el
[paso 4](#4-ejecutar-el-verificador).

La huella compromete a quien publicó el documento, que no puede cambiarlo sin
que lo note quien guardó la de antes. Por eso conviene anotarla, o guardar el
archivo, mientras se publica.

En la DEMO, las fechas del escenario cuentan desde el día en que la abres, en
hora de Madrid. Si la abres otro día, en una pestaña nueva, el libro y el
registro de «Prioridades del barrio» llevan otras fechas y dan otra huella, sin
que nadie los haya cambiado. Para volver a los mismos documentos, guarda la
sesión con «Descargar la sesión», en la pantalla de acceso, y ábrela con «Seguir
una sesión guardada».

Si un documento ya no corresponde a su huella, Transparencia indica por qué.
Puede ser un olvido que el registro anota y cuyo rastro muestra el documento o,
en el libro, también otro nombre de la casa o del comicio.

En Referentes, que publica solo el primer cuarto de la clasificación, basta con
que el olvido sea de alguien de su censo. Si nada lo explica, Transparencia lo
marca como fallo.

### 3. Leer los documentos

Cada documento es un CSV en UTF-8, con las celdas entre comillas y separadas por
comas. En una hoja de cálculo, impórtalo en vez de abrirlo con doble clic, con
la coma por separador y todas sus columnas como texto. Si no, la hoja de cálculo
tomará por un número el identificador que solo tenga cifras, y puede
reescribirlo.

Una hoja de cálculo configurada en español suele separar también por el punto y
coma, y partiría cada texto donde lleve uno.

Lo que la hoja de cálculo podría ejecutar como fórmula, según
[El CSV y su cabecera](README.md#el-csv-y-su-cabecera), lleva delante un
apóstrofo. Para leer el texto firmado, quita el que haya al principio de la
celda o tras un punto y coma.

El libro de Comparaciones y Referentes abren con líneas marcadas con `#`. En el
libro describen el sorteo y el reparto; en Referentes, la participación, el
umbral, las cuentas con voto y el índice de libertad de expresión.

En una hoja de cálculo, importa cada uno desde la fila de los nombres de las
columnas, que es la primera que empieza por «ID» (en Referentes, por «#» y
«Pts», porque su primera columna es el puesto). En pandas, así:

```python
import pandas as pd
libro = pd.read_csv("comparaciones-prioridades-del-barrio.csv", comment="#", dtype=str, keep_default_na=False)  # todo, como texto
```

En la primera fila verás los nombres de las columnas de cada documento, y
debajo, una fila por persona, contribución, acción del libro, puesto o acta.
Cada celda tiene que estar como se escribió, sin ninguna cifra convertida en
número y sin que la celda vacía (la sal de una fila anulada) o un «N/A» se lean
como un dato que falta.

### 4. Ejecutar el verificador

El verificador necesita Node 16.9 o posterior. Si `node --version` no responde o
da uno anterior, instálalo desde [nodejs.org](https://nodejs.org/es/download) y
abre otra terminal.

Dale la carpeta que guarda los documentos, en la terminal abierta en ella:

```bash
# el punto es la carpeta en que estás, con los cinco de «Prioridades del barrio»
node verificar.mjs .
```

La misma orden vale en Linux, en macOS y en Windows. Si la carpeta guarda dos
documentos del mismo tipo, como un registro de antes y el de ahora, el
verificador no elige, sino que avisa y para.

Verás un renglón por comprobación, cada uno con su ✓, y al final el recuento,
sin fallos ni avisos. Con los documentos de «Prioridades del barrio», el
recuento es este, y la orden sale con 0:

```text
53 en verde, 0 fallan, 0 avisos.
```

[El verificador](#el-verificador) explica qué mira cada renglón, y
[Lo que contesta](#lo-que-contesta) aclara qué significa un ✗ y qué hacer ante
él.

### 5. Comprobar lo que anotaste o te llevaste

Si anotaste una huella o un testigo mientras se publicaba, o te llevaste tus
comprobantes, añádelos a la orden con las opciones de
[Lo que alguien anotó o se llevó](#lo-que-alguien-anotó-o-se-llevó):

```bash
# con las 64 cifras que anotaste en el paso 1, en lugar de HEX
node verificar.mjs . --huella HEX
# si votaste o firmaste en el comicio, con tus comprobantes
node verificar.mjs . --comprobantes comprobantes-prioridades-del-barrio.json
```

Verás un renglón más por cada huella, testigo o comprobante, también con su ✓.
El de una huella anotada indica de qué documento es, y el de un testigo confirma
que la fila del libro o el acta del registro de ese número tiene ese eslabón.
Los comprobantes forman su propio grupo, al final del informe, con el nombre de
quien se los llevó.

## Antes del cierre

Mientras se vota, Transparencia deja descargar tres documentos: el censo
(`participantes-asamblea-general.csv`), el registro administrativo
(`administracion-asamblea-general.csv`) y la lista congelada
(`lista-congelada-asamblea-general.csv`), que no es uno de los cinco. Antes de
la Votación, solo se descarga el registro.

Desde la convocatoria, puedes anotar además la huella de la semilla del sorteo,
que enseña Comparaciones y contiene el fichero de «Añadir a mi calendario». Al
cierre, con `--huella`, compruebas que la semilla publicada es la comprometida.

El recorrido es el mismo, con lo que hay. El verificador comprueba lo que puede
y deja lo demás sin comprobar, hasta que se publique al cierre.

Guarda lo de cada momento en su propia carpeta. Pon estos tres en una nueva,
como `asamblea-general-votacion`, y deja otra para lo que bajes cuando concluya
el comicio. Como el registro de hoy no contiene las actas que se firmen después,
junto al libro del cierre fallaría.

En la DEMO, para ver concluir «Asamblea general» tienes que adelantar el día con
«Siguiente fase» o seguir en la misma sesión dos días después, con la pestaña
abierta o con la sesión guardada en un fichero. En una pestaña nueva, otro día,
vuelve a estar a dos días de concluir, porque sus fechas cuentan desde ese día,
como explica el [paso 2](#2-comprobar-cada-huella).

Como Transparencia no ofrece el verificador hasta que el comicio concluye,
descárgalo de uno ya concluido, como «Prioridades del barrio», o del repositorio
(`zovilop/herramientas/`). Después, en la carpeta de los tres:

```bash
# los tres de mientras se vota
node verificar.mjs .
```

Verás, con su ✓:

- de cada documento, su formato y su huella;
- de la lista, sus hojas, en su orden;
- del registro, su cadena, el calendario y la configuración con que nació el
  comicio, y que cada acta la firmó quien podía y a tiempo, también la que
  compromete la semilla;
- del censo, que es el que resulta del registro al abrirse la Votación, con el
  número de cada persona.

Con su «·», sin comprobar, aparece lo que espera al libro o a Contribuciones,
como la huella de la congelación o el sorteo. Del comicio que la DEMO trae en
Votación, el recuento es este:

```text
17 en verde, 0 fallan, 0 avisos y 4 sin comprobar; faltan tres de los cinco documentos.
```

Como faltan documentos, la orden sale con 2 aunque nada falle, y basta con que
ningún renglón tenga un ✗. El renglón del censo falla ya si este incluye a
alguien sin cotejar, si falta alguien que debía estar o si un vínculo no es el
de su último cotejo. Es el momento de reclamarlo, antes de que se cierre la
votación.

Si el censo cuadra con el registro salvo por las últimas actas de antes de la
apertura, el renglón no falla, pero avisa con «!» e indica a quién afecta. En la
DEMO, esas actas pudieron firmarse después, con el día movido atrás. En un
servicio real, el día no se mueve, así que ese aviso se reclama como un fallo.

También se comprueban ya las pruebas del dispositivo de cada cual. Su testigo
del registro (`--testigo-del-registro`) se compara con el registro de hoy. Los
comprobantes de quien firmó (`--comprobantes`) muestran si la lista congelada
contiene la hoja de su texto.

## El verificador

El verificador comprueba sin la aplicación los cinco documentos de un comicio.
Rehace sus huellas, sus cadenas, sus numeraciones, el reparto y la
clasificación, y mira si la semilla es la que se comprometió y si se cumplieron
las reglas de la Votación.

Es un solo fichero, `verificar.mjs`, y no importa nada de la aplicación, porque
con sus funciones solo se compararía consigo misma.

Solo pide Node 16.9 o posterior, sin `npm install`. Reconoce cada documento por
sus columnas, no por su nombre, y audita en menos de un minuto un comicio de mil
contribuciones y veinte mil votos.

Los pasos [1](#1-descargar-los-documentos) y [4](#4-ejecutar-el-verificador)
indican de dónde se descarga y con qué orden se ejecuta. Con `--ayuda`, enumera
todas sus opciones.

### Qué comprueba

El verificador comprueba, por grupos y en el orden de su informe:

- **Documentos.** Que cada uno sigue el formato, y su huella.
- **Registro administrativo.** Se lee acta a acta, en su orden:
  - Cada una tiene su ordinal, una fecha y una hora que existen y no retroceden,
    su sal y su hoja, que resulta de ella y del contenido. Si un olvido la
    cambió, lo que resulta es la huella con que la cita el acta de ese olvido.
  - La cadena de eslabones llega entera hasta el final, y los dos sellos que
    cita el libro cuentan las actas fechadas antes de la apertura y del cierre.
    Si al registro le falta una de ellas, falla, y si contiene una de antes que
    los sellos no cuentan, avisa. Los sellos, y no la hora, determinan qué se
    firmó antes y después de cada hito, pues, con el día de la DEMO movido
    atrás, la hora puede ser anterior.
  - Una sola acta fija el calendario, antes de que empiece el comicio, y la
    siguiente compromete la semilla. La del calendario cuadra consigo misma, con
    cuatro semanas desde su inicio, a las 12:00 de su zona, y el cierre también
    en UTC. Se rehace con las zonas horarias que trae la versión de Node. Si esa
    versión no conoce la zona, o el resultado difiere en una hora, avisa en
    lugar de fallar, porque el país pudo cambiar su horario después de
    publicarse, y una versión más reciente ya lo tendría en cuenta.
  - La configuración con que nace el comicio se declara una vez, en el acta que
    se firma con la del calendario y la de la semilla. Cada cambio suyo consta
    como lo escribe la aplicación, desde la cifra anterior y a tiempo. El máximo
    de caracteres cambia antes de abrirse la sala de publicación, y la ratio y
    el umbral, antes de la Votación.
  - El ámbito y el enunciado también se cambian antes de abrirse la sala de
    publicación, porque desde entonces se firma para ese censo y con esa
    pregunta.
  - Cada olvido lo firma la identidad olvidada y cita, una vez y en orden, las
    actas anteriores que cambió, cada una con la huella de cómo queda. Tampoco
    repite ninguno el número del censo de otro.
  - Cada acta la firma quien podía, con lo que el registro decía ya de su cuenta
    y de la que nombra. Una cuenta se crea, se coteja, recibe su código y se
    activa, en ese orden.

    Cotejan un Gestor o el Anfitrión, con su cuenta activada y nunca a sí
    mismos. Al Anfitrión, mientras en su casa no coteje nadie, lo cotejan la
    Dirección o un Técnico, así que el personal del servicio firma las tres
    primeras actas de todo registro. El Anfitrión gobierna la casa y nombra a
    los Gestores; la Dirección confiere cualquier cargo, y un Técnico de visita,
    solo el de Anfitrión.

    Cada cambio de nombre parte del que había. Tampoco vale un acta de una clase
    ajena a la aplicación, ni una con algo invisible o con un vínculo o un
    ámbito que ella no admitiría. De un texto libre, como un motivo o el marco
    del servicio, no mira si cabía en su tope ni si cambiaba algo.
- **Libro de Comparaciones.**
  - Su cabecera, frase a frase, con la cuenta de sus filas y con el comicio y la
    casa como los llama hoy el registro.
  - Sus filas, cada una en su orden y con su sal, y el par de cada duelo.
  - La cadena desde la huella de la lista, con la hoja de cada fila, que resulta
    de su sal, y su eslabón. De una anulada, ya sin sal, solo el eslabón.
  - Cada fila anulada, con el acta de su olvido, y cada olvido, tras la que
    cita.
  - Los cambios que declara tras el cierre son los que anota el registro, y
    ningún otro, en las actas que no cuenta el sello del cierre. Si solo
    cambiaron los nombres, con los de entonces, y sin las líneas que anotan el
    cambio, tiene que recuperar la huella que se publicó. En cambio, si dice que
    nada explica el cambio, falla.
- **Reglas de la Votación.**
  - Las que comprueba Comparaciones: ningún duelo repetido ni en causa propia,
    el techo, un duelo abierto a la vez y la espera de cada voto. También, que
    todo cae dentro de la Votación y del censo, y que ningún duelo se sirve a
    treinta segundos o menos del cierre.
  - El duelo que un olvido deja sin una de sus dos contribuciones ya no está
    abierto ni admite voto, y a quien lo tenía se le sirve otro.
  - Cada votante, también el que se fue con un olvido, activó su cuenta antes de
    su primera fila y no tuvo un rol del servicio desde ella hasta el cierre.
  - La ratio es la de la configuración al abrirse la Votación. El techo es esa
    ratio, salvo que quien firma no la alcance: mín(ratio, (*V* − 1)(*V* − 2) /
    2), con *V* las filas de Contribuciones, y cero con menos de tres. Solo lo
    baja, desde su acta, un olvido que retira una contribución antes del cierre.
  - La cadencia de los pesos, cada cuántos votos se rehacen, cuadra con sus
    cifras.
  - Las fechas de la Votación son las del calendario, que la abre a las 12:00 de
    su zona tres semanas después del inicio y la cierra una semana más tarde.
- **Semilla.** Reproduce la huella que comprometió el registro al convocarse el
  comicio, en el acta que firma el servicio junto a la del calendario.
- **Contribuciones.**
  - La huella de la lista congelada y el número de cada contribución.
  - Cada texto es de quien lo firma, pues la hoja resulta de la sal, del nombre
    que el censo asigna a la firma y del texto. Si ya no coincide, tiene que
    explicarlo un olvido que anote el registro, y la retirada debe haber perdido
    su sal.
  - Cada texto, en una línea, sin caracteres invisibles y dentro de su
    extensión, que no se mide en el que tachó un olvido.
  - Cada firma, una por persona, de una cuenta del censo activada antes de
    abrirse la Votación y sin un rol del servicio.
- **Censo.**
  - La huella del censo congelado, el número de cada persona, y cada nombre y
    cada vínculo, en una línea y sin caracteres invisibles. Cada fila tachada,
    con su olvido.
  - Tiene que ser el que resulta del registro al sellar la apertura, con las
    cuentas cotejadas que alcanza el ámbito, cada una en una sola fila y con el
    vínculo de su último cotejo. No puede faltar ninguna, ni declinarse después.
    El ámbito alcanza a cada cual por su vínculo, salvo a quien nombra dentro o
    fuera.
  - Sin el libro, que cita ese sello, la hora de la apertura se toma del acta
    del calendario, y así se comprueba ya [antes del cierre](#antes-del-cierre).
- **Sorteo.** Cada emparejamiento del libro procede del sorteo, con su lado,
  también tras un olvido. De un voto anulado que entra en unos pesos, se prueban
  los dos sentidos, y basta uno que rehaga el resto del libro.
- **Referentes.**
  - La clasificación, con el «Pts» y el «Vis» del cuarto publicado, la
    participación y su veredicto, y el índice de libertad de expresión de todas
    las vigentes (el suelo del 95 %, las apartadas y el mínimo).
  - El umbral es el de la configuración al abrirse la Votación, como la ratio.
  - Las cuentas con voto son las del censo que al cierre estaban activadas y con
    un rol de la casa, ni una más ni una menos. Entre ellas está cada votante
    del libro, y las borradas por un olvido no cuentan.
- **Lista congelada**, si se le da la que se descarga durante la Votación
  (`lista-congelada-asamblea-general.csv`), que no es uno de los cinco. Sus
  hojas, de menor a mayor, la huella que cita el libro, las mismas hojas que
  Contribuciones y, con `--comprobantes`, también la de quien firmó.

### Lo que alguien anotó o se llevó

Con estas opciones, que se añaden a la orden como en el
[paso 5](#5-comprobar-lo-que-anotaste-o-te-llevaste) y se pueden repetir, el
verificador comprueba además lo que alguien guardó mientras se publicaba:

- `--huella HEX`: que una huella anotada (la del archivo que circula o la leída
  en Transparencia) es la de alguno de los cinco o una de las que citan. Estas
  son la de la lista y la del censo congelados, el compromiso de la semilla y la
  del libro publicada al cierre. La del registro vale aunque después se firmaran
  más actas, y el informe indica cuántas sumaba.
- `--testigo FILAS:ESLABÓN`: que la fila de ese número del libro tiene ese
  eslabón, el del testigo que cualquiera anota, como explica
  [Tus comprobantes](#tus-comprobantes). `--testigo-del-registro ACTAS:ESLABÓN`
  hace lo mismo con el registro.
- `--comprobantes FICHERO`: los que alguien se llevó de su dispositivo, uno por
  persona, también en [Tus comprobantes](#tus-comprobantes).

### Lo que contesta

El informe empieza por la lista de los documentos, que marca con «(falta)» el
que no está, y por los avisos de la lectura, como un fichero que no se lee o
unos comprobantes de los que no consta que sean de este comicio. Después dedica
un renglón a cada comprobación, con su signo (✓ cumple, ✗ falla, ! avisa, · sin
comprobar), su regla y su resultado.

Acaba con el recuento, que suma los avisos de la lectura a los demás e indica
cuántos de los cinco documentos faltan. En la consola clásica de Windows, los
dos primeros signos son √ y ×.

Con `--json`, lo escribe para otro programa, con las claves `documentos`,
`comprobantes`, `avisos`, `faltan`, `comprobaciones`, `resumen`, `estricto` y
`salida`. De cada documento da su nombre (`documento`), su `fichero` y su
`huella`; de cada fichero de comprobantes, su `fichero` y su `persona`, y de
cada comprobación, su `grupo`, su `regla`, su `estado` (`cumple`, `falla`,
`aviso` o `sin comprobar`) y su `detalle`.

El verificador sale con 1 si algo no cuadra. Si nada falla, sale con 2 en estos
casos y, en los demás, con 0:

- la orden no se entiende, o el Node es anterior al que pide;
- falta alguno de los cinco, o hay dos del mismo tipo;
- un fichero no se lee, o no es ningún documento del comicio;
- no consta que unos comprobantes sean de este comicio.

Lo que no se puede comprobar no falla, sino que se anota como aviso o queda sin
comprobar. Con `--estricto`, sale con 2. Un documento suelto falla solo por lo
que se ve en él, como el formato, la cadena o unas cifras que se contradicen.

**Si algo falla**, descarta primero lo que no es una manipulación:

- **El archivo no es el que bajaste.** Guardarlo desde un editor o una hoja de
  cálculo ya lo cambia, y falla su formato. Compara su huella, como en el
  [paso 2](#2-comprobar-cada-huella).
- **Los documentos son de días distintos.** Si entretanto alguien ejerció el
  olvido, o la casa o el comicio cambiaron de nombre, fallan varias reglas a la
  vez. Descarga los cinco de nuevo, juntos.
- **La huella que no aparece se anotó antes de un olvido.** Si el registro lo
  anota, el documento de hoy da otra.

Si no es nada de eso, guarda los documentos con el informe
(`node verificar.mjs . > informe.txt`) y reclámalo ante quien indica «A quién
acudir», en el Centro de ayuda.

El verificador lee lo que escribe la aplicación, y nada más. No valen una fecha
que no existe («31/02/2026»), una cifra escrita de otro modo («1.234», «012») o
que no concuerda con su nombre («1 votos»), ni una sal corta o repetida, porque
de ella depende que una fila anulada no se rehaga por tanteo. Tampoco un
carácter invisible, salvo los que cambian un emoji o una letra que no sea
latina, que admite aunque sobren.

El informe escribe a la vista, con su código («\u{202E}»), los caracteres de
control e invisibles de lo que copia, para que ninguno dicte lo que se lee en la
terminal.

La unitaria `verificar` lo ejecuta con los documentos de la DEMO y con
comprobantes, intactos y tocados, y también con Node 16.9, como explica
[Las unitarias](pruebas/README.md#las-unitarias).

### Lo que no puede saber

Como solo tiene los documentos, el verificador ve si cuadran entre sí y si
cumplen las reglas, pero no si lo que cuentan pasó. Por eso da por buena una
historia falsa que sea posible y esté escrita igual en todos. Tampoco sabe quién
miente si unos comprobantes no cuadran, porque el servicio no los firma.

**Un cambio rehecho en todos los documentos.** El operador del servicio podría
mover unos segundos la hora de un voto, quitar el último duelo o añadir un acta
tras el cierre. Con la semilla, que conoce, también podría volver del revés un
voto, reescribir una contribución o añadir a alguien al censo, con sus actas, y
sortear después los duelos siguientes con votos inventados.

Después, bastaría con rehacer Referentes, las cadenas, los sellos y las huellas.
Lo delata, en cambio, lo guardado antes (una huella, un testigo o unos
comprobantes), que se añade con las opciones de
[Lo que alguien anotó o se llevó](#lo-que-alguien-anotó-o-se-llevó).

**Lo que el servicio no admitió.** Un alta, una firma o un voto rechazados no
dejan acta ni fila, y a quien los intentó no le queda ningún comprobante. El
libro solo muestra, si acaso, que se le sirvió un duelo y quedó sin votar.

**Lo que borró un olvido.** Deja filas y hojas que ya no se rehacen, y el
informe lo indica:

- El censo ya no reproduce la huella de su congelación, porque una fila perdió
  el nombre y el vínculo. El informe avisa, sin fallar, si el registro anota el
  olvido, el censo muestra su rastro y los números siguen de uno en uno. El
  número de cada persona ya no se rehace y queda sin comprobar, pero si dos se
  lo cambiaran, y con él los votos, lo delatarían sus comprobantes.
- Si tras el cierre anuló filas del libro, o tachó el nombre de una persona
  dentro del nombre de la casa o del comicio, la huella publicada entonces solo
  la confirma quien la anotó.
- Un acta o una contribución a la que tachó un nombre conserva su hoja, que ya
  no corresponde a su texto, y recibe otra sal. Con ella, el texto de hoy
  reproduce la huella con que la cita el acta del olvido, como comprueba el
  informe. Si alguien lo cambiara después, ya no coincidiría. Quien guardó el
  documento de antes sabe si el olvido solo cambió el nombre. De una
  contribución, lo sabe también su autor, con sus comprobantes.
- El acta que fijó la ratio o el umbral pudo contener otra cifra antes de que un
  olvido la cambiara. Los testigos no lo notan, porque la cadena es la misma, y
  el informe avisa.
- También avisa de un caso sin cita ni sal, el de la contribución a la que se
  tachó un nombre en la Publicación, antes de que tuviera número.
- El acta en la que varios olvidos tacharon un nombre no aclara de quién era
  cada uno. Por eso el informe prueba cada reparto y falla si con ninguno pudo
  firmarse. Si vale más de uno, avisa, y ya no juzga los actos posteriores de
  esas personas.
- Dos vínculos que nombraban a dos personas que se fueron se leen igual. De
  quien tenía uno y falta en el censo, no se sabe si el ámbito lo alcanzaba, y
  el informe avisa.
- El sentido de los votos anulados se busca probando. Si las posibilidades son
  demasiadas, como cuando se van varios que votaron seguidos, el verificador
  avisa e indica hasta qué fila del libro llegó. De ahí en adelante, un voto
  cambiado ya no lo delata el sorteo, sino los testigos y los comprobantes que
  alguien guardó.
- La contribución que retira un olvido se queda sin texto, que su acta no
  recoge. Si quien se fue no firmó, y tampoco votó o lo hizo entre los últimos,
  el operador del servicio podría achacarle la contribución de otra persona que
  no votó y borrarla. Lo delatan los comprobantes de quien la firmó.
- Nada prueba que un olvido lo pidiera quien se fue, y el operador del servicio
  podría ejercer el de otra persona. Lo sabe ella, que se queda sin cuenta, y lo
  delatan sus comprobantes, porque el censo ya no la nombra.
- Tampoco se rehace la huella que alguien anotó de Contribuciones, de Referentes
  o del registro antes de un olvido que los cambia. Falla como la de un
  documento tocado, así que solo la confirma quien guardó el de entonces.

**Lo que no dice este registro.** No consta quién es Técnico en otra casa, así
que el informe no puede saber si lo era quien despliega o visita esta, y no lo
da por malo. Tampoco consta con qué marco nació el servicio, y no se mira si una
cifra de la configuración cabía en él.

Como tampoco contiene el calendario de los demás comicios de la casa, el
verificador solo mira en el primer comicio, y hasta que la casa convoca otro, si
cada alta llegó durante el Registro.

## Un ejercicio: cambiar un voto

Lo que delata el verificador se ve mejor alterando un documento a propósito:

1. Descarga en una carpeta nueva los cinco documentos de «Prioridades del
   barrio» y el verificador, como en el [paso 1](#1-descargar-los-documentos).
2. Abre `comparaciones-prioridades-del-barrio.csv` con un editor de texto, no
   con una hoja de cálculo, que reescribiría las comillas. En la primera fila
   «Gana …», cambia el número por el de la otra contribución de su duelo, la de
   la fila anterior con el mismo «Par». Guárdalo sin un salto de línea al final,
   que el documento no tiene y que algunos editores añaden por su cuenta (en
   nano, ábrelo con `nano -L`, y en vim, escribe `:set nofixeol` antes de
   guardar).
3. Ejecuta el verificador en una terminal abierta en esa carpeta:
   `node verificar.mjs .`.

Fallan tres reglas. Primero, la cadena del libro se rompe en esa fila, porque su
hoja ya no corresponde a su contenido. Después, como el voto cambiado mueve los
pesos del bloque siguiente, un emparejamiento posterior deja de cuadrar con el
sorteo.

Por último, la clasificación ya no se deduce del libro, porque ese voto mueve el
cuarto publicado. El informe señala el puesto y la columna que no cuadran, con
el dato de Referentes y el del libro. Si el editor añadió el salto de línea,
falla además el formato del libro.

Si quien quiere colar el cambio rehace la hoja de esa fila y los eslabones desde
ella, la cadena vuelve a cuadrar, pero el sorteo y la clasificación siguen
fallando. Tampoco está ya en el libro el acuse de quien votó después, y la
huella del archivo ya no es la que se publicó al cierre (`--huella`).

## Lo que el libro deja ver

El verificador comprueba que el libro cumple las reglas, no que nadie se pusiera
de acuerdo para votar. Ese acuerdo lo deja ver el propio libro, que publica cada
voto con su hora y su votante.

El diseño de origen, Polivoz
([10.5281/zenodo.18703650](https://doi.org/10.5281/zenodo.18703650)), confía en
que, si alguien coordinara el voto, lo delatarían los propios votos, que se
publican con nombre (Apéndice I). Son señales de un voto coordinado, por
ejemplo:

- rachas de votos casi seguidos, de varias personas, que eligen siempre las
  mismas contribuciones;
- votantes que eligen una contribución cada vez que les toca, a la misma hora
  que otros con la misma elección;
- una contribución que gana casi todos sus duelos con los votos de unas pocas
  personas y pierde los demás.

Ninguna de estas señales prueba nada por sí sola, porque una contribución buena
gana muchos duelos. En Comparaciones, al pulsar el número de una contribución se
ven sus duelos, y al pulsar el de un votante, sus votos. Con el archivo, también
puedes contarlos en una hoja de cálculo.

## Tus comprobantes

El dispositivo de quien vota y firma guarda sus comprobantes, que son el acuse,
los justificantes, el testigo del cierre, la hoja de lo firmado y el testigo del
registro. Como están en la pestaña del navegador, se pierden al cerrarla.

«Tus comprobantes» los enseña, en Comparaciones y, cuando acabas, en la sala de
votación. Cada huella aparece entera y con su «Copiar», salvo los eslabones de
los justificantes, que figuran solo en el fichero.

«Descargar mis comprobantes» los guarda en un fichero propio,
`comprobantes-asamblea-general.json`, distinto del de la sesión, junto a los
documentos del comicio. Es JSON, en UTF-8, con las claves en español y sin
tildes («accion», «version»):

```json
{
  "documento": "comprobantes",
  "version": 1,
  "comicio": "Asamblea general",
  "casa": "Ateneo de Valdebruma",
  "persona": "Juan Bonito Bueno",
  "acuse": { "fila": 856, "eslabon": "…64 cifras hexadecimales…" },
  "justificantes": {
    "previas": 0,
    "filas": [
      { "fila": 855, "accion": "15 vs. 47", "eslabon": "…" },
      { "fila": 856, "accion": "Gana 47", "eslabon": "…" }
    ]
  },
  "testigo": { "filas": 856, "eslabon": "…" },
  "hoja": { "hoja": "…64 cifras…", "sal": "…32 cifras…", "texto": "El texto, como se firmó." },
  "registro": { "actas": 250, "eslabon": "…" }
}
```

- **`comicio` y `casa`.** Sus nombres, como los escribe la primera línea de la
  cabecera del libro («comparaciones · Asamblea general · Ateneo de Valdebruma»)
  o, si se descargaron antes de un cambio de nombre o aún no hay libro, como
  constan en el registro.
- **`persona`.** Su nombre, como lo escribe el censo. Su número es el que firma
  las filas que guardó o, si no guardó ninguna, el de su nombre en el censo. Si
  este le asigna otro, eso falla, y lo demás se comprueba igual. Quien solo
  guardó testigos no lo necesita, porque puede haber convocado o cotejado en un
  comicio cuyo ámbito no lo alcanza.
- **`acuse`.** El ID de la fila de su último voto y su eslabón. Tiene que ser un
  voto suyo con ese eslabón.
- **`justificantes`.** Cada fila suya que vio su dispositivo, con su ID, su
  acción como la escribe el libro y su eslabón. `previas` cuenta las que el
  libro ya le atribuía antes de la primera. El libro tiene que atribuirle esas
  filas, con esa acción y ese eslabón, y ninguna más desde la primera. Antes de
  ella, tantas como `previas`.
- **`testigo`.** Cuántas filas tenía el libro al cerrarse la votación y el
  eslabón de la última (vacío, si ninguna). El libro tiene que acabar así.
- **`hoja`.** La de su contribución, con su sal y su texto, que resulta de los
  dos y de su nombre (`persona`). La lista tiene que contenerla con su número,
  sin retirar, con esa sal y ese texto o, si un olvido tachó algo, sin esa sal,
  con el texto tachado y ningún otro cambio. Quien lo firmó, que tiene su texto,
  ve si lo tachado fue solo un nombre.
- **`registro`.** Cuántas actas sumaba el registro administrativo, al menos una,
  y el eslabón de la última, cuando el dispositivo lo anotó por última vez. El
  acta de ese número tiene que llevar ese eslabón, aunque el registro haya
  añadido otras después.

Lo que el dispositivo no guardó figura como `null`. El fichero, con el nombre de
quien lo descarga y cómo votó, es suyo, como su papeleta.
