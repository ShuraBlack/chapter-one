<script lang="ts" module>
  // Survives switching to the big player and back.
  const view = $state({ group: "", query: "", status: "" as "" | "new" | "started" | "finished" });
</script>

<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import { ask } from "@tauri-apps/plugin-dialog";
  import { library, player, groups, saveGroups, bookmarks, saveBookmarks, settings, saveSettings, bookProgress, bookStatus, setBookProgress, fmt, type Book } from "./player.svelte";
  import Cover from "./Cover.svelte";
  import Icon from "./Icon.svelte";
  import AddDialog from "./AddDialog.svelte";
  import { t } from "./i18n.svelte";

  let { onopen, onsettings }: { onopen: (b: Book) => void; onsettings: () => void } = $props();
  let adding = $state(false);
  let menu = $state<{ book: Book; x: number; y: number } | null>(null);
  let menuNewGroup = $state<string | null>(null);
  let newGroup = $state<string | null>(null); // name being typed in the group bar
  let renaming = $state<string | null>(null);

  // A deleted group must not leave the library filtered to nothing.
  const group = $derived(groups.list.find((g) => g.id === view.group));
  const recent = $derived(
    library.books.filter((b) => b.last_played && bookStatus(b) === "started").sort((a, b) => b.last_played! - a.last_played!).slice(0, 4),
  );
  const SORTERS: Record<typeof settings.sort, (a: Book, b: Book) => number> = {
    title: (a, b) => a.title.localeCompare(b.title, undefined, { numeric: true }),
    author: (a, b) => (a.author ?? "￿").localeCompare(b.author ?? "￿") || SORTERS.title(a, b),
    recent: (a, b) => (b.last_played ?? 0) - (a.last_played ?? 0) || b.added_at - a.added_at,
    added: (a, b) => b.added_at - a.added_at,
  };
  const shown = $derived.by(() => {
    const q = view.query.trim().toLowerCase();
    return library.books
      .filter((b) => !group || group.books.includes(b.id))
      .filter((b) => !view.status || bookStatus(b) === view.status)
      .filter((b) => !q || b.title.toLowerCase().includes(q) || b.author?.toLowerCase().includes(q))
      .sort(SORTERS[settings.sort]);
  });
  const showShelf = $derived(settings.showRecent && !group && !view.query && !view.status && recent.length > 0);

  function setView(v: typeof settings.libraryView) {
    settings.libraryView = v;
    saveSettings();
  }

  // Glare position follows the cursor; the spot sits a bit above it so the top edge catches the light.
  function glare(e: PointerEvent & { currentTarget: HTMLElement }) {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--gx", `${((e.clientX - r.left) / r.width) * 100}%`);
    e.currentTarget.style.setProperty("--gy", `${((e.clientY - r.top) / r.height) * 60 - 20}%`);
  }

  function createGroup(name: string, books: string[] = []) {
    name = name.trim();
    if (!name) return;
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    groups.list.push({ id, name, books });
    saveGroups();
    return id;
  }

  function renameGroup(id: string, name: string) {
    const g = groups.list.find((g) => g.id === id);
    if (g && name.trim()) {
      g.name = name.trim();
      saveGroups();
    }
    renaming = null;
  }

  async function deleteGroup(id: string) {
    const g = groups.list.find((g) => g.id === id);
    if (!g || !(await ask(t("library.deleteFolderAsk", { name: g.name }), { kind: "warning" }))) return;
    groups.list = groups.list.filter((x) => x.id !== id);
    view.group = "";
    saveGroups();
  }

  function toggleMember(groupId: string, bookId: string) {
    const g = groups.list.find((g) => g.id === groupId)!;
    g.books = g.books.includes(bookId) ? g.books.filter((x) => x !== bookId) : [...g.books, bookId];
    saveGroups();
  }

  async function remove(b: Book) {
    menu = null;
    if (!(await ask(t("library.removeAsk", { title: b.title }), { kind: "warning" }))) return;
    if (player.book?.id === b.id) player.unload();
    await invoke("remove_book", { id: b.id });
    library.books = library.books.filter((x) => x.id !== b.id);
    if (bookmarks.byBook[b.id]) {
      delete bookmarks.byBook[b.id];
      saveBookmarks();
    }
    if (groups.list.some((g) => g.books.includes(b.id))) {
      for (const g of groups.list) g.books = g.books.filter((x) => x !== b.id);
      saveGroups();
    }
  }

  function openMenu(e: MouseEvent, book: Book) {
    e.preventDefault();
    e.stopPropagation();
    menuNewGroup = null;
    // Keep the popover inside the window.
    menu = { book, x: Math.min(e.clientX, innerWidth - 240), y: Math.min(e.clientY, innerHeight - 320) };
  }

  const focus = (el: HTMLInputElement) => el.focus();
</script>

<svelte:window
  onpointerdown={(e) => menu && !(e.target as Element).closest(".menu") && (menu = null)}
  onkeydown={(e) => e.key === "Escape" && (menu = null)}
/>

<div class="library" onscroll={() => (menu = null)}>
  <header class="glass">
    <nav>
      <span class="tab">{t("library.title")}</span>
      <span class="count">{library.books.length}</span>
    </nav>
    <label class="search">
      <Icon name="search" size={16} />
      <input type="search" placeholder={t("library.search")} bind:value={view.query} />
    </label>
    <div class="actions">
      <select bind:value={view.status} title={t("status.filter")} aria-label={t("status.filter")}>
        <option value="">{t("status.all")}</option>
        <option value="new">{t("status.new")}</option>
        <option value="started">{t("status.started")}</option>
        <option value="finished">{t("status.finished")}</option>
      </select>
      <select bind:value={settings.sort} onchange={saveSettings} title={t("library.sort")} aria-label={t("library.sort")}>
        <option value="title">{t("library.sortTitle")}</option>
        <option value="author">{t("library.sortAuthor")}</option>
        <option value="recent">{t("library.sortRecent")}</option>
        <option value="added">{t("library.sortAdded")}</option>
      </select>
      <div class="toggle" role="group" aria-label={t("library.view")}>
        <button class:on={settings.libraryView === "grid"} onclick={() => setView("grid")} title={t("library.grid")} aria-label={t("library.grid")}><Icon name="grid" size={16} /></button>
        <button class:on={settings.libraryView === "list"} onclick={() => setView("list")} title={t("library.list")} aria-label={t("library.list")}><Icon name="list" size={16} /></button>
      </div>
      <button class="add" onclick={() => (adding = true)} title={t("library.add")} aria-label={t("library.add")}><Icon name="plus" size={20} /></button>
      <button class="icon-btn" onclick={onsettings} title={t("library.settings")} aria-label={t("library.settings")}><Icon name="settings" size={18} /></button>
    </div>
  </header>

  <div class="content" style="--tile:{settings.tileSize}px">
    {#if library.books.length === 0}
      <div class="empty glass">
        <img src="/logo.png" alt="" />
        <h2>{t("library.emptyTitle")}</h2>
        <p>{t("library.emptyText")}</p>
        <button class="pill" onclick={() => (adding = true)}><Icon name="plus" size={16} /> {t("library.add")}</button>
      </div>
    {:else}
      <div class="groups">
        <button class="chip" class:on={!group} onclick={() => (view.group = "")}>{t("library.all")} <span>{library.books.length}</span></button>
        {#each groups.list as g (g.id)}
          {#if renaming === g.id}
            <input class="chip input" use:focus value={g.name}
              onkeydown={(e) => { if (e.key === "Enter") renameGroup(g.id, e.currentTarget.value); if (e.key === "Escape") renaming = null; }}
              onblur={(e) => renameGroup(g.id, e.currentTarget.value)} />
          {:else}
            <button class="chip" class:on={group?.id === g.id} onclick={() => (view.group = g.id)} ondblclick={() => (renaming = g.id)}>
              <Icon name="folder" size={14} /> {g.name} <span>{g.books.filter((id) => library.books.some((b) => b.id === id)).length}</span>
            </button>
          {/if}
        {/each}
        {#if newGroup !== null}
          <input class="chip input" use:focus placeholder={t("library.folderName")} bind:value={newGroup}
            onkeydown={(e) => { if (e.key === "Enter") { const id = createGroup(newGroup!); if (id) view.group = id; newGroup = null; } if (e.key === "Escape") newGroup = null; }}
            onblur={() => (newGroup = null)} />
        {:else}
          <button class="chip ghost" onclick={() => (newGroup = "")}><Icon name="plus" size={14} /> {t("library.newFolder")}</button>
        {/if}
        {#if group}
          <span class="group-actions">
            <button class="icon-btn small" onclick={() => (renaming = group.id)} title={t("library.rename")} aria-label={t("library.rename")}><Icon name="edit" size={15} /></button>
            <button class="icon-btn small" onclick={() => deleteGroup(group.id)} title={t("library.deleteFolder")} aria-label={t("library.deleteFolder")}><Icon name="trash" size={15} /></button>
          </span>
        {/if}
      </div>

      {#if showShelf}
        <section>
          <h2>{t("library.continue")}</h2>
          <div class="shelf">
            {#each recent as b (b.id)}
              <div class="recent glass">
                <button class="recent-art" onclick={() => onopen(b)} title={b.title}><Cover book={b} label={false} /></button>
                <div class="recent-info">
                  <div class="title ellipsis">{b.title}</div>
                  <div class="sub ellipsis">{b.chapters[b.progress.chapter]?.title ?? ""}</div>
                  <div class="bar"><div style="width:{bookProgress(b) * 100}%"></div></div>
                  <div class="sub">{Math.round(bookProgress(b) * 100)} % · {fmt(b.duration_ms)}</div>
                </div>
                <button class="play-btn" onclick={() => player.load(b, true)} aria-label={t("library.playTitle", { title: b.title })}><Icon name="play" size={18} /></button>
              </div>
            {/each}
          </div>
        </section>
      {/if}

      <section>
        <h2>{group ? group.name : t("library.allBooks")} <span class="count">{shown.length}</span></h2>
        {#if shown.length === 0}
          <p class="none">{view.query ? t("library.noResults", { q: view.query }) : t("library.emptyFolder")}</p>
        {:else if settings.libraryView === "grid"}
          <div class="grid">
            {#each shown as b (b.id)}
              <div class="tile" oncontextmenu={(e) => openMenu(e, b)} role="listitem">
                <button class="art" onclick={() => onopen(b)} title={b.title} onpointermove={glare}>
                  <Cover book={b} />
                  {#if bookStatus(b) === "finished"}<span class="badge done"><Icon name="check" size={12} /> {t("status.finished")}</span>
                  {:else if bookStatus(b) === "new"}<span class="badge">{t("status.new")}</span>{/if}
                  <span class="play" role="presentation" onclick={(e) => { e.stopPropagation(); player.load(b, true); }}>
                    <Icon name="play" size={20} />
                  </span>
                </button>
                <button class="more icon-btn" onclick={(e) => openMenu(e, b)} title={t("library.more")} aria-label={t("library.moreFor", { title: b.title })}>
                  <Icon name="more" size={18} />
                </button>
                <div class="bar"><div style="width:{bookProgress(b) * 100}%"></div></div>
                <div class="title ellipsis">{b.title}</div>
                <div class="sub ellipsis">{b.author ?? t("common.unknown")} · {fmt(b.duration_ms)}</div>
              </div>
            {/each}
          </div>
        {:else}
          <div class="list">
            {#each shown as b (b.id)}
              <div class="line" class:playing={player.book?.id === b.id} oncontextmenu={(e) => openMenu(e, b)} role="listitem">
                <button class="open" onclick={() => onopen(b)}>
                  <span class="thumb"><Cover book={b} label={false} /></span>
                  <span class="name">
                    <span class="title ellipsis">{b.title}</span>
                    <span class="sub ellipsis">{b.author ?? t("common.unknown")}</span>
                  </span>
                  <span class="sub col">{t("library.chapterCount", { n: b.chapters.length })}</span>
                  <span class="progress col">
                    <span class="bar"><span style="width:{bookProgress(b) * 100}%"></span></span>
                    <span class="sub">{bookStatus(b) === "finished" ? t("status.finished") : `${Math.round(bookProgress(b) * 100)} %`}</span>
                  </span>
                  <span class="sub col time">{fmt(b.duration_ms)}</span>
                </button>
                <button class="play-btn small" onclick={() => player.load(b, true)} aria-label={t("library.playTitle", { title: b.title })}><Icon name="play" size={14} /></button>
                <button class="icon-btn" onclick={(e) => openMenu(e, b)} aria-label={t("library.moreFor", { title: b.title })}><Icon name="more" size={18} /></button>
              </div>
            {/each}
          </div>
        {/if}
      </section>
    {/if}
  </div>
</div>

{#if menu}
  {@const b = menu.book}
  <div class="menu glass" style="left:{menu.x}px; top:{menu.y}px" role="menu">
    <button role="menuitem" onclick={() => { menu = null; onopen(b); }}>{t("library.open")}</button>
    <button role="menuitem" onclick={() => { menu = null; player.load(b, true); }}><Icon name="play" size={14} /> {t("player.play")}</button>
    <button role="menuitem" onclick={() => { menu = null; setBookProgress(b, bookStatus(b) !== "finished"); }}>
      <Icon name="check" size={14} /> {bookStatus(b) === "finished" ? t("status.markNew") : t("status.markFinished")}
    </button>
    <div class="sep"></div>
    <div class="label">{t("library.folders")}</div>
    {#each groups.list as g (g.id)}
      <button role="menuitemcheckbox" aria-checked={g.books.includes(b.id)} onclick={() => toggleMember(g.id, b.id)}>
        <span class="check">{#if g.books.includes(b.id)}<Icon name="check" size={14} />{/if}</span>
        <span class="ellipsis">{g.name}</span>
      </button>
    {/each}
    {#if menuNewGroup !== null}
      <input class="input" use:focus placeholder={t("library.folderName")} bind:value={menuNewGroup}
        onkeydown={(e) => { if (e.key === "Enter") { createGroup(menuNewGroup!, [b.id]); menuNewGroup = null; } }} />
    {:else}
      <button role="menuitem" onclick={() => (menuNewGroup = "")}><span class="check"><Icon name="plus" size={14} /></span> {t("library.newFolderMenu")}</button>
    {/if}
    <div class="sep"></div>
    <button role="menuitem" class="danger" onclick={() => remove(b)}><Icon name="trash" size={14} /> {t("library.remove")}</button>
  </div>
{/if}

{#if adding}<AddDialog group={group?.id ?? null} onclose={() => (adding = false)} />{/if}

<style>
  /* Fade content out in the strip above the floating header. */
  .library { height: 100%; overflow-y: auto; mask-image: linear-gradient(to bottom, transparent 0, #000 4px); }
  /* Floating glass bar; content scrolls underneath and shows through blurred. */
  header {
    position: sticky; top: 4px; z-index: 5; margin: 4px 16px 0; height: 60px; padding: 0 12px 0 14px;
    display: flex; align-items: center; gap: 20px; border-radius: 16px; background: var(--glass-strong);
  }
  nav { display: flex; align-items: center; gap: 8px; }
  .tab { font-weight: 600; padding: 6px 12px; border-radius: 999px; background: var(--glass-hover); }
  .count { color: var(--muted); font-size: 12px; font-weight: 500; letter-spacing: 0; text-transform: none; }
  .search {
    flex: 1; max-width: 360px; display: flex; align-items: center; gap: 8px; padding: 0 12px; height: 36px;
    border-radius: 999px; background: var(--inset); color: var(--muted); transition: box-shadow .15s;
  }
  .search:focus-within { box-shadow: 0 0 0 1px color-mix(in srgb, var(--mint) 50%, transparent); color: var(--text); }
  .search input { flex: 1; min-width: 0; font: inherit; font-size: 13px; color: var(--text); background: none; border: 0; outline: none; }
  .actions { margin-left: auto; display: flex; gap: 8px; align-items: center; }
  /* Own chevron: the native arrow sits too close to the rounded pill edge. */
  .actions select {
    appearance: none; border-radius: 999px; padding: 7px 34px 7px 14px;
    background: var(--inset) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2393a0b8' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E") no-repeat right 14px center;
  }
  .actions select option { background: var(--surface); }
  .toggle { display: flex; padding: 3px; border-radius: 999px; background: var(--inset); }
  .toggle button { width: 32px; height: 28px; border-radius: 999px; color: var(--muted); transition: background .15s, color .15s; }
  .toggle button.on { background: var(--glass-hover); color: var(--text); }
  .add {
    width: 36px; height: 36px; border-radius: 50%; color: var(--on-accent); background: var(--mint);
    box-shadow: 0 0 16px var(--mint-a); transition: transform .15s, background .15s;
  }
  .add:hover { transform: scale(1.08); background: var(--mint-2); }

  .content { padding: 8px 32px 130px; }
  h2 { font-size: 12px; text-transform: uppercase; letter-spacing: 1.6px; color: var(--muted); font-weight: 600; margin: 26px 0 14px; }

  .groups { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 16px; }
  .chip {
    gap: 6px; height: 32px; padding: 0 14px; border-radius: 999px; font-size: 13px; color: var(--muted);
    background: var(--glass); transition: background .15s, color .15s;
  }
  .chip:hover { background: var(--glass-hover); color: var(--text); }
  .chip.on { background: color-mix(in srgb, var(--mint) 16%, transparent); color: var(--accent-text); }
  .chip span { font-size: 11px; opacity: .7; }
  .chip.ghost { background: none; border: 1px dashed var(--glass-border); }
  input.chip { width: 180px; color: var(--text); border-radius: 999px; }
  .group-actions { display: flex; margin-left: 2px; }
  .icon-btn.small { width: 30px; height: 30px; }

  .shelf { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 16px; }
  .recent { display: flex; align-items: center; gap: 14px; padding: 10px 16px 10px 10px; border-radius: 14px; min-width: 0; transition: background .2s, transform .2s; }
  .recent:hover { background: var(--glass-hover); transform: translateY(-2px); }
  .recent-art { width: 84px; height: 84px; flex: none; padding: 0; border-radius: 8px; overflow: hidden; box-shadow: 0 6px 18px var(--shadow-c); }
  .recent-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 5px; }
  .recent .play-btn { flex: none; width: 40px; height: 40px; }

  .none { color: var(--muted); font-size: 14px; }

  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(var(--tile), 1fr)); gap: 26px 20px; }
  .tile { position: relative; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
  .art {
    position: relative; display: block; width: 100%; aspect-ratio: 1; padding: 0; overflow: hidden;
    border-radius: 12px; background: var(--glass);
    box-shadow: 0 8px 22px var(--shadow-c); transition: transform .25s ease, box-shadow .25s ease;
  }
  .art::after {
    /* faint glare spot that follows the cursor and fades out towards the bottom */
    content: ""; position: absolute; inset: 0; pointer-events: none; border-radius: inherit;
    background: radial-gradient(circle at var(--gx, 30%) var(--gy, 0%), rgba(255, 255, 255, 0.16), transparent 55%);
    mask-image: linear-gradient(to bottom, #000 0%, transparent 70%);
    opacity: 0; transition: opacity .25s ease;
  }
  .tile:hover .art {
    transform: translateY(-5px) scale(1.03);
    box-shadow: 0 18px 36px var(--shadow-c), 0 0 0 1px color-mix(in srgb, var(--mint) 50%, transparent), 0 0 28px color-mix(in srgb, var(--mint) 25%, transparent);
  }
  .tile:hover .art::after { opacity: 1; }
  .play {
    position: absolute; right: 10px; bottom: 10px; width: 42px; height: 42px; border-radius: 50%;
    display: grid; place-items: center; color: var(--on-accent); background: linear-gradient(145deg, var(--mint-2), var(--mint));
    box-shadow: 0 0 20px color-mix(in srgb, var(--mint) 50%, transparent); opacity: 0; transform: translateY(6px); transition: opacity .2s, transform .2s;
  }
  .tile:hover .play { opacity: 1; transform: none; }
  .more {
    position: absolute; top: 8px; right: 8px; width: 30px; height: 30px; z-index: 1; color: #fff;
    background: rgba(10, 14, 24, 0.55); backdrop-filter: blur(10px); opacity: 0; transition: opacity .2s;
  }
  .tile:hover .more { opacity: 1; }
  .tile .bar { height: 3px; margin-top: 4px; }
  .title { font-size: 14px; font-weight: 600; }
  .sub { font-size: 12px; color: var(--muted); }

  .list { display: flex; flex-direction: column; gap: 4px; }
  .line { display: flex; align-items: center; gap: 8px; padding: 6px 10px 6px 6px; border-radius: 12px; transition: background .15s; }
  .line:hover { background: var(--glass); }
  .line.playing .title { color: var(--accent-text); }
  .open { flex: 1; min-width: 0; justify-content: flex-start; gap: 14px; text-align: left; }
  .thumb { width: 52px; height: 52px; flex: none; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 12px var(--shadow-c); }
  .name { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
  .col { flex: none; }
  .progress { width: 150px; display: flex; align-items: center; gap: 10px; }
  .progress .bar { flex: 1; display: block; }
  .progress .bar span { display: block; height: 100%; background: linear-gradient(90deg, var(--navy), var(--mint)); }
  .progress .sub { width: 34px; text-align: right; }
  .time { width: 64px; text-align: right; font-variant-numeric: tabular-nums; }
  .play-btn.small { width: 34px; height: 34px; flex: none; }

  .badge {
    position: absolute; top: 8px; left: 8px; z-index: 1; display: flex; align-items: center; gap: 4px;
    padding: 3px 8px; border-radius: 10px; font-size: 11px; font-weight: 700; color: #fff;
    background: rgba(0, 0, 0, .55); backdrop-filter: blur(6px);
  }
  .badge.done { color: var(--mint); }
  .menu {
    position: fixed; z-index: 40; width: 230px; padding: 6px; border-radius: 14px; background: var(--menu);
    display: flex; flex-direction: column; animation: pop .15s ease;
  }
  .menu button { justify-content: flex-start; gap: 8px; padding: 8px 10px; border-radius: 8px; font-size: 13px; text-align: left; }
  .menu button:hover { background: var(--glass-hover); }
  .menu .check { width: 14px; display: inline-flex; color: var(--accent-text); flex: none; }
  .menu .label { padding: 4px 10px; font-size: 11px; text-transform: uppercase; letter-spacing: 1.4px; color: var(--muted); }
  .menu .sep { height: 1px; margin: 4px 6px; background: var(--glass-border); }
  .menu .input { margin: 2px 4px; }
  .menu .danger { color: var(--danger); }

  .empty { max-width: 460px; margin: 14vh auto 0; padding: 36px; border-radius: 20px; text-align: center; color: var(--muted); }
  .empty img { width: 96px; mix-blend-mode: var(--logo-blend); }
  .empty h2 { font-size: 20px; color: var(--text); text-transform: none; letter-spacing: 0; margin: 8px 0; }
</style>
