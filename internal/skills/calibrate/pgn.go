package main

import (
	"bufio"
	"io"
	"regexp"
	"strconv"
	"strings"

	"chess/internal/model"
	"chess/internal/rules"
)

// played is one game of the database with the score of every position.
type played struct {
	white, black string
	ratings      [2]int // White's, Black's
	moves        []string
	scores       []model.Score
	known        []bool
	hurried      []bool // the move was made with hardly any time left
}

// judged reports whether position i has a score.
func (p *played) judged(i int) bool { return p.known[i] }

var (
	evalTag = regexp.MustCompile(`\[%eval (#?)(-?[0-9.]+)`)
	clkTag  = regexp.MustCompile(`\[%clk (\d+):(\d+):(\d+)`)
	token   = regexp.MustCompile(`\{[^}]*\}|[^\s{}]+`)
)

// readGames sends the games that can be used: rated rapid ones between people of a similar
// rating, and judged by an engine.
func readGames(r io.Reader, out chan<- rawGame) (seen int, err error) {
	in := bufio.NewReaderSize(r, 1<<20)
	tags := map[string]string{}
	for {
		line, err := in.ReadString('\n')
		line = strings.TrimSpace(line)
		if strings.HasPrefix(line, "[") {
			if name, value, ok := strings.Cut(strings.Trim(line, "[]"), " "); ok {
				tags[name] = strings.Trim(value, `"`)
			}
		} else if line != "" {
			seen++
			if g := (rawGame{tags: tags, text: line}); g.wanted() {
				out <- g
			}
			tags = map[string]string{}
		}
		if err == io.EOF || err == io.ErrUnexpectedEOF {
			return seen, nil
		}
		if err != nil {
			return seen, err
		}
	}
}

type rawGame struct {
	tags map[string]string
	text string
}

const (
	ratingGap = 200
	hurry     = 60 // seconds: games without a clock have no moves like these
)

func (g rawGame) wanted() bool {
	event := g.tags["Event"]
	if !strings.HasPrefix(event, "Rated Rapid") ||
		g.tags["WhiteTitle"] == "BOT" || g.tags["BlackTitle"] == "BOT" ||
		g.tags["Termination"] != "Normal" && g.tags["Termination"] != "Time forfeit" ||
		!strings.Contains(g.text, "[%eval") {
		return false
	}
	w, _ := strconv.Atoi(g.tags["WhiteElo"])
	b, _ := strconv.Atoi(g.tags["BlackElo"])
	return w > 0 && b > 0 && max(w-b, b-w) <= ratingGap
}

// parse replays the game. ok is false when a move cannot be read.
func (g rawGame) parse() (p played, ok bool) {
	p.white, p.black = g.tags["White"], g.tags["Black"]
	p.ratings[0], _ = strconv.Atoi(g.tags["WhiteElo"])
	p.ratings[1], _ = strconv.Atoi(g.tags["BlackElo"])
	b, _ := rules.Parse("")
	// The database does not judge the start; engines give White about a fifth of a pawn.
	p.scores, p.known = []model.Score{{Cp: 20}}, []bool{true}
	for _, t := range token.FindAllString(g.text, -1) {
		switch {
		case t[0] == '{':
			if m := evalTag.FindStringSubmatch(t); m != nil && len(p.moves) > 0 {
				last := len(p.scores) - 1
				if m[1] == "#" {
					p.scores[last].Mate, _ = strconv.Atoi(m[2])
				} else {
					pawns, _ := strconv.ParseFloat(m[2], 64)
					p.scores[last].Cp = int(pawns * 100)
				}
				p.known[last] = true
			}
			if m := clkTag.FindStringSubmatch(t); m != nil && len(p.moves) > 0 {
				left := 0
				for _, v := range m[1:] {
					n, _ := strconv.Atoi(v)
					left = left*60 + n
				}
				p.hurried[len(p.moves)-1] = left < hurry
			}
		case t[0] >= '0' && t[0] <= '9', t[0] == '*':
			// Move numbers and the result.
		default:
			m, found := b.FindSAN(t)
			if !found {
				return p, false
			}
			white := b.White
			b = b.Play(m)
			p.moves = append(p.moves, m.String())
			p.hurried = append(p.hurried, false)
			p.scores = append(p.scores, model.Score{})
			mated := strings.Contains(t, "#")
			p.known = append(p.known, mated)
			if mated {
				p.scores[len(p.scores)-1].Cp = model.MateCp
				if !white {
					p.scores[len(p.scores)-1].Cp = -model.MateCp
				}
			}
		}
	}
	return p, len(p.moves) >= 20
}
