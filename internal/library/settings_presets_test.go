package library

import (
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"testing"

	"chess/internal/model"
)

func TestSettingsDefaults(t *testing.T) {
	t.Parallel()
	want := model.Settings{PlayerName: "You", Threads: max(1, runtime.NumCPU()-2), HashMB: 1024, Sound: true, Volume: 80,
		BoardTheme: "brown", ShowCoordinates: true, ShowLegalMoves: true, Premoves: true}
	if got := open(t, tempDir(t)).GetSettings(); got != want {
		t.Errorf("got %+v, want %+v", got, want)
	}
}

func TestSettingsMissingFieldsKeepDefaults(t *testing.T) {
	t.Parallel()
	dir := tempDir(t)
	write(t, filepath.Join(dir, "settings.json"), `{"playerName":"Ann","sound":false,"hashMb":1}`)
	want := defaultSettings()
	want.PlayerName, want.Sound, want.HashMB = "Ann", false, minHashMB
	if got := open(t, dir).GetSettings(); got != want {
		t.Errorf("got %+v, want %+v", got, want)
	}
}

func TestSaveSettings(t *testing.T) {
	t.Parallel()
	cpus := runtime.NumCPU()
	tests := []struct {
		name     string
		in, want model.Settings
	}{
		{"valid", model.Settings{PlayerName: "Ann", Threads: 1, HashMB: 256, BoardTheme: "blue", AutoQueen: true, Volume: 35},
			model.Settings{PlayerName: "Ann", Threads: 1, HashMB: 256, BoardTheme: "blue", AutoQueen: true, Volume: 35}},
		{"low", model.Settings{PlayerName: "  ", Threads: -3, HashMB: 0, BoardTheme: "pink", Volume: -1},
			model.Settings{PlayerName: "You", Threads: 1, HashMB: 16, BoardTheme: "brown"}},
		{"high", model.Settings{PlayerName: " " + strings.Repeat("é", 50), Threads: 100000, HashMB: 1 << 30, BoardTheme: "green", Volume: 101},
			model.Settings{PlayerName: strings.Repeat("é", 40), Threads: cpus, HashMB: 16384, BoardTheme: "green", Volume: 100}},
		{"name on one line", model.Settings{PlayerName: "\tAnn\nLee\n", Threads: 1, HashMB: 16, BoardTheme: "brown"},
			model.Settings{PlayerName: "Ann Lee", Threads: 1, HashMB: 16, BoardTheme: "brown"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			dir := tempDir(t)
			s := open(t, dir)
			got, err := s.SaveSettings(tt.in)
			if err != nil || got != tt.want {
				t.Errorf("got %+v, %v; want %+v", got, err, tt.want)
			}
			if s.GetSettings() != tt.want || open(t, dir).GetSettings() != tt.want {
				t.Error("stored settings differ from the returned ones")
			}
			noTemps(t, dir)
		})
	}
}

func TestBuiltInPresets(t *testing.T) {
	t.Parallel()
	s := open(t, tempDir(t))
	var ids []string
	lastElo := 0
	for _, p := range s.ListPresets() {
		ids = append(ids, p.ID)
		if !p.BuiltIn || p.Description == "" {
			t.Errorf("%s: %+v", p.ID, p)
		}
		checked, err := checkPreset(p)
		checked.BuiltIn = true
		if err != nil || checked != p {
			t.Errorf("%s does not pass its own validation: %v", p.ID, err)
		}
		if p.Limit == (model.Limit{}) {
			t.Errorf("%s has no limit", p.ID)
		}
		if p.Strength.Mode == "elo" {
			if p.Strength.Elo <= lastElo {
				t.Errorf("%s is out of order", p.ID)
			}
			lastElo = p.Strength.Elo
		}
		if _, err := s.SavePreset(p); err == nil {
			t.Errorf("%s could be changed", p.ID)
		}
		if err := s.DeletePreset(p.ID); err == nil {
			t.Errorf("%s could be deleted", p.ID)
		}
	}
	// These ids are stored in saved games.
	want := []string{"beginner", "novice", "casual", "club-1400", "club-1700", "expert-2000", "master-2300",
		"grandmaster-2700", "elite-3100", "stockfish-full"}
	if !slices.Equal(ids, want) {
		t.Errorf("ids = %v", ids)
	}
}

func TestCustomPresets(t *testing.T) {
	t.Parallel()
	dir := tempDir(t)
	s := open(t, dir)
	var saved []model.Preset
	for _, name := range []string{"Zed", "Amy", " Bob "} {
		p, err := s.SavePreset(model.Preset{Name: name, BuiltIn: true, Strength: model.Strength{Mode: "elo", Elo: 1500, Skill: 99}})
		if err != nil {
			t.Fatal(err)
		}
		if !validID(p.ID) || p.BuiltIn || p.Name != strings.TrimSpace(name) || p.Strength.Skill != 0 {
			t.Errorf("saved %+v", p)
		}
		saved = append(saved, p)
	}
	saved[0].Name = "Zoe"
	if _, err := s.SavePreset(saved[0]); err != nil {
		t.Fatal(err)
	}
	if err := s.DeletePreset(saved[1].ID); err != nil {
		t.Fatal(err)
	}
	want := []model.Preset{saved[0], saved[2]}
	for _, v := range []*Service{s, open(t, dir)} {
		if got := v.ListPresets()[len(builtIns()):]; !slices.Equal(got, want) {
			t.Errorf("got %+v, want %+v", got, want)
		}
	}
	if err := s.DeletePreset(saved[1].ID); err == nil {
		t.Error("deleted twice")
	}
	for _, id := range []string{"", "nope", `..\settings`} {
		if err := s.DeletePreset(id); err == nil {
			t.Errorf("deleted %q", id)
		}
	}
	if _, err := s.SavePreset(saved[1]); err == nil {
		t.Error("changed a deleted preset")
	}
}

func TestPresetValidation(t *testing.T) {
	t.Parallel()
	s := open(t, tempDir(t))
	base := model.Preset{Name: "P", Strength: model.Strength{Mode: "full"}}
	tests := []struct {
		name string
		edit func(*model.Preset)
		ok   bool
	}{
		{"plain", func(p *model.Preset) {}, true},
		{"no name", func(p *model.Preset) { p.Name = " \t" }, false},
		{"40 runes", func(p *model.Preset) { p.Name = strings.Repeat("é", 40) }, true},
		{"41 runes", func(p *model.Preset) { p.Name = strings.Repeat("é", 41) }, false},
		{"long description", func(p *model.Preset) { p.Description = strings.Repeat("a", 301) }, false},
		{"no mode", func(p *model.Preset) { p.Strength.Mode = "" }, false},
		{"elo 1319", func(p *model.Preset) { p.Strength = model.Strength{Mode: "elo", Elo: 1319} }, false},
		{"elo 1320", func(p *model.Preset) { p.Strength = model.Strength{Mode: "elo", Elo: 1320} }, true},
		{"elo 3190", func(p *model.Preset) { p.Strength = model.Strength{Mode: "elo", Elo: 3190} }, true},
		{"elo 3191", func(p *model.Preset) { p.Strength = model.Strength{Mode: "elo", Elo: 3191} }, false},
		{"skill -1", func(p *model.Preset) { p.Strength = model.Strength{Mode: "skill", Skill: -1} }, false},
		{"skill 20", func(p *model.Preset) { p.Strength = model.Strength{Mode: "skill", Skill: 20, BlunderPct: 100} }, true},
		{"skill 21", func(p *model.Preset) { p.Strength = model.Strength{Mode: "skill", Skill: 21} }, false},
		{"blunder -1", func(p *model.Preset) { p.Strength.BlunderPct = -1 }, false},
		{"blunder 101", func(p *model.Preset) { p.Strength.BlunderPct = 101 }, false},
		{"limits", func(p *model.Preset) { p.Limit = model.Limit{MoveTimeMs: 600000, Depth: 60, Nodes: 1 << 40} }, true},
		{"time", func(p *model.Preset) { p.Limit.MoveTimeMs = 600001 }, false},
		{"negative time", func(p *model.Preset) { p.Limit.MoveTimeMs = -1 }, false},
		{"depth", func(p *model.Preset) { p.Limit.Depth = 61 }, false},
		{"nodes", func(p *model.Preset) { p.Limit.Nodes = -1 }, false},
	}
	for _, tt := range tests {
		p := base
		tt.edit(&p)
		if _, err := s.SavePreset(p); (err == nil) != tt.ok {
			t.Errorf("%s: err = %v, want ok = %v", tt.name, err, tt.ok)
		}
	}
}

func TestDamagedPresetEntryDoesNotHideOthers(t *testing.T) {
	t.Parallel()
	dir := tempDir(t)
	path := filepath.Join(dir, "presets.json")
	good := `{"id":"20260101-000000000-abcdef","name":"Good","strength":{"mode":"full"}}`
	content := `[{"id":"beginner","name":"Fake","strength":{"mode":"full"}},` + good + `,` + good + `,{"name":""}]`
	write(t, path, content)
	for range 2 { // the second time the file has been cleaned
		got := open(t, dir).ListPresets()[len(builtIns()):]
		if len(got) != 1 || got[0].Name != "Good" {
			t.Errorf("custom presets = %+v", got)
		}
		if aside(t, path) != content {
			t.Error("the original was not kept")
		}
	}
}
