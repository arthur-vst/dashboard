/* Taking one change back, and putting two windows together. Pure. */
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
/* Lists as [key, item]: by id, by day, or by what an item says when some have neither. The same way for all of them. */
function keyed(lists) {
  const by = ['id', 'd'].find(k => lists.every(l => l.every(x => isObj(x) && x[k] !== undefined) && new Set(l.map(x => x[k])).size === l.length));
  return lists.map(l => { const n = {}; return new Map(l.map(x => { if (by) return [x[by], x]; const s = JSON.stringify(x); n[s] = (n[s] || 0) + 1; return [n[s] + s, x]; })); });
}
/* Undoes only what one change did. before and after are the state around that change, now is the present one:
   whatever was written since stays, and wins where both touched the same thing. */
export function takeBack(before, after, now) {
  if (same(before, after)) return now; if (same(now, after)) return before;
  if (isObj(before ?? {}) && isObj(after) && isObj(now) && before !== null) {
    const was = before || {}, out = {};
    for (const k of new Set([...Object.keys(now), ...Object.keys(was)])) { const v = takeBack(was[k], after[k], now[k]); if (v !== undefined) out[k] = v; }
    return before || Object.keys(out).length ? out : undefined;
  }
  if (Array.isArray(before) && Array.isArray(after) && Array.isArray(now)) {
    const [b, a, n] = keyed([before, after, now]), out = [];
    for (const [k, v] of n) if (b.has(k) || !a.has(k)) out.push([k, takeBack(b.get(k), a.get(k), v)]);
    /* What the change removed goes back behind the item it followed. */
    let last = null;
    for (const [k, v] of b) { if (!a.has(k) && !n.has(k)) out.splice(last === null ? 0 : out.findIndex(x => x[0] === last) + 1, 0, [k, v]); if (out.some(x => x[0] === k)) last = k; }
    return out.map(x => x[1]);
  }
  return now;
}
