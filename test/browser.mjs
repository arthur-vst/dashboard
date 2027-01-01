/* Drives the whole page in a real browser: node test/browser.mjs [name of one file]. Needs Playwright. Starts its own server. */
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
process.env.TZ = 'Europe/Paris';
let pw; try { pw = await import('playwright'); } catch (e) { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const port = 8200 + process.pid % 500, url = `http://localhost:${port}/`, here = new URL('./browser/', import.meta.url), only = process.argv[2];
const server = spawn(process.execPath, [new URL('../tools/serve.mjs', import.meta.url).pathname, port], { stdio: 'inherit' });
const b = await (pw.chromium || pw.default.chromium).launch(); let failed = 0;
const run = async (file, name, fn) => {
  const errors = [], c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, timezoneId: 'Europe/Paris', acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] });
  c.setDefaultTimeout(8000);
  c.on('page', p => { p.on('pageerror', e => errors.push('page error: ' + e.message)); p.on('console', m => m.type() === 'error' && errors.push('console: ' + m.text())); p.on('request', r => { if (!r.url().startsWith(url) && !(r.url().startsWith('https://world.openfoodfacts.org/') && name.startsWith('open food facts')) && !/^(blob|data):/.test(r.url())) errors.push('left the page: ' + r.url()); }); });
  let e = null; try { const page = await c.newPage(); await fn({ page, url, assert, newPage: () => c.newPage(), context: c }); if (errors.length) throw Error(errors.join('\n')); } catch (x) { e = x; failed++; }
  console.log(e ? 'FAIL' : 'ok  ', file, '-', name, e ? '\n     ' + String(e.message).split('\n').slice(0, 10).join('\n     ') + '\n     ' + (String(e.stack).match(/test\/browser\/\S+/) || '') : ''); await c.close();
};
const jobs = [];
for (const f of readdirSync(here).filter(f => f.endsWith('.mjs') && (!only || f.startsWith(only)))) for (const [n, fn] of Object.entries((await import(new URL(f, here))).default)) jobs.push([f, n, fn]);
await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) await run(...jobs.shift()); }));
await b.close(); server.kill(); process.exit(failed ? 1 : 0);
