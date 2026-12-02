import { invoke, convertFileSrc } from "@tauri-apps/api/core";

export type Chapter = { title: string; file: string; start_ms: number; duration_ms: number };
export type Book = {
  id: string;
  title: string;
  author: string | null;
  path: string;
  cover: string | null;
  duration_ms: number;
  chapters: Chapter[];
  progress: { chapter: number; position_ms: number };
  added_at: number;
  last_played: number | null;
};

export const library = $state({ books: [] as Book[] });

export const SPEEDS = [0.8, 1, 1.25, 1.5, 1.75, 2];
export const DEFAULT_ACCENT = "#2ff3c6";
const DEFAULT_SETTINGS = {
  skipBack: 30,
  skipForward: 30,
  speed: 1,
  volume: 1,
  rewindOnResume: 0,
  autoAdvance: true,
  resumeOnStart: true,
  remainingTime: true,
  compactOnTop: true,
  accent: DEFAULT_ACCENT,
  coverAccent: false,
  theme: "system" as "system" | "light" | "dark",
  ambient: false, // colourful blurred background instead of the plain one
  ambientMotion: true,
  ambientCover: true,
  showRecent: true,
  tileSize: 160,
  libraryView: "grid" as "grid" | "list",
  sort: "title" as "title" | "author" | "recent" | "added",
  language: "auto", // "auto" = system language, else a language code
  autoUpdate: false, // check GitHub releases on start and install right away
};
export const settings = $state({ ...DEFAULT_SETTINGS });

export async function loadSettings() {
  Object.assign(settings, await invoke<Partial<typeof DEFAULT_SETTINGS> | null>("load_doc", { name: "settings" }));
  player.setVolume(settings.volume, false);
}

export function saveSettings() {
  return invoke<void>("save_doc", { name: "settings", value: $state.snapshot(settings) }).catch(console.error);
}

export function resetSettings() {
  Object.assign(settings, DEFAULT_SETTINGS);
  player.setVolume(settings.volume, false);
  player.setSpeed(settings.speed);
}

/** User-made folders ("collections"); a book can be in several. */
export type Group = { id: string; name: string; books: string[] };
export const groups = $state({ list: [] as Group[] });

export async function loadGroups() {
  groups.list = (await invoke<Group[] | null>("load_doc", { name: "groups" })) ?? [];
}

export function saveGroups() {
  return invoke<void>("save_doc", { name: "groups", value: $state.snapshot(groups.list) }).catch(console.error);
}

export const coverUrl = (b: Book) => (b.cover ? convertFileSrc(b.cover) : null);

/** Fraction 0..1 of the whole book that has been listened to. */
export function bookProgress(b: Book) {
  const before = b.chapters.slice(0, b.progress.chapter).reduce((s, c) => s + c.duration_ms, 0);
  return b.duration_ms ? Math.min(1, (before + b.progress.position_ms) / b.duration_ms) : 0;
}

export function fmt(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, "0");
  return `${h ? h + ":" : ""}${mm}:${String(s % 60).padStart(2, "0")}`;
}

const SAVE_EVERY_MS = 15_000;

class Player {
  book = $state<Book | null>(null);
  chapter = $state(0);
  pos = $state(0); // ms inside the current chapter
  playing = $state(false);
  private audio = new Audio();
  private file = "";
  private lastSave = 0;

  constructor() {
    const a = this.audio;
    a.preservesPitch = true;
    a.onplay = () => (this.playing = true);
    a.onpause = () => {
      this.playing = false;
      this.save();
    };
    a.ontimeupdate = () => this.tick();
    a.onended = () => this.goto(this.chapter + 1, 0, settings.autoAdvance);
  }

  get current() {
    return this.book?.chapters[this.chapter];
  }

  load(book: Book, autoplay = false) {
    if (this.book?.id === book.id) return autoplay && this.play();
    this.save();
    this.audio.pause();
    // Changing src below drops the queued "pause" event, so reset the state by hand.
    this.playing = false;
    this.book = book;
    this.file = "";
    this.goto(book.progress.chapter, book.progress.position_ms, autoplay);
  }

  unload() {
    this.audio.pause();
    this.audio.removeAttribute("src");
    this.playing = false;
    this.book = null;
    this.file = "";
  }

  goto(index: number, posMs = 0, play = this.playing) {
    const c = this.book?.chapters[index];
    if (!c) {
      // Past the last chapter: book finished, stay at its end.
      this.audio.pause();
      return;
    }
    this.chapter = index;
    this.pos = posMs;
    if (this.file !== c.file) {
      this.file = c.file;
      this.audio.src = convertFileSrc(c.file);
    }
    this.audio.currentTime = (c.start_ms + posMs) / 1000;
    this.audio.defaultPlaybackRate = this.audio.playbackRate = settings.speed;
    if (play) this.play();
    this.save();
  }

  /** Starts playback, stepping back a little first when the user wants context after a break. */
  private play() {
    const c = this.current;
    if (c && this.audio.paused && settings.rewindOnResume) {
      this.audio.currentTime = Math.max(c.start_ms / 1000, this.audio.currentTime - settings.rewindOnResume);
    }
    return this.audio.play();
  }

  private tick() {
    const c = this.current;
    if (!c) return;
    this.pos = this.audio.currentTime * 1000 - c.start_ms;
    // Chapters embedded in one file play continuously; only the index moves on.
    const next = this.book!.chapters[this.chapter + 1];
    if (next?.file === c.file && this.pos >= c.duration_ms) {
      if (!settings.autoAdvance) {
        this.audio.pause();
        this.goto(this.chapter + 1, 0, false);
        return;
      }
      this.chapter++;
      this.pos -= c.duration_ms;
      this.save();
    } else if (Date.now() - this.lastSave > SAVE_EVERY_MS && this.playing) {
      this.save();
    }
  }

  toggle() {
    if (this.audio.paused) this.play();
    else this.audio.pause();
  }

  seek(ms: number) {
    this.goto(this.chapter, Math.max(0, Math.min(ms, this.current?.duration_ms ?? 0)));
  }

  // shortcut: skipping stops at chapter boundaries, upgrade if crossing into the previous chapter is wanted
  skip(seconds: number) {
    this.seek(this.pos + seconds * 1000);
  }

  setVolume(v: number, persist = true) {
    settings.volume = this.audio.volume = v;
    if (persist) saveSettings();
  }

  setSpeed(s: number) {
    settings.speed = s;
    this.audio.defaultPlaybackRate = this.audio.playbackRate = s;
    saveSettings();
  }

  save() {
    const b = this.book;
    if (!b) return Promise.resolve();
    this.lastSave = Date.now();
    b.progress = { chapter: this.chapter, position_ms: Math.round(Math.max(0, this.pos)) };
    b.last_played = Math.floor(Date.now() / 1000);
    return invoke<void>("save_progress", { id: b.id, chapter: this.chapter, positionMs: b.progress.position_ms }).catch(
      console.error,
    );
  }
}

export const player = new Player();
