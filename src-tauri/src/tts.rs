use anyhow::Result;
use std::process::Command;

pub async fn speak(text: &str) -> Result<()> {
    let text = clean_for_tts(text);
    tokio::task::spawn_blocking(move || {
        eprintln!(">>> TTS speaking: '{}'", &text[..50.min(text.len())]);

        let model = dirs::home_dir()
            .map(|h| h.join(".jarvis/tts/en_US-lessac-medium.onnx"))
            .filter(|p| p.exists());

        if let Some(model_path) = model {
            let cmd = format!(
                r#"echo '{}' | ESPEAK_DATA_PATH=/tmp/piper/espeak-ng-data piper --model {} --output_raw | aplay -r 22050 -f S16_LE -t raw -"#,
                text.replace('\'', " "),
                model_path.to_string_lossy()
            );
            let status = Command::new("sh").arg("-c").arg(&cmd).status();
            if status.map(|s| s.success()).unwrap_or(false) {
                eprintln!(">>> TTS done via Piper");
                return Ok(());
            }
            eprintln!(">>> Piper failed, falling back to espeak");
        }

        // Fallback to espeak
        Command::new("espeak-ng")
            .args(["-v", "en-us", "-s", "150", "-p", "35", &text])
            .status()
            .map_err(|e| anyhow::anyhow!("espeak-ng failed: {}", e))?;

        eprintln!(">>> TTS done via espeak");
        Ok(())
    }).await?
}

fn clean_for_tts(text: &str) -> String {
    let mut out = text.to_string();
    while let (Some(s), Some(e)) = (out.find("```"), out.rfind("```")) {
        if s != e {
            out = format!("{} (code block) {}", &out[..s], &out[e + 3..]);
        } else {
            break;
        }
    }
    out.replace("**", "")
        .replace("__", "")
        .replace("##", "")
        .replace("# ", "")
        .replace('`', "")
        .replace("->", "to")
        .replace("=>", "to")
        .replace("  ", " ")
        .trim()
        .to_string()
}
