# Architecture

How the web version of *Strategispil fra hele Verden* is built, and what it is built with. This page is for those who
want to read or change the program. How to play is in the [README](README.md).

* [In short](#in-short)
* [Tech stack](#tech-stack)
* [The parts](#the-parts)
* [The modules](#the-modules)
* [The classes](#the-classes)
* [What happens when](#what-happens-when): the first visit, a move, the computer's answer, a film, a new version
* [States](#states): of the page, and of a game
* [How the page rests](#how-the-page-rests)
* [From an event to what one sees](#from-an-event-to-what-one-sees)
* [The picture](#the-picture)
* [The CD's data](#the-cds-data)
* [What is kept on the device](#what-is-kept-on-the-device)
* [Where to change what](#where-to-change-what)

## In short

There are three board games: Mølle, Go-Moku and Kalaha. Behind each board, one sees two figures: the opponent, and a
teacher who gives hints. The page brings the rules, the computer players, and all that makes the figures move. The
player's own CD brings what one sees and hears. Five ideas shape the rest:

* **Nothing of the game is on the page.** Its pictures, sounds and films come from the player's CD, and so do the
  tables that say which figure does what when. The page reads those files itself.
* **There is no server that does anything.** The page is a folder of files. The CD's data and the games never leave the
  device.
* **It works without a connection.** After the first visit, everything it needs is on the device.
* **It plays like the program of 1996.** A game doesn't say "the hyena laughs now". It reports what has happened, and
  the tables from the CD decide what one sees of that, as they did then.
* **It rests.** Most of the time, nothing changes on the screen. Then nothing runs either, to save the battery.

## Tech stack

There is no framework, no package and no build step. What is in the repository is what the browser gets. The page draws
one picture by itself, so a framework would have little to do. And without packages, there is nothing to update.

| What | What for |
| --- | --- |
| HTML and CSS | A single page, `index.html` with `style.css`: the start page, the rules of the games in a `<dialog>`, and the canvas with the game |
| JavaScript modules | The whole program, in `js/`. The browser loads them as they are |
| Canvas with WebGL | Shows the game's picture of 640×480 pixels as large as it fits, with sharp pixels |
| Web Audio | Plays the sounds. The page unpacks them itself, because they are packed as in 1996 |
| Web Workers | The computer player thinks in one, so that the figures go on moving meanwhile |
| IndexedDB | Keeps the data and the films of the CD |
| localStorage | Keeps the games, the levels and the choices |
| Service worker, Cache Storage | Keep the page itself on the device, and fetch new versions of it |
| Web app manifest | Lets one put the page on the home screen, with an icon. Opened from there, it fills the screen |
| Fullscreen API, Screen Wake Lock API | Fill the screen in a browser, and keep it on during a film |
| GitHub Pages | Hands out the files |

It needs a browser from spring 2022 or newer, mostly for `<dialog>`. Where a browser has no WebGL, no workers with
modules, no wake lock or no full screen, the page does without. The tests, which are kept elsewhere, need Node.js and
Chrome, but no packages either.

## The parts

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 200}}}%%
flowchart TB
  host["<b>GitHub Pages</b><br/>the files of the page"]
  subgraph device["The player's device"]
    cd["<b>The player's CD</b><br/>an image of it, or its files"]
    sw["<b>Service worker</b><br/>sw.js"]
    cache[("<b>Cache Storage</b><br/>the page itself")]
    page["<b>The page</b><br/>index.html, js/main.js"]
    worker["<b>A worker</b><br/>the computer player"]
    db[("<b>IndexedDB</b><br/>data and films of the CD")]
    local[("<b>localStorage</b><br/>games, levels, choices")]
  end
  host -->|"each version once"| sw
  host -.->|"the first visit"| page
  cd -->|"once"| page
  sw --- cache
  sw -->|"its files"| page
  page --- db
  page --- local
  page <-->|"a position,<br/>and a move"| worker
```

No arrow leads out of the device: the page sends nothing anywhere.

## The modules

An arrow means "imports". All of them lead from the special to the general, so each group can be read without those
above it. `js/main.js` starts everything. Nothing imports it. What a module is only handed isn't there: `js/stage.js`,
`js/figure.js` and others read the data of the CD through the `GameData` that they get.

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 200}}}%%
flowchart TB
  page["<b>The page</b><br/>main.js, menu.js"]
  games["<b>The three games</b><br/>moelle/<br/>gomoku/<br/>kalaha/"]
  shared["<b>What the games share</b><br/>game.js, byhand.js,<br/>director.js, figure.js,<br/>performer.js, hints.js,
    panels.js, toolbar.js,<br/>lens.js, noises.js"]
  films["<b>Films</b><br/>film.js, interview.js,<br/>films.js, avi.js,<br/>rle.js, cinepak.js,<br/>msadpcm.js"]
  kept["<b>What is kept</b><br/>store.js, memory.js"]
  data["<b>The CD's data</b><br/>cd.js, gamedata.js,<br/>wav.js"]
  basics["<b>Picture, sound and time</b><br/>stage.js, screen.js,<br/>sound.js, loop.js,<br/>clock.js, think.js,
    ways.js, chance.js"]
  page --> games
  page --> shared
  page --> films
  page --> kept
  page --> data
  page --> basics
  games --> shared
  games --> basics
  shared --> films
  shared --> basics
  films --> basics
  kept --> data
  data --> films
```

**The page**

| Module | What it does |
| --- | --- |
| `js/main.js` | The page around the games: takes the CD, starts a game, passes on time, fingers, mouse and keys |
| `js/menu.js` | The menu of the original, where one chooses a game. To the page, it is like a game |

**What the games share**

| Module | What it does |
| --- | --- |
| `js/game.js` | The course of a game: the choices before it, taking moves back, the levels, and what is kept |
| `js/byhand.js` | The same for games in which a finger puts pieces on the board: Mølle and Go-Moku |
| `js/director.js` | Decides who says and does what when, by the tables of the CD |
| `js/figure.js` | One of the figures behind the board, with its poses and animations |
| `js/performer.js` | Carries out what the director wants: the base of the boards of Mølle and Go-Moku |
| `js/hints.js` | Which hints the teacher may give, and how often |
| `js/panels.js` | The slabs with buttons over the board: the choices, and the question whether to keep a game |
| `js/toolbar.js` | The slab with buttons in the upper right corner |
| `js/lens.js` | The magnifying glass for fingers |
| `js/noises.js` | The birds and insects in the background |

**The three games**

| Module | What it does |
| --- | --- |
| `js/moelle/`, `js/gomoku/`, `js/kalaha/` | Each has the parts below, and some of its own, such as the ways of Kalaha's stones through the air |
| `game.js` | Whose turn it is, what a click means, and what is reported to the director |
| `rules.js` | The rules, as functions without a memory: a position and a move go in, the next position comes out |
| `board.js` | The pieces on the board: where they are, how they move, what lights up |
| `teacher.js` | What the teacher sees in a position |
| `computer.js` | The computer player with its ten levels |
| `computer-worker.js` | The same in a worker |
| `scenes.js` | Which pictures, sounds and tables of the CD belong to each level, and where everything is |
| `panel.js` | What one can choose before the game |

**Films**

| Module | What it does |
| --- | --- |
| `js/film.js` | Shows a film, in step with its sound |
| `js/interview.js` | Four people tell where they need strategy. The teacher offers that now and then |
| `js/films.js` | Knows which films there are, and loads them |
| `js/avi.js` | Finds the pictures and the sound in an AVI file |
| `js/rle.js`, `js/cinepak.js` | Unpack the pictures of the long films, and of the interviews |
| `js/msadpcm.js` | Unpacks the sound of the films |

**The CD's data**

| Module | What it does |
| --- | --- |
| `js/cd.js` | Finds the data file and the films in an image of the CD, or takes the files themselves |
| `js/gamedata.js` | Reads the data file: pictures, animations, sounds and tables |
| `js/wav.js` | Unpacks the sounds of the game |

**What is kept**

| Module | What it does |
| --- | --- |
| `js/store.js` | Keeps the data file and the films in IndexedDB |
| `js/memory.js` | Keeps games, levels and choices in localStorage |

**Picture, sound and time**

| Module | What it does |
| --- | --- |
| `js/stage.js` | Puts the picture of 640×480 pixels together |
| `js/screen.js` | Shows it as large as it fits, and finds out where in it a finger is |
| `js/sound.js` | Plays the sounds, and lets the loudspeaker rest |
| `js/loop.js` | Lets time pass, and looks at the game again only when something is due |
| `js/clock.js` | The game's own time, with its timers |
| `js/think.js` | Lets a computer player think in a worker |
| `js/ways.js` | The ways of pieces over the board |
| `js/chance.js` | Draws lots: a number, or one of a list |

### Inside a game

All three are built alike. These are the arrows that all of them have:

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 200}}}%%
flowchart TB
  game["game.js"]
  worker["computer-worker.js"]
  board["board.js"]
  teacher["teacher.js"]
  panel["panel.js"]
  scenes["scenes.js"]
  computer["computer.js"]
  rules["rules.js"]
  game --> board
  game --> teacher
  game --> panel
  game --> scenes
  game --> rules
  board --> rules
  teacher --> rules
  worker --> computer
  computer --> rules
```

The rules know nothing of pictures, and the computer player only knows the rules. So both can be tried out without a
browser.

What a game is made of is in its `kind`, near the top of its `game.js`: what one can choose, its figures, the numbers of
its events and films, and which pictures, sounds and animations are loaded for it. The comment above `Game` in
`js/game.js` explains that, and which methods a game has to have. A picture or a sound that isn't named there works all
the same as soon as the other games are loaded, too. So a mistake in that list only shows now and then.

## The classes

### The games

`Game` has everything that the games have in common. Each game adds what only it has, above all `playMove`.

```mermaid
classDiagram
  direction TB
  class Game {
    <<game.js>>
    choice
    results
    match
    begin()
    tick(ms)
    rest
    press(x, y, slack)
    release()
    background
    parts()
    save()
  }
  class GameByHand {
    <<byhand.js>>
    hand
  }
  class Kalaha {
    <<kalaha/game.js>>
    playMove(hole)
  }
  class Moelle {
    <<moelle/game.js>>
    playMove(choice)
  }
  class Gomoku {
    <<gomoku/game.js>>
    playMove(place)
  }
  Game <|-- Kalaha
  Game <|-- GameByHand
  GameByHand <|-- Moelle
  GameByHand <|-- Gomoku
```

`choice` is what the player has chosen, `results` are the last results at this level, and `match` is the game that is
going on, with its position and all states that one can go back to. These three are what is kept after every move.

### What a game is made of

```mermaid
classDiagram
  direction TB
  class Game {
    <<game.js>>
    match
    enter(level)
    tell(name, details)
  }
  class Hints {
    <<hints.js>>
    rules
    find(after, what, told)
    offer(rule, told)
  }
  class Teacher {
    <<kalaha/teacher.js>>
    before(stones, told)
    after(what, told)
  }
  class Toolbar {
    <<toolbar.js>>
    pressed
    at(x, y)
    parts()
  }
  class Director {
    <<director.js>>
    queue
    chain
    post(event, priority, details)
    ask(actor)
    tick()
    hush()
  }
  class Board {
    <<kalaha/board.js>>
    perform(behaviour, details)
    settle(behaviour, details)
    finish()
    back()
    front()
  }
  class Figure {
    <<figure.js>>
    pose
    perform(behaviour, details)
    finish()
    parts()
  }
  Hints <|-- Teacher
  Game *-- "1" Teacher
  Game *-- "1" Director
  Game *-- "1" Toolbar
  Game *-- "1" Board
  Game *-- "2" Figure
  Director --> Board : lets it move
  Director --> Figure : lets them act
```

`Board` and `Teacher` are those of Kalaha here. Mølle and Go-Moku have their own with the same names. Their boards are
built on `Performer` in `js/performer.js`. A game also has `Habits` (`js/figure.js`), which lets the figures blink now
and then, and `Noises` (`js/noises.js`) for the birds in the background. How the director decides what the board and the
figures do is told [below](#from-an-event-to-what-one-sees).

### What lies over a game

Everything else in the picture stands still while one of these is there. A game treats them alike, since they all have
the same methods:

```mermaid
classDiagram
  direction TB
  class Panel {
    <<panels.js>>
    press(x, y)
    move(x, y)
    release()
    invites(x, y)
    tick()
    rest
    isOver
    hush()
    leave()
    parts()
  }
  class ChoicePanel {
    <<panels.js>>
    choice
    advise()
  }
  class Film {
    <<film.js>>
    begin(film)
    show(last)
  }
  class Interview {
    <<interview.js>>
    film
  }
  class Films {
    <<films.js>>
    has(number)
    load(number)
    giveUp(number)
  }
  class Rle {
    <<rle.js>>
    unpack(packed)
  }
  class Cinepak {
    <<cinepak.js>>
    unpack(packed)
  }
  Panel <|-- ChoicePanel
  Panel <.. Film : the same methods
  Panel <.. Interview : the same methods
  Interview *-- Film
  Film --> Films
  Film *-- Rle : long films
  Film *-- Cinepak : interviews
```

Two functions in `js/game.js` look closer. While a panel has a `choice`, `may` refuses all buttons of the toolbar. And
`choose` hears of the buttons of a panel: `cancel` only closes it. Any other begins a new game if the panel has a
`choice`. If it has none, it is the question whether to keep the game, and the button leads to the goodbye. A panel for
something else would need a case of its own there.

### The page and its tools

```mermaid
classDiagram
  direction TB
  class page {
    <<main.js>>
    state
    game
    films
  }
  class Loop {
    <<loop.js>>
    start()
    stop()
    touch(what)
    look(now)
  }
  class Game {
    <<game.js>>
    rest
    tick(ms)
    press(x, y, slack)
    parts()
  }
  class Stage {
    <<stage.js>>
    pixels
    rows
    draw(background, list)
  }
  class Screen {
    <<screen.js>>
    show(stage)
    place(event)
  }
  class Clock {
    <<clock.js>>
    now
    next
    after(ms, what)
    advance(ms)
  }
  class Thinker {
    <<think.js>>
    ask(...question)
    hurry()
    stop()
  }
  class Memory {
    <<memory.js>>
    load(name)
    save(name, value)
    isOutdated(name)
  }
  class Sound {
    <<sound.js>>
    play(number)
    playSamples(sound)
    pause()
  }
  class GameData {
    <<gamedata.js>>
    picture(number)
    animation(number)
    sound(number)
    records(type, number, size)
  }
  page --> Game
  page --> Screen
  page --> Stage
  page --> Loop
  page --> Memory
  Game --> Clock
  Game --> Thinker
  Game --> Sound
  Game --> GameData
  Stage --> GameData
  Sound --> GameData
```

The page makes all of them, and hands each game what it needs. Of `Memory`, that is only a `load()` and a `save(value)`
for what this game keeps. Instead of a game, the page can have the `Menu` (`js/menu.js`), which has the same methods.

`page` isn't a class, but the object that `js/main.js` exports. It is also the way to look inside while the page runs.
During a game, `(await import('./js/main.js')).page.game.match.position` in the browser's console tells what is on the
board.

## What happens when

### The first visit

```mermaid
sequenceDiagram
  actor P as Player
  participant M as main.js
  participant C as cd.js
  participant G as GameData<br/>gamedata.js
  participant S as store.js
  P->>M: chooses an image of the CD
  M->>C: findGameData(file)
  Note over C: Finds TOUCAN.ELF and the films.<br/>It only reads the parts that it needs
  C-->>M: where they are
  M->>G: from(source)
  Note over G: Reads the directory:<br/>which entry is where
  G-->>M: the data
  Note over M: Is it whole?<br/>Are all three games in it?
  M->>S: keepGameData(source, progress)
  Note over S: To IndexedDB,<br/>in pieces of about 1 MB
  M->>S: storedGameData(instead)
  S-->>M: the same data, now from the device
  M->>S: keepFilms(films, progress)
  M->>M: prepare(data, problem)
  M-->>P: the button "Spil" (play)
```

The next time, it begins with `storedGameData`, and the CD isn't needed any more.

### A move

Kalaha, for example. A finger counts where it goes down, and the move is made when it is lifted.

```mermaid
sequenceDiagram
  actor P as Player
  participant M as The page<br/>main.js, loop.js
  participant K as Kalaha<br/>kalaha/game.js
  participant D as Director<br/>director.js
  participant B as Board<br/>kalaha/board.js
  P->>M: taps a hole
  M->>K: press(x, y, slack), release()
  K->>K: playMove(hole)
  Note over K: play() in rules.js returns the next position.<br/>From now on, that is the position
  K->>D: post(event, priority, details)
  K->>K: save()
  M->>K: tick(ms)
  K->>D: tick()
  D->>B: perform(behaviour, details)
  loop While the stones fly
    M->>K: tick(ms)
    M->>M: draw()
  end
  B-->>D: done()
  Note over D: The next step of the chain:<br/>a figure cheers, for example
```

So what one sees can be behind the game, but never ahead of it. If the page is closed while the stones fly, the move is
made all the same.

### The computer's answer

```mermaid
sequenceDiagram
  participant K as Kalaha<br/>kalaha/game.js
  participant T as Teacher<br/>kalaha/teacher.js
  participant H as Thinker<br/>think.js
  participant W as Worker<br/>kalaha/computer-worker.js
  Note over K: All is quiet: no stone moves,<br/>and nobody says anything
  K->>T: after(what, told)
  T-->>K: a hint, or null
  K->>H: ask(position, level, each)
  H->>W: postMessage(question)
  Note over W: chooseHole() in computer.js.<br/>The figures go on blinking
  W-->>H: a hole
  H-->>K: a hole
  Note over K: Waits until notBefore(): 3 seconds<br/>after the question, as in 1996
  K->>K: playMove(hole)
  Note over K: From here, it goes on as above
```

If the teacher has a hint, she makes a sign, and says it when somebody clicks on her. If a browser has no workers with
modules, `Thinker` asks the computer player directly, and everything stands still meanwhile.

### A film

```mermaid
sequenceDiagram
  actor P as Player
  participant K as Kalaha<br/>kalaha/game.js
  participant F as Film<br/>film.js
  participant A as Films<br/>films.js
  participant O as Sound<br/>sound.js
  P->>K: taps the globe
  K->>K: use(button)
  K->>F: new Film(game, number)
  F->>A: load(number)
  K->>K: open(panel)
  Note over K: From now on, all others stand still
  Note over A: Reads it from IndexedDB.<br/>readFilm() finds its pictures and its sound
  A-->>F: both, still packed
  F->>F: begin(film)
  F->>O: playSamples(sound)
  loop Until it is over, or somebody taps
    K->>F: tick(ms)
    Note over F: How far is the sound?<br/>show(last) unpacks the pictures until there
  end
  K->>K: closePanel()
```

The sound leads and the pictures follow, because a phone can begin a sound late, or interrupt it for a call. A film that
can't be shown is given up, and the button does what it does without films.

### A new version

```mermaid
sequenceDiagram
  participant P as main.js
  participant B as The browser
  participant S as The new sw.js
  participant H as GitHub Pages
  P->>B: register('sw.js'), update()
  B->>H: Has sw.js changed?
  H-->>B: Yes: it has another VERSION
  B->>S: install
  S->>H: all files in its list
  Note over S: Keeps them together in a cache of their own.<br/>If one is missing, none counts
  S->>B: skipWaiting()
  B-->>P: controllerchange
  B->>S: activate
  Note over S: Deletes the older caches of this page
  alt Nobody has touched the page yet
    P->>P: loads itself again, and is the new version
  else Somebody plays already
    Note over P: Goes on as it is.<br/>The next start brings the new version
  end
```

So whenever a file of the page changes, `VERSION` in `sw.js` has to change, too. And a page that stays open keeps its
old scripts, but when it starts a worker, it gets the new one. So if what a computer player is asked or answers ever
changes, its `computer-worker.js` needs a new name. Then the old page doesn't find it any more, and thinks by itself.

## States

### Of the page

`page.state` is one of these. `show(state)` in `js/main.js` changes it, and shows the parts of `index.html` whose
`data-when` names it.

```mermaid
stateDiagram-v2
  [*] --> opening
  opening --> ready: the data is there
  opening --> cd: nothing is kept yet
  ready --> playing: "Spil" (play)
  playing --> ready: a game<br/>can't be kept
  playing --> ended: the hand in the menu
  ended --> playing: once more
  cd --> copying: a file<br/>is chosen
  copying --> cd: still<br/>no data
  ready --> copying: films are added
  copying --> opening: the data is there
  playing --> opening: something went wrong
  ended --> opening: somebody comes back later
```

A mistake in the program doesn't end a game. `mend` leads back to the start page, and from there, the game goes on after
the last move that was kept. If it goes wrong again at once, one can also begin anew. If the browser can't keep a game
or the data of the CD, one can play all the same, and the start page says so. Two rare ways aren't drawn: if another
window has gone on with the same game, the page opens it anew (`catchUp`), and if the data of the CD is gone while
somebody plays, it asks for the CD again (`giveUp`).

### Of a game

```mermaid
stateDiagram-v2
  state "Hello" as hello
  state "The choices" as choices
  state "No game" as none
  state "A game goes on" as going
  state "It is over" as over
  state "Keep it?" as question
  state "Goodbye" as goodbye
  [*] --> hello: opened from the menu
  [*] --> going: a game was kept
  hello --> choices: said, or skipped
  choices --> going: one or two players
  choices --> none: cancelled,<br/>without a game
  none --> choices: the runner
  going --> over: won, lost or a draw
  over --> going: move taken back
  over --> choices: the runner
  going --> question: the hand,<br/>after a move
  question --> going: cancelled
  question --> goodbye: yes or no
  over --> goodbye: the hand
  goodbye --> [*]: said, or skipped
```

The hand and the runner are buttons of the toolbar. The hand works everywhere outside of a panel. If there is no move in
the game, there is nothing to keep, and it leads to the goodbye at once. The runner also leads from a game that goes on
to the choices for a new one. Whoever cancels those is back in the game. While a game goes on, `stage` tells whose turn
it is:

| `stage` | When |
| --- | --- |
| `before` | There is no game, or it is over |
| `start` | Nobody has made a move yet. A tap on the opponent lets them begin |
| `child` | It is the player's turn |
| `opponent` | It is the computer's turn |
| `two` | Two players take turns |

## How the page rests

A screen shows 60 pictures a second or more, but in this game, nothing changes for most of them. So `Loop` asks after
each look when the next one is needed, and does nothing until then:

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 200}}}%%
flowchart TB
  touch(["<b>Somebody touches it</b><br/>touch(what)"])
  frame(["<b>The next frame</b><br/>nextFrame()"])
  timer(["<b>A timer</b><br/>plan(ms)"])
  pass["<b>pass(ms)</b><br/>the game's time goes on"]
  show["<b>show()</b><br/>what is new is drawn"]
  rest{"<b>rest()</b><br/>when is<br/>something due?"}
  none(["<b>Nothing runs</b>"])
  touch -->|"the game hears of it"| frame
  frame --> pass
  timer --> pass
  pass --> show
  show --> rest
  rest -->|"at once"| frame
  rest -->|"in a while"| timer
  rest -->|"never"| none
  none -.-> touch
```

Everything that comes with time is a timer of the game's `Clock`, or is named in `rest` in `js/game.js`. Otherwise it
would come late. After three minutes without a touch, the figures stand still, and nothing runs until somebody comes
back. `Sound` switches the loudspeaker off after five seconds of silence, because it keeps a phone awake, too.

## From an event to what one sees

This is how the program of 1996 was made, and most of what one sees comes from its tables. For that, a game reports
events. In Kalaha, for example, `childCaptures` means that the player has just captured stones:

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 200}}}%%
flowchart TB
  event["<b>An event</b><br/>childCaptures"]
  steps["<b>What may follow</b><br/>steps from the table TER"]
  chain["<b>A chain of steps</b><br/>drawn by lot"]
  board["<b>A step for the board</b><br/>the stones go to the store"]
  figure["<b>A step for a figure</b><br/>the hyena cheers"]
  ways["<b>Its animations for that</b><br/>from the table TLP,<br/>by the pose that it is in"]
  frames["<b>One animation</b><br/>pictures and sounds,<br/>from the entry ANIM"]
  seen["<b>What one sees and hears</b><br/>Stage and Sound"]
  event -->|"Director.post()"| steps
  steps -->|"Director.plan()"| chain
  chain -->|"Board.perform()"| board
  chain -->|"Figure.perform()"| figure
  figure -->|"Figure.plan()"| ways
  ways -->|"Figure.play()"| frames
  frames --> seen
  board --> seen
```

An event has a priority, which says how it gets along with what is going on already:

| Priority | What it is for |
| --- | --- |
| `MOVE` | Moves. They end all talk, and are shown one after the other |
| `ANSWER` | The answer to a tap. It comes at once |
| `TALK` | Everything else. It is interrupted by an answer, and goes on after it |

Some moves need no event. A stone that the player puts down in Go-Moku, a piece that is dragged in Mølle, and a move
that is taken back go straight to the board. When a piece in Mølle is moved by clicks, the director gets a single step
for the board (`say`).

## The picture

![The layers of the picture, from the background to the panel in front](readme/layers.svg)

The scene in this drawing is made up, because pictures of the game mustn't be here.

A game returns a list of parts from back to front, `parts()`, and `Stage` puts the picture of 640×480 pixels together
from them. It compares the list with the last one, and only draws the rows in which something is new. For that, it looks
which picture is where, not at the pixels: one that changes, such as that of a film, has to be another object each time.
`Screen` hands those rows to the graphics chip, which enlarges the picture so that each pixel stays sharp. `Screen` also
translates back: from the place of a finger on the screen to the point in the picture.

## The CD's data

![The data file: a directory in front, entries of several types, and which pieces a game needs](readme/data-file.svg)

`TOUCAN.ELF` (49 MB) holds everything but the films. Its directory tells the type, the number, the length and the
position of each entry. The page keeps the file in 47 pieces, and a game only waits for those that it needs: 17 for
Mølle, 25 for Go-Moku and 17 for Kalaha. The menu needs two, so the start page is there soon. Then the page loads the
others in the background, for all three games.

| Type | What it is | Read by |
| --- | --- | --- |
| `IMG` | A picture with 256 colours | `js/gamedata.js`, `js/stage.js` |
| `PAL` | The colours of pictures | `js/gamedata.js` |
| `IMA` | A sound: a WAV file with IMA ADPCM | `js/wav.js` |
| `ANIM` | An animation: which pictures where, how long, with which sounds | `js/gamedata.js` |
| `TER` | Which steps may follow an event | `js/director.js` |
| `TCR` | What the teacher's signs are about | `js/director.js` |
| `TLP`, `TTR` | The animations of a behaviour, and those from one pose to another | `js/figure.js` |
| `TRR`, `TRC` | What a figure does by itself, such as blinking, and what it says when it is clicked | `js/figure.js` |
| `teb` | Which hints come at which level, and how often | `js/hints.js` |
| `vib` | Which interviews there are | `js/interview.js` |
| `IMG#`, `IMA#` | Groups of pictures and sounds. All of them are also there on their own | - |

The films are files of their own (`.AVI`), which no browser can play: six of 640×480 pixels, which `js/rle.js` unpacks,
and four interviews of 128×128 pixels, which `js/cinepak.js` unpacks. The sound of all of them is Microsoft's ADPCM
(`js/msadpcm.js`).

## What is kept on the device

| Where | Name | What |
| --- | --- | --- |
| IndexedDB | `strategispil` | The data file in pieces of about 1 MB |
| IndexedDB | `strategispil.films` | The films in such pieces |
| localStorage | `strategispil.moelle`, `strategispil.gomoku`, `strategispil.kalaha` | For each game: the choices, the last results, and the game that goes on |
| localStorage | The same with `.aside` at the end | A game that this version couldn't read, for one that can |
| localStorage | `strategispil.last`, `strategispil.interviews` | Which game was played last, and which interviews somebody has seen |
| Cache Storage | The address of the page and its `VERSION` | The files of the page |

Another version of the page may go on with that: a newer one, or an older one that is still open or comes from the
page's first address, which gets no new versions. So whatever is in there keeps its meaning, and what is new in it may
be missing. If that isn't enough, it takes another name. A database can't get another version number either, or the
older page couldn't open it any more. That is why the films have one of their own.

Two windows can have the same game open. Before one of them keeps it, it looks whether the other one has gone on
(`isOutdated`), and if so, opens that instead. The version at the first address doesn't look yet: with its next move,
its own game takes the place of the newer one.

## Where to change what

| To change | Look at |
| --- | --- |
| The start page, or the text of the rules | `index.html`, `style.css`, and in `js/main.js` the texts at the beginning and `showStart` |
| How strong the computer is, or how long it waits | `computer.js` of the game, and `notBefore` in its `game.js` |
| Where something is in the picture, or which picture it is | `scenes.js` and `panel.js` of the game, `js/toolbar.js`, `js/menu.js` |
| What the pieces look like, and how they move | `pieces.js` of Mølle, `stones.js` of Go-Moku, and of Kalaha `board.js`, `flights.js` and, for the displays, `counter.js` |
| Who says what when | The tables of the CD say that. The numbers of the events are in `EVENTS` in `js/game.js`, and in `game.js` of each game |
| What a finger does | `js/main.js`, then `press` and `release` of the game: in its `game.js`, in `js/byhand.js` and `hand.js` (Mølle and Go-Moku), and in `js/game.js` |

For another game, there would be a folder with the parts [above](#inside-a-game), an entry in `GAMES` in `js/main.js`, a
place in the menu, a text with the rules in `index.html` and a button for it there, and its files in the list in
`sw.js`. What it has to bring is told above `Game` in `js/game.js`. And the page only takes a CD that has all games of
`GAMES` on it.
