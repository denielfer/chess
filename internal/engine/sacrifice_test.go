package engine

import (
	"strings"
	"testing"

	"chess/internal/model"
)

// Moves that give up nothing on purpose must not be "brilliant". Needs engine/stockfish.exe.
func TestNoFalseBrilliant(t *testing.T) {
	for _, c := range []struct{ name, fen, moves string }{
		// A queen and two rooks up: 1. Rb2 just hangs a rook to the bishop. The guard for
		// positions that are already won only looks at the engine's own first choice.
		{"hangs a rook in a won position", "7k/6p1/5b1p/8/8/8/5PPP/1R1Q1RK1 w - - 0 1", "b1b2"},
		// 46... Qf4+ forks king and rook. Every legal reply loses the rook.
		{"steps out of a fork, the rook falls", "8/1R4pk/p7/2ppR3/7p/7P/6QK/2q5 b - - 0 46", "c1f4 h2h1"},
		// 19... Nd5+: instead of cxd5 the king steps aside, and the rook on e8 goes for nothing.
		{"leaves the rook for nothing", "4R3/pppk1pp1/2p2n2/5q2/2P1N3/2K3p1/PP2P3/RNBQ4 b - - 4 19", "f6d5 c3b3"},
	} {
		t.Run(c.name, func(t *testing.T) {
			s, r := newRealService(t)
			moves := strings.Fields(c.moves)
			if err := s.StartReview(model.ReviewRequest{ID: "x", StartFEN: c.fen, Moves: moves, MoveTimeMs: 300}); err != nil {
				t.Fatal(err)
			}
			r.waitFor(t, "the review", func() bool {
				p := r.reviews()
				return len(p) > 0 && p[len(p)-1].Finished
			})
			all := r.reviews()
			rev := all[len(all)-1].Review
			if rev == nil {
				t.Fatalf("%+v", all[len(all)-1])
			}
			last := rev.Moves[len(moves)-1]
			t.Logf("%s: %s, best was %s, win %.1f -> %.1f (for White)", last.Move, last.Class, rev.Positions[len(moves)-1].Best,
				rev.Positions[len(moves)-1].Score.WinPercent(), rev.Positions[len(moves)].Score.WinPercent())
			if last.Class == classBrilliant {
				t.Errorf("%s is called brilliant", last.Move)
			}
		})
	}
}
