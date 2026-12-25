package engine

import (
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"

	"chess/internal/model"
)

const (
	checkmated = "7k/5KQ1/8/8/8/8/8/8 b - - 0 1"
	stalemated = "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"
)

func newRealService(t *testing.T) (*Service, *recorder) {
	t.Helper()
	path, err := filepath.Abs("../../engine/stockfish.exe")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(path); err != nil {
		t.Skip("engine/stockfish.exe is missing")
	}
	return newTestService(t, path)
}

func TestRealStatus(t *testing.T) {
	t.Parallel()
	s, _ := newRealService(t)
	if st := s.Status(); !st.OK || !strings.Contains(st.Name, "Stockfish") || st.Error != "" {
		t.Fatalf("%+v", st)
	}
}

func TestRealBestMove(t *testing.T) {
	t.Parallel()
	s, _ := newRealService(t)
	play := func(st model.Strength, limit model.Limit, fen string, moves ...string) model.MoveReply {
		t.Helper()
		r, err := s.BestMove(model.MoveRequest{StartFEN: fen, Moves: moves, Preset: model.Preset{Strength: st, Limit: limit}})
		if err != nil {
			t.Fatal(err)
		}
		return r
	}
	full := model.Strength{Mode: "full"}
	// Black mates in one: the score must be from White's side.
	if r := play(full, model.Limit{Depth: 8}, "", "f2f3", "e7e5", "g2g4"); r.Move != "d8h4" || r.Score.Mate != -1 {
		t.Errorf("%+v", r)
	}
	play(model.Strength{Mode: "elo", Elo: 1320}, model.Limit{MoveTimeMs: 50}, "", "e2e4")
	play(model.Strength{Mode: "skill"}, model.Limit{Nodes: 2000}, "", "e2e4", "e7e5")

	if _, err := s.BestMove(model.MoveRequest{StartFEN: checkmated}); err == nil || !strings.Contains(err.Error(), "no legal move") {
		t.Errorf("checkmate: %v", err)
	}
	if _, err := s.BestMove(model.MoveRequest{Moves: []string{"e2e5"}}); err == nil || !strings.Contains(err.Error(), "Illegal move") {
		t.Errorf("illegal move: %v", err)
	}
	play(full, model.Limit{Depth: 4}, "")
}

func TestRealBlunder(t *testing.T) {
	t.Parallel()
	s, _ := newRealService(t)
	choices := 0 // moves the last blunder was picked from
	s.rng = func(n int) int {
		if n != 100 {
			choices = n
		}
		return 0
	}
	// Black hangs the queen: taking it is best, everything else is clearly worse.
	req := request("e2e4", "e7e5", "g1f3", "d8g5")
	req.Preset.Strength.BlunderPct = 100
	r, err := s.BestMove(req)
	if err != nil || r.Move == "" {
		t.Fatalf("%+v, %v", r, err)
	}
	// A won queen ending, where most moves win and some draw at once.
	req = model.MoveRequest{StartFEN: "7k/8/5K2/8/8/8/8/6Q1 w - - 0 1", Preset: req.Preset}
	if r, err = s.BestMove(req); err != nil || r.Move == "" {
		t.Fatalf("%+v, %v", r, err)
	}
	// A quiet position with many slightly bad moves.
	req = request("e2e4", "e7e5", "g1f3", "b8c6")
	req.Preset.Strength.BlunderPct = 100
	choices = 0
	if r, err = s.BestMove(req); err != nil || r.Move == "" || choices == 0 {
		t.Fatalf("%+v out of %d, %v", r, choices, err)
	}
	t.Logf("%+v out of %d", r, choices)
}

func TestRealClock(t *testing.T) {
	t.Parallel()
	s, _ := newRealService(t)
	s.Status()
	for _, c := range []struct {
		clock int
		limit model.Limit
		max   time.Duration
	}{
		{60000, model.Limit{MoveTimeMs: 200}, 600 * time.Millisecond},
		{700, model.Limit{MoveTimeMs: 5000}, 700 * time.Millisecond},
		{700, model.Limit{Depth: 100}, 700 * time.Millisecond},
		{150, model.Limit{}, 150 * time.Millisecond},
	} {
		req := model.MoveRequest{Moves: []string{"e2e4"}, WhiteMs: 60000, BlackMs: c.clock, Preset: model.Preset{Strength: model.Strength{Mode: "full"}, Limit: c.limit}}
		// Other tests load the machine too, so one try in three is enough.
		var took time.Duration
		for range 3 {
			start := time.Now()
			if r, err := s.BestMove(req); err != nil || r.Move == "" {
				t.Fatalf("%+v: %+v, %v", c, r, err)
			}
			if took = time.Since(start); took <= c.max {
				break
			}
		}
		if took > c.max {
			t.Errorf("%+v took %v", c, took)
		}
	}
}

func TestRealAnalysis(t *testing.T) {
	t.Parallel()
	s, r := newRealService(t)
	run := func(req model.AnalysisRequest) []model.AnalysisUpdate {
		t.Helper()
		if err := s.StartAnalysis(req); err != nil {
			t.Fatal(err)
		}
		var mine []model.AnalysisUpdate
		r.waitFor(t, req.SessionID, func() bool {
			mine = slices.DeleteFunc(r.analyses(), func(u model.AnalysisUpdate) bool { return u.SessionID != req.SessionID })
			return len(mine) > 0 && mine[len(mine)-1].Done
		})
		return mine
	}

	updates := run(model.AnalysisRequest{SessionID: "three lines", Moves: []string{"e2e4"}, MultiPV: 3, MoveTimeMs: 700})
	if len(updates) < 3 || len(updates) > 10 {
		t.Errorf("%d updates in 700 ms", len(updates))
	}
	for i, u := range updates {
		if len(u.Lines) != 3 || u.Error != "" || u.Done != (i == len(updates)-1) || (i > 0 && u.Depth < updates[i-1].Depth) {
			t.Errorf("%+v", u)
			continue
		}
		for j, l := range u.Lines {
			// Black is to move, so White's score grows with the rank.
			if l.Rank != j+1 || len(l.PV) == 0 || (j > 0 && l.Score.Cp < u.Lines[j-1].Score.Cp) {
				t.Errorf("depth %d, line %+v", u.Depth, l)
			}
		}
	}

	few := run(model.AnalysisRequest{SessionID: "one legal move", StartFEN: "7k/8/8/8/8/8/6r1/K7 w - - 0 1", MultiPV: 5, Depth: 6})
	if u := few[len(few)-1]; len(u.Lines) != 1 || u.Depth != 6 {
		t.Errorf("%+v", u)
	}
	for _, fen := range []string{checkmated, stalemated} {
		if u := run(model.AnalysisRequest{SessionID: fen, StartFEN: fen, MultiPV: 3}); len(u) != 1 || u[0].Lines == nil || len(u[0].Lines) != 0 || u[0].Error != "" {
			t.Errorf("%s: %+v", fen, u)
		}
	}
	// Refused by the engine, then usable again.
	if u := run(model.AnalysisRequest{SessionID: "illegal", Moves: []string{"e2e5"}}); u[len(u)-1].Error == "" {
		t.Errorf("%+v", u)
	}
	if u := run(model.AnalysisRequest{SessionID: "again", Depth: 5}); u[len(u)-1].Error != "" || len(u[len(u)-1].Lines) != 1 {
		t.Errorf("%+v", u)
	}
}

func TestRealRapidReplacement(t *testing.T) {
	t.Parallel()
	s, r := newRealService(t)
	game := strings.Fields("e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7 f1e1 b7b5 a4b3 d7d6 c2c3 e8g8 h2h3 c6b8 d2d4 b8d7")
	for i := range game {
		if err := s.StartAnalysis(model.AnalysisRequest{SessionID: fmt.Sprint(i), Moves: game[:i+1], MultiPV: 3}); err != nil {
			t.Fatal(err)
		}
		time.Sleep(30 * time.Millisecond)
	}
	last := fmt.Sprint(len(game) - 1)
	start := time.Now()
	r.waitFor(t, "the last position", func() bool {
		a := r.analyses()
		return len(a) > 0 && a[len(a)-1].SessionID == last
	})
	t.Logf("last position answered after %v", time.Since(start))
	s.StopAnalysis()
	seen := ""
	done := map[string]bool{}
	for _, u := range r.analyses() {
		if u.Error != "" || u.Done {
			t.Errorf("%+v", u)
		}
		if u.SessionID != seen {
			if done[u.SessionID] {
				t.Errorf("session %s came back", u.SessionID)
			}
			seen = u.SessionID
			done[seen] = true
		}
	}
}

func TestRealReview(t *testing.T) {
	t.Parallel()
	s, r := newRealService(t)
	moves := strings.Fields("e2e4 e7e5 d1h5 b8c6 f1c4 g8f6 h5f7") // Scholar's mate
	if err := s.StartReview(model.ReviewRequest{ID: "g", Moves: moves, MoveTimeMs: 60}); err != nil {
		t.Fatal(err)
	}
	r.waitFor(t, "the review", func() bool {
		p := r.reviews()
		return len(p) > 0 && p[len(p)-1].Finished
	})
	events := r.reviews()
	last := events[len(events)-1]
	if len(events) != len(moves)+2 || last.Review == nil || last.Error != "" {
		t.Fatalf("%d events, last %+v", len(events), last)
	}
	rev := last.Review
	if len(rev.Positions) != len(moves)+1 || len(rev.Moves) != len(moves) {
		t.Fatalf("%+v", rev)
	}
	if end := rev.Positions[len(moves)]; end.Score.Cp != model.MateCp || end.Best != "" || end.PV == nil {
		t.Errorf("mated position: %+v", end)
	}
	if m := rev.Moves[5]; m.Class != "blunder" {
		t.Errorf("g8f6: %+v", m)
	}
	if m := rev.Moves[6]; m.Class != "best" || m.Accuracy != 100 {
		t.Errorf("h5f7: %+v", m)
	}
	if rev.WhiteAccuracy <= rev.BlackAccuracy {
		t.Errorf("accuracy %v / %v", rev.WhiteAccuracy, rev.BlackAccuracy)
	}
}
