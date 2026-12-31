/* Writes the list of files and their mark into sw.js: node tools/stamp.mjs */
import { writeFileSync } from 'node:fs';
import { read, stamped } from './files.mjs';
writeFileSync(new URL('../sw.js', import.meta.url), String(read('sw.js')).replace(/const NAME = .*\nconst FILES = .*/, () => stamped()));
