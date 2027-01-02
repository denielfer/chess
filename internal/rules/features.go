package rules

// What a position looks like, for the assessment of how somebody plays.

// InCheck reports whether the side to move is in check.
func (b Board) InCheck() bool { return b.inCheck(b.White) }

// Kind is the piece that makes the move, as a lower-case letter.
func (b Board) Kind(m Move) byte { return lower(b.squares[m.From]) }

// Count is how many pieces of this kind (a lower-case letter) a side has.
func (b Board) Count(kind byte, white bool) int {
	n, want := 0, piece(kind, white)
	for _, p := range b.squares {
		if p == want {
			n++
		}
	}
	return n
}

// Pieces counts the pieces of both sides other than kings and pawns.
func (b Board) Pieces() int {
	n := 0
	for _, p := range b.squares {
		if p != 0 && lower(p) != 'k' && lower(p) != 'p' {
			n++
		}
	}
	return n
}

// Passed is the same position with the other side to move, to see what it threatens.
func (b Board) Passed() Board {
	b.White = !b.White
	b.passant = -1
	return b
}

// Gain is the most the side to move wins by taking something, in pawns. The king does not
// count: with Passed, a check would otherwise look like a piece to be won.
func (b Board) Gain() int {
	most := 0
	for _, m := range b.Legal() {
		if b.Captures(m) > 0 && lower(b.squares[m.To]) != 'k' {
			most = max(most, b.exchange(m))
		}
	}
	return most
}

// KingAttackers counts the enemy pieces, other than pawns and the king, that attack the
// king of the side to move or a square beside it.
func (b Board) KingAttackers() int {
	king := -1
	for s, p := range b.squares {
		if p == piece('k', b.White) {
			king = s
		}
	}
	if king < 0 {
		return 0
	}
	seen := map[int]bool{}
	note := func(s int) {
		for _, from := range b.attackers(s, !b.White) {
			if k := lower(b.squares[from]); k != 'p' && k != 'k' {
				seen[from] = true
			}
		}
	}
	note(king)
	for _, d := range everyWay {
		if s := shift(king, d); s >= 0 {
			note(s)
		}
	}
	return len(seen)
}

// WeakPawns counts the pawns of a side that stand behind another on their file, and those
// with no pawn of their own on a file beside them. A pawn that is both counts twice.
func (b Board) WeakPawns(white bool) int {
	var files [8]int
	for s, p := range b.squares {
		if p == piece('p', white) {
			files[s%8]++
		}
	}
	weak := 0
	for f, n := range files {
		if n == 0 {
			continue
		}
		weak += n - 1
		if (f == 0 || files[f-1] == 0) && (f == 7 || files[f+1] == 0) {
			weak += n
		}
	}
	return weak
}
