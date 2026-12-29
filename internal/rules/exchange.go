package rules

// Values of the pieces in pawns. A king is never given up.
var values = map[byte]int{'p': 1, 'n': 3, 'b': 3, 'r': 5, 'q': 9, 'k': 100}

// Material is White's lead in pawns.
func (b Board) Material() int {
	sum := 0
	for _, p := range b.squares {
		if p == 0 || lower(p) == 'k' {
			continue
		}
		if isWhite(p) {
			sum += values[lower(p)]
		} else {
			sum -= values[lower(p)]
		}
	}
	return sum
}

// Captures reports what a move takes, in pawns; 0 when it takes nothing.
func (b Board) Captures(m Move) int {
	if q := b.squares[m.To]; q != 0 {
		return values[lower(q)]
	}
	if lower(b.squares[m.From]) == 'p' && m.From%8 != m.To%8 {
		return 1
	}
	return 0
}

// exchange is what the side to move gains by making this capture, when both sides then
// go on taking on the same square for as long as it pays.
func (b Board) exchange(m Move) int {
	gain := b.Captures(m)
	if m.Promotion != 0 {
		gain += values[m.Promotion] - 1
	}
	after := b.Play(m)
	best := 0
	if reply, ok := after.cheapest(m.To); ok {
		best = max(0, after.exchange(reply))
	}
	return gain - best
}

// cheapest is the legal capture on a square with the least valuable piece.
func (b Board) cheapest(to int) (Move, bool) {
	var best Move
	least := 1 << 30
	for _, from := range b.attackers(to, b.White) {
		m := Move{From: from, To: to}
		if lower(b.squares[from]) == 'p' && (to/8 == 0 || to/8 == 7) {
			m.Promotion = 'q'
		}
		v := values[lower(b.squares[from])]
		if after := b.Play(m); v < least && !after.inCheck(b.White) {
			best, least = m, v
		}
	}
	return best, least < 1<<30
}

// Offer finds the capture that wins the most for the side to move, among those of
// pieces (not pawns), and what it gains in pawns.
func (b Board) Offer() (Move, int) {
	var best Move
	most := 0
	for _, m := range b.Legal() {
		if q := b.squares[m.To]; q == 0 || lower(q) == 'p' {
			continue
		}
		if g := b.exchange(m); g > most {
			best, most = m, g
		}
	}
	return best, most
}

// Wins is what a capture gains in pawns once all the taking on that square is over; 0 for
// a move that takes nothing.
func (b Board) Wins(m Move) int {
	if b.Captures(m) == 0 {
		return 0
	}
	return max(0, b.exchange(m))
}

// Keeps reports whether some move leaves less than limit pawns to be won. If none does, what
// the opponent takes next was lost before the move, and no move gives it up.
func (b Board) Keeps(limit int) bool {
	for _, m := range b.Legal() {
		if _, gain := b.Play(m).Offer(); gain-b.Captures(m) < limit {
			return true
		}
	}
	return false
}
