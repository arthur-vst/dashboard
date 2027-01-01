# Desk: design

Approved in conversation on 30 December 2026.

**Why:** one place on an iPhone for tasks (instead of paper post-its), calendar, habits, workouts, sleep, food and money, fed by the iPhone Health app, with the data staying on the phone.

**Approaches**
- Web page plus an Apple shortcut (picked): free, no Mac. Updates when the shortcut is tapped.
- Native iPhone app: reads Health directly, but needs a Mac and a paid developer account to be reliable.
- Private online page: allows Gmail, Finary and an AI coach, but the data is not local.

**How data arrives:** the shortcut reads Health and Calendar, writes one line per sample
(`metric | start | end | value`), and opens the page with those lines after `#h=`. Browsers never send that part of an address to the server. The page stores it in the browser and clears the address.

**Rules**
- Never show missing data as zero. Show what was rejected in an import.
- A night belongs to the day of waking up. Overlapping sleep records are merged, not added.
- Water added by tapping is added to the water from Health.
- Low energy keeps important and timed tasks. The rest wait for tomorrow, and nothing is deleted.
- The page's security policy blocks it from sending data anywhere.

**Not included:** bank sync, Gmail, AI coach, writing to Health or Calendar, notifications.

**Look (changed 30 December 2026):** white, or black when the iPhone is in dark mode, in the spirit of Trade Republic: large plain numbers, pill buttons, simple lists, the iPhone's own font. Thin type: regular for large numbers and text, medium for headings. Color only for up, down, delete and the battery (green from 80 up, yellow from 20 down, red from 10 down). Categories are told apart by a letter and their name.

**Meals (added 30 December 2026):** the user's own app Ticket Macro, moved into Body next to Food. Recipes, prices and the planner are its original code in `meals.js`; the screens are redrawn in Desk's look.
- One set of daily goals, shared with Food. Lunch and dinner together cover the whole goal, as in the original.
- A swap never brings back the meal being replaced (the original could).
- The original asked Claude for recipes directly. A public page cannot hold a key and Desk sends nothing, so the request is copied and the answer pasted.

**Rebuilt (31 December 2026):** the user asked to drop the Health import, keep only the calendars, and rebuild the app freely. This replaces what is said above about Health.
- The shortcut sends one line per event: `start | end | calendar | title`. Lines from the old Health shortcut are skipped quietly.
- Sleep, food, water and weight are typed in. Figures that came from Health earlier became ordinary entries.
- Five tabs: Today, Notes, Calendar, Body, Life. Life holds money, goals, habits, journal, focus, people and the review.
- Desk writes to the iPhone calendar only through a file the person opens.
- Undo takes back one change and leaves what was done since. Each window takes in what another one saved before it saves.
- Patterns ("what went together") need at least 10 days on each side and are never called a cause.

**Caffeine (added 1 January 2027):** the user asked for a calculator like the one at dabov.us, with presets for espresso, Red Bull, Monster and a 200 mg pill.
- Same model: a drink counts in full at once, then halves every 7, 5 or 3.5 hours. The last call is the latest time for one more that leaves 50 mg or less at bedtime.
- Unlike the original, drinks are saved by day, what is left from the days before counts, and the last call is given for each preset.
- Red Bull (250 ml) and Monster (500 ml) are the European cans, 32 mg per 100 ml. The 400 mg a day comes from EFSA.
- It is the last of the five tabs in Body, as the user asked, with a row on Today.
- Its day runs from 04:00 to 04:00. Bedtime follows the nights entered in Sleep until one is set.

**Estimates, products and labels (added 1 January 2027):** the user asked to describe a meal roughly and get its calories, by text or by photo, to connect the food list to a public database for the French market, and to scan a label so nothing is guessed.
- Text is estimated on the phone, from typical foods and portions in `dishes.js`. Words it does not know are named, never silently dropped. The range is a rule of thumb: 25% either way for an assumed portion, 10% for a typed weight.
- A page without a server cannot recognise a photo, and a public page cannot hold a key. The photo is shared to Claude and the answer pasted back.
- Products come from Open Food Facts, limited to those sold in France. This is the first thing Desk sends anywhere. It takes a tap and sends only what was typed in the search.
- A label is typed in: calories, protein, carbs, fat and fibre for 100 g, and the weight eaten. A camera reader was built first and taken out the same day, at the user's request. Figures that do not add up (4, 4, 9 and 2 kcal a gram) are pointed out. Fibre as the fourth macro is our reading of "4 macros".
- Fibre is shown for the day where foods say it. It has no goal and is not in the planner.
- Ciqual, the French reference table, was not reachable when this was built.

**Calendar connection (changed 1 January 2027):** the user asked for Desk to just ask for reading permission, or a faster way to connect.
- A web page cannot ask an iPhone for its calendars: only apps can. Shortcuts is an app, so a ready-made shortcut asks instead. The guide starts with it: add, allow, done.
- The file must be signed with Apple's tool on a Mac. An unsigned one is refused, so a test checks the signature.
- Signing in to Google was set aside: it needs a Google project, lets Desk talk to one more site, asks again when its access runs out, and misses calendars that are not in Google.
- The hand-built steps stay, folded, in case the file is refused.
