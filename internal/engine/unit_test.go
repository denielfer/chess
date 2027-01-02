package engine

import (
	"encoding/json"
	"fmt"
	"math"
	"strings"
	"testing"
	"time"

	"chess/internal/model"
)

func TestNewPosition(t *testing.T) {
	t.Parallel()
	const start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
	good := []struct {
		fen   string
		moves []string
		white bool
		want  string
	}{
		{"", nil, true, "position startpos"},
		{"", []string{"e2e4"}, false, "position startpos moves e2e4"},
		{start, []string{"e2e4", "e7e5"}, true, "position fen " + start + " moves e2e4 e7e5"},
		{"8/P6k/8/8/8/8/7K/8 b - -", []string{"h7h6", "a7a8q"}, false, "position fen 8/P6k/8/8/8/8/7K/8 b - - moves h7h6 a7a8q"},
	}
	for _, c := range good {
		p, err := newPosition(c.fen, c.moves)
		if err != nil || p.white != c.white || p.command() != c.want {
			t.Errorf("%q %v: %+v, %v", c.fen, c.moves, p, err)
		}
	}
	p, _ := newPosition("", []string{"e2e4", "e7e5", "g1f3"})
	if q := p.at(1); q.white || q.command() != "position startpos moves e2e4" {
		t.Errorf("at(1) = %+v", q)
	}

	for _, fen := range []string{
		"startpos", start + "\nquit", start + "\n", start + " moves e2e4", "quit\n" + start,
		strings.Replace(start, "8", "9", 1), strings.Replace(start, "8", "7", 1), strings.Replace(start, " w ", " x ", 1),
		strings.Replace(start, "K", "Q", 1), strings.Replace(start, "RNBQ", "RNBP", 1), "8/8/8/8/8/8/8/8 w - - 0 1",
		strings.Replace(start, "8/8/8/8", "pppppppp/8/8/8", 1),
	} {
		if _, err := newPosition(fen, nil); err == nil {
			t.Errorf("FEN %q accepted", fen)
		}
	}
	for _, mv := range []string{"", "e2", "e2e4 ", "e2e4\nquit", "e2e9", "e7e8k", "E2E4", "0000", "O-O"} {
		if _, err := newPosition("", []string{mv}); err == nil {
			t.Errorf("move %q accepted", mv)
		}
	}
}

func TestParseInfo(t *testing.T) {
	t.Parallel()
	in, ok := parseInfo("info depth 21 seldepth 31 multipv 2 score cp -29 wdl 1 2 3 nodes 1046213 nps 3487376 hashfull 364 tbhits 0 time 300 pv e2e4 e7e8q")
	if !ok || in.depth != 21 || in.rank != 2 || in.score.Cp != -29 || in.nodes != 1046213 || in.nps != 3487376 || in.timeMs != 300 || strings.Join(in.pv, " ") != "e2e4 e7e8q" || in.bound {
		t.Errorf("%+v", in)
	}
	if in, _ = parseInfo("info depth 5 score mate -3 upperbound pv e2e4"); in.score.Mate != -3 || !in.bound {
		t.Errorf("%+v", in)
	}
	if in, _ = parseInfo("info depth 0 score mate 0"); !in.mated || !in.hasScore {
		t.Errorf("%+v", in)
	}
	for _, line := range []string{"info", "info string depth 5", "info score", "info score cp", "info score cp x", "bestmove e2e4"} {
		if _, ok := parseInfo(line); ok {
			t.Errorf("%q accepted", line)
		}
	}
	if in, ok := parseInfo("info depth"); !ok || in.depth != 0 {
		t.Errorf("%+v", in)
	}
	for line, want := range map[string]string{"bestmove e2e4 ponder e7e5": "e2e4", "bestmove (none)": "", "bestmove": ""} {
		if got, err := parseBestMove(line); err != nil || got != want {
			t.Errorf("%q: %q, %v", line, got, err)
		}
	}
	name, o, ok := parseOption("option name Skill Level type spin default 20 min 0 max 20")
	if !ok || name != "Skill Level" || !o.spin || o.max != 20 {
		t.Errorf("%q %+v", name, o)
	}
}

func feed(c *collector, lines ...string) (published int) {
	for _, l := range lines {
		in, _ := parseInfo("info " + l)
		if c.add(in) {
			published++
		}
	}
	return published
}

func TestCollector(t *testing.T) {
	t.Parallel()
	c := newCollector(2)
	if n := feed(c, "depth 1 multipv 1 score cp 10 pv e2e4", "depth 1 multipv 2 score cp 5 pv d2d4"); n != 1 || c.depth != 1 {
		t.Fatalf("published %d, %+v", n, c)
	}
	// Bounds and a batch of mixed depths change nothing.
	if n := feed(c, "depth 2 multipv 1 score cp 90 lowerbound pv g1f3", "depth 1 multipv 2 score cp 5 pv d2d4",
		"depth 2 multipv 1 score cp 20 pv g1f3", "depth 1 multipv 2 score cp 10 pv e2e4"); n != 0 || c.depth != 1 || c.lines[0].pv[0] != "e2e4" {
		t.Fatalf("published %d, %+v", n, c)
	}
	if n := feed(c, "depth 2 multipv 1 score cp 20 pv g1f3", "depth 2 multipv 2 score cp 15 pv e2e4"); n != 1 || c.depth != 2 || c.lines[1].pv[0] != "e2e4" {
		t.Fatalf("published %d, %+v", n, c)
	}
	c.finish()
	if c.depth != 2 || len(c.lines) != 2 {
		t.Fatalf("%+v", c)
	}

	// Fewer legal moves than lines.
	c = newCollector(5)
	feed(c, "depth 1 multipv 1 score cp 1 pv a1b1", "depth 1 multipv 2 score cp 0 pv a1a2", "depth 2 multipv 1 score cp 1 pv a1b1", "depth 2 multipv 2 score cp 0 pv a1a2")
	if c.depth != 1 || len(c.lines) != 2 {
		t.Fatalf("%+v", c)
	}
	if c.finish(); c.depth != 2 || len(c.lines) != 2 {
		t.Fatalf("%+v", c)
	}
}

func TestPositionEval(t *testing.T) {
	t.Parallel()
	for _, c := range []struct {
		line  string
		best  string
		white bool
		want  model.PositionEval
	}{
		{"depth 0 score mate 0", "", true, model.PositionEval{Score: model.Score{Cp: -model.MateCp}}},
		{"depth 0 score mate 0", "", false, model.PositionEval{Score: model.Score{Cp: model.MateCp}}},
		{"depth 0 score cp 0", "", false, model.PositionEval{}},
		{"depth 4 score mate 2 pv e2e4 e7e5", "e2e4", false, model.PositionEval{Score: model.Score{Mate: -2}, Best: "e2e4", PV: []string{"e2e4", "e7e5"}, Depth: 4}},
		{"depth 4 score cp 7 pv e2e4 e7e5", "d2d4", true, model.PositionEval{Score: model.Score{Cp: 7}, Best: "d2d4", PV: []string{"d2d4"}, Depth: 4}},
	} {
		col := newCollector(1)
		feed(col, c.line)
		col.finish()
		got := positionEval(col, c.best, c.white)
		if got.PV == nil {
			t.Errorf("%s: nil PV", c.line)
		}
		if fmt.Sprint(got) != fmt.Sprint(c.want) {
			t.Errorf("%s: %+v, want %+v", c.line, got, c.want)
		}
	}
}

func near(a, b float64) bool { return math.Abs(a-b) < 0.01 }

func TestAccuracy(t *testing.T) {
	t.Parallel()
	for _, c := range []struct {
		score model.Score
		want  float64
	}{
		{model.Score{}, 50}, {model.Score{Cp: 100}, 59.10}, {model.Score{Cp: -100}, 40.90},
		{model.Score{Mate: 5}, 100}, {model.Score{Mate: -1}, 0}, {model.Score{Cp: model.MateCp}, 100}, {model.Score{Cp: -model.MateCp}, 0},
	} {
		if got := c.score.WinPercent(); !near(got, c.want) {
			t.Errorf("WinPercent(%+v) = %v, want %v", c.score, got, c.want)
		}
	}
	for loss, want := range map[float64]float64{0: 100, 10: 63.58, 100: 0} {
		if got := moveAccuracy(loss); !near(got, want) {
			t.Errorf("moveAccuracy(%v) = %v, want %v", loss, got, want)
		}
	}
	for loss, want := range map[float64]string{0: "excellent", 1.99: "excellent", 2: "good", 4.99: "good", 5: "inaccuracy", 9.99: "inaccuracy", 10: "mistake", 14.99: "mistake", 15: "blunder", 100: "blunder"} {
		if got := classify(false, loss, 40, 0, 0, facts{}); got != want {
			t.Errorf("classify(%v) = %s, want %s", loss, got, want)
		}
	}
	for _, c := range []struct {
		name                     string
		best                     bool
		loss, after, gap, before float64 // before: what the opponent lost
		f                        facts
		want                     string
	}{
		{"the engine's move", true, 50, 10, 0, 0, facts{}, "best"},
		{"the only good move", true, 0, 60, 12, 0, facts{}, "great"},
		{"only good move, but an obvious one", true, 0, 60, 12, 0, facts{obvious: true}, "best"},
		{"only good move in a lost position", true, 0, 20, 12, 0, facts{}, "best"},
		{"sacrifice", true, 0, 60, 0, 0, facts{sacrifice: true, obvious: true}, "brilliant"},
		{"nearly best sacrifice", false, 1, 60, 0, 0, facts{sacrifice: true}, "brilliant"},
		{"bad sacrifice", false, 30, 20, 0, 0, facts{sacrifice: true}, "blunder"},
		{"opening", false, 3, 50, 0, 0, facts{book: true}, "book"},
		{"opening with a hole", false, 20, 30, 0, 0, facts{book: true}, "blunder"},
		{"no choice", true, 0, 1, 0, 0, facts{forced: true}, "forced"},
		{"lets the opponent off", false, 20, 50, 0, 25, facts{}, "miss"},
		{"answers a mistake with a worse one", false, 40, 20, 0, 25, facts{}, "blunder"},
	} {
		if got := classify(c.best, c.loss, c.after, c.gap, c.before, c.f); got != c.want {
			t.Errorf("%s: %s, want %s", c.name, got, c.want)
		}
	}
}

func TestBuildReview(t *testing.T) {
	t.Parallel()
	// Fool's mate.
	pos, err := newPosition("", []string{"f2f3", "e7e5", "g2g4", "d8h4"})
	if err != nil {
		t.Fatal(err)
	}
	eval := func(cp, mate int, best string) model.PositionEval {
		return model.PositionEval{Score: model.Score{Cp: cp, Mate: mate}, Best: best, PV: []string{}}
	}
	r := buildReview(pos, []model.PositionEval{eval(30, 0, "e2e4"), eval(-80, 0, "e7e5"), eval(-80, 0, "d2d4"), eval(0, -1, "d8h4"), eval(-model.MateCp, 0, "")}, nil)
	var classes []string
	for i, m := range r.Moves {
		if m.Ply != i || m.Move != pos.moves[i] {
			t.Errorf("move %d = %+v", i, m)
		}
		classes = append(classes, m.Class)
	}
	if got := strings.Join(classes, " "); got != "mistake best blunder best" {
		t.Errorf("classes = %s", got)
	}
	if r.BlackAccuracy != 100 || r.WhiteAccuracy <= 0 || r.WhiteAccuracy > 50 {
		t.Errorf("accuracy = %v / %v", r.WhiteAccuracy, r.BlackAccuracy)
	}

	// Black starts: the sides must not be swapped.
	pos, _ = newPosition("4k3/8/8/8/8/8/8/4K2R b - - 0 1", []string{"e8e7"})
	r = buildReview(pos, []model.PositionEval{eval(0, 0, "e8d8"), eval(600, 0, "h1h7")}, nil)
	if r.Moves[0].Class != "blunder" || r.WhiteAccuracy != 100 || r.BlackAccuracy >= 50 {
		t.Errorf("%+v", r)
	}

	pos, _ = newPosition("", nil)
	r = buildReview(pos, []model.PositionEval{eval(20, 0, "e2e4")}, nil)
	b, err := json.Marshal(r)
	if err != nil || !strings.Contains(string(b), `"moves":[]`) || r.WhiteAccuracy != 100 || r.BlackAccuracy != 100 {
		t.Errorf("%s, %v", b, err)
	}
}

func TestGameAccuracyWindows(t *testing.T) {
	t.Parallel()
	// Four plies, window 2: weights are the deviations of (0,1), (1,2), (2,3), (3,4),
	// kept within 0.5..12.
	wins := []float64{50, 30, 30, 20, 20}
	moves := []model.MoveReview{{Accuracy: 40}, {Accuracy: 100}, {Accuracy: 60}, {Accuracy: 100}}
	white, black := gameAccuracy(wins, moves, true)
	weighted := (10*40 + 5*60) / 15.0
	harmonic := 2 / (1/40.0 + 1/60.0)
	if want := (weighted + harmonic) / 2; !near(white, want) || black != 100 {
		t.Errorf("%v / %v, want %v / 100", white, black, want)
	}
}

func TestChooseBlunder(t *testing.T) {
	t.Parallel()
	lines := func(scores ...model.Score) (out []candidate) {
		for _, s := range scores {
			out = append(out, candidate{s, []string{"e2e4"}})
		}
		return out
	}
	cp := func(n int) model.Score { return model.Score{Cp: n} }
	mate := func(n int) model.Score { return model.Score{Mate: n} }
	for _, c := range []struct {
		name  string
		lines []candidate
		want  []int // the possible choices
	}{
		{"range", lines(cp(50), cp(0), cp(-30), cp(-350), cp(-351)), []int{2, 3}},
		{"too close", lines(cp(50), cp(40), cp(0)), nil},
		{"only absurd", lines(cp(50), cp(-900)), nil},
		{"never into a quick mate", lines(cp(-700), mate(-1), mate(-2), mate(-3)), []int{3}},
		{"misses a mate", lines(mate(2), cp(700), cp(0)), []int{1}},
		{"empty", nil, nil},
	} {
		for pick := range max(len(c.want), 1) {
			i, ok := chooseBlunder(c.lines, func(n int) int {
				if n != len(c.want) {
					t.Errorf("%s: %d choices, want %d", c.name, n, len(c.want))
				}
				return min(pick, n-1)
			})
			if ok != (len(c.want) > 0) || (ok && i != c.want[pick]) {
				t.Errorf("%s: choice %d = %d, %v", c.name, pick, i, ok)
			}
		}
	}
}

func TestMoveCommand(t *testing.T) {
	t.Parallel()
	ms := func(n int) time.Duration { return time.Duration(n) * time.Millisecond }
	for _, c := range []struct {
		w, b, inc int
		limit     model.Limit
		white     bool
		used      int
		want      string
		stop      int
	}{
		{0, 0, 0, model.Limit{}, true, 0, "go movetime 1000", 1500},
		{0, 0, 0, model.Limit{Depth: 5}, true, 0, "go depth 5", 0},
		{0, 0, 0, model.Limit{Depth: 5, Nodes: 9, MoveTimeMs: 50}, true, 0, "go depth 5 nodes 9 movetime 50", 550},
		{0, 0, 0, model.Limit{Depth: -1, Nodes: -1, MoveTimeMs: -1}, true, 0, "go movetime 1000", 1500},
		{60000, 50000, 2000, model.Limit{}, true, 0, "go wtime 59900 btime 50000 winc 2000 binc 2000", 59900},
		{60000, 50000, 0, model.Limit{}, false, 400, "go wtime 60000 btime 49500 winc 0 binc 0", 49500},
		{60000, 50000, 0, model.Limit{MoveTimeMs: 500}, true, 0, "go wtime 59900 btime 50000 winc 0 binc 0 movetime 500", 550},
		{400, 50000, 0, model.Limit{MoveTimeMs: 5000}, true, 0, "go wtime 300 btime 50000 winc 0 binc 0 movetime 300", 300},
		{30, 0, 0, model.Limit{Depth: 9}, true, 0, "go wtime 1 btime 1 winc 0 binc 0 depth 9", 1},
	} {
		req := model.MoveRequest{WhiteMs: c.w, BlackMs: c.b, IncrementMs: c.inc}
		got, stop := moveCommand(req, c.limit, c.white, ms(c.used))
		if got != c.want || stop != ms(c.stop) {
			t.Errorf("%+v: %q, %v", c, got, stop)
		}
	}
}

func TestStrengthSettings(t *testing.T) {
	t.Parallel()
	for _, c := range []struct {
		in   model.Strength
		want string
	}{
		{model.Strength{Mode: "full", Elo: 1500, Skill: 2}, "[{UCI_LimitStrength false} {UCI_Elo 1320} {Skill Level 20}]"},
		{model.Strength{Mode: "elo", Elo: 5000}, "[{UCI_LimitStrength true} {UCI_Elo 3190} {Skill Level 20}]"},
		{model.Strength{Mode: "skill", Skill: -3}, "[{UCI_LimitStrength false} {UCI_Elo 1320} {Skill Level 0}]"},
	} {
		if got, err := strengthSettings(c.in); err != nil || fmt.Sprint(got) != c.want {
			t.Errorf("%+v: %v, %v", c.in, got, err)
		}
	}
	if _, err := strengthSettings(model.Strength{Mode: "x\nquit"}); err == nil {
		t.Error("unknown mode accepted")
	}
}

func TestNewGameDetection(t *testing.T) {
	t.Parallel()
	s := &Service{}
	for i, c := range []struct {
		moves string
		want  bool
	}{
		{"e2e4", true}, {"e2e4 e7e5 g1f3", false}, {"e2e4 e7e5 g1f3 b8c6 f1b5", false},
		{"e2e4 e7e5 g1f3", false}, {"e2e4", true}, {"e2e4 c7c5 g1f3", false}, {"e2e4 e7e5 g1f3", true}, {"", true},
	} {
		if got := s.isNewGame(position{moves: strings.Fields(c.moves)}); got != c.want {
			t.Errorf("%d %q: %v", i, c.moves, got)
		}
	}
}

func TestSeenEnough(t *testing.T) {
	t.Parallel()
	seen := func(depth, moveTimeMs, reached int) seenEval {
		return seenEval{eval: model.PositionEval{Best: "e2e4", Depth: reached}, depth: depth, moveTimeMs: moveTimeMs}
	}
	for _, c := range []struct {
		name              string
		seen              seenEval
		depth, moveTimeMs int
		want              bool
	}{
		{"depth reached", seen(24, 0, 24), 16, 200, true},
		{"depth not reached", seen(24, 0, 12), 24, 0, false},
		{"same limits, out of time", seen(16, 200, 11), 16, 200, true},
		{"more time, depth not reached", seen(0, 1000, 14), 16, 200, true},
		{"more time, but told to stop at less depth", seen(10, 1000, 10), 16, 200, false},
		{"less time, depth not reached", seen(0, 100, 11), 16, 200, false},
		{"less time", seen(16, 200, 11), 0, 1000, false},
		{"no time limit, depth reached", seen(24, 0, 24), 0, 1000, true},
		{"no time limit, got stuck", seen(24, 0, 12), 0, 1000, false},
		{"no legal move", seenEval{depth: 0, moveTimeMs: 50}, 24, 0, true},
	} {
		if got := c.seen.enough(c.depth, c.moveTimeMs); got != c.want {
			t.Errorf("%s: %v, want %v", c.name, got, c.want)
		}
	}
}
