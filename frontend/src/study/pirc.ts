import type { OpeningText } from "./types";

/** Black lets White build a centre and attacks it with pieces, with or without an early ...Nf6. */
export const PIRC: OpeningText = {
  id: "pirc",
  name: "Pirc and Modern Defence",
  start: "1. e4 d6 2. d4 Nf6 3. Nc3 g6",
  idea: "Black gives White the centre and plans to attack it later, with the bishop on g7 and a pawn break. White has more space, so Black needs patience and good timing.",
  defence: true,
  white: [
    {
      name: "Austrian Attack: 4. f4",
      about: "The most direct plan: three pawns in the centre and an attack on the king. This is the line where Black castles.",
      moves: `e4 {Takes the centre and opens the way for the bishop and the queen.} d6 {A quiet start. Black plans to attack the centre later.}
        d4 {Takes the whole centre, since Black allows it.} Nf6 {Develops and attacks e4.}
        Nc3 {Defends e4.} g6 {The Pirc: the bishop will go to g7 and look at d4.}
        f4 {A third pawn in the centre. Now e5 is always in the air.} Bg7
        Nf3 {Develops and supports both d4 and e5.} O-O
        Bd3 {Defends e4 and gets ready to castle.} Na6 {Prepares ...c5. If White takes there, the knight takes back.}
        O-O {King first. The attack can wait.} c5 {Black hits the centre.}
        d5 {Closes the centre and takes space.} Rb8 {Prepares ...b5.}
        Kh1 {Leaves the diagonal from b6 to g1, so there will be no checks.} Nc7
        a4 {Holds back ...b5.} b6 {A little slow. Black wants ...a6 and ...b5.}
        Qe1 {On the way to h4.} a6 {Now ...b5 is coming.}
        f5 {Opens the way for the bishop on c1. The attack starts.}`,
      plan: "Bring the pieces to the king: Qh4, then Bh6 or Ng5. If ...c4 attacks the bishop, move it away and go on with the attack.",
    },
    {
      name: "Calm system: 4. Nf3 and 5. Be2",
      about: "Simple development and more space. White gives Black nothing to attack.",
      moves: `e4 d6 d4 Nf6 Nc3 g6
        Nf3 {Develops and supports d4.} Bg7
        Be2 {A modest square, but nothing can bother the bishop here.} O-O
        O-O {Both kings are safe. White has the bigger share of the centre.} c6 {Prepares ...b5.}
        a4 {Stops ...b5.} a5 {Fixes the pawn and takes control of b4.}
        h3 {Keeps the black pieces out of g4.} Na6 {Heads for b4.}
        Be3 {Supports d4 and gets ready for Qd2.} Nb4
        Qd2 {Connects the rooks and prepares Bh6.} Re8
        Rad1 {The rook stands behind d4, on a file that may open soon.}`,
      plan: "Put the other rook on e1 and prepare e5. Bh6 trades the bishop on g7. If Black plays ...e5, take it and use the d-file.",
    },
    {
      name: "Attack with Be3, Qd2 and long castling",
      about: "The same set-up as against the Dragon. It works best when Black castles early, as here.",
      moves: `e4 d6 d4 Nf6 Nc3 g6
        Be3 {Supports d4 and prepares Qd2.} Bg7
        Qd2 {Lines up with the bishop, so that Bh6 is possible.} O-O
        O-O-O {The king goes to the other side. If ...Ng4, the bishop can go to g5.} c6 {Prepares ...b5.}
        f3 {Defends e4 and takes g4 away from the knight.} b5
        h4 {Starts the attack. The threat is h5, opening the h-file.} b4 {Chases the knight.}
        Nce2 {The knight can join the attack from here, by way of g3 or f4.} Qa5 {Attacks a2.}
        Kb1 {Defends a2 and leaves c1 free for a knight.} h5 {Black stops the h-pawn.}`,
      plan: "Trade the bishop on g7 with Bh6, and open lines with g4. If Black goes for a2 first, defend it: b3 against ...Be6, and cxb3 against ...b3.",
    },
    {
      name: "Against the Modern: 1... g6",
      about: "Black delays ...Nf6 and plays ...a6 and ...b5. White develops, castles and hits the pawn on b5.",
      moves: `e4 g6 {The Modern: the knight on g8 waits.}
        d4 {Takes the centre.} Bg7
        Nc3 {Defends e4 and develops.} d6
        Be3 {Supports d4, the pawn the bishop on g7 looks at.} a6 {Prepares ...b5.}
        Nf3 {Develops and defends d4 again.} b5 {Takes space and may push the knight with ...b4.}
        Bd3 {Defends e4, so ...b4 wins nothing.} Bb7 {Attacks e4.}
        O-O {White is ahead in development.} Nd7
        a4 {Makes Black decide what to do with the b-pawn.} b4
        Ne2 {The knight goes to the king's side.} Ngf6
        Ng3 {Defends e4 again.} O-O
        c3 {Attacks b4 and supports d4.}`,
      plan: "Hold the centre and play on the queen's side, where Black's pawns have moved. If Black allows it, push the a-pawn to a5. Qd2 and Bh6 is a useful idea on the other side.",
    },
  ],
  black: [
    {
      name: "Against the calm system: 4. Nf3 and 5. Be2",
      about: "White develops quietly. Black puts pressure on d4 until White closes the centre.",
      moves: `e4 d6 {Lets White build a centre and prepares ...Nf6.} d4
        Nf6 {Attacks e4, so White has to defend it.} Nc3
        g6 {The bishop will look at d4 from g7.} Nf3
        Bg7 {Both minor pieces on the king's side are out.} Be2
        O-O {King first. The centre comes next.} O-O
        Bg4 {Puts pressure on the knight that defends d4.} Be3
        Nc6 {Attacks d4 again.} Qd2
        e5 {Strikes in the centre and asks White to decide.} d5 {White closes the centre.}
        Ne7 {Steps back and supports ...f5.} Rad1
        Bd7 {Avoids a trade after Ne1. With the centre closed, this bishop will support ...f5.} Ne1 {Prepares f3 or f4.}
        Ng4 {Goes after the bishop on e3 and clears the way for ...f5.} Bxg4 {The best reply, before Black can take on e3.}
        Bxg4 {Black has the two bishops, and this one attacks the rook on d1.}`,
      plan: "After f3 step back with ...Bd7, and then strike with ...f5. The pawns on d6 and e5 point to the king's side, so that is where Black attacks.",
    },
    {
      name: "Against the Austrian Attack: 5... c5",
      about: "White has three pawns in the centre. Hit them at once. If 6. Bb5+, play ...Bd7, and after 7. e5 the knight goes to g4.",
      moves: `e4 d6 d4 Nf6 Nc3 g6 f4
        Bg7 {Develops before White can push e5 with effect.} Nf3
        c5 {Hits d4 before White has castled.} dxc5
        Qa5 {Black does not take back at once. The queen pins the knight, so e4 needs a new defender.} Bd3 {Defends e4.}
        Qxc5 {The pawn is back, and White has only two pawns in the centre.} Qe2 {Prepares Be3.}
        O-O {The king is safe. White cannot castle short yet, because the queen on c5 covers g1.} Be3
        Qa5 {Out of the bishop's reach, and still looking at the knight on c3.} O-O
        Bg4 {Pins the knight against the queen.} h3
        Bxf3 {Gives the bishop for a knight that supports e5.} Qxf3
        Nc6 {The last minor piece comes out and looks at b4 and d4.}`,
      plan: "Play ...Nd7 to open the bishop's diagonal, then ...Nc5 to go after the bishop on d3. The rooks belong on the half-open c-file.",
    },
    {
      name: "Against Be3 and Qd2: 4... c6",
      about: "White wants Bh6 and an attack. Black starts on the queen's side first and castles later.",
      moves: `e4 d6 d4 Nf6 Nc3 g6 Be3
        c6 {Prepares ...b5. The bishop waits, so Bh6 has no point yet.} Qd2
        b5 {Takes space. If White castles long, the pawns are already on the way.} Bd3 {Defends e4, in case ...b4 pushes the knight.}
        Nbd7 {Develops and prepares ...e5.} Nf3
        Qc7 {Adds support to e5.} O-O
        Bg7 {White has castled short, so an attack down the h-file is much less likely.} Bh6
        O-O {Black does not mind the trade.} Bxg7
        Kxg7 {The king is safe enough, as White has castled on the same side.} Rfe1
        e5 {The break Black was preparing. It stops e5 by White.}`,
      plan: "Defend e5, put a rook on e8 and gain space with ...a5. If White takes on e5, take back with the d-pawn. If White plays a4, answer with ...b4.",
    },
    {
      name: "Modern Defence: 1... g6",
      about: "Black keeps the knight on g8 for a while and advances on the queen's side first.",
      moves: `e4 g6 {The bishop comes first, and the knight on g8 waits.} d4
        Bg7 {Looks at d4 from the start.} Nc3
        d6 {Holds back e5.} Be3
        a6 {Prepares ...b5.} Nf3
        b5 {Takes space. The pawn can go to b4 to push the knight.} Bd3
        Nd7 {Prepares ...c5 and keeps an eye on e5.} O-O
        Bb7 {Attacks e4 from a distance.} Qd2
        c5 {Hits d4, the move Black has been preparing.} d5 {Closes the long diagonal of the bishop on b7.}
        Ngf6 {Now the knight comes out, with d5 and e4 in view.} Rfe1
        O-O {Black is safe and has active play on the queen's side.}`,
      plan: "Play ...Re8 and then ...e6 to attack the pawn on d5. Keep the pawn on c5 until then: after ...c4, the move ...e6 can lose the pawn on d6. If White plays a4, answer with ...b4.",
    },
  ],
};
