<script lang="ts">
  import { t } from "./i18n.svelte";
  import { onMount } from "svelte";
  import { getCurrentWindow } from "@tauri-apps/api/window";
  import Icon from "./Icon.svelte";

  const win = getCurrentWindow();
  let maximized = $state(false);

  onMount(() => {
    const sync = async () => (maximized = await win.isMaximized());
    sync();
    const unlisten = win.onResized(sync);
    return () => unlisten.then((f) => f());
  });
</script>

<!-- Own window chrome: the whole bar drags the window, double-click maximizes. -->
<div class="titlebar" data-tauri-drag-region>
  <div class="brand" data-tauri-drag-region>
    <img src="/logo.png" alt="" data-tauri-drag-region />
    <span data-tauri-drag-region>Chapter<b>One</b></span>
  </div>
  <div class="buttons">
    <button onclick={() => win.minimize()} aria-label={t("window.minimize")}><Icon name="min" size={14} /></button>
    <button onclick={() => win.toggleMaximize()} aria-label={maximized ? t("window.restore") : t("window.maximize")}>
      <Icon name={maximized ? "restore" : "max"} size={13} />
    </button>
    <button class="close" onclick={() => win.close()} aria-label={t("common.close")}><Icon name="close" size={14} /></button>
  </div>
</div>

<style>
  .titlebar { height: 36px; flex: none; display: flex; align-items: center; justify-content: space-between; padding-left: 14px; }
  .brand { display: flex; align-items: center; gap: 7px; font-size: 13px; font-weight: 700; letter-spacing: .2px; color: var(--text); }
  .brand img { width: 22px; height: 22px; mix-blend-mode: var(--logo-blend); }
  .brand b { color: var(--accent-text); text-shadow: 0 0 12px var(--mint-a); }
  .buttons { display: flex; height: 100%; }
  .buttons button { width: 46px; height: 100%; color: var(--muted); transition: background .15s, color .15s; }
  .buttons button:hover { background: var(--glass-hover); color: var(--text); }
  .buttons .close:hover { background: #e81123; color: #fff; }
</style>
