<img src="icons/icon-192.png" width="96" height="96" alt="">

# Strategispil fra hele Verden (1996) <br>Strategy Games of the World

**To play, open <https://bulgrak.github.io/strategispil/>.** You need your own Danish CD of the game.

This is a web version of Edmark's *Strategispil fra hele Verden* (1996), the Danish edition of *Strategy Games of the
World*. In English, the game was also sold as *Strategy Challenges Collection 1*.

You can play Mølle (Nine Men's Morris), Go-Moku (Gomoku, Five in a Row) and Kalaha (Mancala) on a phone, a tablet or a
computer. You play against the computer, or against another person on the same device. The page and the voices are in
Danish.

![A board of each game with pieces on it: Mølle, Go-Moku and Kalaha](readme/boards.svg)

This is only a drawing. The game itself has the pictures, sounds and films of 1996, which the page takes from your own
CD. They belong to Edmark, so they aren't in this repository, and there are no screenshots either.

The program is new, but plays like the one from 1996. It never sends the CD's data or your games anywhere.

## Getting started

1. Open <https://bulgrak.github.io/strategispil/>. On a phone or tablet, put the page on the home screen before you go
   on, and open it from there. Then it fills the screen.
   * iPhone and iPad, in Safari: tap "Share", then "Add to Home Screen". If you see "Open as Web App", turn it on. Then
     tap "Add". On newer iPhones, "Share" can be in the menu beside the address, called "More" or "Page Menu". On an
     iPad, you may have to tap "More" or "View More" after "Share".
   * Android, in Chrome: tap the three dots, then "Install and create shortcut" and "Install". Older versions and other
     browsers may call it "Add to home screen".
2. Tap "Vælg fil" ("Choose file") and pick an image of your whole CD (`.iso`, `.bin`, `.img` or `.mdf`). The file
   `TOUCAN.ELF` (49 MB) from the folder `DATA` on the CD is enough, too, but then you have to add the films separately,
   see below. You can bring the file to a phone with iCloud Drive, OneDrive or a cable, for example. On a computer, you
   can also drag it onto the page. The page only needs it once. From then on, you can also play without a connection.
3. Tap "Spil" ("Play") and choose a game. After the greeting, you choose the level, whether you play as a beginner or an
   expert, and whether there are one or two players.

If a game is still going on when you come back, "Fortsæt spillet" ("Continue the game") leads to it, and "Vælg et andet
spil" ("Choose another game") to the menu.

If the films are missing, "Tilføj filmene" ("Add the films") on the start page adds them. Pick an image of the CD there,
or the films themselves, all at once: the files ending in `.AVI` in the folder `DATA\WINRES` on the CD. The page keeps
about 40 MB of them. Your games stay.

## Playing

* Hold a phone sideways: the game is much larger then.
* "?" shows a film that explains how to play, and the globe one about the history of the game. Both are in Danish. A tap
  ends a film. Without the films, "?" opens the rules, and the globe is grey.
* "Sådan spiller du" ("How to play") on the start page leads to the rules of all three games. They explain the buttons,
  too, and are in Danish.
* In Mølle, tap a free place to put a piece there. Later, tap the piece that you want to move, and then its new place.
  You can also drag the pieces.
* In Go-Moku, tap a free square. You can also put your finger on another free square, slide the stone to the right one,
  and let go.
* In Kalaha, tap one of your holes. You don't have to wait until all stones lie still. With a keyboard, 1 to 6 play the
  holes from left to right.
* Are the places in Mølle or Go-Moku too close together for your finger? Leave it on the board for a moment, and a
  magnifying glass appears. Slide to the right place, and let go. The glass can also appear after a quick tap between
  two places. Then tap the right one in it.
* Against the computer, you move first. If you want the computer to begin, tap your opponent before your first move.
* The other figure is your teacher. If you play against the computer as a beginner, tap it when it is your turn, and it
  gives you a hint, if it has one. The teacher is the seagull in Mølle, the monkey in Go-Moku and the hyena in Kalaha.
  On levels 9 and 10, it is the wooden figures in Mølle, the turtle in Go-Moku and the bird in Kalaha.
* Once in a while, the teacher holds up a sign with a globe instead. Tap the teacher then, and you see a short interview
  about strategy in real life. That needs the films, too.
* Tap a figure, and it says again what it said last, or something new. Tap the picture to skip a greeting or a goodbye.
* The hand leads from a game to the menu. In the middle of a game, it asks first whether to keep it. In the menu, the
  hand ends everything. If the window stays open then, close it yourself.
* Not there: the list of players. All who play in the same browser go on from the same level.

## What the page keeps

* After every move, it keeps your game: one each of Mølle, Go-Moku and Kalaha. So you can close the page at any time,
  and go on later. A new game takes the place of the old one of its kind. Your choices and your level are kept, too.
* All that is only in this one browser on this one device, and so is the data of the CD. If the browser can't keep it,
  the page says so.
* It is gone if you delete what the browser has kept for the page. Private windows forget it when you close them.
* Safari may delete it when you haven't played for a week, but not if you play from the home screen. Other browsers may
  do so when space runs short.
* "Fjern cd'ens data" ("Remove the CD's data") on the start page frees about 90 MB, or 50 MB if there are no films. Your
  games stay.

## What it needs

* The Danish CD from 1996. Other editions, such as the English ones, haven't been tested.
* A browser from spring 2022 or newer. On an iPhone or iPad, that means iOS or iPadOS 15.4.
* It is tested in Chrome and Edge on a computer, also at the sizes of phones and tablets, and an earlier version was
  tried on an iPhone. It hasn't been tested on a tablet, on an Android phone or in Firefox yet.

## Versions

The start page shows the version number, and [CHANGELOG.md](CHANGELOG.md) tells what has changed. A new version comes by
itself when you open the page with a connection. If you still see the old number then, close the page and open it again.
Your games stay.

Until 2026-12-27, the page was at `bulgrak.github.io/kalaha`. In the same browser, that address leads to the new one,
and your games and the data of the CD are there already. If you have put the old page on your home screen, you can go on
playing there, but it gets no new versions. For those, open the new address, and put that page on the home screen. On
iPhone and iPad, you have to choose the CD there once more, and your games stay in the old one.

## For developers

The page is made of plain JavaScript modules, with no packages and nothing to build. Run `python -m http.server` in this
folder, and open <http://localhost:8000/>. On `localhost`, the page does without `sw.js`, so you don't see old files.
`?offline` after the address turns it on. Then it stays on, until you delete what the browser has kept for that address.

| File | What it is |
| --- | --- |
| `index.html`, `style.css`, `js/main.js` | The start page, the rules, and what leads to a game |
| `js/cd.js`, `js/gamedata.js`, `js/wav.js` | Read an image of the CD, the game's data file and its sounds |
| `js/films.js`, `js/avi.js`, `js/rle.js`, `js/cinepak.js`, `js/msadpcm.js` | Read the films, which no browser plays |
| `js/film.js`, `js/interview.js` | Show a film, and the teacher's interviews |
| `js/stage.js`, `js/screen.js`, `js/sound.js` | The picture and the sound |
| `js/director.js`, `js/figure.js` | Who says and does what when |
| `js/game.js` | What the three games have in common |
| `js/moelle/`, `js/gomoku/`, `js/kalaha/` | Each game: its rules, board, teacher and computer player |
| `js/store.js`, `js/memory.js` | Keep the data and the films of the CD, and saved games, on the device |
| `sw.js` | Keeps the files of the page on the device, for playing without a connection |

When a file of the page changes, `VERSION` in `sw.js` has to change, too. Otherwise, devices that have the page already
go on with the old files. A new file belongs in the list there.

The tests, the script that updates `sw.js`, and the notes on how the original works are kept elsewhere. Since version
1.0.0, commit messages follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/). The changelog
tells how versions are numbered.

## Copyright

The game is © 1995–96 Edmark Corporation. This is a hobby project without any connection to Edmark. Share the page, not
copies of the game.

The code, the icons and the drawing of the boards have no licence, so they may not be used elsewhere.
