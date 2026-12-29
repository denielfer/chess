package engine

import (
	"errors"
	"fmt"
	"regexp"
	"strconv"
	"strings"

	"chess/internal/model"
)

// Everything that reaches the engine's stdin from outside goes through these two
// patterns, so a request can never smuggle in another command.
var (
	fenPattern  = regexp.MustCompile(`\A([pnbrqkPNBRQK1-8]{1,8}(?:/[pnbrqkPNBRQK1-8]{1,8}){7}) ([wb]) (-|[KQkq]{1,4}) (-|[a-h][36])(?: \d{1,4} \d{1,5})?\z`)
	movePattern = regexp.MustCompile(`\A[a-h][1-8][a-h][1-8][qrbn]?\z`)
)

// position is a validated start position plus moves.
type position struct {
	fen   string // "" = standard start
	moves []string
	white bool // White is to move after moves
}

func newPosition(fen string, moves []string) (position, error) {
	whiteStarts := true
	if fen != "" {
		m := fenPattern.FindStringSubmatch(fen)
		if m == nil {
			return position{}, errors.New("invalid start position (FEN)")
		}
		if err := checkBoard(m[1]); err != nil {
			return position{}, fmt.Errorf("invalid start position (FEN): %w", err)
		}
		whiteStarts = m[2] == "w"
	}
	for i, mv := range moves {
		if !movePattern.MatchString(mv) {
			return position{}, fmt.Errorf("invalid move %d: %.12q", i+1, mv)
		}
	}
	return position{fen: fen, moves: moves, white: whiteStarts == (len(moves)%2 == 0)}, nil
}

// checkBoard rejects boards that could crash an engine instead of being refused.
func checkBoard(board string) error {
	pieces := 0
	for i, rank := range strings.Split(board, "/") {
		files := 0
		for _, c := range rank {
			if c >= '1' && c <= '8' {
				files += int(c - '0')
				continue
			}
			files++
			pieces++
			if (c == 'p' || c == 'P') && (i == 0 || i == 7) {
				return errors.New("pawn on the first or last rank")
			}
		}
		if files != 8 {
			return errors.New("a rank does not have 8 squares")
		}
	}
	if strings.Count(board, "K") != 1 || strings.Count(board, "k") != 1 {
		return errors.New("each side needs exactly one king")
	}
	if pieces > 32 {
		return errors.New("too many pieces")
	}
	for _, side := range []string{"PNBRQK", "pnbrqk"} {
		all := 0
		for _, kind := range side {
			all += strings.Count(board, string(kind))
		}
		if all > 16 || strings.Count(board, side[:1]) > 8 {
			return errors.New("a side has more than 8 pawns or 16 pieces")
		}
	}
	return nil
}

// quietPlies is the counter of the fifty-move rule in a FEN, 0 when it is missing.
func quietPlies(fen string) int {
	f := strings.Fields(fen)
	if len(f) < 5 {
		return 0
	}
	n, _ := strconv.Atoi(f[4])
	return n
}

// at is the position after the first n moves.
func (p position) at(n int) position {
	return position{fen: p.fen, moves: p.moves[:n], white: p.white == ((len(p.moves)-n)%2 == 0)}
}

func (p position) command() string {
	var b strings.Builder
	b.WriteString("position ")
	if p.fen == "" {
		b.WriteString("startpos")
	} else {
		b.WriteString("fen " + p.fen)
	}
	if len(p.moves) > 0 {
		b.WriteString(" moves " + strings.Join(p.moves, " "))
	}
	return b.String()
}

// info is one parsed "info" line. The score is from the side to move.
type info struct {
	depth, rank int
	hasScore    bool
	mated       bool // "score mate 0": the side to move is checkmated
	bound       bool // lowerbound or upperbound: not a real score
	score       model.Score
	nodes, nps  int64
	timeMs      int
	pv          []string
}

func parseInfo(line string) (info, bool) {
	f := strings.Fields(line)
	if len(f) < 2 || f[0] != "info" || f[1] == "string" {
		return info{}, false
	}
	in := info{rank: 1}
	for i := 1; i < len(f); i++ {
		next := func() int64 {
			if i+1 >= len(f) {
				return 0
			}
			i++
			n, _ := strconv.ParseInt(f[i], 10, 64)
			return n
		}
		switch f[i] {
		case "depth":
			in.depth = int(next())
		case "multipv":
			in.rank = int(next())
		case "nodes":
			in.nodes = next()
		case "nps":
			in.nps = next()
		case "time":
			in.timeMs = int(next())
		case "score":
			if i+2 >= len(f) {
				return info{}, false
			}
			n, err := strconv.Atoi(f[i+2])
			if err != nil {
				return info{}, false
			}
			switch f[i+1] {
			case "cp":
				in.score = model.Score{Cp: n}
			case "mate":
				in.score = model.Score{Mate: n}
				in.mated = n == 0
			default:
				return info{}, false
			}
			in.hasScore = true
			i += 2
		case "lowerbound", "upperbound":
			in.bound = true
		case "string":
			return in, true
		case "pv":
			for _, mv := range f[i+1:] {
				if !movePattern.MatchString(mv) {
					break
				}
				in.pv = append(in.pv, mv)
			}
			return in, true
		}
	}
	return in, true
}

// parseBestMove returns "" when there is no legal move.
func parseBestMove(line string) (string, error) {
	f := strings.Fields(line)
	if len(f) < 2 || f[1] == "(none)" || f[1] == "0000" {
		return "", nil
	}
	if !movePattern.MatchString(f[1]) {
		return "", fmt.Errorf("the chess engine answered with an invalid move: %.12q", f[1])
	}
	return f[1], nil
}

// option is an engine option; min and max are only meaningful for spins.
type option struct {
	spin     bool
	min, max int
}

func parseOption(line string) (name string, o option, ok bool) {
	rest, ok := strings.CutPrefix(line, "option name ")
	if !ok {
		return "", o, false
	}
	name, rest, ok = strings.Cut(rest, " type ")
	if !ok {
		return "", o, false
	}
	f := strings.Fields(rest)
	if len(f) > 0 && f[0] == "spin" {
		for i := 1; i+1 < len(f); i++ {
			switch f[i] {
			case "min":
				o.min, _ = strconv.Atoi(f[i+1])
			case "max":
				o.max, _ = strconv.Atoi(f[i+1])
			}
		}
		o.spin = o.max > o.min
	}
	return name, o, true
}

// whiteView turns a score for the side to move into one for White.
func whiteView(s model.Score, whiteToMove bool) model.Score {
	if whiteToMove {
		return s
	}
	return model.Score{Cp: -s.Cp, Mate: -s.Mate}
}

// candidate is one line of a finished set; the score is from the side to move.
type candidate struct {
	score model.Score
	pv    []string
}

// collector groups MultiPV info lines into sets that share one depth. While an
// iteration is running, Stockfish prints finished ranks at the new depth and the
// others at the previous one; such mixed batches are never published.
type collector struct {
	multiPV int

	batch      []candidate
	batchDepth int

	lines      []candidate // last complete set, by rank
	depth      int
	latest     info // last line with a PV, bounds included
	nodes, nps int64
	timeMs     int
	mated      bool
}

func newCollector(multiPV int) *collector { return &collector{multiPV: max(multiPV, 1)} }

// add reports whether a new set was published.
func (c *collector) add(in info) bool {
	if in.nodes > 0 {
		c.nodes, c.nps, c.timeMs = in.nodes, in.nps, in.timeMs
	}
	if in.mated {
		c.mated = true
	}
	if !in.hasScore || len(in.pv) == 0 {
		return false
	}
	c.latest = in
	if in.bound {
		return false
	}
	published := false
	if in.rank == 1 {
		// A new batch: with fewer legal moves than MultiPV, only now is it
		// certain that the previous one was complete.
		published = c.publish()
		c.batch, c.batchDepth = nil, in.depth
	}
	if in.depth != c.batchDepth || in.rank != len(c.batch)+1 {
		return published
	}
	c.batch = append(c.batch, candidate{in.score, in.pv})
	if len(c.batch) == c.multiPV {
		return c.publish() || published
	}
	return published
}

// restart prepares for the same search from the beginning. The published lines stay until
// the new search is as deep.
func (c *collector) restart() { c.batch, c.batchDepth, c.latest = nil, 0, info{} }

// finish publishes what is left when the search is over.
func (c *collector) finish() { c.publish() }

func (c *collector) publish() bool {
	if len(c.batch) == 0 || len(c.batch) < len(c.lines) || c.batchDepth < c.depth {
		return false
	}
	c.lines, c.depth = c.batch, c.batchDepth
	c.batch = nil
	return true
}
