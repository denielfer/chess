import type { OpeningText } from "./types";

/** Openings that start with 1. d4, and the flank openings. */
export const D4: OpeningText[] = [
  {
    id: "queens-gambit",
    name: "Queen's Gambit",
    start: "1. d4 d5 2. c4",
    idea: "White offers the c-pawn to pull Black away from the centre. It is hardly a gambit, since Black cannot keep the pawn. Solid, rich, and good for a lifetime.",
    white: [
      {
        name: "Against 2... e6: Exchange Variation",
        about: "The Queen's Gambit Declined. Trading on d5 gives White an easy plan to follow.",
        moves: `d4 {Takes the centre. The queen already defends this pawn.} d5 {Black stops e4.}
          c4 {Attacks d5 from the side.} e6 {Declines: solid, but it shuts in the bishop on c8.}
          Nc3 {Adds pressure on d5.} Nf6
          cxd5 {Fixes the pawns, which tells both sides what to do.} exd5
          Bg5 {Pins the knight that defends d5.} c6
          e3 {Opens the other bishop. The one on g5 is already outside the pawns.} Be7
          Bd3 {The best diagonal, looking at h7.} Nbd7
          Qc2 {Adds to the pressure on h7 and keeps ...Bf5 out.} O-O
          Nf3 {Development is nearly done.} Re8
          O-O {Now the plan can begin.} Nf8`,
        plan: "The minority attack: Rab1, b4 and b5, to leave Black with a weak pawn on c6. The other plan is Rae1 and e4 in the centre.",
      },
      {
        name: "Against the Slav: 2... c6",
        about: "Black defends d5 and keeps the bishop on c8 free.",
        moves: `d4 d5 c4 c6 {The Slav: defends d5 without shutting in the bishop.}
          Nf3 {Develops first.} Nf6
          Nc3 {More pressure on d5.} dxc4 {Black takes at the moment when ...b5 is a threat.}
          a4 {Stops ...b5, so the pawn can be won back.} Bf5
          e3 {Opens the bishop to take on c4.} e6
          Bxc4 {The pawn is back.} Bb4 {Pins the knight and makes e4 harder.}
          O-O {White is ready for the fight over e4.} O-O
          Qe2 {Prepares e4, the move White wants most.}`,
        plan: "Play for e4. If you get it safely, the bishop on f5 has to move and White has a big centre.",
      },
      {
        name: "Accepted: 2... dxc4",
        about: "Black takes the pawn. Do not hurry: it always comes back.",
        moves: `d4 d5 c4 dxc4 {Accepts. Holding the pawn with ...b5 fails to a4.}
          Nf3 {Stops ...e5, which would free Black's game.} Nf6
          e3 {Opens the bishop and attacks c4.} e6
          Bxc4 {Takes it back with a good piece.} c5 {Black attacks the centre from the side.}
          O-O {Safety before the centre opens.} a6 {Prepares ...b5.}
          Bb3 {Moves away in advance, so that ...b5 does not win time.} Nc6
          Nc3 {Develops and controls d5 and e4.} Be7
          dxc5 {A simple way: the position opens and White is ahead in development.} Bxc5`,
        plan: "Trade queens or play Qe2, Rd1 and e4. White's pieces come out a little faster, so open the centre soon.",
      },
    ],
    black: [
      {
        name: "Declined: 2... e6",
        about: "The most solid answer. Black holds the centre and frees the game step by step.",
        moves: `d4 d5 c4
          e6 {Holds d5 with a pawn.} Nc3
          Nf6 {Develops and defends d5 again.} Bg5
          Be7 {Ends the pin.} e3
          O-O {The king is safe.} Nf3
          h6 {Asks the bishop to decide. This small move will be useful later.} Bh4
          b6 {Solves the problem of the bishop on c8: it goes to b7 or e6.} cxd5
          Nxd5 {Trades pieces, which helps the side with less space.} Bxe7
          Qxe7 {Two minor pieces will soon be gone.} Nxd5
          exd5 {The bishop on c8 is free at last.} Rc1
          Be6 {Defends d5 and stays active. On b7 it would only look at its own pawn.}`,
        plan: "Prepare ...c5 to take space on the queen's side. The pawns on c5 and d5 together give Black active play.",
      },
      {
        name: "Slav: 2... c6",
        about: "Solid like 2... e6, but with a free bishop on c8.",
        moves: `d4 d5 c4
          c6 {Holds d5 and leaves the bishop's diagonal open.} Nf3
          Nf6 {Natural development.} Nc3
          dxc4 {Now ...b5 is a threat, so White has to spend a move.} a4
          Bf5 {The point of the Slav: the bishop comes out before ...e6.} e3
          e6 {Opens the other bishop.} Bxc4
          Bb4 {Controls e4 by pinning the knight.} O-O
          O-O {The king is safe, and e4 is not easy for White.} Qe2
          Nbd7 {The last minor piece. Now ...e5 or ...c5 can follow.}`,
        plan: "Fight for e4 as long as you can. When White does get e4 in, answer with ...Bg6 and hit back with ...e5 or ...c5.",
      },
      {
        name: "Accepted: 2... dxc4",
        about: "Take the pawn, give it back, and attack the centre with ...c5.",
        moves: `d4 d5 c4
          dxc4 {Not to keep the pawn, but to gain time for ...c5.} Nf3
          Nf6 {Stops e4.} e3
          e6 {Opens the bishop. Trying to hold c4 only creates weak pawns.} Bxc4
          c5 {Attacks d4 at once. This is Black's whole idea.} O-O
          a6 {Prepares ...b5 and ...Bb7.} a4
          Nc6 {White stopped ...b5, but the square b4 is now weak.} Qe2
          cxd4 {Gives White a lone pawn on d4.} Rd1
          Be7 {There is no need to hold the extra pawn.} exd4
          O-O {Black is safe and has a clear target.} Nc3
          Nb4 {The knight uses the hole left by a4, and controls d5.}`,
        plan: "Block the pawn on d4 with a knight on d5, then develop with ...b6 and ...Bb7. Trades favour Black.",
      },
    ],
  },
  {
    id: "london",
    name: "London System",
    start: "1. d4 d5 2. Bf4",
    idea: "Almost the same set-up against everything: pawns on d4, e3 and c3, and the bishop already outside them. Easy to learn, hard to break.",
    white: [
      {
        name: "Main set-up against ...d5",
        about: "Black develops in the classical way. White builds the pyramid and then opens the centre with e4.",
        moves: `d4 {Takes the centre. The queen already defends this pawn.} d5 {Black stops e4.}
          Bf4 {The London bishop: it comes out before e3 closes the door.} Nf6
          e3 {Holds d4 and opens the other bishop.} c5 {Black attacks d4.}
          c3 {The pyramid is complete: d4 is rock solid.} Nc6
          Nd2 {This knight first. Now Qb3 is a good answer to ...Qb6, because the trick with ...c4 and ...Bf5 no longer works.} e6
          Ngf3 {Controls e5, the most important square of this opening.} Bd6 {Offers to trade the good bishop.}
          Bg3 {Lets Black take: the h-file would then open for the rook.} O-O {Black does not take on g3, as that would open the h-file for you.}
          Bd3 {Looks at h7.} b6
          e4 {Strikes while Black is busy on the queen's side. The threat is e5, which attacks two pieces.} Be7 {Steps back from the fork.}
          e5 {Gains space and pushes the knight, which guards h7.} Nh5
          Ng5 {Uncovers the queen against h5 and looks at h7.} Bxg5
          Qxh5 {Attacks the bishop and threatens mate on h7.} g6 {Closes the way to h7, but weakens the dark squares.}
          Qe2 {Back to safety. Next comes h4, with an attack on the bishop.}`,
        plan: "Attack with h4 and h5 against the pawn on g6. When the e4 break is not possible, the other standard plan is Ne5 followed by f4.",
      },
      {
        name: "Against an early ...Qb6",
        about: "Black goes for the pawn on b2, which the bishop left behind.",
        moves: `d4 d5 Bf4 Nf6 e3 c5 c3 Nc6
          Nf3 {A natural move, but now b2 has to be watched.} Qb6 {Attacks b2.}
          Qb3 {Defends b2 and offers queens.} c4 {Gains space and pushes the queen away.}
          Qc2 {Careful now: a surprise is coming.} Bf5 {The bishop cannot be taken: ...Qxb2 would win the rook on a1.}
          Qc1 {Steps aside calmly. Everything is defended.} e6
          Nbd2 {Development continues, with an eye on c4 and e4.} Be7
          Be2 {White castles next.} O-O
          O-O {Safe. White is solid, with a little less space.}`,
        plan: "Break up Black's pawns with b3. Do not rush e4: while the bishop on f5 covers that square, it loses a pawn. Try to trade that bishop first with Nh4.",
      },
      {
        name: "Against the King's Indian set-up",
        about: "Black plays ...g6 and ...Bg7. The same plan works, with a small change.",
        moves: `d4 Nf6 {Black waits before choosing a centre.}
          Nf3 {Useful in any case.} g6
          Bf4 {The same bishop, against a different set-up.} Bg7
          e3 {Holds d4, the target of the bishop on g7.} O-O
          Be2 {Here d3 would be a target for ...e5 and ...e4.} d6 {Black prepares ...e5.}
          h3 {Gives the bishop a home on h2, away from ...Nh5.} Nbd7
          O-O {Safe and solid.} Qe8 {Supports ...e5.}
          c4 {Against this set-up, more space is better than c3.} e5
          Bh2 {The little move h3 pays off.}`,
        plan: "Play on the queen's side with Nc3, b4 and c5. Black will push on the king's side, but your king has solid cover.",
      },
    ],
    black: [
      {
        name: "Classical: ...d5, ...c5 and ...Bd6",
        about: "Take the centre and offer to trade the London bishop.",
        moves: `d4 d5 Bf4
          Nf6 {Develops and controls e4.} e3
          c5 {Puts pressure on d4 straight away.} c3
          Nc6 {A second attacker against d4.} Nd2
          e6 {Opens the way for the bishop.} Ngf3
          Bd6 {Challenges White's best piece.} Bg3
          O-O {Do not take on g3: that opens the h-file for White.} Bd3
          b6 {Makes room for the other bishop on b7 and supports c5.} Ne5
          Bb7 {Defends the knight on c6, which White was attacking, and finishes development.} f4
          Ne7 {On its way to f5, where it hits the bishop on g3, or to g6, where it hits e5 and f4.}`,
        plan: "Put a knight on e4 or f5 and trade the bishop on g3. Then White's attack has little left, and after ...cxd4 you can use the c-file.",
      },
      {
        name: "Pressure on b2: ...c5 and ...Qb6",
        about: "The bishop has left b2 alone. This plan suits best when White has played Nf3 and the knight is still on b1.",
        moves: `d4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nf3
          Qb6 {Attacks b2, the weak point of the London.} Qb3
          c4 {Gains space and pushes the queen.} Qc2 {Steps back and still guards b2.}
          Bf5 {A lovely move: if White takes, ...Qxb2 wins the rook on a1. It needs the knight on f6, to hold d5, and the white knight still on b1.} Qc1
          e6 {The bishop came out first, so nothing is shut in.} Nbd2
          Be7 {Prepares to castle.} Be2
          O-O {Black is safe and has more space. The white queen on c1 is in the way.}`,
        plan: "Use the space on the queen's side: ...h6 to keep the bishop, then ...Qd8 with ...b5 and ...b4. Watch for White's e4.",
      },
      {
        name: "King's Indian set-up",
        about: "If you like to fianchetto, play ...g6 and ...Bg7, then hit d4 with ...c5 and b2 with ...Qb6.",
        moves: `d4
          Nf6 {Keeps the options open.} Nf3
          g6 {The bishop will be strong on the long diagonal.} Bf4
          Bg7 {Aims at d4 and b2.} e3
          O-O {Safe first, plans later.} Be2
          d6 {Takes e5 away from White's pieces.} h3
          c5 {Attacks d4. The bishop on g7 is behind it.} O-O
          Nc6 {More pressure on d4.} c3
          Qb6 {And on b2, which the bishop on f4 no longer defends.}`,
        plan: "Trade on d4, then play ...Be6, or ...Nd5 to chase the bishop on f4. Be careful with ...Qxb2: after Nbd2 and Nc4 the queen must run and White gets the better game.",
      },
    ],
  },
  {
    id: "catalan",
    name: "Catalan Opening",
    start: "1. d4 Nf6 2. c4 e6 3. g3",
    idea: "A Queen's Gambit with the bishop on g2. It presses on the queen's side for the whole game, and often White gives up the c-pawn for a while.",
    white: [
      {
        name: "Open Catalan: ...dxc4",
        about: "Black takes on c4. White wins the pawn back and keeps the strong bishop.",
        moves: `d4 {Takes the centre. The queen already defends this pawn.} Nf6 {Stops e4 without choosing a centre yet.}
          c4 {Takes more space.} e6 {Opens the bishop and prepares ...d5.}
          g3 {The Catalan: the bishop is going to g2.} d5
          Bg2 {It looks at d5, and through it at b7.} Be7
          Nf3 {Develops and guards e5.} O-O
          O-O {White castles before worrying about c4.} dxc4 {Black takes, and the bishop's diagonal opens.}
          Qc2 {Goes to win the pawn back.} a6 {Prepares ...b5.}
          Qxc4 {The pawn is back.} b5 {Gains time on the queen.}
          Qc2 {Keeps an eye on the c-file and on c7, which is now backward.} Bb7 {Opposes the strong bishop.}
          Bd2 {Prepares Ba5, or a4, to hold back ...c5.}`,
        plan: "Stop ...c5. If Black never gets that move, the pawn on c7 stays weak on the half-open file. Use Rc1, Ba5 and Nbd2-b3.",
      },
      {
        name: "Closed Catalan: ...c6",
        about: "Black holds d5 firmly. White prepares e4.",
        moves: `d4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O c6 {Builds a wall against the bishop on g2.}
          Qc2 {Defends c4 and supports e4.} Nbd7
          Rd1 {The rook stands opposite the centre that is about to open.} b6
          b3 {Holds c4 so that nothing hangs.} Bb7
          Nc3 {Now e4 is ready.} Rc8
          e4 {The move White was preparing. The position opens for the better pieces.}`,
        plan: "Open the centre when your pieces are ready. If Black takes on e4, you gain space, and the bishop on g2 stays strong.",
      },
      {
        name: "Against 3... Bb4+",
        about: "Black gives a check to disturb White's development.",
        moves: `d4 Nf6 c4 e6 g3 Bb4+ {A check that pulls the bishop to a less useful square.}
          Bd2 {Blocks and offers a trade.} Be7 {Black goes back: on d2 the bishop is slightly in the way.}
          Bg2 {Development as usual.} d5
          Nf3 {Guards e5.} O-O
          O-O {The king is safe.} c6
          Qc2 {Defends c4 and prepares e4.} b6
          Rd1 {Behind the d-pawn, before the centre opens.} Ba6 {Attacks c4.}
          b3 {Defends it.} Nbd7
          Bf4 {The bishop leaves d2 for a better square.}`,
        plan: "Continue with Nc3 or Nbd2 and then e4. The bishop on f4 also covers c7 and e5.",
      },
    ],
    black: [
      {
        name: "Open: ...dxc4 with ...b5 and ...Bb7",
        about: "The main reply. Black gives the pawn back but frees the pieces.",
        moves: `d4 Nf6 c4 e6 g3
          d5 {Takes a share of the centre.} Bg2
          Be7 {Solid. The king castles next.} Nf3
          O-O {Safe before the game opens.} O-O
          dxc4 {White has to spend time to win it back.} Qc2
          a6 {Prepares to gain space with ...b5.} Qxc4
          b5 {Wins a move against the queen.} Qc2
          Bb7 {The bishop challenges the one on g2.} Bd2
          Be4 {Attacks the queen again, to push it to a worse square.} Qc1
          Bb7 {A good square again. The white queen is now worse than before.}`,
        plan: "Get ...c5 in. Prepare it with ...Nbd7 and ...Rc8. Once the c-pawn is gone, Black has no problems left.",
      },
      {
        name: "Solid: 3... Bb4+ and ...c6",
        about: "Pull the bishop to d2 first, then build a wall on c6 and d5.",
        moves: `d4 Nf6 c4 e6 g3
          Bb4+ {Makes White block on a square the bishop does not want.} Bd2
          Be7 {Back. Trading would only help White develop.} Bg2
          d5 {The same centre as usual, with the bishop on d2 slightly misplaced.} Nf3
          O-O {Safety first.} O-O
          c6 {Closes the bishop's diagonal.} Qc2
          b6 {Gives the other bishop a way out.} Rd1
          Ba6 {Attacks c4.} b3
          Nbd7 {Everything is developed, and ...c5 is coming.}`,
        plan: "Play ...Rc8 and then ...c5 to free the position. Stay patient: this set-up has no weak points.",
      },
      {
        name: "Early ...dxc4 with ...Nc6",
        about: "Take before White castles and hold the pawn with ...b5.",
        moves: `d4 Nf6 c4 e6 g3 d5 Bg2
          dxc4 {Takes at once, before White has castled. Qa4+ wins the pawn back, but it brings the queen out early.} Nf3
          a6 {Threatens to keep the pawn with ...b5.} O-O
          Nc6 {Blocks the bishop's diagonal and attacks d4.} e3
          Bd7 {Protects the knight on c6, so that ...b5 works.} Qe2
          b5 {Black keeps the pawn for now, and White has to prove something for it.}`,
        plan: "Develop with ...Be7 or ...Bd6 and castle. Give the pawn back when it frees your pieces, not before.",
      },
    ],
  },
  {
    id: "english",
    name: "English Opening",
    start: "1. c4",
    idea: "Controls d5 from the side and keeps the centre pawns back. White often plays a Sicilian with an extra move, or goes into a Queen's Gambit.",
    white: [
      {
        name: "Against 1... e5: Four Knights",
        about: "A Sicilian with the colours reversed and an extra move for White.",
        moves: `c4 {Controls d5 without giving Black a target.} e5 {Black takes the centre.}
          Nc3 {More control over d5.} Nf6
          Nf3 {Attacks e5.} Nc6
          g3 {The bishop belongs on the long diagonal.} d5 {Black opens the centre.}
          cxd5 {Trades a side pawn for a centre pawn.} Nxd5
          Bg2 {Lines up with d5 behind the knight on f3. The threat is Nxe5, which opens the diagonal.} Nb6 {Steps back in time.}
          O-O {The king is safe.} Be7
          d3 {Holds e4 and opens the other bishop.} O-O
          a3 {Prepares b4, to gain space.} Be6
          b4 {The plan: the queen's side belongs to White.}`,
        plan: "Play on the queen's side: Bb2 or Be3, Rc1 and Na4 or Ne4-c5. The half-open c-file and the bishop on g2 work together.",
      },
      {
        name: "Symmetrical: 1... c5",
        about: "Black copies. White uses the extra move to open the centre first.",
        moves: `c4 c5 {Black copies White's idea.}
          Nc3 {Controls d5.} Nc6
          g3 {The usual bishop.} g6
          Bg2 {Controls the long diagonal.} Bg7
          Nf3 {Prepares d4.} Nf6
          O-O {Castles before opening the game.} O-O
          d4 {White gets there first.} cxd4
          Nxd4 {A good knight in the centre.} Nxd4
          Qxd4 {The queen is safe here, because the knight on f6 blocks the bishop.} d6
          Qd3 {Steps out of the bishop's way before Black moves the knight.}`,
        plan: "White has more space and free pieces. Play Be3 or Bd2, Rac1 and b3, and squeeze slowly.",
      },
      {
        name: "Against ...Nf6 and ...e6: 3. e4",
        about: "Black aims for a Nimzo-Indian or a Queen's Gambit. White takes the centre instead.",
        moves: `c4 Nf6 {Flexible: Black waits.}
          Nc3 {Prepares e4.} e6
          e4 {Takes the centre and threatens e5.} d5 {Hits back at once.}
          e5 {Attacks the knight.} d4 {Counterattacks the other knight.}
          exf6 {Both sides take a knight.} dxc3
          bxc3 {Takes towards the centre.} Qxf6
          d4 {White has the bigger centre.} e5 {Black attacks it before it settles.}
          Nf3 {Defends d4 and develops.} exd4
          Bg5 {Wins time on the queen.} Qe6+
          Be2 {Blocks and gets ready to castle.}`,
        plan: "Develop fast and use the time the black queen has lost. White takes back on d4 and castles.",
      },
    ],
    black: [
      {
        name: "1... e5 with ...d5",
        about: "Take the centre and play an open Sicilian with colours reversed.",
        moves: `c4
          e5 {Takes the space White left.} Nc3
          Nf6 {Prepares ...d5.} Nf3
          Nc6 {Defends e5.} g3
          d5 {Opens the game before the bishop reaches g2.} cxd5
          Nxd5 {Black has good space in the centre.} Bg2
          Nb6 {Moves away before White wins something on d5.} O-O
          Be7 {A quiet and solid square.} d3
          O-O {King safe.} a3
          Be6 {Takes control of d5 and c4.} b4
          a5 {Asks questions of White's pawns at once.} b5
          Nd4 {The knight jumps to a strong square.}`,
        plan: "Use the knight on d4 and the pawn on a5. Then play ...f6 and ...c6. Black has a good share of the centre.",
      },
      {
        name: "1... e5 with ...Bb4",
        about: "Simple: trade the bishop for a knight and push ...e4.",
        moves: `c4 e5 Nc3 Nf6 Nf3 Nc6 g3
          Bb4 {Gets ready to take on c3 and weaken the pawns.} Bg2
          O-O {Quick development.} O-O
          e4 {Gains space and pushes the knight.} Ng5
          Bxc3 {Takes now, before the knight on c3 can capture e4.} bxc3
          Re8 {Defends e4.} f3
          exf3 {Opens the file for the rook.} Nxf3
          d5 {Hits the centre at once, with the rook on the half-open file.}`,
        plan: "Use the e-file and the doubled c-pawns. White has the two bishops, so keep the pieces active and take space.",
      },
      {
        name: "Symmetrical with an early ...d5",
        about: "Copy with 1... c5, then take the centre with a set-up that gives Black more space.",
        moves: `c4
          c5 {Controls d4, just as White controls d5.} Nf3
          Nf6 {Prepares ...d5.} Nc3
          d5 {Breaks the symmetry first.} cxd5
          Nxd5 {A strong knight for the moment.} g3
          Nc6 {Develops and covers d4.} Bg2
          Nc7 {Avoids the trade and prepares ...e5. Space is worth the lost time.} O-O
          e5 {Black now has a big grip on d4.} d3
          Be7 {Castle next.}`,
        plan: "Finish with ...O-O, ...Be6 and ...f6. The pawns on c5 and e5 keep White's pieces from the centre.",
      },
    ],
  },
  {
    id: "reti",
    name: "Réti Opening",
    start: "1. Nf3 d5 2. c4",
    idea: "White attacks the centre from the sides with pieces instead of filling it with pawns. Flexible and hard to prepare against.",
    white: [
      {
        name: "Two long diagonals: against ...e6",
        about: "Black builds a classical centre. White aims both bishops at it.",
        moves: `Nf3 {Stops ...e5 and shows nothing yet.} d5 {Takes the centre.}
          c4 {Attacks it from the side.} e6 {Holds d5.}
          g3 {The first bishop goes to the long diagonal.} Nf6
          Bg2 {Points at d5. The pressure comes when the knight on f3 moves.} Be7
          O-O {Safe before anything opens.} O-O
          b3 {The second bishop follows.} c5
          Bb2 {Both bishops now look at the centre and beyond.} Nc6
          cxd5 {Trades before Black can close the centre with ...d4.} exd5
          d4 {Stops ...d4 for good and puts pressure on c5.} Bf5
          Nc3 {Attacks d5.} Rc8
          dxc5 {Leaves Black with a lone pawn on d5.} Bxc5
          Rc1 {The rook faces the one on c8, on the open file.}`,
        plan: "Attack the pawn on d5: put a knight on d4 to block it and look at it with the bishop on g2 and the queen. Trades favour White.",
      },
      {
        name: "When Black takes: 2... dxc4",
        about: "White wins the pawn back with the bishop and has an easy game.",
        moves: `Nf3 d5 c4 dxc4 {Takes, but cannot keep it.}
          e3 {Opens the bishop to take on c4.} Nf6
          Bxc4 {The pawn is back.} e6
          O-O {Development is ahead of Black's.} c5
          b3 {The other bishop goes to b2, where it has a clear view.} Nc6
          Bb2 {Aims at f6 and g7.} a6
          a4 {Stops ...b5.} Be7
          Nc3 {All the minor pieces are out, and d4 can come at any time.}`,
        plan: "Play Qe2, Rfd1 and d4. You will get a Queen's Gambit Accepted with a good version of the bishop on b2.",
      },
      {
        name: "Against 2... d4",
        about: "Black takes space. White plays against the advanced pawn.",
        moves: `Nf3 d5 c4 d4 {Gains space, but the pawn can become a target.}
          g3 {The bishop will press along the diagonal that is now open.} Nc6
          Bg2 {No black pawn on d5 blocks it any more.} e5 {Black builds a big centre.}
          d3 {Holds e4 and stops the pawns.} Nf6
          O-O {King first.} Be7
          b4 {A pawn to pull the bishop and knight away from the centre.} Bxb4
          Nxe5 {White gets the centre pawn back.} Nxe5
          Qa4+ {The point: the check also attacks the bishop on b4.} Bd7
          Qxb4 {Material is level, the big black centre is gone, and the queen stops Black from castling.}`,
        plan: "Attack the pawn on d4, which has lost its support. After ...b6 and ...c5 step back with Qd2 and open the centre with e4 or f4.",
      },
      {
        name: "Against 2... c6",
        about: "Black defends as in the Slav and brings the bishop out.",
        moves: `Nf3 d5 c4 c6 {Holds d5 and keeps the bishop free.}
          g3 {The usual bishop. The pawn on c4 can be won back if taken.} Nf6
          Bg2 {Points at d5. The pressure comes when the knight on f3 moves.} Bf5
          O-O {Castles first.} e6
          d3 {Takes e4 away from the black pieces.} h6 {A way out for the bishop.}
          b3 {Defends c4 and prepares Bb2.} Be7
          Bb2 {Both bishops are on their diagonals.} O-O
          Nbd2 {Prepares e4, which would shut out the bishop on f5.}`,
        plan: "Prepare e4 with Qe2 or Re1. If it works, Black's bishop has nothing to look at.",
      },
    ],
    black: [
      {
        name: "Solid: ...c6 and ...Bg4",
        about: "The safest set-up. The pawns stay on light squares and the bishop comes out before ...e6.",
        moves: `Nf3
          d5 {Takes the centre.} c4
          c6 {Holds d5 firmly.} b3
          Nf6 {Develops.} g3
          Bg4 {The bishop comes out before the door closes.} Bg2
          e6 {Now this is safe to play.} Bb2
          Nbd7 {Prepares ...e5.} O-O
          Bd6 {Controls e5.} d3
          O-O {Black has a sound position with no weak points.}`,
        plan: "Aim for ...e5 with ...Re8 or ...Qe7. ...a5 and ...a4 is also useful against the pawn on b3.",
      },
      {
        name: "Classical: ...e6 and ...c5",
        about: "Take a full share of the centre and develop naturally.",
        moves: `Nf3 d5 c4
          e6 {Holds d5 with a pawn.} g3
          Nf6 {Develops.} Bg2
          Be7 {Prepares to castle.} O-O
          O-O {Safe.} b3
          c5 {Takes space on the queen's side.} Bb2
          Nc6 {Develops and prepares ...d4.} e3
          d4 {Gains space and shuts out the bishop on b2.} exd4
          cxd4 {This pawn cramps White's pieces and holds c3 and e3.} Re1
          Re8 {Supports ...e5.} d3
          Bc5 {Protects d4 once more.}`,
        plan: "Prepare ...e5 to support the pawn on d4. White plays against it with Ne5 and Nd2, so keep d4 well defended.",
      },
      {
        name: "Ambitious: 2... d4",
        about: "Take space right away and support it with ...c5.",
        moves: `Nf3 d5 c4
          d4 {Gains space and takes c3 away from the white knight.} g3
          c5 {Supports d4. This is safer than an early ...e5.} Bg2
          Nc6 {Holds d4 again and prepares ...e5.} O-O
          e5 {The big centre is ready.} d3
          Nf6 {Develops towards the king's side.} e3
          Be7 {Ready to castle. The centre can take care of itself.} exd4
          exd4 {Black keeps more space.}`,
        plan: "Castle, then play ...Re8 and ...Bf5. The pawn on d4 divides White's position in two, so keep it well defended.",
      },
    ],
  },
];
