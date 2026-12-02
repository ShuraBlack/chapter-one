<script lang="ts">
  import { t } from "./i18n.svelte";
  import { player } from "./player.svelte";
  import Cover from "./Cover.svelte";
  import Icon from "./Icon.svelte";
  import Seek from "./Seek.svelte";
  import Controls from "./Controls.svelte";
  import Volume from "./Volume.svelte";
  import Sleep from "./Sleep.svelte";

  let { onopen, oncompact }: { onopen: () => void; oncompact: () => void } = $props();
  const book = $derived(player.book!);
</script>

<footer class="glass">
  <button class="now" onclick={onopen} title={t("player.open")}>
    <div class="thumb"><Cover {book} label={false} /></div>
    <div class="text">
      <div class="title ellipsis">{book.title}</div>
      <div class="sub ellipsis">{player.current?.title}</div>
    </div>
  </button>

  <div class="center">
    <Controls size={18} />
    <Seek />
  </div>

  <div class="right">
    <Sleep />
    <Volume />
    <button class="icon-btn" onclick={oncompact} title={t("player.mini")} aria-label={t("player.mini")}><Icon name="shrink" /></button>
    <button class="icon-btn" onclick={onopen} title={t("player.big")} aria-label={t("player.big")}><Icon name="grow" /></button>
  </div>
</footer>

<style>
  footer {
    position: absolute; left: 16px; right: 16px; bottom: 14px; z-index: 10;
    display: grid; grid-template-columns: minmax(180px, 1fr) minmax(320px, 2fr) minmax(200px, 1fr);
    align-items: center; gap: 20px; height: 88px; padding: 0 18px 0 12px; border-radius: 20px;
    background: var(--glass-strong);
  }
  .now { justify-content: flex-start; gap: 12px; min-width: 0; text-align: left; }
  .thumb { width: 62px; height: 62px; border-radius: 10px; overflow: hidden; flex: none; box-shadow: 0 4px 14px var(--shadow-c); }
  .text { min-width: 0; }
  .title { font-weight: 600; font-size: 14px; }
  .sub { color: var(--muted); font-size: 12px; margin-top: 3px; }
  .center { display: flex; flex-direction: column; align-items: center; gap: 2px; }
  .right { display: flex; justify-content: flex-end; align-items: center; gap: 4px; }
</style>
