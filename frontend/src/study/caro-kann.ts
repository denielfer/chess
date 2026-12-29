import type { OpeningText } from "./types";

export const CARO_KANN: OpeningText = {
  id: "caro-kann",
  name: "Caro-Kann Defence",
  start: "1. e4 c6",
  idea: "Black supports ...d5 with the c-pawn, so the bishop on c8 is not shut in. It is one of the most solid answers to 1. e4. The price is that the knight on b8 cannot use c6, its best square, while the pawn stands there.",
  defence: true,
  white: [
    {
      name: "Classical Variation: 4... Bf5",
      about: "The traditional main line. White gains space on the king's side by chasing the bishop.",
      moves: `e4 {Takes the centre and opens the way for the bishop and the queen.} c6 {Prepares ...d5 without blocking the bishop on c8.}
        d4 {Takes the full centre while it is allowed.} d5 {Attacks e4. White has to defend, push or trade.}
        Nc3 {Develops and defends e4.} dxe4 {Trades the centre pawn, to give the bishop on c8 an open road.}
        Nxe4 {The knight stands well in the centre.} Bf5 {Develops the bishop before ...e6 and attacks the knight.}
        Ng3 {Steps out of danger and attacks the bishop.} Bg6 {The natural retreat.}
        h4 {Threatens h5, when the bishop would be trapped.} h6 {Makes room for the bishop on h7.}
        Nf3 {Develops and thinks of Ne5, to attack the bishop again.} Nd7 {Develops and covers e5.}
        h5 {Gains space. The pawn will cramp Black's king's side.} Bh7 {Out of reach, and still on the same diagonal.}
        Bd3 {Offers to trade Black's most active piece.} Bxd3 {A fair trade: with less space, Black is happy to have fewer pieces.}
        Qxd3 {The queen takes back and leaves the first row.} e6 {Opens the way for the bishop on f8.}
        Bd2 {Clears the way to castle queen's side.} Ngf6 {Develops and covers e4.}
        O-O-O {The king is safe, and a rook now stands on the d-file.}`,
      plan: "Play Ne4 and Kb1, then use the extra space with c4. If Black castles king's side, prepare g4 to open lines there.",
    },
    {
      name: "Against 4... Nf6",
      about: "Black offers a trade of knights and accepts doubled pawns in return for easy development.",
      moves: `e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 {Attacks the knight on e4 at once.}
        Nxf6+ {Trades, which doubles Black's pawns.} exf6 {Opens the way for the bishop on f8. White now has four pawns against three on the queen's side.}
        c3 {Holds d4 firmly.} Bd6
        Bd3 {Points at h7.} O-O
        Qc2 {Attacks h7 together with the bishop.} Re8+ {Uses the open file before White can castle.}
        Ne2 {Blocks the check. From here the knight can go to f4 or g3.} h5 {Takes the pawn out of danger and heads for h4.}
        O-O {The king is safe.} h4 {Takes g3 away from the knight.}
        h3 {Stops the pawn before it comes to h3 and loosens the king's cover.} Nd7
        Bd2 {Develops and connects the rooks.}`,
      plan: "Put a rook on e1 and trade rooks on the open file. Later push c4: the extra pawn on the queen's side counts most in an ending.",
    },
    {
      name: "Advance Variation: 3. e5",
      about: "White takes space and lets the bishop out to f5. Here Black strikes back early with ...c5.",
      moves: `e4 c6 d4 d5
        e5 {Gains space and closes the centre.} Bf5 {The bishop comes out before ...e6 shuts it in.}
        Nf3 {Develops and supports d4 and e5.} e6 {Holds d5 firmly and opens the way for the other bishop.}
        Be2 {A quiet move that prepares to castle.} c5 {Strikes at d4, at the cost of moving this pawn twice.}
        Be3 {Defends d4 and makes dxc5 a real idea.} cxd4
        Nxd4 {Takes back and attacks the bishop on f5.} Ne7 {Develops and defends the bishop once more.}
        Nd2 {This knight is going to f3, to support d4 and e5.} Nbc6
        N2f3 {White's centre is firm.} Bg4 {Black wants to remove the knight that defends e5.}
        O-O {Castles and lets Black take.} Bxf3
        Nxf3 {White now has the two bishops.} Ng6 {Attacks e5 for the second time.}
        c4 {Opens the game while Black's king is still in the middle. Taking on e5 now is bad for Black: after Nxe5 and cxd5 the lines to the king open.}`,
      plan: "After ...dxc4, take back with the bishop and bring a rook to c1. The two bishops and the lead in development give a small advantage.",
    },
    {
      name: "Panov Attack: 4. c4",
      about: "White trades on d5 and attacks at once with c4. You get open lines and active pieces, with a lone pawn on d4.",
      moves: `e4 c6 d4 d5
        exd5 {Trades, to open the position.} cxd5 {Takes back towards the centre.}
        c4 {Attacks d5 at once.} Nf6 {Develops and defends d5.}
        Nc3 {Attacks d5 again.} Nc6 {Develops and looks at d4.}
        Bg5 {Puts pressure on the knight that defends d5.} e6 {Defends d5 again, but shuts in the bishop on c8.}
        Nf3 {Develops and defends d4.} dxc4 {Leaves White with a lone pawn on d4.}
        Bxc4 {The bishop takes back on an active square.} Be7 {Ends the pin and prepares to castle.}
        O-O {The king is safe.} O-O
        a3 {Keeps the black pieces out of b4 and gives the bishop a home on a2.} a6 {Prepares ...b5.}
        Ba2 {Steps back before the pawn arrives. From here the bishop supports d5.} b5
        Qd3 {Clears d1 for a rook. With the bishop on b1, the queen will threaten h7.}`,
      plan: "Bring the rooks to e1 and d1, then choose between Bb1, aiming at h7, and the push d5. Keep the pieces on: the pawn on d4 gets weaker with every trade.",
    },
  ],
  black: [
    {
      name: "Classical with 4... Bf5",
      about: "The traditional main line. The bishop comes out first, and only then does Black play ...e6.",
      moves: `e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3 e6
        Bf4 {An active square, but the bishop can be disturbed.}
        Bb4+ {Invites c3, so that c4 later will cost White one more move.} c3
        Be7 {Back to a safe square. After ...Ngf6 Black can castle.}`,
      plan: "Play ...Ngf6 and castle king's side, then break with ...c5. ...Qa5 is another good square for the queen. Black has no weak pawns.",
    },
    {
      name: "Against the Advance: 3... Bf5",
      about: "White closes the centre with 3. e5. This is the patient way: Black prepares ...c5 with care.",
      moves: `e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2
        Nd7 {Develops and will support ...c5.} O-O
        Ne7 {Leaves f6 to the white pawn. This knight wants to go to f5.} Nbd2
        h6 {Gives the bishop a way back to h7.} Nb3 {Makes ...c5 harder to play.}
        Bh7 {Frees f5 for the knight.} Be3 {Develops and gives d4 more support.}
        Nf5 {A fine square, with an attack on the bishop.} Bd2 {Keeps the bishop.}
        Be7 {Develops and prepares to castle.} a4 {Takes space on the queen's side.}
        O-O {The king is safe behind a closed centre.} a5
        Rc8 {Puts the rook behind the c-pawn, to support ...c5.}`,
      plan: "Break with ...c5. That is the move the whole set-up prepares. If White plays g4, answer ...Nh4 to trade a pair of knights.",
    },
    {
      name: "Against the Exchange: 4. Bd3",
      about: "White trades on d5 and develops quietly. Black gets easy moves and a clear plan on the queen's side.",
      moves: `e4 c6 d4 d5 exd5 cxd5 Bd3 {Keeps the black bishop out of f5.}
        Nc6 {Develops and attacks d4.} c3 {Defends d4.}
        Nf6 {Develops and covers e4.} Bf4 {Takes the diagonal that ...Bd6 would like to use.}
        Bg4 {Comes out with an attack on the queen.} Qb3 {Moves away and attacks b7.}
        Qd7 {Defends b7.} Nd2
        e6 {The bishop is already outside, so this shuts nothing in.} Ngf3
        Bxf3 {Removes a knight that would like to settle on e5.} Nxf3
        Bd6 {Offers to trade White's active bishop.} Bxd6
        Qxd6 {Takes back and keeps an eye on e5.} O-O
        O-O {The pawn on b7 is safe enough: after Qxb7 Rab8 Qa6 Rb6, Black wins b2 in return, or the queens come off on a3 and White is left with broken pawns.}`,
      plan: "Play ...a6, ...Rab8 and ...b5, then ...b4. Two pawns attack three there, and White is left with a weak pawn. Watch out for a white knight on e5.",
    },
    {
      name: "Against the Panov: 4. c4",
      about: "White attacks d5 and plays for active pieces. Black takes on a lone pawn on d4 as the target.",
      moves: `e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3
        e6 {Supports d5 and opens the way for the bishop on f8.} Nf3
        Bb4 {Pins the knight on c3.} cxd5 {Leaves White with a lone pawn on d4.}
        Nxd5 {Takes back with a second attacker on c3.} Bd2 {Defends the knight and ends the pin.}
        Nc6 {Develops and attacks d4.} Bd3
        O-O {The king is safe.} O-O
        Be7 {The pin is over, so the bishop goes back to guard the king.} a3 {Keeps the knights out of b4.}
        Nf6 {Defends h7 and opens the queen's view of d4.} Be3 {Gives d4 more support.}
        b6 {Prepares ...Bb7, on the long diagonal.}`,
      plan: "Play ...Bb7 and ...Rc8, and keep d5 under control so that the lone pawn cannot advance. Every trade makes the pawn on d4 weaker.",
    },
  ],
};
