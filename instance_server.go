//go:build server

package main

import "github.com/wailsapp/wails/v3/pkg/application"

// The server build (used for testing in a browser) has no single-instance lock.
func singleInstance(func() *application.WebviewWindow) *application.SingleInstanceOptions {
	return nil
}
