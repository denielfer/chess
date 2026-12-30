package library

import (
	"bytes"
	"cmp"
	"compress/gzip"
	_ "embed"
	"encoding/csv"
	"errors"
	"fmt"
	"io"
	"math"
	"math/rand/v2"
	"slices"
	"sort"
	"strconv"
	"strings"
	"sync"

	"chess/internal/model"
)

const (
	startRating = 1200
	minRating   = 400
	maxRating   = 3000
	ratingStep  = 100
	maxRecent   = 300
)

//go:embed puzzles.csv.gz
var puzzleData []byte

// puzzleSet is read-only once parsed. Positions in all and byTheme are sorted by rating.
type puzzleSet struct {
	puzzles []model.Puzzle
	all     []int
	byTheme map[string][]int
	byID    map[string]int
	themes  []string
}

// Tags that describe where a puzzle comes from, not what it trains.
var hiddenThemes = map[string]bool{"master": true, "masterVsMaster": true, "superGM": true}

// Tags that fit so many puzzles that they belong at the end of the list.
var broadThemes = map[string]bool{
	"opening": true, "middlegame": true, "endgame": true,
	"oneMove": true, "short": true, "long": true, "veryLong": true,
	"equality": true, "advantage": true, "crushing": true,
}

var loadPuzzles = sync.OnceValues(func() (*puzzleSet, error) { return parsePuzzles(puzzleData) })

func parsePuzzles(data []byte) (*puzzleSet, error) {
	zr, err := gzip.NewReader(bytes.NewReader(data))
	if err != nil {
		return nil, err
	}
	r := csv.NewReader(zr)
	r.FieldsPerRecord = 5
	r.ReuseRecord = true
	if _, err := r.Read(); err != nil { // header
		return nil, err
	}
	set := &puzzleSet{byTheme: map[string][]int{}, byID: map[string]int{}}
	for {
		rec, err := r.Read()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			return nil, err
		}
		rating, err := strconv.Atoi(rec[3])
		if err != nil {
			return nil, fmt.Errorf("puzzle %s: %w", rec[0], err)
		}
		set.puzzles = append(set.puzzles, model.Puzzle{
			ID: rec[0], FEN: rec[1], Moves: strings.Fields(rec[2]), Rating: rating, Themes: strings.Fields(rec[4]),
		})
	}
	slices.SortStableFunc(set.puzzles, func(a, b model.Puzzle) int { return cmp.Compare(a.Rating, b.Rating) })
	set.all = make([]int, len(set.puzzles))
	for i, p := range set.puzzles {
		set.all[i] = i
		set.byID[p.ID] = i
		for _, t := range p.Themes {
			set.byTheme[t] = append(set.byTheme[t], i)
		}
	}
	for t := range set.byTheme {
		if !hiddenThemes[t] {
			set.themes = append(set.themes, t)
		}
	}
	slices.SortFunc(set.themes, func(a, b string) int {
		if broadThemes[a] != broadThemes[b] {
			if broadThemes[a] {
				return 1
			}
			return -1
		}
		return cmp.Or(cmp.Compare(len(set.byTheme[b]), len(set.byTheme[a])), cmp.Compare(a, b))
	})
	return set, nil
}

// between narrows a rating-sorted list to lo..hi inclusive.
func (p *puzzleSet) between(list []int, lo, hi int) []int {
	from := sort.Search(len(list), func(i int) bool { return p.puzzles[list[i]].Rating >= lo })
	to := sort.Search(len(list), func(i int) bool { return p.puzzles[list[i]].Rating > hi })
	return list[from:max(from, to)]
}

func (s *Service) puzzleSet() (*puzzleSet, error) {
	set, err := loadPuzzles()
	if err != nil {
		s.log.Error("puzzle collection could not be read", "error", err)
		return nil, errors.New("the puzzle collection could not be read")
	}
	return set, nil
}

// progress is the content of puzzles.json. Recent goes from oldest to newest.
type progress struct {
	Stats  model.PuzzleStats `json:"stats"`
	Recent []string          `json:"recent"`
	Solved []string          `json:"solved"`
}

func (s *Service) loadProgress() {
	fresh := progress{Stats: model.PuzzleStats{Rating: startRating}, Recent: []string{}, Solved: []string{}}
	p := fresh
	if !s.load(&s.puzzlesFile, &p) {
		p = fresh
	}
	st := &p.Stats
	st.Rating = min(max(st.Rating, minRating), maxRating)
	st.Solved, st.Failed, st.Streak = max(st.Solved, 0), max(st.Failed, 0), max(st.Streak, 0)
	st.BestStreak = max(st.BestStreak, st.Streak)
	s.progress = p
	s.solved = make(map[string]bool, len(p.Solved))
	for _, id := range p.Solved {
		s.solved[id] = true
	}
}

// PuzzleThemes lists tactical themes by frequency, then the broad ones (phase, length).
func (s *Service) PuzzleThemes() []string {
	set, err := s.puzzleSet()
	if err != nil {
		return []string{}
	}
	return slices.Clone(set.themes)
}

// PuzzleStats returns the player's progress.
func (s *Service) PuzzleStats() model.PuzzleStats {
	s.puzzlesMu.Lock()
	defer s.puzzlesMu.Unlock()
	return s.progress.Stats
}

// NextPuzzle picks a random puzzle that fits the filter. Puzzles already solved or seen
// lately come back only when nothing else is left.
func (s *Service) NextPuzzle(f model.PuzzleFilter) (model.Puzzle, error) {
	set, err := s.puzzleSet()
	if err != nil {
		return model.Puzzle{}, err
	}
	lo, hi := max(f.MinRating, 0), max(f.MaxRating, 0)
	near := lo == 0 && hi == 0
	if hi == 0 {
		hi = math.MaxInt
	}
	if lo > hi {
		return model.Puzzle{}, errors.New("the lowest rating is above the highest one")
	}
	list := set.all
	if f.Theme != "" {
		list = set.byTheme[f.Theme]
	}
	found := set.between(list, lo, hi)
	for d := ratingStep; f.Widen && len(found) == 0 && len(list) > 0; d += ratingStep {
		found = set.between(list, lo-d, hi+d)
	}
	list = found
	if len(list) == 0 {
		return model.Puzzle{}, errors.New("no puzzles match this theme and rating range")
	}

	s.puzzlesMu.Lock()
	defer s.puzzlesMu.Unlock()
	puzzle := set.puzzles[s.choose(set, list, near)]
	recent := slices.DeleteFunc(slices.Clone(s.progress.Recent), func(id string) bool { return id == puzzle.ID })
	recent = append(recent, puzzle.ID)
	s.progress.Recent = recent[max(0, len(recent)-maxRecent):]
	s.open[puzzle.ID] = true
	_ = s.save(&s.puzzlesFile, s.progress) // logged; not worth withholding the puzzle

	puzzle.Moves = slices.Clone(puzzle.Moves)
	puzzle.Themes = append([]string{}, puzzle.Themes...)
	return puzzle, nil
}

// choose picks from a non-empty list; near prefers the player's own rating. The caller
// holds puzzlesMu.
func (s *Service) choose(set *puzzleSet, list []int, near bool) int {
	seen := make(map[string]int, len(s.progress.Recent)) // position: higher is more recent
	for i, id := range s.progress.Recent {
		seen[id] = i + 1
	}
	var groups [4][]int // new; unsolved but recent; solved; solved and recent
	for _, i := range list {
		id := set.puzzles[i].ID
		g := 0
		if s.solved[id] {
			g = 2
		}
		if seen[id] > 0 {
			g++
		}
		groups[g] = append(groups[g], i)
	}
	for g, group := range groups {
		if len(group) == 0 {
			continue
		}
		if g%2 == 1 { // all seen lately: the one seen longest ago
			return slices.MinFunc(group, func(a, b int) int {
				return cmp.Compare(seen[set.puzzles[a].ID], seen[set.puzzles[b].ID])
			})
		}
		if near {
			group = set.around(group, s.progress.Stats.Rating)
		}
		return group[rand.IntN(len(group))]
	}
	return list[0] // unreachable: list is not empty
}

// around keeps the puzzles closest to rating, widening the range until there is one.
func (p *puzzleSet) around(list []int, rating int) []int {
	for d := ratingStep; ; d += ratingStep {
		if found := p.between(list, rating-d, rating+d); len(found) > 0 {
			return found
		}
	}
}

// rate is one Elo update; the first puzzles move the rating faster.
func rate(rating, puzzle, played int, solved bool) int {
	k := 20.0
	switch {
	case played < 20:
		k = 64
	case played < 100:
		k = 32
	}
	score := 0.0
	if solved {
		score = 1
	}
	expected := 1 / (1 + math.Pow(10, float64(puzzle-rating)/400))
	next := rating + int(math.Round(k*(score-expected)))
	return min(max(next, minRating), maxRating)
}

// RecordPuzzle rates the first result after NextPuzzle showed the puzzle; later results
// for the same showing change nothing.
func (s *Service) RecordPuzzle(id string, solved bool) (model.PuzzleStats, error) {
	set, err := s.puzzleSet()
	if err != nil {
		return s.PuzzleStats(), err
	}
	i, known := set.byID[id]
	s.puzzlesMu.Lock()
	defer s.puzzlesMu.Unlock()
	if !known {
		return s.progress.Stats, errors.New("this puzzle is not in the collection")
	}
	if !s.open[id] {
		return s.progress.Stats, nil
	}
	next := s.progress
	st := &next.Stats
	st.Rating = rate(st.Rating, set.puzzles[i].Rating, st.Solved+st.Failed, solved)
	if solved {
		st.Solved++
		st.Streak++
		st.BestStreak = max(st.BestStreak, st.Streak)
		if !s.solved[id] {
			next.Solved = append(slices.Clip(next.Solved), id)
		}
	} else {
		st.Failed++
		st.Streak = 0
	}
	if err := s.save(&s.puzzlesFile, next); err != nil {
		return s.progress.Stats, err
	}
	s.progress = next
	if solved {
		s.solved[id] = true
	}
	delete(s.open, id)
	return next.Stats, nil
}
