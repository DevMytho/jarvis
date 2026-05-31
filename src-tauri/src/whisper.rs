use anyhow::Result;
use whisper_rs::{FullParams, SamplingStrategy, WhisperContext, WhisperContextParameters};

fn model_path() -> String {
    let home = dirs::home_dir().expect("No home dir");
    home.join(".jarvis/models/ggml-base.en.bin")
        .to_string_lossy()
        .to_string()
}

pub async fn transcribe(wav_path: &str) -> Result<String> {
    let wav_path = wav_path.to_string();

    tokio::task::spawn_blocking(move || {
        eprintln!(">>> DEBUG: Loading whisper context");
        let ctx =
            WhisperContext::new_with_params(&model_path(), WhisperContextParameters::default())
                .map_err(|e| anyhow::anyhow!("Whisper load failed: {:?}", e))?;

        eprintln!(">>> DEBUG: Reading wav file");
        let mut reader = hound::WavReader::open(&wav_path)?;
        let spec = reader.spec();
        eprintln!(">>> DEBUG: WAV spec: {:?}", spec);

        let samples: Vec<f32> = match spec.sample_format {
            hound::SampleFormat::Float => {
                reader.samples::<f32>().map(|s| s.unwrap_or(0.0)).collect()
            }
            hound::SampleFormat::Int => reader
                .samples::<i16>()
                .map(|s| s.unwrap_or(0) as f32 / 32768.0)
                .collect(),
        };

        eprintln!(">>> DEBUG: Got {} samples", samples.len());

        let mut state = ctx
            .create_state()
            .map_err(|e| anyhow::anyhow!("State error: {:?}", e))?;

        let mut params = FullParams::new(SamplingStrategy::Greedy { best_of: 1 });
        params.set_language(Some("en"));
        params.set_print_progress(false);
        params.set_print_realtime(false);
        params.set_print_timestamps(false);
        params.set_suppress_blank(true);
        params.set_no_context(true);

        eprintln!(">>> DEBUG: Running whisper inference");
        state
            .full(params, &samples)
            .map_err(|e| anyhow::anyhow!("Inference error: {:?}", e))?;

        let num_segments = state
            .full_n_segments()
            .map_err(|e| anyhow::anyhow!("{:?}", e))?;

        eprintln!(">>> DEBUG: Got {} segments", num_segments);

        let mut result = String::new();
        for i in 0..num_segments {
            if let Ok(seg) = state.full_get_segment_text(i) {
                result.push_str(&seg);
                result.push(' ');
            }
        }

        let result = result
            .replace("[BLANK_AUDIO]", "")
            .replace("[ Blank audio ]", "")
            .replace("[Music]", "")
            .replace("(wind blowing)", "")
            .replace("(music)", "")
            .replace("[ Silence ]", "")
            .trim()
            .to_string();
        eprintln!(">>> DEBUG: Transcript result: '{}'", result.trim());
        Ok(result.trim().to_string())
    })
    .await?
}
