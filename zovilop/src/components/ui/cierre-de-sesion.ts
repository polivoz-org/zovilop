import { Injector, computed, inject, signal } from '@angular/core';
import { enumeracion } from '../../services/nucleo';
import type { PolivozService } from '../../services/polivoz.service';
import { segundoClic } from './atajo';
import { seguirAlBoton } from './vista';

// Cerrar la sesión descarta lo que quien la cierra dejó a medias
// (`borradoresQueSeDescartan`), para que nadie lo herede en una pestaña
// compartida, y finaliza la visita de un Técnico, con su acta de salida,
// también si la dejó abierta y quien cierra entró con otro puesto. Antes, se
// dice: el primer clic lo cuenta y el botón pasa a «Cerrar sesión igualmente»,
// que cierra. Sin visita ni nada a medias, cierra al primero.
//
// La frase sale encima del botón y lo empuja: se le sigue, para que no quede
// bajo la navegación. Se construye en un campo del componente, que da el
// inyector.
export class CierreDeSesion {
  private readonly avisado = signal(false);
  private readonly inyector = inject(Injector);

  constructor(private readonly servicio: PolivozService) {}

  // Lo que quedó a medias, enumerado, o vacío. Lo dice también la pregunta del
  // derecho al olvido, que cierra la sesión (Mi perfil).
  readonly aMedias = computed(() => enumeracion(this.servicio.borradoresQueSeDescartan()));

  // Lo que se lleva el cierre, o vacío: la visita y lo que quedó a medias. Al
  // Técnico que visita, con las palabras del diálogo que la cambia por otra; a
  // quien entró después con otro puesto, diciendo de quién es: en la DEMO todos
  // comparten la pestaña, y en uso real nadie cerraría la de otro.
  private readonly seLleva = computed(() => {
    const s = this.servicio, tecnico = s.visitaQueSeCierra();
    return [
      !tecnico ? '' : s.miRol() === 'Técnico'
        ? `Cerrar la sesión finaliza tu visita a «${s.nombreDeLaCasa()}», y tu salida quedará firmada en su registro.`
        : `En la DEMO, cerrar la sesión finaliza la visita de soporte de ${tecnico}, y su salida quedará firmada en el registro de la casa que visita.`,
      this.aMedias() ? `${tecnico ? 'También' : 'Cerrar la sesión'} descarta ${this.aMedias()}.` : ''
    ].filter(Boolean).join(' ');
  });

  // La frase, una vez avisado y mientras quede algo que decir.
  readonly descartes = computed(() => this.avisado() ? this.seLleva() : '');

  // Si el próximo clic solo avisa: el menú no se pliega con él.
  readonly avisara = computed(() => !this.avisado() && !!this.seLleva());

  readonly rotulo = computed(() => this.descartes() ? 'Cerrar sesión igualmente' : 'Cerrar sesión');

  // El segundo clic del doble clic que pidió el aviso no lo contesta.
  pulsar(evento?: Event) {
    if (this.avisara()) {
      this.avisado.set(true);
      if (evento) seguirAlBoton(evento.currentTarget as HTMLElement, this.inyector);
      return;
    }
    if (this.descartes() && segundoClic(evento)) return;
    this.avisado.set(false);
    this.servicio.cerrarSesion();
  }

  // Plegar el menú sin cerrar la sesión es desistir: al abrirlo otra vez, el
  // primer clic vuelve a avisar, que lo que quede a medias puede ser otra cosa.
  desistir() {
    this.avisado.set(false);
  }
}
