package main

import (
	"encoding/gob"
	"encoding/json"
	"fmt"
	"hash/fnv"
	"math"
	"math/rand/v2"
	"os"
	"slices"
	"sync"

	"chess/internal/skills"
)

const (
	firstPoint = 400
	lastPoint  = 2800
	pointStep  = 200
	fullSet    = 40 // games in an assessment
	fewGames   = 14
	worstError = 300 // points; an aspect with more than this gets no rating
	falseAlarm = 0.2 // how many balanced players may be told that they have a weakness
)

// group says what a player's games are used for, so that nobody is both measured and measured
// against: 0 to 5 make the tables, 6 and 7 set the weights, 8 and 9 test the result.
func group(player string) int {
	h := fnv.New32a()
	h.Write([]byte(player))
	return int(h.Sum32() % 10)
}

func fit(from, to string) error {
	f, err := os.Open(from)
	if err != nil {
		return err
	}
	defer f.Close()
	var all []side
	if err := gob.NewDecoder(f).Decode(&all); err != nil {
		return err
	}
	var train, tune, test []side
	for _, s := range all {
		switch g := group(s.Player); {
		case g < 6:
			train = append(train, s)
		case g < 8:
			tune = append(tune, s)
		default:
			test = append(test, s)
		}
	}
	fmt.Printf("sides: %d for the tables, %d for the weights, %d for the test\n", len(train), len(tune), len(test))
	ref := &skills.Reference{Aspects: map[string]skills.Table{}}
	for r := firstPoint; r <= lastPoint; r += pointStep {
		ref.Ratings = append(ref.Ratings, float64(r))
	}
	names := slices.Clone(skills.Aspects)
	for _, aspect := range skills.Aspects[1:] {
		names = append(names, skills.Not(aspect))
	}
	each(names, func(name string) skills.Table {
		t := table(train, name, ref.Ratings)
		// The least resemblance whose 80% interval holds the true rating in 80% of the cases.
		lo, hi := 0.0, 1.0
		for range 7 {
			t.Alike = (lo + hi) / 2
			one := &skills.Reference{Ratings: ref.Ratings, Aspects: map[string]skills.Table{name: t}}
			if try(one, tune, name, fullSet).inside >= 0.8 {
				hi = t.Alike
			} else {
				lo = t.Alike
			}
		}
		t.Alike = hi
		return t
	}, ref.Aspects)
	fmt.Println("people made up from games of others of the same rating, with no help from the overall level:")
	fmt.Printf("%-11s %5s | %5s %5s %5s %6s | %5s %6s | %s\n", "aspect", "moves", "alike", "bias", "error", "inside", "error", "inside", "median at 1000, 1400, 1800, 2200")
	for _, aspect := range skills.Aspects {
		t := ref.Aspects[aspect]
		// Nothing is decided by the games of the test.
		own := false
		t.Spread, own = spread(ref, tune, aspect, "set by")
		t.Rated = own && try(ref, tune, aspect, fullSet).error <= worstError
		ref.Aspects[aspect] = t
		r, few := try(ref, test, aspect, fullSet), try(ref, test, aspect, fewGames)
		fmt.Printf("%-11s %5.0f | %5.2f %+5.0f %5.0f %5.0f%% | %5.0f %5.0f%% | %v\n",
			aspect, r.moves, t.Alike, r.bias, r.error, 100*r.inside, few.error, 100*few.inside, r.curve)
	}
	for _, aspect := range skills.Aspects[1:] {
		spread(ref, test, aspect, "test on")
	}
	fmt.Println("with the rest of the game to lean on, as in the app, 40 and 14 games:")
	for _, aspect := range skills.Aspects[1:] {
		fmt.Printf("%-11s", aspect)
		for _, games := range []int{fullSet, fewGames} {
			n, inside, off := 0.0, 0.0, 0.0
			pretend(test, games, 30, rand.New(rand.NewPCG(5, 6)), func(_ int, truth float64, set []side) {
				counts := count(set, aspect)
				if !counts.Enough() {
					return
				}
				rest := ref.Believe(skills.Not(aspect), count(set, skills.Not(aspect)), nil)
				e := ref.Believe(aspect, counts, ref.Around(aspect, rest)).Estimate()
				n++
				off += (e.Median - truth) * (e.Median - truth)
				if truth >= e.Low && truth <= e.High {
					inside++
				}
			})
			fmt.Printf("  error %.0f, inside %.0f%%", math.Sqrt(off/n), 100*inside/n)
		}
		fmt.Println()
	}
	alarms(ref, tune, test)
	for name, t := range ref.Aspects { // short numbers keep the file small
		for _, a := range t.Chance {
			for _, b := range a {
				for i := range b {
					b[i] = math.Round(b[i]*1e5) / 1e5
				}
			}
		}
		t.Alike = math.Round(t.Alike*1000) / 1000
		ref.Aspects[name] = t
	}
	data, err := json.Marshal(ref)
	if err != nil {
		return err
	}
	return os.WriteFile(to, append(data, '\n'), 0o644)
}

// table fits, for each class of position, how the chance of each outcome changes with the
// rating: a multinomial logistic regression. It is a straight line on purpose: with the
// square of the rating too, mistakes became more likely again for the highest ratings.
func table(sides []side, aspect string, ratings []float64) skills.Table {
	classes := map[int]*skills.Counts{}
	for _, s := range sides {
		r := (s.Rating + 12) / 25 * 25
		if classes[r] == nil {
			classes[r] = skills.NewCounts()
		}
		classes[r].AddGame(s.Samples, aspect)
	}
	var t skills.Table
	empty := skills.NewCounts()
	outcomes := len(empty.Of[0])
	if aspect == skills.Hanging {
		outcomes = 2
	}
	for p := range empty.Of {
		var xs []float64
		var ns [][]float64
		for r, c := range classes {
			xs = append(xs, scale(float64(r)))
			ns = append(ns, c.Of[p][:outcomes])
		}
		w := softmax(xs, ns, outcomes)
		byRating := make([][]float64, len(ratings))
		for i, r := range ratings {
			byRating[i] = chances(w, scale(r), outcomes)
		}
		t.Chance = append(t.Chance, byRating)
	}
	return t
}

func scale(rating float64) float64 { return (rating - 1600) / 500 }

// chances never gives an outcome no chance at all: one strange move must not rule a rating out.
func chances(w []float64, x float64, outcomes int) []float64 {
	out := make([]float64, outcomes)
	sum := 1.0
	out[0] = 1
	for o := 1; o < outcomes; o++ {
		k := 2 * (o - 1)
		out[o] = math.Exp(min(max(w[k]+w[k+1]*x, -12), 12))
		sum += out[o]
	}
	for o := range out {
		out[o] = (out[o]/sum + 1e-4) / (1 + 1e-4*float64(outcomes))
	}
	return out
}

// softmax finds the weights by Newton's method, with a light pull towards zero.
func softmax(xs []float64, ns [][]float64, outcomes int) []float64 {
	size := 2 * (outcomes - 1)
	w := make([]float64, size)
	for range 30 {
		grad := make([]float64, size)
		hess := make([][]float64, size)
		for i := range hess {
			hess[i] = make([]float64, size)
			pull := 0.1
			if i%2 > 0 {
				pull = 3
			}
			hess[i][i] = pull
			grad[i] = -pull * w[i]
		}
		for c, x := range xs {
			n := 0.0
			for _, v := range ns[c] {
				n += v
			}
			if n == 0 {
				continue
			}
			p := chances(w, x, outcomes)
			basis := [2]float64{1, x}
			for a := 1; a < outcomes; a++ {
				for i := range basis {
					grad[2*(a-1)+i] += basis[i] * (ns[c][a] - n*p[a])
				}
				for b := 1; b < outcomes; b++ {
					v := -p[a] * p[b]
					if a == b {
						v += p[a]
					}
					for i := range basis {
						for j := range basis {
							hess[2*(a-1)+i][2*(b-1)+j] += n * v * basis[i] * basis[j]
						}
					}
				}
			}
		}
		step := solve(hess, grad)
		largest := 0.0
		for i := range w {
			d := min(max(step[i], -1), 1)
			w[i] += d
			largest = max(largest, math.Abs(d))
		}
		if largest < 1e-6 {
			break
		}
	}
	return w
}

// solve is Gaussian elimination with pivoting.
func solve(a [][]float64, b []float64) []float64 {
	n := len(b)
	x := slices.Clone(b)
	for c := range n {
		top := c
		for r := c + 1; r < n; r++ {
			if math.Abs(a[r][c]) > math.Abs(a[top][c]) {
				top = r
			}
		}
		a[c], a[top], x[c], x[top] = a[top], a[c], x[top], x[c]
		for r := c + 1; r < n; r++ {
			f := a[r][c] / a[c][c]
			for k := c; k < n; k++ {
				a[r][k] -= f * a[c][k]
			}
			x[r] -= f * x[c]
		}
	}
	for c := n - 1; c >= 0; c-- {
		for k := c + 1; k < n; k++ {
			x[c] -= a[c][k] * x[k]
		}
		x[c] /= a[c][c]
	}
	return x
}

type result struct {
	moves, bias, error, inside float64
	curve                      []int
}

// each works the tables out side by side.
func each(names []string, work func(string) skills.Table, into map[string]skills.Table) {
	var mu sync.Mutex
	var wg sync.WaitGroup
	for _, name := range names {
		wg.Go(func() {
			t := work(name)
			mu.Lock()
			into[name] = t
			mu.Unlock()
		})
	}
	wg.Wait()
}

// pretend makes up players from games of different people of nearly the same rating, whose
// level is then the same in everything.
func pretend(sides []side, games, times int, rng *rand.Rand, use func(centre int, truth float64, set []side)) {
	for centre := 800; centre <= 2200; centre += 100 {
		var near []side
		for _, s := range sides {
			if s.Rating >= centre-50 && s.Rating < centre+50 {
				near = append(near, s)
			}
		}
		if len(near) < 2*games {
			continue
		}
		for range times {
			set := make([]side, games)
			truth := 0.0
			for i, n := range rng.Perm(len(near))[:games] {
				set[i] = near[n]
				truth += float64(set[i].Rating) / float64(games)
			}
			use(centre, truth, set)
		}
	}
}

func count(set []side, aspect string) *skills.Counts {
	c := skills.NewCounts()
	for _, s := range set {
		c.AddGame(s.Samples, aspect)
	}
	return c
}

// try looks at how well the estimate finds the rating of made-up players.
func try(ref *skills.Reference, sides []side, aspect string, games int) result {
	var res result
	n := 0.0
	medians := map[int][]float64{}
	pretend(sides, games, 60, rand.New(rand.NewPCG(1, 2)), func(centre int, truth float64, set []side) {
		counts := count(set, aspect)
		if !counts.Enough() {
			return
		}
		e := ref.Believe(aspect, counts, nil).Estimate()
		res.moves += float64(counts.Moves)
		res.bias += e.Median - truth
		res.error += (e.Median - truth) * (e.Median - truth)
		if truth >= e.Low && truth <= e.High {
			res.inside++
		}
		medians[centre] = append(medians[centre], e.Median)
		n++
	})
	if n == 0 {
		return result{}
	}
	for centre := 1000; centre <= 2200; centre += 400 {
		if m := medians[centre]; len(m) > 0 {
			slices.Sort(m)
			res.curve = append(res.curve, int(m[len(m)/2]))
		}
	}
	res.moves /= n
	res.bias /= n
	res.error = math.Sqrt(res.error / n)
	res.inside /= n
	return res
}

// spread asks real players with many games whether an aspect says more than the overall level:
// is what sets it apart in half of their games still there in the other half? What the halves
// share is how far apart the two levels really are. own is false when the aspect of one half
// foretells the other no better than the overall level: a rating would only pretend to say more.
func spread(ref *skills.Reference, sides []side, aspect, what string) (points float64, own bool) {
	const unknown = 150
	if aspect == skills.Overall {
		return 0, true
	}
	var ratings, a, b []float64
	gain, tested := 0.0, 0.0
	for _, list := range regulars(sides) {
		var halves [2][]side
		rating := 0.0
		for i, s := range list {
			halves[i%2] = append(halves[i%2], s)
			rating += float64(s.Rating) / float64(len(list))
		}
		var own, rest, all [2]*skills.Counts
		enough := true
		for h, half := range halves {
			own[h], rest[h], all[h] = count(half, aspect), count(half, skills.Not(aspect)), count(half, skills.Overall)
			enough = enough && own[h].Moves >= 20 && rest[h].Moves >= 20
		}
		if !enough {
			continue
		}
		var d [2]float64
		for h := range 2 {
			mine := ref.Believe(aspect, own[h], nil).Estimate()
			d[h] = mine.Median - ref.Believe(skills.Not(aspect), rest[h], nil).Estimate().Median
			// Does the aspect in one half foretell the other better than all the moves together do?
			level := ref.Believe(skills.Overall, all[h], nil).Estimate().Median
			sd := max((mine.High-mine.Low)/2.56, 1)
			guess := level + unknown*unknown/(unknown*unknown+sd*sd)*(mine.Median-level)
			gain += ref.Likelihood(aspect, own[1-h], guess) - ref.Likelihood(aspect, own[1-h], level)
			tested++
		}
		ratings, a, b = append(ratings, rating), append(a, d[0]), append(b, d[1])
	}
	if len(a) < 30 {
		fmt.Printf("%-11s %s %d regular players: too few, spread unknown\n", aspect, what, len(a))
		return unknown, false
	}
	// An estimate from few moves leans to the middle of the scale. What the rating explains is that.
	a, b = without(ratings, a), without(ratings, b)
	shared := covariance(a, b)
	fmt.Printf("%-11s %s %4d regular players: correlation %+.2f, shared %.0f points, gain in foretelling %+.3f a player\n",
		aspect, what, len(a), shared/math.Sqrt(covariance(a, a)*covariance(b, b)), math.Sqrt(max(shared, 0)), gain/tested)
	return math.Round(min(max(math.Sqrt(max(shared, 0)), 50), 400)), gain > 0
}

// without takes out of ys what a straight line through xs explains.
func without(xs, ys []float64) []float64 {
	slope := covariance(xs, ys) / covariance(xs, xs)
	out := make([]float64, len(ys))
	for i := range ys {
		out[i] = ys[i] - slope*xs[i]
	}
	return out
}

func regulars(all []side) map[string][]side {
	people := map[string][]side{}
	for _, s := range all {
		people[s.Player] = append(people[s.Player], s)
	}
	for name, list := range people {
		if len(list) < 6 {
			delete(people, name)
		}
	}
	return people
}

// alarms sets how sure the assessment must be before it speaks of a weakness: players who are
// equally good at everything should seldom hear of one.
func alarms(ref *skills.Reference, tune, test []side) {
	highest := func(sides []side, games int) []float64 {
		var tops []float64
		rng := rand.New(rand.NewPCG(3, 4))
		pretend(sides, games, 40, rng, func(_ int, _ float64, set []side) {
			tops = append(tops, 0)
			for _, aspect := range skills.Aspects[1:] {
				if sure, ok := ref.Weaker(aspect, count(set, aspect), count(set, skills.Not(aspect))); ok {
					tops[len(tops)-1] = max(tops[len(tops)-1], sure)
				}
			}
		})
		slices.Sort(tops)
		return tops
	}
	tops := highest(tune, fullSet)
	if len(tops) == 0 {
		ref.Sure = 0.95
		return
	}
	ref.Sure = math.Ceil(1000*tops[int(float64(len(tops))*(1-falseAlarm))]) / 1000
	for _, games := range []int{fullSet, fewGames} {
		tops = highest(test, games)
		i, _ := slices.BinarySearch(tops, ref.Sure)
		fmt.Printf("weakness when surer than %.3f: %.0f%% of balanced players with %d games hear of one\n", ref.Sure, 100-100*float64(i)/float64(len(tops)), games)
	}
}

func covariance(a, b []float64) float64 {
	n := float64(len(a))
	var ma, mb, sum float64
	for i := range a {
		ma += a[i] / n
		mb += b[i] / n
	}
	for i := range a {
		sum += (a[i] - ma) * (b[i] - mb) / n
	}
	return sum
}
