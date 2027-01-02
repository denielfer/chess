# Chess

A desktop chess app for Windows built around Stockfish 19. Once it is built, it works
offline and needs no account.

- **Play** against ten ready-made opponents, from Beginner to full Stockfish, or
  opponents you set up yourself. With or without clocks, with premoves. Or against a
  friend, both at the same computer.
- **Analysis** of any position: several lines, arrows and an evaluation bar.
- **Game review**: every move gets a kind, from brilliant (!!) to blunder (??), and each
  side gets an accuracy.
- **Puzzles**: about 25,000, by theme and rating, with your own puzzle rating.
- **Study** of sixteen openings: how to play each one and how to play against it, with
  practice from memory. And of the middlegame: play positions where you are ahead, behind
  or just out of the opening, and see which moves turned the game.
- **Skills**: a look at your last 40 games that rates each side of your play, from the
  opening to the endgame, and says what to train.
- **Sound** for moves, captures, checks, the clock and the end of a game.

![A game against the opponent Club 1700](docs/images/play.png)

## Requirements

- Windows. The app is made for Windows 11; the only extra Windows 10 may need is the
  [WebView2 runtime](https://developer.microsoft.com/microsoft-edge/webview2/).
- About 100 MB of disk for the engine.
- Free memory: analysis uses 1 GB by default, and a game review running at the same time
  uses as much again. You can lower it to 256 MB, or raise it, in **Settings**.

There is no ready-made version to download yet, so you build it yourself. For that you
also need:

- [Go](https://go.dev/dl/) 1.26 or newer.
- [Node.js](https://nodejs.org) 22.12 or newer, in a version with long-term support
  (22, 24, 26...). The test tool does not support 23 and 25.
- The `wails3` command, in the same version as the library in `go.mod`:

  ```powershell
  go install github.com/wailsapp/wails/v3/cmd/wails3@v3.0.0
  ```

  Go puts it in the `bin` folder of `go env GOPATH`, which must be in your `PATH`.

## Build and run

Download this repository, open PowerShell in its folder and run:

```powershell
.\get-engine.ps1   # once: downloads Stockfish 19 to engine\ and checks its SHA-256
wails3 build       # creates bin\chess.exe
.\bin\chess.exe
```

The download of the engine and the first build need the internet. If PowerShell refuses
to run the script, use `powershell -ExecutionPolicy Bypass -File .\get-engine.ps1`.

The app looks for `engine\stockfish.exe` beside `chess.exe`, one folder up, and in the
current folder.

## Playing

Pick an opponent, your colour and a clock, or play without one. You can also start from a
position of your own (FEN).

- **Opponents**: Beginner, Novice, Casual, Club 1400, Club 1700, Expert 2000, Master 2300,
  Grandmaster 2700, Elite 3100 and Stockfish at full strength. **New opponent** makes your
  own, by Elo (1320 to 3190) or skill level, blunder chance, and time, depth or nodes per
  move.
- **A friend**, first in the list, is a second person at this computer. You take turns on
  the same board, which can turn by itself to the one who moves. Taking back undoes one
  move at a time, and there are no premoves.
- **During a game** you can take moves back, offer a draw, resign, flip the board and show
  the evaluation bar. The engine only agrees to a draw in a level game, after 20 moves.
- **Premoves**: make your move while the engine is thinking. A premoved pawn always becomes
  a queen.
- **Conditional premoves**: while the engine is thinking, move one of *its* pieces first and
  then your answer: "if the pawn takes, my knight takes back". Two arrows show the plan. Your
  move is only played if the engine makes that very move. A right click takes it back.

Finished games are saved by themselves. **A game in progress is not**: closing the app
loses it.

## Analysis and game review

![Review of a game, on a brilliant move](docs/images/analysis.png)

The picture shows Paul Morphy's "Opera Game", played in Paris in 1858.

- **Open a game** from **Games**, or paste one with **Import**: a PGN with a single game,
  or a FEN position. **Copy PGN** copies the main line.
- **Try your own moves** at any point; the original game stays as it was. These extra lines
  are not saved.
- **The review** starts by itself when you open a game that has none yet, and you can turn
  that off. For better results, run it again with more time per move.
- **Kinds of move**: Brilliant, Great, Best, Excellent, Good, Book, Forced, Inaccuracy,
  Mistake, Missed chance and Blunder. For the weaker ones the review shows the better move.

A game pasted in **Analysis** is not kept. To keep it, import it in **Games**, where you can
also search, sort, filter and delete games, and see your record against each opponent.

## Puzzles

![A puzzle with a hint](docs/images/puzzles.png)

Choose a theme and a difficulty: around your rating, easier, harder, or a range of your own.
Your rating starts at 1200. A hint, the solution or a wrong move makes the puzzle count as
failed.

After a wrong move, **Why not?** plays the answer to it on the board and says what it costs: a
checkmate, a piece, or only the better position. Until the puzzle is over it does not show the
solution. At the end your wrong moves stand in the solution, each to be looked at again.

**Play from here** lets you play on from the position on the board against Stockfish at depth 24,
once the puzzle has been solved or failed. Take moves back, or step back and play something else,
to try as many variations as you like; **Back to puzzle** returns to where you were. None of this
changes your rating.

## Study

**Middlegame** gives you a position to play against an opponent of your choice:

- **Convert**: you are ahead, and have to keep the advantage or win.
- **Hold**: you are behind, and have to save the game or at least not get worse.
- **From the opening**: the end of one of the opening lines, first those you have learned.
  **Play on from here**, at the end of a lesson, does the same with that line.

Every move is checked while you play. Its kind appears on the piece almost at once, the same
kinds as in a game review, and may still change while the engine goes on to depth 24. Resting
the pointer on it shows the better move. **Take back** undoes your last move as often as you
like, and **Hint** shows the engine's top move, also at depth 24. The engine therefore keeps
the processor busy during these games, although it looks no deeper while your opponent thinks;
**Settings** has the number of threads it may use.
Play to the end, or stop after 15 moves, to see your three worst moves with a better one for
each. You can play on from any of them, or go through the game move by move: when the engine
preferred another move, it is named and drawn as a green arrow.

The positions of Convert and Hold come from the puzzle collection and were checked with
Stockfish. These games are not saved in **Games**; **Analyse** opens one in the analysis.

**Openings** has the Italian Game, Ruy Lopez, Scotch, Vienna, King's Gambit, Queen's Gambit,
London System, Catalan, English and Réti for White, and the Sicilian, French, Caro-Kann,
Pirc and Modern, King's Indian and Nimzo-Indian for Black. Each shows how to play it with one
colour and how to play against it with the other, with a main line and its alternatives.

- **The lesson** goes through the line and says why each move is played, and what to aim for
  at the end.
- **Practise** asks you for the moves of your side while the app plays the other one. A line
  played without wrong moves or hints is marked as learned.

The openings are in order of use by masters since 2016. Below them is a list of the ten that Magnus
Carlsen has played most, with links to the lessons. The counts were made in December 2026,
from the [Lichess masters database](https://lichess.org/analysis#explorer) and the
[PGN Mentor](https://www.pgnmentor.com/) collection.

## Skills

**Assess my games** goes through your last 40 games, or as many as there are, and compares your
moves with those of Lichess players of each rating in rapid games. The engine reviews first the
games that have no review yet; you can go on playing meanwhile, or stop and carry on later.

- **Overall** and nine aspects: opening, hanging pieces, punishing mistakes, quiet positions,
  pawn moves, king under fire, converting an advantage, holding a worse position and endgame.
- Each rating comes with the range that holds it in about 80% of the cases. An aspect with few
  moves gets no number. Three never get one and have only the facts: in tests, quiet positions and
  the endgame said no more about a player than the overall rating, and king under fire comes up too
  seldom.
- **Work on this first** names an aspect only when it is clearly below the rest of your play.
- Each aspect lists the moves that cost you most. You can open them in the analysis, or **replay
  your own positions** against the engine.
- **Copy for discussion** copies the results as text, to talk them over with somebody or with an
  AI assistant.

Read the ranges, not only the numbers: aspects whose ranges overlap a lot are about equal. You play an
engine, perhaps without a clock, and the players you are compared with had one. The engine says what a
move costs, not why; the aspects come from simple rules about the position. Imported games do not count, since
they do not say which side was yours, nor do games from a position of your own.

The table that the ratings come from is `internal/skills/reference.json`. `internal/skills/calibrate`
makes it from the [Lichess game database](https://database.lichess.org/#standard_games) and tests it on
players who were left out of it.

`go build -o bin/coach.exe ./tools/coach` builds a command that prints the latest assessment, goes
through a game and checks a position or a line with Stockfish. It only reads your data, and helps an
assistant that can run commands to check what it says.

## Keyboard and mouse

| Where | Keys | Effect |
| --- | --- | --- |
| Game, analysis and study | Left, Right | previous or next move |
| Game, analysis and study | Home, End | first or last position |
| Game and analysis | F | flip the board |
| Puzzles | H | hint |
| Puzzles | Enter | next puzzle, once this one is over |
| Puzzles | Backspace | take back a move, in **Play from here** |
| Puzzles | Esc | back to the puzzle |
| Study | H | hint, in practice and training |
| Everywhere | Ctrl+1 to Ctrl+7 | go to a page |
| Everywhere | ? | list of keys |
| Analysis | Up, Down | change to another line |
| Analysis | Esc | back to the game |
| Analysis | Backspace or Ctrl+Z | undo a move you added |
| Middlegame training | Backspace or Ctrl+Z | take back your last move |
| Board | right click, or drag with the right button | mark a square or draw an arrow, in green; Shift for red, Alt for blue |

## Your data

Settings, your own opponents, games, assessments, puzzle progress and a log are in `%APPDATA%\Chess`.
A file that turns out to be damaged is renamed to `*.corrupt-<time>` and the app goes on
without it.

Deleted games go to `games\trash` in that folder, which the app never empties. To get one
back, move its file to `games` and restart the app.

A few choices, such as those of the last new game, the openings you learned and the
middlegames you passed are kept by WebView2 in `%APPDATA%\chess.exe`, which is a folder in
spite of its name.

| Variable | Effect |
| --- | --- |
| `CHESS_DATA` | Uses another folder in place of `%APPDATA%\Chess`. |
| `CHESS_ENGINE` | Uses another engine program and skips the checksum check. |

### Removing the app

Close it, then delete the folder where you built it, `%APPDATA%\Chess` and
`%APPDATA%\chess.exe`. To keep your games, copy `%APPDATA%\Chess\games` first.

## Development

Go and [Wails v3](https://v3.wails.io) on the back, React and TypeScript on the front.

`wails3 dev` rebuilds and reloads on changes. It uses your real games and settings; set
`CHESS_DATA` to a test folder to keep them apart.

Tests:

```powershell
go test ./internal/...
cd frontend; npm ci; npm test
```

The tests that need the engine are skipped when Stockfish is not there. The folders for
other systems in `build` come from the Wails template and are not used.

## Licence

This project has no licence for now, so all rights are reserved. You can read the code here
and fork it on GitHub, but that does not give you permission to use, change or share it
elsewhere. It is a personal project, with no ties to Stockfish or Lichess.

**No warranty:** this project is provided as is, without warranty of any kind. Anyone who uses
it does so at their own risk, and the author is not liable for any damage or loss caused by
its use.

The parts made by others keep their own licences:

| Part | Licence |
| --- | --- |
| [Wails v3](https://github.com/wailsapp/wails) | MIT |
| [Stockfish 19](https://github.com/official-stockfish/Stockfish) | GPL-3.0 |
| [chess.js](https://github.com/jhlywa/chess.js) | BSD-2-Clause |
| [Lichess puzzle database](https://database.lichess.org/#puzzles) (a selection) | CC0 |
| [Lichess game database](https://database.lichess.org/#standard_games) (statistics made from it) | CC0 |
| [Piece sound](https://freesound.org/s/351518/), "chess_move_on_alabaster.wav" by mh2o | CC0 |

The full list, with the notices for third-party files kept in this repository, is in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

The board, the pieces, the icon and the tunes were made for this app. Stockfish is a separate
program: the app starts it and talks to it over UCI, and it is not part of this repository.
To distribute Stockfish along with the app, follow its own licence.
