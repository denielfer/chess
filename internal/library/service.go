// Package library stores presets, games, settings and puzzle progress on disk.
package library

import (
	"fmt"
	"log/slog"
	"os"
	"path/filepath"
	"sync"

	"chess/internal/model"
)

// Service is bound to the frontend: every exported method is callable from it. Each
// area has its own lock, so that a slow write in one never delays the others.
type Service struct {
	dir string
	log *slog.Logger
	ids idGenerator

	settingsMu   sync.RWMutex
	settings     model.Settings
	settingsFile jsonFile

	presetsMu   sync.Mutex
	custom      []model.Preset
	presetsFile jsonFile

	gamesMu sync.Mutex
	games   map[string]gameEntry // nil until the folder has been read
	// gamesLeft is set when a file was in use: it is tried again with the next list.
	gamesLeft bool

	puzzlesMu   sync.Mutex
	progress    progress
	solved      map[string]bool
	open        map[string]bool // shown by NextPuzzle and not rated yet
	puzzlesFile jsonFile

	assessmentsMu   sync.Mutex
	assessments     []model.Assessment // newest first
	assessmentsFile jsonFile
}

// NewService opens (creating if needed) the data folder.
func NewService(dir string, log *slog.Logger) (*Service, error) {
	if log == nil {
		log = slog.New(slog.DiscardHandler)
	}
	s := &Service{dir: dir, log: log, open: map[string]bool{}}
	if err := os.MkdirAll(s.trashDir(), 0o755); err != nil {
		return nil, fmt.Errorf("create data folder: %w", err)
	}
	s.removeStaleTemps(dir)
	s.removeStaleTemps(s.gamesDir())
	s.settingsFile.path = filepath.Join(dir, "settings.json")
	s.presetsFile.path = filepath.Join(dir, "presets.json")
	s.puzzlesFile.path = filepath.Join(dir, "puzzles.json")
	s.assessmentsFile.path = filepath.Join(dir, "assessments.json")
	s.loadSettings()
	s.loadPresets()
	s.loadProgress()
	s.loadAssessments()
	return s, nil
}
