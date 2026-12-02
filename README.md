<div align="center">
  <img src="static/logo.png" alt="ChapterOne logo" width="128" />

  <h1>ChapterOne</h1>

  <p><b>A modern, offline audiobook player for your desktop.</b><br />
  Your library, your files – pick up exactly where you left off.</p>

  <p>
    <img alt="Version" src="https://img.shields.io/badge/version-0.2.0-2ff3c6" />
    <img alt="Platform" src="https://img.shields.io/badge/platform-Windows-1238a8" />
    <img alt="Built with Tauri" src="https://img.shields.io/badge/Tauri-2-24c8db" />
    <img alt="Svelte" src="https://img.shields.io/badge/Svelte-5-ff3e00" />
    <img alt="Rust" src="https://img.shields.io/badge/Rust-stable-dea584" />
  </p>
</div>

<!-- Screenshots: add images to docs/ and reference them here, e.g.
<p align="center"><img src="docs/library.png" width="800" alt="Library view" /></p>
-->

---

## Contents

- [Features](#features)
- [Getting started (users)](#getting-started-users)
- [Using ChapterOne](#using-chapterone)
- [Settings](#settings)
- [Supported formats](#supported-formats)
- [Where is my data?](#where-is-my-data)
- [FAQ](#faq)
- [Development](#development)
- [Architecture](#architecture)
- [Roadmap](#roadmap)

---

## Features

- **Library view with covers** | a cover grid inspired by game launcher libraries, plus a compact list view.
- **Continue listening** | your most recently played books sit at the top, one click to resume.
- **Folders** | group books into your own folders (e.g. a series); a book can live in several folders.
- **Search & sort** | find books by title or author, sort by title, author, last played or date added.
- **Two kinds of audiobooks**
  - a **folder of chapter files** (every audio file becomes a chapter), or
  - a **single file with built-in chapters** (M4B/M4A chapters, MP3 chapter frames).
- **Three player sizes**
  - a **player bar** at the bottom of the library,
  - a **full screen player** with cover, chapter list, total progress and cumulative chapter times,
  - a **mini player** where the whole window shrinks to a small, always-on-top banner.
- **Never lose your place** | progress is saved on pause, chapter change, seeking, every 15 seconds and when you close the app.
- **Playback controls** | adjustable skip times, speed from 0.8× to 2× without chipmunk voices, volume, optional rewind on resume.
- **Personal look** | frosted glass design, custom accent colour or an accent that automatically matches the cover of the book you're listening to.
- **Fully offline** | no account, no cloud, no tracking. Your files stay where they are.

---

## Getting started

### Install

1. Download the latest `ChapterOne_x.y.z_x64_en-US.msi` from the **Releases** page.
2. Double-click it and follow the installer.
3. Start **ChapterOne** from the Start menu.

> Windows 10/11 is required. The app uses Microsoft Edge WebView2, which is already part of Windows 11 and current Windows 10 installations.

### Update

Download the newer `.msi` and install it over the existing version – no need to uninstall first. Your library, folders and settings are kept.

### Uninstall

Use *Settings → Apps → Installed apps → ChapterOne → Uninstall*. Your library data is kept in case you reinstall; see [Where is my data?](#where-is-my-data) to remove it completely.

---

## Using ChapterOne

### Add an audiobook

1. Click the **+** button in the top bar.
2. Choose **Folder with chapters** or **Single file**.
3. Click *Select folder…* / *Select file…* and pick it in the Windows dialog.
4. ChapterOne shows what it found – cover, title, author, number of chapters, total length and the chapter list.
5. Optionally choose a folder to file it into, then click **Add**.

Title, author and cover are read from the file tags. For folders, an image called `cover`, `folder` or `front` (`.jpg`/`.png`) is used as the cover if present; otherwise the cover embedded in the audio file is used.

> **Tip:** Name chapter files so they sort correctly, e.g. `01 Intro.mp3`, `02 …`. ChapterOne sorts naturally, so `2` comes before `10`.

### Organise with folders

- Click **+ New folder** below the top bar, type a name and press Enter.
- Put a book into a folder via the **⋯** button on its cover (or right-click the cover) and tick the folder.
- Click a folder chip to show only its books. **Double-click** a chip, or use the pencil icon, to rename it; the bin icon deletes the folder (the books stay in your library).

### Listen

| Action | How |
| --- | --- |
| Start a book | Hover a cover and click ▶, or open the book and click **Play** / **Continue at …** |
| Look at a book without interrupting playback | Click its cover, the current book keeps playing until you press play on the new one |
| Jump to a chapter | Click it in the chapter list of the big player |
| Skip back / forward | The circular arrow buttons (default 30 s, configurable) |
| Previous / next chapter | The ⏮ / ⏭ buttons |
| Change speed | Click the speed pill (e.g. `1×`) in the big player |
| Big player | Click the book in the player bar or the expand icon |
| Mini player | The shrink icon in the player bar or big player; the expand icon brings the full window back |

The mini player stays on top of other windows (can be turned off in the settings) and can be dragged anywhere on screen.

### Remove an audiobook

**⋯** on the cover → *Remove from library*. Only the library entry is removed **your audio files are never deleted**.

---

## Settings

Open them with the sliders icon in the top bar.

| Section | Option |
| --- | --- |
| **Playback** | Skip back / skip forward duration (5–60 s) |
| | Default speed |
| | Rewind on resume – go back a few seconds after a pause to get back into the story |
| | Auto-play next chapter – turn off to stop at the end of each chapter |
| | Show remaining time instead of chapter length |
| | Load the last played book on start |
| **Library** | Show *Continue listening* |
| | Cover size |
| **Appearance** | Accent colour (presets or any custom colour) |
| | Accent from cover – the UI takes on the colour of the book you're listening to |
| | Animated background, cover in background |
| **Mini player** | Always on top |

*Reset all* restores the defaults.

---

## Supported formats

| Format | Extensions | Chapters |
| --- | --- | --- |
| AAC / Apple audiobook | `.m4b`, `.m4a`, `.aac` | built-in chapters are read |
| MP3 | `.mp3` | ID3 chapter frames (`CHAP`) are read |
| FLAC | `.flac` | one chapter per file |
| Ogg Vorbis / Opus | `.ogg`, `.oga`, `.opus` | one chapter per file |

A folder of any of these files is one book with one chapter per file. DRM-protected files (e.g. Audible `.aax`, iTunes-protected files) are not supported.

---

## Where is my data?

Everything is stored locally in `%APPDATA%\de.chapterone.app`:

| File | Content |
| --- | --- |
| `library.json` | Your books, chapters and listening progress |
| `groups.json` | Your folders |
| `settings.json` | Your settings |
| `covers\` | Covers extracted from audio files |

Files are written atomically, so a crash or power loss can't corrupt them. If `library.json` ever becomes unreadable, it is kept as `library.json.bak` instead of being overwritten.

Delete this folder to reset ChapterOne completely. Your audio files are not affected.

---

## FAQ

**I moved my audiobook files – what now?**
ChapterOne remembers the original location. Remove the book and add it again from its new location (progress for that book starts over).

**The cover is missing or wrong.**
Put an image called `cover.jpg` into the book folder and add the book again.

**My single MP3 shows only one chapter.**
The file has no embedded chapter markers. Split it into one file per chapter, or use an M4B with chapters.

**Can I listen on my phone / sync progress?**
Not yet – ChapterOne is desktop-only and fully offline.

---

## Development

### Tech stack

| Layer | Technology |
| --- | --- |
| App shell | [Tauri 2](https://tauri.app) (Rust backend, system WebView2 frontend) |
| UI | [SvelteKit](https://svelte.dev) with Svelte 5 runes, TypeScript, plain CSS |
| Audio | HTML `<audio>` element (decoding, seeking, pitch-preserving speed) |
| Metadata | [`lofty`](https://crates.io/crates/lofty) (tags, duration, covers), [`mp4ameta`](https://crates.io/crates/mp4ameta) (M4B chapters), [`id3`](https://crates.io/crates/id3) (MP3 chapters) |

### Prerequisites

- [Node.js](https://nodejs.org) (LTS or newer) and npm
- [Rust](https://rustup.rs) (stable, MSVC toolchain)
- Microsoft C++ Build Tools ("Desktop development with C++") – see the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/)

### Run

```bash
npm install
npm run tauri dev
```

The first build compiles all Rust dependencies and takes a few minutes; later builds are fast. Frontend changes reload instantly.

### Check & test

```bash
npx svelte-check            # TypeScript / Svelte checks
cd src-tauri && cargo test  # Rust unit tests (natural sort, chapter spans)
```

`cargo test` also runs an integration test against real audio files when `CHAPTERONE_TEST_BOOKS` points to a folder with test books.

### Project structure

```
src/                     Svelte frontend
├─ routes/+page.svelte   App shell: views, window/mini-player handling, accent colour
├─ app.css               Design tokens and shared glass styles
└─ lib/
   ├─ player.svelte.ts   Player (audio element), library/settings/folder state
   ├─ accent.ts          Accent colour + cover colour extraction
   ├─ Library.svelte     Library: search, sort, folders, grid/list, context menu
   ├─ AddDialog.svelte   Add dialog with scan preview
   ├─ FullPlayer.svelte  Big player with chapter list
   ├─ PlayerBar.svelte   Bottom player bar
   ├─ Compact.svelte     Mini player banner
   ├─ Settings.svelte    Settings dialog
   └─ …                  Titlebar, Controls, Seek, Volume, Cover, Icon, Ambient
src-tauri/               Rust backend
├─ src/lib.rs            Store, persistence, Tauri commands, asset scope
├─ src/library.rs        Scanning folders/files, chapters, covers
└─ tauri.conf.json       App/window/bundle configuration
```

---

## Architecture

**Playback runs in the WebView, everything else in Rust.**
Chromium's media stack already decodes MP3, AAC/M4B, FLAC, Vorbis and Opus, supports seeking and changes speed without changing pitch. Rust handles what the browser can't: scanning folders, reading tags/chapters/covers and persisting the library.

- **Chapters** each chapter stores its `file`, `start_ms` and `duration_ms`. Folder books switch files on `ended`; books with built-in chapters stay in one file and the player tracks chapter boundaries on `timeupdate`.
- **Progress** stored as `(chapter, position_ms)` per book and written via the `save_progress` command.
- **File access** audio and covers are served through Tauri's asset protocol. The scope is empty by default; only folders/files that are in the library are allowed at runtime.
- **Persistence** `library.json` is owned by Rust; `settings.json` and `groups.json` are plain JSON documents owned by the frontend (`load_doc` / `save_doc`, restricted to known names). All writes go to a temp file followed by a rename.
- **Window** the window is undecorated with a custom title bar; the mini player resizes the window and toggles always-on-top through the Tauri window API.

### Tauri commands

| Command | Purpose |
| --- | --- |
| `list_books` | Return the library |
| `preview_book(path)` | Scan a folder/file without adding it (used by the add dialog) |
| `add_book(path)` | Add a book (reuses the preview scan, de-duplicates by path) |
| `remove_book(id)` | Remove a book and its extracted cover – never the audio files |
| `save_progress(id, chapter, position_ms)` | Persist the listening position |
| `load_doc(name)` / `save_doc(name, value)` | Read/write `settings` or `groups` |

---

## Roadmap

Ideas that are not implemented yet:

- Sleep timer
- Bookmarks
- Media keys / Windows media overlay
- Watching a library root folder for new books
- Editing title, author and cover
- Drag & drop books onto folders
- Automatic updates
- macOS / Linux builds

---

<div align="center"><sub>Made with Rust, Tauri and Svelte.</sub></div>
