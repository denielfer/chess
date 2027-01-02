package main

import (
	"embed"
	"io"
	"log/slog"
	"os"
	"path/filepath"

	"github.com/wailsapp/wails/v3/pkg/application"

	"chess/internal/coach"
	"chess/internal/engine"
	"chess/internal/library"
	"chess/internal/model"
)

//go:embed all:frontend/dist
var assets embed.FS

func init() {
	application.RegisterEvent[model.AnalysisUpdate](model.EventAnalysis)
	application.RegisterEvent[model.ReviewProgress](model.EventReview)
	application.RegisterEvent[model.AssessmentProgress](model.EventAssessment)
}

// offlineWebviewArgs turn off what WebView2 sends out on its own.
var offlineWebviewArgs = []string{
	"--disable-background-networking",
	"--disable-component-update",
	"--disable-domain-reliability",
	"--metrics-recording-only",
	"--disable-crash-reporter",
	"--disable-breakpad",
	"--no-pings",
}

// dataDir is where games, presets and settings live. CHESS_DATA overrides it, so
// tests never touch real games.
func dataDir() string {
	if p := os.Getenv("CHESS_DATA"); p != "" {
		return p
	}
	base, err := os.UserConfigDir()
	if err != nil {
		return "chess-data"
	}
	return filepath.Join(base, "Chess")
}

// enginePath looks for Stockfish in CHESS_ENGINE, beside the app, one folder up (when
// the app runs from bin) and in the current folder.
func enginePath() string {
	if p := os.Getenv("CHESS_ENGINE"); p != "" {
		return p
	}
	rel := filepath.Join("engine", "stockfish.exe")
	fallback := rel
	if exe, err := os.Executable(); err == nil {
		dir := filepath.Dir(exe)
		fallback = filepath.Join(dir, rel)
		for _, p := range []string{fallback, filepath.Join(filepath.Dir(dir), rel)} {
			if _, err := os.Stat(p); err == nil {
				return p
			}
		}
	}
	if p, err := filepath.Abs(rel); err == nil {
		if _, err := os.Stat(p); err == nil {
			return p
		}
	}
	return fallback
}

func openLog(dir string) *slog.Logger {
	_ = os.MkdirAll(dir, 0o755)
	path := filepath.Join(dir, "chess.log")
	// Append: a second launch gets here before finding the open window, and must not
	// wipe that window's log. Start over only when the file has grown large.
	mode := os.O_APPEND
	if st, err := os.Stat(path); err == nil && st.Size() > 1<<20 {
		mode = os.O_TRUNC
	}
	var w io.Writer = os.Stderr
	if f, err := os.OpenFile(path, os.O_CREATE|os.O_WRONLY|mode, 0o644); err == nil {
		w = f
	}
	return slog.New(slog.NewTextHandler(w, &slog.HandlerOptions{Level: slog.LevelInfo}))
}

func main() {
	dir := dataDir()
	log := openLog(dir)
	lib, err := library.NewService(dir, log)
	if err != nil {
		log.Error("open data folder", "dir", dir, "error", err)
		os.Exit(1)
	}
	emit := func(name string, data any) {
		if app := application.Get(); app != nil {
			app.Event.Emit(name, data)
		}
	}
	eng := engine.NewService(enginePath(), lib.GetSettings, emit, log)
	trainer := coach.NewService(lib, eng, emit, log)

	var window *application.WebviewWindow
	app := application.New(application.Options{
		Name:           "Chess",
		Description:    "Play, analyse and solve puzzles with Stockfish",
		Services:       []application.Service{application.NewService(eng), application.NewService(lib), application.NewService(trainer)},
		Assets:         application.AssetOptions{Handler: application.AssetFileServerFS(assets)},
		Logger:         log,
		SingleInstance: singleInstance(func() *application.WebviewWindow { return window }),
		Windows:        application.WindowsOptions{AdditionalBrowserArgs: offlineWebviewArgs},
	})
	window = app.Window.NewWithOptions(application.WebviewWindowOptions{
		Title:            "Chess",
		Width:            1280,
		Height:           860,
		MinWidth:         760,
		MinHeight:        560,
		BackgroundColour: application.NewRGB(23, 32, 28),
		URL:              "/",
	})
	if err := app.Run(); err != nil {
		log.Error("run app", "error", err)
		os.Exit(1)
	}
}
