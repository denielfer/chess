// Package skills estimates how well somebody plays each side of chess, from reviewed games.
//
// Everything here is measured from the board, the moves and the score of each position, and
// from nothing else: the games of players of known rating, which the estimate compares with,
// have no more than that.
package skills

import (
	"errors"
	"fmt"

	"chess/internal/model"
	"chess/internal/rules"
)

// Aspects of the game. The names are stored with each assessment: never change them.
const (
	Overall    = "overall"
	Opening    = "opening"    // the first moves, known theory included
	Hanging    = "hanging"    // leaves material to be taken at once
	Punishing  = "punishing"  // right after a mistake of the opponent
	Positional = "positional" // nothing to take for either side, no check
	Pawns      = "pawns"      // quality of the pawn moves
	King       = "king"       // own king under fire
	Converting = "converting" // clearly better
	Holding    = "holding"    // worse, and still in the game
	Endgame    = "endgame"    // few pieces left
)

// Aspects lists them in the order of the screen; Overall comes first.
var Aspects = []string{
	Overall, Opening, Hanging, Punishing, Positional, Pawns, King, Converting, Holding, Endgame,
}

// Except for Pawns, an aspect is chosen by the position before the move and never by the
// move: otherwise the right move could leave its aspect, and only the mistakes would count.
const (
	openingFrom    = 4 // full moves
	openingTo      = 12
	opponentsError = 10 // points of winning chance
	punishFrom     = 30 // below this, there is no chance to miss
	hangingFrom    = 15 // below this, there is too little left to lose
	hangingLoss    = 10
	hangingPawns   = 2
	kingAttackers  = 2
	liveFrom       = 3 // outside 3..97 almost every move looks good
	liveTo         = 97
	betterFrom     = 70 // and up to 100: a won game can still be thrown away
	worseFrom      = 10
	worseTo        = 40
)

// Sample is one move of the player that says something about how they play.
type Sample struct {
	Ply     int
	Before  float64 // the player's winning chance before the move, 0..100
	Loss    float64 // what the move gave away
	Hung    bool    // it left material to be taken
	Aspects []string
}

// Measure goes through one game. scores[i] is the position before move i, and the last one is
// the final position; known says which of them the engine has judged.
func Measure(startFEN string, moves []string, scores []model.Score, known func(i int) bool, white bool) ([]Sample, error) {
	if len(scores) != len(moves)+1 {
		return nil, errors.New("the review does not match the moves of the game")
	}
	b, err := rules.Parse(startFEN)
	if err != nil {
		return nil, err
	}
	chance := func(i int, white bool) float64 {
		if w := scores[i].WinPercent(); white {
			return w
		} else {
			return 100 - w
		}
	}
	var out []Sample
	_, inBook := rules.Opening(b)
	inBook = inBook || startFEN == ""
	previousLoss := 0.0 // of the opponent's last move
	first := b.White
	for i, uci := range moves {
		m, ok := b.Find(uci)
		if !ok {
			return nil, fmt.Errorf("half-move %d is not possible", i+1)
		}
		after := b.Play(m)
		// The position decides, not the move: leaving the book is not held against the player more
		// than staying in it counts in their favour.
		theory := inBook
		if inBook {
			_, inBook = rules.Opening(after)
		}
		judged := known(i) && known(i+1)
		loss := 0.0
		if judged {
			loss = max(chance(i, b.White)-chance(i+1, b.White), 0)
		}
		if b.White != white {
			previousLoss = loss
			b = after
			continue
		}
		before := chance(i, white)
		if judged && len(b.Legal()) > 1 {
			full := (i + 2) / 2 // of the game, whoever started
			if !first {
				full = (i + 3) / 2
			}
			s := Sample{Ply: i, Before: before, Loss: loss}
			s.describe(b, after, m, full, theory, previousLoss)
			if len(s.Aspects) > 0 {
				out = append(out, s)
			}
		}
		b = after
	}
	return out, nil
}

func (s *Sample) describe(b, after rules.Board, m rules.Move, fullMove int, book bool, previousLoss float64) {
	add := func(aspect string, on bool) {
		if on {
			s.Aspects = append(s.Aspects, aspect)
		}
	}
	live := s.Before >= liveFrom && s.Before <= liveTo
	add(Opening, live && fullMove >= openingFrom && fullMove <= openingTo)
	if book {
		return
	}
	s.Hung = s.Loss >= hangingLoss && after.Gain()-b.Captures(m) >= hangingPawns
	endgame := isEndgame(b)
	calm := !b.InCheck() && b.Gain() == 0 && b.Passed().Gain() == 0

	add(Overall, live)
	add(Hanging, live && s.Before >= hangingFrom)
	add(Punishing, previousLoss >= opponentsError && s.Before >= punishFrom)
	add(Positional, live && calm && !endgame && fullMove > openingTo)
	// With a piece already under attack, a pawn move that lets it go is not about the pawn.
	add(Pawns, live && b.Kind(m) == 'p' && !b.InCheck() && b.Passed().Gain() < hangingPawns)
	add(King, live && b.Count('q', !b.White) > 0 && b.KingAttackers() >= kingAttackers)
	add(Converting, s.Before >= betterFrom)
	add(Holding, s.Before >= worseFrom && s.Before <= worseTo)
	add(Endgame, live && endgame)
}

// isEndgame: no queens and at most six pieces, or hardly any pieces at all.
func isEndgame(b rules.Board) bool {
	n := b.Pieces()
	return n <= 2 || n <= 6 && b.Count('q', true)+b.Count('q', false) == 0
}
