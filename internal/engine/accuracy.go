package engine

import (
	"math"

	"chess/internal/model"
)

// The formulas below are Lichess's.

// winPercent is White's winning chance, 0..100.
func winPercent(s model.Score) float64 {
	switch {
	case s.Mate > 0:
		return 100
	case s.Mate < 0:
		return 0
	}
	return 50 + 50*(2/(1+math.Exp(-0.00368208*float64(s.Cp)))-1)
}

func moveAccuracy(winLoss float64) float64 {
	if winLoss <= 0 {
		return 100
	}
	return min(max(103.1668*math.Exp(-0.04354*winLoss)-3.1669, 0), 100)
}

// classify uses Lichess's 0.1, 0.2 and 0.3 on winning chances from -1 to 1, which are
// half as wide as win percentages.
// buildReview needs len(pos.moves)+1 evaluations; known holds the facts for each move, or
// is nil.
func buildReview(pos position, evals []model.PositionEval, known []facts) *model.GameReview {
	r := &model.GameReview{Positions: evals, Moves: make([]model.MoveReview, 0, len(pos.moves))}
	wins := make([]float64, len(evals))
	for i, e := range evals {
		wins[i] = winPercent(e.Score)
	}
	whiteStarts := pos.at(0).white
	previousLoss := 0.0
	for i, mv := range pos.moves {
		white := whiteStarts == (i%2 == 0)
		before, after := chance(evals[i].Score, white), chance(evals[i+1].Score, white)
		loss := max(before-after, 0)
		var f facts
		if known != nil {
			f = known[i]
		}
		gap := 0.0
		if f.second != nil {
			gap = before - chance(*f.second, white)
		}
		r.Moves = append(r.Moves, model.MoveReview{
			Ply:      i,
			Move:     mv,
			Class:    classify(mv == evals[i].Best, loss, after, gap, previousLoss, f),
			WinLoss:  loss,
			Accuracy: moveAccuracy(loss),
		})
		previousLoss = loss
	}
	r.WhiteAccuracy, r.BlackAccuracy = gameAccuracy(wins, r.Moves, whiteStarts)
	return r
}

// gameAccuracy is, for each side, the mean of the harmonic mean of its move accuracies
// and their mean weighted by how volatile the game was around each move.
func gameAccuracy(wins []float64, moves []model.MoveReview, whiteStarts bool) (white, black float64) {
	window := min(max(len(moves)/10, 2), 8)
	type sums struct{ n, weights, weighted, inverse float64 }
	var sides [2]sums
	for i, m := range moves {
		// The first windows are repeated, so there is one per move.
		from := max(i-(window-2), 0)
		weight := min(max(deviation(wins[from:min(from+window, len(wins))]), 0.5), 12)
		side := &sides[0]
		if whiteStarts != (i%2 == 0) {
			side = &sides[1]
		}
		side.n++
		side.weights += weight
		side.weighted += weight * m.Accuracy
		side.inverse += 1 / max(m.Accuracy, 1)
	}
	mean := func(s sums) float64 {
		if s.n == 0 {
			return 100
		}
		return min((s.weighted/s.weights+s.n/s.inverse)/2, 100)
	}
	return mean(sides[0]), mean(sides[1])
}

func deviation(xs []float64) float64 {
	var sum, squares float64
	for _, x := range xs {
		sum += x
	}
	mean := sum / float64(len(xs))
	for _, x := range xs {
		squares += (x - mean) * (x - mean)
	}
	return math.Sqrt(squares / float64(len(xs)))
}
