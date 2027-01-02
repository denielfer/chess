package skills

import (
	"math"
	"slices"
	"strings"
)

// Limits between the classes of a move by what it gave away, and between the classes of
// positions by the chance the player had. Both are in points of winning chance.
var (
	lossLimits   = []float64{1, 2, 5, 10, 15, 25}
	beforeLimits = []float64{10, 20, 35, 50, 65, 80, 90, 97}
	// What a move of each class gives away, more or less.
	typicalLoss = []float64{0.2, 1.4, 3.2, 7.2, 12.3, 19.5, 42}
)

const typicalHanging = 30

var (
	lossClasses   = len(lossLimits) + 1
	beforeClasses = len(beforeLimits) + 1
)

func classOf(limits []float64, v float64) int {
	i := 0
	for i < len(limits) && v >= limits[i] {
		i++
	}
	return i
}

// Not names what is left of the game without an aspect, to compare the aspect with.
func Not(aspect string) string { return "not " + aspect }

// About reports whether the move says something about an aspect, or about the rest (Not).
func (s Sample) About(aspect string) bool {
	if rest, ok := strings.CutPrefix(aspect, "not "); ok {
		if rest == Hanging { // is about every move: what it compares with is how good they are
			return s.About(Overall)
		}
		return s.About(Overall) && !s.About(rest)
	}
	return slices.Contains(s.Aspects, aspect)
}

// outcome is the class of a move in one aspect.
func (s Sample) outcome(aspect string) int {
	if aspect == Hanging {
		if s.Hung {
			return 1
		}
		return 0
	}
	return classOf(lossLimits, s.Loss)
}

// Counts says how often each outcome came up, for each class of position.
type Counts struct {
	Of    [][]float64
	Moves int
	Games int     // that have such moves
	pairs float64 // of moves of the same game, both ways
}

// NewCounts returns empty counts.
func NewCounts() *Counts {
	c := &Counts{Of: make([][]float64, beforeClasses)}
	for i := range c.Of {
		c.Of[i] = make([]float64, lossClasses)
	}
	return c
}

// AddGame counts the moves of one game that say something about an aspect.
func (c *Counts) AddGame(samples []Sample, aspect string) {
	n := 0
	for _, s := range samples {
		if s.About(aspect) {
			c.Of[classOf(beforeLimits, s.Before)][s.outcome(aspect)]++
			n++
		}
	}
	c.Moves += n
	c.pairs += float64(n * (n - 1))
	if n > 0 {
		c.Games++
	}
}

// Enough reports whether there is enough to say something.
func (c *Counts) Enough() bool { return c.Moves >= fewMoves && c.Games >= fewGames }

// weight of each move. The moves of a game resemble each other (alike, 0 to 1), so that many of
// one game say less than as many of several. All weigh the same: if those of long games weighed
// less, a mistake that ends a game early would count for more than it does in the tables.
func (c *Counts) weight(alike float64) float64 {
	if c.Moves == 0 {
		return 1
	}
	return 1 / (1 + alike*c.pairs/float64(c.Moves))
}

// Table is how players of each rating move in one aspect: Chance[position][rating][outcome].
type Table struct {
	Chance [][][]float64 `json:"chance"`
	// Alike is how much the moves of one game resemble each other, 0 to 1.
	Alike float64 `json:"alike"`
	// Spread is how far players usually are from their own level in this aspect, in points.
	Spread float64 `json:"spread"`
	// Rated is false when tests showed that these moves do not tell ratings apart, or say no more
	// than the overall level does.
	Rated bool `json:"rated"`
}

// Reference is what the games of players of known rating say.
type Reference struct {
	Ratings []float64 `json:"ratings"` // the points of Chance; between them it is interpolated
	// Sure is how likely an aspect must be below the rest of the game to be called a weakness.
	Sure    float64          `json:"sure"`
	Aspects map[string]Table `json:"aspects"`
}

// Estimate is a rating with the interval that holds it in 80% of the cases.
type Estimate struct{ Median, Low, High float64 }

const (
	gridFrom   = 400
	gridTo     = 2800
	gridStep   = 10
	gridPoints = (gridTo-gridFrom)/gridStep + 1
)

// Belief is the probability of each rating of the grid.
type Belief []float64

// Believe weighs each rating by how well its players match these counts. before is what there
// was to believe without them, or nil.
func (r *Reference) Believe(aspect string, c *Counts, before Belief) Belief {
	logs := make(Belief, gridPoints)
	for g := range logs {
		logs[g] = r.Likelihood(aspect, c, float64(gridFrom+g*gridStep))
	}
	top := slices.Max(logs)
	for g := range logs {
		logs[g] = math.Exp(logs[g] - top)
		if before != nil {
			logs[g] *= before[g]
		}
	}
	return logs.whole()
}

// Around is what the rest of the game lets one believe of an aspect: about the same rating,
// less surely, because players are not equally good at everything.
func (r *Reference) Around(aspect string, rest Belief) Belief {
	spread := r.Aspects[aspect].Spread
	out := make(Belief, gridPoints)
	for g, p := range rest {
		for h := range out {
			z := float64((h-g)*gridStep) / spread
			out[h] += p * math.Exp(-z*z/2)
		}
	}
	return out.whole()
}

// whole makes the probabilities add up to one.
func (b Belief) whole() Belief {
	sum := 0.0
	for _, p := range b {
		sum += p
	}
	for g := range b {
		b[g] /= sum
	}
	return b
}

// Likelihood is the logarithm of how likely these counts are for a player of this rating,
// softened because the moves of a game are not independent of each other.
func (r *Reference) Likelihood(aspect string, c *Counts, rating float64) float64 {
	sum := 0.0
	for p, outcomes := range c.Of {
		for o, n := range outcomes {
			if n > 0 {
				sum += n * math.Log(r.chance(aspect, p, o, rating))
			}
		}
	}
	return sum * c.weight(r.Aspects[aspect].Alike)
}

func (r *Reference) chance(aspect string, position, outcome int, rating float64) float64 {
	last := len(r.Ratings) - 1
	low := 0
	for low < last-1 && r.Ratings[low+1] <= rating {
		low++
	}
	share := (rating - r.Ratings[low]) / (r.Ratings[low+1] - r.Ratings[low])
	share = min(max(share, 0), 1)
	t := r.Aspects[aspect].Chance[position]
	return t[low][outcome]*(1-share) + t[low+1][outcome]*share
}

// Extra is how many points of winning chance these moves gave away beyond what players of
// this rating give away in the same positions; negative when it is less.
func (r *Reference) Extra(aspect string, samples []Sample, rating float64) float64 {
	typical := typicalLoss
	if aspect == Hanging {
		typical = []float64{0, typicalHanging}
	}
	sum := 0.0
	for _, s := range samples {
		if !s.About(aspect) {
			continue
		}
		sum += typical[s.outcome(aspect)]
		for o, loss := range typical {
			sum -= loss * r.chance(aspect, classOf(beforeLimits, s.Before), o, rating)
		}
	}
	return sum
}

// Even is the rating at which all the moves together cost what is usual. It is near the overall
// estimate, which looks at how often each kind of mistake comes up and not at their sum. Costs
// are measured from here, so that those of the aspects are above and below zero.
func (r *Reference) Even(samples []Sample) float64 {
	best, least := 0.0, math.Inf(1)
	for rating := float64(gridFrom); rating <= gridTo; rating += gridStep {
		if off := math.Abs(r.Extra(Overall, samples, rating)); off < least {
			best, least = rating, off
		}
	}
	return best
}

// Estimate sums a belief up.
func (b Belief) Estimate() Estimate {
	return Estimate{Median: b.quantile(0.5), Low: b.quantile(0.1), High: b.quantile(0.9)}
}

// quantile is the rating below which this much of the belief lies.
func (b Belief) quantile(q float64) float64 {
	sum := 0.0
	for g, p := range b {
		if p > 0 && sum+p >= q {
			return min(max(gridFrom+(float64(g)+(q-sum)/p-0.5)*gridStep, gridFrom), gridTo)
		}
		sum += p
	}
	return gridTo
}

// Below is the chance that a rating with this belief is under one with the other.
func (b Belief) Below(other Belief) float64 {
	sum, over := 0.0, 1.0
	for g := range b {
		over -= other[g]
		sum += b[g] * (over + other[g]/2)
	}
	return sum
}

// Weaker is how likely the player is to be worse in an aspect than in the rest of the game. ok
// is false when one of them has too few moves, or the aspect has no rating.
func (r *Reference) Weaker(aspect string, own, rest *Counts) (sure float64, ok bool) {
	if !r.Aspects[aspect].Rated || !own.Enough() || !rest.Enough() {
		return 0, false
	}
	return r.Believe(aspect, own, nil).Below(r.Believe(Not(aspect), rest, nil)), true
}
