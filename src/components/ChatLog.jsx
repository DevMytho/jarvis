import { useEffect, useRef } from "react";

export default function ChatLog({ messages }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (messages.length === 0) {
    return (
      <div style={{
        flex: 1,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "column",
        gap: 8,
        opacity: 0.25,
      }}>
        <div style={{ fontSize: 28 }}>◈</div>
        <div style={{
          fontSize: 9,
          letterSpacing: "0.3em",
          color: "rgba(60,120,255,0.8)",
        }}>
          AWAITING INPUT
        </div>
      </div>
    );
  }

  return (
    <div style={{
      flex: 1,
      overflowY: "auto",
      padding: "16px 20px",
      display: "flex",
      flexDirection: "column",
      gap: 14,
    }}>
      {messages.map((msg) => (
        <div
          key={msg.id}
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: msg.role === "user" ? "flex-end" : "flex-start",
          }}
        >
          <div style={{
            fontSize: 8,
            letterSpacing: "0.25em",
            color: msg.role === "user"
              ? "rgba(80,160,255,0.4)"
              : "rgba(100,200,100,0.4)",
            marginBottom: 4,
          }}>
            {msg.role === "user" ? "YOU" : "JARVIS"}
          </div>

          <div style={{
            maxWidth: "88%",
            padding: "10px 14px",
            background: msg.role === "user"
              ? "rgba(40,80,180,0.12)"
              : "rgba(20,60,20,0.12)",
            border: `1px solid ${msg.role === "user"
              ? "rgba(60,120,255,0.15)"
              : "rgba(60,160,60,0.15)"}`,
            borderRadius: msg.role === "user"
              ? "8px 2px 8px 8px"
              : "2px 8px 8px 8px",
            color: msg.role === "user" ? "#a0c4ff" : "#a0e0a0",
            fontSize: 13,
            lineHeight: 1.6,
            letterSpacing: "0.02em",
          }}>
            {msg.content}
          </div>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
