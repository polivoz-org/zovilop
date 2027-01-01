// `npm run build`: la compilación de producción, la que se publica, con la CLI
// de Angular del proyecto y el Node en curso.
//
//   node herramientas/construir.mjs [lo demás, para `ng build`]
//
// La compilación de las comprobaciones (`compilarProduccion`, en
// `pruebas/comun.mjs`) toma de aquí la misma CLI.
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

// La CLI de Angular del proyecto, para ejecutarla con el Node en curso:
// en Windows, `npx` y `npm` son un `.cmd`, que `spawn` no admite
// sin otro intérprete. La usan esta orden, `compilarProduccion` y
// `herramientas/servir.mjs`.
export const NG = join(RAIZ, 'node_modules', '@angular', 'cli', 'bin', 'ng.js');

// Solo como orden, no al importarla (`compilarProduccion` la importa). Sale con
// lo que salga `ng build`, para que quien la lance sepa si no compila.
if (import.meta.main) {
  const r = spawnSync(process.execPath, [NG, 'build', ...process.argv.slice(2)], { cwd: RAIZ, stdio: 'inherit' });
  process.exit(r.status ?? 1);
}
