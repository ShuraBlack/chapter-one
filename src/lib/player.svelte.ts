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

export const SPEEDS = [0.8, 1, 1.25, 1.5, 1.75, 2]; // presets
export const SPEED = { min: 0.5, max: 3, step: 0.05 };
export const fmtSpeed = (s: number) => `${+s.toFixed(2)}×`;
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
  voiceBoost: false, // compress quiet/loud passages so voices are easier to hear
  skipSilence: false, // play pauses in the recording faster
};
export const settings = $state({ ...DEFAULT_SETTINGS });

export async function loadSettings() {
  Object.assign(settings, await invoke<Partial<typeof DEFAULT_SETTINGS> | null>("load_doc", { name: "settings" }));
  player.applyEffects();
}

export function saveSettings() {
  return invoke<void>("save_doc", { name: "settings", value: $state.snapshot(settings) }).catch(console.error);
}

export function resetSettings() {
  Object.assign(settings, DEFAULT_SETTINGS);
  player.applyEffects();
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

/** Saved positions with an optional note, per book id. */
export type Bookmark = { id: string; chapter: number; position_ms: number; note: string };
export const bookmarks = $state({ byBook: {} as Record<string, Bookmark[]> });

export async function loadBookmarks() {
  bookmarks.byBook = (await invoke<Record<string, Bookmark[]> | null>("load_doc", { name: "bookmarks" })) ?? {};
}

export function saveBookmarks() {
  return invoke<void>("save_doc", { name: "bookmarks", value: $state.snapshot(bookmarks.byBook) }).catch(console.error);
}

/** Bookmark at the current position of the loaded book. */
export function addBookmark() {
  const b = player.book;
  if (!b) return;
  const mark: Bookmark = { id: Date.now().toString(36), chapter: player.chapter, position_ms: Math.round(player.pos), note: "" };
  bookmarks.byBook[b.id] = [...(bookmarks.byBook[b.id] ?? []), mark].sort(
    (x, y) => x.chapter - y.chapter || x.position_ms - y.position_ms,
  );
  saveBookmarks();
  return mark;
}

/** Listening time (wall clock, ms) per local day "YYYY-MM-DD". */
export const stats = $state({ days: {} as Record<string, number> });

export async function loadStats() {
  stats.days = (await invoke<{ days: Record<string, number> } | null>("load_doc", { name: "stats" }))?.days ?? {};
}

function saveStats() {
  return invoke<void>("save_doc", { name: "stats", value: $state.snapshot(stats) }).catch(console.error);
}

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const coverUrl = (b: Book) => (b.cover ? convertFileSrc(b.cover) : null);

/** Fraction 0..1 of the whole book that has been listened to. */
export function bookProgress(b: Book) {
  const before = b.chapters.slice(0, b.progress.chapter).reduce((s, c) => s + c.duration_ms, 0);
  return b.duration_ms ? Math.min(1, (before + b.progress.position_ms) / b.duration_ms) : 0;
}

/** Derived from progress so it needs no extra storage; "new" again after a reset to the start. */
export function bookStatus(b: Book): "new" | "started" | "finished" {
  const p = bookProgress(b);
  if (p === 0) return "new";
  return b.duration_ms * (1 - p) < FINISHED_MS ? "finished" : "started";
}
const FINISHED_MS = 30_000;

/** Mark as finished (end) or unheard (start); the loaded book is paused and moved instead. */
export function setBookProgress(b: Book, finished: boolean) {
  const chapter = finished ? b.chapters.length - 1 : 0;
  const position_ms = finished ? b.chapters[chapter].duration_ms : 0;
  if (player.book?.id === b.id) {
    player.pause();
    return player.goto(chapter, position_ms, false);
  }
  b.progress = { chapter, position_ms };
  invoke<void>("save_progress", { id: b.id, chapter, positionMs: position_ms }).catch(console.error);
}

export function fmt(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, "0");
  return `${h ? h + ":" : ""}${mm}:${String(s % 60).padStart(2, "0")}`;
}

const SAVE_EVERY_MS = 15_000;
const SLEEP_FADE_MS = 30_000;
const BOOST_GAIN = 1.3; // on top of the compressor's own make-up gain
const SILENCE_POLL_MS = 50; // shorter than the 4096-sample analyser window, so no syllable falls between two polls
const SILENCE_RMS = 0.004; // ~-48 dBFS: room tone, not quiet speech
const SILENCE_MIN_MS = 1000; // sentence and paragraph pauses stay untouched, only longer gaps speed up
const SILENCE_RATE = 2; // times the normal speed while silent

type Effects = {
  ctx: AudioContext;
  src: MediaElementAudioSourceNode;
  analyser: AnalyserNode;
  comp: DynamicsCompressorNode;
  out: GainNode;
  buf: Float32Array<ArrayBuffer>;
};

class Player {
  book = $state<Book | null>(null);
  chapter = $state(0);
  pos = $state(0); // ms inside the current chapter
  playing = $state(false);
  /** Sleep timer: playback time left before pausing, or stop at the end of the chapter. */
  sleepLeft = $state<number | null>(null);
  sleepChapter = $state(false);
  private audio = new Audio();
  private file = "";
  private lastSave = 0;
  private lastTick = 0;
  private fx: Effects | null = null;
  private quietMs = 0;
  private beforeMute = 1;

  constructor() {
    const a = this.audio;
    a.preservesPitch = true;
    // Web Audio only gets real samples with CORS; Tauri's asset protocol sends Access-Control-Allow-Origin.
    a.crossOrigin = "anonymous";
    a.onplay = () => (this.playing = true);
    a.onpause = () => {
      this.playing = false;
      this.save();
    };
    a.ontimeupdate = () => this.tick();
    a.onended = () => {
      const go = settings.autoAdvance && !this.sleepChapter;
      if (this.sleepChapter) this.setSleep(null);
      this.goto(this.chapter + 1, 0, go);
    };
    this.mediaSession();
  }

  /** Media keys, headset buttons and the Windows media overlay. */
  private mediaSession() {
    const s = navigator.mediaSession;
    if (!s) return;
    s.setActionHandler("play", () => this.audio.paused && this.play());
    s.setActionHandler("pause", () => this.pause());
    s.setActionHandler("seekbackward", () => this.skip(-settings.skipBack));
    s.setActionHandler("seekforward", () => this.skip(settings.skipForward));
    s.setActionHandler("previoustrack", () => this.goto(this.chapter - 1, 0));
    s.setActionHandler("nexttrack", () => this.goto(this.chapter + 1, 0));
    $effect.root(() => {
      $effect(() => {
        const b = this.book;
        const cover = b && coverUrl(b);
        s.metadata = b
          ? new MediaMetadata({ title: this.current?.title ?? b.title, artist: b.author ?? "", album: b.title, artwork: cover ? [{ src: cover }] : [] })
          : null;
      });
    });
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
    this.setSleep(null);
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
  private play(): Promise<void> | void {
    this.fx?.ctx.resume();
    const b = this.book;
    // Playing a finished book means listening again from the beginning.
    if (b && bookStatus({ ...b, progress: { chapter: this.chapter, position_ms: this.pos } }) === "finished") {
      return this.goto(0, 0, true);
    }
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
    this.clockTick();
    // Chapters embedded in one file play continuously; only the index moves on.
    const next = this.book!.chapters[this.chapter + 1];
    if (next?.file === c.file && this.pos >= c.duration_ms) {
      if (!settings.autoAdvance || this.sleepChapter) {
        this.pause();
        if (this.sleepChapter) this.setSleep(null);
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

  /** Wall-clock listening time (not book time, so speed doesn't matter): statistics and sleep timer. */
  private clockTick() {
    const now = performance.now();
    // Capped so a long pause between two ticks doesn't count.
    const dt = Math.min(now - this.lastTick, 1000);
    this.lastTick = now;
    if (!this.playing) return;
    const day = dayKey();
    stats.days[day] = (stats.days[day] ?? 0) + dt;
    if (this.sleepLeft === null) return;
    this.sleepLeft = Math.max(0, this.sleepLeft - dt);
    if (this.sleepLeft > 0) {
      this.applyVolume(settings.volume * Math.min(1, this.sleepLeft / SLEEP_FADE_MS));
    } else {
      this.pause();
      this.setSleep(null);
    }
  }

  /** Minutes until pause, "chapter" for the end of the current chapter, null to switch off. */
  setSleep(value: number | "chapter" | null) {
    this.sleepChapter = value === "chapter";
    this.sleepLeft = typeof value === "number" ? value * 60_000 : null;
    this.applyVolume();
  }

  /** Voice boost and skip silence need a Web Audio graph; it is only built once one of them is first switched on. */
  applyEffects() {
    if (!this.fx && !settings.voiceBoost && !settings.skipSilence) return this.applyVolume();
    if (!this.fx) {
      const ctx = new AudioContext();
      const src = ctx.createMediaElementSource(this.audio);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -30;
      comp.knee.value = 12;
      comp.ratio.value = 6;
      comp.attack.value = 0.003;
      comp.release.value = 0.25;
      const out = ctx.createGain();
      out.connect(ctx.destination);
      this.fx = { ctx, src, analyser, comp, out, buf: new Float32Array(analyser.fftSize) };
      setInterval(() => this.silenceTick(), SILENCE_POLL_MS);
    }
    const { src, analyser, comp, out } = this.fx;
    src.disconnect();
    comp.disconnect();
    src.connect(analyser);
    if (settings.voiceBoost) src.connect(comp).connect(out);
    else src.connect(out);
    this.applyVolume();
    if (!settings.skipSilence) this.audio.playbackRate = settings.speed;
  }

  /** Volume goes through the gain node once the effect graph exists. */
  private applyVolume(v = settings.volume) {
    if (!this.fx) {
      this.audio.volume = v;
      return;
    }
    this.audio.volume = 1;
    this.fx.out.gain.value = v * (settings.voiceBoost ? BOOST_GAIN : 1);
  }

  /** Speeds up while the recording is silent instead of seeking, so nothing spoken is ever cut. */
  private silenceTick() {
    const fx = this.fx!;
    if (!settings.skipSilence || !this.playing) return;
    fx.analyser.getFloatTimeDomainData(fx.buf);
    let sum = 0;
    for (const x of fx.buf) sum += x * x;
    this.quietMs = Math.sqrt(sum / fx.buf.length) < SILENCE_RMS ? this.quietMs + SILENCE_POLL_MS : 0;
    const rate = this.quietMs >= SILENCE_MIN_MS ? Math.min(settings.speed * SILENCE_RATE, 4) : settings.speed;
    if (this.audio.playbackRate !== rate) this.audio.playbackRate = rate;
  }

  toggle() {
    if (this.audio.paused) this.play();
    else this.pause();
  }

  pause() {
    this.audio.pause();
  }

  seek(ms: number) {
    this.goto(this.chapter, Math.max(0, Math.min(ms, this.current?.duration_ms ?? 0)));
  }

  // shortcut: skipping stops at chapter boundaries, upgrade if crossing into the previous chapter is wanted
  skip(seconds: number) {
    this.seek(this.pos + seconds * 1000);
  }

  setVolume(v: number, persist = true) {
    settings.volume = Math.min(1, Math.max(0, v));
    this.applyVolume();
    if (persist) saveSettings();
  }

  toggleMute() {
    if (settings.volume > 0) this.beforeMute = settings.volume;
    this.setVolume(settings.volume > 0 ? 0 : this.beforeMute || 1);
  }

  setSpeed(s: number) {
    s = Math.round(Math.min(SPEED.max, Math.max(SPEED.min, s)) * 100) / 100;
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
    saveStats();
    return invoke<void>("save_progress", { id: b.id, chapter: this.chapter, positionMs: b.progress.position_ms }).catch(
      console.error,
    );
  }
}

export const player = new Player();
