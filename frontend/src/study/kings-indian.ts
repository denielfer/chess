import type { OpeningText } from "./types";

export const KINGS_INDIAN: OpeningText = {
  id: "kings-indian",
  name: "King's Indian Defence",
  start: "1. d4 Nf6 2. c4 g6 3. Nc3 Bg7",
  idea: "Black lets White build a big centre and then attacks it with ...e5 or ...c5. White gets more space and engines prefer White's side, but Black gets a clear plan and often an attack on the king.",
  defence: true,
  white: [
    {
      name: "Classical: 9. b4, when Black plays ...e5 and ...Nc6",
      about: "The main line, called the Bayonet Attack. The centre is closed, so White goes straight for the queen's side.",
      moves: `d4 {Takes the centre. The queen already defends this pawn.} Nf6 {Stops e4 for the moment.}
        c4 {Takes space and controls d5.} g6 {The bishop is going to g7.}
        Nc3 {Develops and prepares e4.} Bg7 {Black lets White build a centre, to attack it later.}
        e4 {Takes the whole centre.} d6 {Guards e5 and frees the bishop on c8.}
        Nf3 {Develops and supports d4.} O-O
        Be2 {A modest square, but White is ready to castle.} e5 {Black attacks d4.}
        O-O {Castles. Going for the pawn on e5 brings nothing: Black gets it back on e4.} Nc6 {Attacks d4 again, so White has to decide.}
        d5 {Gains space and time, as the knight must move.} Ne7 {Heads for the king's side, where Black will play.}
        b4 {Takes space on the side where White is stronger. The plan is c5.} Nh5 {Looks at f4 and clears the way for ...f5.}
        Re1 {Leaves f1 free, so the bishop can step back if a knight comes to f4.} f5 {Black's usual break, against e4.}
        Ng5 {Looks at e6, and the bishop on e2 now attacks the knight on h5.} Nf6 {Steps back and attacks e4 again.}
        f3 {Holds e4 firmly.}`,
      plan: "Open the queen's side with c5. If Black plays ...c6 first, develop with Be3 before pushing. Answer ...h6 with Ne6: if Black takes, d5 is free for your other knight.",
    },
    {
      name: "Saemisch: 5. f3, when Black plays ...e5",
      about: "White holds e4 with a pawn and castles on the queen's side. The kings end up on opposite sides, so the game gets sharp.",
      moves: `d4 Nf6 c4 g6 Nc3 Bg7 e4 d6
        f3 {Makes e4 very solid and covers g4. The price is that the knight on g1 loses its best square.} O-O
        Be3 {Supports d4 and leaves d2 for the queen.} e5 {A natural reply. Hitting d4 with ...c5 is probably better.}
        d5 {Closes the centre before White castles on the queen's side.} Nh5 {Clears the way for ...f5.}
        Qd2 {Makes room to castle.} f5 {Attacks e4.}
        O-O-O {The king goes to the side where Black is not pushing pawns.} Nd7
        exf5 {Trades at a good moment: Black has to loosen something to take back.} gxf5 {Keeps a pawn on f5, but the black king has less cover.}
        Nge2 {Develops at last. From g3 this knight can attack h5 and f5.} Ndf6 {Protects the knight on h5.}
        Bg5 {Moves before ...f4 can attack the bishop, and pins the knight on f6.}`,
      plan: "Play Ng3 and Bd3 to attack h5 and f5. If ...h6 hits the bishop, take the pawn, since the queen on d2 supports you. The black king has little cover, so keep the queens on.",
    },
    {
      name: "Fianchetto: 4. g3, when Black plays ...Nbd7 and ...e5",
      about: "The calm choice. The bishop on g2 supports the centre and makes the king very safe.",
      moves: `d4 Nf6 c4 g6 Nc3 Bg7
        g3 {The bishop will go to g2, where it also protects the king.} O-O
        Bg2 {Controls e4 and d5.} d6 {Prepares ...e5.}
        Nf3 {Develops and supports d4.} Nbd7 {Supports ...e5.}
        O-O {The king is safe before the centre opens.} e5 {Attacks d4.}
        e4 {Takes more space. The pawn on d4 is well defended.} exd4 {Gives up the centre to get squares for the pieces.}
        Nxd4 {A strong knight, and White keeps more space.} Re8 {Attacks e4.}
        h3 {Covers g4, which prepares Be3.} Nc5 {Attacks e4 again.}
        Re1 {Defends e4 once more.} a5 {Stops b4, which would chase the knight.}
        Qc2 {Adds another defender to e4 and leaves d1 free for a rook.}`,
      plan: "Play Be3 and Rad1, so that the rook faces the pawn on d6. If a black bishop comes to e6, take it with the knight. Push f4 only when e4 is well defended.",
    },
    {
      name: "Averbakh: 5. Be2 and 6. Bg5, when Black plays ...c5",
      about: "The bishop on g5 makes ...e5 difficult, so Black has to look for another plan.",
      moves: `d4 Nf6 c4 g6 Nc3 Bg7 e4 d6
        Be2 {Develops and waits before placing the other pieces.} O-O
        Bg5 {Now ...e5 is bad: after trades on e5 and d8, Nd5 wins a rook for a knight.} c5 {The right break. It attacks d4.}
        d5 {Gains space.} e6 {Attacks d5.}
        Qd2 {Defends the bishop and looks towards h6.} exd5
        exd5 {Keeps more space, and the pawn on d6 cannot advance.} Re8 {Takes the open file.}
        Nf3 {Develops, ready to castle.} Bg4 {Black has little room, so a trade helps.}
        O-O {The king leaves the open file.} Nbd7
        h3 {Asks the bishop to decide. Its best choice is to take on f3.}`,
      plan: "Take back on f3 with the bishop: White then has two bishops and more space. If ...Ne5 comes, step back with Be2, which also defends c4. Otherwise play Rfe1 to fight for the open file, and answer ...a6 with a4 to slow down ...b5.",
    },
  ],
  black: [
    {
      name: "Classical: against 5. Nf3 and 6. Be2",
      about: "The main line. White plays on the queen's side, and Black goes for the king.",
      moves: `d4
        Nf6 {Stops e4 for the moment.} c4
        g6 {Prepares ...Bg7.} Nc3
        Bg7 {Lets White build the centre. The plan is to attack it later.} e4
        d6 {Controls e5 and frees the bishop on c8.} Nf3
        O-O {King first. The centre comes next.} Be2
        e5 {Attacks d4. The pawn is safe: if White wins it, Black takes on e4.} O-O
        Nc6 {Attacks d4 again and invites White to close the centre.} d5
        Ne7 {Heads for the king's side, where Black will play.} Ne1 {On its way to d3, where it supports c5.}
        Nd7 {Clears the way for the f-pawn and makes c5 harder.} Nd3
        f5 {The key break. It attacks e4.} Bd2
        Nf6 {Attacks e4 again, so White has to defend it.} f3
        f4 {Gains space and takes e3 and g3 away from White's pieces.}`,
      plan: "Go for the king with ...g5, ...Ng6, ...h5 and ...g4. White will open the queen's side with c5, so do not lose time.",
    },
    {
      name: "Saemisch: against 5. f3",
      about: "White makes e4 solid. Attack the dark squares with ...c5 instead of ...e5.",
      moves: `d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3
        O-O {The king is safe, and Black can still choose a break.} Be3
        c5 {Attacks d4. If White wins this pawn and queens are traded, ...Nc6 gives Black active play for it.} Nge2 {Supports d4, but shuts in the bishop on f1.}
        Nc6 {More pressure on d4.} d5 {Gains space.}
        Ne5 {A fine square. The knight attacks c4.} Ng3 {Opens the bishop's diagonal, which defends c4.}
        e6 {Attacks d5.} Be2
        exd5 {Half-opens the e-file for your rook. White has to choose how to take back.} cxd5
        h5 {Threatens ...h4, to push the knight back.} O-O
        Nh7 {Clears the way for ...f5, and the queen now covers h4.}`,
      plan: "Play ...h4, which sends the knight to a poor square, and then ...f5. If White attacks your knight with f4, jump to g4 with it. On the other side, ...a6 and ...b5 is the plan.",
    },
    {
      name: "Fianchetto: against g3 and Bg2",
      about: "White's king is very safe here, so Black plays on the queen's side.",
      moves: `d4 Nf6 c4 g6 Nc3 Bg7 g3
        O-O {Castles before choosing a plan.} Bg2
        d6 {Controls e5.} Nf3
        Nc6 {Attacks d4 and invites the pawn to d5.} O-O
        a6 {Prepares ...b5.} d5 {Gains time on the knight.}
        Na5 {On the edge, but it attacks c4.} Nd2 {Defends c4.}
        c5 {Takes space and makes b4 harder for White.} Qc2
        Rb8 {Supports ...b5.} b3 {Defends c4 again.}
        b5 {Attacks c4 a second time.} Bb2
        e5 {Takes space in the centre too. If White takes in passing, ...Bxe6 develops a piece.}`,
      plan: "Play ...Nh5 and then ...f5 to gain space on the king's side. Keep the pressure on c4: you can open the b-file with ...bxc4 when it suits your rook.",
    },
    {
      name: "Four Pawns Attack: against 5. f4",
      about: "White takes as much space as possible. Black hits the centre before White has finished developing.",
      moves: `d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4 {A huge centre, but it needs a lot of care.}
        O-O {Castles before opening the game.} Nf3
        c5 {Attacks the centre at once.} d5
        e6 {Attacks d5 as well.} Be2
        exd5 {Half-opens the e-file, so a rook on e8 can attack e4.} cxd5
        Bg4 {Black has little room, so a trade helps. The knight on f3 supports e5.} O-O
        Nbd7 {Develops and guards e5, where White wants to push.} h3
        Bxf3 {Removes a piece that supports e5.} Bxf3
        Re8 {Attacks e4 and makes the push to e5 harder.}`,
      plan: "Play ...Rc8 and ...c4, so that the knight can go to c5 and attack e4. ...a6 and ...b5 gains more space. If White plays g4, answer with ...h6.",
    },
  ],
};
