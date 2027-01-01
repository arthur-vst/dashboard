/* Photos taken in the page. They stay on the phone: a label is read here, by a copy of Tesseract in vendor/, loaded only when one is scanned. */
/* Opens the camera, or the photo library. Call it from a tap. fn gets the picture. */
export function pick(fn, camera = true) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; if (camera) i.capture = 'environment';
  i.dataset.picker = ''; i.hidden = true; (document.querySelector('dialog[open]') || document.body).append(i);
  i.addEventListener('change', () => { const f = i.files[0]; i.remove(); if (f) fn(f); }); i.addEventListener('cancel', () => i.remove());
  i.click();
}
async function draw(file, most) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const k = Math.min(1, most / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c;
  } finally { URL.revokeObjectURL(url); }
}
/* A JPEG no larger than it needs to be, without the place it was taken. */
export async function small(file, most = 1600) {
  const c = await draw(file, most), b = await new Promise(r => c.toBlob(r, 'image/jpeg', .85));
  if (!b) throw Error('no picture'); return new File([b], 'meal.jpg', { type: 'image/jpeg' });
}
let engine = null;
async function load() {
  const at = f => new URL('vendor/tesseract/' + f, document.baseURI).href, { default: T } = await import(at('tesseract.esm.min.js'));
  const w = await T.createWorker('fra', 1, { workerPath: at('worker.min.js'), corePath: at('tesseract-core-simd-lstm.wasm.js'), langPath: at('').replace(/\/$/, ''), workerBlobURL: false });
  /* A label is one block of lines. */
  await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '0' }); return w;
}
/* The text in a picture. Throws when the reader cannot be loaded. */
export async function readText(file) {
  const c = await draw(file, 2000); engine = engine || load().catch(e => { engine = null; throw e; });
  const w = await engine; return (await w.recognize(c)).data.text;
}
