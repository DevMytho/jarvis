use anyhow::Result;
use serde::{Deserialize, Serialize};

const OLLAMA_URL: &str = "http://localhost:11434/api/chat";
const MODEL: &str = "qwen2.5-coder:7b"; // Change to your pulled model

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Message {
    pub role: String,
    pub content: String,
}

#[derive(Serialize)]
struct ChatRequest {
    model: String,
    messages: Vec<Message>,
    stream: bool,
    options: ChatOptions,
}

#[derive(Serialize)]
struct ChatOptions {
    temperature: f32,
    num_predict: i32,
}

#[derive(Deserialize)]
struct ChatResponse {
    message: Message,
}

pub async fn chat(messages: Vec<Message>) -> Result<String> {
    let client = reqwest::Client::new();

    let req = ChatRequest {
        model: MODEL.into(),
        messages,
        stream: false,
        options: ChatOptions {
            temperature: 0.8,
            num_predict: 512, // keep responses concise for voice
        },
    };

    let res = client
        .post(OLLAMA_URL)
        .json(&req)
        .timeout(std::time::Duration::from_secs(300))
        .send()
        .await?;

    if !res.status().is_success() {
        let status = res.status();
        let body = res.text().await.unwrap_or_default();
        return Err(anyhow::anyhow!("Ollama error {}: {}", status, body));
    }

    let chat_res: ChatResponse = res.json().await?;
    Ok(chat_res.message.content)
}
