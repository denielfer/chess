package rules

import "testing"

// Every legal move of some awkward positions comes back from its own notation.
func TestNotationRoundTrip(t *testing.T) {
	for _, fen := range []string{
		"",
		"r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
		"r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R b KQkq - 0 1",
		"8/2p5/3p4/KP5r/1R3pPk/8/4P3/8 b - g3 0 1",
		"n1n5/PPPk4/8/8/8/8/4Kppp/5N1N b - - 0 1",
		"k7/8/8/Q6Q/8/8/8/K6Q w - - 0 1", // three queens reach the same squares
	} {
		b := mustParse(t, fen)
		seen := map[string]Move{}
		for _, m := range b.Legal() {
			san := b.SAN(m)
			if other, twice := seen[san]; twice {
				t.Errorf("%s: %v and %v are both %s", fen, m, other, san)
			}
			seen[san] = m
			if back, ok := b.FindSAN(san); !ok || back != m {
				t.Errorf("%s: %v is written %s, which reads as %v, %v", fen, m, san, back, ok)
			}
		}
		if again := mustParse(t, b.FEN()); again.Key()+again.Passant() != b.Key()+b.Passant() {
			t.Errorf("%s became %s", fen, b.FEN())
		}
	}
	mate := mustParse(t, "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1")
	if m, _ := mate.Find("a1a8"); mate.SAN(m) != "Ra8#" {
		t.Errorf("mate is written %s", mate.SAN(m))
	}
}

func TestProblem(t *testing.T) {
	for fen, fine := range map[string]bool{
		"": true,
		"rnbqkbnr/ppp1pppp/8/8/3pP3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1": true,
		"4k3/8/8/8/8/8/3P4/4K3 w - e3 0 1":                             false,
		"4k3/8/8/8/4P3/8/4N3/4K3 b - e3 0 1":                           false, // the pawn cannot come from where a knight is
		"4k3/8/8/8/8/8/4Q3/4K3 w - - 0 1":                              false,
		"8/8/8/8/8/8/8/8 w - - 0 1":                                    false,
		"4k2P/8/8/8/8/8/8/4K3 w - - 0 1":                               false,
	} {
		if got := mustParse(t, fen).Problem(); (got == "") != fine {
			t.Errorf("%q: %q", fen, got)
		}
	}
}
