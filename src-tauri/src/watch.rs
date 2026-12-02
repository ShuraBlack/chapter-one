//! Watched folders: new audiobooks dropped into them are added automatically.

use crate::library::{audio_files, has_ext, AUDIO_EXT};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Serialize, Deserialize, Default, Clone)]
pub struct WatchConfig {
    pub folders: Vec<PathBuf>,
    /// Books the user removed; never re-added from a watched folder.
    #[serde(default)]
    pub ignored: Vec<PathBuf>,
}

/// Audiobooks below a watched folder: single audio files, and folders that directly contain audio files.
/// Folders without audio (e.g. `Author/Book/…`) are searched deeper, up to `depth` levels.
// shortcut: a book split into CD1/CD2 subfolders without audio at its top becomes one book per CD, upgrade if users have that layout
pub fn candidates(dir: &Path, depth: u8, out: &mut Vec<PathBuf>) {
    for entry in fs::read_dir(dir).into_iter().flatten().flatten() {
        let p = entry.path();
        if p.is_dir() {
            let direct_audio = fs::read_dir(&p).into_iter().flatten().flatten().any(|e| has_ext(&e.path(), AUDIO_EXT));
            if direct_audio {
                out.push(p);
            } else if depth > 0 {
                candidates(&p, depth - 1, out);
            }
        } else if has_ext(&p, AUDIO_EXT) {
            out.push(p);
        }
    }
}

/// File count and total size; changes while a book is still being copied in.
pub fn signature(p: &Path) -> (usize, u64) {
    let files = if p.is_dir() { audio_files(p) } else { vec![p.to_path_buf()] };
    (files.len(), files.iter().filter_map(|f| fs::metadata(f).ok()).map(|m| m.len()).sum())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_books_in_watched_folder() {
        let root = std::env::temp_dir().join(format!("chapterone-watch-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        for f in ["BookA/01.mp3", "BookA/02.mp3", "Author/BookB/01.m4b", "single.m4b", "notes.txt", "Empty/readme.txt"] {
            let p = root.join(f);
            fs::create_dir_all(p.parent().unwrap()).unwrap();
            fs::write(p, b"x").unwrap();
        }
        let mut found = Vec::new();
        candidates(&root, 3, &mut found);
        let mut names: Vec<_> = found.iter().map(|p| p.strip_prefix(&root).unwrap().to_string_lossy().replace('\\', "/")).collect();
        names.sort();
        assert_eq!(names, ["Author/BookB", "BookA", "single.m4b"]);
        assert_eq!(signature(&root.join("BookA")), (2, 2));
        fs::remove_dir_all(&root).unwrap();
    }
}
