package library

import (
	"bytes"
	"log/slog"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"chess/internal/model"
)

func open(t *testing.T, dir string) *Service {
	t.Helper()
	s, err := NewService(dir, slog.New(slog.DiscardHandler))
	if err != nil {
		t.Fatal(err)
	}
	return s
}

// tempDir is t.TempDir with a patient cleanup: when an antivirus still holds a file just
// deleted, Windows says "directory not empty", which t.TempDir reports as a failure.
func tempDir(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	t.Cleanup(func() {
		var err error
		for range 100 {
			if err = os.RemoveAll(dir); err == nil {
				return
			}
			time.Sleep(20 * time.Millisecond)
		}
		t.Errorf("clean up: %v", err)
	})
	return dir
}

func write(t *testing.T, path, content string) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
		t.Fatal(err)
	}
}

// aside returns the content of the only file set aside for path.
func aside(t *testing.T, path string) string {
	t.Helper()
	found, _ := filepath.Glob(path + ".corrupt-*")
	if len(found) != 1 {
		t.Fatalf("files set aside for %s: %v, want 1", filepath.Base(path), found)
	}
	data, err := os.ReadFile(found[0])
	if err != nil {
		t.Fatal(err)
	}
	return string(data)
}

func noTemps(t *testing.T, dir string) {
	t.Helper()
	for _, d := range []string{dir, filepath.Join(dir, "games")} {
		if left, _ := filepath.Glob(filepath.Join(d, tempPrefix+"*")); len(left) > 0 {
			t.Errorf("temp files left: %v", left)
		}
	}
}

func TestIDs(t *testing.T) {
	t.Parallel()
	var g idGenerator
	ids := make([]string, 2000)
	for i := range ids {
		ids[i] = g.next()
		if !validID(ids[i]) {
			t.Fatalf("generated id %q does not match the pattern", ids[i])
		}
	}
	if !slices.IsSorted(ids) {
		t.Error("ids are not in creation order")
	}
	if len(slices.Compact(ids)) != 2000 {
		t.Error("ids repeat")
	}
}

func TestCorruptFilesAreKeptAside(t *testing.T) {
	t.Parallel()
	for _, content := range []string{"", "{\"playerName\": \"A", "\x00\x00\x00", "42", `"text"`} {
		dir := tempDir(t)
		names := []string{"settings.json", "presets.json", "puzzles.json"}
		for _, n := range names {
			write(t, filepath.Join(dir, n), content)
		}
		s := open(t, dir)
		if s.GetSettings() != defaultSettings() {
			t.Errorf("%q: settings = %+v", content, s.GetSettings())
		}
		if n := len(s.ListPresets()); n != len(builtIns()) {
			t.Errorf("%q: %d presets", content, n)
		}
		if s.PuzzleStats() != (model.PuzzleStats{Rating: startRating}) {
			t.Errorf("%q: stats = %+v", content, s.PuzzleStats())
		}
		for _, n := range names {
			if got := aside(t, filepath.Join(dir, n)); got != content {
				t.Errorf("%s kept %q, want %q", n, got, content)
			}
		}
		if _, err := s.SaveSettings(defaultSettings()); err != nil {
			t.Errorf("save after corruption: %v", err)
		}
	}
}

func TestHalfDecodedFileFallsBackToDefaults(t *testing.T) {
	t.Parallel()
	dir := tempDir(t)
	write(t, filepath.Join(dir, "settings.json"), `{"playerName":"Ann","sound":false,"threads":"many"}`)
	write(t, filepath.Join(dir, "puzzles.json"), `{"stats":{"rating":2000},"recent":5}`)
	s := open(t, dir)
	if s.GetSettings() != defaultSettings() {
		t.Errorf("settings = %+v", s.GetSettings())
	}
	if s.PuzzleStats().Rating != startRating {
		t.Errorf("stats = %+v", s.PuzzleStats())
	}
}

// A file that cannot be read (here: a folder in its place) must not be overwritten.
func TestUnreadableFileBlocksSaving(t *testing.T) {
	t.Parallel()
	dir := tempDir(t)
	write(t, filepath.Join(dir, "settings.json", "inner"), "x")
	s := open(t, dir)
	if s.GetSettings() != defaultSettings() {
		t.Errorf("settings = %+v", s.GetSettings())
	}
	if _, err := s.SaveSettings(defaultSettings()); err == nil {
		t.Error("save over an unreadable file succeeded")
	}
	if _, err := os.Stat(filepath.Join(dir, "settings.json", "inner")); err != nil {
		t.Error(err)
	}
}

func TestCorruptionIsLogged(t *testing.T) {
	t.Parallel()
	dir := tempDir(t)
	write(t, filepath.Join(dir, "settings.json"), "{")
	var buf bytes.Buffer
	if _, err := NewService(dir, slog.New(slog.NewTextHandler(&buf, nil))); err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(buf.String(), "settings.json") {
		t.Errorf("log: %q", buf.String())
	}
}

func TestMoveAsideNeverOverwrites(t *testing.T) {
	t.Parallel()
	dir := tempDir(t)
	dst := filepath.Join(dir, "dst")
	for i, want := range []string{"dst", "dst-2", "dst-3"} {
		src := filepath.Join(dir, "src")
		write(t, src, string(rune('a'+i)))
		got, err := moveAside(src, dst)
		if err != nil || filepath.Base(got) != want {
			t.Fatalf("move %d: %s, %v", i, got, err)
		}
	}
	if data, _ := os.ReadFile(dst); string(data) != "a" {
		t.Errorf("first file now holds %q", data)
	}
}

func TestStaleTempsAreRemoved(t *testing.T) {
	t.Parallel()
	dir := tempDir(t)
	old, recent := filepath.Join(dir, tempPrefix+"1"), filepath.Join(dir, "games", tempPrefix+"2")
	write(t, old, "x")
	write(t, recent, "x")
	past := time.Now().Add(-2 * time.Hour)
	if err := os.Chtimes(old, past, past); err != nil {
		t.Fatal(err)
	}
	open(t, dir)
	if _, err := os.Stat(old); err == nil {
		t.Error("old temp file is still there")
	}
	if _, err := os.Stat(recent); err != nil {
		t.Error("a recent temp file, maybe in use, was removed")
	}
}

func TestNewServiceFailsWithoutAFolder(t *testing.T) {
	t.Parallel()
	file := filepath.Join(tempDir(t), "file")
	write(t, file, "x")
	if _, err := NewService(file, nil); err == nil {
		t.Error("a file was accepted as data folder")
	}
}

func TestConcurrentUse(t *testing.T) {
	t.Parallel()
	dir := tempDir(t)
	s := open(t, dir)
	const workers = 8
	var wg sync.WaitGroup
	for w := range workers {
		wg.Go(func() {
			for i := range 5 {
				v := s.GetSettings()
				v.HashMB = 64 * (w + 1)
				if _, err := s.SaveSettings(v); err != nil {
					t.Error(err)
				}
				if _, err := s.SavePreset(model.Preset{Name: "P", Strength: model.Strength{Mode: "full"}}); err != nil {
					t.Error(err)
				}
				g, err := s.SaveGame(model.Game{Result: "*", Moves: []string{"e2e4"}})
				if err != nil {
					t.Error(err)
				}
				if _, err := s.GetGame(g.ID); err != nil {
					t.Error(err)
				}
				if _, err := s.ListGames(); err != nil {
					t.Error(err)
				}
				if i == 0 {
					if err := s.DeleteGame(g.ID); err != nil {
						t.Error(err)
					}
				}
				p, err := s.NextPuzzle(model.PuzzleFilter{})
				if err != nil {
					t.Error(err)
				}
				if _, err := s.RecordPuzzle(p.ID, i%2 == 0); err != nil {
					t.Error(err)
				}
				s.PuzzleStats()
				s.ListPresets()
			}
		})
	}
	wg.Wait()

	for name, v := range map[string]*Service{"same": s, "reopened": open(t, dir)} {
		if n := len(v.ListPresets()) - len(builtIns()); n != workers*5 {
			t.Errorf("%s: %d custom presets, want %d", name, n, workers*5)
		}
		if games, _ := v.ListGames(); len(games) != workers*4 {
			t.Errorf("%s: %d games, want %d", name, len(games), workers*4)
		}
		if st := v.PuzzleStats(); st.Solved+st.Failed != workers*5 {
			t.Errorf("%s: stats %+v, want %d results", name, st, workers*5)
		}
		if v.GetSettings() != s.GetSettings() {
			t.Errorf("%s: settings differ", name)
		}
	}
	noTemps(t, dir)
}
