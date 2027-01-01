import test from 'node:test';
import assert from 'node:assert/strict';
import { read, files, stamped } from '../tools/files.mjs';
test('sw.js lists every file in its current state (run: node tools/stamp.mjs)', () => { assert.ok(String(read('sw.js')).includes(stamped())); });
test('the page can only reach Open Food Facts, from one file', () => {
  assert.match(String(read('index.html')), /connect-src https:\/\/world\.openfoodfacts\.org; /);
  assert.match(String(read('index.html')), /default-src 'none'; script-src 'self'/);
  for (const f of files().filter(f => f.startsWith('js/') && f !== 'js/core/openfood.js')) assert.ok(!/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|\beval\(|new Function/.test(String(read(f))), f);
});
