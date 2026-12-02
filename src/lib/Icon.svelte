<script lang="ts">
  // Minimal stroke icons (24x24 viewBox) so no icon dependency is needed.
  const paths = {
    play: "M8 5.6v12.8a1 1 0 0 0 1.5.86l10.4-6.4a1 1 0 0 0 0-1.72L9.5 4.74A1 1 0 0 0 8 5.6z",
    pause: "M7.5 5h2a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM14.5 5h2a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z",
    volume: "M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13",
    mute: "M11 5 6 9H3v6h3l5 4zM22 9l-6 6M16 9l6 6",
    min: "M5 12h14",
    max: "M5 5h14v14H5z",
    restore: "M8 8h11v11H8zM5 16V5h11",
    prev: "M6 5v14M19 5 9 12l10 7z",
    next: "M18 5v14M5 5l10 7-10 7z",
    back: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5",
    fwd: "M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5",
    shrink: "M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7",
    grow: "M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7",
    folder: "M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
    file: "M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6",
    close: "M6 6l12 12M18 6 6 18",
    down: "M6 9l6 6 6-6",
    left: "M15 6l-6 6 6 6",
    plus: "M12 5v14M5 12h14",
    search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5",
    grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
    list: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
    more: "M5 12h.01M12 12h.01M19 12h.01",
    edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
    trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
    check: "M5 12l5 5L20 7",
    moon: "M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z",
    bookmark: "M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4z",
    settings: "M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6",
  };
  let { name, size = 20 }: { name: keyof typeof paths; size?: number } = $props();
  const filled = $derived(name === "play" || name === "pause");
</script>

<svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"
  fill={filled ? "currentColor" : "none"} stroke={filled ? "none" : "currentColor"} stroke-width="2"
  stroke-linecap="round" stroke-linejoin="round"><path d={paths[name]} /></svg>
