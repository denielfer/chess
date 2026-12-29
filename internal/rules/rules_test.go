package rules

import (
	"fmt"
	"testing"
)

func perft(b Board, depth int) int {
	moves := b.Legal()
	if depth == 1 {
		return len(moves)
	}
	n := 0
	for _, m := range moves {
		n += perft(b.Play(m), depth-1)
	}
	return n
}

// The usual reference counts: they catch any mistake in castling, en passant, promotion,
// pins and checks.
func TestPerft(t *testing.T) {
	for _, c := range []struct {
		fen         string
		depth, want int
	}{
		{"", 4, 197281},
		{"r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1", 3, 97862},
		{"8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", 4, 43238},
		{"r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1", 3, 9467},
		{"rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8", 3, 62379},
	} {
		t.Run(fmt.Sprint(c.want), func(t *testing.T) {
			t.Parallel()
			if got := perft(mustParse(t, c.fen), c.depth); got != c.want {
				t.Errorf("%s: %d, want %d", c.fen, got, c.want)
			}
		})
	}
}

func mustParse(t *testing.T, fen string) Board {
	t.Helper()
	b, err := Parse(fen)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

func TestParseRefusesNonsense(t *testing.T) {
	for _, fen := range []string{"x", "8/8/8/8/8/8/8 w - - 0 1", "9/8/8/8/8/8/8/8 w - - 0 1", "ppppppppp/8/8/8/8/8/8/8 w - -", "7/8/8/8/8/8/8/8 w - -"} {
		if _, err := Parse(fen); err == nil {
			t.Errorf("%q was accepted", fen)
		}
	}
}

func TestSAN(t *testing.T) {
	for _, c := range []struct{ fen, san, want string }{
		{"", "Nf3", "g1f3"},
		{"", "e4", "e2e4"},
		{"r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1", "O-O-O", "e1c1"},
		{"r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1", "Rxa8+", "a1a8"},
		{"1r5k/P7/8/8/8/8/8/K7 w - - 0 1", "axb8=N", "a7b8n"},
		{"4k3/8/8/8/8/8/3K4/R6R w - - 0 1", "Rae1+", "a1e1"},
		{"4k3/8/8/8/8/8/3K4/R6R w - - 0 1", "Re1+", ""}, // which rook?
		{"", "Nd2", ""},
	} {
		m, ok := mustParse(t, c.fen).FindSAN(c.san)
		if got := m.String(); ok != (c.want != "") || ok && got != c.want {
			t.Errorf("%s: %q %v, want %q", c.san, got, ok, c.want)
		}
	}
}

func TestOffer(t *testing.T) {
	for _, c := range []struct {
		name, fen string
		want      int
	}{
		{"nothing hangs", "", 0},
		{"a free queen", "4k3/8/8/3q4/4P3/8/8/4K3 w - - 0 1", 9},
		{"a defended knight for a pawn", "4k3/2p5/3n4/4P3/8/8/8/4K3 w - - 0 1", 2},
		{"a defended knight is safe from a rook", "4k3/2p5/3n4/8/8/8/8/3RK3 w - - 0 1", 0},
		{"a queen trade", "3qk3/8/8/8/8/8/8/3QK3 w - - 0 1", 0},
		{"two attackers against one defender", "3rk3/2p5/3n4/8/8/8/3R4/3RK3 w - - 0 1", 0},
		{"a pinned pawn cannot take", "4k3/8/8/b7/3n4/2P5/8/4K3 w - - 0 1", 0},
		{"the king cannot take what is defended", "4k3/8/8/8/8/6b1/5n2/4K3 w - - 0 1", 0},
		{"pawns do not count", "4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1", 0},
	} {
		if _, got := mustParse(t, c.fen).Offer(); got != c.want {
			t.Errorf("%s: %d, want %d", c.name, got, c.want)
		}
	}
}

func TestBook(t *testing.T) {
	positions, err := book()
	if err != nil {
		t.Fatal(err)
	}
	if len(positions) < 400 {
		t.Errorf("only %d positions", len(positions))
	}
	play := func(moves ...string) Board {
		b := mustParse(t, "")
		for _, uci := range moves {
			m, ok := b.Find(uci)
			if !ok {
				t.Fatalf("illegal %s", uci)
			}
			b = b.Play(m)
		}
		return b
	}
	for _, c := range []struct {
		b     Board
		name  string
		known bool
	}{
		{play("e2e4", "e7e5", "g1f3", "b8c6", "f1c4"), "Italian Game", true},
		{play("g1f3", "b8c6", "e2e4", "e7e5", "f1c4"), "Italian Game", true}, // another order
		{play("e2e4"), "", true},
		{play("e2e4", "e7e5", "g1f3", "d7d6"), "Philidor Defense", true}, // on the way to it
		{play("d2d4", "g8f6", "c2c4", "g7g6"), "", true},                 // could become several
		{play("f2f3"), "", false},
	} {
		if name, known := Opening(c.b); name != c.name || known != c.known {
			t.Errorf("%q %v, want %q %v", name, known, c.name, c.known)
		}
	}
}

func TestPassant(t *testing.T) {
	for _, c := range []struct{ name, fen, move, want string }{
		{"nobody near", "", "e2e4", ""},
		{"Black takes", "4k3/8/8/8/3p4/8/4P3/4K3 w - - 0 1", "e2e4", "e3"},
		{"White takes", "4k3/p7/8/1P6/8/8/8/4K3 b - - 0 1", "a7a5", "a6"},
		{"the other edge", "4k3/8/8/8/p7/8/7P/4K3 w - - 0 1", "h2h4", ""},
		{"a piece on the way does not count", "4k3/8/8/8/3n4/8/4P3/4K3 w - - 0 1", "e2e4", ""},
		{"it would open the king", "8/8/8/8/k2p3R/8/4P3/4K3 w - - 0 1", "e2e4", ""},
	} {
		b, err := Parse(c.fen)
		if err != nil {
			t.Fatal(err)
		}
		m, ok := b.Find(c.move)
		if !ok {
			t.Fatalf("%s: %s is not legal", c.name, c.move)
		}
		if got := b.Play(m).Passant(); got != c.want {
			t.Errorf("%s: %q, want %q", c.name, got, c.want)
		}
	}
}
