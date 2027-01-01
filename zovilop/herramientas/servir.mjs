// Sirve la DEMO con `ng serve` en segundo plano y espera a que responda. Lo
// usan los trabajos de la CI que abren un navegador.
//
// Sirve en el puerto de `ZOVILOP_URL` (por defecto, el de `npm run dev`). El
// servidor sigue en pie al salir este guion, y su salida va al registro.
//
//   node herramientas/servir.mjs <registro>
//
// Sale con 0 en cuanto responde. Sale con 1 si en el puerto ya contestaba otro
// servidor, que no sería el de este árbol, y también si el servidor termina o
// no responde en tres minutos: entonces enseña el registro y apaga el servidor.
import { openSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { URL as DEMO } from '../pruebas/comun.mjs';
import { parar } from './argumentos.mjs';
import { NG } from './construir.mjs';

const registro = process.argv[2];
if (!registro || process.argv.length > 3) parar('Pide un registro, y nada más: node herramientas/servir.mjs <fichero>');

const PLAZO_MS = 3 * 60_000;
const puerto = new globalThis.URL(DEMO).port || '80';
const responde = () => fetch(DEMO, { signal: AbortSignal.timeout(2000) }).then((r) => r.ok, () => false);

if (await responde()) parar(`En ${DEMO} ya contesta otro servidor: las comprobaciones no mirarían esta aplicación.`, 1);

const salida = openSync(registro, 'w');
// La CLI de Angular (`NG`), con este mismo Node. En su propio grupo, para
// pararlo entero si no responde, y sin esperarlo: sigue sirviendo cuando este
// guion termina. En Windows no hay grupos, y se para el proceso.
const enGrupo = process.platform !== 'win32';
const servidor = spawn(process.execPath, [NG, 'serve', '--port', puerto], {
  cwd: fileURLToPath(new globalThis.URL('..', import.meta.url)), detached: true, stdio: ['ignore', salida, salida]
});
servidor.unref();
// Si termina o no llega a arrancar, no hay nada que esperar: se dice enseguida,
// con lo que dijo. Sin oír `error`, el guion acabaría en una excepción.
const termina = new Promise((listo) => {
  servidor.on('exit', (codigo, senal) => listo(senal ? `por ${senal}` : `con ${codigo}`));
  servidor.on('error', (e) => listo(`sin arrancar (${e.message})`));
});

const desde = Date.now();
while (Date.now() - desde < PLAZO_MS) {
  if (await responde()) {
    console.log(`En pie a los ${Math.ceil((Date.now() - desde) / 1000)}s.`);
    process.exit(0);
  }
  const fin = await Promise.race([termina, new Promise((listo) => setTimeout(() => listo(null), 1000))]);
  if (fin) parar(`El servidor terminó ${fin} a los ${Math.ceil((Date.now() - desde) / 1000)}s, sin llegar a responder. Lo que dijo:\n${readFileSync(registro, 'utf8')}`, 1);
}
console.error('No respondió en tres minutos. Lo que dijo:');
console.error(readFileSync(registro, 'utf8'));
try { if (enGrupo) process.kill(-servidor.pid); else servidor.kill(); } catch { /* ya no está */ }
process.exit(1);
