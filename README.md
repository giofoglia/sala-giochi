# Sala Giochi

An offline game library for the iPhone: plain HTML, CSS and JavaScript, no build step.

    index.html, settings.html   the library and its settings
    games.js                    the list of games, one line each
    sw.js                       the service worker: keeps every file on the phone (VERSION is at the top)
    shared/                     styles, fonts and lib.js, used by every page
    games/<id>/                 one folder per game

## Publish a change

1. Raise `VERSION` at the top of `sw.js`. Without this the phones may keep the old files.
2. Commit and push. Each phone downloads the new version the next time the library is opened online.

If any listed file is missing, the update is refused and the phones keep the version they have.

## Add a game

1. Make `games/<id>/` with `index.html`, `icon.png` (512 x 512) and `files.json`, the list of all the folder's files (leave out `files.json` itself).
2. Add its line to `games.js`: `{ id: '<id>', name: 'Its name' },`
3. Raise `VERSION` in `sw.js`.

`games/cherry-ladra/index.html` is the model for the page. What `shared/lib.js` gives a game:

    Lib.topBar({help})            the bar with the way back, sound and rules
    Lib.store(id).get/set         saved data (included in the backup)
    Lib.setRecord(id, text)       the line under the game's tile
    Lib.settings.sound            respect it; 'lib-setting' fires on window when it changes
    Lib.audioSession()            call it in a tap before making sounds (the iPhone's silent switch)
    Lib.vibrate()                 call it while handling a tap
    Lib.offline()                 at the end of the game's script

## Chess (games/scacchi)

`chess.js` has the rules, `brain.js` the computer player, `opponents.js` the characters, their openings and what they say, `worker.js` runs the thinking off the page. No outside code.
To change how strong a character is, edit its `brain` line in `opponents.js` (what the numbers mean is in `brain.js`, at `choose()`). The strengths shown are estimates from several hundred games between them and against Stockfish at fixed levels.

`board.js` draws the board and handles taps and drags, for the games and for the puzzles.

### Puzzles

`puzzles.txt` holds 2,000 puzzles rated 600 to 1600, 200 in every step of 100, chosen from the open collection at https://database.lichess.org (CC0). One line each: id, rating, themes, position, moves. `puzzles.js` runs them and explains the theme letters. Every solution was checked with Stockfish before it went in.

The pieces in `games/scacchi/pieces/` were drawn by Colin M.L. Burnett (CC BY-SA 3.0).
