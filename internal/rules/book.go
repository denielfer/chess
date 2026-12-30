package rules

import (
	_ "embed"
	"fmt"
	"strings"
	"sync"
)

//go:embed openings.txt
var openings string

// book maps the key of every known opening position to its name. A position that lines only
// pass through has what their names have in common, up to a comma, or "" if that is nothing.
var book = sync.OnceValues(func() (map[string]string, error) { return readBook(openings) })

func readBook(text string) (map[string]string, error) {
	out, ends := map[string]string{}, map[string]string{}
	for i, line := range strings.Split(text, "\n") {
		line = strings.TrimSpace(line)
		if line == "" || line[0] == '#' {
			continue
		}
		name, moves, ok := strings.Cut(line, ": ")
		if !ok {
			return nil, fmt.Errorf("openings, line %d: no name", i+1)
		}
		b, _ := Parse("")
		for _, san := range strings.Fields(moves) {
			m, ok := b.FindSAN(san)
			if !ok {
				return nil, fmt.Errorf("openings, line %d (%s): cannot play %s", i+1, name, san)
			}
			b = b.Play(m)
			if other, known := out[b.Key()]; known {
				out[b.Key()] = common(other, name)
			} else {
				out[b.Key()] = name
			}
		}
		ends[b.Key()] = name
	}
	for key, name := range ends {
		out[key] = name
	}
	return out, nil
}

// common is the start two names share: "Ruy Lopez" for "Ruy Lopez, Open" and "Ruy Lopez, Closed".
func common(a, b string) string {
	x, y := strings.Split(a, ", "), strings.Split(b, ", ")
	n := 0
	for n < min(len(x), len(y)) && x[n] == y[n] {
		n++
	}
	return strings.Join(x[:n], ", ")
}

// Opening reports whether a position belongs to a known opening, and its name if this
// very position has one.
func Opening(b Board) (name string, known bool) {
	positions, err := book()
	if err != nil {
		return "", false
	}
	name, known = positions[b.Key()]
	return name, known
}
