import { enElRepositorio } from './direcciones.ts';

// Lo que las pantallas enlazan de la documentación del repositorio: lo que le
// falta a la DEMO para un comicio real y el formato de cada documento, en el
// README del proyecto, y la guía de auditoría, con el verificador y los
// comprobantes propios. Aparte de `direcciones.ts`, que va en el paquete
// inicial: solo los leen salas diferidas. `compila` exige que cada uno lleve a
// un documento y a un título que existen.
export const EN_EL_REPOSITORIO = {
  faltas: enElRepositorio('README.md#lo-que-le-falta-para-un-comicio-real', 'zovilop/'),
  formato: enElRepositorio('README.md#formato-de-los-documentos', 'zovilop/'),
  guia: enElRepositorio('auditoria.md', 'zovilop/'),
  comprobantes: enElRepositorio('auditoria.md#tus-comprobantes', 'zovilop/')
} as const;

// Lo que le falta a la DEMO para un comicio real, con la forma de las demás
// respuestas del Centro de ayuda: cada falta de la lista del README («Lo que
// le falta para un comicio real», por su rótulo en negrita), como la
// preguntaría quien usa la DEMO, con su veredicto y lo que falta en una frase
// llana. El README la explica entera. La ayuda la da igual a los cinco roles,
// y `compila` exige que sus faltas sean las del README, en su orden.
export const LO_QUE_LE_FALTA = [
  { falta: 'Un servidor.', q: '¿Tiene servidor esta DEMO?',
    a: 'No. El servicio y sus reglas se ejecutan en tu navegador, que podría saltárselas, y un comicio real necesitaría un servidor que las aplicara.' },
  { falta: 'Un plan para las caídas.', q: '¿Qué pasa si el servicio falla antes de un cierre?',
    a: 'El plazo no se alarga. Un servicio real tendría que decidir qué hace entonces, y guardar copias de lo que anota.' },
  { falta: 'Un dispositivo que cada cual pueda comprobar.', q: '¿Guarda mi dispositivo lo mío por su cuenta?',
    a: 'No. La sal de tu contribución, tus acuses y tus testigos los guarda la misma página que hace de servicio, y nada comprueba al abrirla que sea la del código publicado.' },
  { falta: 'Un azar que nadie conozca.', q: '¿Conoce alguien la semilla del sorteo?',
    a: 'Sí, el operador del servicio la conoce antes de que se congele la lista. Un comicio real usaría un azar público que nadie conociera de antemano.' },
  { falta: 'Una firma que solo pueda poner su titular.', q: '¿Es electrónica la firma de una contribución?',
    a: 'No, es el nombre de quien la escribe, que el servicio toma de su sesión. Un comicio real usaría una clave guardada solo en su dispositivo.' },
  { falta: 'Un testigo ajeno al servicio.', q: '¿Guarda las huellas alguien más que el servicio?',
    a: 'Solo quien las anota. Un comicio real las publicaría además donde el operador del servicio no pudiera cambiarlas.' },
  { falta: 'Unos comprobantes que firme el servicio.', q: '¿Prueban algo mis comprobantes ante otra persona?',
    a: 'Por sí solos, no, porque el servicio no los firma y cualquiera podría inventarlos. Un comicio real los daría firmados.' },
  { falta: 'Un identificador que no sea el nombre, y una identidad para todo.', q: '¿Cómo sabe la DEMO que soy la misma persona en dos casas?',
    a: 'Por el nombre, y cada casa te da una cuenta. Un comicio real usaría un identificador que no sea el nombre, y una sola identidad para todo.' },
  { falta: 'Una contraseña.', q: '¿Se entra con contraseña?',
    a: 'No, se entra eligiendo un rol. El diseño prevé una para cada cuenta, que se cambia en los ajustes.' },
  { falta: 'El asistente que contesta.', q: '¿Contesta alguien mis dudas al momento?',
    a: 'No. El diseño prevé un asistente de IA que responda en el sitio y por correo electrónico, y la DEMO no lo tiene.' },
  { falta: 'Los vídeos.', q: '¿Hay algún vídeo que lo explique?',
    a: 'No. El diseño pide vídeos y gráficos interactivos, y la DEMO tiene textos, un comicio de ejemplo en la portada y una calculadora de la puntuación en la metodología.' },
  { falta: 'Una sesión para cada cual.', q: '¿Qué se lleva el fichero de la sesión?',
    a: 'El servicio entero, con todas las casas y sus códigos personales. En un servicio real, cada cual se llevaría solo lo suyo.' },
  { falta: 'El correo electrónico.', q: '¿Llegan los recordatorios por correo electrónico?',
    a: 'No, los que enumera tu perfil no se envían.' },
  { falta: 'El cobro.', q: '¿Se cobra de verdad algún comicio?',
    a: 'No. La DEMO calcula el precio de cada uno y cierra su factura, pero no cobra a nadie.' },
  { falta: 'Una forma de apartar lo que insulta o expone a otros.', q: '¿Se puede apartar una contribución que insulta?',
    a: 'No, nadie retira la de otra persona. Un servicio real tendría que poder apartarla, con constancia en el registro administrativo.' },
  { falta: 'Una forma de corregir errores.', q: '¿Se puede deshacer un cotejo o anular un comicio?',
    a: 'No, y nadie puede dar de baja la cuenta de otra persona. Un servicio real tendría que decidir quién corrige esos errores y con qué constancia.' },
  { falta: 'El encaje en la protección de datos.', q: '¿Está resuelta la protección de datos?',
    a: 'No. Publicar con nombre lo que cada cual escribe y vota puede revelar afiliación u opiniones políticas, y un servicio real tendría que fijar quién responde del tratamiento, con qué base y cómo se informa.' },
  { falta: 'Una regla para los menores.', q: '¿Pueden participar menores?',
    a: 'Nada lo impide, y su autoría y su voto irían con nombre. Un servicio real tendría que decidir si los admite y con qué resguardos.' }
] as const;
