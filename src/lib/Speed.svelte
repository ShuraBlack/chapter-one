<script lang="ts">
  import { t } from "./i18n.svelte";
  import { player, settings, SPEEDS, SPEED, fmtSpeed } from "./player.svelte";

  let open = $state(false);
</script>

<svelte:window
  onpointerdown={(e) => open && !(e.target as Element).closest(".speed") && (open = false)}
  onkeydown={(e) => e.key === "Escape" && (open = false)}
/>

<div class="speed">
  <button class="pill trigger" onclick={() => (open = !open)} title={t("player.speed")} aria-expanded={open}>{fmtSpeed(settings.speed)}</button>
  {#if open}
    <div class="menu glass" role="dialog" aria-label={t("player.speed")}>
      <div class="row">
        <button class="pill step" onclick={() => player.setSpeed(settings.speed - SPEED.step)} aria-label={t("speed.slower")}>−</button>
        <strong>{fmtSpeed(settings.speed)}</strong>
        <button class="pill step" onclick={() => player.setSpeed(settings.speed + SPEED.step)} aria-label={t("speed.faster")}>+</button>
      </div>
      <input type="range" min={SPEED.min} max={SPEED.max} step={SPEED.step} value={settings.speed} aria-label={t("player.speed")}
        oninput={(e) => player.setSpeed(+e.currentTarget.value)} />
      <div class="presets">
        {#each SPEEDS as s}
          <button class="pill" class:on={settings.speed === s} onclick={() => player.setSpeed(s)}>{fmtSpeed(s)}</button>
        {/each}
      </div>
    </div>
  {/if}
</div>

<style>
  .speed { position: relative; flex: none; }
  .trigger { min-width: 58px; padding: 6px 8px; font-weight: 700; font-variant-numeric: tabular-nums; }
  /* Opens upwards: the controls sit at the bottom of the window. */
  .menu {
    position: absolute; bottom: calc(100% + 8px); left: 0; z-index: 40; width: 240px; padding: 12px; border-radius: 14px;
    background: var(--menu); display: flex; flex-direction: column; gap: 12px; animation: pop .15s ease;
  }
  .row { display: flex; align-items: center; justify-content: space-between; }
  .row strong { font-size: 20px; font-variant-numeric: tabular-nums; }
  .step { width: 36px; height: 32px; padding: 0; font-size: 18px; justify-content: center; }
  .presets { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .presets .pill { justify-content: center; padding: 5px 0; font-size: 12px; }
  .presets .on { color: var(--accent-text); border-color: color-mix(in srgb, var(--mint) 50%, transparent); }
</style>
