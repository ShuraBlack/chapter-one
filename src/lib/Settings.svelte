<script lang="ts" module>
  import type { Key } from "./i18n.svelte";
  const SECTIONS = ["playback", "library", "appearance", "language", "mini", "stats", "shortcuts", "updates"] as const;
  /** Survives closing the settings; the "?" shortcut opens them on "shortcuts". */
  export const settingsView = $state({ section: "playback" as (typeof SECTIONS)[number] });
  export const SHORTCUTS: [keys: string, label: Key][] = [
    ["Space", "keys.toggle"],
    ["← / →", "keys.skip"],
    ["Shift + ← / →", "keys.chapter"],
    ["↑ / ↓", "keys.volume"],
    ["M", "keys.mute"],
    ["− / +", "keys.speed"],
    ["B", "keys.bookmark"],
    ["?", "keys.help"],
  ];
</script>

<script lang="ts">
  import { onMount } from "svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { open } from "@tauri-apps/plugin-dialog";
  import { getVersion } from "@tauri-apps/api/app";
  import { settings, saveSettings, resetSettings, player, library, stats, dayKey, bookStatus, fmtSpeed, SPEED, DEFAULT_ACCENT } from "./player.svelte";
  import { t, i18n, loadLanguages, systemLanguage, template } from "./i18n.svelte";
  import Icon from "./Icon.svelte";
  import { updater, checkForUpdate, installUpdate } from "./updater.svelte";

  let { onclose }: { onclose: () => void } = $props();
  const SKIPS = [5, 10, 15, 30, 45, 60];
  const REWINDS = [0, 2, 3, 5, 10, 15, 30];
  const SWATCHES = [DEFAULT_ACCENT, "#4d8dff", "#a77bff", "#ff6bb5", "#ff7a59", "#ffb347", "#ffd84d", "#7be36b"];

  // Last 14 days, oldest first, for the bar chart.
  const days = $derived(
    Array.from({ length: 14 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - 13 + i);
      return { date: d, ms: stats.days[dayKey(d)] ?? 0 };
    }),
  );
  const maxDay = $derived(Math.max(...days.map((d) => d.ms), 1));
  const week = $derived(days.slice(7).reduce((s, d) => s + d.ms, 0));
  const total = $derived(Object.values(stats.days).reduce((s, ms) => s + ms, 0));
  const finished = $derived(library.books.filter((b) => bookStatus(b) === "finished").length);

  function hm(ms: number) {
    const m = Math.round(ms / 60_000);
    return m < 60 ? t("stats.minutes", { m }) : t("stats.hours", { h: Math.floor(m / 60), m: m % 60 });
  }

  function toggleEffect() {
    saveSettings();
    player.applyEffects();
  }
  let watched = $state<string[]>([]);
  let version = $state("");

  onMount(() => {
    // Pick up language files dropped into the folder since the app started.
    loadLanguages();
    invoke<string[]>("get_watch_folders").then((f) => (watched = f));
    getVersion().then((v) => (version = v));
  });

  function pick(color: string) {
    settings.accent = color;
    saveSettings();
  }

  async function setWatched(folders: string[]) {
    await invoke("set_watch_folders", { folders });
    watched = await invoke<string[]>("get_watch_folders");
  }

  async function addWatched() {
    const path = await open({ directory: true, title: t("settings.watchDialog") });
    if (path && !watched.includes(path)) await setWatched([...watched, path]);
  }
</script>

<svelte:window onkeydown={(e) => e.key === "Escape" && onclose()} />

<div class="page">
  <aside class="glass">
    <header>
      <button class="icon-btn" onclick={onclose} title={t("player.backToLibrary")} aria-label={t("player.backToLibrary")}><Icon name="left" size={20} /></button>
      <h1>{t("settings.title")}</h1>
    </header>
    <nav aria-label={t("settings.title")}>
      {#each SECTIONS as s}
        <button class:on={settingsView.section === s} aria-current={settingsView.section === s ? "page" : undefined} onclick={() => (settingsView.section = s)}>{t(`settings.${s}`)}</button>
      {/each}
    </nav>
    <footer>
      <button class="pill" onclick={() => { resetSettings(); saveSettings(); }}>{t("settings.reset")}</button>
      <span><img src="/logo.png" alt="" /> ChapterOne {version}</span>
    </footer>
  </aside>

  <main>
    <h2>{t(`settings.${settingsView.section}`)}</h2>

    {#if settingsView.section === "playback"}
      <label class="field">
        <span>{t("settings.skipBack")}</span>
        <select bind:value={settings.skipBack} onchange={saveSettings}>
          {#each SKIPS as s}<option value={s}>{t("common.seconds", { n: s })}</option>{/each}
        </select>
      </label>
      <label class="field">
        <span>{t("settings.skipForward")}</span>
        <select bind:value={settings.skipForward} onchange={saveSettings}>
          {#each SKIPS as s}<option value={s}>{t("common.seconds", { n: s })}</option>{/each}
        </select>
      </label>
      <label class="field">
        <span>{t("settings.speed")}</span>
        <span class="speed">
          <input type="range" class="slider" min={SPEED.min} max={SPEED.max} step={SPEED.step} value={settings.speed}
            oninput={(e) => player.setSpeed(+e.currentTarget.value)} aria-label={t("settings.speed")} />
          <b>{fmtSpeed(settings.speed)}</b>
        </span>
      </label>
      <label class="field">
        <span>{t("settings.rewind")}<small>{t("settings.rewindHint")}</small></span>
        <select bind:value={settings.rewindOnResume} onchange={saveSettings}>
          {#each REWINDS as s}<option value={s}>{s ? t("common.seconds", { n: s }) : t("common.off")}</option>{/each}
        </select>
      </label>
      <label class="field">
        <span>{t("settings.autoAdvance")}<small>{t("settings.autoAdvanceHint")}</small></span>
        <input type="checkbox" class="switch" bind:checked={settings.autoAdvance} onchange={saveSettings} />
      </label>
      <label class="field">
        <span>{t("settings.remaining")}</span>
        <input type="checkbox" class="switch" bind:checked={settings.remainingTime} onchange={saveSettings} />
      </label>
      <label class="field">
        <span>{t("settings.voiceBoost")}<small>{t("settings.voiceBoostHint")}</small></span>
        <input type="checkbox" class="switch" bind:checked={settings.voiceBoost} onchange={toggleEffect} />
      </label>
      <label class="field">
        <span>{t("settings.skipSilence")}<small>{t("settings.skipSilenceHint")}</small></span>
        <input type="checkbox" class="switch" bind:checked={settings.skipSilence} onchange={toggleEffect} />
      </label>
      <label class="field">
        <span>{t("settings.resume")}</span>
        <input type="checkbox" class="switch" bind:checked={settings.resumeOnStart} onchange={saveSettings} />
      </label>
    {:else if settingsView.section === "library"}
      <div class="field column">
        <span>{t("settings.watch")}<small>{t("settings.watchHint")}</small></span>
        {#each watched as folder (folder)}
          <div class="folder">
            <Icon name="folder" size={15} />
            <span class="ellipsis" title={folder}>{folder}</span>
            <button class="icon-btn small" onclick={() => setWatched(watched.filter((f) => f !== folder))}
              title={t("settings.watchRemove")} aria-label={t("settings.watchRemove")}><Icon name="close" size={14} /></button>
          </div>
        {/each}
        <div class="row">
          <button class="pill" onclick={addWatched}><Icon name="plus" size={15} /> {t("settings.watchAdd")}</button>
          {#if watched.length}<button class="pill" onclick={() => invoke("rescan")}>{t("settings.watchScan")}</button>{/if}
        </div>
      </div>
      <label class="field">
        <span>{t("settings.showRecent")}</span>
        <input type="checkbox" class="switch" bind:checked={settings.showRecent} onchange={saveSettings} />
      </label>
      <label class="field">
        <span>{t("settings.tileSize")}</span>
        <input type="range" class="slider" min="120" max="260" step="10" bind:value={settings.tileSize} onchange={saveSettings} />
      </label>
    {:else if settingsView.section === "appearance"}
      <label class="field">
        <span>{t("settings.theme")}</span>
        <select bind:value={settings.theme} onchange={saveSettings}>
          <option value="system">{t("settings.themeSystem")}</option>
          <option value="light">{t("settings.themeLight")}</option>
          <option value="dark">{t("settings.themeDark")}</option>
        </select>
      </label>
      <div class="field column">
        <span>{t("settings.accent")}</span>
        <div class="swatches" class:dim={settings.coverAccent}>
          {#each SWATCHES as c}
            <button class="swatch" class:on={settings.accent === c} style="--c:{c}" onclick={() => pick(c)} aria-label={t("settings.colorLabel", { c })}></button>
          {/each}
          <label class="swatch custom" class:on={!SWATCHES.includes(settings.accent)} title={t("settings.customColor")}>
            <input type="color" value={settings.accent} oninput={(e) => (settings.accent = e.currentTarget.value)} onchange={saveSettings} />
          </label>
        </div>
      </div>
      <label class="field">
        <span>{t("settings.coverAccent")}<small>{t("settings.coverAccentHint")}</small></span>
        <input type="checkbox" class="switch" bind:checked={settings.coverAccent} onchange={saveSettings} />
      </label>
      <label class="field">
        <span>{t("settings.ambient")}<small>{t("settings.ambientHint")}</small></span>
        <input type="checkbox" class="switch" bind:checked={settings.ambient} onchange={saveSettings} />
      </label>
      {#if settings.ambient}
        <label class="field">
          <span>{t("settings.motion")}</span>
          <input type="checkbox" class="switch" bind:checked={settings.ambientMotion} onchange={saveSettings} />
        </label>
        <label class="field">
          <span>{t("settings.ambientCover")}</span>
          <input type="checkbox" class="switch" bind:checked={settings.ambientCover} onchange={saveSettings} />
        </label>
      {/if}
    {:else if settingsView.section === "language"}
      <label class="field">
        <span>{t("settings.language")}</span>
        <select bind:value={settings.language} onchange={saveSettings}>
          <option value="auto">{t("settings.languageAuto", { name: i18n.languages[systemLanguage()].name })}</option>
          {#each Object.entries(i18n.languages) as [code, lang]}<option value={code}>{lang.name}</option>{/each}
        </select>
      </label>
      <div class="field column">
        <small>{t("settings.languageHint")}</small>
        <button class="pill" onclick={() => invoke("open_languages_folder", { template: template() })}>
          <Icon name="folder" size={15} /> {t("settings.languageFolder")}
        </button>
      </div>
    {:else if settingsView.section === "stats"}
      <div class="tiles">
        <div class="tile"><strong>{hm(stats.days[dayKey()] ?? 0)}</strong><small>{t("stats.today")}</small></div>
        <div class="tile"><strong>{hm(week)}</strong><small>{t("stats.week")}</small></div>
        <div class="tile"><strong>{hm(total)}</strong><small>{t("stats.total")}</small></div>
        <div class="tile"><strong>{finished}</strong><small>{t("stats.finished")}</small></div>
      </div>
      <div class="field column">
        <span>{t("stats.last14")}</span>
        <ol class="chart" aria-label={t("stats.last14")}>
          {#each days as d (d.date.getTime())}
            {@const label = `${d.date.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}: ${hm(d.ms)}`}
            <li title={label} aria-label={label}>
              <span class="value">{d.ms ? hm(d.ms) : ""}</span>
              <span class="col" style="height:{(d.ms / maxDay) * 100}%"></span>
              <small>{d.date.toLocaleDateString(undefined, { weekday: "narrow" })}</small>
            </li>
          {/each}
        </ol>
        <small>{t("stats.hint")}</small>
      </div>
    {:else if settingsView.section === "shortcuts"}
      <div class="field column">
        {#each SHORTCUTS as [keys, label]}
          <div class="shortcut"><span>{t(label)}</span><kbd>{keys === "Space" ? t("keys.space") : keys}</kbd></div>
        {/each}
        <small>{t("keys.hint")}</small>
      </div>
    {:else if settingsView.section === "mini"}
      <label class="field">
        <span>{t("settings.onTop")}</span>
        <input type="checkbox" class="switch" bind:checked={settings.compactOnTop} onchange={saveSettings} />
      </label>
    {:else}
      <div class="field">
        <span>
          {t("settings.updateCurrent", { version })}
          <small role="status">
            {#if updater.status === "checking"}{t("settings.updateChecking")}
            {:else if updater.status === "none"}{t("settings.updateNone")}
            {:else if updater.status === "available"}{t("settings.updateAvailable", { version: updater.version })}
            {:else if updater.status === "installing"}{t("settings.updateInstalling", { n: Math.round(updater.progress * 100) })}
            {:else if updater.status === "error"}{t("settings.updateError", { error: updater.error })}{/if}
          </small>
        </span>
        {#if updater.status === "available"}
          <button class="pill" onclick={installUpdate}>{t("settings.updateInstall")}</button>
        {:else}
          <button class="pill" onclick={checkForUpdate} disabled={updater.status === "checking" || updater.status === "installing"}>{t("settings.updateCheck")}</button>
        {/if}
      </div>
      <label class="field">
        <span>{t("settings.updateAuto")}<small>{t("settings.updateAutoHint")}</small></span>
        <input type="checkbox" class="switch" bind:checked={settings.autoUpdate} onchange={saveSettings} />
      </label>
    {/if}
  </main>
</div>

<style>
  .page { height: 100%; display: grid; grid-template-columns: 240px minmax(0, 1fr); gap: 16px; padding: 4px 16px 16px; }
  /* Leave room for the floating player bar when a book is loaded. */
  :global(.with-bar) .page { padding-bottom: 116px; }

  aside { display: flex; flex-direction: column; gap: 8px; padding: 12px; border-radius: 16px; background: var(--glass-strong); min-height: 0; }
  aside header { display: flex; align-items: center; gap: 6px; padding-bottom: 8px; }
  h1 { margin: 0; font-size: 18px; }
  nav { display: flex; flex-direction: column; gap: 2px; overflow-y: auto; }
  nav button { justify-content: flex-start; padding: 9px 12px; border-radius: 10px; font-size: 14px; color: var(--muted); transition: background .15s, color .15s; }
  nav button:hover { background: var(--glass-hover); color: var(--text); }
  nav button.on { background: color-mix(in srgb, var(--mint) 16%, transparent); color: var(--accent-text); font-weight: 600; }
  aside footer { margin-top: auto; display: flex; flex-direction: column; align-items: flex-start; gap: 12px; padding: 8px 4px 0; color: var(--muted); font-size: 12px; }
  aside footer span { display: flex; align-items: center; gap: 8px; }
  aside footer img { width: 22px; mix-blend-mode: var(--logo-blend); }

  main { overflow-y: auto; min-height: 0; padding: 8px 8px 8px 16px; }
  main > * { max-width: 720px; }
  h2 { margin: 6px 0 18px; font-size: 22px; }
  .field {
    display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 14px;
    border-radius: 12px; background: var(--glass); margin-bottom: 8px; font-size: 14px;
  }
  .field.column { flex-direction: column; align-items: stretch; gap: 10px; }
  .field span { display: flex; flex-direction: column; gap: 2px; }
  .field .pill { align-self: flex-start; }
  small { color: var(--muted); font-size: 12px; line-height: 1.4; }
  .folder { display: flex; align-items: center; gap: 8px; padding: 4px 4px 4px 10px; border-radius: 8px; background: var(--inset); font-size: 13px; }
  .folder :global(svg) { flex: none; color: var(--accent-text); }
  .folder .ellipsis { flex: 1; display: block; }
  .icon-btn.small { width: 28px; height: 28px; flex: none; }
  .row { display: flex; gap: 8px; }
  .slider { width: 200px; }
  .field .speed { flex-direction: row; align-items: center; gap: 10px; }
  .speed b { width: 48px; text-align: right; font-variant-numeric: tabular-nums; }
  .tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; margin-bottom: 8px; }
  .tile { display: flex; flex-direction: column; gap: 4px; padding: 14px; border-radius: 12px; background: var(--glass); }
  .tile strong { font-size: 20px; font-variant-numeric: tabular-nums; }
  .chart { display: grid; grid-template-columns: repeat(14, 1fr); gap: 2px; height: 160px; margin: 0; padding: 0; list-style: none; }
  .chart li { position: relative; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 4px; min-width: 0; }
  .col { width: min(70%, 22px); min-height: 2px; border-radius: 4px 4px 0 0; background: var(--mint); opacity: .85; transition: opacity .15s; }
  .chart li:hover .col { opacity: 1; }
  .value { position: absolute; top: 0; font-size: 11px; color: var(--text); white-space: nowrap; opacity: 0; transition: opacity .15s; pointer-events: none; }
  .chart li:hover .value { opacity: 1; }
  .shortcut { display: flex; justify-content: space-between; align-items: center; gap: 16px; }
  kbd {
    font: 600 12px/1 inherit; padding: 5px 8px; border-radius: 6px; white-space: nowrap;
    background: var(--inset); border: 1px solid var(--glass-border);
  }
  .swatches { display: flex; gap: 10px; flex-wrap: wrap; transition: opacity .2s; }
  .swatches.dim { opacity: .45; }
  .swatch {
    position: relative; width: 28px; height: 28px; border-radius: 50%; padding: 0; cursor: pointer;
    background: var(--c); box-shadow: 0 0 10px color-mix(in srgb, var(--c) 40%, transparent);
  }
  .swatch.on { outline: 2px solid var(--text); outline-offset: 2px; }
  .custom { background: conic-gradient(#ff6b6b, #ffd84d, #7be36b, #2ff3c6, #4d8dff, #a77bff, #ff6bb5, #ff6b6b); overflow: hidden; }
  .custom input { position: absolute; inset: 0; opacity: 0; cursor: pointer; width: 100%; height: 100%; }

  /* Narrow window: sections become a row of tabs above the content. */
  @media (max-width: 720px) {
    .page { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); }
    nav { flex-direction: row; overflow-x: auto; }
    nav button { white-space: nowrap; }
    aside footer { flex-direction: row; align-items: center; justify-content: space-between; }
    main { padding-left: 8px; }
  }
</style>
