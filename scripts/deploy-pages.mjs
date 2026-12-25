// Pages necesita su propio directorio fuera del proyecto para no usar la configuración del Worker de Vite.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
if (args.length && (args.length !== 1 || args[0] !== '--dry-run')) throw new Error('Solo se admite --dry-run.');
execFileSync(process.execPath, ['scripts/check-release.mjs'], { stdio: 'inherit' });

// Un build local sin Firebase sirve para pruebas, pero dejaría a todos sin ingreso en Pages.
const html = readFileSync('dist/client/index.html', 'utf8');
const entrada = html.match(/src="\/(assets\/index-[\w-]+\.js)"/)?.[1];
if (!entrada) throw new Error('No se encontró el módulo principal de la aplicación.');
const js = readFileSync(join('dist/client', entrada), 'utf8');
const proyecto = JSON.parse(readFileSync('dist/tulistanegra/wrangler.json', 'utf8')).vars.FIREBASE_PROJECT_ID;
// Vite incrusta la cadena de configuración como argumento de JSON.parse. Nunca ejecutar el bundle ni imprimir sus valores.
const configuraciones = [...js.matchAll(/JSON\.parse\(([`'])(\{[^{}`']+\})\1\)/g)];
const configurado = configuraciones.some(([, , texto]) => {
  try {
    const config = JSON.parse(texto);
    return config.projectId === proyecto && ['apiKey', 'authDomain', 'appId'].every(campo =>
      typeof config[campo] === 'string' && config[campo].trim() && !/[<>]/.test(config[campo]));
  } catch {
    return false;
  }
});
if (!proyecto || !configurado) {
  throw new Error('Falta Firebase en el cliente. Vuelve a compilar con VITE_FIREBASE_CONFIG del proyecto del Worker.');
}

const directorio = mkdtempSync(join(tmpdir(), 'tulistanegra-'));
try {
  const salida = join(directorio, 'salida');
  cpSync('dist/client', salida, { recursive: true });
  for (const archivo of ['_worker.js', '_routes.json']) cpSync(join('pages', archivo), join(salida, archivo));
  cpSync('pages/wrangler.jsonc', join(directorio, 'wrangler.jsonc'));
  if (args.includes('--dry-run')) console.log('Paquete de Pages preparado. No se ha publicado.');
  else execFileSync(process.execPath, [resolve('node_modules/wrangler/bin/wrangler.js'), 'pages', 'deploy', '--branch', 'main'], {
    cwd: directorio, stdio: 'inherit',
  });
} finally {
  rmSync(directorio, { recursive: true, force: true });
}
