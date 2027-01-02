// Calibrate makes reference.json, what the assessment compares the player with, from the
// games that lichess.org publishes (database.lichess.org, public domain):
//
//	calibrate read games.gob < games.pgn    measures the games
//	calibrate fit games.gob reference.json  makes the tables and tests them
//	calibrate judge 40 both.gob < games.pgn        judges some games with the app's engine (CHESS_ENGINE)
//	calibrate compare both.gob reference.json 1    compares it with the one that judged the database,
//	                                               with the scores of the app times this number
package main

import (
	"encoding/gob"
	"encoding/json"
	"fmt"
	"os"
	"runtime"
	"slices"
	"strconv"
	"sync"

	"chess/internal/skills"
)

// side is what one player did in one game.
type side struct {
	Player  string
	Rating  int
	Samples []skills.Sample
}

func main() {
	var err error
	switch {
	case len(os.Args) == 3 && os.Args[1] == "read":
		err = read(os.Args[2])
	case len(os.Args) == 4 && os.Args[1] == "fit":
		err = fit(os.Args[2], os.Args[3])
	case len(os.Args) == 4 && os.Args[1] == "judge":
		n, _ := strconv.Atoi(os.Args[2])
		err = judge(n, os.Args[3])
	case len(os.Args) == 5 && os.Args[1] == "compare":
		scale, _ := strconv.ParseFloat(os.Args[4], 64)
		err = compare(os.Args[2], os.Args[3], scale)
	case len(os.Args) == 3 && os.Args[1] == "pairs":
		err = pairs(os.Args[2])
	default:
		err = fmt.Errorf("usage: calibrate read FILE < PGN | calibrate fit FILE REFERENCE | calibrate judge GAMES FILE < PGN | calibrate compare FILE REFERENCE SCALE")
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func readReference(path string) (*skills.Reference, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	var ref skills.Reference
	return &ref, json.Unmarshal(data, &ref)
}

func read(path string) error {
	games := make(chan rawGame, 256)
	var mu sync.Mutex
	var sides []side
	used, bad := 0, 0
	var wg sync.WaitGroup
	for range max(1, runtime.NumCPU()-2) {
		wg.Go(func() {
			for raw := range games {
				p, ok := raw.parse()
				var found []side
				for c := 0; ok && c < 2; c++ {
					samples, err := skills.Measure("", p.moves, p.scores, p.judged, c == 0)
					if err != nil {
						ok = false
						break
					}
					name := p.white
					if c == 1 {
						name = p.black
					}
					samples = slices.DeleteFunc(samples, func(s skills.Sample) bool { return p.hurried[s.Ply] })
					found = append(found, side{name, p.ratings[c], samples})
				}
				mu.Lock()
				if ok {
					used++
					sides = append(sides, found...)
				} else {
					bad++
				}
				mu.Unlock()
			}
		})
	}
	seen, err := readGames(os.Stdin, games)
	close(games)
	wg.Wait()
	fmt.Printf("%d games seen, %d used, %d short or unreadable, input ended with: %v\n", seen, used, bad, err)
	f, err := os.Create(path)
	if err != nil {
		return err
	}
	defer f.Close()
	return gob.NewEncoder(f).Encode(sides)
}
