//! App 圖示：讀 `.app` 裡的 `.icns`，挑一張夠大的最小圖，轉成 PNG data URL。
//! 只讀檔，不寫檔、不執行外部程式。

use std::fs::File;
use std::io::BufReader;
use std::path::{Path, PathBuf};

use base64::Engine;
use icns::{IconFamily, IconType};

/// 卡片圖示 36 px × 2（Retina）≈ 72 → 挑「寬度 ≥ 64 的最小一張」。
pub const TARGET_PX: u32 = 64;

/// `.icns` 超過這個大小就不讀（正常 App 圖示 < 2 MB）。
pub const MAX_ICNS_BYTES: u64 = 8 * 1024 * 1024;

/// 讀 `<bundle>/Contents/Info.plist` 的 `CFBundleIconFile`，回傳
/// `<bundle>/Contents/Resources/<名稱>.icns`（名稱沒有副檔名就補 `.icns`）。
/// 名稱是空的、含 `/` 或 `..`、或檔案不存在 → None。
pub fn icon_file_path(bundle_root: &Path) -> Option<PathBuf> {
    let plist = plist::Value::from_file(bundle_root.join("Contents/Info.plist")).ok()?;
    let name = plist
        .as_dictionary()?
        .get("CFBundleIconFile")?
        .as_string()?
        .trim();
    if name.is_empty() || name.contains('/') || name.contains("..") {
        return None;
    }
    let file = if name.ends_with(".icns") {
        name.to_string()
    } else {
        format!("{name}.icns")
    };
    let path = bundle_root.join("Contents/Resources").join(file);
    path.is_file().then_some(path)
}

/// 從可用的圖示類型挑一個：寬度 ≥ TARGET_PX 的最小一張；都比較小就挑最大的。
pub fn pick_icon_type(available: &[IconType]) -> Option<IconType> {
    let big_enough = available
        .iter()
        .filter(|t| t.pixel_width() >= TARGET_PX)
        .min_by_key(|t| t.pixel_width());
    big_enough
        .or_else(|| available.iter().max_by_key(|t| t.pixel_width()))
        .copied()
}

/// 讀 `.icns` → 挑一張 → 編成 PNG bytes。任何錯誤都回傳 None，不 panic。
pub fn icns_to_png(path: &Path) -> Option<Vec<u8>> {
    if std::fs::metadata(path).ok()?.len() > MAX_ICNS_BYTES {
        return None;
    }
    let family = IconFamily::read(BufReader::new(File::open(path).ok()?)).ok()?;
    let icon_type = pick_icon_type(&family.available_icons())?;
    let image = family.get_icon_with_type(icon_type).ok()?;
    let mut png = Vec::new();
    image.write_png(&mut png).ok()?;
    Some(png)
}

/// `data:image/png;base64,...`
pub fn png_data_url(png: &[u8]) -> String {
    format!(
        "data:image/png;base64,{}",
        base64::engine::general_purpose::STANDARD.encode(png)
    )
}

/// bundle 路徑 → 圖示 data URL；拿不到回傳 None。
pub fn session_icon(bundle_root: &Path) -> Option<String> {
    let path = icon_file_path(bundle_root)?;
    icns_to_png(&path).map(|png| png_data_url(&png))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn picks_smallest_at_least_target() {
        let types = [
            IconType::RGBA32_16x16,
            IconType::RGBA32_128x128,
            IconType::RGBA32_32x32_2x,
            IconType::RGBA32_512x512,
        ];
        // 32x32@2x = 64 px，剛好夠
        assert_eq!(pick_icon_type(&types), Some(IconType::RGBA32_32x32_2x));
    }

    #[test]
    fn falls_back_to_largest_when_all_small() {
        let types = [IconType::RGBA32_16x16, IconType::RGB24_48x48];
        assert_eq!(pick_icon_type(&types), Some(IconType::RGB24_48x48));
        assert_eq!(pick_icon_type(&[]), None);
    }

    #[test]
    fn data_url_prefix() {
        assert_eq!(png_data_url(&[1, 2, 3]), "data:image/png;base64,AQID");
    }

    #[test]
    fn missing_bundle_is_none() {
        assert_eq!(session_icon(Path::new("/nonexistent/Nope.app")), None);
    }

    #[test]
    fn rejects_icon_name_with_slash() {
        let dir = std::env::temp_dir().join(format!("tungcat-icon-{}", std::process::id()));
        let contents = dir.join("Evil.app/Contents");
        std::fs::create_dir_all(contents.join("Resources")).unwrap();
        let plist = r#"<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict><key>CFBundleIconFile</key><string>../../../x</string></dict></plist>"#;
        std::fs::write(contents.join("Info.plist"), plist).unwrap();
        assert_eq!(icon_file_path(&dir.join("Evil.app")), None);
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn reads_a_real_system_icon() {
        // Calculator 一定存在於 macOS 13+
        let url = session_icon(Path::new("/System/Applications/Calculator.app"))
            .expect("Calculator icon");
        assert!(url.starts_with("data:image/png;base64,iVBORw0KGgo"));
    }
}
