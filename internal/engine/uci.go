package engine

import (
	"bufio"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"log/slog"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
)

// engineSHA256 is the official Stockfish 19 build that get-engine.ps1 downloads.
const engineSHA256 = "45bc8e4969147db9c2eb533810637994619bff0eacc81ccfd9854394901bcbd0"

var (
	errClosed = errors.New("the app is closing")
	errHung   = errors.New("the chess engine stopped responding and was closed; it restarts on the next use")
	errStuck  = errors.New("the chess engine got stuck in a search and was closed; it restarts on the next use")
)

// timeouts are fields so that tests can shorten them.
type timeouts struct {
	handshake time.Duration
	ready     time.Duration // answer to isready, on top of the time to clear the hash
	idle      time.Duration // silence before a ping, and again before giving up
	stop      time.Duration // from "stop" to "bestmove"
	stuck     time.Duration // least time without progress before a search counts as stuck
}

var defaultTimeouts = timeouts{handshake: 20 * time.Second, ready: 10 * time.Second, idle: 5 * time.Second, stop: 5 * time.Second, stuck: 15 * time.Second}

// launcher starts engine processes and makes sure none is left behind.
type launcher struct {
	path       string
	env        []string // extra environment, for tests
	skipVerify bool
	limits     timeouts
	log        *slog.Logger

	verifyMu sync.Mutex
	verified bool

	mu     sync.Mutex
	closed bool
	name   string // of the last engine that started
	group  *processGroup
	procs  map[*proc]struct{}
}

// verify checks the engine file. A success is remembered; a failure is not, so running
// get-engine.ps1 is enough to recover.
func (l *launcher) verify() error {
	l.verifyMu.Lock()
	defer l.verifyMu.Unlock()
	if l.verified {
		return nil
	}
	f, err := os.Open(l.path)
	if errors.Is(err, fs.ErrNotExist) {
		if l.skipVerify {
			return errors.New("the chess engine set in CHESS_ENGINE was not found")
		}
		return errors.New("the chess engine file is missing: run get-engine.ps1 in the project folder to download it")
	}
	if err != nil {
		return fmt.Errorf("cannot open the chess engine file: %w", err)
	}
	defer f.Close()
	if !l.skipVerify {
		h := sha256.New()
		if _, err := io.Copy(h, f); err != nil {
			return fmt.Errorf("cannot read the chess engine file: %w", err)
		}
		if hex.EncodeToString(h.Sum(nil)) != engineSHA256 {
			return errors.New("the chess engine file is not the official Stockfish 19 (checksum mismatch), so it was not started: delete it and run get-engine.ps1 again")
		}
	}
	l.verified = true
	return nil
}

func (l *launcher) start() (*proc, error) {
	if err := l.verify(); err != nil {
		return nil, err
	}
	p, err := l.spawn()
	if err != nil {
		return nil, err
	}
	if err := p.handshake(l.limits.handshake); err != nil {
		p.kill()
		return nil, err
	}
	l.mu.Lock()
	l.name = p.name
	l.mu.Unlock()
	l.log.Info("engine started", "name", p.name, "pid", p.cmd.Process.Pid)
	return p, nil
}

func (l *launcher) spawn() (*proc, error) {
	path, err := filepath.Abs(l.path)
	if err != nil {
		return nil, err
	}
	cmd := exec.Command(path)
	cmd.Dir = filepath.Dir(path)
	cmd.WaitDelay = 2 * time.Second
	if len(l.env) > 0 {
		cmd.Env = append(os.Environ(), l.env...)
	}
	hideWindow(cmd)
	p := &proc{
		cmd:     cmd,
		in:      make(chan string, 16),
		lines:   make(chan string, 256),
		quit:    make(chan struct{}),
		exited:  make(chan struct{}),
		options: map[string]option{},
		set:     map[string]string{},
		limits:  l.limits,
	}
	cmd.Stderr = p
	stdin, err := cmd.StdinPipe()
	if err != nil {
		return nil, err
	}
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		return nil, err
	}

	l.mu.Lock()
	defer l.mu.Unlock()
	if l.closed {
		return nil, errClosed
	}
	if l.group == nil {
		if l.group, err = newProcessGroup(); err != nil {
			l.log.Warn("cannot create a job object for the engine", "error", err)
		}
	}
	if err := cmd.Start(); err != nil {
		return nil, fmt.Errorf("cannot start the chess engine: %w", err)
	}
	if l.group != nil {
		if err := l.group.add(cmd); err != nil {
			l.log.Warn("cannot add the engine to the job object", "error", err)
		}
	}
	l.procs[p] = struct{}{}
	go p.write(stdin)
	go func() {
		p.read(stdout)
		l.mu.Lock()
		delete(l.procs, p)
		l.mu.Unlock()
		close(p.exited)
		close(p.lines)
	}()
	return p, nil
}

func (l *launcher) knownName() string {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.name
}

// shutdown kills every engine and refuses new ones.
func (l *launcher) shutdown() {
	l.mu.Lock()
	l.closed = true
	procs := make([]*proc, 0, len(l.procs))
	for p := range l.procs {
		procs = append(procs, p)
		p.kill()
	}
	group := l.group
	l.group = nil
	l.mu.Unlock()

	if group != nil {
		group.close()
	}
	timeout := time.After(3 * time.Second)
	for _, p := range procs {
		select {
		case <-p.exited:
		case <-timeout:
			return
		}
	}
}

// proc is one running engine. Apart from kill, only the owner of its slot uses it.
type proc struct {
	cmd    *exec.Cmd
	in     chan string
	lines  chan string // closed when the process is gone
	quit   chan struct{}
	once   sync.Once
	exited chan struct{}
	limits timeouts

	name    string
	options map[string]option
	set     map[string]string // values already sent
	pending int               // isready commands without an answer yet

	mu     sync.Mutex
	reason string // last complaint, for the error message
}

func (p *proc) kill() {
	p.once.Do(func() {
		close(p.quit)
		_ = p.cmd.Process.Kill()
	})
}

func (p *proc) alive() bool {
	select {
	case <-p.exited:
		return false
	case <-p.quit:
		return false
	default:
		return true
	}
}

func (p *proc) write(stdin io.WriteCloser) {
	defer stdin.Close()
	for {
		select {
		case line := <-p.in:
			if _, err := io.WriteString(stdin, line+"\n"); err != nil {
				return
			}
		case <-p.quit:
			return
		case <-p.exited:
			return
		}
	}
}

// read returns when the process is gone.
func (p *proc) read(stdout io.Reader) {
	sc := bufio.NewScanner(stdout)
	sc.Buffer(make([]byte, 0, 64<<10), 4<<20)
loop:
	for sc.Scan() {
		line := strings.TrimSpace(sc.Text())
		if _, msg, ok := strings.Cut(line, "ERROR"); ok {
			if _, reason, ok := strings.Cut(msg, "Reason: "); ok {
				msg = reason
			}
			p.complain(msg)
		}
		select {
		case p.lines <- line:
		case <-p.quit:
			break loop
		}
	}
	_ = p.cmd.Process.Kill() // stdout is closed: the process is useless even if alive
	_ = p.cmd.Wait()
}

// Write receives the engine's stderr.
func (p *proc) Write(b []byte) (int, error) {
	p.complain(string(b))
	return len(b), nil
}

func (p *proc) complain(msg string) {
	msg = strings.Trim(strings.TrimSpace(msg), ": ")
	if msg == "" {
		return
	}
	if r := []rune(msg); len(r) > 200 {
		msg = string(r[:200])
	}
	p.mu.Lock()
	p.reason = msg
	p.mu.Unlock()
}

// died is the error for a process that ended on its own.
func (p *proc) died() error {
	p.mu.Lock()
	defer p.mu.Unlock()
	if p.reason != "" {
		return fmt.Errorf("the chess engine stopped: %s", p.reason)
	}
	return errors.New("the chess engine stopped unexpectedly; it restarts on the next use")
}

func (p *proc) send(line string) error {
	t := time.NewTimer(p.limits.idle)
	defer t.Stop()
	select {
	case p.in <- line:
		return nil
	case <-p.quit:
	case <-p.exited:
	case <-t.C: // the engine does not read its input
		p.kill()
		return errHung
	}
	return p.died()
}

func (p *proc) handshake(timeout time.Duration) error {
	if err := p.send("uci"); err != nil {
		return err
	}
	t := time.NewTimer(timeout)
	defer t.Stop()
	for {
		select {
		case line, ok := <-p.lines:
			if !ok {
				return p.died()
			}
			if name, ok := strings.CutPrefix(line, "id name "); ok {
				p.name = name
			} else if name, o, ok := parseOption(line); ok {
				p.options[name] = o
			} else if line == "uciok" {
				return nil
			}
		case <-t.C:
			return errors.New("the chess engine did not answer when it was started")
		}
	}
}

// setOption sends only changes, only options the engine has, clamped to its range.
func (p *proc) setOption(name, value string) error {
	o, ok := p.options[name]
	if !ok {
		return nil
	}
	if n, err := strconv.Atoi(value); err == nil && o.spin {
		value = strconv.Itoa(min(max(n, o.min), o.max))
	}
	if p.set[name] == value {
		return nil
	}
	if err := p.send("setoption name " + name + " value " + value); err != nil {
		return err
	}
	p.set[name] = value
	return nil
}

func (p *proc) ping() error {
	p.pending++
	return p.send("isready")
}

// sync waits until the engine has answered every ping, which also discards old output.
// If ctx ends first, the pings stay pending for the next sync.
func (p *proc) sync(ctx context.Context, timeout time.Duration) error {
	if err := p.ping(); err != nil {
		return err
	}
	t := time.NewTimer(timeout)
	defer t.Stop()
	for p.pending > 0 {
		select {
		case line, ok := <-p.lines:
			if !ok {
				return p.died()
			}
			if line == "readyok" {
				p.pending--
			}
		case <-ctx.Done():
			return ctx.Err()
		case <-t.C:
			p.kill()
			return errHung
		}
	}
	return nil
}

type setting struct{ name, value string }

// search is one "go".
type search struct {
	settings []setting
	hashMB   int
	newGame  bool
	pos      position
	// command is called right before the search starts, when it is known how long the
	// preparation took. After limit (0 = none) the engine is told to stop.
	command func() (goLine string, limit time.Duration)
	onInfo  func(info)
	onTick  func() // every tickEvery while searching; may be nil
	// onRestart is called when a stuck engine was replaced and the search starts again.
	onRestart func()
}

const (
	tickEvery  = 50 * time.Millisecond
	goInfinite = "go infinite"
	// A search is stuck when the next result takes this many times longer than everything
	// before it. Healthy searches stay far below, however deep they are.
	stuckFactor = 4
)

// progress notices a search that runs at full speed without ever finishing a depth.
// Stockfish 19 does that now and then, mostly with a hash filled by other positions. It
// still answers isready, so the ping cannot tell.
type progress struct {
	least       time.Duration
	begun, last time.Time
	depth, rank int
}

func (g *progress) add(in info, now time.Time) {
	if !in.hasScore || in.bound || len(in.pv) == 0 {
		return
	}
	if in.depth > g.depth || (in.depth == g.depth && in.rank > g.rank) {
		g.depth, g.rank, g.last = in.depth, in.rank, now
	}
}

// lastDepth is Stockfish's deepest iteration: "go infinite" then waits for "stop" in silence.
const lastDepth = 245

func (g *progress) stuck(now time.Time) bool {
	return g.depth < lastDepth && now.Sub(g.last) > max(g.least, stuckFactor*g.last.Sub(g.begun))
}

// slot owns one engine process, started on first use, and runs one search at a time.
type slot struct {
	launcher *launcher
	busy     chan struct{} // a mutex that can be waited on together with a context
	p        *proc
}

func newSlot(l *launcher) *slot { return &slot{launcher: l, busy: make(chan struct{}, 1)} }

func (s *slot) lock(ctx context.Context) error {
	select {
	case s.busy <- struct{}{}:
	case <-ctx.Done():
		return ctx.Err()
	}
	if err := ctx.Err(); err != nil {
		s.unlock()
		return err
	}
	return nil
}

func (s *slot) unlock() { <-s.busy }

// ensure must be called with the slot locked. It deliberately ignores contexts: quick
// successive requests would otherwise kill each other's starting engine for ever.
func (s *slot) ensure() (fresh bool, err error) {
	if s.p != nil && s.p.alive() {
		return false, nil
	}
	s.p = nil
	p, err := s.launcher.start()
	if err != nil {
		return false, err
	}
	s.p = p
	return true, nil
}

func (s *slot) prepare(ctx context.Context, q search) error {
	for _, o := range q.settings {
		if err := s.p.setOption(o.name, o.value); err != nil {
			return err
		}
	}
	if q.newGame {
		if err := s.p.send("ucinewgame"); err != nil {
			return err
		}
	}
	return s.p.sync(ctx, s.launcher.limits.ready+time.Duration(q.hashMB)*4*time.Millisecond)
}

// run searches and returns the best move, "" when there is no legal move. When ctx ends
// it stops the engine and returns ctx.Err().
func (s *slot) run(ctx context.Context, q search) (string, error) {
	if err := s.lock(ctx); err != nil {
		return "", err
	}
	defer s.unlock()
	best, err := s.search(ctx, q)
	if ctx.Err() != nil {
		return "", ctx.Err()
	}
	if err != nil {
		s.launcher.log.Error("engine search", "error", err)
	}
	return best, err
}

// search replaces an engine that gets stuck, once: a new process has an empty hash.
func (s *slot) search(ctx context.Context, q search) (string, error) {
	best, err := s.try(ctx, q, false)
	if !errors.Is(err, errStuck) || ctx.Err() != nil {
		return best, err
	}
	s.launcher.log.Warn("the engine got stuck in a search and is replaced", "position", q.pos.command())
	if q.onRestart != nil {
		q.onRestart()
	}
	return s.try(ctx, q, true)
}

// try runs the search on the current engine. When it gets stuck, the engine is killed and
// the error is errStuck, but on the last try it is told to stop and what it has counts.
func (s *slot) try(ctx context.Context, q search, last bool) (string, error) {
	for {
		fresh, err := s.ensure()
		if err != nil {
			return "", err
		}
		if err = s.prepare(ctx, q); err == nil {
			break
		}
		// An engine that died while idle gets one replacement.
		if fresh || ctx.Err() != nil {
			return "", err
		}
		s.p.kill()
	}
	p := s.p
	if err := p.send(q.pos.command()); err != nil {
		return "", err
	}
	goLine, limit := q.command()
	if err := p.send(goLine); err != nil {
		return "", err
	}

	var deadline <-chan time.Time
	if limit > 0 {
		t := time.NewTimer(limit)
		defer t.Stop()
		deadline = t.C
	}
	tick := time.NewTicker(tickEvery)
	defer tick.Stop()

	var stoppedAt, pingedAt time.Time
	lastSeen := time.Now()
	reached := progress{least: p.limits.stuck, begun: lastSeen, last: lastSeen}
	// A time limit ends a stuck search anyway. On the last try, a search that the user
	// has to stop may as well go on.
	watched := limit == 0 && !(last && goLine == goInfinite)
	stop := func() error {
		if !stoppedAt.IsZero() {
			return nil
		}
		stoppedAt = time.Now()
		return p.send("stop")
	}
	cancelled := false
	done := ctx.Done()
	for {
		var err error
		select {
		case line, ok := <-p.lines:
			if !ok {
				return "", p.died()
			}
			lastSeen, pingedAt = time.Now(), time.Time{}
			switch {
			case line == "readyok":
				p.pending--
			case strings.HasPrefix(line, "bestmove"):
				return parseBestMove(line)
			case strings.HasPrefix(line, "info "):
				in, ok := parseInfo(line)
				if !ok {
					break
				}
				reached.add(in, lastSeen)
				if q.onInfo != nil && !cancelled {
					q.onInfo(in)
				}
				// No legal moves. Some engines then wait for "stop" if the search
				// has no limit.
				if in.hasScore && in.depth == 0 && len(in.pv) == 0 {
					err = stop()
				}
			}
		case <-done:
			cancelled, done = true, nil
			err = stop()
		case <-deadline:
			err = stop()
		case <-tick.C:
			switch {
			case !stoppedAt.IsZero() && time.Since(stoppedAt) > p.limits.stop,
				!pingedAt.IsZero() && time.Since(pingedAt) > p.limits.idle:
				p.kill()
				return "", errHung
			case watched && stoppedAt.IsZero() && reached.stuck(time.Now()):
				if !last {
					p.kill()
					return "", errStuck
				}
				err = stop()
			case pingedAt.IsZero() && time.Since(lastSeen) > p.limits.idle:
				// A long silence is normal deep in a search, but an engine must
				// answer isready even then.
				pingedAt = time.Now()
				err = p.ping()
			}
			if q.onTick != nil && !cancelled {
				q.onTick()
			}
		}
		if err != nil {
			return "", err
		}
	}
}
