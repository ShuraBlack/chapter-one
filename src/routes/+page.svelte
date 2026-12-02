<script lang="ts">
  import "../app.css";
  import { onMount } from "svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { getCurrentWindow, LogicalSize, type PhysicalSize } from "@tauri-apps/api/window";
  import { library, player, settings, loadSettings, loadGroups, loadBookmarks, loadStats, addBookmark, SPEED, coverUrl, type Book } from "$lib/player.svelte";
  import { applyAccent, coverColor } from "$lib/accent";
  import { listen } from "@tauri-apps/api/event";
  import { MediaQuery } from "svelte/reactivity";
  import { loadLanguages, setLanguage, t } from "$lib/i18n.svelte";
  import { checkForUpdate, installUpdate } from "$lib/updater.svelte";
  import Ambient from "$lib/Ambient.svelte";
  import Titlebar from "$lib/Titlebar.svelte";
  import Library from "$lib/Library.svelte";
  import PlayerBar from "$lib/PlayerBar.svelte";
  import FullPlayer from "$lib/FullPlayer.svelte";
  import Compact from "$lib/Compact.svelte";
  import Settings, { settingsView } from "$lib/Settings.svelte";

  let view = $state<"library" | "player" | "compact" | "settings">("library");
  // Book shown in the big player; may differ from the one playing.
  let viewed = $state<Book | null>(null);
  const win = getCurrentWindow();
  let normal: { size: PhysicalSize; maximized: boolean } | null = null;

  onMount(() => {
    // Settings first, so the restored book starts at the saved speed and volume.
    Promise.all([loadSettings(), invoke<Book[]>("list_books"), loadGroups(), loadBookmarks(), loadStats(), loadLanguages()]).then(([, books]) => {
      library.books = books;
      if (settings.autoUpdate) checkForUpdate().then((u) => u && installUpdate());
      if (!settings.resumeOnStart) return;
      const last = books.filter((b) => b.last_played).sort((a, b) => b.last_played! - a.last_played!)[0];
      if (last) player.load(library.books.find((b) => b.id === last.id)!);
    });
    // Persist the exact position before the window goes away.
    const unlisten = win.onCloseRequested(() => player.save());
    // Books found in watched folders by the backend.
    const unlistenAdded = listen<Book>("book-added", ({ payload }) => {
      if (library.books.some((b) => b.id === payload.id)) return;
      library.books.push(payload);
      notify(t("library.added", { title: payload.title }));
    });
    return () => [unlisten, unlistenAdded].forEach((u) => u.then((f) => f()));
  });

  $effect(() => setLanguage(settings.language));

  let toast = $state("");
  let toastTimer: ReturnType<typeof setTimeout>;
  function notify(text: string) {
    toast = text;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast = ""), 4000);
  }

  // Shortcuts are listed in Settings → Keyboard shortcuts (SHORTCUTS).
  function onkey(e: KeyboardEvent) {
    // Typing in a field, or a combination that belongs to the system/WebView.
    if (e.ctrlKey || e.altKey || e.metaKey || (e.target as Element).closest("input, textarea, select, [contenteditable]")) return;
    if (e.key === "?") {
      settingsView.section = "shortcuts";
      view = "settings";
      return;
    }
    if (!player.book) return;
    const actions: Record<string, () => void> = {
      " ": () => player.toggle(),
      ArrowLeft: () => (e.shiftKey ? player.goto(player.chapter - 1, 0) : player.skip(-settings.skipBack)),
      ArrowRight: () => (e.shiftKey ? player.goto(player.chapter + 1, 0) : player.skip(settings.skipForward)),
      ArrowUp: () => player.setVolume(settings.volume + 0.05),
      ArrowDown: () => player.setVolume(settings.volume - 0.05),
      m: () => player.toggleMute(),
      "-": () => player.setSpeed(settings.speed - SPEED.step),
      "+": () => player.setSpeed(settings.speed + SPEED.step),
      "=": () => player.setSpeed(settings.speed + SPEED.step), // "+" without Shift on US keyboards
      b: () => addBookmark() && notify(t("bookmarks.added")),
    };
    const action = actions[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!action) return;
    e.preventDefault();
    // Otherwise Space would also "click" the focused button on key up.
    (document.activeElement as HTMLElement | null)?.blur();
    action();
  }

  function openBook(b: Book) {
    // Only take over the player when nothing is loaded; otherwise just look at the book.
    if (!player.book) player.load(b);
    viewed = b;
    view = "player";
  }

  async function setCompact(on: boolean) {
    if (on) {
      normal = { size: await win.innerSize(), maximized: await win.isMaximized() };
      if (normal.maximized) await win.unmaximize();
      view = "compact";
      await win.setResizable(false);
      await win.setAlwaysOnTop(settings.compactOnTop);
      await win.setSize(new LogicalSize(460, 84));
    } else {
      await win.setAlwaysOnTop(false);
      await win.setResizable(true);
      await win.setSize(normal?.size ?? new LogicalSize(1280, 820));
      if (normal?.maximized) await win.maximize();
      view = "library";
    }
  }

  const systemLight = new MediaQuery("(prefers-color-scheme: light)");
  const light = $derived(settings.theme === "system" ? systemLight.current : settings.theme === "light");
  $effect(() => {
    const root = document.documentElement;
    root.dataset.theme = light ? "light" : "dark";
    root.toggleAttribute("data-ambient", settings.ambient);
  });

  // Accent follows the playing book's cover when enabled, else the chosen colour.
  let coverTint = $state<string | null>(null);
  $effect(() => {
    const url = settings.coverAccent && player.book ? coverUrl(player.book) : null;
    const isLight = light;
    coverTint = null;
    if (url) coverColor(url, isLight).then((c) => url === (player.book && coverUrl(player.book)) && (coverTint = c));
  });
  $effect(() => applyAccent(coverTint ?? settings.accent));

  const playerVisible = $derived(view === "player" && viewed && library.books.some((b) => b.id === viewed!.id));
  const barVisible = $derived(!!player.book && !(playerVisible && viewed!.id === player.book.id));
</script>

<svelte:window onkeydown={onkey} />

{#if settings.ambient}<Ambient />{/if}

{#if view === "compact" && player.book}
  <Compact onexpand={() => setCompact(false)} />
{:else}
  <div class="window">
    <Titlebar />
    <div class="app" class:with-bar={barVisible}>
      {#if playerVisible}
        <FullPlayer book={viewed!} onclose={() => (view = "library")} oncompact={() => setCompact(true)} />
      {:else if view === "settings"}
        <Settings onclose={() => (view = "library")} />
      {:else}
        <Library onopen={openBook} onsettings={() => (view = "settings")} />
      {/if}
      <!-- The big player has its own controls, unless it shows a book other than the playing one. -->
      {#if barVisible}
        <PlayerBar onopen={() => openBook(player.book!)} oncompact={() => setCompact(true)} />
      {/if}
    </div>
  </div>
{/if}

{#if toast && view !== "compact"}<div class="toast glass" role="status">{toast}</div>{/if}


<style>
  .window { height: 100vh; display: flex; flex-direction: column; }
  .app { position: relative; flex: 1; min-height: 0; }
  .toast {
    position: fixed; left: 50%; bottom: 116px; z-index: 30; transform: translateX(-50%); max-width: calc(100vw - 32px);
    padding: 10px 18px; border-radius: 999px; background: var(--glass-strong); font-size: 13px; animation: pop .2s ease;
  }
</style>
