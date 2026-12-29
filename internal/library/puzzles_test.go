package library

import (
	"path/filepath"
	"regexp"
	"slices"
	"testing"

	"chess/internal/model"
)

func collection(t *testing.T) *puzzleSet {
	t.Helper()
	set, err := loadPuzzles()
	if err != nil {
		t.Fatal(err)
	}
	return set
}

func next(t *testing.T, s *Service, f model.PuzzleFilter) model.Puzzle {
	t.Helper()
	p, err := s.NextPuzzle(f)
	if err != nil {
		t.Fatal(err)
	}
	return p
}

func TestEmbeddedPuzzles(t *testing.T) {
	t.Parallel()
	set := collection(t)
	if len(set.puzzles) != 25097 || len(set.byID) != len(set.puzzles) {
		t.Fatalf("%d puzzles, %d ids", len(set.puzzles), len(set.byID))
	}
	fen := regexp.MustCompile(`^([1-8pnbrqkPNBRQK]{1,8}/){7}[1-8pnbrqkPNBRQK]{1,8} [wb] (-|K?Q?k?q?) (-|[a-h][36]) \d+ \d+$`)
	id := regexp.MustCompile(`^[0-9A-Za-z]{5}$`)
	last := 0
	for _, p := range set.puzzles {
		if !id.MatchString(p.ID) || !fen.MatchString(p.FEN) || len(p.Themes) == 0 || p.Rating < last || p.Rating > 4000 {
			t.Fatalf("bad puzzle %+v", p)
		}
		last = p.Rating
		if len(p.Moves) < 2 || len(p.Moves)%2 != 0 {
			t.Fatalf("puzzle %s has %d moves", p.ID, len(p.Moves))
		}
		for _, m := range p.Moves {
			if !uciPattern.MatchString(m) {
				t.Fatalf("puzzle %s: bad move %q", p.ID, m)
			}
		}
	}
}

func TestDamagedPuzzleDataIsAnError(t *testing.T) {
	t.Parallel()
	for _, data := range [][]byte{nil, []byte("not gzip"), puzzleData[:len(puzzleData)/2]} {
		if _, err := parsePuzzles(data); err == nil {
			t.Error("damaged data was accepted")
		}
	}
}

func TestPuzzleThemes(t *testing.T) {
	t.Parallel()
	s := open(t, tempDir(t))
	themes := s.PuzzleThemes()
	if len(themes) < 40 || themes[0] != "mate" || themes[1] != "fork" || !broadThemes[themes[len(themes)-1]] {
		t.Errorf("themes = %v", themes)
	}
	for _, theme := range themes {
		if hiddenThemes[theme] {
			t.Errorf("%s is listed", theme)
		}
		if p := next(t, s, model.PuzzleFilter{Theme: theme}); !slices.Contains(p.Themes, theme) {
			t.Errorf("asked for %s, got %v", theme, p.Themes)
		}
	}
	themes[0] = "changed"
	if s.PuzzleThemes()[0] != "mate" {
		t.Error("the caller can change the shared list")
	}
}

func TestNextPuzzleFilter(t *testing.T) {
	t.Parallel()
	s := open(t, tempDir(t))
	tests := []struct {
		filter model.PuzzleFilter
		lo, hi int
	}{
		{model.PuzzleFilter{}, startRating - 100, startRating + 100},
		{model.PuzzleFilter{MinRating: 2000, MaxRating: 2050}, 2000, 2050},
		{model.PuzzleFilter{MinRating: 2500}, 2500, 9999},
		{model.PuzzleFilter{MaxRating: 600}, 0, 600},
		{model.PuzzleFilter{MinRating: 1500, MaxRating: 1700, Theme: "fork"}, 1500, 1700},
	}
	for _, tt := range tests {
		for range 5 {
			p := next(t, s, tt.filter)
			if p.Rating < tt.lo || p.Rating > tt.hi {
				t.Errorf("%+v gave rating %d", tt.filter, p.Rating)
			}
			if tt.filter.Theme != "" && !slices.Contains(p.Themes, tt.filter.Theme) {
				t.Errorf("%+v gave themes %v", tt.filter, p.Themes)
			}
		}
	}
	for _, f := range []model.PuzzleFilter{{Theme: "nope"}, {MinRating: 3500}, {MaxRating: 10},
		{MinRating: 1800, MaxRating: 1500}, {Theme: "underPromotion", MinRating: 2999}} {
		if p, err := s.NextPuzzle(f); err == nil {
			t.Errorf("%+v gave %+v", f, p)
		}
	}
}

func TestNextPuzzleWidensTheRange(t *testing.T) {
	t.Parallel()
	dir := tempDir(t)
	write(t, filepath.Join(dir, "puzzles.json"), `{"stats":{"rating":3000}}`)
	set := collection(t)
	list := set.byTheme["equality"]
	closest := set.puzzles[list[len(list)-1]]
	if closest.Rating > 2900 {
		t.Fatal("this theme no longer tests the widening")
	}
	p := next(t, open(t, dir), model.PuzzleFilter{Theme: "equality"})
	if p.Rating < closest.Rating-ratingStep {
		t.Errorf("rating %d, the closest is %d", p.Rating, closest.Rating)
	}
}

func TestNextPuzzleAvoidsSolvedAndRecent(t *testing.T) {
	t.Parallel()
	dir := tempDir(t)
	s := open(t, dir)
	f := model.PuzzleFilter{Theme: "underPromotion"}
	total := len(collection(t).byTheme[f.Theme])
	var order []string
	for range total {
		order = append(order, next(t, s, f).ID)
	}
	if sorted := slices.Sorted(slices.Values(order)); len(slices.Compact(sorted)) != total {
		t.Fatalf("repeated before all were seen: %v", order)
	}
	// All seen: the oldest comes back first, also after a restart.
	s = open(t, dir)
	if p := next(t, s, f); p.ID != order[0] {
		t.Errorf("got %s, want %s", p.ID, order[0])
	}
	// Solved ones stay away while others are left.
	if _, err := s.RecordPuzzle(order[0], true); err != nil {
		t.Fatal(err)
	}
	s = open(t, dir)
	for range 2 * total {
		if p := next(t, s, f); p.ID == order[0] {
			t.Fatal("a solved puzzle came back")
		}
	}
	// With everything solved there is still something to train on.
	for range total {
		if _, err := s.RecordPuzzle(next(t, s, f).ID, true); err != nil {
			t.Fatal(err)
		}
	}
	next(t, s, f)
}

func TestRecentListIsBounded(t *testing.T) {
	t.Parallel()
	dir := tempDir(t)
	s := open(t, dir)
	recent := make([]string, maxRecent)
	for i, p := range collection(t).puzzles[:maxRecent] {
		recent[i] = p.ID
	}
	s.progress.Recent = recent
	p := next(t, s, model.PuzzleFilter{})
	got := open(t, dir).progress.Recent
	if len(got) != maxRecent || got[0] != recent[1] || got[maxRecent-1] != p.ID {
		t.Errorf("%d recent, first %s, last %s", len(got), got[0], got[len(got)-1])
	}
}

func TestReturnedPuzzleIsACopy(t *testing.T) {
	t.Parallel()
	p := next(t, open(t, tempDir(t)), model.PuzzleFilter{Theme: "castling"})
	p.Moves[0], p.Themes[0] = "changed", "changed"
	set := collection(t)
	if stored := set.puzzles[set.byID[p.ID]]; stored.Moves[0] == "changed" || stored.Themes[0] == "changed" {
		t.Error("the caller can change the collection")
	}
}

func TestRecordPuzzle(t *testing.T) {
	t.Parallel()
	dir := tempDir(t)
	s := open(t, dir)
	record := func(id string, solved bool) model.PuzzleStats {
		t.Helper()
		st, err := s.RecordPuzzle(id, solved)
		if err != nil {
			t.Fatal(err)
		}
		if st != s.PuzzleStats() || st != open(t, dir).PuzzleStats() {
			t.Error("returned, current and stored stats differ")
		}
		return st
	}
	first := next(t, s, model.PuzzleFilter{})
	st := record(first.ID, true)
	if st.Rating <= startRating || st.Solved != 1 || st.Streak != 1 || st.BestStreak != 1 {
		t.Errorf("after a solve: %+v", st)
	}
	if again := record(first.ID, false); again != st {
		t.Errorf("a second result changed %+v into %+v", st, again)
	}
	st = record(next(t, s, model.PuzzleFilter{}).ID, true)
	failed := next(t, s, model.PuzzleFilter{})
	after := record(failed.ID, false)
	if after.Rating >= st.Rating || after.Failed != 1 || after.Streak != 0 || after.BestStreak != 2 {
		t.Errorf("after a failure: %+v", after)
	}
	if s.solved[failed.ID] {
		t.Error("a failed puzzle counts as solved")
	}
	// The next puzzle may be fetched before the result of the current one arrives.
	a, b := next(t, s, model.PuzzleFilter{}), next(t, s, model.PuzzleFilter{})
	record(b.ID, true)
	if st := record(a.ID, true); st.Solved != 4 {
		t.Errorf("stats = %+v", st)
	}
	for _, id := range []string{"", "nope", "../x"} {
		if _, err := s.RecordPuzzle(id, true); err == nil {
			t.Errorf("recorded %q", id)
		}
	}
	unseen := collection(t).puzzles[0].ID
	if st := s.PuzzleStats(); record(unseen, true) != st {
		t.Error("a puzzle that was never shown was rated")
	}
}

func TestRate(t *testing.T) {
	t.Parallel()
	tests := []struct {
		rating, puzzle, played int
		solved                 bool
		want                   int
	}{
		{1200, 1200, 0, true, 1232},
		{1200, 1200, 0, false, 1168},
		{1200, 1200, 20, true, 1216},
		{1200, 1200, 100, true, 1210},
		{1200, 1600, 100, true, 1218},
		{1200, 1600, 100, false, 1198},
		{2999, 2983, 0, true, 3000},
		{401, 399, 0, false, 400},
	}
	for _, tt := range tests {
		if got := rate(tt.rating, tt.puzzle, tt.played, tt.solved); got != tt.want {
			t.Errorf("rate(%d, %d, %d, %v) = %d, want %d", tt.rating, tt.puzzle, tt.played, tt.solved, got, tt.want)
		}
	}
}

func TestStoredStatsAreBroughtIntoRange(t *testing.T) {
	t.Parallel()
	dir := tempDir(t)
	write(t, filepath.Join(dir, "puzzles.json"), `{"stats":{"rating":99999,"solved":-1,"streak":7}}`)
	want := model.PuzzleStats{Rating: maxRating, Streak: 7, BestStreak: 7}
	if got := open(t, dir).PuzzleStats(); got != want {
		t.Errorf("got %+v, want %+v", got, want)
	}
}

func TestNextPuzzleOutsideTheRange(t *testing.T) {
	t.Parallel()
	set := collection(t)
	list := set.byTheme["equality"]
	closest := set.puzzles[list[len(list)-1]].Rating
	s := open(t, tempDir(t))
	f := model.PuzzleFilter{MinRating: closest + 60, MaxRating: closest + 200, Theme: "equality"}
	if _, err := s.NextPuzzle(f); err == nil {
		t.Error("a strict range gave a puzzle from outside")
	}
	f.Widen = true
	if p := next(t, s, f); p.Rating < closest-ratingStep {
		t.Errorf("rating %d, the closest is %d", p.Rating, closest)
	}
	f.Theme = "no such theme"
	if _, err := s.NextPuzzle(f); err == nil {
		t.Error("a theme without puzzles gave one")
	}
}
