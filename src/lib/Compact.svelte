<script lang="ts">
  import { t } from "./i18n.svelte";
  import { player } from "./player.svelte";
  import Cover from "./Cover.svelte";
  import Icon from "./Icon.svelte";
  import Controls from "./Controls.svelte";

  let { onexpand }: { onexpand: () => void } = $props();
  const book = $derived(player.book!);
  const ch = $derived(player.current);
</script>

<!-- Whole banner drags the borderless window; buttons stay clickable. -->
<div class="compact" data-tauri-drag-region>
  <div class="thumb"><Cover {book} label={false} /></div>
  <div class="text" data-tauri-drag-region>
    <div class="title ellipsis" data-tauri-drag-region>{book.title}</div>
    <div class="sub ellipsis" data-tauri-drag-region>{ch?.title}</div>
  </div>
  <Controls size={16} chapters={false} />
  <button class="icon-btn" onclick={onexpand} title={t("player.expand")} aria-label={t("player.expand")}><Icon name="grow" size={18} /></button>
  <div class="bar line"><div style="width:{ch?.duration_ms ? (player.pos / ch.duration_ms) * 100 : 0}%"></div></div>
</div>

<style>
  .compact {
    position: relative; height: 100vh; display: flex; align-items: center; gap: 8px; padding-right: 8px; overflow: hidden;
    background: var(--glass-strong); backdrop-filter: var(--glass-blur);
  }
  .thumb { height: 100%; aspect-ratio: 1; flex: none; margin-right: 4px; }
  .text { flex: 1; min-width: 0; }
  .title { font-weight: 600; font-size: 14px; }
  .sub { color: var(--muted); font-size: 12px; margin-top: 2px; }
  .icon-btn { flex: none; }
  .line { position: absolute; left: 0; right: 0; bottom: 0; height: 3px; border-radius: 0; }
</style>
