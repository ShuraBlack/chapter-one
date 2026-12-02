<script lang="ts">
  import { t } from "./i18n.svelte";
  import { player, settings, fmt, coverUrl, bookProgress, SPEEDS, type Book } from "./player.svelte";
  import Cover from "./Cover.svelte";
  import Icon from "./Icon.svelte";
  import Seek from "./Seek.svelte";
  import Controls from "./Controls.svelte";
  import Volume from "./Volume.svelte";

  let { book, onclose, oncompact }: { book: Book; onclose: () => void; oncompact: () => void } = $props();
  // A book other than the playing one is only previewed until the user starts it.
  const active = $derived(player.book?.id === book.id);
  const chapter = $derived(active ? player.chapter : book.progress.chapter);
  const nextSpeed = () => player.setSpeed(SPEEDS[(SPEEDS.indexOf(settings.speed) + 1) % SPEEDS.length]);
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

  let list: HTMLElement;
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
          <div class="controls">
            <button class="pill speed" onclick={nextSpeed} title={t("player.speed")}>{settings.speed}×</button>
            <Controls size={22} />
            <Volume />
          </div>
        {:else}
          <button class="start" onclick={() => start()}>
            <span class="play-btn"><Icon name="play" size={20} /></span>
            {book.last_played ? t("player.continueAt", { time: fmt(book.progress.position_ms) }) : t("player.play")}
          </button>
        {/if}
        <div class="total">
          <div class="bar"><div style="width:{total * 100}%"></div></div>
          <span>{t("player.progressTotal", { pct: Math.round(total * 100), time: fmt(book.duration_ms) })}</span>
        </div>
      </div>
    </div>

    <!-- Scrolling happens in an inner list so the glass edge stays put. -->
    <div class="chapters glass">
      <h2>{t("player.chapters")} <span>{book.chapters.length}</span><em>{t("player.length")}</em><em>{t("player.total")}</em></h2>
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
  .controls { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .speed { width: 58px; padding: 6px 0; font-weight: 700; flex: none; }
  .start { align-self: flex-start; gap: 12px; font-weight: 600; font-size: 15px; }
  .start .play-btn { display: grid; place-items: center; }
  .start:hover .play-btn { transform: scale(1.06); }
  .total { display: flex; flex-direction: column; gap: 6px; font-size: 12px; color: var(--muted); }

  .chapters {
    align-self: center; max-height: 100%; display: flex; flex-direction: column; overflow: hidden;
    padding: 14px 10px; border-radius: 20px; background: var(--glass-strong);
  }
  .list { overflow-y: auto; min-height: 0; }
  h2 { font-size: 12px; text-transform: uppercase; letter-spacing: 1.6px; color: var(--muted); margin: 4px 10px 10px; }
  h2 { display: flex; gap: 6px; padding-right: 12px; }
  h2 span { letter-spacing: 0; opacity: .7; flex: 1; }
  h2 em { font-style: normal; letter-spacing: .8px; font-size: 10px; width: 64px; text-align: right; }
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
</style>
