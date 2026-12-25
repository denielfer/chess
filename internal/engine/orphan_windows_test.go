package engine

import (
	"bufio"
	"fmt"
	"os"
	"os/exec"
	"strconv"
	"strings"
	"testing"
	"time"

	"golang.org/x/sys/windows"
)

// runHost is an "app" that starts an engine which ignores a closed stdin, and waits to
// be killed.
func runHost() {
	exe, _ := os.Executable()
	s := NewService(exe, testSettings, func(string, any) {}, nil)
	s.launcher.skipVerify = true
	s.launcher.env = []string{"FAKE_HOST=", "FAKE_UCI=immortal"}
	if st := s.Status(); !st.OK {
		fmt.Println("0", st.Error)
		os.Exit(1)
	}
	fmt.Println(s.play.p.cmd.Process.Pid)
	time.Sleep(time.Minute)
	os.Exit(1)
}

func TestEngineDiesWithCrashedApp(t *testing.T) {
	t.Parallel()
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	host := exec.Command(exe)
	host.Env = append(os.Environ(), "FAKE_HOST=1")
	out, err := host.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	if err := host.Start(); err != nil {
		t.Fatal(err)
	}
	defer func() { _ = host.Process.Kill(); _ = host.Wait() }()
	line, _ := bufio.NewReader(out).ReadString('\n')
	pid, _ := strconv.Atoi(strings.TrimSpace(line))
	if pid == 0 {
		t.Fatalf("host said %q", line)
	}
	h, err := windows.OpenProcess(windows.SYNCHRONIZE, false, uint32(pid))
	if err != nil {
		t.Fatal(err)
	}
	defer windows.CloseHandle(h)
	if ev, _ := windows.WaitForSingleObject(h, 0); ev != uint32(windows.WAIT_TIMEOUT) {
		t.Fatal("the engine was not running")
	}
	_ = host.Process.Kill()
	if ev, _ := windows.WaitForSingleObject(h, 5000); ev != windows.WAIT_OBJECT_0 {
		t.Fatal("the engine outlived the app")
	}
}
