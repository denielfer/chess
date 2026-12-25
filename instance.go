//go:build !server

package main

import "github.com/wailsapp/wails/v3/pkg/application"

// singleInstance makes a second launch bring the open window to the front.
func singleInstance(window func() *application.WebviewWindow) *application.SingleInstanceOptions {
	return &application.SingleInstanceOptions{
		UniqueID: "local.chess",
		OnSecondInstanceLaunch: func(application.SecondInstanceData) {
			if w := window(); w != nil {
				w.Restore()
				w.Show()
				w.Focus()
			}
		},
	}
}
