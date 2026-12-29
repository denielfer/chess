// Cases that the review and the engine once got wrong. They need engine/stockfish.exe.
package engine

import (
	"strings"
	"testing"
	"time"

	"chess/internal/model"
	"chess/internal/rules"
)

// proofReview runs a review at 300 ms a position, the "Quick" one that starts when a game is opened.
func proofReview(t *testing.T, s *Service, r *recorder, id, fen, moves string) *model.GameReview {
	t.Helper()
	if err := s.StartReview(model.ReviewRequest{ID: id, StartFEN: fen, Moves: strings.Fields(moves), MoveTimeMs: 300}); err != nil {
		t.Fatal(err)
	}
	var last model.ReviewProgress
	r.waitFor(t, "the review "+id, func() bool {
		all := r.reviews()
		if len(all) == 0 {
			return false
		}
		last = all[len(all)-1]
		return last.ID == id && last.Finished
	})
	if last.Error != "" || last.Review == nil {
		t.Fatalf("%+v", last)
	}
	return last.Review
}

// With the game won anyway, hanging a piece is "Brilliant" unless it is the engine's first choice.
func TestBrilliantWhenWon(t *testing.T) {
	t.Parallel()
	s, r := newRealService(t)
	for _, c := range []struct{ name, fen, move string }{
		{"misses mate in one and gives up a bishop", "2Q2R2/1p2k3/3p1p1r/1p2p1B1/2P1P3/3P1P2/PP3P2/R3KB2 w Q - 1 22", "g5f6"},
		{"misses mate in four and leaves a knight to be taken", "2bq1rk1/2p2pb1/6p1/P1p1p1PP/p2nN3/P1KPp3/1B3n2/R4B2 b - - 0 27", "e3e2"},
	} {
		rev := proofReview(t, s, r, c.name, c.fen, c.move)
		if m := rev.Moves[0]; m.Class == classBrilliant {
			t.Errorf("%s: %s is %q; %+v before, %+v after, best was %s", c.name, c.move, m.Class, rev.Positions[0].Score, rev.Positions[1].Score, rev.Positions[0].Best)
		}
	}
}

// The king steps out of check and the queen is lost whatever is played.
func TestBrilliantForcedLoss(t *testing.T) {
	t.Parallel()
	const fen = "3kb1nr/1Np5/p3p3/P4qRp/3n4/3B4/1PP5/2K5 b - - 0 31"
	b, err := rules.Parse(fen)
	if err != nil {
		t.Fatal(err)
	}
	for _, m := range b.Legal() {
		_, gain := b.Play(m).Offer()
		t.Logf("after %s the opponent wins material worth %d pawns", m, gain-b.Captures(m))
	}
	s, r := newRealService(t)
	rev := proofReview(t, s, r, "forced", fen, "d8c8")
	if m := rev.Moves[0]; m.Class == classBrilliant {
		t.Errorf("d8c8 is %q; %+v before, %+v after", m.Class, rev.Positions[0].Score, rev.Positions[1].Score)
	}
}

// Black, a queen down, saves the game by the third repetition. The rules end it there.
func TestThirdRepetition(t *testing.T) {
	t.Parallel()
	s, r := newRealService(t)
	rev := proofReview(t, s, r, "threefold", "", "e2e4 e7e5 g1f3 d7d6 b1c3 d8g5 f3g5 f8e7 g5f3 a7a6 f1e2 g8f6 e2f1 f6g8 f1e2 g8f6 e2f1 f6g8")
	end, m := rev.Positions[len(rev.Positions)-1], rev.Moves[len(rev.Moves)-1]
	if end.Score != (model.Score{}) || m.WinLoss >= 5 {
		t.Errorf("the drawn position is scored %+v; the move that drew: %q, loses %.1f points, accuracy %.1f; Black's accuracy %.1f", end.Score, m.Class, m.WinLoss, m.Accuracy, rev.BlackAccuracy)
	}
}

// What was found with a fresh fifty-move counter is given again when the counter is full.
func TestFiftyMovesRemembered(t *testing.T) {
	t.Parallel()
	s, r := newRealService(t)
	const board = "4k3/8/8/8/8/8/8/Q3K3 w - - "
	proofReview(t, s, r, "fresh", board+"0 80", "a1a2")
	rev := proofReview(t, s, r, "full", board+"99 80", "a1a2")
	if got := rev.Positions[1].Score; got != (model.Score{}) {
		t.Errorf("a draw by the fifty-move rule is scored %+v", got)
	}
}

// After its last depth, "go infinite" waits in silence, which is taken for a stuck search.
func TestFinishedEndlessSearch(t *testing.T) {
	t.Parallel()
	s, r := newRealService(t)
	s.launcher.limits.stuck = time.Second // 15 s in the app
	if err := s.StartAnalysis(model.AnalysisRequest{SessionID: "a", StartFEN: "6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1", MultiPV: 1}); err != nil {
		t.Fatal(err)
	}
	r.waitFor(t, "depth 245", func() bool { a := r.analyses(); return len(a) > 0 && a[len(a)-1].Depth >= 245 })
	before := s.analysis.p.cmd.Process.Pid
	time.Sleep(3 * time.Second)
	if now := s.analysis.p.cmd.Process.Pid; now != before {
		t.Errorf("a healthy engine (pid %d) was killed and replaced (pid %d)", before, now)
	}
	s.StopAnalysis()
}

// Stockfish 19 exits on these ("Unsupported position"), so they must be refused before.
func TestTooManyPawns(t *testing.T) {
	t.Parallel()
	for _, fen := range []string{"4k3/8/8/8/P7/8/PPPPPPPP/4K3 w - - 0 1", "4k3/8/8/8/8/N7/PPPPPPPP/RNBQKBNR w - - 0 1"} {
		if _, err := newPosition(fen, nil); err == nil {
			t.Errorf("%s goes to the engine", fen)
		}
	}
}

// One crash of the engine must not cost the whole review.
func TestReviewSurvivesACrash(t *testing.T) {
	t.Parallel()
	s, r := newRealService(t)
	moves := strings.Fields("e2e4 e7e5 g1f3 b8c6 f1b5 a7a6")
	if err := s.StartReview(model.ReviewRequest{ID: "a", Moves: moves, MoveTimeMs: 200}); err != nil {
		t.Fatal(err)
	}
	r.waitFor(t, "the first position", func() bool { return len(r.reviews()) > 0 })
	if err := s.review.p.cmd.Process.Kill(); err != nil {
		t.Fatal(err)
	}
	var last model.ReviewProgress
	r.waitFor(t, "the end", func() bool { all := r.reviews(); last = all[len(all)-1]; return last.Finished })
	if last.Error != "" || last.Review == nil || len(last.Review.Positions) != len(moves)+1 {
		t.Errorf("the review ended with %q, review %v", last.Error, last.Review != nil)
	}
}
