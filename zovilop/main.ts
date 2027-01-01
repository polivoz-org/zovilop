import { bootstrapApplication } from '@angular/platform-browser';
import { provideCheckNoChangesConfig, provideBrowserGlobalErrorListeners, ErrorHandler } from '@angular/core';
import { provideRouter, withHashLocation, withPreloading, withRouterConfig, RouteReuseStrategy, TitleStrategy, UrlSerializer } from '@angular/router';
import { AppComponent } from './src/app.component';
import { rutas, PrecargarLasPublicas, TituloDeLaPantalla, DireccionTolerante, ReusoDeLaPantalla } from './src/app.routes';
import { atenderPistas } from './src/components/ui/pistas';
import { noEncadenarClics, noRepetirIntro } from './src/components/ui/atajo';
import { seguirLasOtrasPestanas } from './src/components/ui/preferencias';
import { pegarLosSignos } from './src/components/ui/signos';
import { seguirAlTraductor } from './src/components/ui/traductor';
import { campoEnteroAlTabular } from './src/components/ui/vista';
import { FalloInesperado } from './src/components/ui/fallo-inesperado';

// Escape cierra los globos de las pistas, y pulsar uno no pulsa su botón (ver
// `pistas.ts`).
atenderPistas(document);

// Intro mantenida no pulsa en cadena lo que recibe el foco, ni el segundo clic
// de un doble clic pulsa lo que trajo el primero (ver `atajo.ts`).
noRepetirIntro(document);
noEncadenarClics(document);

// Un campo de varios renglones al que se llega con el tabulador asoma entero,
// no solo su cursor (ver `vista.ts`).
campoEnteroAlTabular(document);

// Lo que otra pestaña elige en el perfil (tema, letra, corrector, atajos) se
// aplica también en esta (ver `preferencias.ts`).
seguirLasOtrasPestanas(window);

// Lo que se lee junto (una raya, un punto medio, una cifra con lo que cuenta) no
// se parte entre dos renglones (ver `signos.ts`).
pegarLosSignos(document.body);

// Y lo que cambia se ve también en la página que traduce el navegador (ver
// `traductor.ts`).
seguirAlTraductor(document.body);

// El aviso de `index.html` para un arranque que no llega: arrancada la
// aplicación, sobra; si el arranque falla, se enseña ya, sin esperar su plazo.
const sinArranque = document.querySelector('[data-sin-arranque]');

bootstrapApplication(AppComponent, {
  providers: [
    // Angular 22 repinta sin zone.js, tras un evento de una plantilla o un
    // cambio en una señal, y cada componente, solo si cambia algo suyo
    // (OnPush): una entrada, un evento propio o de sus hijos, o una señal que
    // lee. Ninguno pide `Eager`: lo que pintan sale de señales o de sus propios
    // eventos, y lo que el servicio guarda fuera de señales se lee al abrir la
    // pantalla.
    //
    // En desarrollo repasa además todas las vistas cada segundo. Si alguna ya
    // no enseña lo que pintaría ahora, es que algo cambió sin avisar, y lo dice
    // en la consola (NG0100), que vigilan las comprobaciones.
    provideCheckNoChangesConfig({ exhaustive: true, interval: 1000 }),
    provideRouter(
      rutas,
      withHashLocation(),
      // Criterio de precarga: `app.routes`.
      withPreloading(PrecargarLasPublicas),
      // Una navegación fallida resuelve su promesa en vez de rechazarla:
      // rechazada, dejaría errores sin atender. El aviso y el reintento son de
      // `app.component.ts`.
      withRouterConfig({ resolveNavigationPromiseOnError: true })
    ),
    // Un error que nadie previó se escribe en la consola y se avisa, con
    // «Recargar» (`fallo-inesperado.ts`); también los sueltos y las promesas
    // rechazadas sin atender.
    { provide: ErrorHandler, useExisting: FalloInesperado },
    provideBrowserGlobalErrorListeners(),
    // Título de la pestaña según la pantalla.
    { provide: TitleStrategy, useExisting: TituloDeLaPantalla },
    // Una dirección con un «%» mal formado se lee igual. La ilegible, o la que
    // pide salidas que no hay, se trata como inexistente y se avisa.
    { provide: UrlSerializer, useExisting: DireccionTolerante },
    // El acceso se crea de nuevo si la dirección pide otro rol u otra fase.
    { provide: RouteReuseStrategy, useExisting: ReusoDeLaPantalla }
  ]
}).then(() => sinArranque?.remove(), err => {
  console.error(err);
  sinArranque?.setAttribute('data-fallido', '');
});
