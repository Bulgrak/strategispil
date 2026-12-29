<img src="icons/icon-192.png" width="96" height="96" alt="">

# Strategispil fra hele Verden

**Vil du spille? Åbn <https://bulgrak.github.io/strategispil/>.** Siden forklarer resten på dansk. Du skal bruge en kopi
af din egen cd.

Mølle (Nine Men's Morris), Go-Moku (Five in a Row) and Kalaha (Mancala) in a web browser: the three board games of
Edmark's *Strategispil fra hele Verden* (1996), the Danish edition of *Strategy Games of the World*. They are there for
phones, tablets and computers, against the computer or for two, with the pictures, figures, sounds, hints and computer
players of the original.

**You need the CD.** There is nothing of the game in here, no picture and no sound. The page takes them from a copy of
your own CD, which you choose once. It keeps what it needs on your device, and sends nothing anywhere.

## Getting started

1. Open <https://bulgrak.github.io/strategispil/>. On a phone or tablet, put the page on the home screen before you go
   on. On iPhone and iPad: Share ("Del", on newer ones behind the three dots), then "Føj til hjemmeskærm". On Android:
   "Føj til startskærm" in the browser's menu. Open the game from there: then it fills the screen, and works without a
   connection, too.
2. Tap "Vælg fil" and choose your copy of the CD: an image (`.iso`, `.bin`, `.img` or `.mdf`, about 115 MB), or only the
   file `TOUCAN.ELF` (49 MB) from its folder `DATA`. You need it on the device only once, by way of iCloud Drive,
   OneDrive or a cable, for example.
3. Tap "Spil", and then the game in the menu.

## Playing

* Hold a phone sideways: the game is much larger then.
* The buttons are the same as in the original. "?" explains them, and the rules, in Danish.
* In Mølle, tap a free place to put a piece there. Later, tap the piece that you want to move, and then its new place.
  Or drag the pieces, as in the original.
* In Go-Moku, tap a free square. Or put your finger down somewhere else on the board, and lift it when the stone is
  where you want it.
* In Kalaha, tap one of your holes. You don't have to wait until all stones lie: the next tap puts them in their place,
  and counts. With a keyboard, 1 to 6 play the holes from left to right.
* Where places are too close together for your finger, leave it there for a moment: then you get a magnifying glass. It
  also comes after a tap between two places. The next tap in it chooses one.
* Somebody says hello when you open a game, and goodbye when you leave it. A tap on the picture ends that.
* The seagull, the monkey and the hyena are the teachers: click them when it is your turn, and they give you a hint if
  they have one. Everybody says again what they have said last when you click them.
* The hand leads from a game to the menu. In the menu, it ends everything, and the window or the tab closes, if the
  browser lets the page do that. If not, the page says goodbye, and you close it yourself: on the home screen of an
  iPhone or iPad, for example, or in a tab where you have typed the address.
* The page remembers your choices, the level you have reached, and a game that you save, for each of the three games.
* Not there: the tutorials, the history videos (the globe), and players of their own.

## What it needs

* The Danish CD from 1996. The page doesn't know other editions, such as the English one.
* A browser from spring 2022 or newer. On iPhone and iPad, that means iOS 15.4.
* It is tested in Chrome and Edge on a computer, also at the sizes of phones and tablets, and an earlier version was
  tried on an iPhone. It hasn't been tested on a tablet, on an Android phone or in Firefox yet.

## Versions

The start page shows the number of the version, and [CHANGELOG.md](CHANGELOG.md) tells what has changed. A new version
comes by itself when the page is opened with a connection. If you still see the old number then, close the page and open
it again. Saved games stay.

Until 2026-12-27, the page was at `bulgrak.github.io/kalaha`. In a browser, that address leads to the new one, and your
saved games and the data of the CD are there already. If you have put the old page on your home screen, you can go on
playing there, but it gets no new versions. For those, open the new address in the browser and put that page on the home
screen. On iPhone and iPad, you have to choose the CD there once more, and saved games stay in the old one.

## For developers

Plain JavaScript modules, with no packages and nothing to build. Any web server can show this folder, for example
`python -m http.server`. On `localhost`, `sw.js` is off, so it doesn't keep old files while you change something.

| File | What it is |
| --- | --- |
| `index.html`, `style.css`, `js/main.js` | The start page, the rules, and what leads to a game |
| `js/cd.js`, `js/gamedata.js`, `js/wav.js` | Read an image of the CD, the game's data file and its sounds |
| `js/stage.js`, `js/screen.js`, `js/sound.js` | The picture and the sound |
| `js/director.js`, `js/figure.js` | Who says and does what when |
| `js/game.js` | What the three games have in common |
| `js/moelle/`, `js/gomoku/`, `js/kalaha/` | Each game: its rules, board, teacher and computer player |
| `js/store.js`, `js/memory.js` | Keep the data of the CD and saved games on the device |
| `sw.js` | Keeps the files of the page on the device, for playing without a connection |

This is what is on the web, and nothing else: the tests, and the notes on how the original works, are kept elsewhere.
Since version 1.0.0, commit messages follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/). A
`fix` raises the last part of the version number, a `feat` the middle one.

## Copyright

The game is © 1995–96 Edmark Corporation. This is a hobby project without any connection to Edmark. Share the page, not
copies of the game.
