import type { Rol } from '../services/tipos.ts';

// Fichero y título de cada manual por dirección. Solo datos: las rutas lo leen
// para el título de la pestaña sin cargar el manual ni su intérprete de
// Markdown en el paquete inicial.
//
// Las direcciones son legibles (/#/manual/participante) porque se comparten.
export const MANUALES: Readonly<Record<string, { md: string; titulo: string }>> = {
  'indice': { md: 'README.md', titulo: 'Manuales de uso' },
  'participante': { md: 'participante.md', titulo: 'Manual del Participante' },
  'gestor': { md: 'gestor.md', titulo: 'Manual del Gestor' },
  'anfitrion': { md: 'anfitrion.md', titulo: 'Manual del Anfitrión' },
  'tecnico': { md: 'tecnico.md', titulo: 'Manual del Técnico' },
  'propietario': { md: 'propietario.md', titulo: 'Manual del Propietario' }
};

// El ancla con que GitHub enlaza un título, sacada del texto que se lee: en
// minúsculas, sin puntuación, con guiones en vez de espacios y con sus tildes.
// Con ella el manual traduce cada remisión «(#un-apartado)» a su sección, y
// `compila` comprueba que cada una lleva a una que existe: una regla sola, en
// este módulo que Node carga tal cual.
export function anclaDeGitHub(titulo: string): string {
  return titulo.trim().toLowerCase().replace(/[^\p{L}\p{N}\- _]/gu, '').replace(/ /g, '-');
}

// La entrada de una dirección, si existe. Propiedad propia, no `in`:
// «constructor» no es un manual.
export function entradaDelManual(clave: string): { md: string; titulo: string } | undefined {
  return Object.hasOwn(MANUALES, clave) ? MANUALES[clave] : undefined;
}

// El manual de cada rol, para la ayuda y el menú de la cuenta: todos tienen
// el suyo.
const MANUAL_DEL_ROL: Readonly<Record<Rol, string>> = {
  'Participante': 'participante',
  'Gestor': 'gestor',
  'Anfitrión': 'anfitrion',
  'Técnico': 'tecnico',
  'Propietario': 'propietario'
};
// Sin rol (la sesión acaba de cerrarse), el de quien participa.
export function manualDelRol(rol: Rol | null): string {
  return MANUAL_DEL_ROL[rol ?? 'Participante'];
}
