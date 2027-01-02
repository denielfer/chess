package skills

import (
	"cmp"
	_ "embed"
	"encoding/json"
	"math"
	"slices"
	"sync"

	"chess/internal/model"
)

const (
	// FullSet is how many games an assessment looks at.
	FullSet = 40
	// What an aspect needs before anything is said about it.
	fewMoves = 30
	fewGames = 5

	examples    = 4
	perGame     = 2 // examples of an aspect
	exampleLoss = 10
	// The scores of the app's Stockfish are larger than those in the reference, which another
	// version made. Without this every move seems to give more away, above all in endings.
	// "calibrate compare" measures it.
	engineScale = 0.9

	winning  = 80 // the player's chance, for the games that should have been won
	losing   = 20 // and for those that should have been lost
	punished = 5  // gives back no more than this after a mistake of the opponent
)

//go:embed reference.json
var referenceJSON []byte

// Load reads the reference that comes with the app.
var Load = sync.OnceValues(func() (*Reference, error) {
	var r Reference
	err := json.Unmarshal(referenceJSON, &r)
	return &r, err
})

// Assess needs reviewed games of the player, newest first. Games it cannot read are left out.
func Assess(ref *Reference, games []model.Game) model.Assessment {
	a := model.Assessment{GameIDs: []string{}, Weakest: []string{}}
	type measured struct {
		game    model.Game
		samples []Sample
	}
	var list []measured
	for _, g := range games {
		if g.Review == nil || g.PlayerColor == "" {
			continue
		}
		scores := make([]model.Score, len(g.Review.Positions))
		for i, p := range g.Review.Positions {
			scores[i] = p.Score
			if abs := max(p.Score.Cp, -p.Score.Cp); abs < model.MateCp {
				scores[i].Cp = int(math.Round(float64(p.Score.Cp) * engineScale))
			}
		}
		samples, err := Measure(g.StartFEN, g.Moves, scores, func(int) bool { return true }, g.PlayerColor == "white")
		if err != nil {
			continue
		}
		list = append(list, measured{g, samples})
		a.GameIDs = append(a.GameIDs, g.ID)
		switch points(g) {
		case 1:
			a.Won++
		case 0.5:
			a.Drawn++
		case 0:
			a.Lost++
		}
	}

	count := func(aspect string) *Counts {
		c := NewCounts()
		for _, m := range list {
			c.AddGame(m.samples, aspect)
		}
		return c
	}
	whole := count(Overall)
	var every []Sample
	for _, m := range list {
		every = append(every, m.samples...)
	}
	even := ref.Even(every)

	for _, aspect := range Aspects {
		t := ref.Aspects[aspect]
		r := model.SkillRating{Aspect: aspect, State: "few", Examples: []model.SkillExample{}}
		own := count(aspect)
		r.Moves, r.Games = own.Moves, own.Games
		for _, m := range list {
			r.Cost += ref.Extra(aspect, m.samples, even)
			chances, kept := tally(m.game, m.samples, aspect)
			r.Chances += chances
			r.Kept += kept
			for _, s := range m.samples {
				if s.About(aspect) && s.Loss >= exampleLoss && (aspect != Hanging || s.Hung) {
					r.Examples = append(r.Examples, model.SkillExample{
						GameID: m.game.ID, Ply: s.Ply, Move: m.game.Moves[s.Ply], Best: m.game.Review.Positions[s.Ply].Best,
						Before: round1(seen(m.game, s.Ply)), After: round1(seen(m.game, s.Ply+1)),
					})
				}
			}
		}
		r.Cost = round1(r.Cost / max(float64(r.Games), 1))
		slices.SortStableFunc(r.Examples, func(x, y model.SkillExample) int {
			return cmp.Compare(y.Before-y.After, x.Before-x.After)
		})
		r.Examples = pick(r.Examples)
		if whole.Enough() && own.Enough() {
			r.State = "unrated"
			if t.Rated {
				r.State = "rated"
				var before Belief
				if aspect != Overall {
					before = ref.Around(aspect, ref.Believe(Not(aspect), count(Not(aspect)), nil))
				}
				e := ref.Believe(aspect, own, before).Estimate()
				r.Elo, r.Low, r.High = round10(e.Median), round10(e.Low), round10(e.High)
			}
		}
		a.Aspects = append(a.Aspects, r)
		if r.State == "rated" && aspect != Overall {
			if sure, ok := ref.Weaker(aspect, own, count(Not(aspect))); ok && sure > ref.Sure {
				a.Weakest = append(a.Weakest, aspect)
			}
		}
	}
	cost := func(aspect string) float64 {
		r := a.Aspects[slices.Index(Aspects, aspect)]
		return r.Cost * float64(r.Games)
	}
	slices.SortStableFunc(a.Weakest, func(x, y string) int { return cmp.Compare(cost(y), cost(x)) })
	return a
}

// seen is the player's winning chance in a position as the rest of the app shows it.
func seen(g model.Game, position int) float64 {
	chance := g.Review.Positions[position].Score.WinPercent()
	if g.PlayerColor == "black" {
		return 100 - chance
	}
	return chance
}

// pick takes the first ones, but not all from the same game: a habit shows in several.
func pick(all []model.SkillExample) []model.SkillExample {
	out := []model.SkillExample{}
	from := map[string]int{}
	for _, e := range all {
		if len(out) < examples && from[e.GameID] < perGame {
			from[e.GameID]++
			out = append(out, e)
		}
	}
	return out
}

// points of the player; -1 when the game has no result.
func points(g model.Game) float64 {
	switch {
	case g.Result == "1/2-1/2":
		return 0.5
	case g.Result != "1-0" && g.Result != "0-1":
		return -1
	case (g.Result == "1-0") == (g.PlayerColor == "white"):
		return 1
	}
	return 0
}

func tally(g model.Game, samples []Sample, aspect string) (chances, kept int) {
	won := points(g)
	for _, s := range samples {
		if !s.About(aspect) {
			continue
		}
		switch aspect {
		case Hanging:
			if s.Hung {
				chances++
			}
		case Punishing:
			chances++
			if s.Loss < punished {
				kept++
			}
		case Converting:
			if s.Before >= winning && won >= 0 {
				if won == 1 {
					return 1, 1
				}
				return 1, 0
			}
		case Holding:
			if s.Before <= losing && won >= 0 {
				if won > 0 {
					return 1, 1
				}
				return 1, 0
			}
		}
	}
	return chances, kept
}

func round1(v float64) float64 { return math.Round(v*10) / 10 }
func round10(v float64) int    { return int(math.Round(v/10)) * 10 }
