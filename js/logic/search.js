/* Pages and actions that can be found by typing a word for them, in English or French. Pure. */
import { plain } from '../core/util.js';

/* [page id, words, id parameter, name when it is a part of a page] */
export const PAGES = [
  ['today', 'today home energy battery aujourd\'hui accueil'], ['notes', 'notes tasks todo to do list taches post-it'], ['calendar', 'calendar agenda events calendrier month mois'],
  ['habits', 'habits streak habitudes'], ['focus', 'focus timer pomodoro concentration minuteur'], ['body', 'training workout gym sport exercise weight entrainement muscu poids', 'training', 'Training'],
  ['body', 'sleep night bed sommeil nuit dormir', 'sleep', 'Sleep'], ['body', 'food calories kcal protein carbs fat water drink eat manger nourriture eau', 'food', 'Food'], ['body', 'meals recipes menu shopping cook cuisine recettes courses repas', 'meals', 'Meals'],
  ['body', 'caffeine coffee espresso red bull redbull monster pill drink cafe cafeine pilule', 'caffeine', 'Caffeine'],
  ['life', 'life vie'], ['money', 'money balance account savings bank subscriptions argent compte banque epargne abonnements'], ['goals', 'goals targets objectifs buts'], ['journal', 'journal diary mood humeur carnet'],
  ['people', 'people birthday gifts friends family contacts anniversaires cadeaux amis'], ['review', 'review recap week month year stats patterns bilan semaine'], ['settings', 'settings options appearance calendars reglages parametres']
].map(([page, words, id, name]) => ({ page, words, id, name }));

export const COMMANDS = [
  { act: 'dark', title: 'Use the dark appearance', words: 'dark black night theme appearance sombre noir' }, { act: 'light', title: 'Use the light appearance', words: 'light white theme appearance clair blanc' },
  { act: 'auto', title: 'Follow the iPhone appearance', words: 'automatic auto theme appearance automatique' }, { act: 'copy', title: 'Save a copy of your data', words: 'backup back up copy save export sauvegarde copie' },
  { act: 'load', title: 'Load a copy of your data', words: 'backup load restore import charger copie' }, { act: 'water', title: 'Add 250 ml of water', words: 'add water drink glass boire eau verre' },
  { act: 'focus', title: 'Start a focus session', words: 'focus start timer pomodoro concentration' }, { act: 'person', title: 'Add a person', words: 'add person people birthday friend ajouter personne anniversaire' },
  { act: 'ritual', title: 'Prepare next week', words: 'ritual sunday plan prepare week next rituel dimanche preparer semaine' }, { act: 'update', title: 'Update the calendars now', words: 'update refresh calendar shortcut sync actualiser calendrier raccourci' },
  { act: 'hide', title: 'Hide or show amounts', words: 'hide show amounts money private masquer montants argent' }
];

/* Every typed word must start one of the words. One letter is too little to go on. */
export const matches = (words, q) => { const w = plain(words).split(/[\s']+/), l = plain(q).split(/\s+/).filter(Boolean); return plain(q).trim().length > 1 && l.length > 0 && l.every(x => w.some(y => y.startsWith(x))); };
/* Titles from other features may already be escaped by esc(); undoing that first keeps them safe and never doubled. */
export const raw = s => String(s ?? '').replace(/&#(\d{1,6});/g, (_, c) => String.fromCodePoint(Math.min(+c, 0x10ffff))).replace(/&(amp|lt|gt|quot);/g, (_, k) => ({ amp: '&', lt: '<', gt: '>', quot: '"' })[k]);
export const remember = (list, q) => { q = q.trim(); return q.length < 2 ? list : [q, ...list.filter(x => plain(x) !== plain(q))].slice(0, 5); };
