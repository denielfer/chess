package engine

import (
	"context"

	"chess/internal/model"
	"chess/internal/rules"
)

// Classes of a reviewed move. The marks are the usual ones of chess annotation; the
// criteria are this app's own.
const (
	classBrilliant  = "brilliant"  // !!  sound sacrifice of a piece or more
	classGreat      = "great"      // !   the only move that keeps the result, and not an obvious one
	classBest       = "best"       //     the engine's choice
	classExcellent  = "excellent"  //     as good as the best
	classGood       = "good"       //     loses a little
	classBook       = "book"       //     known opening
	classForced     = "forced"     //     the only legal move
	classInaccuracy = "inaccuracy" // ?!
	classMistake    = "mistake"    // ?
	classMiss       = "miss"       //     lets the opponent off after their mistake
	classBlunder    = "blunder"    // ??
)

// Limits in points of winning chance (0..100) lost by the move.
const (
	lossExcellent  = 2
	lossInaccuracy = 5
	lossMistake    = 10
	lossBlunder    = 15

	onlyMoveGap   = 10 // the second best move must be this much worse
	soundFrom     = 45 // a brilliant move leaves at least this chance
	alreadyWon    = 97 // no need for brilliance when a quiet move wins as well
	sacrificeFrom = 2  // pawns given up: at least a rook for a minor piece
	settleAfter   = 4  // plies after taking the piece, when the material is counted
	fewChoices    = 3  // finding the right one among so few moves is no feat
)

// facts are what the review knows about a move besides the two evaluations around it.
type facts struct {
	second    *model.Score // second best move, from White's point of view; nil if unknown
	book      bool
	forced    bool
	obvious   bool // takes back, wins material by taking, mates at once, or had few rivals
	sacrifice bool
}

// classify names a move. after is the mover's chance once it is played, gap how much worse
// the second best move was, previousLoss what the opponent lost just before.
func classify(best bool, loss, after, gap, previousLoss float64, f facts) string {
	switch {
	case f.book && loss < lossMistake:
		return classBook
	case f.forced:
		return classForced
	case !best && loss >= lossMistake && previousLoss >= lossMistake && after >= soundFrom:
		return classMiss
	case !best && loss >= lossBlunder:
		return classBlunder
	case !best && loss >= lossMistake:
		return classMistake
	case !best && loss >= lossInaccuracy:
		return classInaccuracy
	case f.sacrifice && (best || loss < lossExcellent):
		return classBrilliant
	case best && !f.obvious && after >= 30 && gap >= onlyMoveGap:
		return classGreat
	case best:
		return classBest
	case loss < lossExcellent:
		return classExcellent
	}
	return classGood
}

// boardsOf replays the moves; nil if one is illegal (the engine reports that).
func boardsOf(pos position) ([]rules.Board, []rules.Move) {
	b, err := rules.Parse(pos.fen)
	if err != nil {
		return nil, nil
	}
	boards := []rules.Board{b}
	moves := make([]rules.Move, 0, len(pos.moves))
	for _, uci := range pos.moves {
		m, ok := b.Find(uci)
		if !ok {
			return nil, nil
		}
		b = b.Play(m)
		boards, moves = append(boards, b), append(moves, m)
	}
	return boards, moves
}

// bookLine follows the opening book from the first move on: how many moves are in it, and the
// name of the last position that has one.
func bookLine(boards []rules.Board) (name string, plies int) {
	for i := 1; i < len(boards); i++ {
		n, known := rules.Opening(boards[i])
		if !known {
			break
		}
		plies = i
		if n != "" {
			name = n
		}
	}
	return name, plies
}

// gather finds the facts that need no engine, and the name of the opening.
func gather(boards []rules.Board, moves []rules.Move, seconds []*model.Score) ([]facts, string) {
	out := make([]facts, len(moves))
	opening, bookPlies := bookLine(boards)
	for i, m := range moves {
		f := &out[i]
		f.second = seconds[i]
		choices := len(boards[i].Legal())
		f.forced = choices == 1
		f.book = i < bookPlies
		takesBack := i > 0 && m.To == moves[i-1].To && boards[i-1].Captures(moves[i-1]) > 0
		f.obvious = takesBack || choices <= fewChoices || boards[i].Wins(m) >= sacrificeFrom || len(boards[i+1].Legal()) == 0
	}
	return out, opening
}

// sacrifices asks the engine about the moves that leave a piece to be taken: it is only a
// sacrifice if the material does not come straight back.
func (s *Service) sacrifices(ctx context.Context, pos position, boards []rules.Board, moves []rules.Move, evals []model.PositionEval, all []facts) error {
	for i, m := range moves {
		white := boards[i].White
		before, after := chance(evals[i].Score, white), chance(evals[i+1].Score, white)
		best := evals[i].Best == pos.moves[i]
		f := &all[i]
		if f.book || f.forced || after < soundFrom || !best && before-after >= lossExcellent {
			continue
		}
		// Another move that wins as well: the second best one, or the best if this is not it.
		other := f.second
		if !best {
			other = &evals[i].Score
		}
		if other != nil && chance(*other, white) >= alreadyWon {
			continue
		}
		taking, gain := boards[i+1].Offer()
		if gain-boards[i].Captures(m) < sacrificeFrom {
			continue
		}
		taken := position{
			fen:   pos.fen,
			moves: append(append([]string{}, pos.moves[:i+1]...), taking.String()),
			white: white,
		}
		e, _, err := s.evaluate(ctx, taken, 16, 200)
		if err != nil {
			return err
		}
		// Material that every move loses is not given up, unless losing it mates.
		f.sacrifice = staysDown(boards[i], boards[i+1].Play(taking), e, white) && (e.Score.Mate != 0 || boards[i].Keeps(sacrificeFrom))
	}
	return nil
}

// staysDown reports whether the side that offered a piece is still behind on the deal
// when the dust settles, or mates.
func staysDown(before, taken rules.Board, e model.PositionEval, white bool) bool {
	if e.Score.Mate != 0 {
		return (e.Score.Mate > 0) == white
	}
	b := taken
	for i, uci := range e.PV {
		if i == settleAfter {
			break
		}
		m, ok := b.Find(uci)
		if !ok {
			break
		}
		b = b.Play(m)
	}
	lost := before.Material() - b.Material()
	if !white {
		lost = -lost
	}
	return lost >= sacrificeFrom
}

// chance is the winning chance of one side.
func chance(s model.Score, white bool) float64 {
	if white {
		return s.WinPercent()
	}
	return 100 - s.WinPercent()
}

// repeated reports whether the last position came up for the third time.
func repeated(boards []rules.Board) bool {
	name := func(b rules.Board) string { return b.Key() + b.Passant() }
	last, times := name(boards[len(boards)-1]), 0
	for _, b := range boards {
		if name(b) == last {
			times++
		}
	}
	return times >= 3
}
