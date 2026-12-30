/* Makes one self-contained example file with made-up data: node tools/build-demo.mjs <output>. Uses esbuild through npx. */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { read } from './files.mjs';
const js = execFileSync('npx', ['--yes', 'esbuild@0.25', 'js/app.js', '--bundle', '--format=iife', '--charset=utf8'], { cwd: fileURLToPath(new URL('../', import.meta.url)), maxBuffer: 1e8 });
let h = String(read('index.html')).replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n/, '').replace(/<link rel="(manifest|apple-touch-icon|icon)"[^>]*>\n/g, '').replace('<script src="js/theme.js"></script>\n', '');
h = h.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, f) => `<style>${read(f)}</style>`);
h = h.replace('<script type="module" src="js/app.js"></script>', () => `<script>window.DESK_DEMO=true</script>\n<script>${String(js).replace(/<\/script/g, '<\\/script')}</script>`);
writeFileSync(process.argv[2], h);
