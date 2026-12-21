//! The page's saved data, in a file. On Windows the exam runs in another process with its own browser
//! storage, so this file is what both share. It holds the page's `quicktest.*` localStorage entries.

use std::collections::BTreeMap;
use std::fs::{self, File};
use std::io::Write;
use std::path::Path;

type Entries = BTreeMap<String, String>;

/// Replaces the file in one step, so a crash or power cut leaves the old one or the new one.
pub fn write(path: &Path, json: &str) -> Result<(), String> {
    let text = |e: std::io::Error| format!("Couldn't save the test: {e}");
    serde_json::from_str::<Entries>(json).map_err(|e| format!("Couldn't save the test: {e}"))?;
    if let Some(folder) = path.parent() {
        fs::create_dir_all(folder).map_err(text)?;
    }
    let next = path.with_extension("tmp");
    let mut file = File::create(&next).map_err(text)?;
    file.write_all(json.as_bytes()).map_err(text)?;
    file.sync_all().map_err(text)?;
    drop(file);
    fs::rename(&next, path).map_err(text)
}

/// Runs before the page's own code: hands it the saved entries. See src/lib/savedState.ts.
pub fn page_script(path: &Path, moved: bool, exam_off: bool) -> String {
    let mut entries: Option<Entries> =
        fs::read_to_string(path).ok().and_then(|json| serde_json::from_str(&json).ok());
    if exam_off && let Some(entries) = &mut entries {
        entries.insert("quicktest.examMode".into(), "off".into());
    }
    let handed = serde_json::json!({ "entries": entries, "moved": moved });
    format!("window.__QUICKTEST__ = {handed};")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_the_last_good_save() {
        let folder = std::env::temp_dir().join(format!("quicktest-saved-{}", std::process::id()));
        let path = folder.join("state.json");
        assert!(page_script(&path, false, false).contains(r#""entries":null"#));
        write(&path, r#"{"quicktest.student":"A01","quicktest.examMode":"on"}"#).unwrap();
        assert!(write(&path, "not json").is_err());
        let script = page_script(&path, true, false);
        assert!(script.contains(r#""quicktest.student":"A01""#) && script.contains(r#""moved":true"#));
        assert!(page_script(&path, true, true).contains(r#""quicktest.examMode":"off""#));
        write(&path, "{}").unwrap(); // replaces an existing file
        fs::remove_dir_all(folder).unwrap();
    }
}
