/* The Body tab: five parts behind one switch. The last part shown opens again. */
import { page, seg, on, ui, go } from '../core/ui.js';
const PARTS = { training: 'Training', sleep: 'Sleep', food: 'Food', meals: 'Meals', caffeine: 'Caffeine' }, views = {};
/* bodyPart('sleep', () => html), called by each part. */
export const bodyPart = (id, view) => { views[id] = view; };
page('body', { tab: 'body', name: 'Body', view: at => { const id = PARTS[at.id] ? at.id : ui.part || 'training'; ui.part = id; return `<h1>Body</h1>${seg('body-part', PARTS, id)}${views[id] ? views[id]() : ''}`; } });
on('body-part', b => { ui.part = b.dataset.id; go('body', { id: b.dataset.id }); });
