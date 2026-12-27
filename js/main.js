// The page around the games: takes the player's CD, starts a game, and passes on time, fingers, mouse and keys.

import { NotTheGame, findGameData } from './cd.js';
import { Clock } from './clock.js';
import { GameData } from './gamedata.js';
import { chooseMove as chooseSquare } from './gomoku/computer.js';
import { Gomoku, hasGomoku, loadGomoku } from './gomoku/game.js';
import { chooseHole } from './kalaha/computer.js';
import { Kalaha, hasKalaha, loadKalaha } from './kalaha/game.js';
import { Menu, loadMenu } from './menu.js';
import { chooseMove } from './moelle/computer.js';
import { Moelle, hasMoelle, loadMoelle } from './moelle/game.js';
import { Screen } from './screen.js';
import { Sound } from './sound.js';
import { Stage } from './stage.js';
import { forgetGameData, keepGameData, storedGameData } from './store.js';
import { thinkWith } from './think.js';

const LONGEST_STEP = 100;            // ms. While the page is hidden, the game's time stands still

// The games, by the names that they have in the menu, in the HTML, and in what is kept for the next time.
const GAMES = {
  moelle: {
    title: 'Mølle', Game: Moelle, has: hasMoelle, load: loadMoelle, told: {},
    think: thinkWith(new URL('./moelle/computer-worker.js', import.meta.url), chooseMove),
  },
  gomoku: {
    title: 'Go-Moku', Game: Gomoku, has: hasGomoku, load: loadGomoku, told: {},
    think: thinkWith(new URL('./gomoku/computer-worker.js', import.meta.url), chooseSquare),
  },
  kalaha: {
    title: 'Kalaha', Game: Kalaha, has: hasKalaha, load: loadKalaha, told: {},
    think: thinkWith(new URL('./kalaha/computer-worker.js', import.meta.url), chooseHole),
  },
};
const LAST = 'last';                 // under this name, the page keeps which one was played last

const TEXTS = {
  image: 'Filen er ikke en kopi af cd\'en. Vælg en .iso-fil eller filen TOUCAN.ELF.',
  cd: 'Det er en anden cd. Her skal bruges »Strategispil fra hele Verden«.',
  incomplete: 'Filen er ikke hel. Kopiér den én gang til, og prøv igen.',
  unreadable: 'Filen kunne ikke læses. Prøv igen.',
  notKept: 'Spillets data kunne ikke gemmes på enheden. Måske er der ikke plads nok. Du kan godt spille nu, men skal '
    + 'vælge filen igen næste gang.',
  framed: 'Filen bliver på din enhed, men nogle browsere glemmer den, når de bliver lukket.',
  ios: 'Tip: Tryk først på Del og »Føj til hjemmeskærm«, og åbn spillet derfra. Så fylder det hele skærmen.',
  android: 'Tip: Vælg først »Føj til startskærm« i browserens menu, og åbn spillet derfra. Så fylder det '
    + 'hele skærmen.',
};

const element = (id) => document.getElementById(id);
const canvas = element('picture'), rules = element('rules'), screen = new Screen(canvas);
// game: the game that is shown, or the menu. loads: for each game, the promise that its data is there.
export const page = { data: null, stage: null, sound: null, game: null, loads: {}, state: 'opening', before: 0 };

// --- the start page

// state: opening, cd (the player has to choose a file), copying, ready, playing, or ended (by the hand in the menu).
function show(state, problem = '') {
  page.state = state;
  for (const part of document.querySelectorAll('[data-when]')) {
    part.hidden = !part.dataset.when.split(' ').includes(state);
  }
  element('problem').textContent = problem;
  raise();
}

async function openStored() {
  try {
    const data = await storedGameData();
    if (data) { await prepare(data); return; }
  } catch (error) { console.error(error); }      // what is stored is damaged, or the browser doesn't store anything
  show('cd');
}

async function takeFile(file) {
  let problem = '';
  show('copying');
  try {
    const source = await findGameData(file), data = await GameData.from(source);
    if (!data.isWhole) throw new NotTheGame('incomplete');
    if (!Object.values(GAMES).every(({ has }) => has(data))) throw new NotTheGame('cd');
    try {
      await keepGameData(source, (done) => { element('progress').value = done; });
    } catch (error) { console.error(error); problem = TEXTS.notKept; }
    await prepare(data, problem);
  } catch (error) {
    console.error(error);
    show('cd', TEXTS[error instanceof NotTheGame ? error.reason : 'unreadable']);
  }
}

async function prepare(data, problem) {
  Object.assign(page, { data, stage: new Stage(data), sound: new Sound(data), loads: {} });
  await openStart(problem);
  for (const name of Object.keys(GAMES)) load(name).catch(console.error);        // so that nobody has to wait later
}

function load(name) {
  if (!page.loads[name]) page.loads[name] = GAMES[name].load(page.data);
  return page.loads[name];
}

// Opens the start page. Behind it, one sees the last game, if it is still going on, or else the menu.
async function openStart(problem) {
  const last = recall(LAST) || 'kalaha', { match } = recall(last) || {}, isGoing = Boolean(match) && !match.over;
  await loadMenu(page.data);
  if (isGoing) await openGame(last); else openMenu();
  element('play').textContent = isGoing ? 'Fortsæt spillet' : 'Spil';
  element('choose').hidden = !isGoing;
  draw();
  show('ready', problem);
}

function openMenu() {
  page.game = new Menu({
    choose: (name) => openGame(name).then(() => page.game.begin()).catch(giveUp),
    leave: () => end().catch(giveUp),
  });
  canvas.setAttribute('aria-label', 'Menu');
}

// The hand in the menu. In the original, the program is gone at once. A browser lets a page close its window only if
// that has shown nothing else before: one from the home screen of an Android phone, for example, or a tab that a link
// has opened, but not one where somebody has typed the address. Then the page can only say that the game is over.
// On the home screen of an iPhone, it doesn't even try: nobody says what would become of it there.
async function end() {
  page.sound.pause();
  if (!framed && !navigator.standalone) window.close();
  // That takes a moment, and an app that shows the page may do nothing at all.
  if (window.closed) await new Promise((resolve) => setTimeout(resolve, 1000));
  if (document.fullscreenElement) document.exitFullscreen().catch(console.error);
  show('ended');
}

async function openGame(name) {
  const { data, sound } = page, { title, Game, think, told } = GAMES[name];
  await load(name);
  page.game = new Game({
    data, clock: new Clock(), sound, think, told, leave: openMenu, showRules: () => showRules(name),
    memory: { load: () => recall(name), save: (value) => keep(name, value) },
  });
  keep(LAST, name);
  canvas.setAttribute('aria-label', title);
}

// The data can't be read any more.
function giveUp(error) {
  console.error(error);
  show('cd', TEXTS.unreadable);
}

// The browser may refuse it. On an iPhone, a page that wanted to be closed, and is still there, doesn't get it any
// more. So it is taken at once.
let storage = null;
try { storage = localStorage; } catch (error) { console.error(error); }

function recall(name) {
  try { return JSON.parse(storage.getItem('strategispil.' + name)); } catch { return null; }
}

function keep(name, value) {
  try { storage?.setItem('strategispil.' + name, JSON.stringify(value)); } catch (error) { console.error(error); }
}

// The choice is only forgotten when the next one begins, so that the same file can be chosen again. Before that, a
// phone could throw away its copy of the file while it is being read.
element('file').addEventListener('click', ({ target }) => { target.value = ''; });
element('file').addEventListener('change', ({ target }) => {
  const [file] = target.files;
  if (file) takeFile(file);
});
addEventListener('dragover', (event) => event.preventDefault());
addEventListener('drop', (event) => {
  event.preventDefault();
  const [file] = event.dataTransfer.files;
  if (file && page.state === 'cd') takeFile(file);
});

element('remove').addEventListener('click', () => { element('sure').returnValue = ''; element('sure').showModal(); });
element('sure').addEventListener('close', async ({ target }) => {
  if (target.returnValue !== 'remove') return;
  await forgetGameData().catch(console.error);
  location.reload();
});

// In a frame, the page is a part of another one. It can't be put on the home screen then, or kept for later, and
// Safari forgets what it has stored there when it is closed. The same goes for claude.ai and the Claude app.
const framed = window.top !== window || 'claude' in window;
if (framed) element('once').textContent = TEXTS.framed;

// Most browsers can fill the screen. An iPhone can't, but there, the page can be put on the home screen.
const installed = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
element('fullscreen').hidden = !document.fullscreenEnabled || installed;
element('fullscreen').addEventListener('click', () => {
  const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  change.catch(console.error);
});
if (!installed && !framed && isSecureContext && matchMedia('(pointer: coarse)').matches) {
  element('install').textContent = 'standalone' in navigator ? TEXTS.ios : TEXTS.android;
  element('install').hidden = false;
}

// --- the page's place on the screen

// An app on an iPhone that shows the page under a bar of its own can leave it too low, by the height of that bar, and
// then the end of the page is below the edge of the screen. (The Claude app does, if the phone is held sideways when
// the page opens.) To the page, it looks as if somebody had scrolled up beyond its beginning. style.css keeps all of it
// in the part that can be seen, and scrolling puts the page where it belongs.
function measure() {
  const low = Math.max(0, -scrollY, -visualViewport.offsetTop);
  document.documentElement.style.setProperty('--low', low + 'px');
  tellSizes();
}

function raise() {
  measure();
  // It could also be too far to the right. An app may not have told the page about it yet. Scrolling to where the page
  // seems to be already would do nothing then, hence the detour.
  const { offsetLeft, offsetTop } = visualViewport;
  if (!framed && Math.min(scrollX, scrollY, offsetLeft, offsetTop) >= 0) return;
  scrollTo(0, 1);
  scrollTo(0, 0);
}
if (framed) document.documentElement.style.minHeight = 'calc(100% + 200px)';    // or there would be nothing to scroll

for (const view of [window, visualViewport]) {
  view.addEventListener('scroll', measure);
  view.addEventListener('resize', () => {
    raise();
    setTimeout(raise, 1000);           // a phone that is being turned doesn't scroll
  });
}

// What the page finds, in small print on its start page, after a tap on the picture there (on claude.ai at once). On a
// phone, nobody can look into the page to see what is wrong with it, but a picture of the screen tells them, too.
const sizes = [];
let finger = '', telling = 'claude' in window;
function tellSizes() {
  const { clientWidth, clientHeight } = document.documentElement, { offsetLeft, offsetTop } = visualViewport;
  const now = `${clientWidth}×${clientHeight} ${innerHeight} ${scrollX},${scrollY} ${offsetLeft},${offsetTop}`;
  if (now !== sizes.at(-1)) sizes.push(now);
  sizes.splice(0, sizes.length - 3);
  const style = getComputedStyle(element('space')), { width, height } = window.screen;
  const edges = ['Left', 'Top', 'Right', 'Bottom'].map((edge) => parseInt(style['padding' + edge])).join(' ');
  const all = [...sizes, edges, `${width}×${height}`, finger, installed && 'hjemmeskærm'];
  element('sizes').textContent = 'Mål: ' + all.filter(Boolean).join(' · ');
  element('sizes').hidden = !telling;
}
addEventListener('pointerdown', ({ screenX, screenY, clientX, clientY }) => {
  finger = `${Math.round(screenX - clientX)},${Math.round(screenY - clientY)}`;
  tellSizes();
});
document.querySelector('#start img').addEventListener('click', () => { telling = true; tellSizes(); });

// --- the game

element('play').addEventListener('click', play);
for (const id of ['choose', 'again']) element(id).addEventListener('click', () => { openMenu(); play(); });

function play() {
  page.sound.start();
  page.before = performance.now();
  show('playing');
  page.game.begin();
  requestAnimationFrame(frame);
}

function frame(now) {
  if (page.state !== 'playing') return;
  requestAnimationFrame(frame);
  const ms = Math.max(0, Math.min(now - page.before, LONGEST_STEP));
  page.before = now;
  if (rules.open) return;
  page.game.tick(ms);
  draw();
}

function draw() {
  const { game, stage } = page;
  if (stage.draw(game.background, game.parts())) screen.show(stage.pixels);
}

function showRules(name) {
  for (const part of rules.querySelectorAll('[data-game]')) part.hidden = part.dataset.game !== name;
  page.sound.pause();
  rules.showModal();
  rules.scrollTop = 0;
}
rules.addEventListener('close', () => page.sound.go());

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { raise(); screen.redraw(); }       // a phone may have dropped the picture in the background
  if (!document.hidden && page.state === 'ended') openStart().catch(giveUp);   // whoever comes back wants to play
  if (page.state !== 'playing') return;
  if (document.hidden) page.sound.pause(); else if (!rules.open) page.sound.go();
});

// --- fingers, mouse and keys

canvas.addEventListener('pointerdown', (event) => {
  if (page.state !== 'playing' || !event.isPrimary || event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  const { x, y, slack } = screen.place(event);
  page.game.press(x, y, slack);
});
canvas.addEventListener('pointermove', (event) => {
  if (page.state !== 'playing' || !event.isPrimary) return;
  const { x, y } = screen.place(event);
  if (event.buttons) { page.game.move(x, y); return; }
  page.game.hover(x, y);
  canvas.style.cursor = page.game.invites(x, y) ? 'pointer' : 'default';
});
canvas.addEventListener('pointerup', (event) => {
  if (page.state !== 'playing' || !event.isPrimary) return;
  page.sound.go();                   // a phone may have silenced the page, for a call for example
  page.game.release();
});
canvas.addEventListener('pointercancel', () => { if (page.state === 'playing') page.game.cancel(); });
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

addEventListener('keydown', ({ key, repeat, ctrlKey, altKey, metaKey }) => {
  if (page.state !== 'playing' || rules.open || repeat || ctrlKey || altKey || metaKey) return;
  if (key >= '1' && key <= '6') page.game.playByKey(Number(key));
  else if (key === 'Escape') page.game.closePanel();
});

// Keeps the page itself on the device, so that it opens without a connection. While somebody works on it, on their
// own computer, that would only get in the way; ?offline tries it out there, too.
async function keepPage() {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  if (framed || !('serviceWorker' in navigator) || (local && location.search !== '?offline')) return;
  // When a new version has taken over, the page shows it at once, unless somebody has touched it since it was opened.
  // Then it is there at the next start.
  let used = false;
  for (const what of ['pointerdown', 'keydown']) addEventListener(what, () => { used = true; });
  const { serviceWorker } = navigator;
  serviceWorker.addEventListener('controllerchange', () => { if (!used) location.reload(); });
  try {
    const kept = await serviceWorker.register('sw.js');
    kept.update().catch(() => {});                                               // there may be no connection
  } catch (error) { console.error(error); }
}

show('opening');
openStored();
keepPage();
