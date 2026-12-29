// Package rules knows how the pieces move: legal moves, captures and what an exchange is
// worth. The review uses it to tell sacrifices and opening moves apart.
package rules

import (
	"errors"
	"fmt"
	"strings"
)

const startFEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"

// Board is a position. Squares are numbered 0 (a1) to 63 (h8); pieces are FEN letters,
// 0 for an empty square. It is a value: Play returns a new one.
type Board struct {
	squares [64]byte
	White   bool    // White is to move
	castle  [4]bool // K, Q, k, q
	passant int     // square behind a pawn that has just moved two, or -1
}

// Move goes from one square to another. Promotion is a lower-case letter or 0.
type Move struct {
	From, To  int
	Promotion byte
}

func (m Move) String() string {
	s := squareName(m.From) + squareName(m.To)
	if m.Promotion != 0 {
		s += string(m.Promotion)
	}
	return s
}

func squareName(s int) string { return string([]byte{byte('a' + s%8), byte('1' + s/8)}) }

func parseSquare(s string) int {
	if len(s) != 2 || s[0] < 'a' || s[0] > 'h' || s[1] < '1' || s[1] > '8' {
		return -1
	}
	return int(s[0]-'a') + 8*int(s[1]-'1')
}

func isWhite(p byte) bool { return p >= 'A' && p <= 'Z' }
func lower(p byte) byte   { return p | 0x20 }

// piece gives the letter the colour of the side.
func piece(kind byte, white bool) byte {
	if white {
		return kind &^ 0x20
	}
	return kind
}

// Parse reads a FEN; "" is the standard start.
func Parse(fen string) (Board, error) {
	b := Board{passant: -1}
	if fen == "" {
		fen = startFEN
	}
	f := strings.Fields(fen)
	if len(f) < 4 {
		return b, errors.New("incomplete FEN")
	}
	ranks := strings.Split(f[0], "/")
	if len(ranks) != 8 {
		return b, errors.New("a board has eight ranks")
	}
	for i, rank := range ranks {
		file := 0
		for _, c := range []byte(rank) {
			switch {
			case c >= '1' && c <= '8':
				file += int(c - '0')
			case strings.IndexByte("pnbrqkPNBRQK", c) >= 0 && file < 8:
				b.squares[8*(7-i)+file] = c
				file++
			default:
				return b, fmt.Errorf("unexpected %q in FEN", c)
			}
		}
		if file != 8 {
			return b, errors.New("a rank has eight squares")
		}
	}
	b.White = f[1] == "w"
	for i, c := range []byte("KQkq") {
		b.castle[i] = strings.IndexByte(f[2], c) >= 0
	}
	if f[3] != "-" {
		b.passant = parseSquare(f[3])
	}
	return b, nil
}

// Key tells positions apart: pieces, side to move and castling rights.
func (b Board) Key() string {
	var k [69]byte
	copy(k[:], b.squares[:])
	for i, on := range append(b.castle[:], b.White) {
		if on {
			k[64+i] = 1
		}
	}
	return string(k[:])
}

// Passant is the square where a pawn can be taken in passing now, or "". Key leaves it out.
func (b Board) Passant() string {
	if b.passant < 0 {
		return ""
	}
	for _, m := range b.Legal() {
		if m.To == b.passant && lower(b.squares[m.From]) == 'p' && m.From%8 != m.To%8 {
			return squareName(m.To)
		}
	}
	return ""
}

var (
	knightSteps = [][2]int{{1, 2}, {2, 1}, {2, -1}, {1, -2}, {-1, -2}, {-2, -1}, {-2, 1}, {-1, 2}}
	straight    = [][2]int{{1, 0}, {-1, 0}, {0, 1}, {0, -1}}
	diagonal    = [][2]int{{1, 1}, {1, -1}, {-1, 1}, {-1, -1}}
	everyWay    = append(append([][2]int{}, straight...), diagonal...)
)

func shift(s int, d [2]int) int {
	f, r := s%8+d[0], s/8+d[1]
	if f < 0 || f > 7 || r < 0 || r > 7 {
		return -1
	}
	return f + 8*r
}

// attackers lists the squares from which a side attacks s.
func (b *Board) attackers(s int, white bool) []int {
	var out []int
	is := func(from int, kinds string) bool {
		p := b.squares[from]
		return p != 0 && isWhite(p) == white && strings.IndexByte(kinds, lower(p)) >= 0
	}
	back := -1
	if !white {
		back = 1
	}
	for _, side := range []int{-1, 1} {
		if from := shift(s, [2]int{side, back}); from >= 0 && is(from, "p") {
			out = append(out, from)
		}
	}
	for _, d := range knightSteps {
		if from := shift(s, d); from >= 0 && is(from, "n") {
			out = append(out, from)
		}
	}
	for i, d := range everyWay {
		kinds := "rq"
		if i >= len(straight) {
			kinds = "bq"
		}
		for from, n := shift(s, d), 1; from >= 0; from, n = shift(from, d), n+1 {
			if b.squares[from] == 0 {
				continue
			}
			if is(from, kinds) || n == 1 && is(from, "k") {
				out = append(out, from)
			}
			break
		}
	}
	return out
}

func (b *Board) inCheck(white bool) bool {
	king := strings.IndexByte(string(b.squares[:]), piece('k', white))
	return king >= 0 && len(b.attackers(king, !white)) > 0
}

// Legal lists the legal moves.
func (b Board) Legal() []Move {
	var out []Move
	try := func(m Move) {
		after := b.Play(m)
		if !after.inCheck(b.White) {
			out = append(out, m)
		}
	}
	for from, p := range b.squares {
		if p == 0 || isWhite(p) != b.White {
			continue
		}
		slide := func(steps [][2]int, far bool) {
			for _, d := range steps {
				for to := shift(from, d); to >= 0; to = shift(to, d) {
					q := b.squares[to]
					if q == 0 || isWhite(q) != b.White {
						try(Move{From: from, To: to})
					}
					if q != 0 || !far {
						break
					}
				}
			}
		}
		switch lower(p) {
		case 'p':
			b.pawnMoves(from, try)
		case 'n':
			slide(knightSteps, false)
		case 'b':
			slide(diagonal, true)
		case 'r':
			slide(straight, true)
		case 'q':
			slide(everyWay, true)
		case 'k':
			slide(everyWay, false)
			b.castling(from, try)
		}
	}
	return out
}

func (b *Board) pawnMoves(from int, try func(Move)) {
	up, home, last := 1, 1, 7
	if !b.White {
		up, home, last = -1, 6, 0
	}
	add := func(to int) {
		if to/8 != last {
			try(Move{From: from, To: to})
			return
		}
		for _, kind := range []byte("qrbn") {
			try(Move{From: from, To: to, Promotion: kind})
		}
	}
	if to := shift(from, [2]int{0, up}); to >= 0 && b.squares[to] == 0 {
		add(to)
		if from/8 == home && b.squares[to+8*up] == 0 {
			add(to + 8*up)
		}
	}
	for _, side := range []int{-1, 1} {
		to := shift(from, [2]int{side, up})
		if to < 0 {
			continue
		}
		if q := b.squares[to]; q != 0 && isWhite(q) != b.White || q == 0 && to == b.passant {
			add(to)
		}
	}
}

func (b *Board) castling(from int, try func(Move)) {
	home, rights := 4, b.castle[:2]
	if !b.White {
		home, rights = 60, b.castle[2:]
	}
	if from != home || len(b.attackers(from, !b.White)) > 0 {
		return
	}
	rook := piece('r', b.White)
	safe := func(s int) bool { return len(b.attackers(s, !b.White)) == 0 }
	if rights[0] && b.squares[home+3] == rook && b.squares[home+1] == 0 && b.squares[home+2] == 0 && safe(home+1) {
		try(Move{From: from, To: home + 2})
	}
	if rights[1] && b.squares[home-4] == rook && b.squares[home-1] == 0 && b.squares[home-2] == 0 && b.squares[home-3] == 0 && safe(home-1) {
		try(Move{From: from, To: home - 2})
	}
}

// Play makes a move that is at least possible for the piece.
func (b Board) Play(m Move) Board {
	p := b.squares[m.From]
	b.squares[m.From] = 0
	behind := b.passant
	b.passant = -1
	switch lower(p) {
	case 'p':
		if m.To == behind && b.squares[m.To] == 0 && m.From%8 != m.To%8 {
			b.squares[m.From/8*8+m.To%8] = 0
		}
		if d := m.To - m.From; d == 16 || d == -16 {
			b.passant = m.From + d/2
		}
		if m.Promotion != 0 {
			p = piece(m.Promotion, b.White)
		}
	case 'k':
		if d := m.To - m.From; m.From%8 == 4 && (d == 2 || d == -2) {
			rookFrom, rookTo := m.From+3, m.From+1
			if d < 0 {
				rookFrom, rookTo = m.From-4, m.From-1
			}
			b.squares[rookTo], b.squares[rookFrom] = b.squares[rookFrom], 0
		}
	}
	b.squares[m.To] = p
	for _, s := range []int{m.From, m.To} {
		switch s {
		case 4:
			b.castle[0], b.castle[1] = false, false
		case 7:
			b.castle[0] = false
		case 0:
			b.castle[1] = false
		case 60:
			b.castle[2], b.castle[3] = false, false
		case 63:
			b.castle[2] = false
		case 56:
			b.castle[3] = false
		}
	}
	b.White = !b.White
	return b
}

// Find returns the legal move written as UCI ("e2e4", "e7e8q").
func (b Board) Find(uci string) (Move, bool) {
	for _, m := range b.Legal() {
		if m.String() == uci {
			return m, true
		}
	}
	return Move{}, false
}

// FindSAN returns the legal move written as in a score sheet ("Nf3", "exd5", "O-O").
func (b Board) FindSAN(san string) (Move, bool) {
	san = strings.TrimRight(san, "+#!?")
	var found []Move
	for _, m := range b.Legal() {
		if b.matches(m, san) {
			found = append(found, m)
		}
	}
	if len(found) != 1 {
		return Move{}, false
	}
	return found[0], true
}

func (b *Board) matches(m Move, san string) bool {
	kind := lower(b.squares[m.From])
	if san == "O-O" || san == "O-O-O" {
		return kind == 'k' && m.To-m.From == map[string]int{"O-O": 2, "O-O-O": -2}[san]
	}
	want, promotion := byte('p'), byte(0)
	if i := strings.IndexByte(san, '='); i >= 0 && i+1 < len(san) {
		promotion = lower(san[i+1])
		san = san[:i]
	}
	if san != "" && isWhite(san[0]) {
		want = lower(san[0])
		san = san[1:]
	}
	san = strings.ReplaceAll(san, "x", "")
	if len(san) < 2 || kind != want || m.Promotion != promotion || squareName(m.To) != san[len(san)-2:] {
		return false
	}
	from := squareName(m.From)
	for _, c := range []byte(san[:len(san)-2]) { // which of two pieces: file, rank or both
		if c != from[0] && c != from[1] {
			return false
		}
	}
	return true
}
