// The page around the games: takes the player's CD, starts a game, and passes on time, fingers, mouse and keys.

import { NotTheGame, findGameData } from './cd.js';
import { Clock } from './clock.js';
import { GameData } from './gamedata.js';
import { chooseMove as chooseSquare } from './gomoku/computer.js';
import { Gomoku, hasGomoku, loadGomoku } from './gomoku/game.js';
import { chooseHole } from './kalaha/computer.js';
import { Kalaha, hasKalaha, loadKalaha } from './kalaha/game.js';
import { Loop } from './loop.js';
import { Memory } from './memory.js';
import { Menu, loadMenu } from './menu.js';
import { chooseMove } from './moelle/computer.js';
import { Moelle, hasMoelle, loadMoelle } from './moelle/game.js';
import { Screen } from './screen.js';
import { Sound } from './sound.js';
import { Stage } from './stage.js';
import { forgetGameData, keepGameData, storedGameData } from './store.js';
import { Thinker } from './think.js';

// The games, by the names that they have in the menu, in the HTML, and in what is kept for the next time.
const GAMES = {
  moelle: {
    title: 'Mølle', Game: Moelle, has: hasMoelle, load: loadMoelle, told: {},
    computer: new Thinker(new URL('./moelle/computer-worker.js', import.meta.url), chooseMove),
  },
  gomoku: {
    title: 'Go-Moku', Game: Gomoku, has: hasGomoku, load: loadGomoku, told: {},
    computer: new Thinker(new URL('./gomoku/computer-worker.js', import.meta.url), chooseSquare),
  },
  kalaha: {
    title: 'Kalaha', Game: Kalaha, has: hasKalaha, load: loadKalaha, told: {},
    computer: new Thinker(new URL('./kalaha/computer-worker.js', import.meta.url), chooseHole),
  },
};
const LAST = 'last';                 // under this name, the page keeps which one was played last

const TEXTS = {
  image: 'Filen er ikke en kopi af cd\'en. Vælg en .iso-fil eller filen TOUCAN.ELF.',
  cd: 'Det er en anden cd. Her skal bruges »Strategispil fra hele Verden«.',
  incomplete: 'Filen er ikke hel. Kopiér den én gang til, og prøv igen.',
  unreadable: 'Filen kunne ikke læses. Prøv igen.',
  gone: 'Spillets data kan ikke læses lige nu. Luk siden, og åbn den igen. Hvis det ikke hjælper, skal du vælge filen '
    + 'igen.',
  notKept: 'Spillets data kunne ikke gemmes på enheden. Måske er der ikke plads nok. Du kan godt spille nu, men skal '
    + 'vælge filen igen næste gang.',
  notSaved: 'Dine spil kan ikke gemmes på enheden. Når du lukker siden, er de væk.',
  lost: 'Dit sidste spil kan ikke fortsætte. Du kan begynde et nyt.',
  wrong: 'Der gik noget galt. Prøv igen.',
  again: 'Der gik noget galt igen. Prøv en gang til, eller begynd forfra.',
  framed: 'Filen bliver på din enhed, men nogle browsere glemmer den, når de bliver lukket.',
  ios: 'Tip: Tryk først på Del og »Føj til hjemmeskærm«, og åbn spillet derfra. Så fylder det hele skærmen, og Safari '
    + 'glemmer ikke dine spil.',
  android: 'Tip: Vælg først »Installer og opret genvej« eller »Føj til startskærm« i browserens menu, og åbn spillet '
    + 'derfra. Så fylder det hele skærmen.',
};

const element = (id) => document.getElementById(id);
const canvas = element('picture'), rules = element('rules'), screen = new Screen(canvas);
const loop = new Loop({ pass: (ms) => page.game.tick(ms), show: draw, rest: () => page.game.rest, fail: mend });
// game: what is shown, a game or the menu. name: which game, or null. way: what it goes on from, see putGame(). loads:
// for each game, the promise that its data is there.
export const page = {
  data: null, stage: null, sound: null, game: null, name: null, way: 0, loads: {}, state: 'opening', loop,
};

// --- the start page

// state: opening, cd (the player has to choose a file), copying, ready, playing, or ended (by the hand in the menu).
function show(state, problem = '') {
  page.state = state;
  for (const part of document.querySelectorAll('[data-when]')) {
    part.hidden = !part.dataset.when.split(' ').includes(state);
  }
  element('problem').textContent = problem;
  raise();
  go();
}

async function openStored() {
  let problem = '';
  try {
    const data = await storedGameData();
    if (data) { await prepare(data); return; }
  } catch (error) {                              // what is stored is damaged, or the browser doesn't store anything
    console.error(error);
    if (memory.load(LAST) !== null) problem = TEXTS.gone;                    // but somebody has played here before
  }
  show('cd', problem);
}

async function takeFile(file) {
  let problem = '';
  show('copying');
  try {
    const source = await findGameData(file);
    let data = await GameData.from(source);
    if (!data.isWhole) throw new NotTheGame('incomplete');
    if (!Object.values(GAMES).every(({ has }) => has(data))) throw new NotTheGame('cd');
    try {
      await keepGameData(source, (done) => { element('progress').value = done; });
      data = await storedGameData(data.piece) || data;       // a phone may not give the file itself any more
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
  // All games, so that nobody has to wait later, or do without them if the device doesn't give the data any more then.
  for (const name of Object.keys(GAMES)) load(name).catch(console.error);
}

function load(name) {
  const { data, loads } = page;
  loads[name] ||= GAMES[name].load(data).catch((error) => { delete loads[name]; throw error; });       // try it again
  return loads[name];
}

// Opens the start page. Behind it, one sees the last game, if it is still going on, or else the menu. anew: see mend().
async function openStart(problem, anew) {
  show('opening');
  await loadMenu(page.data);
  const kept = memory.load(LAST), last = Object.keys(GAMES).includes(kept) ? kept : 'kalaha';
  const { match } = memory.load(last) || {}, wasGoing = Boolean(match) && !match.over;
  // Meanwhile, somebody may have played in another window. Then this isn't what went wrong.
  if (anew && memory.texts.get(last) !== stuck) { anew = null; problem = TEXTS.wrong; }
  if (wasGoing) {
    try {
      await load(last);
      putGame(last);
    } catch (error) { console.error(error); openMenu(); }                        // there are still the other games
  } else openMenu();
  memory.save(LAST, last);                                 // so one finds out at once whether anything is kept
  if (wasGoing && !page.game.isGoing) problem ||= page.name === null ? TEXTS.wrong : TEXTS.lost;
  showStart(problem, anew);
}

let fresh = null;                        // what the button for beginning anew does, if there is one: { name, way }
function showStart(problem, anew = null) {
  element('play').textContent = page.game.isGoing ? 'Fortsæt spillet' : 'Spil';
  element('choose').hidden = page.name === null;           // behind it is the menu already
  fresh = anew;
  element('fresh').hidden = !fresh;
  if (fresh) element('fresh').textContent = fresh.way === 1 ? 'Begynd et nyt spil' : 'Begynd helt forfra';
  show('ready', [problem, memory.isKept ? '' : TEXTS.notSaved].filter(Boolean).join(' '));
}

// From now on, one sees this: a game, or the menu.
function put(game, name, title) {
  if (page.game) page.game.close();
  Object.assign(page, { game, name });
  canvas.setAttribute('aria-label', title);
  page.stage.shown = null;             // all of it is drawn: the last picture may not have got as far as the screen
  draw();
}

function openMenu() {
  put(new Menu({
    choose: (name) => openGame(name).catch(giveUp),
    leave: () => end().catch(giveUp),
  }), null, 'Menu');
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
  await load(name);
  loop.attempt(() => {
    putGame(name);
    memory.save(LAST, name);
    go();
    page.game.begin();
  });
}

// What a game goes on from: what was kept, the same without its match, or nothing.
const WAYS = [(kept) => kept, (kept) => ({ ...kept, match: null }), () => null];

// Another version may have kept something that this one can't read. Then the game goes on from the next of these ways
// that is possible, but what was kept stays until there is something else to keep. If none is, something else is wrong
// with this game. In the menu, there are still the others.
function putGame(name, first = 0) {
  const { data, sound } = page, { title, Game, computer, told } = GAMES[name];
  let wrong = null;
  for (let way = memory.load(name) === null ? WAYS.length - 1 : first; way < WAYS.length; way++) {
    try {
      put(new Game({
        data, clock: new Clock(), sound, computer, told, leave: openMenu, showRules: () => showRules(name),
        memory: {
          load: () => WAYS[way](memory.load(name)),
          save: (value) => { if (memory.isOutdated(name)) catchUp(); else memory.save(name, value); },
        },
      }), name, title);
      page.way = way;
      if (way > 0) memory.giveUp(name);
      if (wrong) console.error(wrong);
      return;
    } catch (error) { wrong ||= error; }
  }
  openMenu();
  throw wrong;
}

// The data can't be read any more.
function giveUp(error) {
  console.error(error);
  trouble = String(error);
  show('cd', TEXTS.gone);
}

// Something has gone wrong in a game. It was kept after the last move, so it can go on from there. Perhaps it was a
// click that nobody makes again, and a new version of the page may put it right, so nothing is thrown away. But if
// something goes wrong once more before there was anything new to keep, one can also begin anew: without the game that
// is going on, or if that isn't it, without anything.
let stuck = null, trouble = '';        // what was kept when that happened last; the last error, for "Mål" (see below)
function mend(error) {
  console.error(error);
  trouble = String(error);
  const { game, name, way } = page, kept = (name && memory.texts.get(name)) || null;
  const anew = kept !== null && kept === stuck ? { name, way: way === 0 && game.match ? 1 : 2 } : null;
  stuck = kept;
  openStart(anew ? TEXTS.again : TEXTS.wrong, anew).catch(giveUp);
}

// The browser may refuse it. On an iPhone, a page that wanted to be closed, and is still there, doesn't get it any
// more. So it is taken at once.
let storage = null;
try { storage = localStorage; } catch (error) { console.error(error); }
const memory = new Memory(storage, () => { if (page.state === 'playing') showStart(); });

// Somebody may have gone on with the same game in another window. This one has to go on from there then, or the older
// game would take the place of the newer one with the next move.
function catchUp() {
  if (document.hidden || !page.name || !['ready', 'playing'].includes(page.state)) return;
  if (memory.isOutdated(page.name)) openStart().catch(giveUp);
}
addEventListener('storage', catchUp);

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
  const all = [...sizes, edges, `${width}×${height}`, finger, installed && 'hjemmeskærm', trouble];
  element('sizes').textContent = 'Mål: ' + all.filter(Boolean).join(' · ');
  element('sizes').hidden = !telling;
}
addEventListener('pointerdown', ({ screenX, screenY, clientX, clientY }) => {
  finger = `${Math.round(screenX - clientX)},${Math.round(screenY - clientY)}`;
  tellSizes();
});
document.querySelector('#start img').addEventListener('click', () => { telling = true; tellSizes(); });

// --- the game

// The buttons of the start page, and what they show first.
for (const [id, open] of [
  ['play', () => {}], ['choose', openMenu], ['again', openMenu], ['fresh', () => putGame(fresh.name, fresh.way)],
]) {
  element(id).addEventListener('click', () => {
    page.sound.start();
    show('playing');
    loop.attempt(() => { open(); page.game.begin(); });
  });
}

// The game's time only passes, and one only hears it, while somebody plays: not while the page is hidden, and not while
// it shows the rules.
function go() {
  const goes = page.state === 'playing' && !rules.open && !document.hidden;
  if (goes) loop.start(); else loop.stop();
  if (goes) page.sound.go(); else page.sound?.pause();
}

function draw() {
  const { game, stage } = page;
  if (stage.draw(game.background, game.parts())) screen.show(stage);
}

function showRules(name) {
  for (const part of rules.querySelectorAll('[data-game]')) part.hidden = part.dataset.game !== name;
  rules.showModal();
  rules.scrollTop = 0;
  go();
}
rules.addEventListener('close', go);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) letGo();                             // the time until now has passed, too
  else { raise(); screen.redraw(); }                        // a phone may have dropped the picture meanwhile
  if (!document.hidden && page.state === 'ended') openStart().catch(giveUp);   // whoever comes back wants to play
  catchUp();
  go();
});

// --- fingers, mouse and keys

let down = null;             // the finger, or the mouse, that is pressing on the picture. Of two, the last one counts

// It is gone, and nobody knows where it was lifted. A game that stands still already gets to know that, too.
function letGo() {
  const wasDown = down !== null, tell = () => { if (wasDown) page.game.cancel(); };
  down = null;
  if (loop.isOn) loop.touch(tell); else loop.attempt(tell);
}

canvas.addEventListener('pointerdown', (event) => {
  if (page.state !== 'playing' || !event.isPrimary || event.button !== 0) return;
  down = event.pointerId;
  canvas.setPointerCapture(down);
  page.sound.go();                   // it may be resting
  const { x, y, slack } = screen.place(event);
  loop.touch(() => page.game.press(x, y, slack));
});
canvas.addEventListener('pointermove', (event) => {
  if (page.state !== 'playing') return;
  const { x, y } = screen.place(event), isDown = event.pointerId === down;
  if (event.buttons) {
    if (isDown) loop.touch(() => page.game.move(x, y));
    return;
  }
  if (isDown && event.pointerType === 'mouse') letGo();        // its button was let go where the page can't notice that
  loop.touch(() => {
    page.game.hover(x, y);
    canvas.style.cursor = page.game.invites(x, y) ? 'pointer' : 'default';
  });
});
canvas.addEventListener('pointerup', ({ pointerId }) => {
  if (pointerId !== down) return;
  if (page.state !== 'playing') { letGo(); return; }
  down = null;
  page.sound.go();                   // if a phone has silenced the page, for a call for example, it allows this only now
  loop.touch(() => page.game.release());
});
canvas.addEventListener('pointercancel', ({ pointerId }) => { if (pointerId === down) letGo(); });
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

addEventListener('keydown', ({ key, repeat, ctrlKey, altKey, metaKey }) => {
  if (page.state !== 'playing' || rules.open || repeat || ctrlKey || altKey || metaKey) return;
  if (key >= '1' && key <= '6') loop.touch(() => page.game.playByKey(Number(key)));
  else if (key === 'Escape') loop.touch(() => page.game.closePanel());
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
