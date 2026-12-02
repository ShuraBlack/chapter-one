<script lang="ts">
  import { t } from "./i18n.svelte";
  import { player, settings } from "./player.svelte";
  import Icon from "./Icon.svelte";

  let beforeMute = 1;
  function toggleMute() {
    if (settings.volume > 0) beforeMute = settings.volume;
    player.setVolume(settings.volume > 0 ? 0 : beforeMute || 1);
  }
</script>

<div class="volume">
  <button class="icon-btn" onclick={toggleMute} aria-label={settings.volume > 0 ? t("player.mute") : t("player.unmute")}>
    <Icon name={settings.volume > 0 ? "volume" : "mute"} size={18} />
  </button>
  <!-- Live while dragging, persisted on release. -->
  <input type="range" min="0" max="1" step="0.01" value={settings.volume} aria-label={t("player.volume")}
    style="--v:{settings.volume * 100}%"
    oninput={(e) => player.setVolume(+e.currentTarget.value, false)}
    onchange={(e) => player.setVolume(+e.currentTarget.value)} />
</div>

<style>
  .volume { display: flex; align-items: center; gap: 4px; }
  input { width: 96px; }
</style>
