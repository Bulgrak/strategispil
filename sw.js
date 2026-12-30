// Keeps the files of the page on the device, so that it opens without a connection. (The game's data is kept by
// js/store.js.) A new version is fetched in the background, all files together, and takes over at once. Otherwise it
// would wait until nobody uses the old one any more, and on a phone, a page that was left is only asleep. A page that
// is open then goes on with what it has. The computer players are the only parts that it loads later, and
// js/think.js can do without.

// Has to change with every change to one of the files. "npm run version" sees to that, and to the list. The tests notice
// if somebody has forgotten it.
const VERSION = '3d6664ba7e9b';
const FILES = [
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512-maskable.png', 'icons/icon-512.png', 'icons/icon.svg',
  'icons/tab.svg',
  './', 'manifest.webmanifest', 'style.css',
  'js/avi.js', 'js/byhand.js', 'js/cd.js', 'js/chance.js', 'js/cinepak.js', 'js/clock.js', 'js/director.js',
  'js/figure.js', 'js/film.js', 'js/films.js', 'js/game.js', 'js/gamedata.js', 'js/hints.js', 'js/interview.js',
  'js/lens.js', 'js/loop.js', 'js/main.js', 'js/memory.js', 'js/menu.js', 'js/msadpcm.js', 'js/noises.js',
  'js/panels.js', 'js/performer.js', 'js/rle.js', 'js/screen.js', 'js/sound.js', 'js/stage.js', 'js/store.js',
  'js/think.js', 'js/toolbar.js', 'js/wav.js', 'js/ways.js',
  'js/gomoku/board.js', 'js/gomoku/computer-worker.js', 'js/gomoku/computer.js', 'js/gomoku/game.js',
  'js/gomoku/hand.js', 'js/gomoku/panel.js', 'js/gomoku/rows.js', 'js/gomoku/rules.js', 'js/gomoku/scenes.js',
  'js/gomoku/stones.js', 'js/gomoku/teacher.js',
  'js/kalaha/board.js', 'js/kalaha/computer-worker.js', 'js/kalaha/computer.js', 'js/kalaha/counter.js',
  'js/kalaha/flights.js', 'js/kalaha/game.js', 'js/kalaha/panel.js', 'js/kalaha/places.js', 'js/kalaha/rules.js',
  'js/kalaha/scenes.js', 'js/kalaha/teacher.js',
  'js/moelle/board.js', 'js/moelle/computer-worker.js', 'js/moelle/computer.js', 'js/moelle/game.js',
  'js/moelle/hand.js', 'js/moelle/panel.js', 'js/moelle/patterns.js', 'js/moelle/pieces.js', 'js/moelle/rules.js',
  'js/moelle/scenes.js', 'js/moelle/teacher.js',
];
// All pages of an account on GitHub share their caches, so the name of this one begins with the address of the page.
const PREFIX = location.pathname.replace('sw.js', ''), CACHE = PREFIX + VERSION;

self.addEventListener('install', (event) => {
  const fresh = FILES.map((file) => new Request(file, { cache: 'reload' }));
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(fresh)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((names) => Promise.all(names
    .filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name)))));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const wanted = request.mode === 'navigate' ? './' : request;       // there is only one page
  event.respondWith(caches.open(CACHE)
    .then((cache) => cache.match(wanted, { ignoreSearch: true }))
    .catch(() => null)                                               // the browser can't get at what it has kept
    .then((kept) => kept || fetch(request)));
});
