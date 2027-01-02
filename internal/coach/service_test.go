package coach

import (
	"context"
	"errors"
	"strings"
	"sync"
	"testing"
	"time"

	"chess/internal/library"
	"chess/internal/model"
	"chess/internal/skills"
)

const moves = "e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7 f1e1 b7b5 a4b3 d7d6 c2c3 e8g8 h2h3 c6a5 b3c2 c7c5 d2d4 d8c7"

type events struct {
	mu  sync.Mutex
	all []model.AssessmentProgress
}

func (e *events) add(_ string, v any) {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.all = append(e.all, v.(model.AssessmentProgress))
}

func (e *events) last(t *testing.T) model.AssessmentProgress {
	t.Helper()
	for range 500 {
		e.mu.Lock()
		if n := len(e.all); n > 0 && e.all[n-1].Finished {
			defer e.mu.Unlock()
			return e.all[n-1]
		}
		e.mu.Unlock()
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatal("no final event")
	return model.AssessmentProgress{}
}

func setUp(t *testing.T) (*Service, *library.Service, *events) {
	t.Helper()
	lib, err := library.NewService(t.TempDir(), nil)
	if err != nil {
		t.Fatal(err)
	}
	e := &events{}
	s := NewService(lib, nil, e.add, nil)
	s.review = func(_ context.Context, moves []string, done func()) (*model.GameReview, error) {
		r := &model.GameReview{Moves: make([]model.MoveReview, len(moves))}
		for range len(moves) + 1 {
			r.Positions = append(r.Positions, model.PositionEval{PV: []string{}})
			done()
		}
		return r, nil
	}
	t.Cleanup(func() { _ = s.ServiceShutdown() })
	return s, lib, e
}

func save(t *testing.T, lib *library.Service, g model.Game) model.Game {
	t.Helper()
	g.Result = "1-0"
	if g.Moves == nil {
		g.Moves = strings.Fields(moves)
	}
	g, err := lib.SaveGame(g)
	if err != nil {
		t.Fatal(err)
	}
	return g
}

func TestAssessment(t *testing.T) {
	s, lib, e := setUp(t)
	mine := save(t, lib, model.Game{PlayerColor: "white"})
	save(t, lib, model.Game{PlayerColor: ""})                                                  // imported
	save(t, lib, model.Game{PlayerColor: "white", Moves: strings.Fields("e2e4 e7e5")})         // too short
	save(t, lib, model.Game{PlayerColor: "white", StartFEN: "4k3/8/8/8/8/8/8/4K2R w K - 0 1"}) // own position
	if p, err := s.Plan(); err != nil || p.Games != 1 || p.Unreviewed != 1 || p.Wanted != skills.FullSet || p.Seconds < 1 {
		t.Fatalf("plan: %+v, %v", p, err)
	}
	if err := s.Start(); err != nil {
		t.Fatal(err)
	}
	p := e.last(t)
	if p.Error != "" || p.Assessment == nil || p.Done != p.Total || p.Games != 0 || p.Assessment.Won != 1 {
		t.Fatalf("%+v", p)
	}
	if g, _ := lib.GetGame(mine.ID); g.Review == nil {
		t.Error("the review was not stored")
	}
	if list := lib.ListAssessments(); len(list) != 1 || list[0].ID != p.Assessment.ID {
		t.Errorf("stored: %+v", list)
	}
	if s.Running() != nil {
		t.Error("still running")
	}
}

func TestNothingToAssess(t *testing.T) {
	s, _, _ := setUp(t)
	if err := s.Start(); err == nil {
		t.Error("started without games")
	}
}

func TestOnlyTheLatestGames(t *testing.T) {
	s, lib, _ := setUp(t)
	for range skills.FullSet + 3 {
		save(t, lib, model.Game{PlayerColor: "black"})
	}
	if p, _ := s.Plan(); p.Games != skills.FullSet {
		t.Errorf("%d games", p.Games)
	}
}

func TestCancelKeepsWhatIsDone(t *testing.T) {
	s, lib, e := setUp(t)
	for range 3 {
		save(t, lib, model.Game{PlayerColor: "white"})
	}
	quick, calls := s.review, 0
	waiting := make(chan struct{})
	s.review = func(ctx context.Context, moves []string, done func()) (*model.GameReview, error) {
		if calls++; calls == 1 {
			return quick(ctx, moves, done)
		}
		close(waiting)
		<-ctx.Done()
		return nil, ctx.Err()
	}
	if err := s.Start(); err != nil {
		t.Fatal(err)
	}
	<-waiting
	if s.Running() == nil {
		t.Error("not running")
	}
	s.Cancel()
	if p := e.last(t); !p.Cancelled || p.Assessment != nil {
		t.Errorf("%+v", p)
	}
	if p, _ := s.Plan(); p.Unreviewed != 2 {
		t.Errorf("%d games left, want 2", p.Unreviewed)
	}
	if len(lib.ListAssessments()) != 0 {
		t.Error("a cancelled assessment was stored")
	}
	s.review = quick
	if err := s.Start(); err != nil {
		t.Fatal(err)
	}
	if p := e.last(t); p.Assessment == nil && !p.Cancelled {
		t.Errorf("%+v", p)
	}
}

func TestEngineError(t *testing.T) {
	s, lib, e := setUp(t)
	save(t, lib, model.Game{PlayerColor: "white"})
	s.review = func(context.Context, []string, func()) (*model.GameReview, error) {
		return nil, errors.New("no engine")
	}
	if err := s.Start(); err != nil {
		t.Fatal(err)
	}
	if p := e.last(t); p.Error != "no engine" || p.Assessment != nil {
		t.Errorf("%+v", p)
	}
}

// The screen learns that it runs from the first event, which must come before the last.
func TestFirstEventSaysThatItRuns(t *testing.T) {
	s, lib, e := setUp(t)
	save(t, lib, model.Game{PlayerColor: "white"})
	if err := s.Start(); err != nil {
		t.Fatal(err)
	}
	e.last(t)
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.all[0].Finished || e.all[0].Total == 0 || e.all[0].Done != 0 {
		t.Errorf("first event: %+v", e.all[0])
	}
}

// Whatever the moment of the click, an assessment is either stored or cancelled.
func TestCancelledOrStored(t *testing.T) {
	for i := range 40 {
		s, lib, e := setUp(t)
		save(t, lib, model.Game{PlayerColor: "white"})
		if err := s.Start(); err != nil {
			t.Fatal(err)
		}
		time.Sleep(time.Duration(i) * 300 * time.Microsecond)
		s.Cancel()
		p := e.last(t)
		s.turn.Lock() // until the work has ended
		s.turn.Unlock()
		if stored := len(lib.ListAssessments()) == 1; stored == p.Cancelled {
			t.Fatalf("stored: %v, told: %+v", stored, p)
		}
	}
}
