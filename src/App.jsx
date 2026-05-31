import { useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import JarvisOrb from "./components/JarvisOrb";
import ChatLog from "./components/ChatLog";
import StatusBar from "./components/StatusBar";

export default function App() {
  const [orbState, setOrbState] = useState("idle"); // idle | listening | thinking | speaking
  const [status, setStatus] = useState("Standby");
  const [messages, setMessages] = useState([]);
  const [isActive, setIsActive] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Listen to events from Rust backend
    const unlisten = [];

    listen("orb-state", (e) => setOrbState(e.payload)).then(u => unlisten.push(u));
    listen("status", (e) => setStatus(e.payload)).then(u => unlisten.push(u));
    listen("error", (e) => {
      setError(e.payload);
      setTimeout(() => setError(null), 4000);
    }).then(u => unlisten.push(u));

    listen("user-message", (e) => {
      setMessages(prev => [...prev, { role: "user", content: e.payload, id: Date.now() }]);
    }).then(u => unlisten.push(u));

    listen("assistant-message", (e) => {
      setMessages(prev => [...prev, { role: "assistant", content: e.payload, id: Date.now() + 1 }]);
    }).then(u => unlisten.push(u));

    return () => unlisten.forEach(u => u());
  }, []);

  const handleMicClick = async () => {
    if (isActive) {
      await invoke("stop");
      setIsActive(false);
    } else {
      setIsActive(true);
      try {
        await invoke("start_listening");
      } catch (e) {
        setError(e.toString());
      }
      setIsActive(false);
    }
  };

  const handleClear = async () => {
    await invoke("clear_history");
    setMessages([]);
  };

  return (
    <div style={{
      display: "flex",
      flexDirection: "column",
      height: "100vh",
      background: "#03050f",
      fontFamily: "'Courier New', monospace",
      overflow: "hidden",
      position: "relative",
    }}>
      {/* Grid bg */}
      <div style={{
        position: "absolute", inset: 0,
        backgroundImage: `
          linear-gradient(rgba(30,80,180,0.04) 1px, transparent 1px),
          linear-gradient(90deg, rgba(30,80,180,0.04) 1px, transparent 1px)
        `,
        backgroundSize: "40px 40px",
        pointerEvents: "none",
      }} />

      {/* Top bar */}
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "12px 20px",
        borderBottom: "1px solid rgba(60,120,255,0.1)",
        position: "relative",
        zIndex: 1,
      }}>
        <div>
          <div style={{ fontSize: 9, letterSpacing: "0.35em", color: "rgba(80,140,255,0.4)" }}>
            NEURAL INTERFACE v2.1
          </div>
          <div style={{
            fontSize: 18,
            fontWeight: 700,
            letterSpacing: "0.2em",
            color: "#c8deff",
            textShadow: "0 0 20px rgba(80,140,255,0.4)",
          }}>J.A.R.V.I.S</div>
        </div>

        <button
          onClick={handleClear}
          style={{
            background: "transparent",
            border: "1px solid rgba(60,120,255,0.2)",
            color: "rgba(80,120,200,0.5)",
            fontSize: 9,
            letterSpacing: "0.2em",
            padding: "5px 12px",
            cursor: "pointer",
            fontFamily: "'Courier New', monospace",
            borderRadius: 2,
          }}
        >
          CLEAR
        </button>
      </div>

      {/* Main layout */}
      <div style={{
        display: "flex",
        flex: 1,
        overflow: "hidden",
        position: "relative",
        zIndex: 1,
      }}>
        {/* Left — Orb */}
        <div style={{
          width: 320,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          borderRight: "1px solid rgba(60,120,255,0.08)",
          padding: "20px 0",
          flexShrink: 0,
        }}>
          <JarvisOrb state={orbState} />

          {/* Mic button */}
          <button
            onClick={handleMicClick}
            style={{
              marginTop: 24,
              width: 56,
              height: 56,
              borderRadius: "50%",
              background: isActive
                ? "rgba(255,60,60,0.15)"
                : "rgba(60,120,255,0.1)",
              border: `1px solid ${isActive ? "rgba(255,80,80,0.5)" : "rgba(60,120,255,0.4)"}`,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 22,
              transition: "all 0.2s",
              boxShadow: isActive ? "0 0 20px rgba(255,60,60,0.2)" : "0 0 20px rgba(60,120,255,0.1)",
            }}
          >
            {isActive ? "⏹" : "🎤"}
          </button>

          <div style={{
            marginTop: 10,
            fontSize: 9,
            letterSpacing: "0.25em",
            color: isActive ? "rgba(255,100,100,0.6)" : "rgba(60,120,255,0.4)",
            transition: "color 0.3s",
          }}>
            {isActive ? "STOP" : "SPEAK"}
          </div>
        </div>

        {/* Right — Chat log */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <ChatLog messages={messages} />
        </div>
      </div>

      {/* Bottom status bar */}
      <StatusBar status={status} orbState={orbState} error={error} />

      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(60,120,255,0.2); border-radius: 2px; }
      `}</style>
    </div>
  );
}
