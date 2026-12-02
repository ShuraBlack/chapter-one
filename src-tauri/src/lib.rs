mod library;
mod watch;

use library::Book;
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::sync::mpsc::{channel, Receiver, Sender};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, State};
use watch::WatchConfig;

struct Store {
    books: Mutex<Vec<Book>>,
    /// Last book scanned by the add dialog, reused when the user confirms it.
    pending: Mutex<Option<Book>>,
    file: PathBuf,
    covers: PathBuf,
    watch: Mutex<WatchConfig>,
    /// Wakes the watcher thread early (folders changed, "scan now").
    wake: Sender<()>,
}

impl Store {
    fn load(dir: PathBuf, wake: Sender<()>) -> Self {
        let file = dir.join("library.json");
        let books = match fs::read(&file) {
            Ok(bytes) => serde_json::from_slice(&bytes).unwrap_or_else(|_| {
                // Keep the unreadable file instead of overwriting it on the next save.
                let _ = fs::copy(&file, dir.join("library.json.bak"));
                Vec::new()
            }),
            Err(_) => Vec::new(),
        };
        let watch = fs::read(dir.join("watch.json")).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default();
        Store {
            books: Mutex::new(books),
            pending: Mutex::new(None),
            file,
            covers: dir.join("covers"),
            watch: Mutex::new(watch),
            wake,
        }
    }

    fn save(&self, books: &[Book]) -> Result<(), String> {
        write_json(&self.file, books)
    }

    fn save_watch(&self, cfg: &WatchConfig) -> Result<(), String> {
        write_json(&self.file.with_file_name("watch.json"), cfg)
    }

    fn languages_dir(&self) -> PathBuf {
        self.file.with_file_name("languages")
    }

    /// Frontend-owned JSON documents; only known names so the webview can't pick arbitrary paths.
    fn doc_file(&self, name: &str) -> Result<PathBuf, String> {
        match name {
            "settings" | "groups" | "bookmarks" | "stats" => Ok(self.file.with_file_name(format!("{name}.json"))),
            _ => Err(format!("unknown document: {name}")),
        }
    }

    /// Removes cached covers no book refers to anymore (e.g. from cancelled add dialogs).
    fn sweep_covers(&self) {
        let books = self.books.lock().unwrap();
        for entry in fs::read_dir(&self.covers).into_iter().flatten().flatten() {
            let p = entry.path();
            if !books.iter().any(|b| b.cover.as_ref() == Some(&p)) {
                let _ = fs::remove_file(p);
            }
        }
    }
}

/// Write to a temp file and rename, so a crash mid-write never corrupts the file.
fn write_json(path: &PathBuf, value: &(impl serde::Serialize + ?Sized)) -> Result<(), String> {
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, serde_json::to_vec_pretty(value).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    fs::rename(&tmp, path).map_err(|e| e.to_string())
}

/// Settings and groups are owned by the frontend; Rust only persists the JSON as-is.
#[tauri::command]
fn load_doc(store: State<Store>, name: String) -> Result<serde_json::Value, String> {
    Ok(fs::read(store.doc_file(&name)?).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or(serde_json::Value::Null))
}

#[tauri::command]
fn save_doc(store: State<Store>, name: String, value: serde_json::Value) -> Result<(), String> {
    write_json(&store.doc_file(&name)?, &value)
}

/// The webview may only load audio/covers from folders that are actually in the library.
fn allow_asset(app: &AppHandle, book: &Book) {
    let scope = app.asset_protocol_scope();
    let _ = if book.path.is_dir() { scope.allow_directory(&book.path, true) } else { scope.allow_file(&book.path) };
    if let Some(cover) = &book.cover {
        let _ = scope.allow_file(cover);
    }
}

#[tauri::command]
fn list_books(store: State<Store>) -> Vec<Book> {
    store.books.lock().unwrap().clone()
}

/// Scans without adding, so the add dialog can show what was found.
#[tauri::command]
async fn preview_book(app: AppHandle, store: State<'_, Store>, path: PathBuf) -> Result<Book, String> {
    let book = library::scan(&path, &store.covers)?;
    if let Some(cover) = &book.cover {
        let _ = app.asset_protocol_scope().allow_file(cover);
    }
    *store.pending.lock().unwrap() = Some(book.clone());
    Ok(book)
}

#[tauri::command]
async fn add_book(app: AppHandle, store: State<'_, Store>, path: PathBuf) -> Result<Book, String> {
    if let Some(b) = store.books.lock().unwrap().iter().find(|b| b.path == path) {
        return Ok(b.clone());
    }
    let pending = store.pending.lock().unwrap().take().filter(|b| b.path == path);
    let book = match pending {
        Some(b) => b,
        None => library::scan(&path, &store.covers)?,
    };
    allow_asset(&app, &book);
    let mut books = store.books.lock().unwrap();
    books.push(book.clone());
    store.save(&books)?;
    Ok(book)
}

#[tauri::command]
fn remove_book(store: State<Store>, id: String) -> Result<(), String> {
    let mut books = store.books.lock().unwrap();
    if let Some(i) = books.iter().position(|b| b.id == id) {
        let book = books.remove(i);
        // Removing a book that came from a watched folder must not bring it back on the next scan.
        let mut cfg = store.watch.lock().unwrap();
        if cfg.folders.iter().any(|f| book.path.starts_with(f)) {
            cfg.ignored.push(book.path.clone());
            store.save_watch(&cfg)?;
        }
        // Only delete covers we extracted ourselves, never files from the user's folders.
        if let Some(c) = book.cover.filter(|c| c.starts_with(&store.covers)) {
            let _ = fs::remove_file(c);
        }
    }
    store.save(&books)
}

#[tauri::command]
fn save_progress(store: State<Store>, id: String, chapter: usize, position_ms: u64) -> Result<(), String> {
    let mut books = store.books.lock().unwrap();
    let Some(book) = books.iter_mut().find(|b| b.id == id) else { return Ok(()) };
    book.progress = library::Progress { chapter, position_ms };
    book.last_played = Some(library::now_secs());
    store.save(&books)
}

#[tauri::command]
fn get_watch_folders(store: State<Store>) -> Vec<PathBuf> {
    store.watch.lock().unwrap().folders.clone()
}

#[tauri::command]
fn set_watch_folders(store: State<Store>, folders: Vec<PathBuf>) -> Result<(), String> {
    let mut cfg = store.watch.lock().unwrap();
    cfg.folders = folders.into_iter().filter(|f| f.is_dir()).collect();
    let folders = cfg.folders.clone();
    cfg.ignored.retain(|p| folders.iter().any(|f| p.starts_with(f)));
    store.save_watch(&cfg)?;
    let _ = store.wake.send(());
    Ok(())
}

#[tauri::command]
fn rescan(store: State<Store>) {
    let _ = store.wake.send(());
}

/// Polls watched folders. A new book is only added once its file count and size are unchanged
/// between two polls, so folders that are still being copied aren't imported half-done.
fn watch_loop(app: AppHandle, wake: Receiver<()>) {
    let mut pending: HashMap<PathBuf, (usize, u64)> = HashMap::new();
    let mut failed: HashMap<PathBuf, (usize, u64)> = HashMap::new();
    loop {
        let store = app.state::<Store>();
        let (folders, known) = {
            // Same lock order as remove_book (books, then watch) to avoid a deadlock.
            let books = store.books.lock().unwrap();
            let cfg = store.watch.lock().unwrap();
            (cfg.folders.clone(), books.iter().map(|b| b.path.clone()).chain(cfg.ignored.iter().cloned()).collect::<Vec<_>>())
        };
        let mut next = HashMap::new();
        for root in &folders {
            let mut found = Vec::new();
            watch::candidates(root, 3, &mut found);
            for p in found.into_iter().filter(|p| !known.iter().any(|k| p.starts_with(k))) {
                let sig = watch::signature(&p);
                if sig.0 == 0 || failed.get(&p) == Some(&sig) {
                    continue;
                }
                if pending.get(&p) != Some(&sig) {
                    next.insert(p, sig);
                    continue;
                }
                match library::scan(&p, &store.covers) {
                    Ok(book) => {
                        let mut books = store.books.lock().unwrap();
                        if books.iter().any(|b| b.path == book.path) {
                            continue; // added manually in the meantime
                        }
                        allow_asset(&app, &book);
                        books.push(book.clone());
                        let _ = store.save(&books);
                        let _ = app.emit("book-added", &book);
                    }
                    Err(_) => {
                        failed.insert(p, sig); // retried once its files change
                    }
                }
            }
        }
        pending = next;
        // Check again soon while something is waiting to settle.
        let _ = wake.recv_timeout(Duration::from_secs(if pending.is_empty() { 20 } else { 3 }));
    }
}

/// Extra languages are `languages/<code>.json` files: `{ "name": "Francais", "strings": { "key": "text" } }`.
#[tauri::command]
fn list_languages(store: State<Store>) -> serde_json::Map<String, serde_json::Value> {
    let mut out = serde_json::Map::new();
    for entry in fs::read_dir(store.languages_dir()).into_iter().flatten().flatten() {
        let p = entry.path();
        let code = p.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default();
        if code.starts_with('_') || !p.extension().is_some_and(|e| e == "json") {
            continue;
        }
        let Some(lang) = fs::read(&p).ok().and_then(|b| serde_json::from_slice::<serde_json::Value>(&b).ok()) else { continue };
        // User-supplied file: keep only string values so a bad entry cannot break the UI.
        let strings: serde_json::Map<_, _> = lang["strings"]
            .as_object()
            .map(|o| o.iter().filter(|(_, v)| v.is_string()).map(|(k, v)| (k.clone(), v.clone())).collect())
            .unwrap_or_default();
        let name = lang["name"].as_str().unwrap_or(&code).to_string();
        out.insert(code, serde_json::json!({ "name": name, "strings": strings }));
    }
    out
}

/// Creates the languages folder with a template of all texts and shows it in the file manager.
#[tauri::command]
fn open_languages_folder(store: State<Store>, template: serde_json::Value) -> Result<(), String> {
    let dir = store.languages_dir();
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    write_json(&dir.join("_template.json"), &template)?;
    let opener = if cfg!(windows) { "explorer" } else if cfg!(target_os = "macos") { "open" } else { "xdg-open" };
    std::process::Command::new(opener).arg(&dir).spawn().map_err(|e| e.to_string())?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            let (wake, woken) = channel();
            let store = Store::load(dir, wake);
            fs::create_dir_all(&store.covers)?;
            store.sweep_covers();
            for book in store.books.lock().unwrap().iter() {
                allow_asset(app.handle(), book);
            }
            app.manage(store);
            let handle = app.handle().clone();
            std::thread::spawn(move || watch_loop(handle, woken));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![list_books, add_book, remove_book, save_progress, preview_book, load_doc, save_doc,
            get_watch_folders, set_watch_folders, rescan, list_languages, open_languages_folder])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
