// Middlegames where one side is clearly better and nothing is about to be won or lost at once:
// what is left on the board after a puzzle of the collection (Lichess, public domain). Stockfish
// gave each of them an advantage of about 1.8 to 3.4 pawns and no single forced move.
import type { Color } from "../shared/chess";

export interface Position {
  /** The puzzle it comes from: lichess.org/training/<id>. */
  id: string;
  fen: string;
  /** The side with the better position. The other one is to move. */
  strong: Color;
}

const pos = (id: string, strong: Color, fen: string): Position => ({ id, strong, fen });

export const POSITIONS: Position[] = [
  pos("0S4tH", "white", "r2q1rk1/p5pp/2p5/n2pPp2/3Pn3/7P/PP1NQPP1/R1B2RK1 b - - 0 17"),
  pos("0SJaq", "black", "r3k2r/pp3ppp/2np4/2p4n/2P4b/P1NP3P/1PK1N1q1/R1BQ3R w kq - 0 16"),
  pos("02vZm", "white", "3r1r2/7k/pq2p2p/1p6/3n1P1Q/1B5P/PP4P1/2R2R1K b - - 0 23"),
  pos("0CmIV", "black", "2r2r2/pp3ppk/1q2p2b/3p4/3P3Q/2B2P2/PP5P/3R1RK1 w - - 2 19"),
  pos("039lE", "white", "r5rk/p4bqp/1p1R4/2n5/1Q2pN1p/4P3/PP2BPPP/2R4K b - - 0 30"),
  pos("0XtQB", "black", "2r3k1/1p2b1pp/p2p4/3Pp3/6R1/3KBr2/PP3P2/7R w - - 0 30"),
  pos("03lNi", "white", "3rk2r/1Q3ppp/2pbq3/8/8/2P2P2/PP2BP1P/3RK2R b K - 0 18"),
  pos("0cf95", "black", "r5k1/1b1p1ppp/pppP4/8/8/P4N2/1P2rPPP/2R2RK1 w - - 0 19"),
  pos("0R1f2", "white", "r2q1k1r/ppp3p1/1b1p3p/1P6/2P1Q3/2P5/P4PPP/R1B2RK1 b - - 0 16"),
  pos("0Ca9M", "black", "r3k3/ppp1bp2/6p1/4P3/2r5/2N2K2/PP5P/R2R4 w q - 0 22"),
  pos("08zkF", "white", "r5k1/pp1n1N1b/2p4B/3B3P/8/2P5/PP1K4/R5b1 b - - 0 31"),
  pos("00hxr", "black", "r4r2/pp3pkp/4p3/3p4/2p5/2PbP3/PP1N1P1P/3RK2R w K - 0 18"),
  pos("0HkQC", "white", "1B2k1nr/5pbp/4p1p1/1b1p4/3P4/2P1PN2/1P1N1PPP/4K2R b Kk - 0 14"),
  pos("0Aoti", "white", "r3k2r/p4pb1/8/2p1pP1p/3p3B/3P3P/PPP2P1P/R3K2R b KQkq - 0 19"),
  pos("05kaj", "white", "r6r/pppk2p1/2npp2p/7B/7N/2P5/PP1N1PPP/R5K1 b - - 0 17"),
  pos("08mqd", "black", "r2q4/pp1bb2k/4p2p/3p3Q/8/2P5/PP3PPP/R4RK1 w - - 0 20"),
  pos("0C2ax", "black", "r7/ppq1k3/2p1ppbb/2np4/5P2/3P3P/PPP3P1/RN1Q1RK1 w - - 0 18"),
  pos("07C83", "black", "1n3k2/r4ppp/p7/1p1Bp1b1/4P1b1/P2P4/2P2PPP/R4RK1 w - - 2 22"),
  pos("1ZXbh", "black", "r1bq2k1/pp3nbp/6p1/n7/3P4/5N2/PP4PP/R1BQ1RK1 w - - 0 18"),
  pos("0EG64", "black", "2k2br1/ppp1pN1p/5n2/8/3n4/2qPQ2P/P1P2PP1/R3R1K1 w - - 0 17"),
  pos("1e4oj", "black", "r1b2nk1/pp2qppp/3b4/8/3P4/1B3Q1P/PP3PP1/1K1R3R w - - 0 20"),
  pos("08yIb", "black", "2kr4/ppp1n2p/2n2p2/6p1/4b3/2P1PNP1/PP2KPP1/R6R w - - 0 19"),
  pos("19yir", "black", "1q2kb1r/1p1npp2/p5p1/4n3/Q1P1pB2/5P2/PP4PP/2R2RK1 w k - 2 21"),
  pos("02wxP", "black", "5bk1/pp1n3p/3p2p1/2pP4/4rBn1/6P1/PPP3KP/R4R2 w - - 0 26"),
  pos("0fk9A", "white", "r2qr1k1/pp3pp1/2p4p/3p4/3P4/4PP2/PPQ1N1PK/R4R2 b - - 0 17"),
  pos("036j9", "black", "2kr3r/pb2pqb1/npp3p1/4P2p/2PP4/3BB3/PP1Q2PP/1K1R3R w - - 0 17"),
  pos("0DNSn", "white", "r4rk1/pp3pbp/1q4p1/1PppPpN1/8/2PP4/1P5P/R1BQR1K1 b - - 0 17"),
  pos("0ZebL", "black", "3r1b1r/1Qp1k1pp/5n2/2qpN3/8/4P3/PPP1b1PP/R1B2RK1 w - - 0 16"),
  pos("0ENWV", "white", "r5k1/ppq3pp/2p1p1r1/8/Q2P4/2P2RN1/PP4K1/R7 b - - 2 20"),
  pos("04sEr", "black", "r3kb1r/p2b2q1/2p1p3/8/Pn1PB2p/1Q5P/1P2NPP1/R4RK1 w kq - 0 22"),
  pos("0Q5g9", "white", "r3k2r/1pq2p2/p3p1p1/2pp2Pp/5PB1/2P5/PP1Q1P2/2KR3R b kq - 0 19"),
  pos("0C3gJ", "black", "1r3rk1/4npbp/2n1p1p1/3pP1B1/qP1P4/P4N2/4QPPP/1R2K2R w K - 0 20"),
  pos("0H9u3", "white", "5rk1/5ppp/r3pn2/2pp4/8/PN2PP2/2K3PP/RN2R3 b - - 0 22"),
  pos("0A917", "black", "r4rk1/5pbp/p3n3/1p1q4/3P4/P5R1/1PP3PP/R1BQ2K1 w - - 0 21"),
  pos("0AUP4", "white", "r1b2rk1/b1pq1ppp/p1pp4/3Pp1B1/2B5/2PP3P/P4PP1/R2QK1NR b KQ - 0 12"),
  pos("09Hb2", "black", "r1bqrnk1/pp6/4p2p/2ppPp1Q/5P2/2PBP1P1/PP1N2P1/R3K3 w Q - 0 17"),
  pos("02fT9", "white", "r2q1r1k/2p3pp/ppQp4/b3pn2/P1P5/N4NB1/5PPP/1R3RK1 b - - 1 19"),
  pos("0D3o0", "black", "2rk2r1/3n2Pp/2n1p3/pp1p3B/2pP1q2/P1P4P/1PQ2PP1/R4R1K w - - 1 22"),
  pos("0H8Nr", "white", "r4rk1/2p2p1p/p2p1p2/1p6/8/1B1QNq1P/PPP2Pb1/4K1R1 b - - 2 21"),
  pos("0Hxsu", "black", "rnb2rk1/p2p2b1/3p2pp/qppP1p2/2P4B/1P2P3/P3KPPP/R2Q1BNR w - - 0 12"),
  pos("0FzKD", "white", "r4rk1/ppp2ppp/2n5/4p3/2Bb4/2N2P2/PP3P2/R1B2RK1 b - - 0 15"),
  pos("01HgH", "black", "r6r/pppkbppp/2n5/3p2Pb/PP1Pp2P/2P1P3/5P2/RNB1K1NR w KQ - 0 14"),
  pos("1A2VZ", "white", "rnb1k2r/1p1p1ppp/4p3/p7/8/4PP2/P1Q2KPP/5B1R b kq - 0 19"),
  pos("0DIv5", "black", "r1b2r2/ppp3pk/5b2/3Pq3/2PN4/P7/1P1Q1PPP/R4RK1 w - - 0 19"),
  pos("0ZuWF", "white", "7k/3r1qb1/2p2p1p/1pB1pP2/p3P1Q1/2P3P1/1P3PK1/7R b - - 0 31"),
  pos("0Ncn7", "black", "r3r3/pb1p1kbQ/1p1Bnpn1/8/8/2N5/PPP2PP1/2K4R w - - 0 24"),
  pos("046Rc", "white", "r4r2/ppp2ppk/3p4/3Q4/1P3P1n/4B1RP/P4P1K/b7 b - - 0 23"),
  pos("0BvcB", "black", "3q1rk1/5pbp/3p2p1/1rpPp2P/4P1P1/4BP2/1P1Q4/2KR3R w - - 0 22"),
  pos("0QjtP", "white", "r6r/pp1k2p1/1qb1p1Qp/3pPR2/8/2N5/PPP3PP/1K1R4 b - - 0 18"),
  pos("0R1av", "black", "2k4r/pp5p/2n2p1b/2pRp3/4b3/N1P1PNP1/PP3P1P/2K4R w - - 1 15"),
  pos("0FzgS", "black", "4kb1r/5ppp/1p6/q2Pp3/b7/2N5/PP3PPP/R1B1K1NR w KQk - 0 15"),
  pos("07TTy", "black", "r3k1n1/1bq2p1p/p2pp3/1p6/4P3/PNNB1P1P/1PP2P2/3R1RK1 w q - 0 18"),
  pos("0Jli4", "white", "3qk2B/2p1n2p/2pbp3/3p4/b7/4PQ2/3P1PPP/1N3RK1 b - - 0 16"),
  pos("0FA24", "black", "r3k2r/ppp2ppp/2p2q2/2b5/4P3/3P2P1/PPPQ3P/RNB1KB1b w Qkq - 0 12"),
  pos("17H93", "white", "Qn3rk1/p1p1q1pp/3pb2n/8/8/2N2N2/P4PPP/R4RK1 b - - 0 15"),
  pos("0M88g", "black", "r1b4r/pp2kppp/8/1B2q3/8/2N5/PPP3PP/R2Q2K1 w - - 2 17"),
  pos("0nJtR", "white", "r1b5/pppkq1pQ/2np4/b3p3/4P3/B1P5/P2P1PPP/RN2K2R b KQ - 0 13"),
  pos("0yxHX", "black", "r6r/1pp1kB1p/p1np4/4p1N1/1P2P2b/2PP4/P5P1/R1B2K2 w - - 0 20"),
  pos("0Q6Sc", "white", "r1b3n1/ppp2k2/3p4/4b3/3p2p1/3P2B1/PPP1KPP1/RN5R b - - 0 19"),
  pos("0WaQI", "black", "r2q1rk1/4np1p/p3p1p1/8/3p1P2/1BN2Q2/PPP3PP/3R2K1 w - - 0 19"),
  pos("07KSG", "white", "r1b2Nk1/ppp1p3/4pr2/8/8/8/P1P1KPP1/Q4B2 b - - 0 21"),
  pos("0VCp7", "black", "5rk1/p5p1/1pp5/3pP3/8/3q1BR1/PP3P1P/R6K w - - 0 28"),
  pos("0L6Rc", "white", "2r2rk1/5p1p/1p3Rp1/bP6/P7/6PP/4Q1P1/6K1 b - - 0 25"),
  pos("0CN2w", "black", "5rk1/2p3pp/q2p1p2/P7/1P2P1P1/5P2/1B6/R3R1K1 w - - 0 29"),
  pos("0z0Mu", "white", "r1b1k2r/bp3ppp/p2pp3/4n3/2P1P3/1NN3P1/PP4P1/RB3Q1K b kq - 0 16"),
  pos("0WHs3", "black", "2r1k2r/5ppp/p3p3/8/N2P4/B3P3/PP2qPPP/1K1R3R w k - 0 23"),
  pos("0DgvG", "white", "3rr3/pbb2ppk/1p2pn1p/4N3/2PP4/7P/1Q3PP1/3RR1K1 b - - 0 23"),
  pos("01KAj", "black", "r4rk1/1p3pp1/1p1p3p/1BpP4/P3Pq2/2N5/1PP2PP1/R3R1K1 w - - 0 25"),
  pos("0G8Si", "black", "4kb1r/pp3ppp/3p4/q2P4/8/2N5/PP3PPP/R1B1K2R w KQ - 0 16"),
];
