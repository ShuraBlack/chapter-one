use lofty::prelude::*;
use serde::{Deserialize, Serialize};
use std::cmp::Ordering;
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

pub const AUDIO_EXT: &[&str] = &["mp3", "m4a", "m4b", "aac", "flac", "ogg", "oga", "opus"];
const IMAGE_EXT: &[&str] = &["jpg", "jpeg", "png", "webp"];

#[derive(Serialize, Deserialize, Clone)]
pub struct Book {
    pub id: String,
    pub title: String,
    pub author: Option<String>,
    pub path: PathBuf,
    pub cover: Option<PathBuf>,
    pub duration_ms: u64,
    pub chapters: Vec<Chapter>,
    pub progress: Progress,
    pub added_at: u64,
    pub last_played: Option<u64>,
}

#[derive(Serialize, Deserialize, Clone)]
pub struct Chapter {
    pub title: String,
    pub file: PathBuf,
    /// Offset inside `file`; non-zero only for chapters embedded in one file.
    pub start_ms: u64,
    pub duration_ms: u64,
}

#[derive(Serialize, Deserialize, Clone, Default)]
pub struct Progress {
    pub chapter: usize,
    pub position_ms: u64,
}

pub fn now_secs() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs()
}

/// Builds a book from a folder of chapter files or a single file with embedded chapters.
pub fn scan(path: &Path, covers_dir: &Path) -> Result<Book, String> {
    let mut files = if path.is_dir() { audio_files(path) } else { vec![path.to_path_buf()] };
    files.sort_by(|a, b| natural_cmp(&a.to_string_lossy(), &b.to_string_lossy()));

    // Unreadable files are skipped so one broken file doesn't block the whole book.
    let infos: Vec<(PathBuf, lofty::file::TaggedFile)> =
        files.into_iter().filter_map(|f| lofty::read_from_path(&f).ok().map(|t| (f, t))).collect();
    let (first_file, first) = infos.first().ok_or("NO_AUDIO")?;
    let tag = first.primary_tag().or_else(|| first.first_tag());

    let chapters = if infos.len() == 1 {
        embedded_chapters(first_file, first.properties().duration().as_millis() as u64)
    } else {
        infos
            .iter()
            .map(|(f, t)| Chapter {
                title: t
                    .primary_tag()
                    .and_then(|t| t.title().map(|s| s.into_owned()))
                    .unwrap_or_else(|| stem(f)),
                file: f.clone(),
                start_ms: 0,
                duration_ms: t.properties().duration().as_millis() as u64,
            })
            .collect()
    };

    let id = format!("{:x}", SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_nanos());
    let dir = if path.is_dir() { path } else { path.parent().unwrap_or(path) };
    Ok(Book {
        title: tag
            .and_then(|t| t.album().or_else(|| if path.is_dir() { None } else { t.title() }))
            .map(|s| s.into_owned())
            .unwrap_or_else(|| stem(path)),
        author: tag.and_then(|t| t.artist().map(|s| s.into_owned())),
        cover: folder_image(dir).or_else(|| cache_embedded_cover(first, covers_dir, &id)),
        duration_ms: chapters.iter().map(|c| c.duration_ms).sum(),
        chapters,
        path: path.to_path_buf(),
        progress: Progress::default(),
        added_at: now_secs(),
        last_played: None,
        id,
    })
}

pub fn audio_files(dir: &Path) -> Vec<PathBuf> {
    let mut out = Vec::new();
    for entry in fs::read_dir(dir).into_iter().flatten().flatten() {
        let p = entry.path();
        if p.is_dir() {
            out.extend(audio_files(&p)); // CD1/CD2 style subfolders
        } else if has_ext(&p, AUDIO_EXT) {
            out.push(p);
        }
    }
    out
}

fn embedded_chapters(file: &Path, total_ms: u64) -> Vec<Chapter> {
    let ext = file.extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default();
    let marks: Vec<(u64, String)> = match ext.as_str() {
        "m4b" | "m4a" | "aac" => mp4ameta::Tag::read_from_path(file)
            .map(|t| t.chapters().iter().map(|c| (c.start.as_millis() as u64, c.title.clone())).collect())
            .unwrap_or_default(),
        "mp3" => id3::Tag::read_from_path(file)
            .map(|t| {
                let mut v: Vec<_> = t
                    .chapters()
                    .map(|c| {
                        let title = c.frames.iter().find(|f| f.id() == "TIT2").and_then(|f| f.content().text());
                        (c.start_time as u64, title.unwrap_or(&c.element_id).to_string())
                    })
                    .collect();
                v.sort_by_key(|m| m.0);
                v
            })
            .unwrap_or_default(),
        _ => Vec::new(),
    };
    let marks = if marks.is_empty() { vec![(0, stem(file))] } else { marks };
    spans(&marks, total_ms)
        .into_iter()
        .map(|(title, start_ms, duration_ms)| Chapter { title, file: file.to_path_buf(), start_ms, duration_ms })
        .collect()
}

/// Turns chapter start marks into (title, start, duration); each chapter runs until the next one.
fn spans(marks: &[(u64, String)], total_ms: u64) -> Vec<(String, u64, u64)> {
    marks
        .iter()
        .enumerate()
        .map(|(i, (start, title))| {
            let end = marks.get(i + 1).map_or(total_ms, |m| m.0).max(*start);
            (title.clone(), *start, end - start)
        })
        .collect()
}

fn folder_image(dir: &Path) -> Option<PathBuf> {
    let images: Vec<PathBuf> =
        fs::read_dir(dir).ok()?.flatten().map(|e| e.path()).filter(|p| has_ext(p, IMAGE_EXT)).collect();
    let preferred = images.iter().find(|p| matches!(stem(p).to_lowercase().as_str(), "cover" | "folder" | "front"));
    preferred.or(images.first()).cloned()
}

fn cache_embedded_cover(file: &lofty::file::TaggedFile, covers_dir: &Path, id: &str) -> Option<PathBuf> {
    let pic = file.tags().iter().flat_map(|t| t.pictures()).next()?;
    let ext = pic.mime_type().and_then(|m| m.ext()).unwrap_or("jpg");
    let out = covers_dir.join(format!("{id}.{ext}"));
    fs::write(&out, pic.data()).ok()?;
    Some(out)
}

pub fn has_ext(p: &Path, exts: &[&str]) -> bool {
    p.extension().is_some_and(|e| exts.contains(&e.to_string_lossy().to_lowercase().as_str()))
}

fn stem(p: &Path) -> String {
    p.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default()
}

/// Case-insensitive compare where digit runs compare numerically ("2" < "10").
pub fn natural_cmp(a: &str, b: &str) -> Ordering {
    let (mut a, mut b) = (a.chars().peekable(), b.chars().peekable());
    loop {
        let ord = match (a.peek().copied(), b.peek().copied()) {
            (None, None) => return Ordering::Equal,
            (None, _) => return Ordering::Less,
            (_, None) => return Ordering::Greater,
            (Some(x), Some(y)) if x.is_ascii_digit() && y.is_ascii_digit() => {
                let num = |it: &mut std::iter::Peekable<std::str::Chars>| {
                    let mut s = String::new();
                    while let Some(c) = it.next_if(|c| c.is_ascii_digit()) {
                        s.push(c);
                    }
                    s.parse::<u128>().unwrap_or(u128::MAX)
                };
                num(&mut a).cmp(&num(&mut b))
            }
            (Some(x), Some(y)) => {
                a.next();
                b.next();
                x.to_lowercase().cmp(y.to_lowercase())
            }
        };
        if ord != Ordering::Equal {
            return ord;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn natural_sort() {
        let mut v = vec!["Kapitel 10.mp3", "kapitel 2.mp3", "Kapitel 1.mp3", "CD2/01.mp3", "CD1/10.mp3"];
        v.sort_by(|a, b| natural_cmp(a, b));
        assert_eq!(v, ["CD1/10.mp3", "CD2/01.mp3", "Kapitel 1.mp3", "kapitel 2.mp3", "Kapitel 10.mp3"]);
    }

    #[test]
    fn chapter_spans() {
        let marks = vec![(0, "A".into()), (1000, "B".into()), (5000, "C".into())];
        assert_eq!(
            spans(&marks, 9000),
            vec![("A".into(), 0, 1000), ("B".into(), 1000, 4000), ("C".into(), 5000, 4000)]
        );
    }

    /// Runs only when CHAPTERONE_TEST_BOOKS points to a folder of real audio samples.
    #[test]
    fn scan_real_files() {
        let Ok(dir) = std::env::var("CHAPTERONE_TEST_BOOKS") else { return };
        let covers = std::env::temp_dir();
        for entry in fs::read_dir(&dir).unwrap().flatten() {
            let p = entry.path();
            if !p.is_dir() && !has_ext(&p, AUDIO_EXT) {
                continue;
            }
            let b = scan(&p, &covers).unwrap();
            let ch: Vec<_> = b.chapters.iter().map(|c| format!("{}@{}+{}", c.title, c.start_ms, c.duration_ms)).collect();
            println!("{} | {:?} | {}ms | cover={:?} | {:?}", b.title, b.author, b.duration_ms, b.cover.is_some(), ch);
            assert!(b.duration_ms > 0 && !b.chapters.is_empty());
        }
    }
}
