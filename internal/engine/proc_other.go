//go:build !windows

package engine

import "os/exec"

func hideWindow(*exec.Cmd) {}

// processGroup does nothing here: a UCI engine quits when its stdin closes.
type processGroup struct{}

func newProcessGroup() (*processGroup, error) { return &processGroup{}, nil }
func (g *processGroup) add(*exec.Cmd) error   { return nil }
func (g *processGroup) close()                {}
