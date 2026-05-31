use anyhow::Result;
use std::process::Command;
use std::time::Duration;

pub async fn record_until_silence() -> Result<String> {
    let path = std::env::temp_dir().join("jarvis_input.wav");
    let path_str = path.to_string_lossy().to_string();

    tokio::task::spawn_blocking(move || {
        // arecord writes proper WAV headers even when killed
        let mut child = Command::new("arecord")
            .args([
                "-f", "S16_LE", "-r", "16000", "-c", "1", "-d",
                "8", // record for exactly 8 seconds then stop itself
                &path_str,
            ])
            .spawn()
            .map_err(|e| anyhow::anyhow!("arecord failed: {}", e))?;

        child.wait().ok();

        let size = std::fs::metadata(&path_str).map(|m| m.len()).unwrap_or(0);
        eprintln!(">>> DEBUG: WAV file size: {} bytes", size);

        Ok(path_str)
    })
    .await?
}
