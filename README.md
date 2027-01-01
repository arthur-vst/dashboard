# Desk

A private dashboard for the iPhone, in one page: notes, calendar, habits, focus, workouts, sleep, food and meal plans, caffeine, money, goals, a journal, people and birthdays, a weekly review, and a search over all of it. White or black, following the phone's appearance or your choice in Settings.

There is no account and no server. Everything you enter stays in the browser on your phone. One thing can leave it: when you tap to search packaged food, the words or barcode you typed go to [Open Food Facts](https://world.openfoodfacts.org), a public database. The page's security policy allows no other address. Clearing the browser's data deletes it, so save a copy now and then from Settings.

## How data gets in

- You type it. Notes understand plain writing, in English or French: `gym tomorrow 6pm`, `payer le loyer tous les mois le 3`.
- Your iPhone calendars come in through one Apple shortcut that you build once. It opens Desk with the events after `#h=` in the address, a part that browsers never send to a server. `guide.html` explains how to build it.
- A copy saved from Settings can be loaded again, on this phone or another.

- A meal can be described in your own words, `big plate of pasta with pesto, 2 eggs`. Desk estimates it on the phone from a built-in list of 292 foods and dishes. A photo of a meal goes to Claude through the share sheet, if you send it, and you paste the answer back.
- A nutrition label can be photographed. It is read on the phone.

## Try it

Add `?demo` to the address to see Desk with made-up data. Nothing is saved there.

## Made with

- Products: [Open Food Facts](https://world.openfoodfacts.org), under the Open Database License.
- Reading labels: [Tesseract.js](https://github.com/naptha/tesseract.js) 7 and its French data, in `vendor/tesseract/`, under the Apache License 2.0 (the data package is marked MIT).

## Working on it

Plain files and ES modules, with nothing to install or build. `docs/architecture.md` explains how the code is laid out and `docs/design.md` the choices behind it.

    npm run serve          serve the folder at http://localhost:8123
    npm test               tests of the calculations, in Node
    npm run browser        tests of the page, needs Playwright
    npm run stamp          after any change: tells phones there is a new version
    npm run demo out.html  one self-contained example file with made-up data

This repository is public. Never put real notes, names, calendars, balances or saved copies in it.
