package library

import (
	"encoding/json"
	"fmt"
	"math"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"

	"chess/internal/model"
)

func sampleGame() model.Game {
	return model.Game{White: "You", Black: "Novice", PlayerColor: "white", PresetID: "novice", Result: "1-0",
		Reason: "checkmate", Moves: []string{"e2e4", "e7e5", "a7a8q"}, PGN: "1. e4 e5",
		TimeControl: model.TimeControl{InitialMs: 300000, IncrementMs: 2000}}
}

func sampleReview(plies int) *model.GameReview {
	return &model.GameReview{Positions: make([]model.PositionEval, plies+1), Moves: make([]model.MoveReview, plies)}
}

func listIDs(t *testing.T, s *Service) []string {
	t.Helper()
	list, err := s.ListGames()
	if err != nil {
		t.Fatal(err)
	}
	ids := []string{}
	for _, g := range list {
		ids = append(ids, g.ID)
	}
	return ids
}

func TestSaveAndUpdateGame(t *testing.T) {
	t.Parallel()
	dir := tempDir(t)
	s := open(t, dir)
	g, err := s.SaveGame(sampleGame())
	if err != nil {
		t.Fatal(err)
	}
	if !validID(g.ID) {
		t.Errorf("id = %q", g.ID)
	}
	if at, err := time.Parse(time.RFC3339, g.PlayedAt); err != nil || time.Since(at) > time.Minute {
		t.Errorf("playedAt = %q", g.PlayedAt)
	}
	playedAt := g.PlayedAt
	g.Review, g.PlayedAt = sampleReview(3), ""
	g, err = s.SaveGame(g)
	if err != nil {
		t.Fatal(err)
	}
	if g.PlayedAt != playedAt {
		t.Error("an update changed the game's date")
	}
	want := []model.GameSummary{{ID: g.ID, White: "You", Black: "Novice", PlayerColor: "white", Result: "1-0",
		Reason: "checkmate", PlayedAt: playedAt, PresetID: "novice", MoveCount: 3, Reviewed: true}}
	for _, v := range []*Service{s, open(t, dir)} {
		if got, err := v.GetGame(g.ID); err != nil || !reflect.DeepEqual(got, g) {
			t.Errorf("got %+v, %v; want %+v", got, err, g)
		}
		if got, err := v.ListGames(); err != nil || !reflect.DeepEqual(got, want) {
			t.Errorf("list = %+v, %v", got, err)
		}
	}
	noTemps(t, dir)
}

func TestSlicesAreNeverNull(t *testing.T) {
	t.Parallel()
	dir := tempDir(t)
	const id = "20260101-000000000-abcdef"
	write(t, filepath.Join(dir, "games", id+".json"), `{"result":"*","review":{"positions":[{}]}}`)
	s := open(t, dir)
	stored, err := s.GetGame(id)
	if err != nil {
		t.Fatal(err)
	}
	saved, err := s.SaveGame(model.Game{Result: "*", Review: sampleReview(0)})
	if err != nil {
		t.Fatal(err)
	}
	list, _ := open(t, tempDir(t)).ListGames()
	puzzle, err := s.NextPuzzle(model.PuzzleFilter{})
	if err != nil {
		t.Fatal(err)
	}
	for _, v := range []any{stored, saved, list, puzzle, s.ListPresets(), s.PuzzleThemes()} {
		data, _ := json.Marshal(v)
		if strings.Contains(string(data), "null") {
			t.Errorf("null in %s", data)
		}
	}
}

func TestGameValidation(t *testing.T) {
	t.Parallel()
	s := open(t, tempDir(t))
	tests := []struct {
		name string
		edit func(*model.Game)
		ok   bool
	}{
		{"plain", func(g *model.Game) {}, true},
		{"unfinished", func(g *model.Game) { g.Result = "*"; g.Moves = nil }, true},
		{"javascript date", func(g *model.Game) { g.PlayedAt = "2026-01-02T03:04:05.678Z" }, true},
		{"review", func(g *model.Game) { g.Review = sampleReview(3) }, true},
		{"result", func(g *model.Game) { g.Result = "" }, false},
		{"colour", func(g *model.Game) { g.PlayerColor = "red" }, false},
		{"san move", func(g *model.Game) { g.Moves = []string{"e4"} }, false},
		{"off the board", func(g *model.Game) { g.Moves = []string{"e2e9"} }, false},
		{"king promotion", func(g *model.Game) { g.Moves = []string{"a7a8k"} }, false},
		{"trailing newline", func(g *model.Game) { g.Moves = []string{"e2e4\n"} }, false},
		{"too long", func(g *model.Game) { g.Moves = strings.Fields(strings.Repeat("e2e4 ", maxPlies+1)) }, false},
		{"long name", func(g *model.Game) { g.White = strings.Repeat("a", maxTextRunes+1) }, false},
		{"long fen", func(g *model.Game) { g.StartFEN = strings.Repeat("8", maxFENBytes+1) }, false},
		{"huge pgn", func(g *model.Game) { g.PGN = strings.Repeat("a", maxPGNBytes+1) }, false},
		{"date", func(g *model.Game) { g.PlayedAt = "yesterday" }, false},
		{"clock", func(g *model.Game) { g.TimeControl.InitialMs = -1 }, false},
		{"other game's review", func(g *model.Game) { g.Review = sampleReview(2) }, false},
		{"not a number", func(g *model.Game) { g.Review = sampleReview(3); g.Review.WhiteAccuracy = math.NaN() }, false},
	}
	stored := 0
	for _, tt := range tests {
		g := sampleGame()
		tt.edit(&g)
		if _, err := s.SaveGame(g); (err == nil) != tt.ok {
			t.Errorf("%s: err = %v, want ok = %v", tt.name, err, tt.ok)
		}
		if tt.ok {
			stored++
		}
	}
	if n := len(listIDs(t, s)); n != stored {
		t.Errorf("%d games stored, want %d", n, stored)
	}
}

func TestBadGameIDs(t *testing.T) {
	t.Parallel()
	dir := tempDir(t)
	s := open(t, dir)
	outside := filepath.Join(dir, "secret.json")
	write(t, outside, `{"result":"*"}`)
	for _, id := range []string{"../secret", `..\secret`, "secret", "..", ".", "trash", outside, "CON", "a\x00b",
		"20260101-000000000-abcdef/../../secret", "20260101-000000000-abcdef\n", "20260101-000000000-ABCDEF",
		"20260101-000000000-abcdef", " ", strings.Repeat("a", 5000)} {
		if _, err := s.GetGame(id); err == nil {
			t.Errorf("read %q", id)
		}
		if err := s.DeleteGame(id); err == nil {
			t.Errorf("deleted %q", id)
		}
		g := sampleGame()
		g.ID = id
		if _, err := s.SaveGame(g); err == nil {
			t.Errorf("saved %q", id)
		}
	}
	if err := s.DeleteGame(""); err == nil {
		t.Error("deleted an empty id")
	}
	if data, _ := os.ReadFile(outside); string(data) != `{"result":"*"}` {
		t.Errorf("a file outside the games folder now holds %q", data)
	}
	if ids := listIDs(t, s); len(ids) != 0 {
		t.Errorf("games = %v", ids)
	}
}

func TestListGamesNewestFirst(t *testing.T) {
	t.Parallel()
	dir := tempDir(t)
	s := open(t, dir)
	ids := map[string]string{}
	for _, at := range []string{"2026-03-01T10:00:00Z", "2026-03-01T12:00:00+05:00", "2020-01-01T00:00:00Z", "2026-03-01T09:00:00Z"} {
		g := sampleGame()
		g.PlayedAt = at
		g, err := s.SaveGame(g)
		if err != nil {
			t.Fatal(err)
		}
		ids[at] = g.ID
	}
	want := []string{ids["2026-03-01T10:00:00Z"], ids["2026-03-01T09:00:00Z"], ids["2026-03-01T12:00:00+05:00"], ids["2020-01-01T00:00:00Z"]}
	for _, v := range []*Service{s, open(t, dir)} {
		if got := listIDs(t, v); !reflect.DeepEqual(got, want) {
			t.Errorf("got %v, want %v", got, want)
		}
	}
}

func TestDeleteGameMovesToTrash(t *testing.T) {
	t.Parallel()
	dir := tempDir(t)
	s := open(t, dir)
	g, err := s.SaveGame(sampleGame())
	if err != nil {
		t.Fatal(err)
	}
	if err := s.DeleteGame(g.ID); err != nil {
		t.Fatal(err)
	}
	data, err := os.ReadFile(filepath.Join(dir, "games", "trash", g.ID+".json"))
	if err != nil || !json.Valid(data) {
		t.Errorf("trash: %v", err)
	}
	for _, v := range []*Service{s, open(t, dir)} {
		if ids := listIDs(t, v); len(ids) != 0 {
			t.Errorf("still listed: %v", ids)
		}
		if _, err := v.GetGame(g.ID); err == nil {
			t.Error("still readable")
		}
		if err := v.DeleteGame(g.ID); err == nil {
			t.Error("deleted twice")
		}
		if _, err := v.SaveGame(g); err == nil {
			t.Error("a deleted game came back")
		}
	}
}

func TestBadGameFileDoesNotHideOthers(t *testing.T) {
	t.Parallel()
	dir := tempDir(t)
	good, err := open(t, dir).SaveGame(sampleGame())
	if err != nil {
		t.Fatal(err)
	}
	games := filepath.Join(dir, "games")
	bad := map[string]string{
		"20260101-000000000-aaaaaa": "{\"result\":",
		"20260101-000000000-bbbbbb": "",
		"20260101-000000000-cccccc": "[]",
		"20260101-000000000-dddddd": "null",
	}
	for id, content := range bad {
		write(t, filepath.Join(games, id+".json"), content)
	}
	write(t, filepath.Join(games, "notes.json"), "mine")
	s := open(t, dir)
	if ids := listIDs(t, s); len(ids) != 1 || ids[0] != good.ID {
		t.Errorf("games = %v", ids)
	}
	for id, content := range bad {
		if got := aside(t, filepath.Join(games, id+".json")); got != content {
			t.Errorf("%s kept %q", id, got)
		}
	}
	if data, _ := os.ReadFile(filepath.Join(games, "notes.json")); string(data) != "mine" {
		t.Error("a file that is not ours was touched")
	}

	// Damaged while the app is running.
	write(t, filepath.Join(games, good.ID+".json"), "{")
	if _, err := s.GetGame(good.ID); err == nil {
		t.Error("read a damaged game")
	}
	if ids := listIDs(t, s); len(ids) != 0 {
		t.Errorf("damaged game still listed: %v", ids)
	}
	aside(t, filepath.Join(games, good.ID+".json"))
}

func TestThousandsOfGames(t *testing.T) {
	t.Parallel()
	dir := tempDir(t)
	g := sampleGame()
	g.Moves = strings.Fields(strings.Repeat("e2e4 ", 80))
	g.PlayedAt = "2026-01-01T00:00:00Z"
	data, _ := json.Marshal(g)
	const n = 3000
	for i := range n {
		write(t, filepath.Join(dir, "games", fmt.Sprintf("20260101-%09d-abcdef.json", i)), string(data))
	}
	s := open(t, dir)
	start := time.Now()
	if got := len(listIDs(t, s)); got != n {
		t.Fatalf("%d games, want %d", got, n)
	}
	first := time.Since(start)
	start = time.Now()
	for range 10 {
		listIDs(t, s)
	}
	again := time.Since(start) / 10
	t.Logf("first list %v, later ones %v", first, again)
	if again > 200*time.Millisecond {
		t.Errorf("listing from memory took %v", again)
	}
}

func TestSummaryTellsOpponentAndAccuracy(t *testing.T) {
	g := model.Game{
		Result: "1-0", PresetID: "casual", Moves: []string{"e2e4", "e7e5"},
		Review: &model.GameReview{
			Positions: make([]model.PositionEval, 3), Moves: make([]model.MoveReview, 2), WhiteAccuracy: 91.5, BlackAccuracy: 74,
		},
	}
	if s := newEntry(g).summary; s.PresetID != "casual" || !s.Reviewed || s.WhiteAccuracy != 91.5 || s.BlackAccuracy != 74 {
		t.Errorf("summary = %+v", s)
	}
	// A side that has not moved has none, whatever the review says.
	g.Moves = g.Moves[:1]
	if s := newEntry(g).summary; s.WhiteAccuracy != 91.5 || s.BlackAccuracy != -1 {
		t.Errorf("after White's only move: %v / %v", s.WhiteAccuracy, s.BlackAccuracy)
	}
	g.StartFEN = "4k3/8/8/8/8/8/8/4K2R b - - 0 1"
	if s := newEntry(g).summary; s.WhiteAccuracy != -1 || s.BlackAccuracy != 74 {
		t.Errorf("after Black's only move: %v / %v", s.WhiteAccuracy, s.BlackAccuracy)
	}
	g.Review = nil
	if s := newEntry(g).summary; s.Reviewed || s.WhiteAccuracy != 0 {
		t.Errorf("summary without a review = %+v", s)
	}
}

func TestSaveAfterTheFolderWentAway(t *testing.T) {
	t.Parallel()
	dir := tempDir(t)
	s := open(t, dir)
	if _, err := s.SaveGame(sampleGame()); err != nil {
		t.Fatal(err)
	}
	if err := os.RemoveAll(dir); err != nil {
		t.Fatal(err)
	}
	g, err := s.SaveGame(sampleGame())
	if err != nil {
		t.Fatal(err)
	}
	if _, err := open(t, dir).GetGame(g.ID); err != nil {
		t.Errorf("the game is not there after a restart: %v", err)
	}
}

// A review made in the background must not replace the one the player asked for.
func TestKeepReview(t *testing.T) {
	s, err := NewService(t.TempDir(), nil)
	if err != nil {
		t.Fatal(err)
	}
	review := func(depth int) *model.GameReview {
		return &model.GameReview{
			Positions: []model.PositionEval{{Depth: depth}, {Depth: depth}},
			Moves:     []model.MoveReview{{Move: "e2e4"}},
		}
	}
	g, err := s.SaveGame(model.Game{Result: "*", Moves: []string{"e2e4"}})
	if err != nil {
		t.Fatal(err)
	}
	if err := s.KeepReview(g.ID, review(12)); err != nil {
		t.Fatal(err)
	}
	if list, _ := s.ListGames(); !list[0].Reviewed {
		t.Error("the list does not know of the review")
	}
	if err := s.KeepReview(g.ID, review(5)); err != nil {
		t.Fatal(err)
	}
	if got, _ := s.GetGame(g.ID); got.Review == nil || got.Review.Positions[0].Depth != 12 {
		t.Errorf("the first review was replaced: %+v", got.Review)
	}
	if err := s.KeepReview(g.ID, nil); err == nil {
		t.Error("nothing was stored as a review")
	}
	if err := s.DeleteGame(g.ID); err != nil {
		t.Fatal(err)
	}
	if err := s.KeepReview(g.ID, review(12)); err == nil {
		t.Error("a deleted game came back")
	}
}
