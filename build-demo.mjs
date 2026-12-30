/* Makes one self-contained example file with made-up data: node build-demo.mjs <output> */
import { readFileSync as r, writeFileSync } from 'node:fs';
const f = n => r(new URL(n, import.meta.url), 'utf8');
let h = f('index.html').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n/, '').replace(/<link rel="(manifest|apple-touch-icon|icon)"[^>]*>\n/g, '');
h = h.replace('<link rel="stylesheet" href="style.css">', () => `<style>${f('style.css')}</style>`);
h = h.replace('<script src="logic.js"></script>', () => `<script>window.DESK_DEMO=true</script><script>${f('logic.js')}</script>`);
for (const n of ['meals.js', 'sample.js', 'app.js']) h = h.replace(`<script src="${n}"></script>`, () => `<script>${f(n)}</script>`);
writeFileSync(process.argv[2], h);
