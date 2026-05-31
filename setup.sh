#!/bin/bash
set -e

echo ""
echo "╔══════════════════════════════════════╗"
echo "║     JARVIS Setup — Linux / Tauri     ║"
echo "╚══════════════════════════════════════╝"
echo ""

# ── 1. Rust ──────────────────────────────────────────────────────────────────
if ! command -v rustc &> /dev/null; then
  echo "► Installing Rust..."
  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
  source "$HOME/.cargo/env"
else
  echo "✓ Rust $(rustc --version)"
fi

# ── 2. System deps ────────────────────────────────────────────────────────────
echo "► Installing system dependencies..."
sudo apt update -qq
sudo apt install -y \
  libwebkit2gtk-4.1-dev \
  libssl-dev \
  libayatana-appindicator3-dev \
  librsvg2-dev \
  libclang-dev \
  pkg-config \
  build-essential \
  espeak-ng \
  pulseaudio-utils \
  curl wget

# ── 3. Ollama ─────────────────────────────────────────────────────────────────
if ! command -v ollama &> /dev/null; then
  echo "► Installing Ollama..."
  curl -fsSL https://ollama.com/install.sh | sh
else
  echo "✓ Ollama found"
fi

# Pull model
echo "► Pulling qwen2.5-coder:7b (this takes a few mins on first run)..."
ollama pull qwen2.5-coder:7b

# ── 4. Whisper model ──────────────────────────────────────────────────────────
MODELS_DIR="$HOME/.jarvis/models"
mkdir -p "$MODELS_DIR"

WHISPER_MODEL="$MODELS_DIR/ggml-base.en.bin"
if [ ! -f "$WHISPER_MODEL" ]; then
  echo "► Downloading Whisper base.en model (~150MB)..."
  wget -q --show-progress \
    "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin" \
    -O "$WHISPER_MODEL"
else
  echo "✓ Whisper model found"
fi

# ── 5. Optional: Piper TTS (much better voice) ───────────────────────────────
TTS_DIR="$HOME/.jarvis/tts"
mkdir -p "$TTS_DIR"

echo ""
echo "► Piper TTS gives a much better voice than espeak."
read -p "  Download Piper TTS? (~60MB) [y/N] " -n 1 -r
echo ""
if [[ $REPLY =~ ^[Yy]$ ]]; then
  PIPER_URL="https://github.com/rhasspy/piper/releases/download/2023.11.14-2/piper_linux_x86_64.tar.gz"
  MODEL_URL="https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_US/lessac/medium/en_US-lessac-medium.onnx"
  CONFIG_URL="https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_US/lessac/medium/en_US-lessac-medium.onnx.json"

  wget -q --show-progress "$PIPER_URL" -O /tmp/piper.tar.gz
  tar -xf /tmp/piper.tar.gz -C /tmp/
  sudo cp /tmp/piper/piper /usr/local/bin/piper
  sudo chmod +x /usr/local/bin/piper

  wget -q --show-progress "$MODEL_URL" -O "$TTS_DIR/en_US-lessac-medium.onnx"
  wget -q --show-progress "$CONFIG_URL" -O "$TTS_DIR/en_US-lessac-medium.onnx.json"
  echo "✓ Piper TTS installed"
fi

# ── 6. Node deps ──────────────────────────────────────────────────────────────
echo ""
echo "► Installing Node dependencies..."
cd "$(dirname "$0")"
npm install

# ── Done ──────────────────────────────────────────────────────────────────────
echo ""
echo "╔══════════════════════════════════════╗"
echo "║           Setup complete!            ║"
echo "╚══════════════════════════════════════╝"
echo ""
echo "  To run Jarvis:"
echo "  $ npm run tauri dev"
echo ""
echo "  To build a standalone app:"
echo "  $ npm run tauri build"
echo ""
