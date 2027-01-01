import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PieComponent } from './ui/pie.component';
import { BarraPublicaComponent } from './ui/barra-publica.component';
import { IconoComponent } from './ui/icono.component';
import { DISENO_DE_POLIVOZ } from './ui/direcciones';
import { enLetra } from '../services/cifras';
import { tiempoDeVotar, VOTOS_AL_NACER } from '../services/reglas';

// El manifiesto: por qué existe la plataforma. Argumenta el diseño, así que su
// sujeto es Polivoz; Zovilop es la DEMO que lo pone en marcha.
//
// Texto fijo, legible sin sesión: cualquiera conoce el argumento antes de darse
// de alta. Solo la barra consulta al servicio, para su salida. Las cifras del
// tercer punto salen de las reglas: las comparaciones de un comicio recién
// convocado (`VOTOS_AL_NACER`) y lo que llevan con su espera (`tiempoDeVotar`).
@Component({
  selector: 'app-manifiesto',
  imports: [RouterLink, PieComponent, BarraPublicaComponent, IconoComponent],
  template: `
    <div class="pantalla">
      <app-barra-publica lectura="/manifiesto" />

      <main class="cuerpo-lectura">
        <article class="ensayo lectura-larga max-w-lectura mx-auto">
          <header>
            <p class="epigrafe">Manifiesto</p>
            <h1 class="mt-3">El diseño del diálogo</h1>
            <p class="mt-4 font-serif italic text-entradilla text-texto-suave">Por qué necesitamos algoritmos para mejorar la democracia.</p>
          </header>

          <h2>La ley de Ashby</h2>
          <p>
            Según la cibernética, «solo la variedad absorbe variedad»: un sistema solo hace frente a un entorno complejo si dispone de respuestas igual de variadas. Por eso, ante una sociedad digital cada vez más compleja, Polivoz reúne en cada organización el juicio de todos sus miembros. Cuantas más ideas compiten, más variedad absorbe, y las simulaciones del diseño llegan a cien mil (sección 9.2).
          </p>

          <h2>Contra la infoxicación</h2>
          <p>
            El diseño sostiene que no basta con hablar sin censura, pues también hace falta que lo que se dice no se ahogue en el exceso de información, la infoxicación (sección 3 del diseño). Muchos sistemas de recomendación (medios, foros, redes sociales) persiguen la atención, que los mensajes más estridentes captan con facilidad. Polivoz, en cambio, filtra, y con muchos juicios breves y públicos busca los mensajes de mayor consenso.
          </p>

          <h2>Comparación por pares</h2>
          <p>
            Puntuar decenas de mensajes del 1 al 10 desbordaría a cualquiera, pero elegir {{ veces }} veces entre «A o B» es sencillo y lleva {{ tiempo }}. Con cientos o miles de esas elecciones, el algoritmo compone un orden de preferencias del que surgen los consensos. No es una encuesta. Quien convoca puede plantear una pregunta, pero las respuestas las escribe cada miembro.
          </p>

          <h2>Transparencia y seguridad psicológica</h2>
          <!-- El último punto y la conclusión, en un bloque: en papel, la cita
               no pasa sola a otra hoja («styles.css»). Lleva el aire que el
               párrafo tendría tras su título. -->
          <div data-cierre-del-manifiesto class="mt-4">
            <!-- El precio; las tesis con que lo defiende el diseño, cada una
                 con su sección, porque no las prueba, y la condición, que ponen
                 también la portada y el README: sin ella, la exposición no da
                 seguridad. El manual del Participante la explica en «No existe
                 el voto secreto», en su sección 8. -->
            <p>
              La autoría y el voto públicos son el precio de Polivoz, y también su argumento, pues la firma, según el diseño, aporta contexto y responsabilidad a la crítica (sección 8). En las organizaciones que funcionan mal, añade, es habitual callar una idea por temor a un rechazo desde arriba, y la transparencia puede poner fin al miedo a fracasar (sección 5). Pero donde decir lo que se piensa tiene un coste, o donde hace falta anonimato, esta plataforma no sirve, porque no existe el voto secreto, como explica el <a routerLink="/manual/participante" [queryParams]="{ seccion: 'lo-que-queda-de-ti-a-la-vista-de-todos' }" class="enlace">manual del Participante</a> en su sección 8.
            </p>

            <!-- La conclusión, en la letra de los títulos: la frase con que
                 cierra el diseño (Apéndice J), dicha como suya, con su fuente
                 debajo. La fuente va fuera de la cita, y en
                 papel no se separa de ella: la cita lleva la letra de los
                 títulos, que no acaba una hoja. -->
            <blockquote class="mt-12 border-l-2 border-primario pl-5 sm:pl-8 py-1 font-serif italic text-titulo-4 sm:text-titulo-3 font-normal text-texto">
              «{{ conclusion }}».
            </blockquote>
            <p data-fuente-de-la-conclusion class="mt-3 pl-5 sm:pl-8 text-pequeno text-texto-suave">Así cierra <a [href]="DISENO" target="_blank" rel="noopener" class="enlace">el diseño de <span class="whitespace-nowrap">Polivoz<app-icono nombre="flecha-fuera" clase="flecha hacia-fuera inline w-4 h-4 ml-0.5 align-[-0.125em]" /></span><span class="sr-only"> (se abre en otra pestaña)</span></a> (Apéndice J).</p>
          </div>

          <a data-no-imprimir routerLink="/metodologia" class="group mt-16 flex items-center justify-between gap-4 border-y border-borde py-4 sm:py-5">
            <span class="min-w-0">
              <span class="block epigrafe">Siguiente<span class="sr-only">:</span></span>
              <span class="mt-1 block font-serif text-titulo-4 text-texto underline-offset-[0.2em] decoration-1 group-encima:underline">Metodología algorítmica</span>
            </span>
            <app-icono nombre="flecha-derecha" [tamano]="20" clase="text-texto-suave group-encima:text-texto flecha" />
          </a>
        </article>
      </main>

      <app-pie />
    </div>
  `
})
export class ManifiestoComponent {
  // Una cita literal del diseño, sin comillas y sin su punto final: los pone
  // la plantilla, con el punto fuera de las comillas. Es la frase con que
  // cierra el diseño, y no una conclusión propia: se cita con su fuente.
  readonly conclusion = '…la máxima variedad de opiniones y de juicios superará con certeza la representatividad que cualquier líder carismático pueda ofrecer, en su individualidad';
  readonly DISENO = DISENO_DE_POLIVOZ;
  readonly veces = enLetra(VOTOS_AL_NACER, 'femenino');
  readonly tiempo = tiempoDeVotar(VOTOS_AL_NACER);
}
