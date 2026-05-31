use anyhow::Result;
use std::process::Command;

#[derive(Debug)]
pub enum Action {
    OpenApp(String),
    OpenUrl(String),
    RunCommand(String),
    TypeText(String),
    Screenshot,
    VolumeUp,
    VolumeDown,
    VolumeMute,
}

pub fn parse_command(text: &str) -> Option<Action> {
    let t = text.to_lowercase();

    if t.contains("open") {
        if t.contains("browser") || t.contains("chrome") || t.contains("firefox") {
            return Some(Action::OpenApp("firefox".into()));
        }
        if t.contains("terminal") || t.contains("console") {
            return Some(Action::OpenApp("gnome-terminal".into()));
        }
        if t.contains("vs code") || t.contains("vscode") || t.contains("code editor") {
            return Some(Action::OpenApp("code".into()));
        }
        if t.contains("file manager") || t.contains("files") {
            return Some(Action::OpenApp("nautilus".into()));
        }
        if t.contains("spotify") {
            return Some(Action::OpenApp("spotify".into()));
        }
    }

    if (t.contains("open") || t.contains("go to")) && t.contains("claude") {
        return Some(Action::OpenUrl("https://claude.ai".into()));
    }

    if t.contains("volume up") || t.contains("turn it up") {
        return Some(Action::VolumeUp);
    }
    if t.contains("volume down") || t.contains("turn it down") {
        return Some(Action::VolumeDown);
    }
    if t.contains("mute") {
        return Some(Action::VolumeMute);
    }
    if t.contains("screenshot") {
        return Some(Action::Screenshot);
    }
    if t.starts_with("run ") || t.starts_with("execute ") {
        let cmd = text
            .trim_start_matches("run ")
            .trim_start_matches("execute ")
            .trim()
            .to_string();
        if !cmd.is_empty() {
            return Some(Action::RunCommand(cmd));
        }
    }
    if t.starts_with("type ") {
        let txt = text.trim_start_matches("type ").trim().to_string();
        if !txt.is_empty() {
            return Some(Action::TypeText(txt));
        }
    }

    None
}

pub async fn execute(action: Action) -> Result<String> {
    match action {
        Action::OpenApp(app) => {
            Command::new(&app).spawn().map_err(|_| {
                anyhow::anyhow!("Couldn't find {}. Is it installed?", app)
            })?;
            Ok(format!("Opening {}.", app))
        }

        Action::OpenUrl(url) => {
            Command::new("xdg-open").arg(&url).spawn()?;
            Ok(format!("Opening {} in your browser.", url))
        }

        Action::RunCommand(cmd) => {
            let output = Command::new("sh").arg("-c").arg(&cmd).output()?;
            let stdout = String::from_utf8_lossy(&output.stdout);
            let stderr = String::from_utf8_lossy(&output.stderr);
            if output.status.success() {
                if stdout.trim().is_empty() {
                    Ok("Command ran successfully.".into())
                } else {
                    Ok(format!("Done. Output: {}", stdout.trim()))
                }
            } else {
                Ok(format!("Command failed: {}", stderr.trim()))
            }
        }

        Action::TypeText(text) => {
            Command::new("xdotool").args(["type", &text]).status()?;
            Ok(format!("Typed: {}", text))
        }

        Action::Screenshot => {
            let path = format!(
                "{}/screenshot_{}.png",
                dirs::picture_dir()
                    .unwrap_or_else(|| std::path::PathBuf::from("~"))
                    .to_string_lossy(),
                chrono::Local::now().format("%Y%m%d_%H%M%S")
            );
            Command::new("gnome-screenshot")
                .args(["-f", &path])
                .status()
                .or_else(|_| Command::new("scrot").arg(&path).status())?;
            Ok("Screenshot saved.".into())
        }

        Action::VolumeUp => {
            Command::new("pactl")
                .args(["set-sink-volume", "@DEFAULT_SINK@", "+10%"])
                .status()?;
            Ok("Volume up.".into())
        }

        Action::VolumeDown => {
            Command::new("pactl")
                .args(["set-sink-volume", "@DEFAULT_SINK@", "-10%"])
                .status()?;
            Ok("Volume down.".into())
        }

        Action::VolumeMute => {
            Command::new("pactl")
                .args(["set-sink-mute", "@DEFAULT_SINK@", "toggle"])
                .status()?;
            Ok("Toggled mute.".into())
        }
    }
}
