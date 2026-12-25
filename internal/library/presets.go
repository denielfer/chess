package library

import (
	"errors"
	"fmt"
	"slices"
	"unicode/utf8"

	"chess/internal/model"
)

const (
	minElo              = 1320
	maxElo              = 3190
	maxSkill            = 20
	maxMoveTimeMs       = 600000
	maxDepth            = 60
	maxDescriptionRunes = 300
)

// builtIns go from weakest to strongest. Ids are stored in saved games: never change them.
func builtIns() []model.Preset {
	skill := func(level, blunder int) model.Strength {
		return model.Strength{Mode: "skill", Skill: level, BlunderPct: blunder}
	}
	elo := func(v int) model.Strength { return model.Strength{Mode: "elo", Elo: v} }
	depth := func(v int) model.Limit { return model.Limit{Depth: v} }
	ms := func(v int) model.Limit { return model.Limit{MoveTimeMs: v} }
	return []model.Preset{
		{ID: "beginner", Name: "Beginner", Strength: skill(0, 45), Limit: depth(1),
			Description: "Still learning. Often gives pieces away."},
		{ID: "novice", Name: "Novice", Strength: skill(1, 25), Limit: depth(3),
			Description: "Knows the basics but blunders regularly."},
		{ID: "casual", Name: "Casual", Strength: skill(3, 12), Limit: depth(5),
			Description: "Plays sensible moves, with a slip now and then."},
		{ID: "club-1400", Name: "Club 1400", Strength: elo(1400), Limit: ms(300),
			Description: "Stockfish limited to about 1400 Elo."},
		{ID: "club-1700", Name: "Club 1700", Strength: elo(1700), Limit: ms(400),
			Description: "Stockfish limited to about 1700 Elo. Punishes simple mistakes."},
		{ID: "expert-2000", Name: "Expert 2000", Strength: elo(2000), Limit: ms(500),
			Description: "Stockfish limited to about 2000 Elo. Solid, with few easy chances."},
		{ID: "master-2300", Name: "Master 2300", Strength: elo(2300), Limit: ms(700),
			Description: "Stockfish limited to about 2300 Elo. Strong in every phase."},
		{ID: "grandmaster-2700", Name: "Grandmaster 2700", Strength: elo(2700), Limit: ms(1000),
			Description: "Stockfish limited to about 2700 Elo."},
		{ID: "elite-3100", Name: "Elite 3100", Strength: elo(3100), Limit: ms(1000),
			Description: "Stockfish limited to about 3100 Elo, beyond any human player."},
		{ID: "stockfish-full", Name: "Stockfish full", Strength: model.Strength{Mode: "full"}, Limit: ms(1000),
			Description: "No limits, one second per move."},
	}
}

func isBuiltIn(id string) bool {
	return slices.ContainsFunc(builtIns(), func(p model.Preset) bool { return p.ID == id })
}

// checkPreset returns the preset as it should be stored. Strength fields the mode does
// not use are cleared.
func checkPreset(p model.Preset) (model.Preset, error) {
	p.BuiltIn = false
	p.Name = cleanText(p.Name)
	p.Description = cleanText(p.Description)
	outside := func(v, lo, hi int) bool { return v < lo || v > hi }
	switch {
	case p.Name == "":
		return p, errors.New("give the opponent a name")
	case utf8.RuneCountInString(p.Name) > maxNameRunes:
		return p, fmt.Errorf("the name can have at most %d characters", maxNameRunes)
	case utf8.RuneCountInString(p.Description) > maxDescriptionRunes:
		return p, fmt.Errorf("the description can have at most %d characters", maxDescriptionRunes)
	case outside(p.Strength.BlunderPct, 0, 100):
		return p, errors.New("the blunder chance must be between 0 and 100%")
	case outside(p.Limit.MoveTimeMs, 0, maxMoveTimeMs):
		return p, fmt.Errorf("the time per move must be between 0 and %d ms", maxMoveTimeMs)
	case outside(p.Limit.Depth, 0, maxDepth):
		return p, fmt.Errorf("the depth must be between 0 and %d", maxDepth)
	case p.Limit.Nodes < 0:
		return p, errors.New("the number of nodes cannot be negative")
	}
	switch p.Strength.Mode {
	case "elo":
		if outside(p.Strength.Elo, minElo, maxElo) {
			return p, fmt.Errorf("the Elo must be between %d and %d", minElo, maxElo)
		}
		p.Strength.Skill = 0
	case "skill":
		if outside(p.Strength.Skill, 0, maxSkill) {
			return p, fmt.Errorf("the skill level must be between 0 and %d", maxSkill)
		}
		p.Strength.Elo = 0
	case "full":
		p.Strength.Elo, p.Strength.Skill = 0, 0
	default:
		return p, errors.New("choose how the strength is set: full, Elo or skill level")
	}
	return p, nil
}

func (s *Service) loadPresets() {
	var stored []model.Preset
	if !s.load(&s.presetsFile, &stored) {
		return
	}
	var cause error
	seen := map[string]bool{}
	for _, p := range stored {
		checked, err := checkPreset(p)
		if err == nil && (!validID(p.ID) || seen[p.ID]) {
			err = fmt.Errorf("bad or repeated id %q", p.ID)
		}
		if err != nil {
			cause = err
			continue
		}
		seen[p.ID] = true
		s.custom = append(s.custom, checked)
	}
	if cause == nil {
		return
	}
	// Keep the original aside, then go on with the entries that are fine.
	if s.presetsFile.blocked = s.setAside(s.presetsFile.path, cause); s.presetsFile.blocked == nil {
		_ = s.save(&s.presetsFile, s.custom) // logged; still in memory
	}
}

// ListPresets returns the built-in presets, weakest first, then the custom ones in
// creation order.
func (s *Service) ListPresets() []model.Preset {
	list := builtIns()
	for i := range list {
		list[i].BuiltIn = true
	}
	s.presetsMu.Lock()
	defer s.presetsMu.Unlock()
	return append(list, s.custom...)
}

// SavePreset creates a preset (empty id) or changes a custom one.
func (s *Service) SavePreset(p model.Preset) (model.Preset, error) {
	if isBuiltIn(p.ID) {
		return p, errors.New("built-in opponents cannot be changed; save a copy instead")
	}
	p, err := checkPreset(p)
	if err != nil {
		return p, err
	}
	s.presetsMu.Lock()
	defer s.presetsMu.Unlock()
	next := slices.Clone(s.custom)
	if p.ID == "" {
		p.ID = s.ids.next()
		next = append(next, p)
	} else {
		i := s.presetIndex(p.ID)
		if i < 0 {
			return p, errors.New("this opponent no longer exists")
		}
		next[i] = p
	}
	if err := s.save(&s.presetsFile, next); err != nil {
		return p, err
	}
	s.custom = next
	return p, nil
}

// DeletePreset removes a custom preset.
func (s *Service) DeletePreset(id string) error {
	if isBuiltIn(id) {
		return errors.New("built-in opponents cannot be deleted")
	}
	s.presetsMu.Lock()
	defer s.presetsMu.Unlock()
	i := s.presetIndex(id)
	if i < 0 {
		return errors.New("this opponent no longer exists")
	}
	next := slices.Delete(slices.Clone(s.custom), i, i+1)
	if err := s.save(&s.presetsFile, next); err != nil {
		return err
	}
	s.custom = next
	return nil
}

func (s *Service) presetIndex(id string) int {
	return slices.IndexFunc(s.custom, func(p model.Preset) bool { return p.ID == id })
}
