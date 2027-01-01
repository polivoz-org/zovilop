import { Injectable, signal } from '@angular/core';
import type { Rol } from '../../services/tipos';

// Adónde iba quien llegó sin sesión, para no acabar en el Inicio al acceder.
// El guardián apunta la dirección pedida y los roles que la abren; el acceso la
// recoge una vez al entrar y mientras tanto señala esos roles.
class Destino {
  private pendiente: string | null = null;
  // Los roles que abren la dirección pendiente; null si la abre cualquiera.
  readonly roles = signal<readonly Rol[] | null>(null);
  // Cómo se llama, para decirlo; null si no hay nada pendiente o no tiene nombre.
  readonly nombre = signal<string | null>(null);

  apuntar(url: string, roles: readonly Rol[] | null = null, nombre: string | null = null) {
    this.pendiente = url;
    this.roles.set(roles);
    this.nombre.set(nombre);
  }

  // Lo pendiente, para el retrato del acceso (`Historial`); null si no hay.
  apuntado(): { url: string; roles: readonly Rol[] | null; nombre: string | null } | null {
    return this.pendiente === null ? null : { url: this.pendiente, roles: this.roles(), nombre: this.nombre() };
  }

  // La dirección pendiente, que deja de estarlo; o la de siempre.
  tomar(porDefecto: string): string {
    const url = this.pendiente;
    this.olvidar();
    return url ?? porDefecto;
  }

  // Al salir del acceso sin entrar: una entrada posterior desde la portada no
  // debe llevar a un enlace antiguo.
  olvidar() {
    this.pendiente = null;
    this.roles.set(null);
    this.nombre.set(null);
  }
}

@Injectable({ providedIn: 'root' })
export class DestinoTrasEntrar extends Destino {}

// Lo mismo para el Técnico que pide una sala de casa sin estar en ninguna: va a
// la lista de casas y, al acceder a una, a la sala.
@Injectable({ providedIn: 'root' })
export class DestinoTrasAcceder extends Destino {}
