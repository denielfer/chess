package skills

import (
	"math"
	"slices"
	"strings"
	"testing"

	"chess/internal/model"
	"chess/internal/rules"
)

func all(int) bool { return true }

// even gives every position the same score, except those listed.
func even(moves int, cp int, other map[int]int) []model.Score {
	out := make([]model.Score, moves+1)
	for i := range out {
		out[i].Cp = cp
	}
	for i, v := range other {
		out[i].Cp = v
	}
	return out
}

func measure(t *testing.T, fen, moves string, scores []model.Score, white bool) []Sample {
	t.Helper()
	s, err := Measure(fen, strings.Fields(moves), scores, all, white)
	if err != nil {
		t.Fatal(err)
	}
	return s
}

func about(s []Sample, ply int, aspect string) bool {
	i := slices.IndexFunc(s, func(s Sample) bool { return s.Ply == ply })
	return i >= 0 && s[i].About(aspect)
}

func TestLossIsThePlayersOwn(t *testing.T) {
	// A rook against a pawn: White's move at ply 0 costs a lot, Black's at ply 1 nothing.
	const fen = "4k3/p7/8/8/8/8/8/R3K3 w - - 0 30"
	scores := []model.Score{{Cp: 300}, {Cp: 0}, {Cp: 0}}
	white := measure(t, fen, "a1b1 a7a5", scores, true)
	black := measure(t, fen, "a1b1 a7a5", scores, false)
	if len(white) != 1 || white[0].Ply != 0 || math.Abs(white[0].Loss-25.1) > 0.1 {
		t.Errorf("White: %+v", white)
	}
	if len(black) != 1 || black[0].Ply != 1 || black[0].Loss != 0 || !black[0].About(Punishing) {
		t.Errorf("Black answers a mistake and loses nothing: %+v", black)
	}
	// The same seen from the other side: what is good for White is bad for Black.
	scores = []model.Score{{Cp: 0}, {Cp: 0}, {Cp: 300}}
	if black = measure(t, fen, "a1b1 a7a5", scores, false); math.Abs(black[0].Loss-25.1) > 0.1 {
		t.Errorf("Black gives 300 away: %+v", black)
	}
}

func TestAspects(t *testing.T) {
	const middle = "r2q1rk1/1b1nbppp/p3pn2/1p6/3P4/P1NB1N2/1P3PPP/R1BQR1K1 w - - 0 14"
	for _, c := range []struct {
		name, fen, move string
		before, after   int
		yes, no         []string
	}{
		{"a quiet middlegame", middle, "c1e3", 20, 20, []string{Overall, Positional, Hanging}, []string{Opening, Endgame, Pawns, King, Converting, Holding, Punishing}},
		{"a pawn move", middle, "h2h3", 20, 20, []string{Pawns}, nil},
		{"the opening", "r1bqkb1r/pppp1ppp/2n2n2/4p3/4P3/P1N2N2/1PPP1PPP/R1BQKB1R b KQkq - 0 5", "a7a6", 0, 0, []string{Opening}, []string{Positional}},
		{"better", middle, "c1e3", 400, 400, []string{Converting}, []string{Holding}},
		{"worse", middle, "c1e3", -300, -300, []string{Holding}, []string{Converting}},
		{"as good as lost", middle, "c1e3", -1500, -1500, nil, []string{Overall, Holding}},
		{"won, and then thrown away", middle, "c1e3", 1500, 0, []string{Converting}, []string{Overall}},
		{"a rook ending", "4k3/p7/8/8/8/8/8/R3K3 w - - 0 30", "a1b1", 100, 100, []string{Endgame}, []string{Positional}},
		{"queens are no ending", "3qk3/pr3n2/8/8/8/8/PR3N2/3QK3 w - - 0 30", "f2e4", 0, 0, []string{Overall}, []string{Endgame}},
	} {
		s := Sample{}
		b := parse(t, c.fen)
		m, ok := b.Find(c.move)
		if !ok {
			t.Fatalf("%s: %s is not legal", c.name, c.move)
		}
		before, after := (model.Score{Cp: c.before}).WinPercent(), (model.Score{Cp: c.after}).WinPercent()
		s.Before, s.Loss = before, max(before-after, 0)
		move := 20
		if slices.Contains(c.yes, Opening) {
			move = 5
		}
		s.describe(b, b.Play(m), m, move, false, 0)
		for _, a := range c.yes {
			if !s.About(a) {
				t.Errorf("%s: should be about %s, is about %v", c.name, a, s.Aspects)
			}
		}
		for _, a := range c.no {
			if s.About(a) {
				t.Errorf("%s: should not be about %s", c.name, a)
			}
		}
	}
}

func TestHanging(t *testing.T) {
	// The queen goes where a pawn takes it, or stays safe.
	const fen = "4k3/8/2p5/8/8/8/3Q4/4K3 w - - 0 30"
	if s := measure(t, fen, "d2d5", []model.Score{{Cp: 500}, {Cp: -100}}, true); !s[0].Hung {
		t.Errorf("the queen was left to a pawn: %+v", s)
	}
	if s := measure(t, fen, "d2d4", []model.Score{{Cp: 500}, {Cp: -100}}, true); s[0].Hung {
		t.Errorf("nothing can be taken: %+v", s)
	}
}

func TestForcedAndBookMovesDoNotCount(t *testing.T) {
	if s := measure(t, "k7/8/8/8/8/6r1/8/r6K w - - 0 1", "h1h2", even(1, 0, nil), true); len(s) != 0 {
		t.Errorf("the only legal move was counted: %+v", s)
	}
	moves := "e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6"
	s := measure(t, "", moves, even(8, 20, nil), true)
	for _, x := range s {
		if x.About(Overall) || !x.About(Opening) {
			t.Errorf("a book move is only about the opening: %+v", x)
		}
	}
	if !about(s, 6, Opening) || about(s, 4, Opening) {
		t.Errorf("the opening starts at move %d: %+v", openingFrom, s)
	}
}

func TestReference(t *testing.T) {
	ref, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	for _, aspect := range Aspects {
		for _, name := range []string{aspect, Not(aspect)} {
			table, ok := ref.Aspects[name]
			if !ok && name != Not(Overall) {
				t.Errorf("%s is missing", name)
				continue
			}
			for p, ratings := range table.Chance {
				if len(ratings) != len(ref.Ratings) {
					t.Fatalf("%s, position %d: %d ratings", name, p, len(ratings))
				}
				for _, chances := range ratings {
					sum := 0.0
					for _, v := range chances {
						if v <= 0 {
							t.Fatalf("%s, position %d: an outcome without a chance", name, p)
						}
						sum += v
					}
					if math.Abs(sum-1) > 0.001 {
						t.Fatalf("%s, position %d: chances add up to %v", name, p, sum)
					}
				}
			}
		}
	}
}

// Who gives more away is rated lower.
func TestMoreMistakesMeanALowerRating(t *testing.T) {
	ref, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	last := math.Inf(1)
	for _, every := range []int{50, 15, 6, 3} {
		c := NewCounts()
		for range 30 {
			var game []Sample
			for i := range 30 {
				loss := 0.5
				if i%every == 0 {
					loss = 20
				}
				game = append(game, Sample{Before: 50, Loss: loss, Aspects: []string{Overall}})
			}
			c.AddGame(game, Overall)
		}
		e := ref.Believe(Overall, c, nil).Estimate()
		if e.Median >= last || e.Low > e.Median || e.High < e.Median {
			t.Errorf("a mistake every %d moves: %+v, and %.0f with fewer", every, e, last)
		}
		last = e.Median
	}
}

func TestAssess(t *testing.T) {
	ref, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if a := Assess(ref, nil); len(a.Aspects) != len(Aspects) || a.Aspects[0].State != "few" {
		t.Errorf("without games: %+v", a)
	}
	// The same rook ending over and over, thrown away at the first move.
	g := model.Game{
		ID: "x", PlayerColor: "white", Result: "0-1", StartFEN: "4k3/p7/8/8/8/8/8/R3K3 w - - 0 30",
		Moves:  strings.Fields("a1b1 a7a5 b1a1 a5a4 a1b1 a4a3 b1a1 a3a2 a1b1 a2b1q"),
		Review: &model.GameReview{},
	}
	for _, cp := range []int{500, 0, 0, 0, 0, 0, 0, 0, 0, -600, -900} {
		g.Review.Positions = append(g.Review.Positions, model.PositionEval{Score: model.Score{Cp: cp}, Best: "a1a7"})
	}
	games := slices.Repeat([]model.Game{g}, 10)
	for i := range games {
		games[i].ID = string(rune('a' + i/2)) // two rows for each id
	}
	a := Assess(ref, games)
	ending := a.Aspects[slices.Index(Aspects, Endgame)]
	if a.Lost != 10 || len(a.GameIDs) != 10 || ending.State == "few" || ending.Games != 10 {
		t.Errorf("%+v", a)
	}
	if len(ending.Examples) != examples || ending.Examples[0].Best != "a1a7" || ending.Examples[0].Before <= ending.Examples[0].After {
		t.Errorf("examples: %+v", ending.Examples)
	}
	convert := a.Aspects[slices.Index(Aspects, Converting)]
	if convert.Chances != 10 || convert.Kept != 0 {
		t.Errorf("won positions: %+v", convert)
	}
	// A game without a review, or that cannot be replayed, is left out.
	bad := g
	bad.Moves = append([]string{"a1h8"}, g.Moves[1:]...)
	if a := Assess(ref, []model.Game{bad, {PlayerColor: "white"}}); len(a.GameIDs) != 0 {
		t.Errorf("unusable games counted: %v", a.GameIDs)
	}
}

func parse(t *testing.T, fen string) rules.Board {
	t.Helper()
	b, err := rules.Parse(fen)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

// Better players must never be expected to give more away: an estimate could then run off to
// the top of the scale.
func TestBetterPlayersGiveLessAway(t *testing.T) {
	ref, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	for _, aspect := range Aspects {
		table := ref.Aspects[aspect]
		if !table.Rated {
			continue
		}
		typical := typicalLoss
		if aspect == Hanging {
			typical = []float64{0, typicalHanging}
		}
		for p, ratings := range table.Chance {
			last := math.Inf(1)
			for r, chances := range ratings {
				loss := 0.0
				for o, v := range typical {
					loss += v * chances[o]
				}
				if loss > last+0.05 {
					t.Errorf("%s, position %d: %.2f points at %.0f, more than the %.2f of the rating below", aspect, p, loss, ref.Ratings[r], last)
				}
				last = loss
			}
		}
	}
}

// Leaving the book by mistake must not count where staying in it would not have.
func TestThePositionDecidesNotTheMove(t *testing.T) {
	good := measure(t, "", "e2e4 e7e5 g1f3 b8c6", even(4, 20, nil), false)
	bad := measure(t, "", "e2e4 e7e5 g1f3 f7f6", even(4, 20, map[int]int{4: 300}), false)
	if about(good, 3, Overall) || about(bad, 3, Overall) {
		t.Errorf("a move from a book position counted: %+v, %+v", good, bad)
	}
}

func TestTallyKeepsToTheAspect(t *testing.T) {
	g := model.Game{Result: "0-1", PlayerColor: "white"}
	lost := []Sample{{Before: 4, Aspects: []string{Overall}}}
	if n, _ := tally(g, lost, Holding); n != 0 {
		t.Error("a game that was never held, only lost, counted as held")
	}
	if n, kept := tally(g, []Sample{{Before: 15, Aspects: []string{Holding}}}, Holding); n != 1 || kept != 0 {
		t.Errorf("%d of %d", kept, n)
	}
}

// Many moves of one game say less than as many of several games.
func TestMovesOfOneGameCountForLess(t *testing.T) {
	move := Sample{Before: 50, Aspects: []string{Overall}}
	one, several := NewCounts(), NewCounts()
	one.AddGame(slices.Repeat([]Sample{move}, 40), Overall)
	for range 10 {
		several.AddGame(slices.Repeat([]Sample{move}, 4), Overall)
	}
	if one.Moves != several.Moves || one.weight(0.1) >= several.weight(0.1) || one.weight(0) != 1 {
		t.Errorf("%v and %v", one.weight(0.1), several.weight(0.1))
	}
}

// What is usual at the player's level is what the player does on the whole.
func TestCostsAreMeasuredFromTheWhole(t *testing.T) {
	ref, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	var all []Sample
	for i := range 400 {
		s := Sample{Before: 50, Loss: 0.5, Aspects: []string{Overall}}
		if i%2 == 0 {
			s.Aspects = append(s.Aspects, Pawns)
		}
		if i%10 == 0 { // the mistakes are all pawn moves
			s.Loss = 20
		}
		all = append(all, s)
	}
	even := ref.Even(all)
	if off := ref.Extra(Overall, all, even) / 400; math.Abs(off) > 0.05 {
		t.Errorf("the whole costs %.2f a move more than itself", off)
	}
	if pawns := ref.Extra(Pawns, all, even); pawns <= 0 {
		t.Errorf("pawn moves cost %.1f, and all the mistakes are theirs", pawns)
	}
}
