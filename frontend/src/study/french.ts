import type { OpeningText } from "./types";

export const FRENCH: OpeningText = {
  id: "french",
  name: "French Defence",
  start: "1. e4 e6",
  idea: "Black prepares ...d5 and builds a solid chain of pawns. The price is the bishop on c8, which often sits behind its own pawns for a long time. If White closes the centre with e5, Black strikes back with ...c5.",
  defence: true,
  white: [
    {
      name: "3. Nc3 against the Winawer",
      about: "Black answers 3... Bb4 and gives the bishop to damage White's pawns. If Black plays 3... Nf6 instead, push 4. e5 as well and support it with f4.",
      moves: `e4 {Takes the centre and opens the way for the bishop and the queen.} e6 {Prepares ...d5, so that a pawn can take back there.}
        d4 {Takes the full centre while it is allowed.} d5 {Attacks e4. White has to defend, push or trade.}
        Nc3 {Develops and defends e4.} Bb4 {The Winawer: the knight is pinned, so it no longer defends e4.}
        e5 {Gains space and takes the pawn out of danger.} c5 {Strikes at d4, the base of the white pawns.}
        a3 {Asks the bishop to decide.} Bxc3+ {Gives the bishop to double White's pawns.}
        bxc3 {The pawns are doubled, but d4 is well supported and White has the two bishops.} Ne7 {The pawn on e5 takes f6 away, so the knight comes out here.}
        Nf3 {Develops and defends both d4 and e5.} Nbc6 {Attacks d4 again.}
        a4 {Keeps the black pieces out of a4 and frees a3 for the bishop.} Qa5 {Attacks the pawn on c3.}
        Bd2 {Defends c3. If that pawn ever moves, the bishop hits the queen.} Bd7 {Makes it possible to castle queen's side.}
        Be2 {A modest square, but now the king can castle.} c4 {Closes the queen's side and takes d3 away from the bishop.}
        Ng5 {The centre is closed, so there is time to look for a better square.} h6
        Nh3 {The knight is going to f4, where it watches e6 and h5.}`,
      plan: "Play Nf4 and castle, then bring the bishop to g4 and gain space with h4. If Black pushes ...f6 or ...f5, take the pawn: open lines suit the two bishops.",
    },
    {
      name: "Tarrasch Variation: 3. Nd2",
      about: "White defends e4 without allowing an awkward pin. This is the line where Black attacks at once with 3... Nf6.",
      moves: `e4 e6 d4 d5
        Nd2 {Defends e4. If a bishop comes to b4, c3 chases it away.} Nf6 {Attacks e4 and invites the pawn forward.}
        e5 {Gains space and pushes the knight.} Nfd7 {Steps back, ready to hit the centre with ...c5.}
        Bd3 {The best diagonal, pointing at h7.} c5 {Strikes at d4.}
        c3 {Supports d4, so that a pawn can take back there.} Nc6 {Attacks d4 again.}
        Ne2 {Defends d4 and leaves f3 free for the other knight.} cxd4
        cxd4 {White keeps a pawn on d4.} f6 {Now Black hits the other pawn, on e5.}
        exf6 {Trades, which leaves the pawn on e6 with no pawn to defend it.} Nxf6 {Black gets active pieces in return for the weak pawn on e6.}
        O-O {Safety first.} Bd6 {Develops and looks at h2.}
        Nf3 {The knight reaches its best square and controls e5.} O-O
        Bf4 {Offers to trade the bishop that guards Black's dark squares.}`,
      plan: "Trade the dark-squared bishops, then play for the e5 square and against the pawn on e6. Rc1 puts the rook on the open file.",
    },
    {
      name: "Advance Variation: 3. e5",
      about: "White takes space at once and Black attacks the pawn on d4. The ideas are easy to remember.",
      moves: `e4 e6 d4 d5
        e5 {Gains space and closes the centre.} c5 {Strikes at d4, the base of the white pawns.}
        c3 {Supports d4, so that a pawn can take back there.} Nc6 {Attacks d4 again.}
        Nf3 {Develops and defends d4.} Qb6 {Looks at b2, and at d4 behind the pawn on c5.}
        a3 {Prepares b4, to gain space on the queen's side.} c4 {Now b4 can be taken in passing. The price is that this pawn no longer attacks d4.}
        Nbd2 {Develops and looks at c4.} Na5 {Watches b3, so White cannot open the queen's side easily.}
        Be2 {Ready to castle.} Bd7
        O-O {With the centre closed, White has time to arrange the pieces.} Ne7
        Rb1 {Defends b2, so that the bishop on c1 is free to move.} h6 {Takes g5 away from the white pieces.}
        Re1 {Leaves f1 for the knight and puts the rook on the e-file.} O-O-O
        Nf1 {Opens the way for the bishop on c1. The knight is going to g3.}`,
      plan: "Play Ng3 and then h4 or Nh5, because White has more room on the king's side. If a knight comes to b3, move the bishop to e3 or f4 and keep it.",
    },
    {
      name: "Exchange Variation: 3. exd5",
      about: "A calm game with little to learn. It is also level, because it frees the bishop on c8.",
      moves: `e4 e6 d4 d5
        exd5 {Trades at once and opens the e-file.} exd5 {Takes back. The bishop on c8 is no longer shut in.}
        Nf3 {Develops and gets closer to castling.} Nf6
        Bd3 {The best diagonal, pointing at h7.} Bd6 {Black does the same, looking at h2.}
        O-O {The king is safe and the rook can come to e1.} O-O
        Bg5 {Pins the knight on f6 to the queen.} Bg4 {Black copies the idea.}
        Nbd2 {Defends the knight on f3, so the queen can leave d1 without spoiling the pawns in front of the king.} Nbd7
        c3 {Supports d4 and opens c2 for the queen.} c6
        Qc2 {Leaves the pin and lines up with the bishop towards h7.} Qc7 {Black leaves the pin too.}
        Rfe1 {Takes the open file first.}`,
      plan: "Answer ...h6 with Bh4 and then Bg3, to trade Black's best bishop. The pawns are balanced, so the game is decided by the open file and the more active pieces.",
    },
  ],
  black: [
    {
      name: "Classical Variation: 3... Nf6",
      about: "A natural answer to 3. Nc3. White takes space in the centre and Black attacks it from the side.",
      moves: `e4 e6 d4 d5 Nc3
        Nf6 {Develops and attacks e4.} e5 {Gains space and pushes the knight.}
        Nfd7 {Steps back, ready to hit the centre with ...c5.} f4 {Supports the pawn on e5.}
        c5 {Strikes at d4.} Nf3 {Defends d4.}
        Nc6 {Attacks d4 again.} Be3 {Defends d4 once more.}
        cxd4 {Trades, which opens the way for the bishop on f8.} Nxd4
        Bc5 {Attacks the knight on d4 a second time.} Qd2 {Defends the bishop on e3 and prepares to castle queen's side.}
        O-O {The king is safe, and Black can start on the queen's side.} O-O-O {The kings are on opposite sides, so both players will attack.}
        a6 {Prepares ...b5.} h4 {White starts on the king's side.}
        Nxd4 {Trades a piece, because Black has less room.} Bxd4
        b5 {The pawns set off towards the white king.}`,
      plan: "Play ...Bb7 and ...b4, to push the knight away from c3. ...Qa5 can then join the attack. If White stops this with a3, trade bishops on d4 and open the centre with ...f6.",
    },
    {
      name: "Against the Tarrasch: 3... c5",
      about: "After 3. Nd2 the knight blocks White's queen, so Black opens the centre at once.",
      moves: `e4 e6 d4 d5 Nd2
        c5 {Strikes at d4. The knight on d2 stands in the way of White's queen, so that pawn has less support.} exd5
        Qxd5 {Takes with the queen, to avoid a lone pawn on d5. With the knight on d2 and not on c3, nothing attacks the queen yet.} Ngf3
        cxd4 {Wins a pawn for a moment. White will get it back.} Bc4 {Develops and attacks the queen.}
        Qd6 {Steps aside and still defends d4.} O-O
        Nf6 {Develops and gets closer to castling.} Nb3 {Goes after the pawn on d4.}
        Nc6 {Develops and defends the pawn once more.} Nbxd4 {The pawn is won back.}
        Nxd4 {A fair trade that makes Black's game easier.} Nxd4
        a6 {Keeps the white pieces out of b5.} Re1
        Qc7 {Attacks the bishop on c4 and clears d6 for the other bishop.} Bb3
        Bd7 {Develops and makes it possible to castle queen's side.}`,
      plan: "Play ...Bd6, which looks at h2 together with the queen, and castle queen's side. Black has four pawns against three on the king's side, and ...e5 can follow later.",
    },
    {
      name: "Against the Advance: 3... c5",
      about: "White closes the centre with 3. e5. Every black piece takes aim at the pawn on d4.",
      moves: `e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3
        Nh6 {Heads for f5, to attack d4 once more.} b4 {Gains space and asks the pawn on c5 to decide.}
        cxd4 {Trades, so that d4 has no pawn to defend it.} cxd4
        Nf5 {Attacks d4 for the third time.} Bb2 {Defends d4 for the third time.}
        Bd7 {Develops and clears c8 for the rook.} g4 {Pushes the knight away, but loosens the king's side.}
        Nfe7 {Steps back. The pawn on g4 is now a target for ...h5.} Nc3
        Na5 {Heads for c4. If White takes on a5, the queen takes the bishop on b2.}`,
      plan: "Put the knight on c4 and a rook on c8. Then ...h5 attacks g4 and opens the king's side, which White has loosened.",
    },
    {
      name: "Against the Exchange: 3. exd5",
      about: "White trades and hopes for a quiet game. Black develops freely and is level at once.",
      moves: `e4 e6 d4 d5 exd5 exd5 Nf3
        Bd6 {A good square: the bishop looks at h2.} Bd3
        Ne7 {Supports ...Bf5. If a bishop comes to g5, ...f6 can push it back.} O-O
        O-O {Both kings are safe.} Re1 {Takes the open file.}
        Nbc6 {Develops and attacks d4. The bishop should not go to g4: Bxh7+ and then Ng5+ would win a pawn.} c3 {Holds d4 firmly.}
        Bf5 {Offers to trade White's best bishop.} Bg5 {Attacks the knight on e7 a second time.}
        Bxd3 {Removes the bishop that was looking at h7.} Qxd3
        Qd7 {Connects the rooks and leaves the diagonal of the bishop on g5.} Nbd2
        Rae8 {Takes a share of the open file.} Nf1 {Heads for e3 or g3.}
        f6 {Pushes the bishop back and takes e5 away from the white knight.}`,
      plan: "Play ...Nd8 and then ...Nf7 or ...Ne6, with ...c6 to hold d5. The rooks can be traded on the open file, and the game is level.",
    },
  ],
};
