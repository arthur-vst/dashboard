/* What the person recorded about a day. Null means nothing was recorded, which is never the same as zero. Pure. */
const at = (S, d) => S.days[d] || {};
export const waterOf = (S, d) => at(S, d).water || null;
export const foodOf = (S, d, k) => { const f = (at(S, d).food || []).filter(x => x[k] !== null && x[k] !== undefined); return f.length ? f.reduce((n, x) => n + x[k], 0) : null; };
export const sleepOf = (S, d) => at(S, d).sleep || null;
