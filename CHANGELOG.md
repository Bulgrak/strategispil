# Changelog

What has changed on the page. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). The page is
meant to play like the game of 1996, so many entries tell what has come closer to that.

The start page shows the number of the version. As in [Semantic Versioning](https://semver.org/spec/v2.0.0.html), its
last part goes up when something is corrected, and the middle one when there is something new. The first one goes up
when something that a device has kept can't be used any more: saved games, or the data of the CD.

Before 1.0.0, versions had no numbers. Those changes are listed by the day on which they came to the page.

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

- The last move can also be taken back when a game is over, and made again. The game goes on then, and only counts when
  it is over again. A level that was completed stays completed.
- If the opponent has begun, his first move can be taken back, too, and he makes another one.
- After an error in a game, the start page comes, and the game goes on after the last move. If something goes wrong
  again, one can also begin a new one there. The page used to be stuck.
- If the browser doesn't keep games, the page says so. They used to be lost without a word. "Gem" tries it once more.
- If the page itself can't be loaded, it says so after some seconds.
- Where a browser can't make any sound, one can play without.

### Changed

- The page rests when nothing changes: in the menu, behind a panel or the rules, while somebody thinks about a move, and
  after three minutes without a click. It used to look 60 times a second whether there was something new, and to keep
  the loudspeaker busy with silence. A phone's battery should last longer. (How much longer hasn't been measured.)
- While something moves, only those rows of the picture are drawn again in which something changes, and a screen that
  shows 120 pictures a second gets no more than others.
- The computer stops thinking about a move that nobody waits for any more.
- In Kalaha, now as in the original:
  - The counter at the bottom right shows how many stones are in the hole or the store that the mouse is on. A click on
    it opens and closes it. It used to open both counters, with the numbers of the two stores. With a finger: while it
    is open, a finger that rests on a hole or slides along them shows their numbers, and only a quick tap plays a hole.
    At the end of a game, both counters show what the players have got.
  - A click counts at any time. On a hole, it begins the move at once, even if somebody is still talking or shows whose
    turn it is, or if stones are on their way: they are all in their place then. Such clicks used to do nothing.
  - The opponent waits for 3 seconds before he moves. It used to be 0.9, or 0.4 for experts.
- The rules also say that one takes only one piece for two mills at once, and what happens in Kalaha if the hole
  opposite is empty.

### Fixed

- Saved games and the data of the CD:
  - A saved game that can't be read no longer keeps anybody from playing. It stays where it is until there is another
    one to save.
  - If somebody goes on with a game in another window, this one goes on from there. The older game used to take the
    place of the newer one.
  - If a phone loses the connection to the stored data of the CD, the page opens it again. It used to ask for the CD. It
    did that also if only the game that was played last couldn't be read, or if what had just been stored couldn't be
    read back. The other games can be played then, and the CD from its file.
  - A copy of the CD that was cut off is refused, and a damaged one can no longer use up the memory of a phone.
- "Back" and "forward", now as in the original:
  - Once somebody has moved, the opponent can no longer begin, even if the move was taken back. (He could, and "forward"
    then led into another game.)
  - The first capture, the first extra turn and the first mill are only something special once, even if they are taken
    back.
  - The hand only asks whether to save a game if there is a move in it, not when all of them have been taken back.
  - In a game for two, the teacher only makes her sign after "back" and "forward" if the turn changes.
  - In Mølle and Go-Moku, the opponent waits until one has seen a move that is made again.
  - At the levels 9 and 10 of Kalaha, the right stones fly when a move is taken back.
- The stones of Kalaha, now as in the original:
  - Captured stones set out together, and so do those that are left at the end. They used to go one after the other. And
    stones go round the ends of the board on the same ways.
  - Stones that move are in front of everything else, and those that lie in a hole are in line, the lowest one in front.
    When a hole is played, its highest stone goes to the nearest place.
  - How they sound when they are picked up and when they land. When they are counted at the end, they sound like stones
    that fall into a hole.
  - What one hears about the counter ends with the next click on the board.
- The figures of all three games, now as in the original:
  - After a phrase, a figure mostly goes back to the pose that it had before. It used to stay in the one in which the
    phrase ended.
  - The teacher's sign that she has something to say goes down with the next move, and when a move is taken back. It
    used to stay up until she did something else.
  - In a game for two, the teacher holds up the sign of the player whose turn it is all the time, and in the end the
    winner's. It used to disappear as soon as she said something. On the dark board of Kalaha, it was the wrong one from
    the second turn on.
  - Figures only blink when nobody does anything else, one at a time, and any click ends that.
  - When nobody does anything, somebody says something every 40 s. That time goes on while somebody talks now. And three
    minutes after the last click, everything stands still until the next one.
  - When a saved game goes on, one hears what one hears before a game, until the first click. Hints that have come in it
    count for the next games, too.
  - Before the opponent moves, he waits until all is quiet and nobody even blinks. If a click on the board is answered
    meanwhile, his wait begins again.
  - Hello and goodbye are heard to the end, also if the loudspeaker takes a moment to begin.
- Clicks and fingers:
  - Figures answer when a finger goes down on them, as in the original, not when it is lifted. If it stayed there for a
    while, a hint of the teacher in Go-Moku could get lost.
  - A double click on a button of a panel no longer counts as a click on the board behind it.
  - A button does nothing if what it does has become impossible while a finger was on it.
  - The mouse and a finger no longer get in each other's way. A piece that is being dragged goes back if somebody turns
    to another window or app meanwhile.
  - A hint also counts if the page is closed right after it.
- If the computer's move never comes, the page works one out itself. The game used to stand still.

## 2026-12-27

### Added

- Mølle: the village, the Viking's ship and the carved board, with all figures, sounds, hints and comments of the
  original, and its computer player. All ten levels, for beginners and experts, against the computer or for two.
  - One chooses the game in the original's own menu. Choices, results and a saved game are kept for each of them.
  - Pieces can be dragged, as in the original, or tapped, and then their new place.
  - Where places are close together, such as on the Viking's ship on a phone, a magnifying glass helps a finger: when it
    stays there for a moment, or after a quick tap that could mean two places.
- Go-Moku: the painting with the old man, the garden with the geisha and the relief with the dragon, with all figures,
  sounds, hints and comments of the original, and its computer player. All ten levels and all ten sizes of the board,
  for beginners and experts, against the computer or for two.
  - A stone appears under the finger or the mouse, follows it, and is put where one lets go of it, as in the original.
  - On a phone, the squares of the larger boards are only 12 to 16 points wide. The magnifying glass helps there, too.
- When a move of Kalaha is taken back or made again, one sees where its stones go: all of them fly at the same time, or
  slide in for experts. They used to be in their places at once. A tap on the board or a figure ends that.
- When a move of Go-Moku is made again, its stones light up for a moment.

### Changed

- The page is at <https://bulgrak.github.io/strategispil/> now, because it isn't only Kalaha any more. In a browser, the
  first address (`/kalaha/`) leads there, and saved games and the data of the CD are there already. A page that is on a
  home screen goes on working at the first address, but gets no new versions.
- It has a new icon: a mask, the globe and a Kalaha board, like the icon of 1996, but drawn anew. The start page says
  that this is a hobby project without any connection to Edmark.
- When a game is opened, somebody says hello, and the panel with the choices comes after that, as in the original. Both
  used to come at once and spoke at the same time.
- The panel says what one can choose only once for each game, not every time, and a tap on it ends that. Its buttons and
  lamps click. The question whether to save makes no sound. While a panel is open, everything stands still.
- The hand in the menu ends the game, as in the original: the window or the tab closes. It used to lead to the start
  page. Where the browser doesn't let a page close itself, it says goodbye instead. On the home screen of an iPhone,
  that is always so.

### Fixed

- In all three games, now as in the original:
  - A tap ends the greeting or the goodbye. Then nothing is heard of it any more, and nothing of the game after it has
    been left. The panel used to go on speaking.
  - Nobody's last word is cut off any more because their lips have stopped.
- In Kalaha, now as in the original:
  - In a game for two, the teacher's sign showed the stone of the wrong player.
  - A click on a figure makes it say again what it has said last, also a hint, as often as one likes. It used to be
    something else each time, and a hint came only once.
  - After a move or a click, nobody says any more what was still to be said before it.
  - When nobody does anything, somebody says something every 40 s. It used to come sooner, but only two or three times.
  - The teacher's hints have all the limits of the original. If one asks for a hint again, that counts, too. Of the two
    about capturing more than the opponent, only one comes in a game. Of hints that are equally important, it can be
    any. And she only has a look at the board when the turn passes to the other player.
  - A hint that lights something up on the board counts as given even if a click ends the light early. That goes for
    Mølle, too.
  - At the end of an animation, a figure stays as it is until it does something else, instead of going back at once. One
    can see that at the levels 9 and 10. A few pictures of the animal and the bird there were beside their place.
  - In the village, the villager is in front of the hyena where they meet.
  - Before a game, all stones leave the stores at the same time, not one after the other. For experts, they keep their
    shadows while they move.
- The keys 1 to 6 no longer make a move in Kalaha while somebody says goodbye.
- In Mølle, now as in the original:
  - A piece that lies on the board is behind the figures: the Viking has his arm on the coin beside him. Only pieces
    that move are in front of them, and lights on free places. A click with the mouse on his arm is for the Viking then,
    not for the coin. A finger still gets a place that it is near to.
  - While pieces moved, lit up or vanished, they were up to 8 pixels beside their place. The green shells came out of
    the barrel, and to the edge of the board, at the wrong points.
  - For experts, pieces also light up when a move is taken back or made again.
  - A coin that is taken makes both of its noises when it falls.

## 2026-12-26

### Added

- Kalaha, with the pictures, animations, sounds, hints and the computer player of the original.
  - The player chooses a copy of the CD once, or only its data file. It stays on the device. There is nothing from the
    CD in the page.
  - It fills the screen, is played with fingers, a mouse or the keys 1 to 6, and can be put on the home screen. From
    there it also works without a connection. Inside an app with a bar of its own, it uses the space between the app's
    buttons.
  - All ten levels, for beginners and experts, against the computer or for two. Moves can be taken back, and a game can
    be saved.

[1.0.1]: https://github.com/Bulgrak/strategispil/releases/tag/v1.0.1
[1.0.0]: https://github.com/Bulgrak/strategispil/releases/tag/v1.0.0
