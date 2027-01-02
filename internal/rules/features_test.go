package rules

import "testing"

func TestFeatures(t *testing.T) {
	start := mustParse(t, "")
	if start.Pieces() != 14 || start.Gain() != 0 || start.KingAttackers() != 0 || start.WeakPawns(true) != 0 || start.InCheck() {
		t.Errorf("start: %d pieces, gain %d, %d attackers, %d weak", start.Pieces(), start.Gain(), start.KingAttackers(), start.WeakPawns(true))
	}
	if start.Count('p', true) != 8 || start.Count('q', false) != 1 {
		t.Error("the start has eight pawns and a queen a side")
	}
	for _, c := range []struct {
		name, fen string
		gain      int
	}{
		{"a loose knight", "4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1", 3},
		{"a knight that is defended, attacked by a rook", "4k3/8/4p3/3n4/8/8/8/3RK3 w - - 0 1", 0},
		{"a loose pawn", "4k3/8/8/3p4/8/8/8/3RK3 w - - 0 1", 1},
	} {
		if got := mustParse(t, c.fen).Gain(); got != c.gain {
			t.Errorf("%s: gain %d, want %d", c.name, got, c.gain)
		}
	}
	// Black threatens the same knight capture the other way round.
	if got := mustParse(t, "3rk3/8/8/8/3N4/8/8/4K3 w - - 0 1").Passed().Gain(); got != 3 {
		t.Errorf("the threat is worth %d, want 3", got)
	}
}

func TestACheckIsNoGain(t *testing.T) {
	if got := mustParse(t, "4r1k1/8/8/8/8/8/2P5/4K3 w - - 0 1").Passed().Gain(); got != 0 {
		t.Errorf("a check looks like a gain of %d", got)
	}
}

func TestKingAttackers(t *testing.T) {
	// Queen h5 and bishop d3 both reach h7; the knight on b1 reaches nothing there.
	b := mustParse(t, "5rk1/5ppp/8/7Q/8/3B4/8/1N4K1 b - - 0 1")
	if got := b.KingAttackers(); got != 2 {
		t.Errorf("%d attackers, want 2", got)
	}
}

func TestWeakPawns(t *testing.T) {
	// White: a2 alone, c2 and c3 doubled and alone, g2 and h2 sound.
	b := mustParse(t, "4k3/8/8/8/8/2P5/P1P3PP/4K3 w - - 0 1")
	if got := b.WeakPawns(true); got != 4 {
		t.Errorf("%d, want 4: one for a2, one for the doubling, two for c2 and c3 alone", got)
	}
	if got := b.WeakPawns(false); got != 0 {
		t.Errorf("Black has no pawns, got %d", got)
	}
}
