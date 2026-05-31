export default function StatusBar({ status, orbState, error }) {
  const color = {
    idle: "#4a90d9",
    listening: "#2255cc",
    thinking: "#cc8800",
    speaking: "#60c0ff",
  }[orbState] ?? "#4a90d9";

  return (
    <div style={{
      borderTop: "1px solid rgba(60,120,255,0.1)",
      padding: "8px 20px",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{
          width: 6, height: 6, borderRadius: "50%",
          background: error ? "#ff4444" : color,
          boxShadow: `0 0 8px ${error ? "#ff4444" : color}`,
          animation: orbState !== "idle" ? "blink 1s ease-in-out infinite" : "none",
        }} />
        <span style={{
          fontSize: 9,
          letterSpacing: "0.25em",
          color: error ? "#ff6666" : color,
          transition: "color 0.3s",
        }}>
          {error ? `ERROR: ${error}` : status.toUpperCase()}
        </span>
      </div>

      {/* Wave bars */}
      <div style={{
        display: "flex",
        alignItems: "center",
        gap: 2.5,
        height: 16,
        opacity: orbState !== "idle" ? 0.7 : 0.15,
        transition: "opacity 0.4s",
      }}>
        {Array.from({ length: 14 }).map((_, i) => (
          <div
            key={i}
            style={{
              width: 2,
              height: orbState === "speaking"
                ? `${6 + Math.abs(Math.sin(Date.now() / 100 + i * 0.7)) * 10}px`
                : orbState === "listening"
                ? `${4 + Math.abs(Math.sin(Date.now() / 200 + i * 0.9)) * 6}px`
                : "4px",
              background: color,
              borderRadius: 2,
              transition: "height 0.1s ease, background 0.4s",
            }}
          />
        ))}
      </div>

      <style>{`
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
      `}</style>
    </div>
  );
}
