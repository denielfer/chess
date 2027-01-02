package main

import (
	"context"
	"encoding/gob"
	"fmt"
	"io"
	"math"
	"math/rand/v2"
	"os"

	"chess/internal/engine"
	"chess/internal/model"
	"chess/internal/rules"
	"chess/internal/skills"
)

// twice is a game as judged by the database and by the app's own engine.
type twice struct {
	White, Black string
	Ratings      [2]int
	Moves        []string
	Known        []bool // by the database
	Theirs, Ours []model.Score
}

// judge has the app's engine go through some games of the database, as it does with the
// player's. It writes each one as it is done: this takes long.
func judge(wanted int, path string) error {
	games := make(chan rawGame, 16)
	go func() {
		_, _ = readGames(os.Stdin, games)
		close(games)
	}()
	f, err := os.Create(path)
	if err != nil {
		return err
	}
	defer f.Close()
	out := gob.NewEncoder(f)
	s := engine.NewService(os.Getenv("CHESS_ENGINE"), func() model.Settings { return model.Settings{HashMB: 1024} }, func(string, any) {}, nil)
	defer s.ServiceShutdown()
	seen, done := 0, 0
	for raw := range games {
		if done == wanted {
			break
		}
		if seen++; seen%23 != 0 { // not all from the same hour
			continue
		}
		p, ok := raw.parse()
		if !ok {
			continue
		}
		review, err := engine.ReviewQuietly(context.Background(), s, "", p.moves, 300, func() {})
		if err != nil {
			return err
		}
		local := make([]model.Score, len(review.Positions))
		for i, e := range review.Positions {
			local[i] = e.Score
		}
		if err := out.Encode(twice{p.white, p.black, p.ratings, p.moves, p.known, p.scores, local}); err != nil {
			return err
		}
		done++
	}
	fmt.Println(done, "games")
	return nil
}

// compare shows how far the judgement of the app's engine is from the one that made the tables.
func compare(from, reference string, scale float64) error {
	ref, err := readReference(reference)
	if err != nil {
		return err
	}
	f, err := os.Open(from)
	if err != nil {
		return err
	}
	defer f.Close()
	var sides [2][]side
	in := gob.NewDecoder(f)
	for {
		var t twice
		if err := in.Decode(&t); err == io.EOF || err == io.ErrUnexpectedEOF {
			break
		} else if err != nil {
			return err
		}
		for i := range t.Ours {
			if abs := max(t.Ours[i].Cp, -t.Ours[i].Cp); abs < model.MateCp {
				t.Ours[i].Cp = int(math.Round(float64(t.Ours[i].Cp) * scale))
			}
		}
		for c, name := range []string{t.White, t.Black} {
			for k, scores := range [][]model.Score{t.Theirs, t.Ours} {
				samples, err := skills.Measure("", t.Moves, scores, func(i int) bool { return t.Known[i] }, c == 0)
				if err != nil {
					return err
				}
				sides[k] = append(sides[k], side{name, t.Ratings[c], samples})
			}
		}
	}
	rating := 0.0
	for _, s := range sides[0] {
		rating += float64(s.Rating) / float64(len(sides[0]))
	}
	fmt.Printf("%d games of players rated %.0f on average\n", len(sides[0])/2, rating)
	for k, name := range []string{"database", "app"} {
		lost, n := 0.0, 0.0
		for _, s := range sides[k] {
			for _, x := range s.Samples {
				if x.About(skills.Overall) {
					lost += x.Loss
					n++
				}
			}
		}
		fmt.Printf("%-9s %.3f points given away a move\n", name, lost/n)
	}
	for _, a := range skills.Aspects {
		x := ref.Believe(a, count(sides[0], a), nil).Estimate()
		y := ref.Believe(a, count(sides[1], a), nil).Estimate()
		// The same with games drawn again and again: how much of the difference may be chance.
		var all, squares float64
		const times = 60
		for range times {
			var drawn [2][]side
			for range sides[0] {
				i := rand.IntN(len(sides[0]))
				drawn[0], drawn[1] = append(drawn[0], sides[0][i]), append(drawn[1], sides[1][i])
			}
			d := ref.Believe(a, count(drawn[1], a), nil).Estimate().Median - ref.Believe(a, count(drawn[0], a), nil).Estimate().Median
			all += d / times
			squares += d * d / times
		}
		fmt.Printf("%-11s database %4.0f, app %4.0f, difference %+4.0f, give or take %.0f\n", a, x.Median, y.Median, y.Median-x.Median, math.Sqrt(max(squares-all*all, 0)))
	}
	return nil
}

// pairs writes every position that both have judged: pieces left, database, app.
func pairs(from string) error {
	f, err := os.Open(from)
	if err != nil {
		return err
	}
	defer f.Close()
	in := gob.NewDecoder(f)
	for {
		var t twice
		if err := in.Decode(&t); err != nil {
			return nil // the end, or the one being written
		}
		b, _ := rules.Parse("")
		for i := range t.Theirs {
			if i > 0 {
				m, _ := b.Find(t.Moves[i-1])
				b = b.Play(m)
			}
			if t.Known[i] && i > 0 {
				fmt.Println(b.Pieces(), t.Theirs[i].Cp, t.Theirs[i].Mate, t.Ours[i].Cp, t.Ours[i].Mate)
			}
		}
	}
}
