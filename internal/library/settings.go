package library

import (
	"runtime"
	"strings"

	"chess/internal/model"
)

const (
	maxNameRunes = 40
	minHashMB    = 16
	maxHashMB    = 16384
)

func defaultSettings() model.Settings {
	return model.Settings{
		PlayerName:      "You",
		Threads:         max(1, runtime.NumCPU()-2),
		HashMB:          1024,
		Sound:           true,
		Volume:          80,
		BoardTheme:      "brown",
		ShowCoordinates: true,
		ShowLegalMoves:  true,
		Premoves:        true,
		AutoQueen:       false,
	}
}

func normalizeSettings(v model.Settings) model.Settings {
	v.PlayerName = cleanText(v.PlayerName)
	if r := []rune(v.PlayerName); len(r) > maxNameRunes {
		v.PlayerName = strings.TrimSpace(string(r[:maxNameRunes]))
	}
	if v.PlayerName == "" {
		v.PlayerName = "You"
	}
	v.Threads = min(max(v.Threads, 1), runtime.NumCPU())
	v.HashMB = min(max(v.HashMB, minHashMB), maxHashMB)
	v.Volume = min(max(v.Volume, 0), 100)
	switch v.BoardTheme {
	case "brown", "blue", "green":
	default:
		v.BoardTheme = "brown"
	}
	return v
}

func (s *Service) loadSettings() {
	v := defaultSettings() // fields missing from the file keep their default
	if !s.load(&s.settingsFile, &v) {
		v = defaultSettings()
	}
	s.settings = normalizeSettings(v)
}

// GetSettings is served from memory: the engine asks often.
func (s *Service) GetSettings() model.Settings {
	s.settingsMu.RLock()
	defer s.settingsMu.RUnlock()
	return s.settings
}

// SaveSettings brings the values into range and returns what was stored.
func (s *Service) SaveSettings(v model.Settings) (model.Settings, error) {
	v = normalizeSettings(v)
	s.settingsMu.Lock()
	defer s.settingsMu.Unlock()
	if err := s.save(&s.settingsFile, v); err != nil {
		return s.settings, err
	}
	s.settings = v
	return v, nil
}
