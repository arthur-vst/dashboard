/* The only file that talks to the internet: Open Food Facts, a public database of packaged food, when the person taps to search it.
   It sends the words or the barcode being looked for and nothing else: no cookie, no address of this page. The security policy allows no other site. */
import { products, product } from '../logic/label.js';
const SITE = 'https://world.openfoodfacts.org/', FIELDS = 'code,product_name,product_name_fr,brands,serving_quantity,nutriments';
async function get(path, params) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 15000);
  try { return await fetch(SITE + path + '?' + new URLSearchParams(params), { signal: c.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); } finally { clearTimeout(t); }
}
/* Products sold in France whose name fits, the most scanned first. Throws when the site does not answer. */
export async function searchProducts(words) {
  const r = await get('cgi/search.pl', { search_terms: words, search_simple: 1, action: 'process', json: 1, page_size: 20, sort_by: 'unique_scans_n', tagtype_0: 'countries', tag_contains_0: 'contains', tag_0: 'france', fields: FIELDS });
  if (!r.ok) throw Error('status ' + r.status);
  return products((await r.json()).products);
}
/* The product with this barcode, or null when it is not there. */
export async function productByCode(code) {
  const r = await get(`api/v2/product/${code}.json`, { fields: FIELDS });
  if (r.status === 404) return null;
  if (!r.ok) throw Error('status ' + r.status);
  const j = await r.json(); return j.product ? product({ ...j.product, code }) : null;
}
