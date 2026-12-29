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
	evals := make([]model.PositionEval, r.total)
	seconds := make([]*model.Score, r.total)
	// Backwards: what the hash holds about later positions then helps earlier ones.
	for i := len(evals) - 1; i >= 0; i-- {
		e, second, err := s.evaluate(ctx, pos.at(i), depth, moveTimeMs)
		if ctx.Err() != nil {
			return
		}
		if err != nil {
			s.report(r, func(p *model.ReviewProgress) { p.Finished, p.Error = true, err.Error() })
			return
		}
		evals[i], seconds[i] = e, second
		s.report(r, func(*model.ReviewProgress) { r.done++ })
	}
	var known []facts
	opening := ""
	if boards, moves := boardsOf(pos); boards != nil {
		known, opening = gather(boards, moves, seconds)
		if err := s.sacrifices(ctx, pos, boards, moves, evals, known); err != nil {
			if ctx.Err() == nil {
				s.report(r, func(p *model.ReviewProgress) { p.Finished, p.Error = true, err.Error() })
			}
			return
		}
	}
	review := buildReview(pos, evals, known)
	review.Opening = opening
	s.report(r, func(p *model.ReviewProgress) { p.Finished, p.Review = true, review })
}

// evaluate also returns the score of the second best move, or nil if there is none.
func (s *Service) evaluate(ctx context.Context, pos position, depth, moveTimeMs int) (model.PositionEval, *model.Score, error) {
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
