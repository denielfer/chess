# Third-party notices

This file covers the work of other people that this project contains or uses. It does not
set a licence for the project's own code.

## Files in this repository

### Wails v3

<https://github.com/wailsapp/wails>, version 3.0.0, MIT.

Most of `build/` comes from the Wails project template, some of it with changes: the
Taskfiles, the Docker, Linux, macOS, Windows, iOS and Android files, and the Wails icons
and images in `build/appicon.icon`, `build/darwin`, `build/ios` and `build/android`. The
main `Taskfile.yml` started from the same template, and the files in `frontend/bindings`
are written by the `wails3` command.

```text
MIT License

Copyright (c) 2018-Present Lea Anthony

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Gradle Wrapper

<https://github.com/gradle/gradle>, Apache License 2.0.

`build/android/gradlew`, `build/android/gradlew.bat` and
`build/android/gradle/wrapper/gradle-wrapper.jar`, unchanged, as they come with the Wails
template. Copyright © 2015 the original authors. The full licence is inside the jar, at
`META-INF/LICENSE`, and at <https://www.apache.org/licenses/LICENSE-2.0>.

### Data and sound

| Part | Where | Licence |
| --- | --- | --- |
| [Lichess puzzle database](https://database.lichess.org/#puzzles) (a selection) | `internal/library/puzzles.csv.gz` | CC0 |
| [Lichess game database](https://database.lichess.org/#standard_games) (statistics made from it, no games) | `internal/skills/reference.json` | CC0 |
| ["chess_move_on_alabaster.wav"](https://freesound.org/s/351518/) by mh2o | `frontend/src/shared/knock.ts` | CC0 |

## Libraries downloaded by the build

These are not in this repository. Go and npm download them, in the versions fixed by
`go.mod` and `frontend/package-lock.json`. If you distribute the built app, include the
licence texts of the libraries that end up in it.

### In the built app (Windows)

| Library | Version | Licence | Copyright |
| --- | --- | --- | --- |
| [Wails v3](https://github.com/wailsapp/wails) and its `@wailsio/runtime` | 3.0.0 | MIT | 2018-Present Lea Anthony |
| webviewloader (inside Wails) | 3.0.0 | ISC | 2020 John Chadwick, 2022 Wails Project Developers |
| go-common-file-dialog (inside Wails) | 3.0.0 | MIT | 2019 Harry Phillips |
| [golang.org/x/sys](https://pkg.go.dev/golang.org/x/sys) | 0.48.0 | BSD-3-Clause | 2009 The Go Authors |
| [adrg/xdg](https://github.com/adrg/xdg) | 0.5.3 | MIT | 2014 Adrian-George Bostan |
| [go-ole](https://github.com/go-ole/go-ole) | 1.3.0 | MIT | 2013-2017 Yasuhiro Matsumoto |
| [React](https://github.com/facebook/react): `react`, `react-dom` | 18.3.1 | MIT | Facebook, Inc. and its affiliates |
| [scheduler](https://github.com/facebook/react) (part of React) | 0.23.2 | MIT | Facebook, Inc. and its affiliates |
| [chess.js](https://github.com/jhlywa/chess.js) | 1.4.0 | BSD-2-Clause | 2025, Jeff Hlywa |

The Go standard library and runtime are also in the program, under Go's own
[BSD-3-Clause licence](https://go.dev/LICENSE).

`go.mod` also lists libraries that Wails uses only on other systems or in other kinds of
build: [coder/websocket](https://github.com/coder/websocket) (ISC),
[godbus/dbus](https://github.com/godbus/dbus) (BSD-2-Clause),
[go-colorable](https://github.com/mattn/go-colorable) (MIT) and
[go-isatty](https://github.com/mattn/go-isatty) (MIT).

### Only used to build and test

| Tool | Version | Licence |
| --- | --- | --- |
| [Vite](https://github.com/vitejs/vite) | 8.4.5 | MIT |
| [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react) | 6.4.0 | MIT |
| [Vitest](https://github.com/vitest-dev/vitest) | 5.1.2 | MIT |
| [TypeScript](https://github.com/microsoft/TypeScript) | 5.9.3 | Apache-2.0 |
| [@types/react, @types/react-dom](https://github.com/DefinitelyTyped/DefinitelyTyped) | 18.3.33, 18.3.7 | MIT |

## Stockfish

[Stockfish 19](https://github.com/official-stockfish/Stockfish) (GPL-3.0) is a separate
program. It is not in this repository: `get-engine.ps1` downloads the official build
together with its licence, and the app starts it and talks to it over UCI.
