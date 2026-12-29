import type { OpeningText } from "./types";

/** Black meets 1. e4 with the c-pawn. */
export const SICILIAN: OpeningText = {
  id: "sicilian",
  name: "Sicilian Defence",
  start: "1. e4 c5",
  idea: "Black fights for d4 with a wing pawn instead of copying White. The pawns are different from the start, so both sides can play for a win. There is a lot of theory, but the plans repeat themselves.",
  defence: true,
  white: [
    {
      name: "English Attack against the Najdorf",
      about: "Black plays 2... d6 and 5... a6, the most popular Sicilian. White castles long and sends the g-pawn forward.",
      moves: `e4 {Takes the centre and opens the way for the bishop and the queen.} c5 {Fights for d4 from the side.}
        Nf3 {Develops and prepares d4.} d6 {Covers e5 and opens the way for the bishop on c8.}
        d4 {Opens the centre, so that the pieces get free play.} cxd4 {Trades a wing pawn for a centre pawn.}
        Nxd4 {The knight stands well in the centre, and White is ahead in development.} Nf6 {Develops and attacks e4.}
        Nc3 {Defends e4.} a6 {The Najdorf: it keeps the white pieces out of b5 and prepares ...b5.}
        Be3 {The first step of a simple set-up: Qd2, f3, long castling and g4.} e5 {Pushes the knight. The price is that no black pawn can guard d5 any more.}
        Nb3 {Steps back and keeps an eye on c5 and a5.} Be6 {Watches d5.}
        f3 {Defends e4 again and keeps a black knight out of g4.} Be7
        Qd2 {Clears the last piece out of the way of long castling.} O-O
        O-O-O {The kings are on opposite sides, so both players can attack with pawns.} Nbd7 {Supports the knight on f6.}
        g4 {The attack begins: g5 will push away a knight that guards d5.} b5 {Black attacks on the other side.}
        g5 {Attacks the knight. Black must move it or hit back at once.}`,
      plan: "After ...b4 play Ne2 and then f4, to open lines against the king. After ...Nh5 jump to d5 with the knight.",
    },
    {
      name: "Yugoslav Attack against the Dragon",
      about: "Black plays 5... g6 and puts the bishop on g7. White castles long and tries to open the h-file.",
      moves: `e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 {The Dragon: the bishop will look down the long diagonal.}
        Be3 {Supports the knight on d4, which that bishop will aim at.} Bg7
        f3 {Defends e4 and stops ...Ng4, which would bother the bishop on e3.} O-O
        Qd2 {Lines up with the bishop to play Bh6 later, and makes room for castling.} Nc6 {Develops and attacks d4.}
        Bc4 {Points at f7 and makes the freeing move ...d5 much harder.} Bd7 {Makes room for a rook on c8.}
        O-O-O {Now it is a race between two attacks.} Rc8 {The rook looks at the bishop on c4, behind the knight.}
        Bb3 {Leaves the c-file before the knight on c6 moves away.} Ne5 {Heads for c4, where it would attack the queen and the bishop on e3.}
        Kb1 {Leaves the c-file, where the black rook is looking. A useful quiet move before the attack.}`,
      plan: "Play h4 to open the file with h5. If Black stops it with ...h5, trade the bishop on g7 with Bh6. If Black starts with ...Nc4, take the knight and push g4 instead. If ...b5, take it with the knight from d4.",
    },
    {
      name: "Rossolimo: 3. Bb5 against 2... Nc6",
      about: "Black plays 2... Nc6. White trades the bishop for the knight and avoids the long open lines.",
      moves: `e4 c5 Nf3 Nc6 {Develops and adds to the control of d4.}
        Bb5 {The Rossolimo: White is ready to take on c6 and spoil Black's pawns.} g6 {Prepares a good diagonal for the bishop.}
        Bxc6 {Black gets doubled pawns, and White keeps a solid position.} dxc6 {Opens the way for the queen and the bishop on c8.}
        d3 {Defends e4 and keeps the centre closed, which suits the knights.} Bg7
        h3 {Keeps the bishop on c8 out of g4.} Nf6
        Nc3 {Develops and defends e4 again.} O-O
        Be3 {Attacks the pawn on c5.} b6 {Defends it.}
        Qd2 {Prepares Bh6.} e5 {Takes space and holds back d4.}
        Bh6 {Offers to trade the bishop that guards the black king.} Qd6 {Defends e5.}
        Bxg7 {Black's king loses its best defender.} Kxg7
        O-O {White is safe and has no weaknesses.}`,
      plan: "Play Nh2 and f4 to open the f-file for the rook. If Black plays ...Ba6, play b3 first to stop ...c4. Against ...Nh5, which covers f4, use Ne2 first. On the other side, a4 is a useful move.",
    },
    {
      name: "Against 2... e6: the Taimanov",
      about: "Black plays 2... e6 and brings the queen to c7. The set-up with Be3, Qd2 and f3 works here as well.",
      moves: `e4 c5 Nf3 e6 {Covers d5 and opens the way for the bishop on f8.}
        d4 {Opens the centre.} cxd4
        Nxd4 {Takes back with a strong knight.} Nc6 {Develops and attacks the knight.}
        Nc3 {Develops and defends e4 in advance.} Qc7 {A common square for the queen. It watches e5.}
        Be3 {Supports the knight on d4.} a6 {Stops Nb5, which would bother the queen.}
        Qd2 {Makes room for long castling.} Nf6
        O-O-O {The king leaves the centre, and the rook comes to the d-file.} Be7
        f3 {Defends e4 and prepares g4.} b5 {Black starts to advance too.}
        g4 {The same plan as in the English Attack.} Nxd4
        Bxd4 {From here the bishop looks at f6 and, behind it, g7.} Bb7
        g5 {Pushes the knight to the edge of the board.} Nh5`,
      plan: "Play Kb1, and then Ne2 to support f4 and d4. The other bishop goes to h3, where it looks at e6. The game is about level, with chances for both sides.",
    },
    {
      name: "Alapin: 2. c3",
      about: "One plan against every Sicilian. This is the line with 2... d5; after 2... Nf6, White plays 3. e5 Nd5 4. d4.",
      moves: `e4 c5
        c3 {Prepares d4, so that a pawn can take back there.} d5 {Strikes first. White has no knight move to c3 to chase the queen.}
        exd5 {Takes and brings the queen out.} Qxd5
        d4 {Takes space in the centre.} Nf6
        Nf3 {Develops and supports d4.} e6
        Bd3 {Looks at h7 and gets ready to castle.} Nc6
        O-O {The king is safe, and now c4 or taking on c5 is possible.} cxd4
        cxd4 {White has a lone pawn on d4 and free play for the pieces. Taking it twice loses the queen to Bb5+.} Be7
        Nc3 {Develops with an attack on the queen.} Qd6
        Re1 {The rook controls e4 and e5.} O-O
        a3 {Keeps the black pieces out of b4.}`,
      plan: "Put the other bishop on e3 first, to hold d4. Then line up Bc2 and Qd3 against h7. Avoid too many trades: the pawn on d4 gets weaker as pieces leave the board.",
    },
  ],
  black: [
    {
      name: "Najdorf against the English Attack",
      about: "The main line with 5... a6. White castles long, and Black answers with an attack on that side.",
      moves: `e4 c5 {Fights for d4 and makes the two sides different from the first move.} Nf3
        d6 {Covers e5, so the knight can go to f6 without being pushed away at once.} d4
        cxd4 {Black gives a wing pawn for a centre pawn and gets a half-open c-file.} Nxd4
        Nf6 {Develops and attacks e4, which brings the knight to c3 in front of the c-pawn.} Nc3
        a6 {The Najdorf: it takes b5 away from the white pieces and prepares ...b5.} Be3
        e5 {Pushes the knight and takes space. From now on d5 needs watching.} Nb3
        Be6 {Develops and watches d5.} f3
        Be7 {A quiet square, and Black is ready to castle.} Qd2
        O-O {The king is safe for now.} O-O-O
        Nbd7 {Supports f6 and leaves the c-file free for a rook.} g4
        b5 {Starts Black's own attack.} g5
        b4 {Attacks the knight on c3 before moving the one on f6.}`,
      plan: "After Ne2 step back with ...Ne8 and push ...a5 and ...a4 against the knight on b3. Speed matters more than a pawn here.",
    },
    {
      name: "Dragon against the Yugoslav Attack",
      about: "For those who like sharp play. If White castles at move nine without Bc4, hit back at once with ...d5.",
      moves: `e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3
        g6 {The Dragon: from g7 the bishop will look down the long diagonal.} Be3
        Bg7 {The bishop is Black's best piece, in attack and in defence.} f3
        O-O {Castles before White's pawns arrive.} Qd2
        Nc6 {Develops and attacks d4.} Bc4
        Bd7 {Makes room for a rook on c8.} O-O-O
        Rc8 {The rook belongs on the half-open file, facing the white king.} Bb3
        Nxd4 {Trades White's strong knight and clears the c-file.} Bxd4
        b5 {Takes space and prepares ...b4 against the knight on c3.}`,
      plan: "Continue with ...a5, which threatens ...a4 against the bishop. If White stops it with a3 or a4, play ...b4. If White plays h4 and h5 instead, go on with ...a4. If g5 attacks the knight, move it first. If White takes on a7, play ...b4 at once. If White plays Nd5, take it, trade bishops on g7 and take back with the king: the attack on the queen's side goes on.",
    },
    {
      name: "Sveshnikov: 2... Nc6 and 5... e5",
      about: "Black accepts a hole on d5 for active pieces. If you play 2... Nc6, also look at 3. Bb5, the Rossolimo.",
      moves: `e4 c5 Nf3
        Nc6 {Develops and adds to the control of d4.} d4 {Opens the centre.}
        cxd4 {Trades a wing pawn for a centre pawn.} Nxd4
        Nf6 {Develops and attacks e4.} Nc3
        e5 {Pushes the knight at once. The price is a hole on d5.} Ndb5 {Looks at d6, where a check would be unpleasant.}
        d6 {Keeps the knight out of d6.} Bg5 {Pins the knight that guards d5.}
        a6 {Sends the knight to the edge.} Na3
        b5 {Threatens ...b4, which would attack both knights.} Nd5 {Avoids the fork and uses the hole.}
        Be7 {Ends the pin.} Bxf6
        Bxf6 {Black has the two bishops in return for the hole on d5.} c3 {Gives the knight on a3 a way back.}
        O-O {The king is safe, and the f-file may open later.} Nc2
        Bg5 {A better diagonal for the bishop, and now the f-pawn can move.}`,
      plan: "Trade the knight on d5 with ...Ne7 or ...Be6. When the pieces are ready, ...f5 gives play on the king's side. If White plays a4, take it and answer Rxa4 with ...a5.",
    },
    {
      name: "Against the Alapin: 2... Nf6",
      about: "White plays 2. c3 to build a full centre. Black attacks e4 at once and then hits the pawn on e5.",
      moves: `e4 c5 c3 {The Alapin: White wants to take back on d4 with a pawn.}
        Nf6 {Attacks e4 while White cannot defend it with a knight on c3.} e5
        Nd5 {A good square: the pawn on c3 keeps the other knight from chasing it.} d4
        cxd4 {Opens the centre before it becomes too strong.} Nf3 {White develops first and takes back later.}
        Nc6 {Develops, holds the pawn on d4 for now and attacks e5.} cxd4
        d6 {Attacks the pawn on e5.} Bc4
        Nb6 {Moves away and attacks the bishop.} Bb5
        dxe5 {Opens the centre. If the pawn takes back, the queens are traded and White cannot castle.} Nxe5
        Bd7 {Ends the pin and offers trades.} Nxd7
        Qxd7 {White's strong knight is gone, and the queen looks at d4.} Nc3
        e6 {Makes way for the bishop and controls d5.} O-O
        Be7 {Black is ready to castle.}`,
      plan: "Castle, put a rook on d8 and keep d5 under control. The pawn on d4 has no pawn next to it, so every trade helps Black.",
    },
    {
      name: "Against 3. Bb5+: the Moscow",
      about: "After 2... d6 White gives a check instead of opening the centre. Black trades bishops and gets a solid game.",
      moves: `e4 c5 Nf3 d6 Bb5+ {The Moscow Variation. White avoids the open lines.}
        Bd7 {Blocks the check and offers a trade.} Bxd7+
        Qxd7 {Takes with the queen and leaves c6 for the knight.} O-O
        Nc6 {Develops and watches d4 and e5.} c3 {Prepares d4.}
        Nf6 {Attacks e4.} Re1 {Defends e4.}
        e6 {Opens the way for the bishop and prepares ...d5.} d4
        cxd4 {Opens the c-file for later.} cxd4
        d5 {Hits e4 and stops White's centre.} e5
        Ne4 {Jumps forward instead of going back.} Nbd2 {Challenges the knight.}
        Nxd2 {One pair of knights less makes Black's game easier.} Bxd2
        Be7 {Ready to castle.}`,
      plan: "Castle and bring the rooks to c8 and d8 or double them on the c-file. The bishop that would be blocked by e6 and d5 is already gone, so Black has no bad piece.",
    },
  ],
};
