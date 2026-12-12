use std::fs;
use std::path::{Path, PathBuf};
use tauri::Manager;

fn resolve_bandplans_root(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    if let Ok(res_dir) = app.path().resource_dir() {
        let primary = res_dir.join("resources").join("bandplans");
        if primary.exists() {
            return Ok(primary);
        }
        let legacy = res_dir.join("studio_config").join("bandplans");
        if legacy.exists() {
            return Ok(legacy);
        }
    }

    let dev_path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join("..")
        .join("studio_config")
        .join("bandplans");
    if dev_path.exists() {
        return Ok(dev_path);
    }

    app.path()
        .app_config_dir()
        .map(|d| d.join("bandplans"))
        .map_err(|e| format!("Failed to resolve bandplans directory: {e}"))
}

#[tauri::command]
fn list_bandplan_files(app: tauri::AppHandle) -> Result<Vec<String>, String> {
    let root = resolve_bandplans_root(&app)?;
    let mut files = Vec::new();
    for folder in ["regions", "themes"] {
        let dir = root.join(folder);
        if !dir.exists() {
            continue;
        }
        let entries = fs::read_dir(&dir).map_err(|e| format!("read_dir failed: {e}"))?;
        for entry in entries.flatten() {
            let path = entry.path();
            if path.extension().and_then(|s| s.to_str()) == Some("json") {
                if let Some(name) = path.file_name().and_then(|s| s.to_str()) {
                    files.push(format!("{folder}/{name}"));
                }
            }
        }
    }
    files.sort();
    Ok(files)
}

#[tauri::command]
fn read_bandplan_file(app: tauri::AppHandle, relative_path: String) -> Result<String, String> {
    if relative_path.contains("..") || (!relative_path.starts_with("regions/") && !relative_path.starts_with("themes/")) {
        return Err("Invalid bandplan relative path".to_string());
    }
    let root = resolve_bandplans_root(&app)?;
    let full = root.join(relative_path);
    fs::read_to_string(full).map_err(|e| format!("Failed to read bandplan: {e}"))
}

#[tauri::command]
fn save_bandplan_file(app: tauri::AppHandle, kind: String, filename: String, contents: String) -> Result<String, String> {
    if kind != "regions" && kind != "themes" {
        return Err("kind must be 'regions' or 'themes'".to_string());
    }
    if filename.contains('/') || filename.contains('\\') || filename.contains("..") || !filename.ends_with(".json") {
        return Err("Invalid filename".to_string());
    }

    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("Failed to resolve app config dir: {e}"))?;
    let target_dir = config_dir.join("bandplans").join(&kind);
    fs::create_dir_all(&target_dir).map_err(|e| format!("Failed to create dir: {e}"))?;
    let target_file = target_dir.join(&filename);
    fs::write(&target_file, contents).map_err(|e| format!("Failed to write file: {e}"))?;
    Ok(target_file.to_string_lossy().to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            list_bandplan_files,
            read_bandplan_file,
            save_bandplan_file
        ])
        .run(tauri::generate_context!())
        .expect("error while running SDRStudio Tauri application");
}
