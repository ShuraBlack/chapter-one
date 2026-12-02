<script lang="ts">
  import { t } from "./i18n.svelte";
  import { player, settings } from "./player.svelte";
  import Icon from "./Icon.svelte";

  // One transport row shared by bar, full player and miniplayer.
  let { size = 20, chapters = true }: { size?: number; chapters?: boolean } = $props();
</script>

<div class="controls" style="--s:{size}px">
  {#if chapters}
    <button class="icon-btn" onclick={() => player.goto(player.chapter - 1, 0)} aria-label={t("player.prevChapter")}><Icon name="prev" {size} /></button>
  {/if}
  <button class="icon-btn skip" onclick={() => player.skip(-settings.skipBack)} aria-label={t("player.skipBack", { n: settings.skipBack })}>
    <Icon name="back" {size} /><span>{settings.skipBack}</span>
  </button>
  <button class="play-btn" onclick={() => player.toggle()} aria-label={player.playing ? t("player.pause") : t("player.play")}>
    <Icon name={player.playing ? "pause" : "play"} size={Math.round(size * 0.95)} />
  </button>
  <button class="icon-btn skip" onclick={() => player.skip(settings.skipForward)} aria-label={t("player.skipForward", { n: settings.skipForward })}>
    <Icon name="fwd" {size} /><span>{settings.skipForward}</span>
  </button>
  {#if chapters}
    <button class="icon-btn" onclick={() => player.goto(player.chapter + 1, 0)} aria-label={t("player.nextChapter")}><Icon name="next" {size} /></button>
  {/if}
</div>

<style>
  .controls { display: flex; align-items: center; gap: calc(var(--s) * 0.4); }
  .icon-btn { width: calc(var(--s) * 1.8); height: calc(var(--s) * 1.8); }
  .play-btn { width: calc(var(--s) * 2.1); height: calc(var(--s) * 2.1); }
  .skip span {
    position: absolute; inset: 0; display: grid; place-items: center;
    font-size: calc(var(--s) * 0.36); font-weight: 700; pointer-events: none;
  }
</style>
