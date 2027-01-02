// Package coach assesses the player's latest games: it has the engine review those that were
// not reviewed yet, and then rates each aspect of the play.
package coach

import (
	"context"
	"errors"
	"log/slog"
	"sync"

	"chess/internal/engine"
	"chess/internal/library"
	"chess/internal/model"
	"chess/internal/skills"
)

const (
	moveTimeMs = 300 // a position, as in the "Quick" review
	minPlies   = 20  // shorter games say nothing
)

// Service is bound to the frontend.
type Service struct {
	lib    *library.Service
	emit   func(name string, data any)
	log    *slog.Logger
	ctx    context.Context
	stop   context.CancelFunc
	review func(ctx context.Context, moves []string, done func()) (*model.GameReview, error)

	mu  sync.Mutex // held while emitting
	run *run

	turn sync.Mutex // a cancelled run may need a moment to end before the next one works
}

// run is guarded by Service.mu.
type run struct {
	cancel   context.CancelFunc
	progress model.AssessmentProgress // the last one sent
}

func NewService(lib *library.Service, eng *engine.Service, emit func(string, any), log *slog.Logger) *Service {
	if log == nil {
		log = slog.New(slog.DiscardHandler)
	}
	ctx, stop := context.WithCancel(context.Background())
	return &Service{
		lib: lib, emit: emit, log: log, ctx: ctx, stop: stop,
		review: func(ctx context.Context, moves []string, done func()) (*model.GameReview, error) {
			return engine.ReviewQuietly(ctx, eng, "", moves, moveTimeMs, done)
		},
	}
}

// chosen are the latest games that can be used, newest first: games of one's own, from the
// usual start and not too short. An imported game does not say which side was the player.
func (s *Service) chosen() ([]model.GameSummary, error) {
	all, err := s.lib.ListGames()
	if err != nil {
		return nil, err
	}
	var out []model.GameSummary
	for _, g := range all {
		if g.PlayerColor == "" || g.MoveCount < minPlies || g.CustomStart {
			continue
		}
		if out = append(out, g); len(out) == skills.FullSet {
			break
		}
	}
	return out, nil
}

// Plan says what an assessment would use now.
func (s *Service) Plan() (model.AssessmentPlan, error) {
	games, err := s.chosen()
	p := model.AssessmentPlan{Games: len(games), Wanted: skills.FullSet}
	positions := 0
	for _, g := range games {
		if !g.Reviewed {
			p.Unreviewed++
			positions += g.MoveCount + 1
		}
	}
	p.Seconds = positions * moveTimeMs / 1000
	return p, err
}

// Running returns the progress of the assessment that is being made, or nil.
func (s *Service) Running() *model.AssessmentProgress {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.run == nil {
		return nil
	}
	p := s.run.progress
	return &p
}

// Start returns at once; progress, result and errors arrive as events. Reviews are stored with
// their games as they are made, so that nothing is lost when the work is stopped.
func (s *Service) Start() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.run != nil {
		return nil
	}
	games, err := s.chosen()
	if err != nil {
		return err
	}
	if len(games) == 0 {
		return errors.New("there are no finished games of yours to assess yet")
	}
	ctx, cancel := context.WithCancel(s.ctx)
	r := &run{cancel: cancel}
	for _, g := range games {
		if !g.Reviewed {
			r.progress.Games++
			r.progress.Total += g.MoveCount + 1
		}
	}
	s.run = r
	s.tell(r, func(*model.AssessmentProgress) {}) // before any other event of this run
	go s.work(ctx, r, games)
	return nil
}

// Cancel stops the running assessment, if any. No event follows the one it sends.
func (s *Service) Cancel() {
	s.mu.Lock()
	defer s.mu.Unlock()
	if r := s.run; r != nil {
		r.cancel()
		s.tell(r, func(p *model.AssessmentProgress) { p.Finished, p.Cancelled = true, true })
	}
}

// tell needs the lock. It says nothing for a run that has ended.
func (s *Service) tell(r *run, change func(*model.AssessmentProgress)) {
	if s.run != r {
		return
	}
	change(&r.progress)
	if r.progress.Finished {
		s.run = nil
	}
	if s.ctx.Err() == nil {
		s.emit(model.EventAssessment, r.progress)
	}
}

func (s *Service) report(r *run, change func(*model.AssessmentProgress)) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.tell(r, change)
}

func (s *Service) work(ctx context.Context, r *run, chosen []model.GameSummary) {
	defer r.cancel()
	s.turn.Lock()
	defer s.turn.Unlock()
	a, err := s.assess(ctx, r, chosen)
	// Stored under the lock: it is either cancelled or stored, never both.
	s.mu.Lock()
	defer s.mu.Unlock()
	if ctx.Err() != nil {
		return // Cancel has told, or the app closes
	}
	if err == nil {
		a, err = s.lib.AddAssessment(a)
	}
	s.tell(r, func(p *model.AssessmentProgress) {
		p.Finished = true
		if err != nil {
			s.log.Error("assessment", "error", err)
			p.Error = err.Error()
			return
		}
		p.Assessment = &a
	})
}

func (s *Service) assess(ctx context.Context, r *run, chosen []model.GameSummary) (a model.Assessment, err error) {
	var games []model.Game
	for _, summary := range chosen {
		if ctx.Err() != nil {
			return a, ctx.Err()
		}
		g, err := s.lib.GetGame(summary.ID)
		if err != nil { // deleted in the meantime, or damaged
			s.log.Warn("game left out of the assessment", "id", summary.ID, "error", err)
			if !summary.Reviewed {
				s.report(r, func(p *model.AssessmentProgress) { p.Games--; p.Total -= summary.MoveCount + 1 })
			}
			continue
		}
		if g.Review == nil {
			review, err := s.review(ctx, g.Moves, func() {
				s.report(r, func(p *model.AssessmentProgress) { p.Done++ })
			})
			if err != nil {
				return a, err
			}
			g.Review = review
			if err := s.lib.KeepReview(g.ID, review); err != nil { // the assessment goes on
				s.log.Warn("review not stored", "id", g.ID, "error", err)
			}
			s.report(r, func(p *model.AssessmentProgress) { p.Games-- })
		} else if !summary.Reviewed { // the player has reviewed it in the meantime
			s.report(r, func(p *model.AssessmentProgress) { p.Games--; p.Total -= summary.MoveCount + 1 })
		}
		games = append(games, g)
	}
	ref, err := skills.Load()
	if err != nil {
		return a, err
	}
	if a = skills.Assess(ref, games); len(a.GameIDs) == 0 {
		return a, errors.New("none of the games could be read")
	}
	return a, nil
}

// ServiceShutdown is called by Wails when the app closes.
func (s *Service) ServiceShutdown() error {
	s.stop()
	return nil
}
