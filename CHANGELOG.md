# Changelog

What has changed for those who play. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

The start page shows the version number. The numbers work much like those of
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). The first one goes up when saved games or the stored data of
the CD can't be used any more. Otherwise, the second one goes up when there is something new, and the third one when
there are only corrections.

Before 1.0.0, versions had no numbers. Those changes are listed by the day on which they came to the page. "The
original" is the game of 1996.

## [1.1.1] - 2026-12-30

### Changed

- Who has chosen only `TOUCAN.ELF` is told how to add the films.
- A film that a scratched CD has damaged isn't taken, and the page says at once that one is missing. It used to be kept,
  and one only found out in a game.

### Fixed

- A double click on the globe or on "?" shows the film. The second click used to end it at once. And a click just when a
  film ends no longer means the game behind it.
- The second half of a double click no longer means what the first one has only just brought up. The original ignores
  it, too. Before, a double click
  - on "Fjern cd'ens data" could remove the data and the films before anybody had seen the question,
  - on "Fortsæt spillet" or "Spil videre" could make a move,
  - and on a game in the menu, or on the hand in a game, cut off the greeting or the goodbye.
- After a call or an alarm, a film goes on where it was, with its sound. Before, it could be silent from then on. With a
  loudspeaker that begins late, it could be silent from the start.
- An interview that somebody left before it began comes again another time.
- If a film can't be shown, "?" opens the rules. It could happen that nothing came at all.
- If something goes wrong while the films are added once more, those that were there stay. And the image of the CD can
  be chosen together with other files, such as a `.cue`.
- On a small phone, one sees at once what the page says about the chosen files.
- If the data of the CD can't be removed, the page says so.

## [1.1.0] - 2026-12-29

### Added

- The films of the CD, as in the original. The page takes them from the player's own CD as well, if it gets an image of
  the whole CD.
  - The globe shows a film about the history of a game, and "?" one that explains how to play. A tap ends a film.
  - Once in a while, the teacher holds up a sign with a globe instead of having a hint. A tap on the teacher then shows
    a short interview about strategy in real life.
- Who has chosen the CD before can add the films with "Tilføj filmene" on the start page, from an image of the CD or
  from the files of the films. Saved games stay. Without the films, everything is as it was.
- The rules of all three games can be read on the start page. In a game, "?" still opens them if the films aren't there.
- On a computer, the films can also be dragged onto the start page, like the image of the CD before.

### Changed

- With the films, the page keeps about 90 MB on the device. Without them, it is still about 50 MB.

### Fixed

- Before the opponent moves, he waits for a moment. That time goes on while a panel is open, as in the original. It used
  to stand still then.

## [1.0.1] - 2026-12-29

### Fixed

- The rules on the page tell more, and some mistakes in them are corrected. They say who the teacher is on levels 9 and
  10, for example, what to do when the magnifying glass comes, and when four in a row can't be stopped any more.
- The tip for the home screen has the new name in the menu of Chrome on Android. On an iPhone or iPad, it also says that
  Safari doesn't forget saved games there. Otherwise, it may do so after a week's break.
- Against the computer, Go-Moku needed a Firefox from August 2022 or newer. One from spring 2022 should do now, as for
  the other two games.

## [1.0.0] - 2026-12-29

The first version with a number. All three games of the CD are there.

### Added

- The start page shows the number of the version, so one can see whether a device has the newest one.
- `README.md` and this file.

## 2026-12-28

### Added

- The last move can also be taken back when a game is over, and so can the opponent's first move if he has begun.
- After an error, a game goes on from the last move. If something goes wrong there again, one can begin a new one.
- The page says so if the browser doesn't keep saved games, or if a part of the page doesn't load.
- Where a browser can't make any sound, one can play without.

### Changed

- The page rests while nothing moves. A phone's battery should last longer, but that hasn't been measured.
- Three minutes after the last tap or click, everything stands still until the next one, as in the original.
- Kalaha, as in the original:
  - One can make a move while stones are still on their way, or while somebody is talking.
  - When the counter at the bottom right is open, it shows how many stones are in the hole under the mouse, or under a
    finger that rests there.
  - The opponent waits for at least three seconds before he moves.

### Fixed

- A saved game that can't be read no longer keeps anybody from playing.
- If a game is open in two windows, its older state no longer takes the place of the newer one.
- When a phone loses the connection to the stored data of the CD, the page opens it again instead of asking for the CD.
- A copy of the CD in which some of the game's data is missing is refused.
- If the computer's move never comes, the page works one out itself. The game used to stand still.
- Many small differences from the original are gone:
  - When moves are taken back: once somebody has moved, for example, the opponent can't begin any more.
  - In Kalaha: how the stones fly, lie in their holes and sound.
  - How the figures stand, blink and wait, and when they speak up. In a game for two, the teacher also shows whose turn
    it is after she has said something.
  - Figures answer as soon as a finger goes down on them.

## 2026-12-27

### Added

- Mølle and Go-Moku, with all their boards, figures, sounds and hints, and ten levels, for beginners and experts,
  against the computer or for two. Go-Moku has ten sizes of the board.
- The menu of the original. The choices, the level and a saved game are kept for each of the three games.
- A magnifying glass where places are too close together for a finger.
- When a move of Kalaha is taken back or made again, one sees its stones fly. In Go-Moku, the stones of a move that is
  made again light up.

### Changed

- The page is at <https://bulgrak.github.io/strategispil/> now, because it isn't only Kalaha any more. In the same
  browser, the first address (`/kalaha/`) leads there, and saved games are there already. A page on a home screen goes
  on working at the first address, but gets no new versions.
- It has a new icon: a mask, the globe and a Kalaha board, like the icon of 1996, but drawn anew.
- The hand in the menu ends the game, as in the original. It used to lead to the start page.

### Fixed

- Greetings and goodbyes, as in the original: the choices come after the greeting, not at the same time. A tap ends a
  greeting or a goodbye, and then nothing more is heard of it.
- Mølle: pieces that lie on the board are behind the figures, so the Viking has his arm on the coin beside him. Pieces
  that move, light up or vanish are no longer beside their place.
- Kalaha: in a game for two, the teacher showed the stone of the wrong player. Figures say again what they have said
  last when one clicks them, and hints come as often as in the original.

## 2026-12-26

### Added

- Kalaha, with the pictures, figures, sounds and hints of the original, and ten levels, for beginners and experts,
  against the computer or for two. Moves can be taken back, and a game can be saved.
- The page takes the pictures and sounds from a copy of the player's own CD, which has to be chosen once. It can be put
  on the home screen of a phone, and it also works without a connection.

[1.1.1]: https://github.com/Bulgrak/strategispil/releases/tag/v1.1.1
[1.1.0]: https://github.com/Bulgrak/strategispil/releases/tag/v1.1.0
[1.0.1]: https://github.com/Bulgrak/strategispil/releases/tag/v1.0.1
[1.0.0]: https://github.com/Bulgrak/strategispil/releases/tag/v1.0.0
