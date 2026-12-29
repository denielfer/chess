//go:build windows

package library

import (
	"path/filepath"
	"syscall"
	"testing"
)

// A backup or an antivirus holds one game while the list is read for the first time.
func TestLockedGameComesBack(t *testing.T) {
	dir := tempDir(t)
	g, err := open(t, dir).SaveGame(sampleGame())
	if err != nil {
		t.Fatal(err)
	}
	s := open(t, dir) // the app starts again
	p, _ := syscall.UTF16PtrFromString(filepath.Join(dir, "games", g.ID+".json"))
	h, err := syscall.CreateFile(p, syscall.GENERIC_READ, 0, nil, syscall.OPEN_EXISTING, 0, 0)
	if err != nil {
		t.Fatal(err)
	}
	listIDs(t, s)
	_ = syscall.CloseHandle(h)
	if ids := listIDs(t, s); len(ids) != 1 {
		t.Errorf("the file is free again, but the list has %d games, want 1", len(ids))
	}
	g.Review = sampleReview(3)
	if _, err := s.SaveGame(g); err != nil {
		t.Errorf("its review cannot be saved: %v", err)
	}
}
