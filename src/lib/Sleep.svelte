<script lang="ts">
  import { t } from "./i18n.svelte";
  import { player, fmt } from "./player.svelte";
  import Icon from "./Icon.svelte";

  const MINUTES = [5, 15, 30, 45, 60, 90];
  let open = $state(false);
  const active = $derived(player.sleepLeft !== null || player.sleepChapter);

  function set(value: number | "chapter" | null) {
    player.setSleep(value);
    open = false;
  }
</script>

<svelte:window
  onpointerdown={(e) => open && !(e.target as Element).closest(".sleep") && (open = false)}
  onkeydown={(e) => e.key === "Escape" && (open = false)}
/>

<div class="sleep">
  <button class="trigger" class:on={active} onclick={() => (open = !open)} title={t("sleep.title")} aria-label={t("sleep.title")} aria-expanded={open}>
    <Icon name="moon" size={18} />
    {#if player.sleepLeft !== null}<span>{fmt(player.sleepLeft)}</span>{:else if player.sleepChapter}<span>{t("sleep.chapterShort")}</span>{/if}
  </button>
  {#if open}
    <div class="menu glass" role="menu">
      <div class="label">{t("sleep.title")}</div>
      {#each MINUTES as m}
        <button role="menuitem" onclick={() => set(m)}>{t("sleep.minutes", { n: m })}</button>
      {/each}
      <button role="menuitem" onclick={() => set("chapter")}>{t("sleep.chapter")}</button>
      {#if active}
        <div class="sep"></div>
        {#if player.sleepLeft !== null}
          <button role="menuitem" onclick={() => set(player.sleepLeft! / 60_000 + 5)}>{t("sleep.plus5")}</button>
        {/if}
        <button role="menuitem" onclick={() => set(null)}>{t("sleep.off")}</button>
      {/if}
    </div>
  {/if}
</div>

<style>
  .sleep { position: relative; flex: none; }
  .trigger {
    height: 36px; min-width: 36px; padding: 0 9px; gap: 6px; border-radius: 18px; color: var(--muted);
    font-size: 12px; font-weight: 700; font-variant-numeric: tabular-nums; transition: color .15s, background .15s;
  }
  .trigger:hover { color: var(--text); background: var(--glass-hover); }
  .trigger.on { color: var(--accent-text); background: color-mix(in srgb, var(--mint) 14%, transparent); }
  /* Opens upwards: the controls sit at the bottom of the window. */
  .menu {
    position: absolute; bottom: calc(100% + 8px); right: 0; z-index: 40; width: 200px; padding: 6px; border-radius: 14px;
    background: var(--menu); display: flex; flex-direction: column; animation: pop .15s ease;
  }
  .menu button { justify-content: flex-start; padding: 8px 10px; border-radius: 8px; font-size: 13px; text-align: left; }
  .menu button:hover { background: var(--glass-hover); }
  .label { padding: 4px 10px; font-size: 11px; text-transform: uppercase; letter-spacing: 1.4px; color: var(--muted); }
  .sep { height: 1px; margin: 4px 6px; background: var(--glass-border); }
</style>
