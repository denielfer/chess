// Coach shows the assessment of the Skills page and checks chess claims, for a conversation
// about the results: what it prints about a position comes from the rules and from Stockfish.
// It only reads the app's data folder.
//
//	coach assessment            the latest assessment, and the ratings of the ones before
//	coach games                 the games that the latest assessment looked at
//	coach game ID               the moves of a stored game with the winning chances
//	coach check ID PLY [LINE]   a position of a game (PLY moves have been played), or
//	coach check "FEN" [LINE]    any position; LINE is a list of moves to play from there
package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"

	"chess/internal/engine"
	"chess/internal/model"
	"chess/internal/rules"
)

const usage = `usage:
  coach assessment
  coach games
  coach game ID
  coach check ID PLY ["MOVE MOVE ..."]
  coach check "FEN" ["MOVE MOVE ..."]
Moves are written as Nf3 or g1f3. CHESS_DATA and CHESS_ENGINE say where the data and Stockfish are.`

func main() {
	if err := run(os.Args[1:]); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run(args []string) error {
	switch {
	case len(args) == 1 && args[0] == "assessment":
		return assessment()
	case len(args) == 1 && args[0] == "games":
		return games()
	case len(args) == 2 && args[0] == "game":
		return game(args[1])
	case len(args) >= 2 && args[0] == "check":
		return check(args[1:])
	}
	return errors.New(usage)
}

func dataDir() string {
	if p := os.Getenv("CHESS_DATA"); p != "" {
		return p
	}
	base, _ := os.UserConfigDir()
	return filepath.Join(base, "Chess")
}

func enginePath() string {
	if p := os.Getenv("CHESS_ENGINE"); p != "" {
		return p
	}
	rel := filepath.Join("engine", "stockfish.exe")
	if exe, err := os.Executable(); err == nil {
		for dir := filepath.Dir(exe); ; dir = filepath.Dir(dir) {
			if p := filepath.Join(dir, rel); exists(p) {
				return p
			}
			if dir == filepath.Dir(dir) {
				break
			}
		}
	}
	p, _ := filepath.Abs(rel)
	return p
}

func exists(path string) bool { _, err := os.Stat(path); return err == nil }

func read(path string, v any) error {
	data, err := os.ReadFile(path)
	if err != nil {
		return err
	}
	return json.Unmarshal(data, v)
}

var idPattern = regexp.MustCompile(`^[0-9]{8}-[0-9]{9}-[0-9a-f]{6}$`)

func readGame(id string) (g model.Game, err error) {
	if !idPattern.MatchString(id) {
		return g, fmt.Errorf("%q is not the id of a game", id)
	}
	err = read(filepath.Join(dataDir(), "games", id+".json"), &g)
	if errors.Is(err, os.ErrNotExist) {
		err = errors.New("this game no longer exists")
	}
	g.ID = id
	return g, err
}

func assessments() ([]model.Assessment, error) {
	var all []model.Assessment
	err := read(filepath.Join(dataDir(), "assessments.json"), &all)
	if errors.Is(err, os.ErrNotExist) || err == nil && len(all) == 0 {
		err = errors.New("there is no assessment yet: make one on the Skills page of the app")
	}
	return all, err
}

func games() error {
	all, err := assessments()
	if err != nil {
		return err
	}
	for _, id := range all[0].GameIDs {
		g, err := readGame(id)
		if err != nil {
			fmt.Printf("%s: %v\n", id, err)
			continue
		}
		clock := "no clock"
		if t := g.TimeControl; t.InitialMs > 0 {
			clock = fmt.Sprintf("%g min + %g s", float64(t.InitialMs)/60000, float64(t.IncrementMs)/1000)
		}
		opening := ""
		if g.Review != nil {
			opening = g.Review.Opening
		}
		fmt.Printf("%s: %s (White) against %s (Black), player had %s, %s by %s, %d half-moves, %s, %s\n",
			id, g.White, g.Black, g.PlayerColor, g.Result, g.Reason, len(g.Moves), clock, opening)
	}
	return nil
}

func assessment() error {
	all, err := assessments()
	if err != nil {
		return err
	}
	a := all[0]
	fmt.Printf("Assessment %s, %d games: %d won, %d drawn, %d lost.\n", a.MadeAt, len(a.GameIDs), a.Won, a.Drawn, a.Lost)
	fmt.Println("Ratings are on the Lichess rapid scale; the range holds the rating in 80% of the cases.")
	fmt.Println("Cost: points of winning chance (0..100) given away, in each game that has such moves, beyond what is usual at the overall level.")
	for _, r := range a.Aspects {
		rating := map[string]string{"few": "too few data", "unrated": "these moves cannot be rated"}[r.State]
		if r.State == "rated" {
			rating = fmt.Sprintf("%d (%d to %d)", r.Elo, r.Low, r.High)
		}
		fmt.Printf("\n%s: %s; %d moves in %d games", r.Aspect, rating, r.Moves, r.Games)
		if r.State != "few" {
			fmt.Printf("; cost %+.1f", r.Cost)
		}
		switch r.Aspect {
		case "hanging":
			fmt.Printf("; material left hanging %d times", r.Chances)
		case "punishing":
			fmt.Printf("; punished %d of %d mistakes", r.Kept, r.Chances)
		case "converting":
			fmt.Printf("; won %d of %d winning games", r.Kept, r.Chances)
		case "holding":
			fmt.Printf("; saved %d of %d lost games", r.Kept, r.Chances)
		}
		fmt.Println()
		for _, e := range r.Examples {
			line := fmt.Sprintf("  game %s ply %d: chance %.0f%% -> %.0f%%", e.GameID, e.Ply, e.Before, e.After)
			if g, err := readGame(e.GameID); err == nil && e.Ply >= 0 && e.Ply < len(g.Moves) {
				if b, err := after(g.StartFEN, g.Moves[:e.Ply]); err == nil {
					line += fmt.Sprintf(", played %s, engine %s", san(b, e.Move), san(b, e.Best))
				}
			}
			fmt.Println(line)
		}
	}
	if len(a.Weakest) == 0 {
		fmt.Println("\nNo aspect is clearly below the rest of the game.")
	} else {
		fmt.Printf("\nClearly below the rest of the game, most costly first: %s.\n", strings.Join(a.Weakest, ", "))
	}
	if len(all) > 1 {
		fmt.Println("\nEarlier assessments (aspect rating):")
		for _, old := range all[1:min(len(all), 11)] {
			var parts []string
			for _, r := range old.Aspects {
				if r.State == "rated" {
					parts = append(parts, fmt.Sprintf("%s %d", r.Aspect, r.Elo))
				}
			}
			fmt.Printf("  %s: %s\n", old.MadeAt, strings.Join(parts, ", "))
		}
	}
	return nil
}

func after(fen string, moves []string) (rules.Board, error) {
	b, err := rules.Parse(fen)
	for i, uci := range moves {
		m, ok := b.Find(uci)
		if !ok {
			return b, fmt.Errorf("move %d, %s, is not possible", i+1, uci)
		}
		b = b.Play(m)
	}
	return b, err
}

func san(b rules.Board, uci string) string {
	m, ok := b.Find(uci)
	if !ok {
		return "-"
	}
	return b.SAN(m)
}

func game(id string) error {
	g, err := readGame(id)
	if err != nil {
		return err
	}
	imported := g.PlayerColor != "white" && g.PlayerColor != "black"
	fmt.Printf("%s (White) against %s (Black), %s, %s.\n", g.White, g.Black, g.Result, g.Reason)
	whose := "the player's"
	if imported {
		whose = "WHITE's"
		fmt.Println("An imported game: it is not known which side was the player.")
	} else {
		fmt.Printf("The player had %s.\n", g.PlayerColor)
	}
	if g.Review == nil {
		fmt.Println("Not reviewed: no winning chances.")
	} else if g.Review.Opening != "" {
		fmt.Println("Opening:", g.Review.Opening)
	}
	fmt.Printf("ply, who, move, kind of move, %s winning chance after it, and the engine's choice when it was another:\n", whose)
	b, err := rules.Parse(g.StartFEN)
	if err != nil {
		return err
	}
	for i, uci := range g.Moves {
		m, ok := b.Find(uci)
		if !ok {
			return fmt.Errorf("ply %d, %s, is not possible", i, uci)
		}
		who := "player  "
		switch {
		case imported && b.White:
			who = "White   "
		case imported:
			who = "Black   "
		case b.White != (g.PlayerColor == "white"):
			who = "opponent"
		}
		line := fmt.Sprintf("%3d %s %-7s", i, who, b.SAN(m))
		if r := g.Review; r != nil && i < len(r.Moves) && i+1 < len(r.Positions) {
			chance := r.Positions[i+1].Score.WinPercent()
			if g.PlayerColor == "black" {
				chance = 100 - chance
			}
			line += fmt.Sprintf(" %-10s %3.0f%%", r.Moves[i].Class, chance)
			if best := r.Positions[i].Best; best != "" && best != uci {
				line += "  engine " + san(b, best)
			}
		}
		fmt.Println(line)
		b = b.Play(m)
	}
	return nil
}

func check(args []string) error {
	var b rules.Board
	var err error
	rest := args[1:]
	// The engine gets the moves too, or it would not see a repetition or the fifty moves.
	var start string
	var moves []string
	if idPattern.MatchString(args[0]) {
		if len(rest) == 0 {
			return errors.New(usage)
		}
		g, err := readGame(args[0])
		if err != nil {
			return err
		}
		ply, err := strconv.Atoi(rest[0])
		if err != nil || ply < 0 || ply > len(g.Moves) {
			return fmt.Errorf("PLY goes from 0 to %d in this game", len(g.Moves))
		}
		if b, err = after(g.StartFEN, g.Moves[:ply]); err != nil {
			return err
		}
		start, moves = g.StartFEN, slices.Clone(g.Moves[:ply])
		rest = rest[1:]
	} else {
		if f := strings.Fields(args[0]); len(f) < 4 || f[1] != "w" && f[1] != "b" {
			return errors.New("this is neither the id of a game nor a FEN")
		}
		if b, err = rules.Parse(args[0]); err != nil {
			return err
		}
		if p := strings.Fields(args[0])[3]; p != "-" && (len(p) != 2 || p[0] < 'a' || p[0] > 'h' || p[1] != '3' && p[1] != '6') {
			return fmt.Errorf("%q is not a square for taking in passing", p)
		}
		if p := b.Problem(); p != "" {
			return fmt.Errorf("this position is not possible: %s", p)
		}
		start = args[0]
	}
	if len(rest) > 1 {
		return errors.New(usage)
	}
	if len(rest) == 1 {
		fmt.Print("Played from the position:")
		for _, text := range strings.Fields(rest[0]) {
			m, ok := b.Find(text)
			if !ok {
				m, ok = b.FindSAN(text)
			}
			if !ok {
				fmt.Println()
				return fmt.Errorf("%s is NOT a legal move here:\n%s", text, describe(b))
			}
			fmt.Print(" ", b.SAN(m))
			b = b.Play(m)
			moves = append(moves, m.String())
		}
		fmt.Println()
	}
	fmt.Print(describe(b))
	return judge(b, start, moves)
}

func describe(b rules.Board) string {
	side := "Black"
	if b.White {
		side = "White"
	}
	out := fmt.Sprintf("%s%s\n%s to move. Material: %+d for White (pawn 1, minor piece 3, rook 5, queen 9).\n", b.Diagram(), b.FEN(), side, b.Material())
	var moves, takes []string
	for _, m := range b.Legal() {
		moves = append(moves, b.SAN(m))
		if g := b.Wins(m); g > 0 {
			takes = append(takes, fmt.Sprintf("%s (+%d)", b.SAN(m), g))
		}
	}
	slices.Sort(moves)
	out += "Legal moves: " + strings.Join(moves, " ") + "\n"
	if len(takes) > 0 {
		out += "Captures that win material on their square: " + strings.Join(takes, ", ") + "\n"
	}
	return out
}

func judge(b rules.Board, start string, moves []string) error {
	if len(b.Legal()) == 0 {
		end := "stalemate"
		if b.InCheck() {
			end = "checkmate"
		}
		fmt.Println("The game is over:", end)
		return nil
	}
	path := enginePath()
	if !exists(path) {
		return fmt.Errorf("stockfish was not found at %s: say where it is in CHESS_ENGINE", path)
	}
	done := make(chan model.AnalysisUpdate, 1)
	s := engine.NewService(path, func() model.Settings { return model.Settings{Threads: 4, HashMB: 256} }, func(_ string, v any) {
		if u, ok := v.(model.AnalysisUpdate); ok && (u.Done || u.Error != "") {
			select {
			case done <- u:
			default:
			}
		}
	}, nil)
	defer s.ServiceShutdown()
	if err := s.StartAnalysis(model.AnalysisRequest{SessionID: "coach", StartFEN: start, Moves: moves, MultiPV: 3, MoveTimeMs: 3000}); err != nil {
		return err
	}
	var u model.AnalysisUpdate
	select {
	case u = <-done:
	case <-time.After(30 * time.Second):
		return errors.New("the engine did not answer")
	}
	if u.Error != "" {
		return errors.New(u.Error)
	}
	fmt.Printf("Stockfish, depth %d; scores are White's:\n", u.Depth)
	for _, l := range u.Lines {
		score := fmt.Sprintf("%+.2f", float64(l.Score.Cp)/100)
		if l.Score.Mate != 0 {
			score = fmt.Sprintf("mate in %d for %s", max(l.Score.Mate, -l.Score.Mate), map[bool]string{true: "White", false: "Black"}[l.Score.Mate > 0])
		}
		fmt.Printf("%d. %s (White's winning chance %.0f%%):", l.Rank, score, l.Score.WinPercent())
		line := b
		for _, uci := range l.PV[:min(len(l.PV), 10)] {
			m, ok := line.Find(uci)
			if !ok {
				break
			}
			fmt.Print(" ", line.SAN(m))
			line = line.Play(m)
		}
		fmt.Println()
	}
	return nil
}
