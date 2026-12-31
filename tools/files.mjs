/* Every file the page needs, and a mark that changes when any of them does. */
import { readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url), walk = d => readdirSync(new URL(d, root), { withFileTypes: true }).flatMap(f => f.isDirectory() ? walk(d + f.name + '/') : [d + f.name]);
export const read = f => readFileSync(new URL(f, root));
export const files = () => ['index.html', 'guide.html', 'guide.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png', ...walk('css/').sort(), ...walk('js/').sort()];
export function stamped() {
  const l = files(), h = createHash('sha256'); for (const f of l) h.update(f).update(read(f));
  return `const NAME = 'desk-${h.digest('hex').slice(0, 10)}';\nconst FILES = ${JSON.stringify(['./', ...l])};`;
}
