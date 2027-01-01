import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PolivozService } from '../services/polivoz.service';
import { EncabezadoComponent, MIGA_DEL_SERVICIO } from './ui/encabezado.component';
import { IconoComponent } from './ui/icono.component';
import { PieComponent } from './ui/pie.component';
import { EntradaComponent } from './ui/entrada.component';
import { AhoraComponent } from './ui/ahora.component';
import { DesplegableComponent } from './ui/desplegable.component';
import { cifraConRotulo } from '../services/cifras';
import { CifrasComponent, cifraDelRol } from './ui/cifras.component';
import { CuentaDelServicioComponent } from './ui/cuenta-del-servicio.component';

// El Inicio de la Dirección: el estado de los comicios en «Ahora», sin acto,
// las cifras del servicio (comicios, personas, contribuciones y votos), la
// cuenta (lo facturado y la estimación de los comicios abiertos), la cadena de
// confianza y los accesos al marco del servicio y a los permisos.
//
// Sin cabecera de comicio, porque la Dirección no vota en ninguna casa, ni
// accesos a cada casa, porque atenderlas corresponde al Técnico.
@Component({
  selector: 'app-inicio-propietario',
  imports: [RouterLink, EncabezadoComponent, IconoComponent, PieComponent, EntradaComponent, AhoraComponent, DesplegableComponent, CuentaDelServicioComponent, CifrasComponent],
  template: `
    <div class="pantalla">
      <main class="cuerpo-pantalla">

        <app-encabezado [miga]="MIGA_DEL_SERVICIO" titulo="Estado del servicio" fraseEnNota
          frase="Fijas el marco en el que cada casa celebra sus comicios. Los comicios y sus fases son de cada organización." />

        <div class="mt-8 space-y-10">
          <!-- El estado de los comicios, en una línea y sin botón: atenderlos
               corresponde al Técnico. -->
          <app-ahora [ahora]="{ texto: estadoDeLosComicios(), acto: null }" />

          <!-- Se cuentan personas, no asientos facturados. Las dos columnas se
               limitan a «max-lg»: la consulta de contenedor va después de las
               de ventana en la hoja y, sin tope, anularía la de cuatro. -->
          <section aria-labelledby="actividad" class="@container filete">
            <h2 id="actividad" class="epigrafe mb-4">Actividad</h2>
            <ul app-cifras data-cifras class="grid grid-cols-1 @2xs:max-lg:grid-cols-2 lg:grid-cols-4 gap-x-6 lg:gap-x-8 gap-y-5" [cifras]="cifras()"></ul>
          </section>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-10">
            <section data-cuenta-del-servicio aria-labelledby="la-cuenta" class="filete">
              <h2 id="la-cuenta" class="epigrafe">La cuenta</h2>
              <div app-cuenta-del-servicio class="mt-3" [facturado]="servicio.importe(estado().liquidado)" [enCurso]="servicio.importe(estado().enCurso)"
                [liquidados]="estado().comiciosLiquidados" [enMarcha]="estado().comiciosEnCurso"></div>
              <app-desplegable nota="plegada" de="la-cuenta" class="mt-4">
                <p>Se cobra por comicio celebrado, no por mes, según su actividad. Sin actividad no hay coste.</p>
              </app-desplegable>
              <!-- Solo lleva al desglose: en papel no sale. -->
              <a data-no-imprimir routerLink="/servicio" fragment="precio" class="enlace-suave diana mt-3 dedo:mt-6 inline-flex items-center gap-2 text-pequeno font-medium">
                El desglose, comicio a comicio
                <app-icono nombre="flecha-derecha" [tamano]="16" clase="flecha" />
              </a>
            </section>

            <!-- Cuántas personas hay en cada eslabón de la cadena en todo el
                 servicio, que es asunto de la Dirección. -->
            <section aria-labelledby="la-cadena" class="filete">
              <h2 id="la-cadena" class="epigrafe">Cadena de confianza</h2>
              <div class="@container mt-3">
                <ul app-cifras data-reparto class="grid grid-cols-1 gap-y-4 @3xs:grid-cols-2 @3xs:gap-x-6 @md:grid-cols-4" [cifras]="reparto()"></ul>
              </div>
            </section>
          </div>

          <section aria-labelledby="lo-que-diriges" class="filete">
            <h2 id="lo-que-diriges" class="epigrafe mb-4">Lo que diriges</h2>
            <ul role="list" class="filas-separadas">
              <li app-entrada titulo="Configura el servicio" ruta="/servicio" icono="engranaje">
                Fija el precio con su moneda y el marco de participación en el que cada Anfitrión configura sus comicios.
              </li>
              <li app-entrada titulo="Administra los permisos" ruta="/permisos" icono="llave"
                porque="El poder se reparte para que ningún rol concentre el arbitraje.">
                Nombra Técnicos, o devuélvelos a Participante.
              </li>
            </ul>
          </section>
        </div>

      </main>

      <app-pie />
    </div>
  `
})
export class InicioPropietarioComponent {
  readonly MIGA_DEL_SERVICIO = MIGA_DEL_SERVICIO;
  servicio = inject(PolivozService);
  estado = this.servicio.estadoServicio;

  // El estado de los comicios, el «Ahora» de la Dirección. Cuenta todas las
  // incidencias, y no todas las resuelve un Técnico (las hay de su Anfitrión y
  // de la casa): por eso dice «incidencias», como el «en orden» de Espacios, y
  // no «la visita de un Técnico». El detalle no sale aquí: se dice quién lo ve,
  // si queda algún Técnico.
  readonly estadoDeLosComicios = computed(() => {
    const n = this.servicio.comiciosConIncidencias(), total = this.servicio.comiciosDelServicio().length;
    if (!n) return total === 1 ? 'El único comicio está en orden.' : `Los ${total} comicios están en orden.`;
    const cuantos = total === 1 ? 'El único comicio tiene incidencias.'
      : n === 1 ? `Tiene incidencias uno de los ${total} comicios.` : `Tienen incidencias ${n} de los ${total} comicios.`;
    return this.servicio.hayRolDelServicio('Técnico') ? `${cuantos} El detalle lo ve un Técnico en su parte de guardia.` : cuantos;
  });

  readonly cifras = computed(() => {
    const e = this.estado();
    return [
      cifraConRotulo(e.comicios, 'comicio desplegado', 'comicios desplegados'),
      cifraConRotulo(e.personas, 'persona registrada', 'personas registradas'),
      cifraConRotulo(e.publicaciones, 'contribución firmada', 'contribuciones firmadas'),
      cifraConRotulo(e.votos, 'voto emitido', 'votos emitidos')
    ];
  });

  // La cadena de confianza del servicio, de arriba abajo, con el rótulo que
  // concuerda con su cifra («1 Técnico»). Sin Técnicos nadie visita las casas
  // ni despliega otras, y nombrar otro Anfitrión queda en manos de la
  // Dirección: un cero ahí es una falta. Acaba en quienes tienen voto, cargos
  // incluidos; por eso no se rotulan «Participantes», que es otra cifra en
  // Permisos.
  readonly reparto = computed(() => {
    const r = this.servicio.reparteDelServicio();
    return [
      cifraDelRol(r.tecnicos, 'Técnico', r.tecnicos === 0),
      cifraDelRol(r.anfitriones, 'Anfitrión'),
      cifraDelRol(r.gestores, 'Gestor'),
      cifraConRotulo(r.participantes, 'con voto', 'con voto')
    ];
  });
}
