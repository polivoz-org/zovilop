import { Component, computed, input } from '@angular/core';

// Una cifra larga (la huella SHA-256 de un documento) en grupos de ocho, para
// compararla, partiendo renglón solo entre grupos.
//
// Entre grupos no hay caracteres (margen y <wbr>): se copia la cifra entera,
// comparable con `sha256sum`.
@Component({
  selector: 'app-en-grupos',
  host: { 'data-en-grupos': '' },
  template: `@for (g of grupos(); track $index) {@if (!$first) {<wbr>}<span>{{ g }}</span>}`,
  styles: [`:host > span:not(:last-of-type) { margin-inline-end: 0.4em; }`]
})
export class EnGruposComponent {
  readonly texto = input.required<string>();
  readonly grupos = computed(() => this.texto().match(/.{1,8}/g) ?? []);
}
