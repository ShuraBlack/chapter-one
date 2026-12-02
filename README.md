# ChapterOne

<div align="center">

<img src="static/logo.png" alt="ChapterOne Logo" width="128" />

## 📚 A beautiful offline audiobook player for people who own their books.

Just your audiobooks, your progress, and a listening experience built specifically for long-form audio.

<br>

![Version](https://img.shields.io/github/v/tag/shurablack/chapter-one?sort=date&style=for-the-badge&label=version&color=2ff3c6
)
![Platform](https://img.shields.io/badge/platform-Windows-1238a8?style=for-the-badge&logo=windows)
<br><br>
![Tauri](https://img.shields.io/badge/Tauri-2-24c8db?style=for-the-badge&logo=tauri)
![Svelte](https://img.shields.io/badge/Svelte-5-ff3e00?style=for-the-badge&logo=svelte)
![Rust](https://img.shields.io/badge/Rust-stable-dea584?style=for-the-badge&logo=rust&logoColor=dea584)

</div>

---

## Why ChapterOne?

Most audiobook software falls into one of four categories:

- Built primarily for music libraries
- Tied to proprietary ecosystems
- Dependent on cloud services
- Visually outdated or abandoned

**ChapterOne** was created to be the audiobook player many desktop users have been looking for:

✅ Modern interface  
✅ Local library management  
✅ Rich audiobook support  
✅ Fast and reliable playback  
✅ Fully offline operation

Your audiobooks stay where they belong: on your machine.

---

## ✨ Features

| Feature | Description |
|----------|-------------|
| 📚 Smart Library | Beautiful cover-based library with folders, search and filters |
| 🎧 Continue Listening | Resume exactly where you stopped |
| ⚡ Powerful Playback | Variable speed, skip silence and voice boost |
| 🌙 Sleep Timer | Fall asleep without losing your place |
| 🔖 Bookmarks | Save and revisit important moments |
| 📈 Statistics | Track your listening habits |
| 🎨 Personalization | Themes, accents and dynamic colors |
| 🔒 Offline First | No cloud, no account, no tracking |

---

## 🎧 Built for Audiobooks

### Continue Exactly Where You Left Off

ChapterOne constantly saves your progress:

- On pause
- On seek
- On chapter changes
- Every 15 seconds during playback
- When closing the application

Whether you close the app, reboot Windows, or switch books, ChapterOne remembers your place.

---

### Powerful Playback

Everything audiobook listeners expect:

- Speed control from **0.5× to 3×**
  - Fine-grained **0.05× speed adjustments**
- Pitch-preserving playback
- Configurable skip durations
- Previous/next chapter navigation
- Resume rewind
- Auto-play next chapter

---

### Voice Boost & Skip Silence

#### Voice Boost

Automatically balances quiet and loud narration for a more comfortable listening experience.

#### Skip Silence

Accelerates long pauses while preserving natural speech.

Perfect for audiobooks, podcasts and lectures.

---

### Sleep Timer

- 5–90 minute timers
- End-of-chapter mode
- Gentle fade-out
- Quick +5 minute extension

---

### Bookmarks

Save important passages and revisit them later.

- One-click bookmark creation
- Notes for bookmarks
- Quick navigation back to saved positions

---

### Listening Statistics

Track your progress over time:

- Today
- This week
- Total listening time
- Books completed
- 14-day history chart
- Remaining time at current speed

---

## 📚 Library Management

### Organize Your Collection

Create folders for:

- Series
- Authors
- Genres
- Favorites
- Anything else

A book can belong to multiple folders simultaneously.

### Search, Sort & Filter

Find books instantly by:

- Title
- Author

Sort by:

- Title
- Author
- Last Played
- Date Added

Filter by:

- New
- In Progress
- Finished

---

## 🎨 Personalize Your Experience

### Themes

- System
- Light
- Dark

### Accent Colors

- Built-in presets
- Custom colors
- Dynamic accent extraction from cover artwork

### Visual Effects

- Glassmorphism design
- Animated backgrounds
- Ambient cover colors
- Optional cover-based background

---

## ⌨ Keyboard & Media Controls

| Key | Action |
|------|----------|
| Space | Play / Pause |
| ← / → | Skip backward / forward |
| Shift + ← / → | Previous / Next chapter |
| ↑ / ↓ | Volume |
| M | Mute |
| + / - | Adjust speed |
| B | Add bookmark |
| ? | Show shortcut overview |

Supports:

- Windows media controls
- Keyboard media keys
- Bluetooth headsets
- Windows media overlay

---

## 🔒 Privacy First

ChapterOne works completely offline.

- No user account
- No telemetry
- No tracking
- No advertisements
- No cloud dependency

Your files remain exactly where they are.

---

## 🎵 Supported Formats

| Format | Extensions | Chapters |
|----------|----------|----------|
| AAC / Audiobook | `.m4b`, `.m4a`, `.aac` | Embedded |
| MP3 | `.mp3` | ID3 chapter markers |
| FLAC | `.flac` | One chapter per file |
| OGG / Opus | `.ogg`, `.oga`, `.opus` | One chapter per file |

### Supported Audiobook Types

#### Folder-Based Audiobook

```text
Book/
├── 01 Chapter.mp3
├── 02 Chapter.mp3
├── 03 Chapter.mp3
```

Each file becomes a chapter.

#### Single Audiobook File

```text
Book.m4b
```

Embedded chapter metadata is read automatically.

### Not Supported

- Audible `.aax`
- DRM-protected audiobooks
- Protected iTunes audiobooks

---

## 🚀 Getting Started

### Installation

1. Download the latest release.
2. Run the installer:

```text
ChapterOne_x.y.z_x64_en-US.msi
```

3. Start ChapterOne.

### Requirements

- Windows 10
- Windows 11
- Microsoft Edge WebView2

WebView2 is already installed on most modern Windows systems.

---

## ➕ Adding Audiobooks

1. Click the **+** button.
2. Choose:

   - Folder with Chapters
   - Single File

3. Select your audiobook.
4. Review metadata.
5. Click **Add**.

ChapterOne automatically detects:

- Title
- Author
- Cover artwork
- Duration
- Chapters

---

## 🔄 Updates

Built-in updates are available from version **0.4.0** onwards.

Navigate to:

```text
Settings → Updates
```

Options:

- Check manually
- Automatically install available updates on startup

---

## 🗂 Data Storage

All application data is stored locally:

```text
%APPDATA%\de.chapterone.app
```

| File | Purpose |
|--------|--------|
| library.json | Library and progress |
| groups.json | Custom folders |
| bookmarks.json | Bookmarks |
| stats.json | Listening statistics |
| settings.json | Settings |
| watch.json | Watched folders |
| covers/ | Extracted cover artwork |
| languages/ | Custom translations |

### Safe Storage

All writes are performed atomically.

This protects against corruption during crashes or power failures.

---

## 🛠 Development

### Tech Stack

| Layer | Technology |
|---------|------------|
| Desktop App | Tauri 2 |
| Frontend | SvelteKit + Svelte 5 |
| Language | TypeScript |
| Backend | Rust |
| Metadata | lofty, mp4ameta, id3 |
| Audio | HTML Audio + Web Audio |

### Prerequisites

- Node.js (LTS)
- npm
- Rust (stable)
- Microsoft C++ Build Tools

### Run

```bash
npm install
npm run tauri dev
```

### Checks & Tests

```bash
npx svelte-check

cd src-tauri
cargo test
```

---

## 🏗 Architecture

**Playback runs in the WebView. Everything else runs in Rust.**

### Frontend

Responsible for:

- UI
- Playback controls
- Media keys
- Sleep timer
- Statistics
- Bookmarks
- Settings

### Backend

Responsible for:

- File scanning
- Metadata extraction
- Chapter parsing
- Cover extraction
- Data persistence
- Folder watching
- Updates

```text
Frontend (Svelte)
         │
         ▼
Playback (WebView Audio)

         │

Rust Backend
├── Library
├── Metadata
├── Covers
├── Persistence
└── Updates
```

---

## 🛣 Roadmap

### Planned

- [ ] Library backup and restore
- [ ] Progress export/import
- [ ] Edit title, author and cover
- [ ] Series support
- [ ] Next-book suggestions
- [ ] Drag & drop organization
- [ ] macOS support
- [ ] Linux support

---

## ❤️ Philosophy

> Audiobook software should respect ownership.

Your books are yours.

Your progress is yours.

Your data is yours.

---

<div align="center">

Made with ❤️ using Rust, Tauri and Svelte.

</div>