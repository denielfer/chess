// Package engine runs Stockfish over UCI: moves for games, live analysis and reviews.
package engine

import (
	"context"
	"io"
	"log/slog"
	"math/rand/v2"
	"os"
	"runtime"
	"strconv"
	"sync"
	"sync/atomic"
	"time"

	"chess/internal/model"
)

// Service is bound to the frontend.
type Service struct {
	path     string
	settings func() model.Settings
	emit     func(name string, data any)
	log      *slog.Logger

	// ctx ends when the app closes. ServiceShutdown runs on the UI thread, which emit
	// may be waiting for, so it must not take the locks that are held during emit.
	ctx  context.Context
	stop context.CancelFunc
	rng  func(n int) int // 0..n-1

	// One process for each use, so that analysing never disturbs a game.
	launcher               *launcher
	play, analysis, review *slot

	playMu     sync.Mutex
	playCancel context.CancelFunc
	lastPlayed *position
	playing    atomic.Int32 // calls of BestMove that are running

	analysisMu     sync.Mutex // held while emitting
	analysisCancel context.CancelFunc
	generation     int // only the newest analysis may emit

	reviewMu sync.Mutex // held while emitting
	current  *reviewRun

	seenMu sync.Mutex
	seen   map[string]seenEval
}

// NewService does not start the engine; it starts on first use.
func NewService(path string, settings func() model.Settings, emit func(string, any), log *slog.Logger) *Service {
	if log == nil {
		log = slog.New(slog.NewTextHandler(io.Discard, nil))
	}
	ctx, stop := context.WithCancel(context.Background())
	l := &launcher{
		path:       path,
		skipVerify: os.Getenv("CHESS_ENGINE") != "", // the user chose another engine
		limits:     defaultTimeouts,
		log:        log,
		procs:      map[*proc]struct{}{},
	}
	return &Service{
		path: path, settings: settings, emit: emit, log: log,
		ctx: ctx, stop: stop, rng: rand.IntN,
		launcher: l, play: newSlot(l), analysis: newSlot(l), review: newSlot(l),
	}
}

// Status checks the engine file and starts the playing engine if needed.
func (s *Service) Status() model.EngineStatus {
	st := model.EngineStatus{Path: s.path}
	select {
	case s.play.busy <- struct{}{}:
	default:
		// Busy with a move: an engine that has started before is working.
		if st.Name = s.launcher.knownName(); st.Name != "" {
			st.OK = true
			return st
		}
		ctx, cancel := context.WithTimeout(s.ctx, 30*time.Second)
		defer cancel()
		if err := s.play.lock(ctx); err != nil {
			st.Error = "the chess engine is busy"
			return st
		}
	}
	defer s.play.unlock()
	if _, err := s.play.ensure(); err != nil {
		s.log.Error("engine status", "error", err)
		st.Error = err.Error()
		return st
	}
	st.OK, st.Name = true, s.play.p.name
	return st
}

// BestMove blocks until the engine has moved. It replaces a running request.
func (s *Service) BestMove(req model.MoveRequest) (model.MoveReply, error) {
	s.playing.Add(1)
	defer s.playing.Add(-1)
	ctx, cancel := context.WithCancel(s.ctx)
	defer cancel()
	s.playMu.Lock()
	if s.playCancel != nil {
		s.playCancel()
	}
	s.playCancel = cancel
	s.playMu.Unlock()

	reply, err := s.bestMove(ctx, req)
	if ctx.Err() != nil {
		return model.MoveReply{Cancelled: true}, nil
	}
	return reply, err
}

// CancelMove stops the running BestMove, if any.
func (s *Service) CancelMove() {
	s.playMu.Lock()
	defer s.playMu.Unlock()
	if s.playCancel != nil {
		s.playCancel()
		s.playCancel = nil
	}
}

// StartAnalysis returns at once; results and engine errors arrive as events.
func (s *Service) StartAnalysis(req model.AnalysisRequest) error {
	pos, err := newPosition(req.StartFEN, req.Moves)
	s.analysisMu.Lock()
	defer s.analysisMu.Unlock()
	s.stopAnalysisLocked()
	if err != nil {
		return err
	}
	ctx, cancel := context.WithCancel(s.ctx)
	s.analysisCancel = cancel
	generation := s.generation
	go func() {
		defer cancel()
		s.analyse(ctx, generation, pos, req)
	}()
	return nil
}

// StopAnalysis guarantees that no further analysis event is sent once it returns.
func (s *Service) StopAnalysis() {
	s.analysisMu.Lock()
	defer s.analysisMu.Unlock()
	s.stopAnalysisLocked()
}

func (s *Service) stopAnalysisLocked() {
	s.generation++
	if s.analysisCancel != nil {
		s.analysisCancel()
		s.analysisCancel = nil
	}
}

// StartReview returns at once; progress, result and engine errors arrive as events.
func (s *Service) StartReview(req model.ReviewRequest) error {
	pos, err := newPosition(req.StartFEN, req.Moves)
	if err != nil {
		return err
	}
	depth, moveTime := max(req.Depth, 0), max(req.MoveTimeMs, 0)
	if depth == 0 && moveTime == 0 {
		moveTime = defaultMoveTime
	}
	s.reviewMu.Lock()
	defer s.reviewMu.Unlock()
	s.cancelReviewLocked()
	ctx, cancel := context.WithCancel(s.ctx)
	s.current = &reviewRun{id: req.ID, total: len(pos.moves) + 1, cancel: cancel}
	go s.runReview(ctx, s.current, pos, depth, moveTime)
	return nil
}

// CancelReview stops the running review, if any.
func (s *Service) CancelReview() {
	s.reviewMu.Lock()
	defer s.reviewMu.Unlock()
	s.cancelReviewLocked()
}

// openingPlies is more than the longest line of the opening book.
const openingPlies = 40

// Opening names the opening that the first of these moves lead to, "" when it is not a known
// one. It does not need the engine.
func (s *Service) Opening(startFEN string, moves []string) string {
	pos, err := newPosition(startFEN, moves[:min(len(moves), openingPlies)])
	if err != nil {
		return ""
	}
	boards, _ := boardsOf(pos)
	name, _ := bookLine(boards)
	return name
}

// ServiceShutdown is called by Wails when the app closes.
func (s *Service) ServiceShutdown() error {
	s.stop()
	s.launcher.shutdown()
	return nil
}

// resources are the threads and hash for analysis, with 0 meaning a sensible default.
func (s *Service) resources() (threads, hashMB int) {
	set := s.settings()
	cpus := runtime.NumCPU()
	threads, hashMB = set.Threads, set.HashMB
	if threads <= 0 {
		threads = cpus - 2
	}
	if hashMB <= 0 {
		hashMB = 512
	}
	return min(max(threads, 1), cpus), min(max(hashMB, 16), 16384)
}

func fullStrength(threads, hashMB int) []setting {
	return []setting{{"Threads", strconv.Itoa(threads)}, {"Hash", strconv.Itoa(hashMB)}}
}
