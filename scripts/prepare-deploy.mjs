import { cpSync, existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist');
const standalone = path.join(root, '.next', 'standalone');
const standaloneServer = path.join(dist, 'server.js');

if (!existsSync(path.join(standalone, 'server.js'))) {
  throw new Error('Brak samodzielnego serwera Next.js. Uruchom ponownie next build.');
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync(standalone, dist, { recursive: true, dereference: true });
rmSync(path.join(dist, 'data'), { recursive: true, force: true });
cpSync(path.join(root, '.next', 'static'), path.join(dist, '.next', 'static'), {
  recursive: true,
});

if (existsSync(path.join(root, 'public'))) {
  cpSync(path.join(root, 'public'), path.join(dist, 'public'), { recursive: true });
}

renameSync(standaloneServer, path.join(dist, 'boot.js'));
console.log('Samodzielny pakiet Elarion jest gotowy: dist/boot.js');
