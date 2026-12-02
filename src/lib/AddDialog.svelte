<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import { open } from "@tauri-apps/plugin-dialog";
  import { library, groups, saveGroups, fmt, type Book } from "./player.svelte";
  import Cover from "./Cover.svelte";
  import Icon from "./Icon.svelte";
  import { t, errorText } from "./i18n.svelte";

  let { group = null, onclose }: { group?: string | null; onclose: () => void } = $props();

  let mode = $state<"folder" | "file">("folder");
  let found = $state<Book | null>(null);
  let error = $state("");
  let busy = $state(false);
  // svelte-ignore state_referenced_locally
  let target = $state(group ?? ""); // only the initial folder; the user may change it
  const exists = $derived(found && library.books.some((b) => b.path === found!.path));

  function switchMode(m: typeof mode) {
    mode = m;
    found = null;
    error = "";
  }

  async function browse() {
    const path = await open({
      directory: mode === "folder",
      title: mode === "folder" ? t("add.dialogFolder") : t("add.dialogFile"),
      filters: mode === "folder" ? undefined : [{ name: t("add.audio"), extensions: ["m4b", "m4a", "mp3", "aac", "flac", "ogg", "oga", "opus"] }],
    });
    if (!path) return;
    busy = true;
    error = "";
    found = null;
    try {
      found = await invoke<Book>("preview_book", { path });
    } catch (e) {
      error = errorText(e);
    } finally {
      busy = false;
    }
  }

  async function add() {
    if (!found) return;
    busy = true;
    try {
      const book = await invoke<Book>("add_book", { path: found.path });
      if (!library.books.some((b) => b.id === book.id)) library.books.push(book);
      const g = groups.list.find((g) => g.id === target);
      if (g && !g.books.includes(book.id)) {
        g.books.push(book.id);
        saveGroups();
      }
      onclose();
    } catch (e) {
      error = errorText(e);
      busy = false;
    }
  }
</script>

<svelte:window onkeydown={(e) => e.key === "Escape" && onclose()} />

<div class="overlay" role="presentation" onclick={(e) => e.target === e.currentTarget && onclose()}>
  <div class="modal glass" role="dialog" aria-modal="true" aria-labelledby="add-title">
    <header>
      <h2 id="add-title">{t("add.title")}</h2>
      <button class="icon-btn" onclick={onclose} aria-label={t("common.close")}><Icon name="close" size={18} /></button>
    </header>

    <div class="body">
      <div class="segmented" role="tablist">
        <button role="tab" aria-selected={mode === "folder"} class:on={mode === "folder"} onclick={() => switchMode("folder")}>
          <Icon name="folder" size={16} /> {t("add.folderMode")}
        </button>
        <button role="tab" aria-selected={mode === "file"} class:on={mode === "file"} onclick={() => switchMode("file")}>
          <Icon name="file" size={16} /> {t("add.fileMode")}
        </button>
      </div>

      <button class="pick" onclick={browse} disabled={busy}>
        <Icon name={mode} size={26} />
        <span>
          <b>{mode === "folder" ? t("add.pickFolder") : t("add.pickFile")}</b>
          <small>{mode === "folder" ? t("add.folderHint") : t("add.fileHint")}</small>
        </span>
      </button>

      {#if busy && !found}<div class="note">{t("add.scanning")}</div>{/if}
      {#if error}<div class="note err">{error}</div>{/if}

      {#if found}
        <div class="found">
          <div class="art"><Cover book={found} /></div>
          <div class="meta">
            <div class="title">{found.title}</div>
            <div class="sub">{found.author ?? t("common.unknownAuthor")}</div>
            <div class="sub">{t("add.meta", { n: found.chapters.length, time: fmt(found.duration_ms) })}</div>
            <div class="path ellipsis" title={found.path}>{found.path}</div>
          </div>
        </div>
        <ol class="chapters">
          {#each found.chapters as c, i}
            <li><span class="num">{i + 1}</span><span class="ellipsis">{c.title}</span><span class="dur">{fmt(c.duration_ms)}</span></li>
          {/each}
        </ol>
        {#if exists}<div class="note">{t("add.exists")}</div>{/if}
      {/if}

      {#if groups.list.length}
        <label class="field">
          <span>{t("add.putInFolder")}</span>
          <select bind:value={target}>
            <option value="">{t("add.none")}</option>
            {#each groups.list as g}<option value={g.id}>{g.name}</option>{/each}
          </select>
        </label>
      {/if}
    </div>

    <footer>
      <button class="pill" onclick={onclose}>{t("common.cancel")}</button>
      <button class="pill primary" onclick={add} disabled={!found || !!exists || busy}><Icon name="plus" size={16} /> {t("add.add")}</button>
    </footer>
  </div>
</div>

<style>
  .modal { width: min(540px, calc(100vw - 32px)); }
  header { display: flex; align-items: center; justify-content: space-between; padding: 18px 22px 10px; }
  h2 { margin: 0; font-size: 18px; }
  .body { overflow-y: auto; min-height: 0; padding: 0 22px; display: flex; flex-direction: column; gap: 12px; }
  .segmented { display: grid; grid-template-columns: 1fr 1fr; padding: 4px; border-radius: 12px; background: var(--inset); }
  .segmented button { padding: 8px; border-radius: 9px; font-size: 13px; color: var(--muted); transition: background .15s, color .15s; }
  .segmented button.on { background: var(--glass-hover); color: var(--text); }
  .pick {
    justify-content: flex-start; gap: 14px; padding: 16px; border-radius: 14px; text-align: left;
    border: 1px dashed var(--glass-border); background: var(--glass); transition: border-color .15s, background .15s;
  }
  .pick:hover:not(:disabled) { border-color: var(--mint); background: var(--glass-hover); }
  .pick :global(svg) { color: var(--accent-text); flex: none; }
  .pick span { display: flex; flex-direction: column; gap: 3px; }
  small, .sub { color: var(--muted); font-size: 12px; }
  .note { font-size: 13px; color: var(--muted); }
  .err { color: var(--danger); }
  .found { display: flex; gap: 14px; align-items: center; }
  .art { width: 96px; height: 96px; flex: none; border-radius: 10px; overflow: hidden; box-shadow: 0 6px 18px var(--shadow-c); }
  .meta { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
  .title { font-weight: 600; font-size: 16px; }
  .path { font-size: 11px; color: var(--muted); opacity: .7; margin-top: 4px; }
  .chapters { list-style: none; margin: 0; padding: 6px; max-height: 190px; overflow-y: auto; border-radius: 12px; background: var(--inset); font-size: 13px; }
  .chapters li { display: flex; gap: 10px; padding: 5px 8px; }
  .num { width: 24px; flex: none; color: var(--muted); font-variant-numeric: tabular-nums; }
  .chapters .ellipsis { flex: 1; }
  .dur { color: var(--muted); font-size: 12px; font-variant-numeric: tabular-nums; }
  .field { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 10px 12px; border-radius: 12px; background: var(--glass); font-size: 14px; }
  footer { display: flex; justify-content: flex-end; gap: 8px; padding: 16px 22px 18px; }
  .primary { background: var(--mint); color: var(--on-accent); font-weight: 600; border-color: transparent; }
  .primary:hover:not(:disabled) { background: var(--mint-2); }
</style>
