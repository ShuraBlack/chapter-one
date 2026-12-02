<script lang="ts">
  import { t } from "./i18n.svelte";
  import { player, settings, fmt, fmtSpeed, coverUrl, bookProgress, bookmarks, saveBookmarks, addBookmark, type Book, type Bookmark } from "./player.svelte";
  import Cover from "./Cover.svelte";
  import Icon from "./Icon.svelte";
  import Seek from "./Seek.svelte";
  import Controls from "./Controls.svelte";
  import Volume from "./Volume.svelte";
  import Sleep from "./Sleep.svelte";
  import Speed from "./Speed.svelte";

  let { book, onclose, oncompact }: { book: Book; onclose: () => void; oncompact: () => void } = $props();
  // A book other than the playing one is only previewed until the user starts it.
  const active = $derived(player.book?.id === book.id);
  const chapter = $derived(active ? player.chapter : book.progress.chapter);
  // Recomputed from live state so the total bar moves while playing.
  const total = $derived(
    active ? bookProgress({ ...book, progress: { chapter: player.chapter, position_ms: player.pos } }) : bookProgress(book),
  );

  // Running total at the end of each chapter, shown next to its length.
  const ends = $derived(book.chapters.reduce<number[]>((acc, c) => [...acc, (acc.at(-1) ?? 0) + c.duration_ms], []));

  function start(index?: number) {
    player.load(book, index === undefined);
    if (index !== undefined) player.goto(index, 0, true);
  }

  let tab = $state<"chapters" | "bookmarks">("chapters");
  let fresh = $state(""); // bookmark just added, its note field gets focus
  const marks = $derived(bookmarks.byBook[book.id] ?? []);

  function addMark() {
    const mark = addBookmark();
    if (!mark) return;
    fresh = mark.id;
    tab = "bookmarks";
  }

  function jump(m: Bookmark) {
    player.load(book);
    player.goto(m.chapter, m.position_ms, true);
  }

  function setNote(m: Bookmark, note: string) {
    m.note = note.trim();
    saveBookmarks();
  }

  function removeMark(id: string) {
    bookmarks.byBook[book.id] = marks.filter((m) => m.id !== id);
    if (!bookmarks.byBook[book.id].length) delete bookmarks.byBook[book.id];
    saveBookmarks();
  }

  const focus = (el: HTMLElement, on: boolean) => { if (on) el.focus(); };

  let list = $state<HTMLElement>();
  $effect(() => {
    list?.querySelector(`[data-i="${chapter}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });
</script>

<div class="full" class:preview={!active}>
  {#if coverUrl(book)}<div class="backdrop" style="background-image:url('{coverUrl(book)}')"></div>{/if}

  <div class="top">
    <button class="icon-btn" onclick={onclose} title={t("player.backToLibrary")} aria-label={t("player.backToLibrary")}><Icon name="down" size={24} /></button>
    {#if active}<button class="icon-btn" onclick={oncompact} title={t("player.mini")} aria-label={t("player.mini")}><Icon name="shrink" /></button>{/if}
  </div>

  <div class="content">
    <div class="left">
      <div class="art"><Cover {book} /></div>
      <div class="deck glass">
        <div class="info">
          <h1 class="ellipsis">{book.title}</h1>
          <div class="author ellipsis">{book.author ?? ""}</div>
          <div class="chapter ellipsis">{book.chapters[chapter]?.title}</div>
        </div>
        {#if active}
          <Seek />
          <div class="controls"><Controls size={22} /></div>
          <!-- Own row: transport + tools don't fit the card width side by side. -->
          <div class="tools">
            <div class="side">
              <Speed />
              <Sleep />
            </div>
            <div class="side">
              <button class="icon-btn" onclick={addMark} title={t("bookmarks.add")} aria-label={t("bookmarks.add")}><Icon name="bookmark" size={18} /></button>
              <Volume />
            </div>
          </div>
        {:else}
          <button class="start" onclick={() => start()}>
            <span class="play-btn"><Icon name="play" size={20} /></span>
            {book.last_played ? t("player.continueAt", { time: fmt(book.progress.position_ms) }) : t("player.play")}
          </button>
        {/if}
        <div class="total">
          <div class="bar"><div style="width:{total * 100}%"></div></div>
          <span>
            {t("player.progressTotal", { pct: Math.round(total * 100), time: fmt(book.duration_ms) })}
            · {t("player.leftAtSpeed", { time: fmt((book.duration_ms * (1 - total)) / settings.speed), speed: fmtSpeed(settings.speed) })}
          </span>
        </div>
      </div>
    </div>

    <!-- Scrolling happens in an inner list so the glass edge stays put. -->
    <div class="chapters glass">
      <div class="head" role="tablist">
        <button role="tab" class:on={tab === "chapters"} aria-selected={tab === "chapters"} onclick={() => (tab = "chapters")}>
          {t("player.chapters")} <span>{book.chapters.length}</span>
        </button>
        <button role="tab" class:on={tab === "bookmarks"} aria-selected={tab === "bookmarks"} onclick={() => (tab = "bookmarks")}>
          {t("bookmarks.title")} <span>{marks.length}</span>
        </button>
        {#if tab === "chapters"}<em>{t("player.length")}</em><em>{t("player.total")}</em>{/if}
      </div>
      {#if tab === "bookmarks"}
        <div class="list">
          {#each marks as m (m.id)}
            <div class="mark">
              <button class="jump" onclick={() => jump(m)} title={t("bookmarks.jump")}>
                <span class="time">{fmt(m.position_ms)}</span>
                <span class="ellipsis">{book.chapters[m.chapter]?.title}</span>
              </button>
              <button class="icon-btn small" onclick={() => removeMark(m.id)} title={t("bookmarks.remove")} aria-label={t("bookmarks.remove")}><Icon name="trash" size={14} /></button>
              <input class="note" placeholder={t("bookmarks.note")} value={m.note} use:focus={m.id === fresh}
                onchange={(e) => setNote(m, e.currentTarget.value)} onkeydown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
            </div>
          {:else}
            <p class="none">{t("bookmarks.empty")}</p>
          {/each}
        </div>
      {:else}
      <div class="list" bind:this={list}>
      {#each book.chapters as c, i}
        <button class="row" class:active={i === chapter} data-i={i} onclick={() => (active ? player.goto(i, 0, true) : start(i))}>
          <span class="num">{i + 1}</span>
          <span class="name ellipsis">{c.title}</span>
          <span class="dur">{fmt(c.duration_ms)}</span>
          <span class="cum">{fmt(ends[i])}</span>
        </button>
      {/each}
      </div>
      {/if}
    </div>
  </div>
</div>

<style>
  .full { position: relative; height: 100%; overflow: hidden; }
  .backdrop {
    position: absolute; inset: -80px; background-size: cover; background-position: center;
    filter: blur(70px) saturate(1.5); opacity: .45;
  }
  .top { position: absolute; top: 6px; left: 16px; right: 16px; z-index: 2; display: flex; justify-content: space-between; }
  .content {
    position: relative; height: 100%; display: grid; grid-template-columns: minmax(340px, 500px) minmax(280px, 1fr);
    gap: 40px; padding: 48px 48px 32px; max-width: 1240px; margin: 0 auto;
  }
  /* Leave room for the floating player bar of the book that keeps playing. */
  .preview .content { padding-bottom: 120px; }
  .left { display: flex; flex-direction: column; gap: 22px; min-height: 0; justify-content: center; align-items: center; }
  .art {
    width: min(100%, 42vh); aspect-ratio: 1; border-radius: 16px; overflow: hidden; flex: none;
    box-shadow: 0 30px 70px var(--shadow-c);
  }
  .deck { width: 100%; display: flex; flex-direction: column; gap: 14px; padding: 18px 20px; border-radius: 20px; background: var(--glass-strong); }
  .info { min-width: 0; }
  h1 { margin: 0; font-size: 22px; line-height: 1.25; }
  .author { color: var(--muted); margin-top: 3px; font-size: 14px; }
  .chapter { color: var(--accent-text); margin-top: 8px; font-weight: 600; font-size: 14px; }
  .controls { display: flex; justify-content: center; }
  .tools { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: -4px; }
  .side { display: flex; align-items: center; gap: 4px; min-width: 0; }
  .start { align-self: flex-start; gap: 12px; font-weight: 600; font-size: 15px; }
  .start .play-btn { display: grid; place-items: center; }
  .start:hover .play-btn { transform: scale(1.06); }
  .total { display: flex; flex-direction: column; gap: 6px; font-size: 12px; color: var(--muted); }

  .chapters {
    /* Full height regardless of content, so switching tabs or books doesn't resize it. */
    height: 100%; display: flex; flex-direction: column; overflow: hidden;
    padding: 14px 10px; border-radius: 20px; background: var(--glass-strong);
  }
  .list { overflow-y: auto; min-height: 0; }
  .head { font-size: 12px; text-transform: uppercase; letter-spacing: 1.6px; color: var(--muted); margin: 4px 10px 10px; }
  .head { display: flex; gap: 6px; padding-right: 12px; }
  .head [role="tab"] { gap: 6px; padding: 4px 8px; margin: -4px -8px; border-radius: 8px; color: var(--muted); letter-spacing: inherit; text-transform: inherit; font-size: inherit; }
  .head [role="tab"]:first-child { margin-right: 6px; }
  .head [role="tab"]:last-of-type { margin-right: auto; }
  .head [role="tab"].on { color: var(--accent-text); }
  .head [role="tab"]:hover { color: var(--text); }
  .head span { letter-spacing: 0; opacity: .7; }
  .head em { font-style: normal; letter-spacing: .8px; font-size: 10px; width: 64px; text-align: right; }
  .row {
    width: 100%; justify-content: flex-start; gap: 14px; padding: 10px 12px; border-radius: 10px;
    text-align: left; font-size: 14px; transition: background .15s;
  }
  .row:hover { background: var(--glass-hover); }
  .row.active { background: color-mix(in srgb, var(--mint) 12%, transparent); color: var(--accent-text); }
  .num { width: 28px; color: var(--muted); font-variant-numeric: tabular-nums; flex: none; }
  .name { flex: 1; }
  .dur, .cum { width: 64px; flex: none; text-align: right; color: var(--muted); font-size: 12px; font-variant-numeric: tabular-nums; }
  .cum { opacity: .6; }
  .mark {
    display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 2px 6px;
    padding: 6px 6px 8px 12px; border-radius: 10px;
  }
  .mark:hover { background: var(--glass-hover); }
  .jump { justify-content: flex-start; gap: 12px; min-width: 0; font-size: 14px; text-align: left; }
  .jump:hover { color: var(--accent-text); }
  .time { font-variant-numeric: tabular-nums; color: var(--accent-text); font-weight: 600; flex: none; }
  .note { grid-column: 1 / -1; font-size: 13px; padding: 5px 8px; border-radius: 8px; background: transparent; border: 1px solid transparent; color: var(--muted); }
  .note:hover, .note:focus { background: var(--inset); color: var(--text); }
  .none { color: var(--muted); font-size: 13px; padding: 8px 12px; margin: 0; }
  .icon-btn.small { width: 28px; height: 28px; }
</style>
