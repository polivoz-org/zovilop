import { DestroyRef, computed, inject, signal } from '@angular/core';
import { motivoDeEspera, textoDeEspera } from '../../services/reglas';
import type { ActoDemorado } from '../../services/reglas';

// La espera obligatoria de una sala, la del voto o la de la firma, como se
// pinta: lo que falta, si se espera, la cuenta y el motivo de la barra
// bloqueada. La llevan la sala de votación y la de publicación; cada una dice
// de dónde sale lo que falta (`restante`, a una hora dada: del duelo propuesto
// o de la sala abierta) y su anuncio.
//
// El reloj lo lleva el servicio, que es quien aplica la regla. Aquí solo se
// repinta, cada 200 ms para que la cifra no salte, y solo mientras hay espera,
// para no recalcular sin necesidad. Sin espera, el latido sigue en marcha sin
// repintar, para cuando la sala la rearme, y se para al cerrarse la sala.
// `enHora()` pone el reloj en hora cuando la sala arranca o rearma la espera:
// con la hora de antes, la cuenta empezaría por encima de lo que falta.
//
// La cuenta y el motivo vienen del reglamento, el mismo que aplica el servicio
// al votar o al firmar, así que no pueden contradecirlo. La cuenta redondea
// hacia arriba (`textoDeEspera`): con 0,4 s restantes no se puede, y «espera 0
// segundos» confundiría. El motivo es fijo, sin la cuenta que corre.
//
// Se crea al construir la sala (pide `inject`).
export function esperaDeLaSala(acto: ActoDemorado, restante: (ahora: number) => number, alCumplirse?: () => void) {
  const { restanteMs, esperando, enHora } = cuentaAtras(restante, alCumplirse);
  return {
    restanteMs,
    esperando,
    texto: computed(() => textoDeEspera(restanteMs(), acto) ?? ''),
    motivo: computed(() => esperando() ? motivoDeEspera(acto) : ''),
    enHora
  };
}

// Lo que falta, a secas: la cuenta de la sala, sin su texto ni su motivo. Lo
// que queda se calcula con la hora, y no restando un segundo por latido: con
// la pestaña dormida los latidos se paran. La llevan también el duelo de la
// portada y el aviso de la DEMO. Pide `inject`, como la sala.
//
// El latido no va en fase con la espera: el último caería hasta 200 ms después
// de acabar. Por eso `enHora()` deja además uno justo al acabar, y lo que la
// espera retiene, la barra o las firmas, se suelta a su hora. Justo antes se
// llama a `alCumplirse`, si lo hay: con él, la sala de votación pone en hora al
// servicio, que es quien da las firmas.
export function cuentaAtras(restante: (ahora: number) => number, alCumplirse?: () => void) {
  const ahora = signal(Date.now());
  const restanteMs = computed(() => restante(ahora()));
  const esperando = computed(() => restanteMs() > 0);
  const latido = setInterval(() => { if (esperando()) ahora.set(Date.now()); }, 200);
  let alAcabar: ReturnType<typeof setTimeout> | undefined;
  inject(DestroyRef).onDestroy(() => { clearInterval(latido); clearTimeout(alAcabar); });
  return {
    restanteMs, esperando,
    enHora() {
      ahora.set(Date.now());
      clearTimeout(alAcabar);
      if (esperando()) alAcabar = setTimeout(() => { alCumplirse?.(); ahora.set(Date.now()); }, restanteMs());
    }
  };
}
