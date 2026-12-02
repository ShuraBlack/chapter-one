<script lang="ts">
  import { player, coverUrl, settings } from "./player.svelte";
  const cover = $derived(player.book && settings.ambientCover ? coverUrl(player.book) : null);
</script>

<!-- Colourful, heavily blurred layer the glass panels sit on. -->
<div class="ambient" class:still={!settings.ambientMotion} aria-hidden="true">
  <div class="blob navy"></div>
  <div class="blob mint"></div>
  {#if cover}<div class="cover" style="background-image:url('{cover}')"></div>{/if}
  <div class="grain"></div>
</div>

<style>
  .ambient { position: fixed; inset: 0; z-index: -1; overflow: hidden; background: var(--bg); }
  .blob { position: absolute; width: 60vmax; height: 60vmax; border-radius: 50%; filter: blur(90px); opacity: .55; }
  .navy { background: var(--navy); left: -18vmax; top: -22vmax; animation: drift 38s ease-in-out infinite alternate; }
  .mint { background: color-mix(in srgb, var(--mint) 55%, var(--bg)); right: -24vmax; bottom: -30vmax; opacity: .35; animation: drift 46s ease-in-out infinite alternate-reverse; }
  .cover {
    position: absolute; inset: -10%; background-size: cover; background-position: center;
    filter: blur(80px) saturate(1.6); opacity: .28; transition: background-image .6s;
  }
  .grain { position: absolute; inset: 0; background: radial-gradient(ellipse at center, transparent 40%, color-mix(in srgb, var(--bg) 70%, transparent)); }
  :global([data-theme="light"]) .blob { opacity: .3; }
  @keyframes drift { to { transform: translate(8vmax, 6vmax) scale(1.1); } }
  .still .blob { animation: none; }
  @media (prefers-reduced-motion: reduce) { .blob { animation: none; } }
</style>
