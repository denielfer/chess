package engine

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strconv"
	"time"

	"chess/internal/model"
)

const (
	defaultMoveTime = 1000 // ms, with neither a clock nor a limit
	clockMargin     = 100  // ms kept for the way between the engine and the board
	maxDepth        = 200

	// Nearly every legal move: in a quiet position the best 16 or so are all within
	// 80 cp. A shallow search is enough to see that, and it stays fast.
	blunderLines   = 40
	blunderDepth   = 8
	blunderTime    = 300 // ms
	blunderMinLoss = 80  // cp
	blunderMaxLoss = 400
)

func (s *Service) bestMove(ctx context.Context, req model.MoveRequest) (model.MoveReply, error) {
	start := time.Now()
	pos, err := newPosition(req.StartFEN, req.Moves)
	if err != nil {
		return model.MoveReply{}, err
	}
	strength, err := strengthSettings(req.Preset.Strength)
	if err != nil {
		return model.MoveReply{}, err
	}
	threads, hash := s.resources()
	if m := req.Preset.Strength.Mode; m != "full" && m != "" {
		threads, hash = min(threads, 4), min(hash, 256)
	}
	base := []setting{{"Threads", strconv.Itoa(threads)}, {"Hash", strconv.Itoa(hash)}}

	// run also tells the engine about a new game when these moves do not continue the
	// last ones it saw.
	run := func(multiPV int, settings []setting, limit model.Limit) (string, *collector, error) {
		c := newCollector(multiPV)
		all := slices.Concat(base, settings, []setting{{"MultiPV", strconv.Itoa(multiPV)}})
		best, err := s.play.run(ctx, search{
			settings: all,
			hashMB:   hash,
			newGame:  s.isNewGame(pos),
			pos:      pos,
			command: func() (string, time.Duration) {
				return moveCommand(req, limit, pos.white, time.Since(start))
			},
			onInfo:    func(in info) { c.add(in) },
			onRestart: c.restart,
		})
		c.finish()
		return best, c, err
	}

	if s.rng(100) < req.Preset.Strength.BlunderPct {
		limit := model.Limit{Depth: blunderDepth, MoveTimeMs: blunderTime}
		if t := req.Preset.Limit.MoveTimeMs; t > 0 {
			limit.MoveTimeMs = max(min(limit.MoveTimeMs, t/2), 1)
		}
		if own := ownClock(req, pos.white); own > 0 {
			limit.MoveTimeMs = max(min(limit.MoveTimeMs, own/20), 1)
		}
		full, _ := strengthSettings(model.Strength{Mode: "full"})
		_, c, err := run(blunderLines, full, limit)
		if err != nil {
			return model.MoveReply{}, err
		}
		if i, ok := chooseBlunder(c.lines, s.rng); ok {
			return model.MoveReply{Move: c.lines[i].pv[0], Score: whiteView(c.lines[i].score, pos.white), Depth: c.depth}, nil
		}
		// Nothing suitable: play the best move the preset can find.
	}

	best, c, err := run(1, strength, req.Preset.Limit)
	if err != nil {
		return model.MoveReply{}, err
	}
	if best == "" {
		return model.MoveReply{}, errors.New("the game is over: there is no legal move")
	}
	reply := model.MoveReply{Move: best, Depth: c.depth}
	if len(c.lines) > 0 {
		reply.Score = whiteView(c.lines[0].score, pos.white)
	}
	return reply, nil
}

// isNewGame reports whether pos belongs to another game than the previous request, and
// remembers pos. A takeback is still the same game.
func (s *Service) isNewGame(pos position) bool {
	s.playMu.Lock()
	defer s.playMu.Unlock()
	last := s.lastPlayed
	s.lastPlayed = &pos
	if last == nil || last.fen != pos.fen || (len(pos.moves) < 2 && len(last.moves) > len(pos.moves)) {
		return true
	}
	common := min(len(last.moves), len(pos.moves))
	return !slices.Equal(last.moves[:common], pos.moves[:common])
}

func strengthSettings(st model.Strength) ([]setting, error) {
	limited, elo, skill := "false", 1320, 20
	switch st.Mode {
	case "full", "":
	case "elo":
		limited, elo = "true", min(max(st.Elo, 1320), 3190)
	case "skill":
		skill = min(max(st.Skill, 0), 20)
	default:
		return nil, fmt.Errorf("unknown strength mode %.20q", st.Mode)
	}
	return []setting{
		{"UCI_LimitStrength", limited},
		{"UCI_Elo", strconv.Itoa(elo)},
		{"Skill Level", strconv.Itoa(skill)},
	}, nil
}

// ownClock is the remaining time of the side to move, at least 1 with a clock and 0
// without one.
func ownClock(req model.MoveRequest, white bool) int {
	if req.WhiteMs <= 0 && req.BlackMs <= 0 {
		return 0
	}
	if white {
		return max(req.WhiteMs, 1)
	}
	return max(req.BlackMs, 1)
}

// moveCommand builds the "go" line, and after how long the engine must be stopped in
// any case (0 = never). used is what this request has already taken from the clock.
func moveCommand(req model.MoveRequest, limit model.Limit, white bool, used time.Duration) (string, time.Duration) {
	depth, nodes, moveTime := max(limit.Depth, 0), max(limit.Nodes, 0), max(limit.MoveTimeMs, 0)
	goLine := "go"
	stop := 0
	if own := ownClock(req, white); own > 0 {
		safe := max(own-clockMargin-int(used.Milliseconds()), 1)
		wtime, btime := safe, max(req.BlackMs, 1)
		if !white {
			wtime, btime = max(req.WhiteMs, 1), safe
		}
		inc := max(req.IncrementMs, 0)
		goLine += fmt.Sprintf(" wtime %d btime %d winc %d binc %d", wtime, btime, inc, inc)
		if moveTime > 0 {
			moveTime = min(moveTime, safe)
		}
		stop = safe
	} else if depth == 0 && nodes == 0 && moveTime == 0 {
		moveTime = defaultMoveTime
	}
	if depth > 0 {
		goLine += fmt.Sprintf(" depth %d", min(depth, maxDepth))
	}
	if nodes > 0 {
		goLine += fmt.Sprintf(" nodes %d", nodes)
	}
	if moveTime > 0 {
		goLine += fmt.Sprintf(" movetime %d", moveTime)
		if stop == 0 {
			stop = moveTime + 500 // only for an engine that ignores movetime
		} else {
			stop = min(stop, moveTime+50)
		}
	}
	return goLine, time.Duration(stop) * time.Millisecond
}

// chooseBlunder picks at random a line that is clearly, but not absurdly, worse than
// the first one. Scores are from the side to move.
func chooseBlunder(lines []candidate, rng func(int) int) (int, bool) {
	// Beyond a decisive advantage, differences in centipawns mean nothing.
	worth := func(s model.Score) int {
		switch {
		case s.Mate > 0:
			return 1000
		case s.Mate < 0:
			return -1000
		}
		return min(max(s.Cp, -1000), 1000)
	}
	var fits []int
	for i, l := range lines {
		if i == 0 || l.score.Mate == -1 || l.score.Mate == -2 {
			continue
		}
		if loss := worth(lines[0].score) - worth(l.score); loss >= blunderMinLoss && loss <= blunderMaxLoss {
			fits = append(fits, i)
		}
	}
	if len(fits) == 0 {
		return 0, false
	}
	return fits[rng(len(fits))], true
}
