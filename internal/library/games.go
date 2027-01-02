package library

import (
	"cmp"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"slices"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"chess/internal/model"
)

const (
	maxPlies     = 5000
	maxTextRunes = 200
	maxFENBytes  = 200
	maxPGNBytes  = 1 << 20
	maxGameBytes = 16 << 20

	startFEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
)

var (
	uciPattern = regexp.MustCompile(`^[a-h][1-8][a-h][1-8][qrbn]?$`)

	errGameGone = errors.New("this game no longer exists")
)

type gameEntry struct {
	summary model.GameSummary
	at      time.Time // parsed PlayedAt, for sorting
}

func (s *Service) gamesDir() string { return filepath.Join(s.dir, "games") }
func (s *Service) trashDir() string { return filepath.Join(s.gamesDir(), "trash") }

// gamePath must only be given ids that passed validID.
func (s *Service) gamePath(id string) string { return filepath.Join(s.gamesDir(), id+".json") }

func newEntry(g model.Game) gameEntry {
	at, _ := time.Parse(time.RFC3339, g.PlayedAt)
	white, black := accuracies(g)
	return gameEntry{at: at, summary: model.GameSummary{
		ID:          g.ID,
		White:       g.White,
		Black:       g.Black,
		PlayerColor: g.PlayerColor,
		Result:      g.Result,
		Reason:      g.Reason,
		PlayedAt:    g.PlayedAt,
		PresetID:    g.PresetID,
		MoveCount:   len(g.Moves),
		CustomStart: g.StartFEN != "" && g.StartFEN != startFEN,
		Reviewed:    g.Review != nil,

		WhiteAccuracy: white,
		BlackAccuracy: black,
	}}
}

// accuracies are those of the review, with -1 for a side that has not moved.
func accuracies(g model.Game) (white, black float64) {
	if g.Review == nil {
		return 0, 0
	}
	white, black = g.Review.WhiteAccuracy, g.Review.BlackAccuracy
	first, second := &white, &black
	if f := strings.Fields(g.StartFEN); len(f) > 1 && f[1] == "b" {
		first, second = second, first
	}
	if len(g.Moves) == 0 {
		*first = -1
	}
	if len(g.Moves) < 2 {
		*second = -1
	}
	return white, black
}

func validResult(r string) bool {
	return r == "1-0" || r == "0-1" || r == "1/2-1/2" || r == "*"
}

func checkGame(g model.Game) error {
	if !validResult(g.Result) {
		return errors.New("the game result must be 1-0, 0-1, 1/2-1/2 or *")
	}
	if g.PlayerColor != "" && g.PlayerColor != "white" && g.PlayerColor != "black" {
		return errors.New("the player's colour must be white, black or empty")
	}
	if len(g.Moves) > maxPlies {
		return fmt.Errorf("the game is too long: at most %d half-moves", maxPlies)
	}
	for i, m := range g.Moves {
		if !uciPattern.MatchString(m) {
			return fmt.Errorf("half-move %d is not a valid move", i+1)
		}
	}
	for _, v := range []string{g.White, g.Black, g.Reason, g.PresetID} {
		if utf8.RuneCountInString(v) > maxTextRunes {
			return fmt.Errorf("names and notes can have at most %d characters", maxTextRunes)
		}
	}
	if len(g.StartFEN) > maxFENBytes {
		return errors.New("the start position is not valid")
	}
	if len(g.PGN) > maxPGNBytes {
		return errors.New("the PGN is too large")
	}
	if g.TimeControl.InitialMs < 0 || g.TimeControl.IncrementMs < 0 {
		return errors.New("the time control cannot be negative")
	}
	if g.PlayedAt != "" {
		if _, err := time.Parse(time.RFC3339, g.PlayedAt); err != nil {
			return errors.New("the game date is not valid")
		}
	}
	if r := g.Review; r != nil && (len(r.Moves) != len(g.Moves) || len(r.Positions) != len(g.Moves)+1) {
		return errors.New("the review does not match the moves of the game")
	}
	return nil
}

// fillSlices replaces nil slices, which would reach the frontend as null. It copies
// before changing anything the caller still holds.
func fillSlices(g *model.Game) {
	if g.Moves == nil {
		g.Moves = []string{}
	}
	if g.Review == nil {
		return
	}
	r := *g.Review
	r.Positions = append([]model.PositionEval{}, r.Positions...)
	for i := range r.Positions {
		if r.Positions[i].PV == nil {
			r.Positions[i].PV = []string{}
		}
	}
	if r.Moves == nil {
		r.Moves = []model.MoveReview{}
	}
	g.Review = &r
}

// readGame returns fs.ErrNotExist when there is no such file. A damaged file is set
// aside.
func (s *Service) readGame(id string) (model.Game, error) {
	path := s.gamePath(id)
	data, err := readFile(path)
	if err != nil {
		return model.Game{}, err
	}
	var g model.Game
	err = json.Unmarshal(data, &g)
	if err == nil && !validResult(g.Result) {
		err = errors.New("not a stored game")
	}
	if err != nil {
		_ = s.setAside(path, err) // logged there
		return model.Game{}, errors.New("this game's file is damaged; it was kept in the games folder as a .corrupt file")
	}
	g.ID = id
	fillSlices(&g)
	return g, nil
}

// loadGames reads the folder once; from then on the summaries are kept up to date in
// memory. The caller holds gamesMu.
func (s *Service) loadGames() error {
	if s.games != nil && !s.gamesLeft {
		return nil
	}
	files, err := os.ReadDir(s.gamesDir())
	if err != nil {
		s.log.Error("games folder could not be read", "error", err)
		return fmt.Errorf("could not read the games folder: %w", err)
	}
	games, left := s.games, false
	if games == nil {
		games = make(map[string]gameEntry, len(files))
	}
	ids := make(chan string)
	var mu sync.Mutex
	var wg sync.WaitGroup
	for range min(8, runtime.NumCPU()) {
		wg.Go(func() {
			for id := range ids {
				g, err := s.readGame(id)
				if err != nil {
					s.log.Warn("game skipped", "id", id, "error", err)
					// A damaged file has been set aside; one that is still here was only in use.
					if _, err := os.Lstat(s.gamePath(id)); err == nil {
						mu.Lock()
						left = true
						mu.Unlock()
					}
					continue
				}
				e := newEntry(g)
				mu.Lock()
				games[id] = e
				mu.Unlock()
			}
		})
	}
	for _, f := range files {
		id, ok := strings.CutSuffix(f.Name(), ".json")
		mu.Lock()
		_, have := games[id]
		mu.Unlock()
		if ok && validID(id) && !f.IsDir() && !have {
			ids <- id
		}
	}
	close(ids)
	wg.Wait()
	s.games, s.gamesLeft = games, left
	return nil
}

// ListGames returns the newest game first.
func (s *Service) ListGames() ([]model.GameSummary, error) {
	s.gamesMu.Lock()
	defer s.gamesMu.Unlock()
	if err := s.loadGames(); err != nil {
		return []model.GameSummary{}, err
	}
	entries := make([]gameEntry, 0, len(s.games))
	for _, e := range s.games {
		entries = append(entries, e)
	}
	slices.SortFunc(entries, func(a, b gameEntry) int {
		return cmp.Or(b.at.Compare(a.at), cmp.Compare(b.summary.ID, a.summary.ID))
	})
	list := make([]model.GameSummary, len(entries))
	for i, e := range entries {
		list[i] = e.summary
	}
	return list, nil
}

// GetGame returns a whole game.
func (s *Service) GetGame(id string) (model.Game, error) {
	if !validID(id) {
		return model.Game{}, errGameGone
	}
	s.gamesMu.Lock()
	defer s.gamesMu.Unlock()
	g, err := s.readGame(id)
	if err == nil {
		return g, nil
	}
	if _, serr := os.Lstat(s.gamePath(id)); errors.Is(serr, fs.ErrNotExist) {
		delete(s.games, id) // removed by hand, or just set aside
	}
	if errors.Is(err, fs.ErrNotExist) {
		return model.Game{}, errGameGone
	}
	return model.Game{}, err
}

// SaveGame creates a game (empty id) or replaces a stored one.
func (s *Service) SaveGame(g model.Game) (model.Game, error) {
	if g.ID != "" && !validID(g.ID) {
		return g, errGameGone
	}
	if err := checkGame(g); err != nil {
		return g, err
	}
	fillSlices(&g)
	s.gamesMu.Lock()
	defer s.gamesMu.Unlock()
	if err := s.loadGames(); err != nil {
		return g, err
	}
	stored, exists := s.games[g.ID]
	if g.ID != "" && !exists {
		return g, errGameGone
	}
	if g.PlayedAt == "" {
		g.PlayedAt = stored.summary.PlayedAt
	}
	if g.PlayedAt == "" {
		g.PlayedAt = time.Now().Format(time.RFC3339)
	}
	saved := g
	if saved.ID == "" {
		saved.ID = s.ids.next()
	}
	data, err := json.Marshal(saved)
	if err != nil {
		return g, fmt.Errorf("the game could not be saved: %w", err)
	}
	if len(data) > maxGameBytes {
		return g, errors.New("the game is too large to save")
	}
	if err := writeFile(s.gamePath(saved.ID), data); err != nil {
		s.log.Error("game could not be written", "id", saved.ID, "error", err)
		return g, fmt.Errorf("the game could not be saved: %w", err)
	}
	s.games[saved.ID] = newEntry(saved)
	return saved, nil
}

// KeepReview stores a review made in the background, unless the game has got one in the meantime:
// the player may have asked for a better one.
func (s *Service) KeepReview(id string, review *model.GameReview) error {
	if !validID(id) || review == nil {
		return errGameGone
	}
	s.gamesMu.Lock()
	defer s.gamesMu.Unlock()
	g, err := s.readGame(id)
	if errors.Is(err, fs.ErrNotExist) {
		return errGameGone
	}
	if err != nil || g.Review != nil {
		return err
	}
	g.Review = review
	if err := checkGame(g); err != nil {
		return err
	}
	fillSlices(&g)
	data, err := json.Marshal(g)
	if err == nil {
		err = writeFile(s.gamePath(id), data)
	}
	if err != nil {
		return fmt.Errorf("the review could not be saved: %w", err)
	}
	if s.games != nil {
		s.games[id] = newEntry(g)
	}
	return nil
}

// DeleteGame moves the file to games/trash, from where it can be put back by hand.
func (s *Service) DeleteGame(id string) error {
	if !validID(id) {
		return errGameGone
	}
	s.gamesMu.Lock()
	defer s.gamesMu.Unlock()
	path := s.gamePath(id)
	if _, err := os.Lstat(path); errors.Is(err, fs.ErrNotExist) {
		delete(s.games, id)
		return errGameGone
	}
	err := os.MkdirAll(s.trashDir(), 0o755)
	if err == nil {
		_, err = moveAside(path, filepath.Join(s.trashDir(), id+".json"))
	}
	if err != nil {
		s.log.Error("game could not be deleted", "id", id, "error", err)
		return fmt.Errorf("the game could not be deleted: %w", err)
	}
	delete(s.games, id)
	return nil
}
