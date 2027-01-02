package engine

import (
	"context"
	"time"

	"chess/internal/model"
)

// reviewRun is guarded by Service.reviewMu.
type reviewRun struct {
	id       string
	done     int
	total    int
	finished bool // the last event has been sent
	cancel   context.CancelFunc
}

// report sends one event unless the review already ended.
func (s *Service) report(r *reviewRun, change func(*model.ReviewProgress)) {
	s.reviewMu.Lock()
	defer s.reviewMu.Unlock()
	s.reportLocked(r, change)
}

func (s *Service) reportLocked(r *reviewRun, change func(*model.ReviewProgress)) {
	if r.finished || s.ctx.Err() != nil {
		return
	}
	p := model.ReviewProgress{ID: r.id, Total: r.total}
	change(&p)
	p.Done = r.done
	r.finished = p.Finished
	s.emit(model.EventReview, p)
}

// cancelReviewLocked sends the final event here rather than in the review's goroutine:
// a review started right after, perhaps with the same ID, must not be followed by it.
func (s *Service) cancelReviewLocked() {
	if r := s.current; r != nil {
		r.cancel()
		s.reportLocked(r, func(p *model.ReviewProgress) { p.Finished, p.Cancelled = true, true })
		s.current = nil
	}
}

func (s *Service) runReview(ctx context.Context, r *reviewRun, pos position, depth, moveTimeMs int) {
	defer r.cancel()
	review, err := s.reviewGame(ctx, pos, depth, moveTimeMs, nil, func() {
		s.report(r, func(*model.ReviewProgress) { r.done++ })
	})
	if ctx.Err() != nil {
		return
	}
	if err != nil {
		s.report(r, func(p *model.ReviewProgress) { p.Finished, p.Error = true, err.Error() })
		return
	}
	s.report(r, func(p *model.ReviewProgress) { p.Finished, p.Review = true, review })
}

// ReviewQuietly reviews a whole game and waits for the result. It sends no events and lets
// the engine of a game in progress think first. done is called once for each position.
// It is not a method because those can be called from the frontend.
func ReviewQuietly(ctx context.Context, s *Service, startFEN string, moves []string, moveTimeMs int, done func()) (*model.GameReview, error) {
	pos, err := newPosition(startFEN, moves)
	if err != nil {
		return nil, err
	}
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	defer context.AfterFunc(s.ctx, cancel)() // the app closes
	polite := func() {
		for s.playing.Load() > 0 && ctx.Err() == nil {
			time.Sleep(50 * time.Millisecond)
		}
	}
	review, err := s.reviewGame(ctx, pos, 0, moveTimeMs, polite, done)
	if ctx.Err() != nil {
		return nil, ctx.Err()
	}
	return review, err
}

// reviewGame calls before, if there is one, ahead of each position and done after it.
func (s *Service) reviewGame(ctx context.Context, pos position, depth, moveTimeMs int, before, done func()) (*model.GameReview, error) {
	evals := make([]model.PositionEval, len(pos.moves)+1)
	seconds := make([]*model.Score, len(evals))
	// Backwards: what the hash holds about later positions then helps earlier ones.
	for i := len(evals) - 1; i >= 0; i-- {
		if before != nil {
			before()
		}
		e, second, err := s.evaluate(ctx, pos.at(i), depth, moveTimeMs)
		if err != nil || ctx.Err() != nil {
			return nil, err
		}
		evals[i], seconds[i] = e, second
		if i > 0 { // the last one counts once the sacrifices are checked too
			done()
		}
	}
	var known []facts
	opening := ""
	if boards, moves := boardsOf(pos); boards != nil {
		// The rules end the game at the third repetition; the engine would play on.
		if repeated(boards) {
			evals[len(evals)-1].Score = model.Score{}
		}
		known, opening = gather(boards, moves, seconds)
		if err := s.sacrifices(ctx, pos, boards, moves, evals, known); err != nil {
			return nil, err
		}
	}
	done()
	review := buildReview(pos, evals, known)
	review.Opening = opening
	return review, nil
}

// seenEval is an evaluation kept for the next review.
type seenEval struct {
	eval              model.PositionEval
	second            *model.Score
	depth, moveTimeMs int // the limits it was made with; eval.Depth is what it reached
}

const (
	// A game that is checked move by move asks for the same positions again and again, in
	// pieces of a move or two and the taking of a piece. Longer games do not use what was
	// seen: their positions may be repetitions.
	seenMoves = 3
	seenMax   = 2000
)

// enough reports whether the evaluation is at least as good as one with these limits. A search
// may end before its depth: out of time, or stopped because the engine got stuck.
func (e seenEval) enough(depth, moveTimeMs int) bool {
	switch {
	case e.eval.Best == "": // no legal move, nothing to search
		return true
	case depth > 0 && e.depth >= depth && e.eval.Depth >= depth:
		return true
	case moveTimeMs > 0 && e.moveTimeMs >= moveTimeMs:
		return e.depth == 0 || e.depth >= depth
	}
	return depth == 0 && e.moveTimeMs == 0 && e.eval.Depth >= e.depth
}

// evaluate also returns the score of the second best move, or nil if there is none.
func (s *Service) evaluate(ctx context.Context, pos position, depth, moveTimeMs int) (model.PositionEval, *model.Score, error) {
	// With many quiet moves behind it, a position is worth less than the same one before.
	if len(pos.moves) > seenMoves || quietPlies(pos.fen) > 60 {
		return s.search(ctx, pos, depth, moveTimeMs)
	}
	boards, _ := boardsOf(pos)
	if boards == nil {
		return s.search(ctx, pos, depth, moveTimeMs)
	}
	last := boards[len(boards)-1]
	key := last.Key() + last.Passant()
	s.seenMu.Lock()
	old, known := s.seen[key]
	s.seenMu.Unlock()
	if known && old.enough(depth, moveTimeMs) {
		return old.eval, old.second, nil
	}
	e, second, err := s.search(ctx, pos, depth, moveTimeMs)
	if err != nil || ctx.Err() != nil {
		return e, second, err
	}
	s.seenMu.Lock()
	defer s.seenMu.Unlock()
	if s.seen == nil || len(s.seen) >= seenMax {
		s.seen = map[string]seenEval{}
	}
	s.seen[key] = seenEval{eval: e, second: second, depth: depth, moveTimeMs: moveTimeMs}
	return e, second, nil
}

// search tries a second time, with a new engine: one crash must not cost a whole review.
func (s *Service) search(ctx context.Context, pos position, depth, moveTimeMs int) (model.PositionEval, *model.Score, error) {
	e, second, err := s.searchOnce(ctx, pos, depth, moveTimeMs)
	if err != nil && ctx.Err() == nil {
		s.log.Warn("review: position failed, trying again", "error", err)
		e, second, err = s.searchOnce(ctx, pos, depth, moveTimeMs)
	}
	return e, second, err
}

func (s *Service) searchOnce(ctx context.Context, pos position, depth, moveTimeMs int) (model.PositionEval, *model.Score, error) {
	threads, hash := s.resources()
	c := newCollector(2)
	best, err := s.review.run(ctx, search{
		settings: append(fullStrength(threads, hash), setting{"MultiPV", "2"}),
		hashMB:   hash,
		pos:      pos,
		command:  func() (string, time.Duration) { return analysisCommand(depth, moveTimeMs) },
		onInfo:   func(in info) { c.add(in) },

		onRestart: c.restart,
	})
	if err != nil {
		return model.PositionEval{}, nil, err
	}
	c.finish()
	var second *model.Score
	if len(c.lines) > 1 && len(c.lines[0].pv) > 0 && c.lines[0].pv[0] == best {
		score := whiteView(c.lines[1].score, pos.white)
		second = &score
	}
	return positionEval(c, best, pos.white), second, nil
}

func positionEval(c *collector, best string, white bool) model.PositionEval {
	e := model.PositionEval{Best: best, PV: []string{}, Depth: c.depth}
	if best == "" {
		if c.mated {
			e.Score.Cp = model.MateCp
			if white {
				e.Score.Cp = -model.MateCp
			}
		}
		return e
	}
	if len(c.lines) > 0 {
		e.Score = whiteView(c.lines[0].score, white)
		e.PV = c.lines[0].pv
	}
	// Stopped in the middle of an iteration, the engine may prefer a move it has only a
	// bound for.
	if len(e.PV) == 0 || e.PV[0] != best {
		e.PV = []string{best}
		if len(c.latest.pv) > 0 && c.latest.pv[0] == best {
			e.PV = c.latest.pv
		}
	}
	return e
}
