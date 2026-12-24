// À lancer avant chaque mise en ligne : liste les fichiers du site et leurs empreintes dans sw.js.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), files = {}; let size = 0;
const walk = d => { for (const f of readdirSync(root + d, { withFileTypes: true })) { const p = d + f.name; if (f.isDirectory()) { if (f.name !== 'tools' && !f.name.startsWith('.')) walk(p + '/'); } else if (/\.(html|css|js|json|webp|png|glb|webmanifest)$/.test(p) && !['sw.js', 'package.json'].includes(p)) { let b = readFileSync(root + p); if (/\.(html|css|js|json|webmanifest)$/.test(p)) b = Buffer.from(b.toString().replaceAll('\r\n', '\n')); files[p] = createHash('sha1').update(b).digest('hex').slice(0, 10); size += b.length; } } };
walk('');
writeFileSync(root + 'sw.js', readFileSync(root + 'tools/sw.template.js', 'utf8').replace('/*FILES*/{}', () => JSON.stringify(files, null, 1)));
console.log(Object.keys(files).length, 'fichiers,', (size / 1e6).toFixed(1), 'Mo');
