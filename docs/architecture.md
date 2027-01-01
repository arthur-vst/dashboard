# How Desk is built

A page with no build step and no dependencies, served as plain files from this folder. Code is ES modules.

- `js/core/` is shared by everything. `util.js`, `parse.js`, `plan.js`, `merge.js` and `tidy.js` are pure and tested in Node. `tidy.js` gives every loaded value its right type. `merge.js` takes back one change without touching later ones, and puts two open windows together. `store.js` holds the data (`S`) and its whole shape in `blank()`. `ui.js` has navigation, sheets, undo and the small HTML pieces. `charts.js` has bars and a line.
- `js/logic/` is pure logic for one subject. It takes `S` as an argument and never touches the page.
- `js/features/` has one file per subject. It registers its pages, Today cards, Life rows, search and sample data with the functions in `ui.js`.
- `css/core.css` is the shared look; other files hold what one feature needs.

**Rules**
- `S` is replaced on undo and loading. Import it (`import { S } from '../core/store.js'`) and read it when a function runs. Never keep a reference to it or to anything in it across a change, and never read it while a module loads.
- Change data only inside `commit(fn)` or `change(message, fn)`. Use `change` for anything that finishes, removes or replaces something, so it can be undone.
- Everything the person or a calendar wrote goes through `esc()` before it becomes HTML.
- The page talks to one site, Open Food Facts, only when the person taps to search it, and only from `js/core/openfood.js`. It sends the words or barcode typed, nothing from `S`. The security policy blocks every other address, and nothing may weaken that.
- `vendor/` holds the label reader. It is loaded on the first scan, from this site, and is not in the list `sw.js` keeps from the start.
- Several windows can be open: the shortcut opens a new one each time. `save()` and every tap first take in what another window saved (`catchUp()`), so look things up in `S` by id when a handler runs.
- Missing is never shown as zero.
- After a change, run `node tools/stamp.mjs`, or phones keep the old version. A test checks it.

**Shared across features**
- Actions: `edit` (data-id: note), `done` (data-id: note), `habit-tick` (data-id), `go` (data-page, data-id).
- `js/features/notes.js` exports `capture(placeholder, day)` and `noteRow(task)`.
- `js/features/focus.js` exports `startFocus({ task, text, mins })`.
- `js/features/habits.js` exports `habitRows(day)`.
- `js/features/body.js` exports `bodyPart(id, view)`.
- `js/logic/body.js`: `waterOf`, `foodOf`, `sleepOf`.
- `js/logic/goals.js`: `progress(S, goal, today)` gives `{ share: 0-1 | null, text, pace: 'ahead' | 'on track' | 'behind' | null }`.
- `js/logic/money.js`: `monthly(sub)`, `nextPayment(sub, today)`.
- `js/logic/people.js`: `birthdays(S, today)` gives `[{ person, d, age | null }]` in order.
