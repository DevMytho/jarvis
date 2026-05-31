use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter};

mod automator;
mod mic;
mod ollama;
mod tts;
mod whisper;

// ── Shared app state ──────────────────────────────────────────────────────────
pub struct JarvisState {
    pub is_listening: bool,
    pub is_speaking: bool,
    pub conversation: Vec<ollama::Message>,
}

impl Default for JarvisState {
    fn default() -> Self {
        Self {
            is_listening: false,
            is_speaking: false,
            conversation: vec![ollama::Message {
                role: "system".into(),
                content: include_str!("system_prompt.txt").into(),
            }],
        }
    }
}

pub type SharedState = Arc<Mutex<JarvisState>>;

// ── Tauri commands (called from React) ───────────────────────────────────────

/// Start listening — mic → Whisper → Ollama → TTS
#[tauri::command]
async fn start_listening(
    app: AppHandle,
    state: tauri::State<'_, SharedState>,
) -> Result<(), String> {
    {
        let mut s = state.lock().unwrap();
        if s.is_listening || s.is_speaking {
            return Ok(());
        }
        s.is_listening = true;
    }

    // Tell frontend: orb goes dark / listening mode
    app.emit("orb-state", "listening").ok();
    app.emit("status", "Listening...").ok();

    let state_clone = state.inner().clone();
    let app_clone = app.clone();

    tokio::spawn(async move {
        match run_listen_cycle(app_clone.clone(), state_clone.clone()).await {
            Ok(_) => {}
            Err(e) => {
                app_clone.emit("error", e.to_string()).ok();
                app_clone.emit("orb-state", "idle").ok();
                app_clone.emit("status", "Error — try again").ok();
            }
        }
        let mut s = state_clone.lock().unwrap();
        s.is_listening = false;
        s.is_speaking = false;
    });

    Ok(())
}

/// Stop everything and go idle
#[tauri::command]
async fn stop(app: AppHandle, state: tauri::State<'_, SharedState>) -> Result<(), String> {
    let mut s = state.lock().unwrap();
    s.is_listening = false;
    s.is_speaking = false;
    drop(s);
    app.emit("orb-state", "idle").ok();
    app.emit("status", "Standby").ok();
    Ok(())
}

/// Clear conversation history
#[tauri::command]
fn clear_history(state: tauri::State<'_, SharedState>) -> Result<(), String> {
    let mut s = state.lock().unwrap();
    s.conversation = vec![ollama::Message {
        role: "system".into(),
        content: include_str!("system_prompt.txt").into(),
    }];
    Ok(())
}

// ── Core listen → think → speak cycle ────────────────────────────────────────

async fn run_listen_cycle(app: AppHandle, state: SharedState) -> anyhow::Result<()> {
    // 1. Record
    app.emit("status", "Recording...").ok();
    app.emit("orb-state", "listening").ok();
    let audio_path = mic::record_until_silence().await?;

    // 2. Transcribe
    app.emit("status", "Transcribing...").ok();
    let transcript = whisper::transcribe(&audio_path).await?;
    eprintln!(">>> Transcript: '{}'", transcript);

    let transcript = transcript
        .replace("[BLANK_AUDIO]", "")
        .replace("(wind blowing)", "")
        .trim()
        .to_string();

    if transcript.is_empty() {
        app.emit("orb-state", "idle").ok();
        app.emit("status", "Standby").ok();
        return Ok(());
    }

    app.emit("user-message", &transcript).ok();

    // 3. Check automation commands
    if let Some(action) = automator::parse_command(&transcript) {
        app.emit("orb-state", "speaking").ok();
        app.emit("status", "Executing...").ok();
        let result = automator::execute(action).await?;
        app.emit("assistant-message", &result).ok();
        tts::speak(&result).await?;
        app.emit("orb-state", "idle").ok();
        app.emit("status", "Standby").ok();
        return Ok(());
    }

    // 4. Send to Ollama
    app.emit("orb-state", "thinking").ok();
    app.emit("status", "Thinking...").ok();

    {
        let mut s = state.lock().unwrap();
        s.conversation.push(ollama::Message {
            role: "user".into(),
            content: transcript.clone(),
        });
    }

    let messages = {
        let s = state.lock().unwrap();
        s.conversation.clone()
    };

    let response = ollama::chat(messages).await?;
    eprintln!(">>> Jarvis: '{}'", &response);

    {
        let mut s = state.lock().unwrap();
        s.conversation.push(ollama::Message {
            role: "assistant".into(),
            content: response.clone(),
        });
    }

    // 5. Speak
    app.emit("orb-state", "speaking").ok();
    app.emit("status", "Speaking...").ok();
    app.emit("assistant-message", &response).ok();
    tts::speak(&response).await?;

    app.emit("orb-state", "idle").ok();
    app.emit("status", "Standby").ok();

    Ok(())
}
// ── App entry ─────────────────────────────────────────────────────────────────

pub fn run() {
    let state: SharedState = Arc::new(Mutex::new(JarvisState::default()));

    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .manage(state)
        .invoke_handler(tauri::generate_handler![
            start_listening,
            stop,
            clear_history,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Jarvis");
}
