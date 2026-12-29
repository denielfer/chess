package engine

import (
	"bufio"
	"fmt"
	"log/slog"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"chess/internal/model"
)

// The test binary doubles as a UCI engine whose behaviour depends on the first move of
// the position, so one process can be made to misbehave and then be used normally.
const (
	moveCrash    = "a2a3" // exits with a reason
	moveHang     = "b2b3" // stops answering anything
	moveDeaf     = "c2c3" // answers isready but ignores stop
	moveBad      = "d2d3" // invalid bestmove
	moveEndless  = "f2f3" // searches until stopped
	moveNoMoves  = "g2g3" // no legal moves, waits for stop
	moveExitIdle = "h2h3" // normal, then exits after the answer
	moveStuck    = "a2a4" // stays at depth 12 until stopped
	moveStuckOne = "b2b4" // the same, but only in the first search of the test
)

func TestMain(m *testing.M) {
	switch {
	case os.Getenv("FAKE_HOST") != "":
		runHost()
	case os.Getenv("FAKE_UCI") != "":
		runFake(os.Getenv("FAKE_UCI"))
	default:
		os.Exit(m.Run())
	}
}

func runFake(mode string) {
	var logFile *os.File
	if p := os.Getenv("FAKE_LOG"); p != "" {
		logFile, _ = os.OpenFile(p, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o644)
	}
	first, endless := "", false
	stuck := func() {
		fmt.Println("info depth 12 multipv 1 score cp 12 nodes 100 nps 1000 time 1 pv e7e5 b1c3")
		endless = true
	}
	sc := bufio.NewScanner(os.Stdin)
	for sc.Scan() {
		line := sc.Text()
		if logFile != nil {
			fmt.Fprintln(logFile, line)
		}
		f := strings.Fields(line)
		switch f[0] {
		case "uci":
			if mode == "mute" {
				time.Sleep(time.Hour)
			}
			fmt.Println("id name Fake 1\noption name Threads type spin default 1 min 1 max 8")
			fmt.Println("option name Hash type spin default 16 min 1 max 1024\noption name MultiPV type spin default 1 min 1 max 256")
			fmt.Println("option name UCI_LimitStrength type check default false\noption name UCI_Elo type spin default 1320 min 1320 max 3190")
			fmt.Println("option name Skill Level type spin default 20 min 0 max 20\nuciok")
		case "isready":
			fmt.Println("readyok")
		case "position":
			first = ""
			if i := strings.Index(line, " moves "); i >= 0 {
				first = strings.Fields(line[i+7:])[0]
			}
		case "go":
			switch first {
			case moveCrash:
				fmt.Println("info string CRITICAL ERROR: Command `x` failed. Reason: Illegal move: a2a3")
				os.Exit(1)
			case moveHang:
				time.Sleep(time.Hour)
			case moveDeaf:
			case moveBad:
				fmt.Println("bestmove quit;rm")
			case moveNoMoves:
				fmt.Println("info depth 0 score mate 0")
				endless = true
			case moveStuck:
				stuck()
			case moveStuckOne:
				if b, _ := os.ReadFile(os.Getenv("FAKE_LOG")); strings.Count(string(b), "\ngo ") == 1 {
					stuck()
					break
				}
				// The lower depth must not take the place of the lines of the first engine.
				fmt.Println("info depth 5 multipv 1 score cp 5 nodes 50 nps 1000 time 1 pv d7d5")
				fmt.Println("info depth 24 multipv 1 score cp 24 nodes 500 nps 1000 time 9 pv e7e5 g1f3\nbestmove e7e5")
			case moveEndless:
				for d := 1; d <= 20; d++ {
					fmt.Printf("info depth %d multipv 1 score cp %d nodes %d nps 1000 time 1 pv e7e5\n", d, d, d*100)
				}
				endless = true
			default:
				fmt.Println("info depth 9 multipv 1 score cp 33 nodes 100 nps 1000 time 1 pv e7e5 g1f3\nbestmove e7e5")
				if first == moveExitIdle {
					os.Exit(0)
				}
			}
		case "stop":
			if endless {
				endless = false
				if first == moveNoMoves {
					fmt.Println("bestmove (none)")
				} else {
					fmt.Println("bestmove e7e5")
				}
			}
		case "quit":
			return
		}
	}
	if mode == "immortal" { // only a kill ends it
		time.Sleep(time.Hour)
	}
}

type event struct {
	name string
	data any
}

// recorder collects emitted events.
type recorder struct {
	mu     sync.Mutex
	events []event
	added  chan struct{}
}

func (r *recorder) emit(name string, data any) {
	r.mu.Lock()
	r.events = append(r.events, event{name, data})
	r.mu.Unlock()
	select {
	case r.added <- struct{}{}:
	default:
	}
}

func (r *recorder) analyses() (out []model.AnalysisUpdate) {
	r.mu.Lock()
	defer r.mu.Unlock()
	for _, e := range r.events {
		if u, ok := e.data.(model.AnalysisUpdate); ok {
			out = append(out, u)
		}
	}
	return out
}

func (r *recorder) reviews() (out []model.ReviewProgress) {
	r.mu.Lock()
	defer r.mu.Unlock()
	for _, e := range r.events {
		if u, ok := e.data.(model.ReviewProgress); ok {
			out = append(out, u)
		}
	}
	return out
}

func (r *recorder) waitFor(t *testing.T, what string, cond func() bool) {
	t.Helper()
	timeout := time.After(20 * time.Second)
	for !cond() {
		select {
		case <-r.added:
		case <-time.After(20 * time.Millisecond):
		case <-timeout:
			t.Fatalf("timed out waiting for %s", what)
		}
	}
}

func testSettings() model.Settings { return model.Settings{Threads: 2, HashMB: 16} }

func newTestService(t *testing.T, path string) (*Service, *recorder) {
	t.Helper()
	r := &recorder{added: make(chan struct{}, 1)}
	s := NewService(path, testSettings, r.emit, slog.New(slog.DiscardHandler))
	t.Cleanup(func() {
		_ = s.ServiceShutdown()
		s.launcher.mu.Lock()
		defer s.launcher.mu.Unlock()
		if n := len(s.launcher.procs); n != 0 {
			t.Errorf("%d engine processes left after shutdown", n)
		}
	})
	return s, r
}

func newFakeService(t *testing.T, mode string) (*Service, *recorder, string) {
	t.Helper()
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	log := filepath.Join(t.TempDir(), "commands.txt")
	s, r := newTestService(t, exe)
	s.launcher.skipVerify = true
	s.launcher.env = []string{"FAKE_UCI=" + mode, "FAKE_LOG=" + log}
	s.launcher.limits = timeouts{handshake: 10 * time.Second, ready: 10 * time.Second, idle: 700 * time.Millisecond, stop: 500 * time.Millisecond, stuck: 300 * time.Millisecond}
	return s, r, log
}

func request(moves ...string) model.MoveRequest {
	return model.MoveRequest{Moves: moves, Preset: model.Preset{Strength: model.Strength{Mode: "full"}, Limit: model.Limit{MoveTimeMs: 100}}}
}

func commands(t *testing.T, path string) string {
	t.Helper()
	b, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}

func TestFakeFailuresAndRestart(t *testing.T) {
	t.Parallel()
	for _, c := range []struct{ name, move, want string }{
		{"crash", moveCrash, "Illegal move: a2a3"},
		{"hang", moveHang, "stopped responding"},
		{"deaf", moveDeaf, "stopped responding"},
		{"bad move", moveBad, "invalid move"},
	} {
		t.Run(c.name, func(t *testing.T) {
			t.Parallel()
			s, _, _ := newFakeService(t, "ok")
			_, err := s.BestMove(request(c.move))
			if err == nil || !strings.Contains(err.Error(), c.want) {
				t.Fatalf("error = %v, want one with %q", err, c.want)
			}
			if got, err := s.BestMove(request("e2e4")); err != nil || got.Move != "e7e5" || got.Score.Cp != -33 {
				t.Fatalf("after the failure: %+v, %v", got, err)
			}
		})
	}
}

func TestFakeDiesWhileIdle(t *testing.T) {
	t.Parallel()
	s, _, _ := newFakeService(t, "ok")
	for range 5 {
		if got, err := s.BestMove(request(moveExitIdle)); err != nil || got.Move != "e7e5" {
			t.Fatalf("%+v, %v", got, err)
		}
	}
}

func TestFakeMuteEngine(t *testing.T) {
	t.Parallel()
	s, _, _ := newFakeService(t, "mute")
	s.launcher.limits.handshake = 300 * time.Millisecond
	if st := s.Status(); st.OK || !strings.Contains(st.Error, "did not answer") {
		t.Fatalf("status = %+v", st)
	}
}

func TestFakeCancelAndReplace(t *testing.T) {
	t.Parallel()
	for _, how := range []string{"cancel", "replace", "shutdown", "cancel hung", "cancel deaf"} {
		t.Run(how, func(t *testing.T) {
			t.Parallel()
			s, _, log := newFakeService(t, "ok")
			req := request(moveEndless)
			switch how {
			case "cancel hung":
				req = request(moveHang)
			case "cancel deaf":
				req = request(moveDeaf)
			}
			req.Preset.Limit = model.Limit{Depth: 50}
			type result struct {
				reply model.MoveReply
				err   error
			}
			got := make(chan result, 1)
			go func() {
				reply, err := s.BestMove(req)
				got <- result{reply, err}
			}()
			for start := time.Now(); ; time.Sleep(5 * time.Millisecond) {
				if b, _ := os.ReadFile(log); strings.Contains(string(b), "go depth") {
					break
				}
				if time.Since(start) > 15*time.Second {
					t.Fatal("search did not start")
				}
			}
			if st := s.Status(); !st.OK || st.Name != "Fake 1" {
				t.Errorf("status during a search = %+v", st)
			}
			switch how {
			case "replace":
				if r, err := s.BestMove(request("e2e4")); err != nil || r.Move != "e7e5" {
					t.Errorf("new request: %+v, %v", r, err)
				}
			case "shutdown":
				_ = s.ServiceShutdown()
			default:
				s.CancelMove()
			}
			select {
			case r := <-got:
				if r.err != nil || !r.reply.Cancelled || r.reply.Move != "" {
					t.Fatalf("%+v", r)
				}
			case <-time.After(5 * time.Second):
				t.Fatal("cancelled request did not return")
			}
		})
	}
}

func TestFakeOptionsOnlyOnChange(t *testing.T) {
	t.Parallel()
	s, _, log := newFakeService(t, "ok")
	elo := request("e2e4")
	elo.Preset.Strength = model.Strength{Mode: "elo", Elo: 1500}
	next := request("e2e4", "e7e5", "g1f3")
	next.Preset.Strength = elo.Preset.Strength
	other := request("d2d4")
	other.Preset.Strength = model.Strength{Mode: "skill", Skill: 3}
	for _, r := range []model.MoveRequest{elo, next, other} {
		if _, err := s.BestMove(r); err != nil {
			t.Fatal(err)
		}
	}
	got := commands(t, log)
	for want, n := range map[string]int{
		"setoption name Threads value 2\n": 1, "setoption name Hash value 16\n": 1, "setoption name MultiPV value 1\n": 1,
		"setoption name UCI_LimitStrength value true\n": 1, "setoption name UCI_LimitStrength value false\n": 1,
		"setoption name UCI_Elo value 1500\n": 1, "setoption name Skill Level value 3\n": 1, "ucinewgame\n": 2,
	} {
		if strings.Count(got, want) != n {
			t.Errorf("%q sent %d times, want %d", want, strings.Count(got, want), n)
		}
	}
}

func TestFakeAnalysis(t *testing.T) {
	t.Parallel()
	s, r, _ := newFakeService(t, "ok")
	start := func(id string, moves ...string) {
		t.Helper()
		if err := s.StartAnalysis(model.AnalysisRequest{SessionID: id, Moves: moves, MultiPV: 1}); err != nil {
			t.Fatal(err)
		}
	}
	last := func() model.AnalysisUpdate {
		if a := r.analyses(); len(a) > 0 {
			return a[len(a)-1]
		}
		return model.AnalysisUpdate{}
	}

	start("endless", moveEndless)
	r.waitFor(t, "depth 20", func() bool { return last().Depth == 20 })
	if u := last(); u.Done || len(u.Lines) != 1 || u.Lines[0].Score.Cp != -20 || u.Lines[0].Rank != 1 {
		t.Fatalf("%+v", u)
	}
	s.StopAnalysis()
	n := len(r.analyses())
	time.Sleep(150 * time.Millisecond)
	if len(r.analyses()) != n {
		t.Fatal("event after StopAnalysis")
	}

	start("over", moveNoMoves)
	r.waitFor(t, "no legal moves", func() bool { return last().SessionID == "over" })
	time.Sleep(100 * time.Millisecond)
	if a := r.analyses(); len(a) != n+1 || !last().Done || last().Lines == nil || len(last().Lines) != 0 || last().Error != "" {
		t.Fatalf("%+v", a[n:])
	}

	start("crash", moveCrash)
	r.waitFor(t, "the error", func() bool { return last().SessionID == "crash" && last().Done })
	if !strings.Contains(last().Error, "Illegal move") || last().Lines == nil {
		t.Fatalf("%+v", last())
	}

	if err := s.StartAnalysis(model.AnalysisRequest{Moves: []string{"e2e4\nquit"}}); err == nil {
		t.Fatal("invalid move accepted")
	}
}

func TestFakeStuckSearch(t *testing.T) {
	t.Parallel()
	handshakes := func(log string) int { return strings.Count(commands(t, log), "uci\n") }
	for _, c := range []struct {
		name, move   string
		depth, score int
	}{
		{"once", moveStuckOne, 24, -24},
		{"always", moveStuck, 12, -12}, // the second engine is stopped and its result counts
	} {
		t.Run(c.name, func(t *testing.T) {
			t.Parallel()
			t.Run("analysis", func(t *testing.T) {
				t.Parallel()
				s, r, log := newFakeService(t, "ok")
				if err := s.StartAnalysis(model.AnalysisRequest{SessionID: "a", Moves: []string{c.move}, MultiPV: 1, Depth: 24}); err != nil {
					t.Fatal(err)
				}
				r.waitFor(t, "the end", func() bool { a := r.analyses(); return len(a) > 0 && a[len(a)-1].Done })
				a := r.analyses()
				for i, u := range a {
					if u.Error != "" || (i > 0 && u.Depth < a[i-1].Depth) {
						t.Errorf("%+v", u)
					}
				}
				if u := a[len(a)-1]; u.Depth != c.depth || len(u.Lines) != 1 || u.Lines[0].Score.Cp != c.score {
					t.Errorf("%+v", u)
				}
				if n := handshakes(log); n != 2 {
					t.Errorf("%d engines started, want 2", n)
				}
			})
			t.Run("review", func(t *testing.T) {
				t.Parallel()
				s, r, _ := newFakeService(t, "ok")
				if err := s.StartReview(model.ReviewRequest{ID: "r", Moves: []string{c.move}, Depth: 24}); err != nil {
					t.Fatal(err)
				}
				r.waitFor(t, "the review", func() bool { p := r.reviews(); return len(p) > 0 && p[len(p)-1].Finished })
				all := r.reviews()
				last := all[len(all)-1]
				if last.Error != "" || last.Review == nil {
					t.Fatalf("%+v", last)
				}
				if e := last.Review.Positions[1]; e.Best != "e7e5" || e.Depth != c.depth || e.Score.Cp != c.score {
					t.Errorf("%+v", e)
				}
			})
			t.Run("move", func(t *testing.T) {
				t.Parallel()
				s, _, _ := newFakeService(t, "ok")
				req := request(c.move)
				req.Preset.Limit = model.Limit{Depth: 24}
				if got, err := s.BestMove(req); err != nil || got.Move != "e7e5" || got.Depth != c.depth {
					t.Errorf("%+v, %v", got, err)
				}
			})
		})
	}

	// Without a limit there is one replacement, then the search goes on until stopped.
	t.Run("endless", func(t *testing.T) {
		t.Parallel()
		s, r, log := newFakeService(t, "ok")
		if err := s.StartAnalysis(model.AnalysisRequest{SessionID: "a", Moves: []string{moveStuck}, MultiPV: 1}); err != nil {
			t.Fatal(err)
		}
		r.waitFor(t, "the second engine", func() bool {
			b, _ := os.ReadFile(log)
			return strings.Count(string(b), goInfinite+"\n") == 2
		})
		time.Sleep(time.Second)
		if a := r.analyses(); len(a) == 0 || a[len(a)-1].Done || a[len(a)-1].Error != "" {
			t.Errorf("%+v", a)
		}
		if n := handshakes(log); n != 2 {
			t.Errorf("%d engines started, want 2", n)
		}
	})
}

func TestProgress(t *testing.T) {
	t.Parallel()
	start := time.Now()
	at := func(s int) time.Time { return start.Add(time.Duration(s) * time.Second) }
	line := func(depth, rank int) info {
		return info{depth: depth, rank: rank, hasScore: true, pv: []string{"e2e4"}}
	}
	g := progress{least: 15 * time.Second, begun: start, last: start}
	if g.stuck(at(15)) || !g.stuck(at(16)) {
		t.Error("nothing at all: want stuck after 15 s")
	}
	g.add(line(12, 1), at(1))
	g.add(line(11, 3), at(9)) // the previous depth, printed again
	g.add(line(12, 1), at(9))
	bound := line(13, 1)
	bound.bound = true
	g.add(bound, at(9))
	if g.stuck(at(16)) || !g.stuck(at(17)) {
		t.Error("repeated lines and bounds are no progress")
	}
	g.add(line(12, 2), at(60)) // a deep search takes its time
	if g.stuck(at(300)) || !g.stuck(at(301)) {
		t.Error("after 60 s: want stuck after 240 s more")
	}
}

func TestFakeRapidReplacement(t *testing.T) {
	t.Parallel()
	s, r, _ := newFakeService(t, "ok")
	order := map[string]int{}
	for i := range 60 {
		id := fmt.Sprint(i)
		order[id] = i
		if err := s.StartAnalysis(model.AnalysisRequest{SessionID: id, Moves: []string{moveEndless}, MultiPV: 1}); err != nil {
			t.Fatal(err)
		}
		time.Sleep(time.Duration(i%4) * 3 * time.Millisecond)
	}
	r.waitFor(t, "the last session", func() bool {
		a := r.analyses()
		return len(a) > 0 && a[len(a)-1].SessionID == "59" && a[len(a)-1].Depth == 20
	})
	seen := 0
	for _, u := range r.analyses() {
		if order[u.SessionID] < seen {
			t.Fatalf("session %s sent an event after session %d", u.SessionID, seen)
		}
		seen = order[u.SessionID]
	}
}

func TestFakeReviewRemembers(t *testing.T) {
	t.Parallel()
	s, r, log := newFakeService(t, "ok")
	searches := func() int { return strings.Count(commands(t, log), "\ngo ") }
	n := 0
	review := func(fen string, depth, moveTimeMs, want int, moves ...string) {
		t.Helper()
		before := 0
		if n > 0 {
			before = searches()
		}
		n++
		id := strconv.Itoa(n)
		if err := s.StartReview(model.ReviewRequest{ID: id, StartFEN: fen, Moves: moves, Depth: depth, MoveTimeMs: moveTimeMs}); err != nil {
			t.Fatal(err)
		}
		var last model.ReviewProgress
		r.waitFor(t, "review "+id, func() bool {
			all := r.reviews()
			if len(all) == 0 {
				return false
			}
			last = all[len(all)-1]
			return last.ID == id && last.Finished
		})
		if last.Error != "" || last.Review == nil || len(last.Review.Positions) != len(moves)+1 {
			t.Fatalf("%+v", last)
		}
		if got := searches() - before; got != want {
			t.Errorf("review %s: %d searches, want %d", id, got, want)
		}
	}
	const afterE4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1"
	review("", 0, 50, 2, "e2e4")
	review("", 0, 50, 1, "e2e4", "e7e5")                   // only the new position
	review(afterE4, 0, 50, 0, "e7e5")                      // the same positions, from a FEN
	review(afterE4, 0, 60, 2, "e7e5")                      // more time than before
	review(afterE4, 5, 1000, 2, "e7e5")                    // a depth is better than any time
	review(afterE4, 0, 900, 0, "e7e5")                     // and is enough for it
	review(afterE4, 6, 1000, 2, "e7e5")                    // but not for more depth
	review("", 6, 1000, 5, "g1f3", "g8f6", "f3g1", "f6g8") // a longer game is all searched: may repeat
}

func TestFakeReviewLifecycle(t *testing.T) {
	t.Parallel()
	s, r, _ := newFakeService(t, "ok")
	count := func(id string, f func(model.ReviewProgress) bool) (n int) {
		for _, p := range r.reviews() {
			if p.ID == id && f(p) {
				n++
			}
		}
		return n
	}
	finished := func(p model.ReviewProgress) bool { return p.Finished }

	if err := s.StartReview(model.ReviewRequest{ID: "bad", Moves: []string{moveCrash}, Depth: 1}); err != nil {
		t.Fatal(err)
	}
	r.waitFor(t, "the error", func() bool { return count("bad", finished) == 1 })
	if all := r.reviews(); all[len(all)-1].Error == "" || all[len(all)-1].Review != nil {
		t.Fatalf("%+v", all)
	}

	// The position after f2f3 never ends by itself in the fake engine.
	for _, id := range []string{"same", "same", "same"} {
		if err := s.StartReview(model.ReviewRequest{ID: id, Moves: []string{moveEndless}, Depth: 1}); err != nil {
			t.Fatal(err)
		}
	}
	if n := count("same", finished); n != 2 {
		t.Fatalf("%d replaced reviews reported, want 2", n)
	}
	s.CancelReview()
	s.CancelReview()
	if n := count("same", func(p model.ReviewProgress) bool { return p.Finished && p.Cancelled }); n != 3 {
		t.Fatalf("%d cancelled reviews reported, want 3", n)
	}

	if err := s.StartReview(model.ReviewRequest{ID: "good", Moves: []string{"e2e4", "e7e5"}, Depth: 1}); err != nil {
		t.Fatal(err)
	}
	r.waitFor(t, "the review", func() bool { return count("good", finished) == 1 })
	done := 0
	for _, p := range r.reviews() {
		if p.ID != "good" {
			continue
		}
		if p.Total != 3 || (!p.Finished && p.Done != done+1) || (p.Finished && (p.Done != 3 || p.Review == nil)) {
			t.Fatalf("%+v after %d", p, done)
		}
		done = p.Done
	}
}

func TestVerify(t *testing.T) {
	t.Parallel()
	dir := t.TempDir()
	s, _ := newTestService(t, filepath.Join(dir, "none.exe"))
	s.launcher.skipVerify = false
	if st := s.Status(); st.OK || !strings.Contains(st.Error, "get-engine.ps1") {
		t.Fatalf("%+v", st)
	}
	wrong := filepath.Join(dir, "wrong.exe")
	if err := os.WriteFile(wrong, []byte("not an engine"), 0o755); err != nil {
		t.Fatal(err)
	}
	s, _ = newTestService(t, wrong)
	s.launcher.skipVerify = false
	if _, err := s.BestMove(request()); err == nil || !strings.Contains(err.Error(), "checksum") {
		t.Fatalf("error = %v", err)
	}
}
