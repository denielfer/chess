// Package model holds the types shared by the backend services and, through the
// generated bindings, by the frontend. It is the contract between the parts.
package model

// MateCp is the centipawn value given to a position that is already checkmate
// (positive when White has won). Such a Score has Mate == 0.
const MateCp = 32000

// Event names sent to the frontend.
const (
	EventAnalysis = "analysis" // AnalysisUpdate
	EventReview   = "review"   // ReviewProgress
)

// Strength says how the engine is weakened.
type Strength struct {
	Mode       string `json:"mode"`       // "full", "elo" or "skill"
	Elo        int    `json:"elo"`        // 1320..3190, used when Mode == "elo"
	Skill      int    `json:"skill"`      // 0..20, used when Mode == "skill"
	BlunderPct int    `json:"blunderPct"` // 0..100: chance of deliberately playing a clearly weaker move
}

// Limit bounds one engine move. Zero means "not set"; if all are zero and the game
// has a clock, the engine manages its own time; with no clock it uses 1000 ms.
type Limit struct {
	MoveTimeMs int `json:"moveTimeMs"`
	Depth      int `json:"depth"`
	Nodes      int `json:"nodes"`
}

// Preset is an opponent. Built-in presets cannot be changed or deleted.
type Preset struct {
	ID          string   `json:"id"`
	Name        string   `json:"name"`
	Description string   `json:"description"`
	BuiltIn     bool     `json:"builtIn"`
	Strength    Strength `json:"strength"`
	Limit       Limit    `json:"limit"`
}

// TimeControl of a game. InitialMs == 0 means no clock.
type TimeControl struct {
	InitialMs   int `json:"initialMs"`
	IncrementMs int `json:"incrementMs"`
}

// MoveRequest asks for the engine's move. Moves are UCI ("e2e4", "e7e8q") from StartFEN
// ("" = standard start). WhiteMs/BlackMs are remaining clocks; both 0 = no clock.
type MoveRequest struct {
	StartFEN    string   `json:"startFen"`
	Moves       []string `json:"moves"`
	Preset      Preset   `json:"preset"`
	WhiteMs     int      `json:"whiteMs"`
	BlackMs     int      `json:"blackMs"`
	IncrementMs int      `json:"incrementMs"`
}

// MoveReply is the engine's move. Cancelled is true (and Move empty) when CancelMove,
// or a newer request, stopped the search: that is not an error.
type MoveReply struct {
	Move      string `json:"move"`
	Score     Score  `json:"score"`
	Depth     int    `json:"depth"`
	Cancelled bool   `json:"cancelled"`
}

// Score is ALWAYS from White's point of view. Mate != 0 means mate in |Mate| moves,
// positive when White mates; Cp is then 0. See MateCp for finished games.
type Score struct {
	Cp   int `json:"cp"`
	Mate int `json:"mate"`
}

// AnalysisRequest starts live analysis, replacing any running one. Depth and
// MoveTimeMs of 0 mean "until stopped".
type AnalysisRequest struct {
	SessionID  string   `json:"sessionId"`
	StartFEN   string   `json:"startFen"`
	Moves      []string `json:"moves"`
	MultiPV    int      `json:"multiPv"` // 1..5
	Depth      int      `json:"depth"`
	MoveTimeMs int      `json:"moveTimeMs"`
}

// Line is one candidate line. PV holds UCI moves.
type Line struct {
	Rank  int      `json:"rank"` // 1 = best
	Score Score    `json:"score"`
	PV    []string `json:"pv"`
}

// AnalysisUpdate is the payload of EventAnalysis (sent at most ~10 times a second).
// Lines is empty when the position has no legal moves.
type AnalysisUpdate struct {
	SessionID string `json:"sessionId"`
	Depth     int    `json:"depth"`
	Nodes     int64  `json:"nodes"`
	NPS       int64  `json:"nps"`
	TimeMs    int    `json:"timeMs"`
	Lines     []Line `json:"lines"`
	Done      bool   `json:"done"`
	Error     string `json:"error"`
}

// ReviewRequest reviews a whole game: every position, then every move.
type ReviewRequest struct {
	ID         string   `json:"id"`
	StartFEN   string   `json:"startFen"`
	Moves      []string `json:"moves"`
	MoveTimeMs int      `json:"moveTimeMs"` // per position; 0 = not set
	Depth      int      `json:"depth"`      // per position; 0 = not set
}

// PositionEval is the engine's view of one position.
type PositionEval struct {
	Score Score    `json:"score"`
	Best  string   `json:"best"` // "" when the game is over
	PV    []string `json:"pv"`
	Depth int      `json:"depth"`
}

// MoveReview classifies one move. Ply 0 is the first move of Moves.
type MoveReview struct {
	Ply  int    `json:"ply"`
	Move string `json:"move"`
	// Class is "brilliant", "great", "best", "excellent", "good", "book", "forced",
	// "inaccuracy", "mistake", "miss" or "blunder". Older reviews have only some of them.
	Class    string  `json:"class"`
	WinLoss  float64 `json:"winLoss"`  // win% lost by the mover, 0..100
	Accuracy float64 `json:"accuracy"` // 0..100
}

// GameReview has len(Moves)+1 Positions: Positions[i] is before move i.
type GameReview struct {
	Positions     []PositionEval `json:"positions"`
	Moves         []MoveReview   `json:"moves"`
	WhiteAccuracy float64        `json:"whiteAccuracy"`
	BlackAccuracy float64        `json:"blackAccuracy"`
	Opening       string         `json:"opening"` // "" when unknown
}

// ReviewProgress is the payload of EventReview. Review is set only when Finished
// without Error or Cancelled.
type ReviewProgress struct {
	ID        string      `json:"id"`
	Done      int         `json:"done"`
	Total     int         `json:"total"`
	Finished  bool        `json:"finished"`
	Cancelled bool        `json:"cancelled"`
	Error     string      `json:"error"`
	Review    *GameReview `json:"review"`
}

// EngineStatus says whether the engine can be used.
type EngineStatus struct {
	OK    bool   `json:"ok"`
	Name  string `json:"name"`
	Path  string `json:"path"`
	Error string `json:"error"`
}

// Game is a stored game. Result is "1-0", "0-1", "1/2-1/2" or "*".
type Game struct {
	ID          string      `json:"id"` // "" when saving a new game
	White       string      `json:"white"`
	Black       string      `json:"black"`
	PlayerColor string      `json:"playerColor"` // "white", "black" or "" (imported)
	PresetID    string      `json:"presetId"`
	Result      string      `json:"result"`
	Reason      string      `json:"reason"`   // e.g. "checkmate", "resignation", "time"
	PlayedAt    string      `json:"playedAt"` // RFC 3339
	TimeControl TimeControl `json:"timeControl"`
	StartFEN    string      `json:"startFen"`
	Moves       []string    `json:"moves"` // UCI
	PGN         string      `json:"pgn"`
	Review      *GameReview `json:"review"`
}

// GameSummary is one row of the game list, newest first.
type GameSummary struct {
	ID          string `json:"id"`
	White       string `json:"white"`
	Black       string `json:"black"`
	PlayerColor string `json:"playerColor"`
	Result      string `json:"result"`
	Reason      string `json:"reason"`
	PlayedAt    string `json:"playedAt"`
	PresetID    string `json:"presetId"`  // the opponent; "" when imported
	MoveCount   int    `json:"moveCount"` // plies
	Reviewed    bool   `json:"reviewed"`
	// Of a reviewed game, 0..100; -1 for a side that has not moved.
	WhiteAccuracy float64 `json:"whiteAccuracy"`
	BlackAccuracy float64 `json:"blackAccuracy"`
}

// Settings of the app.
type Settings struct {
	PlayerName      string `json:"playerName"`
	Threads         int    `json:"threads"` // engine threads for analysis
	HashMB          int    `json:"hashMb"`
	Sound           bool   `json:"sound"`
	Volume          int    `json:"volume"`     // 0 to 100
	BoardTheme      string `json:"boardTheme"` // one of library.boardThemes
	ShowCoordinates bool   `json:"showCoordinates"`
	ShowLegalMoves  bool   `json:"showLegalMoves"`
	Premoves        bool   `json:"premoves"`
	AutoQueen       bool   `json:"autoQueen"`
	ShowEvalBar     bool   `json:"showEvalBar"` // beside the board while playing
}

// Puzzle follows the Lichess format: FEN is before the opponent's move Moves[0]; the
// solver answers from Moves[1] on, alternating.
type Puzzle struct {
	ID     string   `json:"id"`
	FEN    string   `json:"fen"`
	Moves  []string `json:"moves"`
	Rating int      `json:"rating"`
	Themes []string `json:"themes"`
}

// PuzzleFilter picks puzzles. Zero ratings mean "near the player's rating"; Theme ""
// means any.
type PuzzleFilter struct {
	MinRating int    `json:"minRating"`
	MaxRating int    `json:"maxRating"`
	Widen     bool   `json:"widen"` // take the closest puzzles when the range has none
	Theme     string `json:"theme"`
}

// PuzzleStats is the player's progress.
type PuzzleStats struct {
	Rating     int `json:"rating"`
	Solved     int `json:"solved"`
	Failed     int `json:"failed"`
	Streak     int `json:"streak"`
	BestStreak int `json:"bestStreak"`
}
