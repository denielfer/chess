package rules

import (
	"fmt"
	"strings"
)

// SAN writes a legal move as in a score sheet ("Nbd7", "exd5", "O-O", "e8=Q#").
func (b Board) SAN(m Move) string {
	kind := b.Kind(m)
	to := squareName(m.To)
	san := ""
	switch {
	case kind == 'k' && m.To-m.From == 2 && m.From%8 == 4:
		san = "O-O"
	case kind == 'k' && m.From-m.To == 2 && m.From%8 == 4:
		san = "O-O-O"
	case kind == 'p':
		if b.Captures(m) > 0 {
			san = squareName(m.From)[:1] + "x"
		}
		san += to
		if m.Promotion != 0 {
			san += "=" + strings.ToUpper(string(m.Promotion))
		}
	default:
		letter, takes := strings.ToUpper(string(kind)), ""
		if b.Captures(m) > 0 {
			takes = "x"
		}
		from := squareName(m.From)
		for _, which := range []string{"", from[:1], from[1:], from} {
			san = letter + which + takes + to
			if found, ok := b.FindSAN(san); ok && found == m {
				break
			}
		}
	}
	after := b.Play(m)
	if after.InCheck() {
		if len(after.Legal()) == 0 {
			return san + "#"
		}
		return san + "+"
	}
	return san
}

// FEN writes the position. It does not know the move counters and puts "0 1".
func (b Board) FEN() string {
	var out strings.Builder
	for rank := 7; rank >= 0; rank-- {
		empty := 0
		for file := range 8 {
			p := b.squares[8*rank+file]
			if p == 0 {
				empty++
				continue
			}
			if empty > 0 {
				fmt.Fprint(&out, empty)
				empty = 0
			}
			out.WriteByte(p)
		}
		if empty > 0 {
			fmt.Fprint(&out, empty)
		}
		if rank > 0 {
			out.WriteByte('/')
		}
	}
	side, castle, passant := "b", "", "-"
	if b.White {
		side = "w"
	}
	for i, c := range "KQkq" {
		if b.castle[i] {
			castle += string(c)
		}
	}
	if castle == "" {
		castle = "-"
	}
	if s := b.Passant(); s != "" {
		passant = s
	}
	return fmt.Sprintf("%s %s %s %s 0 1", out.String(), side, castle, passant)
}

// Diagram draws the board from White's side; capital letters are White's pieces.
func (b Board) Diagram() string {
	var out strings.Builder
	for rank := 7; rank >= 0; rank-- {
		fmt.Fprintf(&out, "%d ", rank+1)
		for file := range 8 {
			p := b.squares[8*rank+file]
			if p == 0 {
				p = '.'
			}
			out.WriteByte(' ')
			out.WriteByte(p)
		}
		out.WriteByte('\n')
	}
	out.WriteString("   a b c d e f g h\n")
	return out.String()
}

// Problem says why a position cannot come up in a game, or "". Parse does not ask.
func (b Board) Problem() string {
	for _, white := range []bool{true, false} {
		if b.Count('k', white) != 1 {
			return "each side must have one king"
		}
	}
	for s, p := range b.squares {
		if p != 0 && lower(p) == 'p' && (s/8 == 0 || s/8 == 7) {
			return "a pawn cannot stand on the first or last rank"
		}
	}
	if b.inCheck(!b.White) {
		return "the side that is not to move is in check"
	}
	if b.passant >= 0 {
		rank, pawn, from := 5, b.passant-8, b.passant+8
		if !b.White {
			rank, pawn, from = 2, b.passant+8, b.passant-8
		}
		if b.passant/8 != rank || b.squares[b.passant] != 0 || b.squares[from] != 0 || b.squares[pawn] != piece('p', !b.White) {
			return "no pawn can be taken in passing there"
		}
	}
	return ""
}
