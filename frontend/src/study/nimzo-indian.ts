import type { OpeningText } from "./types";

export const NIMZO_INDIAN: OpeningText = {
  id: "nimzo-indian",
  name: "Nimzo-Indian Defence",
  start: "1. d4 Nf6 2. c4 e6 3. Nc3 Bb4",
  idea: "Black pins the knight on c3 to fight for e4. Often the bishop takes that knight: White gets the two bishops, and Black gets quick development or weak pawns to attack. One of the soundest answers to 1. d4.",
  defence: true,
  white: [
    {
      name: "Main line: 4. e3, when Black plays ...d5 and ...c5",
      about: "White develops naturally and gets two bishops and a solid centre.",
      moves: `d4 {Takes the centre. The queen already defends this pawn.} Nf6 {Stops e4 for the moment.}
        c4 {Takes space and controls d5.} e6 {Opens the way for the bishop on f8.}
        Nc3 {Prepares e4.} Bb4 {Pins the knight, so e4 would lose a pawn.}
        e3 {Frees the bishop on f1. The pieces can now come out naturally.} O-O
        Bd3 {Controls e4 and looks at h7.} d5 {Takes a share of the centre.}
        Nf3 {Develops and controls e5.} c5 {Attacks d4.}
        O-O {The king is safe, and the knight on c3 is no longer pinned.} Nc6
        a3 {Asks the bishop to decide.} Bxc3
        bxc3 {White has the two bishops, and d4 has more support.} dxc4
        Bxc4 {Takes back, and the doubled pawns are gone.} Qc7 {Prepares ...e5.}
        Bb2 {Defends c3. The bishop waits for the centre to open.} e5 {Black takes space and frees the bishop on c8.}
        h3 {Covers g4, which Black's pieces would like to use.}`,
      plan: "Play Qe2 and bring the rooks to the centre. If ...e4 comes, step back with Nd2 and prepare f3. If Black trades on d4, take back with the c-pawn. Open positions suit your two bishops.",
    },
    {
      name: "Classical: 4. Qc2, when Black castles",
      about: "White gets the two bishops without doubled pawns. The price is time spent with the queen.",
      moves: `d4 Nf6 c4 e6 Nc3 Bb4
        Qc2 {Covers c3, so there will be no doubled pawns, and controls e4.} O-O
        a3 {Asks the bishop at once.} Bxc3+
        Qxc3 {The two bishops, and healthy pawns.} b6 {The other bishop goes to b7, to look at e4.}
        Bg5 {Pins the knight that guards e4.} Bb7
        e3 {Opens the way for the other bishop.} d6 {Controls e5.}
        f3 {Covers e4 and prepares to push there later.} Nbd7 {Supports the knight on f6.}
        Bd3 {Controls e4 again and looks at h7.} c5 {Attacks d4.}
        Ne2 {The pawn has taken f3, so the knight goes here. It supports d4.} Rc8 {The rook faces the queen on c3.}
        Qd2 {Steps off the c-file. If e4 comes later, the queen will also defend the bishop on g5.}`,
      plan: "Castle and play Rac1. If ...Ba6 attacks c4, defend it with b3. If Black trades on d4, take back with the e-pawn. If ...h6 comes, go back to h4. Push e4 only when your pieces are ready.",
    },
    {
      name: "4. f3, when Black plays ...d5 and ...c5",
      about: "White wants e4 straight away. This is sharper, because the pieces come out later.",
      moves: `d4 Nf6 c4 e6 Nc3 Bb4
        f3 {Prepares e4 at once. The knight on g1 loses its best square.} d5 {Stops e4.}
        a3 {Asks the bishop to decide.} Bxc3+
        bxc3 {The pawns are doubled for now, but they support the centre.} c5 {Attacks d4.}
        cxd5 {Trades off a doubled pawn.} Nxd5 {The knight attacks c3.}
        dxc5 {Wins a pawn for the moment.} Qa5 {Attacks both c3 and c5.}
        e4 {The move White wanted, and it wins time on the knight.} Ne7
        Be3 {Defends c5.} O-O
        Qb3 {Defends c3 and looks at b7.}`,
      plan: "Develop quickly with Bb5 and Ne2, then castle. After ...e5 the bishop is better on c4. Black no longer has a dark-squared bishop, so yours on e3 is strong. Give the extra pawn back if that saves time.",
    },
    {
      name: "4. Nf3 and 5. Bg5, when Black castles",
      about: "Simple development. White accepts a lone pawn on d4 and gets active pieces for it.",
      moves: `d4 Nf6 c4 e6 Nc3 Bb4
        Nf3 {A useful move, whatever Black chooses.} O-O
        Bg5 {Pins the knight.} c5 {Attacks d4.}
        e3 {Supports d4 and frees the bishop on f1.} cxd4
        exd4 {Takes back and half-opens the e-file for a rook.} h6
        Bh4 {Keeps the pin.} d5 {Takes a share of the centre.}
        Rc1 {Supports c3, so a trade there will not double the pawns.} dxc4 {Leaves White with a lone pawn on d4.}
        Bxc4 {Takes back with a good piece.} Nc6 {Attacks d4.}
        O-O {The king is safe, and all the minor pieces are out.} Be7 {Ends the pin on f6.}
        Re1 {The rook stands on the half-open file and looks at e6.}`,
      plan: "Play a3 and Ba2, then Qd3 and Bb1 to line up against h7. Keep the pieces on: simple trades make the lone pawn on d4 weaker. If ...Nh5 offers bishops, though, taking on e7 is fine.",
    },
  ],
  black: [
    {
      name: "Main line: against 4. e3",
      about: "White's most natural move. Black gives White a lone pawn on d4 and plays against it.",
      moves: `d4
        Nf6 {Stops e4 for the moment.} c4
        e6 {Opens the way for the bishop.} Nc3
        Bb4 {Pins the knight, so e4 would lose a pawn.} e3
        O-O {Castles before showing a plan.} Bd3
        d5 {Takes a share of the centre.} Nf3
        c5 {Attacks d4.} O-O
        dxc4 {The bishop has to move a second time to take back.} Bxc4
        cxd4 {If White takes back with the pawn, it stands alone on d4.} exd4
        b6 {The bishop goes to b7, where it controls d5.} Bg5
        Bb7 {Holds back d4-d5 and looks at f3.} Re1
        Nbd7 {Develops and supports the knight on f6.} Rc1
        Rc8 {Takes the open file and attacks the bishop on c4.}`,
      plan: "No white pawn can defend d4, so it is your target. If a piece attacks the bishop on b4, take on c3 or go back to e7. ...h6 is useful when the bishop on b4 is safe. Do not hurry to take on f3.",
    },
    {
      name: "Classical: against 4. Qc2",
      about: "White avoids doubled pawns. Black gives up the bishop, develops fast and controls e4.",
      moves: `d4 Nf6 c4 e6 Nc3 Bb4 Qc2
        O-O {Development first.} a3
        Bxc3+ {White gets the two bishops, but the queen has to move again.} Qxc3
        b6 {The bishop will control e4 from b7.} Bg5
        Bb7 {The diagonal is open, all the way to g2.} e3
        h6 {Asks the bishop to decide.} Bh4
        d6 {Keeps white pieces away from e5.} Nf3
        Nbd7 {Supports the knight on f6 and prepares ...c5.} Be2
        c5 {Attacks d4.} O-O
        Rc8 {Faces the queen on c3. The c-file may open soon.}`,
      plan: "While the white queen is on c3, look for ...Ne4: it hits the queen and uncovers your own queen against the bishop on h4. If White guards e4 with Nd2, ...Nd5 works in the same way. If the queen has left c3, play ...g5 first, or that bishop takes your queen.",
    },
    {
      name: "Saemisch: against 4. a3",
      about: "White asks the bishop at once and accepts doubled pawns. Black attacks the one on c4.",
      moves: `d4 Nf6 c4 e6 Nc3 Bb4 a3
        Bxc3+ {Gives White doubled pawns.} bxc3
        c5 {Fixes the pawn on c4, which is now a target.} e3
        Nc6 {Develops. Later the knight goes to a5.} Bd3
        O-O {The king is safe.} Ne2
        b6 {Prepares ...Ba6.} e4
        Ne8 {Avoids the pin with Bg5 and clears the way for the f-pawn.} O-O
        Ba6 {Attacks c4.} f4 {White wants f5, with an attack.}
        f5 {Stops that push.}`,
      plan: "Play ...Na5 to attack c4 a second time, but answer Ng3 with ...g6 first, because the knight attacks f5. If White takes on f5, take back with the e-pawn.",
    },
    {
      name: "Leningrad: against 4. Bg5",
      about: "White pins the knight too. Black breaks the pin and closes the centre, where the knights do well.",
      moves: `d4 Nf6 c4 e6 Nc3 Bb4 Bg5 {Pins a knight too, but the bishop leaves the queen's side.}
        h6 {Asks the bishop to decide.} Bh4
        c5 {Attacks d4.} d5 {Gains space. This is the usual reply.}
        d6 {Defends c5 and prepares ...e5.} e3
        Bxc3+ {Gives White doubled pawns.} bxc3
        e5 {Closes the centre. White's bishops have less to do now.} f3
        Nbd7 {Develops and supports the knight on f6.} Bd3
        g5 {Ends the pin.} Bg3
        Qe7 {Supports e5, and ...e4 may come later.} Ne2
        Kd8 {The king walks to c7. With the centre closed it is safer there than behind the pushed pawns.}`,
      plan: "Play ...Kc7. If White plays h4, answer with ...g4, which keeps the h-file closed. If White plays a4, stop the pawn with ...a5. Then play ...Nh5 or ...Nb6.",
    },
  ],
};
