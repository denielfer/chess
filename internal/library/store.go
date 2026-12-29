package library

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"
	"unicode"
)

const tempPrefix = ".tmp-"

var idPattern = regexp.MustCompile(`^[0-9]{8}-[0-9]{9}-[0-9a-f]{6}$`)

func validID(id string) bool { return idPattern.MatchString(id) }

// idGenerator makes ids that sort by creation time, even within one millisecond.
type idGenerator struct {
	mu   sync.Mutex
	last int64
}

func (g *idGenerator) next() string {
	g.mu.Lock()
	ms := max(time.Now().UnixMilli(), g.last+1)
	g.last = ms
	g.mu.Unlock()
	var b [3]byte
	_, _ = rand.Read(b[:]) // never fails, see crypto/rand
	return stamp(time.UnixMilli(ms)) + "-" + hex.EncodeToString(b[:])
}

func stamp(t time.Time) string {
	return strings.Replace(t.UTC().Format("20060102-150405.000"), ".", "", 1)
}

// retry repeats a file operation: on Windows an antivirus or indexer can hold a file
// open for a moment.
func retry(op func() error) error {
	var err error
	for i := range 6 {
		if err = op(); err == nil || errors.Is(err, fs.ErrNotExist) {
			return err
		}
		time.Sleep(5 * time.Millisecond << i)
	}
	return err
}

func readFile(path string) (data []byte, err error) {
	err = retry(func() error {
		data, err = os.ReadFile(path)
		return err
	})
	return data, err
}

// writeFile replaces path in one step: a crash leaves either the old or the new file.
func writeFile(path string, data []byte) error {
	// The folder may have gone away while the app was open.
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	f, err := os.CreateTemp(filepath.Dir(path), tempPrefix+"*")
	if err != nil {
		return err
	}
	tmp := f.Name()
	_, err = f.Write(data)
	if err == nil {
		err = f.Sync()
	}
	if cerr := f.Close(); err == nil {
		err = cerr
	}
	if err == nil {
		err = retry(func() error { return os.Rename(tmp, path) })
	}
	if err != nil {
		_ = os.Remove(tmp)
	}
	return err
}

// moveAside renames path to dst, or dst-2, dst-3... so that nothing is overwritten.
func moveAside(path, dst string) (string, error) {
	target := dst
	for i := 2; ; i++ {
		if _, err := os.Lstat(target); errors.Is(err, fs.ErrNotExist) {
			break
		} else if err != nil {
			return "", err
		}
		target = fmt.Sprintf("%s-%d", dst, i)
	}
	return target, retry(func() error { return os.Rename(path, target) })
}

// setAside keeps a damaged file under another name.
func (s *Service) setAside(path string, cause error) error {
	target, err := moveAside(path, path+".corrupt-"+stamp(time.Now()))
	if err != nil {
		s.log.Error("damaged file could not be set aside", "file", path, "cause", cause, "error", err)
		return err
	}
	s.log.Warn("damaged file set aside", "file", path, "kept_as", target, "cause", cause)
	return nil
}

// removeStaleTemps clears what a crash in the middle of a write left behind. Recent
// files are kept: they may belong to another running copy of the app.
func (s *Service) removeStaleTemps(dir string) {
	paths, _ := filepath.Glob(filepath.Join(dir, tempPrefix+"*"))
	for _, p := range paths {
		if info, err := os.Lstat(p); err == nil && info.Mode().IsRegular() && time.Since(info.ModTime()) > time.Hour {
			_ = os.Remove(p)
		}
	}
}

// jsonFile is one of the single-file stores.
type jsonFile struct {
	path string
	// blocked is set when the file exists but could be neither read nor set aside.
	// Saving would then destroy data that was never loaded, so it is refused.
	blocked error
}

// load decodes the file into v and reports whether that worked. When it did not, v may
// be half filled and the caller must fall back to its defaults.
func (s *Service) load(f *jsonFile, v any) bool {
	data, err := readFile(f.path)
	if errors.Is(err, fs.ErrNotExist) {
		return false
	}
	if err != nil {
		s.log.Error("file could not be read", "file", f.path, "error", err)
		f.blocked = err
		return false
	}
	if err := json.Unmarshal(data, v); err != nil {
		f.blocked = s.setAside(f.path, err)
		return false
	}
	return true
}

func (s *Service) save(f *jsonFile, v any) error {
	if f.blocked != nil {
		return fmt.Errorf("%s could not be read when the app started, so nothing was saved over it. Restart the app and try again", filepath.Base(f.path))
	}
	data, err := json.MarshalIndent(v, "", "  ")
	if err == nil {
		err = writeFile(f.path, data)
	}
	if err != nil {
		s.log.Error("file could not be written", "file", f.path, "error", err)
		return fmt.Errorf("could not save %s: %w", filepath.Base(f.path), err)
	}
	return nil
}

// cleanText makes user text fit on one line.
func cleanText(v string) string {
	v = strings.Map(func(r rune) rune {
		if unicode.IsControl(r) {
			return ' '
		}
		return r
	}, strings.ToValidUTF8(v, ""))
	return strings.TrimSpace(v)
}
