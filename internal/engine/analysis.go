package engine

import (
	"context"
	"fmt"
	"strconv"
	"strings"
	"time"

	"chess/internal/model"
)

const (
	updateEvery = 100 * time.Millisecond
	// The first update waits for the timer or for this depth, whichever comes first, so
	// that the evaluation keeps up with a user who runs through a game.
	earlyDepth = 8
)

func analysisCommand(depth, moveTimeMs int) (string, time.Duration) {
	var parts []string
	var limit time.Duration
	if depth > 0 {
		parts = append(parts, fmt.Sprintf("depth %d", min(depth, maxDepth)))
	}
	if moveTimeMs > 0 {
		parts = append(parts, fmt.Sprintf("movetime %d", moveTimeMs))
		limit = time.Duration(moveTimeMs)*time.Millisecond + 500*time.Millisecond
	}
	if len(parts) == 0 {
		return goInfinite, 0
	}
	return "go " + strings.Join(parts, " "), limit
}

func (s *Service) analyse(ctx context.Context, generation int, pos position, req model.AnalysisRequest) {
	multiPV := min(max(req.MultiPV, 1), 5)
	threads, hash := s.resources()
	c := newCollector(multiPV)
	send := func(done bool, failure string) {
		u := model.AnalysisUpdate{
			SessionID: req.SessionID,
			Depth:     c.depth,
			Nodes:     c.nodes,
			NPS:       c.nps,
			TimeMs:    c.timeMs,
			Lines:     make([]model.Line, 0, len(c.lines)),
			Done:      done,
			Error:     failure,
		}
		for i, l := range c.lines {
			u.Lines = append(u.Lines, model.Line{Rank: i + 1, Score: whiteView(l.score, pos.white), PV: l.pv})
		}
		s.analysisMu.Lock()
		defer s.analysisMu.Unlock()
		if s.generation == generation && ctx.Err() == nil {
			s.emit(model.EventAnalysis, u)
		}
	}

	var lastSent time.Time
	fresh := false
	sendIfDue := func() {
		if fresh && time.Since(lastSent) >= updateEvery {
			send(false, "")
			lastSent, fresh = time.Now(), false
		}
	}
	_, err := s.analysis.run(ctx, search{
		settings: append(fullStrength(threads, hash), setting{"MultiPV", strconv.Itoa(multiPV)}),
		hashMB:   hash,
		pos:      pos,
		command:  func() (string, time.Duration) { return analysisCommand(req.Depth, req.MoveTimeMs) },
		onInfo: func(in info) {
			if c.add(in) {
				fresh = true
			}
			if !lastSent.IsZero() || c.depth >= earlyDepth {
				sendIfDue()
			}
		},
		onTick:    sendIfDue,
		onRestart: c.restart,
	})
	if ctx.Err() != nil {
		return
	}
	if err != nil {
		send(true, err.Error())
		return
	}
	c.finish()
	send(true, "")
}
