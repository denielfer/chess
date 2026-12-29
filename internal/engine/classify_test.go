package engine

import (
	"strings"
	"testing"

	"chess/internal/model"
	"chess/internal/rules"
)

func TestGather(t *testing.T) {
	t.Parallel()
	pos, err := newPosition("", strings.Fields("e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5c6 d7c6 h2h3 f8b4 c2c3 b4c3 b2c3"))
	if err != nil {
		t.Fatal(err)
	}
	boards, moves := boardsOf(pos)
	all, opening := gather(boards, moves, make([]*model.Score, len(boards)))
	if opening != "Ruy Lopez, Exchange Variation" {
		t.Errorf("opening = %q", opening)
	}
	for i, f := range all {
		if f.book != (i < 8) || f.forced {
			t.Errorf("move %d: %+v", i, f)
		}
	}
	if !all[7].obvious || all[8].obvious || !all[12].obvious {
		t.Errorf("taking back: %+v", all)
	}
	// Two ways out of a check: the right one is not a great move.
	pos, _ = newPosition("", strings.Fields("e2e4 e7e5 d1h5 g8f6 h5e5 f8e7"))
	boards, moves = boardsOf(pos)
	if all, _ = gather(boards, moves, make([]*model.Score, len(boards))); !all[5].obvious || all[5].forced {
		t.Errorf("out of check: %+v", all[5])
	}
	if b, _ := boardsOf(position{moves: []string{"e2e5"}}); b != nil {
		t.Error("an illegal move was replayed")
	}
}

func TestStaysDown(t *testing.T) {
	t.Parallel()
	before, _ := rules.Parse("4k3/8/8/3p4/8/2N5/8/3RK3 w - - 0 1")
	taken, _ := rules.Parse("4k3/8/8/8/8/2p5/8/3RK3 w - - 0 1") // the knight is gone
	even := model.Score{Cp: 10}
	if !staysDown(before, taken, model.PositionEval{Score: even, PV: []string{"e1e2"}}, true) {
		t.Error("a piece down for nothing at once is a sacrifice")
	}
	back, _ := rules.Parse("4k3/8/8/3r4/8/8/8/3RK3 w - - 0 1")
	won, _ := rules.Parse("4k3/8/8/3r4/8/2N5/8/3RK3 w - - 0 1")
	if staysDown(won, back, model.PositionEval{Score: even, PV: []string{"d1d5"}}, true) {
		t.Error("the material came straight back")
	}
	if !staysDown(before, before, model.PositionEval{Score: model.Score{Mate: 3}}, true) || staysDown(before, before, model.PositionEval{Score: model.Score{Mate: -3}}, true) {
		t.Error("only one's own mate justifies the sacrifice")
	}
}

// Morphy's Opera Game (1858): both sacrifices at the end are famous.
func TestRealClasses(t *testing.T) {
	t.Parallel()
	s, r := newRealService(t)
	moves := strings.Fields("e2e4 e7e5 g1f3 d7d6 d2d4 c8g4 d4e5 g4f3 d1f3 d6e5 f1c4 g8f6 f3b3 d8e7 b1c3 c7c6 c1g5 b7b5 " +
		"c3b5 c6b5 c4b5 b8d7 e1c1 a8d8 d1d7 d8d7 h1d1 e7e6 b5d7 f6d7 b3b8 d7b8 d1d8")
	if err := s.StartReview(model.ReviewRequest{ID: "opera", Moves: moves, MoveTimeMs: 120}); err != nil {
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
	var classes []string
	for _, m := range rev.Moves {
		classes = append(classes, m.Move+" "+m.Class)
	}
	t.Log(strings.Join(classes, ", "))
	if rev.Opening != "Philidor Defence" {
		t.Errorf("opening = %q", rev.Opening)
	}
	for ply, want := range map[int]string{0: "book", 30: "brilliant", 31: "forced", 32: "best"} {
		if got := rev.Moves[ply].Class; got != want {
			t.Errorf("%s: %s, want %s", moves[ply], got, want)
		}
	}
}

func TestOpeningName(t *testing.T) {
	s := NewService("", nil, nil, nil)
	for _, c := range []struct {
		fen   string
		moves []string
		want  string
	}{
		{"", nil, ""},
		{"", []string{"e2e4", "e7e5", "g1f3", "d7d6"}, "Philidor Defence"},
		{"", []string{"e2e4", "c7c5", "a2a4", "h7h5", "a1a3"}, "Sicilian Defence"}, // left the book after 1... c5
		{"", []string{"e2e5"}, ""},
		{"nonsense", []string{"e2e4"}, ""},
	} {
		if got := s.Opening(c.fen, c.moves); got != c.want {
			t.Errorf("Opening(%q, %v) = %q, want %q", c.fen, c.moves, got, c.want)
		}
	}
}
