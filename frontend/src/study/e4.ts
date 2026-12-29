import type { OpeningText } from "./types";

/** Openings that start with 1. e4. */
export const E4: OpeningText[] = [
  {
    id: "italian",
    name: "Italian Game",
    start: "1. e4 e5 2. Nf3 Nc6 3. Bc4",
    idea: "Quick development with the bishop aimed at f7, the weakest square near Black's king. A good first opening: the moves are natural and the plans are easy to follow.",
    white: [
      {
        name: "Quiet game (Giuoco Pianissimo)",
        about: "Black answers 3... Bc5. White keeps the centre closed and builds up slowly.",
        moves: `e4 {Takes the centre and opens the way for the bishop and the queen.} e5 {Black takes an equal share of the centre.}
          Nf3 {Develops and attacks the pawn on e5.} Nc6 {Defends the pawn.}
          Bc4 {The Italian bishop: it looks at f7, which only the king defends.} Bc5 {Black does the same, looking at f2.}
          c3 {Prepares d4 and gives the bishop a way back to c2.} Nf6 {Develops and attacks e4.}
          d3 {Defends e4. White will play d4 later, when it is better prepared.} d6 {Defends e5 and opens the way for the other bishop.}
          O-O {The king is safe and the rook joins the game.} O-O
          h3 {Keeps a black piece out of g4.} h6 {Black stops Bg5 in the same way.}
          Re1 {Defends e4 once more, which frees the knight on b1.} a6 {Makes room on a7 for the bishop.}
          Bb3 {Steps back before Black can win time with ...b5 or ...Na5.} Ba7
          Nbd2 {This knight is going to f1 and then to g3 or e3.} Re8
          Nf1 {Halfway there. From g3 the knight eyes f5.}`,
        plan: "Bring the knight to g3, then choose the moment for d4. If the centre stays closed, Nh4 and Nf5 or Nh2 and Ng4 give play against the king.",
      },
      {
        name: "Against the Two Knights: quiet 4. d3",
        about: "Black answers 3... Nf6 and attacks e4 at once. This reply avoids the sharp lines.",
        moves: `e4 e5 Nf3 Nc6 Bc4 Nf6 {The Two Knights Defence: Black attacks e4 before anything else.}
          d3 {Simply defends the pawn.} Be7 {A modest square, but Black can castle at once.}
          O-O {Safety first. The centre is closed, so nothing is urgent.} O-O
          Re1 {Defends e4 again, so the pieces are free to move.} d6
          a4 {Takes space and gives the bishop a home on a2.} Na5 {Black goes for the bishop.}
          Ba2 {The bishop stays on its good diagonal. This is why a4 was useful.} c5
          c3 {Takes d4 away from the black knight and prepares d4 for White.} Nc6
          Na3 {Heads for c4, or for b5.}`,
        plan: "Put the knight on c4, keep the bishop on a2 and look for d4. The position is calm and White has slightly more space.",
      },
      {
        name: "Knight Attack: 4. Ng5",
        about: "The direct try against 3... Nf6: two pieces hit f7. You win a pawn, Black gets quick play for it.",
        moves: `e4 e5 Nf3 Nc6 Bc4 Nf6
          Ng5 {Attacks f7 twice. Black has only one good way to block the bishop.} d5 {Closes the diagonal and gives up a pawn.}
          exd5 {Wins a pawn and attacks the knight on c6.} Na5 {Hits the bishop. Taking on d5 with the knight runs into d4 or the famous sacrifice on f7.}
          Bb5+ {Gives check instead of losing time.} c6
          dxc6 {White is two pawns up for a moment. Black takes one back.} bxc6
          Bd3 {It looks odd to stand in front of the d-pawn, but from here the bishop guards e4, a square the knight can go back to.} Nd5 {Uncovers the queen's attack on g5.}
          Nf3 {Back to safety, with an attack on e5.} Bd6
          O-O {White is a pawn up and safe. Now the queen's side has to catch up.}`,
        plan: "Free yourself with Re1, Nc3 and Bf1 or Be4, and give the pawn back if that breaks Black's activity.",
      },
      {
        name: "Evans Gambit: 4. b4",
        about: "A pawn for time and a strong centre after 3... Bc5. Great fun, and hard to meet without knowing it.",
        moves: `e4 e5 Nf3 Nc6 Bc4 Bc5
          b4 {Offers a pawn to pull the bishop away.} Bxb4
          c3 {Wins time by attacking the bishop, and prepares d4.} Ba5 {The usual square: the bishop keeps looking towards the king on e1.}
          d4 {This is what the pawn was for.} exd4
          O-O {Development counts for more than taking back at once.} Nge7 {The careful reply. It prepares ...d5 and covers f5 and d5.}
          cxd4 {Now White has the full centre.} d5 {Black hits it before it can roll forward.}
          exd5 {Opens lines while the black king is still in the middle.} Nxd5
          Ba3 {Stops Black from castling. This is the point of the gambit.}`,
        plan: "Keep the black king in the middle: Qb3, Re1 and Nbd2 all bring pieces with threats. Do not trade queens without a reason, as you are a pawn down.",
      },
    ],
    black: [
      {
        name: "3... Bc5 with a quiet game",
        about: "The classical answer. Black develops just like White and has nothing to fear.",
        moves: `e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O
          a6 {Gives the bishop a safe place on a7 before White plays b4 or d4.} Re1
          Ba7 {Out of reach, and still pointing at f2.} h3
          O-O {Now that White has spent moves on Re1 and h3, the king goes to safety.} Nbd2
          Be6 {Offers to trade White's best piece.} Bxe6
          fxe6 {The doubled pawns are strong here: they cover d5 and f5, and the f-file is open for the rook.}`,
        plan: "Use the open f-file: ...Nh5 or ...Qe8 and ...Qg6. When White plays d4, keep the pawn on e5 firmly defended.",
      },
      {
        name: "When White plays an early d4",
        about: "White opens the centre at once with 5. d4. There is one check you need to know.",
        moves: `e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6
          d4 {White wants a big centre.} exd4 {The only good move: the pawn on e5 was attacked, and so is the bishop.} cxd4
          Bb4+ {The key move. The bishop gains time, or White's centre would run over the black pieces.} Bd2
          Bxd2+ {Trades a piece, which makes the centre less dangerous.} Nbxd2
          d5 {Strikes at once. This breaks the centre in two.} exd5
          Nxd5 {White is left with a lone pawn on d4, and d5 belongs to Black.} Qb3
          Nce7 {Holds d5 firmly and does not let White win a pawn.} O-O
          O-O {Black is safe and has the better pawns. White has some activity.}`,
        plan: "Block the pawn on d4 with a knight on d5, play ...c6 and trade pieces. The fewer pieces, the weaker that pawn gets.",
      },
      {
        name: "3... Nf6 against 4. Ng5",
        about: "The Two Knights Defence. If White goes for f7, Black gives a pawn for the initiative.",
        moves: `e4 e5 Nf3 Nc6 Bc4
          Nf6 {Attacks e4 at once and invites Ng5.} Ng5
          d5 {The only good way to stop the attack on f7.} exd5
          Na5 {Much safer than taking on d5, which allows a dangerous attack. The bishop has to move.} Bb5+
          c6 {Black gives up a pawn to keep White busy.} dxc6
          bxc6 {Hits the bishop again.} Be2
          h6 {And now the knight.} Nf3
          e4 {The knight is chased for the second time.} Ne5
          Bd6 {Develops with one more attack.} d4
          exd3 {Takes in passing, to open lines for the bishops.} Nxd3
          Qc7 {Eyes h2 together with the bishop.}`,
        plan: "Castle, put a rook on e8 or b8 and bring the knight back from a5 with ...c5 or ...Nb7. The active pieces are worth the pawn, so avoid trades.",
      },
    ],
  },
  {
    id: "ruy-lopez",
    name: "Ruy Lopez",
    start: "1. e4 e5 2. Nf3 Nc6 3. Bb5",
    idea: "The bishop bothers the knight that defends e5. It has been the most respected opening after 1... e5 for more than a century: White keeps long-lasting pressure rather than looking for a quick win.",
    white: [
      {
        name: "Closed Ruy Lopez",
        about: "The classical main line after 3... a6. Both sides finish developing before the fight in the centre.",
        moves: `e4 {Takes the centre and opens the way for the bishop and the queen.} e5 {Black takes an equal share of the centre.}
          Nf3 {Develops and attacks the pawn on e5.} Nc6 {Defends the pawn.}
          Bb5 {Puts pressure on the knight that defends e5.} a6 {Asks the bishop at once what it wants.}
          Ba4 {Keeps the pressure.} Nf6 {Attacks e4.}
          O-O {White can leave e4 for now, because the rook on e1 will win the pawn back.} Be7 {Closes the e-file, so now ...Nxe4 is a real threat.}
          Re1 {Defends e4, and so threatens to win the pawn on e5 with Bxc6.} b5
          Bb3 {The bishop ends up on a fine diagonal towards f7.} d6
          c3 {Prepares d4 and gives the bishop a home on c2.} O-O
          h3 {Prevents ...Bg4, which would bother the knight that supports d4.} Na5 {Goes for the bishop and frees the c-pawn.}
          Bc2 {The bishop is too good to trade.} c5
          d4 {The move everything was preparing.} Qc7 {Defends e5.}
          Nbd2 {The last knight sets off for f1, and then g3 or e3.}`,
        plan: "Keep the tension on d4. Play Nf1 and Ng3 and aim at the king, or close the centre with d5 to gain space.",
      },
      {
        name: "Against the Berlin Defence",
        about: "Black answers 3... Nf6. This simple reply avoids the long endgame Black is hoping for.",
        moves: `e4 e5 Nf3 Nc6 Bb5 Nf6 {The Berlin Defence, famous for being hard to break.}
          O-O {Lets Black take the pawn. White will get it back.} Nxe4
          Re1 {Attacks the knight straight away.} Nd6 {Steps back and hits the bishop.}
          Nxe5 {Wins the pawn back. If the knight moves away, the rook on e1 gives check.} Be7 {Blocks the file before it hurts.}
          Bf1 {The bishop goes home, where it is safe and in nobody's way.} Nxe5
          Rxe5 {White has taken back the piece. The rook will go home when a bishop attacks it.} O-O
          d4 {Takes the centre and opens the bishop on c1.} Bf6
          Re1 {Back in time, still on the open file.} Re8
          c3 {Holds d4 firmly.}`,
        plan: "A level position with easy moves: Bf4, Nd2 and Nf3 or Nb3. White has a little more space and no weaknesses.",
      },
      {
        name: "Exchange Variation: 4. Bxc6",
        about: "Gives the bishop for the knight to damage Black's pawns. It leads to simple endgames with a clear plan.",
        moves: `e4 e5 Nf3 Nc6 Bb5 a6
          Bxc6 {Gives up the bishop to double the pawns.} dxc6 {Opens lines for the queen and the bishop. Now Nxe5 is met by ...Qd4.}
          O-O {Now taking on e5 is a real threat.} f6 {The most solid defence.}
          d4 {Opens the centre to trade the d-pawn.} exd4
          Nxd4 {White has four pawns against three on the king's side.} c5
          Nb3 {Offers the trade of queens, which suits White.} Qxd1
          Rxd1 {Every trade brings White closer to a good pawn ending.}`,
        plan: "Trade pieces, then advance the king's side pawns to make a passed pawn. Black has the two bishops, so do not open the game too early.",
      },
      {
        name: "Against the Open Variation",
        about: "Black takes on e4 at move five and plays for active pieces.",
        moves: `e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4 {Black takes the pawn, not to keep it but to gain time.}
          d4 {Opens the centre while the black king is still there.} b5
          Bb3 {The only good square, and a good one.} d5 {Gives the pawn back for a strong knight.}
          dxe5 {The pawn on e5 takes f6 away from the black pieces.} Be6 {Defends d5.}
          Nbd2 {Challenges the strong knight on e4.} Nc5
          c3 {Prepares Bc2, so that the bishop is not taken.} Be7
          Bc2 {Now the bishop points at the king's side.}`,
        plan: "Use the pawn on e5 as the base for an attack: Nd4 and f4, or Nb3 and Qd3. In exchange, Black plays on the queen's side.",
      },
    ],
    black: [
      {
        name: "Closed Defence with 3... a6",
        about: "The classical set-up. It takes some patience, but Black gets a healthy position.",
        moves: `e4 e5 Nf3 Nc6 Bb5
          a6 {Asks the bishop to decide. Taking twice on c6 and e5 wins nothing for White, because of ...Qd4.} Ba4
          Nf6 {Develops and attacks e4.} O-O
          Be7 {Prepares to castle.} Re1
          b5 {Black must act now: White was threatening to take on c6 and win e5.} Bb3
          d6 {Holds e5 and frees the bishop on c8.} c3
          O-O {Development is almost done.} h3
          Na5 {Chases the bishop and makes way for the c-pawn.} Bc2
          c5 {Takes space and adds to the fight for d4.} d4
          Qc7 {Holds e5, the pawn that keeps the position together.} Nbd2
          cxd4 {Opens the c-file.} cxd4
          Nc6 {Back to the centre, with pressure on d4.}`,
        plan: "Use the c-file with ...Bd7 and ...Rac8, or jump to b4. Keep the pawn on e5 defended.",
      },
      {
        name: "Berlin Defence: 3... Nf6",
        about: "Very solid. The queens leave the board early, and Black holds with good pieces.",
        moves: `e4 e5 Nf3 Nc6 Bb5
          Nf6 {Attacks e4 instead of asking the bishop anything.} O-O
          Nxe4 {Takes the pawn. It will go back soon.} d4
          Nd6 {Back with an attack on the bishop.} Bxc6
          dxc6 {Takes with the d-pawn, which opens the d-file and frees the bishop on c8.} dxe5
          Nf5 {The best square: the knight controls d4 and nothing can chase it easily.} Qxd8+
          Kxd8 {Black cannot castle any more, but without queens the king is quite safe.} Nc3
          Ke8 {Connects nothing yet, but leaves the open file and guards f7.} h3
          h5 {Stops g4, which would push the knight away.}`,
        plan: "Blockade the white pawns with ...Be7 or ...Be6 and keep the two bishops. White's extra pawn on the king's side is hard to use.",
      },
      {
        name: "Marshall Attack",
        about: "A pawn for a real attack. Know the moves, because White is under pressure for a long time.",
        moves: `e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3
          O-O {Castles before ...d6, keeping ...d5 possible in one move.} c3
          d5 {The Marshall: Black gives the pawn on e5 for open lines.} exd5
          Nxd5 {Takes back and leaves e5 hanging on purpose.} Nxe5
          Nxe5 {Trades an important defender of White's king.} Rxe5
          c6 {Holds d5 firmly. The attack can wait one move.} d4
          Bd6 {Hits the rook and points at h2.} Re1
          Qh4 {Threatens to take on h2, with the king in the open.} g3
          Qh3 {The queen settles next to the king, on squares White can no longer cover.}`,
        plan: "Bring everyone: ...Bg4, ...Rae8 and often ...f5. If the attack slows down, the two bishops usually hold the draw.",
      },
    ],
  },
  {
    id: "scotch",
    name: "Scotch Game",
    start: "1. e4 e5 2. Nf3 Nc6 3. d4",
    idea: "White opens the centre at move three. The pieces come out quickly and there is less theory to learn than in the Ruy Lopez.",
    white: [
      {
        name: "Mieses Variation: 5. Nxc6",
        about: "The main line against 4... Nf6. White takes space with e5 and Black's pieces have to find odd squares.",
        moves: `e4 {Takes the centre and opens the way for the bishop and the queen.} e5 {Black takes an equal share of the centre.}
          Nf3 {Develops and attacks the pawn on e5.} Nc6 {Defends the pawn.}
          d4 {Opens the centre at once.} exd4 {The natural reply.}
          Nxd4 {The knight stands well in the centre.} Nf6 {Attacks e4.}
          Nxc6 {Trades first, so that e5 comes with gain of time.} bxc6
          e5 {Pushes the knight.} Qe7 {Pins the pawn for a moment, so White must defend it.}
          Qe2 {Defends e5. The queens face each other and both block their own bishops.} Nd5
          c4 {Asks the knight to move.} Ba6 {Pins the pawn on c4 against the queen.}
          b3 {Supports c4, which ends the pin's danger.} g6
          Bb2 {Defends e5 again and looks along the long diagonal.} Bg7
          g3 {With the queen on e2, the other bishop comes out this way.}`,
        plan: "Finish with Bg2, O-O and Nd2 or Nc3. The pawns on e5 and c4 take space, and if Black does not break them you are better.",
      },
      {
        name: "Against 4... Bc5",
        about: "Black attacks the knight on d4 with the bishop, and then with the queen.",
        moves: `e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 {Attacks the knight instead of the pawn.}
          Be3 {Defends it, and sets up threats against the bishop on c5.} Qf6 {Attacks d4 a third time.}
          c3 {Holds d4 firmly.} Nge7
          Bc4 {Develops towards f7.} O-O
          O-O {Both kings are safe, and White has the better centre.} Bb6 {Here the bishop is protected by pawns, so a discovered attack does no harm.}
          Na3 {This knight goes to c2 or b5, because c3 is taken.}`,
        plan: "Bring the knight to c2 to hold d4, then gain space with f4 or kick the black queen.",
      },
      {
        name: "Scotch Gambit: 4. Bc4",
        about: "Develops instead of taking back on d4. It can turn into open, attacking play.",
        moves: `e4 e5 Nf3 Nc6 d4 exd4
          Bc4 {Development before the pawn. The bishop looks at f7.} Nf6 {The best reply: it attacks e4.}
          e5 {Attacks the knight.} d5 {The right answer: a counterattack on the bishop.}
          Bb5 {Pins the other knight.} Ne4
          Nxd4 {Takes the pawn back and hits c6.} Bd7
          Bxc6 {Black is left with doubled pawns.} bxc6
          O-O {Ready to push the strong knight away with f3.} Bc5
          f3 {Asks the knight on e4 where it wants to go.} Ng5
          Be3 {Defends d4 and develops.}`,
        plan: "Advance f4 and f5 with the support of the pawn on e5. The dark squares c5 and d4 are yours to fight for.",
      },
      {
        name: "Against 4... Qh4",
        about: "Black goes after the pawn on e4 straight away. Give it up: the black king gets into trouble.",
        moves: `e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Qh4 {An early queen move that attacks e4.}
          Nc3 {Defends the pawn and develops.} Bb4 {Pins the knight, so e4 is attacked again.}
          Be2 {Offers the pawn to get ahead in development.} Qxe4
          Nb5 {Attacks c7, which would win the rook.} Bxc3+
          bxc3 {The doubled pawns do not matter. The black king does.} Kd8 {The only good way to defend c7, and Black can no longer castle.}
          O-O {White is a pawn down and far ahead in development.}`,
        plan: "Open lines against the king on d8: Re1, Bg4 or Bf4, and c4. Every move that attacks the queen is a free move.",
      },
    ],
    black: [
      {
        name: "4... Nf6 against the main line",
        about: "Black attacks e4 at once. White gets space and Black gets quick play against it.",
        moves: `e4 e5 Nf3 Nc6 d4
          exd4 {Take. Holding e5 with ...d6 would leave Black cramped.} Nxd4
          Nf6 {Develops with an attack on e4.} Nxc6
          bxc6 {Takes towards the centre.} e5
          Qe7 {An important move: the pin wins time, since White must block the bishop on f1.} Qe2
          Nd5 {The knight has a good square in the centre.} c4
          Ba6 {Pins the pawn on c4, so the knight does not have to leave yet.} b3
          g6 {The bishop will attack e5 from g7.} g3
          Bg7 {Now e5 needs constant care.} Bb2
          O-O {Black is developed and White's king is still in the middle.} Bg2
          Rfe8 {All the pressure falls on e5.}`,
        plan: "Attack the pawn on e5 with ...d6 or ...f6. Once it falls or is traded, the black pieces are more active.",
      },
      {
        name: "Against the Four Knights: 5. Nc3",
        about: "White defends e4 instead of trading on c6. Black equalises easily.",
        moves: `e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 {A calmer way to defend e4.}
          Bb4 {Pins the knight, so e4 is attacked again.} Nxc6
          bxc6 {Towards the centre, to support ...d5.} Bd3
          d5 {Frees the whole position.} exd5
          cxd5 {Black has a fine pawn in the centre.} O-O
          O-O {Both sides are ready to play.} Bg5
          c6 {Supports d5 and ends any trouble on that square.}`,
        plan: "Develop with ...Rb8, ...Be6 or ...Bd6. If White takes on f6, the queen recaptures and Black has the two bishops.",
      },
      {
        name: "4... Bc5",
        about: "A natural alternative that puts pressure on d4.",
        moves: `e4 e5 Nf3 Nc6 d4 exd4 Nxd4
          Bc5 {Attacks the knight in the centre.} Be3
          Qf6 {Adds an attacker, and threatens to take on d4.} c3
          Nge7 {Develops without blocking the queen.} Bc4
          Ne5 {Hits the bishop and prepares ...Qg6.} Be2
          Qg6 {Attacks e4 and g2 at the same time.} O-O
          d6 {Taking on e4 is risky here. Finishing development is better.}`,
        plan: "Continue with ...O-O or ...Bd7 and ...O-O-O. The knight on e5 is strong until White plays f4, so keep an eye on that move.",
      },
      {
        name: "Against the Scotch Gambit",
        about: "White plays 4. Bc4. Do not cling to the pawn: strike back in the centre.",
        moves: `e4 e5 Nf3 Nc6 d4 exd4 Bc4
          Nf6 {Attacks e4 and turns down the invitation to defend.} e5
          d5 {The move to remember: attack the bishop, do not move the knight.} Bb5
          Ne4 {A great square for the knight.} Nxd4
          Bc5 {Develops and attacks d4. Black is ready to castle.} Be3
          Bd7 {Ends the pin.} Bxc6
          bxc6 {Black has the two bishops and an open b-file.} O-O
          O-O {Black is comfortable.}`,
        plan: "Undermine White's pawn on e5 with ...f6, or play ...Qe7 and ...Rab8. The two bishops grow stronger as the game opens.",
      },
    ],
  },
  {
    id: "vienna",
    name: "Vienna Game",
    start: "1. e4 e5 2. Nc3",
    idea: "The knight defends e4 first, so White can play f4 with better support than in the King's Gambit. There is little to memorise, and many opponents do not know it well.",
    white: [
      {
        name: "Vienna Gambit: 3. f4 d5",
        about: "The main line after 2... Nf6. Black replies in the centre and the game is open and balanced.",
        moves: `e4 {Takes the centre and opens the way for the bishop and the queen.} e5 {Black takes an equal share of the centre.}
          Nc3 {Defends e4 in advance and leaves the f-pawn free.} Nf6 {The most natural reply.}
          f4 {Attacks e5 at once.} d5 {The best answer: hit back in the centre.}
          fxe5 {Opens the f-file.} Nxe4
          Nf3 {Develops and stops the check on h4.} Be7
          d4 {Supports e5 and opens the bishop.} O-O
          Bd3 {Challenges the strong knight on e4.} f5 {Black supports the knight.}
          exf6 {Takes in passing, before the knight is fixed on e4 for good.} Bxf6
          O-O {White is developed and has the f-file.}`,
        plan: "Trade or push away the knight on e4, then use the e- and f-files. The game is equal, with free play for both sides.",
      },
      {
        name: "When Black takes on f4",
        about: "3... exf4 is a common mistake. White pushes the knight all the way back.",
        moves: `e4 e5 Nc3 Nf6 f4 exf4 {A mistake: now the knight on f6 has no good square.}
          e5 {Attacks the knight.} Ng8 {Back home. Black has lost two moves.}
          Nf3 {Develops and stops ...Qh4+.} d5
          d4 {Takes the whole centre and attacks f4.} g5 {Holds on to the pawn.}
          h4 {Breaks up the pawns at once.} g4
          Ng1 {It looks strange, but f4 is going to fall, and the black pawns are full of holes.}`,
        plan: "Win the pawn back with Bxf4, then play Nge2, Qd2 and O-O-O. White has more space and better development.",
      },
      {
        name: "Quiet line: 3. Bc4",
        about: "For those who prefer calm play to the gambit.",
        moves: `e4 e5 Nc3 Nf6
          Bc4 {Looks at f7. Black must be careful with ...Nxe4, because of Qh5.} Nc6
          d3 {Defends e4 and the bishop.} Bc5
          Nf3 {A normal square now that f4 can wait.} d6
          Na4 {Goes after the bishop on c5.} Bb6
          Nxb6 {White gets the two bishops.} axb6
          O-O {Nothing is wrong with White's position, and the bishops will count later.}`,
        plan: "Play c3 or a3 soon, so that the bishop can go to c2 or a2 when ...Na5 comes. Then open the game slowly with d4.",
      },
      {
        name: "Against 2... Nc6: 4. Qg4",
        about: "If Black copies the Italian set-up with ...Nc6 and ...Bc5, the queen comes out with real threats.",
        moves: `e4 e5 Nc3 Nc6 {Black defends e5 rather than attacking e4.}
          Bc4 {Aims at f7.} Bc5
          Qg4 {Attacks g7. No knight on f6 stands in the way.} g6 {Defends, but weakens the dark squares.}
          Qf3 {Now it threatens mate on f7.} Nf6
          Nge2 {Develops and keeps the queen on f3.} d6
          d3 {Opens the bishop, which will use the weak dark squares with Bg5 or Bh6.} Bg4
          Qg3 {Sidesteps the bishop and stays near the king.}`,
        plan: "Use the holes on f6 and h6: Bg5 is the move to look for. Then f3 or h3 chases the bishop.",
      },
    ],
    black: [
      {
        name: "2... Nf6 against the gambit",
        about: "The main reply. The move to remember is 3... d5.",
        moves: `e4 e5 Nc3
          Nf6 {Develops and gets ready for ...d5.} f4
          d5 {Never take on f4 here: e5 would send the knight back home.} fxe5
          Nxe4 {The knight is strong in the centre.} Nf3
          Be7 {Prepares to castle, and blocks the e-file.} d4
          O-O {The king is safe before the centre opens.} Bd3
          f5 {Supports the knight and gains space.} exf6
          Bxf6 {The bishop comes to life and looks at d4.} O-O
          Nc6 {Attacks d4. All the black pieces have good squares.}`,
        plan: "Attack d4 with ...Bg4, and use the f-file. If White takes on e4, the pawn that lands there pushes the white knight.",
      },
      {
        name: "When White plays 5. Qf3",
        about: "The queen attacks the knight on e4 early. There is a precise answer.",
        moves: `e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4
          Qf3 {Attacks the knight with a threat.}
          Nc6 {Develops and lets White take. Capturing on e4 runs into ...Nd4.} Bb5 {Pins the knight that wanted to jump.}
          Nxc3 {Trades the piece under attack.} dxc3
          Qh4+ {A useful check that weakens the white king.} g3
          Qe4+ {Forces the queens off.} Qxe4
          dxe4 {White's pawn on e5 is now weak.} Bxc6+
          bxc6 {Both sides have damaged pawns, but Black has the two bishops.}`,
        plan: "Win or press the pawn on e5 with ...Bf5, ...Bc5 and the rooks. In an open position the two bishops are a real help.",
      },
      {
        name: "Against the quiet 3. Bc4",
        about: "White avoids the gambit. Go for the bishop.",
        moves: `e4 e5 Nc3 Nf6 Bc4
          Nc6 {Simple development. Taking on e4 is possible, but leads to a wild game.} d3
          Na5 {Trades White's best piece.} Nge2
          Nxc4 {A knight for the important bishop.} dxc4
          d6 {Firmly holds e5 and opens the way for the bishop.} O-O
          Be6 {Attacks the doubled pawn on c4.} b3
          Be7 {Black castles next, with no worries.}`,
        plan: "Castle, then play ...c6 and ...d5, or ...Nd7 and ...f5. The two bishops give Black the easier game.",
      },
      {
        name: "Against 3. g3",
        about: "White develops the bishop to g2. Black takes the centre at once.",
        moves: `e4 e5 Nc3 Nf6 g3 {A slow move, so Black can open the game.}
          d5 {The best moment, before the bishop reaches g2.} exd5
          Nxd5 {Black has free development.} Bg2
          Nxc3 {Trades instead of moving again.} bxc3
          Bd6 {Defends e5 and prepares to castle.} Nf3
          O-O {Safe, with an equal share of the centre.} O-O
          Nc6 {Defends e5 again and controls d4.} d3
          h6 {Keeps white pieces out of g5.}`,
        plan: "Continue with ...Re8 and ...Be6 or ...Bf5. The doubled pawns on c2 and c3 are targets in the long run.",
      },
    ],
  },
  {
    id: "kings-gambit",
    name: "King's Gambit",
    start: "1. e4 e5 2. f4",
    idea: "The romantic opening: a pawn for the f-file and a strong centre. It is risky, and with exact play Black is fine or a little better, but over the board it is difficult to defend against.",
    white: [
      {
        name: "Kieseritzky Gambit: 3... g5",
        about: "Black defends the extra pawn with ...g5. White breaks the pawns up right away.",
        moves: `e4 {Takes the centre and opens the way for the bishop and the queen.} e5 {Black takes an equal share of the centre.}
          f4 {Offers a pawn to pull Black's e-pawn away from the centre.} exf4 {Accepts.}
          Nf3 {Develops and stops ...Qh4+.} g5 {Defends the pawn on f4.}
          h4 {Attacks the pawns before ...Bg7 and ...h6 make them solid.} g4 {Keeps the h-file closed and pushes the knight away.}
          Ne5 {The knight is strong here and attacks g4.} d6 {Pushes the knight away from the centre.}
          Nxg4 {Wins one pawn back.} Nf6 {Offers a trade to open lines.}
          Nxf6+ {The simplest: White has moved this knight often enough.} Qxf6
          Nc3 {Develops and prepares Nd5, which would hit the queen and c7.} c6 {Stops Nd5. The best reply is 8... Nc6, with a balanced game.}
          Be2 {Heads for f3 and covers the squares near the king.} Rg8 {The rook takes the open file and attacks g2.}
          Bf3 {Defends g2 and e4 at the same time.} Bh6
          d4 {Takes the centre and attacks f4.}`,
        plan: "Attack f4 with Ne2, then play Qd3, Bd2 and castle queen's side. Keep the centre strong and trade the attacking pieces.",
      },
      {
        name: "Against 3... d5",
        about: "Black gives the pawn back to develop. White gets a comfortable position.",
        moves: `e4 e5 f4 exf4 Nf3 d5 {The Modern Defence: Black returns the pawn.}
          exd5 {Takes it.} Nf6
          Bc4 {Defends d5 and develops.} Nxd5
          O-O {The king is safe and the rook stands behind the f-pawn.} Be7
          Bxd5 {Removes the piece that defends f4.} Qxd5
          d4 {Takes the centre and attacks f4.} O-O
          Bxf4 {The pawn is back. White is better developed, Black has the two bishops.} c5 {Black attacks the centre at once.}
          Nc3 {Develops with an attack on the queen.} Qf5
          Bg3 {The bishop leaves the queen's line. When the knight on f3 moves, the rook will attack the queen.}`,
        plan: "Take back on d4 with the knight, and use the rooks: Re1 and the f-file. Your lead in development counts now, so do not wait.",
      },
      {
        name: "Declined with 2... Bc5",
        about: "Black leaves the pawn and stops White from castling. Watch out: 3. fxe5 loses to 3... Qh4+.",
        moves: `e4 e5 f4 Bc5 {Declines, and stops White from castling.}
          Nf3 {Do not take on e5: ...Qh4+ would be a disaster. Now taking is a threat.} d6
          c3 {Prepares d4, which shuts out the bishop.} Nf6
          d4 {Gains time on the bishop and takes the centre.} exd4
          cxd4 {White has two pawns side by side in the centre.} Bb6 {The check on b4 also exists, but Black prefers to keep pressure on d4.}
          Nc3 {Defends e4.} O-O
          e5 {The centre moves before Black can attack it.} dxe5
          fxe5 {The knight has to find a square, and the f-file is open.} Re8 {Pins the pawn, because of the king on e1.}
          Be2 {Ends the pin, so the knight is attacked again.} Nd5
          O-O {The king leaves the open file and the rook takes the f-file.}`,
        plan: "Aim at f7 and h7 with Bd3, Ng5 and Qh5. The pawn on e5 keeps black pieces away from f6, so the king has few defenders.",
      },
      {
        name: "Falkbeer: 2... d5",
        about: "Black gives a pawn to get a strong one on e4. White removes it at once.",
        moves: `e4 e5 f4 d5 {The Falkbeer Countergambit: Black attacks instead of defending.}
          exd5 {Do not take on e5, because of ...Qh4+.} e4 {This pawn bothers White's development.}
          d3 {Attacks it immediately.} Nf6
          dxe4 {Removes it.} Nxe4
          Nf3 {Develops and guards h4.} Bc5
          Qe2 {Pins the knight on e4 and prepares Be3.} Bf5
          Nc3 {Attacks the knight again.} Qe7
          Be3 {Challenges the bishop that eyes f2.}`,
        plan: "Trade pieces and castle queen's side. White is a pawn up, so a quiet game is welcome.",
      },
    ],
    black: [
      {
        name: "Take and hold: 3... g5",
        about: "The most ambitious reply: take the pawn and defend it with ...g5. You need to know the next few moves.",
        moves: `e4 e5 f4
          exf4 {Accept. The pawn also blocks White's f-file.} Nf3
          g5 {Defends f4 and gains space.} h4
          g4 {Do not let White open the h-file. The knight has to move.} Ne5
          d6 {Pushes the knight away from the centre.} Nxg4
          Nf6 {Develops and gives the pawn back in return for open lines.} Nf2
          Rg8 {The rook gets the open g-file.} d4
          Bh6 {Holds f4 and develops.} Nc3
          Nc6 {Attacks d4. White's king has no safe home.}`,
        plan: "Play against the white king: ...Qe7, ...Bd7 and ...O-O-O. The pawn on f4 keeps White's pieces tied up.",
      },
      {
        name: "Give it back: 3... d5",
        about: "Practical and safe. Black returns the pawn and develops fast.",
        moves: `e4 e5 f4 exf4 Nf3
          d5 {Opens the game before White is ready.} exd5
          Nf6 {Attacks d5. The pawn does not need to be taken with the queen.} Bc4
          Nxd5 {The knight also defends f4.} O-O
          Be7 {Prepares to castle.} d4
          O-O {The king is safe, and that was White's main hope.} Bxd5
          Qxd5 {Black gets the two bishops.} Bxf4
          c5 {Attacks d4 while White's development is not complete.}`,
        plan: "Take on d4, play ...Nc6 and use the bishops. The white king is a little more open than yours.",
      },
      {
        name: "Decline it: 2... Bc5",
        about: "No pawn, no risk. The bishop makes castling hard for White.",
        moves: `e4 e5 f4
          Bc5 {Develops and sets a trap: if White takes on e5, ...Qh4+ wins.} Nf3 {Develops and stops the check on h4. Now taking on e5 is a threat.}
          d6 {Defends e5. The bishop keeps its diagonal.} Nc3
          Nf6 {Normal development.} Bc4
          Nc6 {Both knights and the bishop are on good squares.} d3
          a6 {Makes a home on a7, so that Na4 cannot trade off the bishop.}`,
        plan: "Play ...Bg4 and ...Nd4 to press on f3. Castle when it is safe, and keep the bishop on the diagonal towards g1.",
      },
      {
        name: "Against 3. Bc4",
        about: "The Bishop's Gambit: White allows the check on h4. Black has a simpler answer.",
        moves: `e4 e5 f4 exf4 Bc4 {Lets Black give check on h4. The king would go to f1.}
          Nf6 {Simpler than the check: it develops and attacks e4.} Nc3
          c6 {Prepares ...d5 with gain of time.} Bb3
          d5 {Takes the centre and opens the bishop.} exd5
          cxd5 {Black keeps the pawn on f4 for now.} d4
          Bd6 {Defends f4 and prepares to castle.} Nge2
          O-O {Black is safe and a pawn up.} O-O
          g5 {Holds the extra pawn and gains space.}`,
        plan: "Support the pawns with ...h6 and develop with ...Nc6 and ...Bg4. White has to spend moves winning back f4, and you use them.",
      },
    ],
  },
];
