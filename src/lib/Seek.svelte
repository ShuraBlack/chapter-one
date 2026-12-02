<script lang="ts">
  import { t } from "./i18n.svelte";
  import { player, fmt, settings } from "./player.svelte";
  // Holds the thumb while dragging so playback updates don't yank it back.
  let drag = $state<number | null>(null);
  const max = $derived(player.current?.duration_ms ?? 0);
</script>

<div class="seek">
  <span>{fmt(drag ?? player.pos)}</span>
  <input type="range" min="0" {max} value={drag ?? player.pos} aria-label={t("player.position")}
    oninput={(e) => (drag = +e.currentTarget.value)}
    onchange={(e) => { player.seek(+e.currentTarget.value); drag = null; }} />
  <span>{settings.remainingTime ? `-${fmt(max - (drag ?? player.pos))}` : fmt(max)}</span>
</div>

<style>
  .seek { display: flex; align-items: center; gap: 10px; width: 100%; font-size: 11px; color: var(--muted); font-variant-numeric: tabular-nums; }
  span { min-width: 52px; text-align: center; }
</style>
