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
// pass through is named after the opening when they all belong to the same one, else "".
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
		family, _, _ := strings.Cut(name, ",")
		b, _ := Parse("")
		for _, san := range strings.Fields(moves) {
			m, ok := b.FindSAN(san)
			if !ok {
				return nil, fmt.Errorf("openings, line %d (%s): cannot play %s", i+1, name, san)
			}
			b = b.Play(m)
			if other, known := out[b.Key()]; !known {
				out[b.Key()] = family
			} else if other != family {
				out[b.Key()] = ""
			}
		}
		ends[b.Key()] = name
	}
	for key, name := range ends {
		out[key] = name
	}
	return out, nil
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
