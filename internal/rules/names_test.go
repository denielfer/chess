package rules

import (
	"strings"
	"testing"
)

// shown follows the review (engine.gather): the moves are "book" while every position is
// known, and the opening is the last name met on the way.
func shown(t *testing.T, moves string) (plies int, name string) {
	t.Helper()
	b := mustParse(t, "")
	for i, san := range strings.Fields(moves) {
		m, ok := b.FindSAN(san)
		if !ok {
			t.Fatalf("%s: cannot play %s", moves, san)
		}
		b = b.Play(m)
		n, known := Opening(b)
		if !known {
			return i, name
		}
		if n != "" {
			name = n
		}
	}
	return len(strings.Fields(moves)), name
}

// Names that are simply wrong for the game that was played.
func TestOpeningNamesAreRight(t *testing.T) {
	for _, c := range []struct{ moves, wrong, right string }{
		{"e4 e5 d4 exd4 Qxd4 Nc6 Qe3", "Danish Gambit", "Centre Game"},
		{"d4 Nf6 c4 e6 Nc3 c5 d5 exd5 cxd5 d6", "Nimzo-Indian Defense", "Benoni (there is no ...Bb4)"},
		{"e4 e5 f4 d5 exd5 e4", "King's Pawn Game", "King's Gambit (Falkbeer, a lesson of the Study page)"},
		{"d4 d5 c4 c6 Nc3 Nf6 e3", "Queen's Gambit", "Slav Defence"},
		{"d4 Nf6 Nf3 g6 Bf4", "", "London System (a lesson of the Study page)"},
		{"Nf3 Nf6 g3 g6", "", "Réti Opening"},
		{"e4 e5 Nf3 Nc6 d4 exd4 c3", "Open Game", "Scotch Game"},
	} {
		if n, name := shown(t, c.moves); name == c.wrong {
			t.Errorf("%-40s book for %d plies, shown as %q; it is the %s", c.moves, n, name, c.right)
		}
	}
}

// A variation is only named when a game follows its line to the very last move of the file.
func TestVariationsAreNamed(t *testing.T) {
	for moves, want := range map[string]string{
		"e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2": "Najdorf",
		"e4 e5 Nf3 Nc6 Bb5 Nf6 d3":                 "Berlin",
		"e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Bd7":         "Advance",
		"e4 e6 d4 d5 Nc3 Bb4 e5 c5 Bd2":            "Winawer",
		"e4 c5 c3 d5 exd5 Qxd5":                    "Alapin",
		"e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 Nd7":        "Advance",
		"d4 Nf6 c4 e6 Nc3 Bb4 Qc2 d5":              "Classical",
		"e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be2": "Dragon",
		"d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 O-O Be3 c5": "Saemisch",
		"e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 d4":        "Exchange",
	} {
		if _, name := shown(t, moves); !strings.Contains(name, want) {
			t.Errorf("%-45s shown as %q, without %q", moves, name, want)
		}
	}
}

// The first moves of lessons of the Study page: the app teaches them, its book does not know them.
func TestLessonsAreInTheBook(t *testing.T) {
	for _, moves := range []string{
		"d4 Nf6 Nf3 g6 Bf4 Bg7 e3 O-O Be2 d6",
		"e4 e5 f4 d5 exd5 e4 d3 Nf6",
		"e4 e5 f4 exf4 Bc4 Nf6 Nc3 c6",
		"e4 e5 Nc3 Nf6 Bc4 Nc6 d3",
		"Nf3 d5 c4 d4 g3 Nc6",
		"Nf3 d5 c4 dxc4 e3 Nf6",
		"Nf3 d5 c4 c6 g3 Nf6",
		"e4 c5 c3 d5 exd5 Qxd5 d4 Nf6",
		"e4 d6 d4 Nf6 Nc3 g6 f4 Bg7 Nf3",
		"d4 Nf6 c4 g6 Nc3 Bg7 g3 O-O Bg2 d6",
		"d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4 O-O Nf3 c5",
		"d4 Nf6 c4 e6 Nc3 Bb4 f3 d5 a3",
		"d4 Nf6 c4 e6 Nc3 Bb4 Bg5 h6 Bh4 c5",
		"d4 Nf6 c4 e6 g3 Bb4+ Bd2 Be7",
		"e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Nxf6+",
	} {
		if n, _ := shown(t, moves); n < len(strings.Fields(moves)) {
			t.Errorf("%-45s leaves the book at ply %d (%s)", moves, n+1, strings.Fields(moves)[n])
		}
	}
}
