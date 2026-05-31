import { useState, useEffect, useRef } from "react";

const NUM_PARTICLES = 180;
const RADIUS = 110;

const BASE_PARTICLES = Array.from({ length: NUM_PARTICLES }, (_, i) => {
  const u = Math.random(), v = Math.random();
  const theta = 2 * Math.PI * u;
  const phi = Math.acos(2 * v - 1);
  return {
    id: i,
    x: Math.sin(phi) * Math.cos(theta),
    y: Math.sin(phi) * Math.sin(theta),
    z: Math.cos(phi),
    baseSize: Math.random() * 2.2 + 1.2,
    phase: Math.random() * Math.PI * 2,
    speed: Math.random() * 0.4 + 0.6,
  };
});

export default function JarvisOrb({ state = "idle" }) {
  const canvasRef = useRef(null);
  const timeRef = useRef(0);
  const lastRef = useRef(null);
  const animRef = useRef(null);
  const audioLevelRef = useRef(0);
  const targetAudioRef = useRef(0);

  // Animate audio level
  useEffect(() => {
    let interval;
    if (state === "speaking") {
      interval = setInterval(() => {
        targetAudioRef.current = 0.4 + Math.random() * 0.6;
      }, 80);
    } else if (state === "listening") {
      interval = setInterval(() => {
        targetAudioRef.current = 0.15 + Math.random() * 0.25;
      }, 120);
    } else if (state === "thinking") {
      interval = setInterval(() => {
        targetAudioRef.current = 0.05 + Math.random() * 0.1;
      }, 200);
    } else {
      targetAudioRef.current = 0;
    }
    return () => clearInterval(interval);
  }, [state]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const loop = (ts) => {
      if (lastRef.current !== null) {
        const dt = (ts - lastRef.current) / 1000;
        timeRef.current += dt;
      }
      lastRef.current = ts;

      // Smooth audio level
      audioLevelRef.current += (targetAudioRef.current - audioLevelRef.current) * 0.15;

      draw(canvas, timeRef.current, audioLevelRef.current, state);
      animRef.current = requestAnimationFrame(loop);
    };

    animRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animRef.current);
  }, [state]);

  return (
    <div style={{ position: "relative" }}>
      {/* Rotating rings */}
      <div style={{
        position: "absolute",
        inset: -16,
        borderRadius: "50%",
        border: `1px solid rgba(60,120,255,${state === "speaking" ? 0.45 : state === "listening" ? 0.2 : 0.12})`,
        animation: `spin ${state === "speaking" ? 6 : 18}s linear infinite`,
        transition: "border-color 0.6s",
      }} />
      <div style={{
        position: "absolute",
        inset: -28,
        borderRadius: "50%",
        border: `1px solid rgba(60,120,255,${state === "speaking" ? 0.2 : 0.06})`,
        animation: "spinR 12s linear infinite",
        transition: "border-color 0.6s",
      }} />

      <canvas ref={canvasRef} width={280} height={280} style={{ display: "block" }} />

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes spinR { to { transform: rotate(-360deg); } }
      `}</style>
    </div>
  );
}

function draw(canvas, time, audioLevel, state) {
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  const cx = W / 2, cy = H / 2;

  ctx.clearRect(0, 0, W, H);

  const rotY = time * 0.25;
  const rotX = Math.sin(time * 0.15) * 0.3;
  const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
  const cosX = Math.cos(rotX), sinX = Math.sin(rotX);

  let radiusScale = 1;
  if (state === "speaking") radiusScale = 1 + audioLevel * 0.2;
  else if (state === "listening") radiusScale = 1 + audioLevel * 0.05;
  const r = RADIUS * radiusScale;

  // Outer glow when speaking
  if (state === "speaking" && audioLevel > 0.3) {
    const gGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 1.5);
    gGlow.addColorStop(0, `rgba(80,160,255,${0.15 * audioLevel})`);
    gGlow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.5, 0, Math.PI * 2);
    ctx.fillStyle = gGlow;
    ctx.fill();
  }

  // Project and sort particles
  const projected = BASE_PARTICLES.map((p) => {
    const x1 = p.x * cosY - p.z * sinY;
    const z1 = p.x * sinY + p.z * cosY;
    const y2 = p.y * cosX - z1 * sinX;
    const z2 = p.y * sinX + z1 * cosX;
    const depth = (z2 + 1.8) / 2.8;

    let pulseMod = 0;
    if (state === "speaking") {
      pulseMod = Math.sin(time * p.speed * 7 + p.phase) * audioLevel * 3.5;
    } else if (state === "listening") {
      pulseMod = Math.sin(time * p.speed * 3.5 + p.phase) * audioLevel * 1.5;
    } else if (state === "thinking") {
      pulseMod = Math.sin(time * p.speed * 2 + p.phase) * 0.5;
    }

    return {
      px: cx + x1 * r,
      py: cy + y2 * r,
      size: Math.max(0.5, p.baseSize * depth + pulseMod),
      depth,
      z: z2,
      phase: p.phase,
      speed: p.speed,
    };
  }).sort((a, b) => a.z - b.z);

  projected.forEach(({ px, py, size, depth, z }) => {
    let baseAlpha, glowAlpha, dotColor;

    if (state === "speaking") {
      baseAlpha = 0.5 + depth * 0.5;
      glowAlpha = audioLevel * depth * 0.85;
      dotColor = `rgb(${Math.floor(30 + depth * 60 + audioLevel * 30)},${Math.floor(120 + depth * 80 + audioLevel * 40)},${Math.floor(200 + depth * 55)})`;
    } else if (state === "listening") {
      baseAlpha = 0.25 + depth * 0.35;
      glowAlpha = 0.08 * depth;
      dotColor = `rgb(15,${Math.floor(55 + depth * 45)},${Math.floor(120 + depth * 60)})`;
    } else if (state === "thinking") {
      baseAlpha = 0.35 + depth * 0.35;
      glowAlpha = 0.06 * depth;
      const pulse = Math.sin(Date.now() / 600) * 0.5 + 0.5;
      dotColor = `rgb(20,${Math.floor(70 + depth * 50 + pulse * 20)},${Math.floor(150 + depth * 60)})`;
    } else {
      // idle
      baseAlpha = 0.38 + depth * 0.42;
      glowAlpha = 0.04;
      dotColor = `rgb(18,${Math.floor(88 + depth * 55)},${Math.floor(160 + depth * 65)})`;
    }

    // Halo for front particles
    if (z > 0 && (state === "speaking" || state === "thinking")) {
      const haloR = size * (state === "speaking" ? 3.5 + audioLevel * 4 : 2.5);
      const halo = ctx.createRadialGradient(px, py, 0, px, py, haloR);
      halo.addColorStop(0, `rgba(80,160,255,${glowAlpha})`);
      halo.addColorStop(1, "rgba(0,0,0,0)");
      ctx.beginPath();
      ctx.arc(px, py, haloR, 0, Math.PI * 2);
      ctx.fillStyle = halo;
      ctx.fill();
    }

    ctx.beginPath();
    ctx.arc(px, py, size, 0, Math.PI * 2);
    ctx.fillStyle = dotColor;
    ctx.globalAlpha = baseAlpha;
    ctx.fill();
    ctx.globalAlpha = 1;
  });

  // Inner core glow
  const innerAlpha = state === "speaking" ? 0.08 + audioLevel * 0.1 : 0.04;
  const inner = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.55);
  inner.addColorStop(0, `rgba(100,180,255,${innerAlpha})`);
  inner.addColorStop(1, "rgba(0,0,0,0)");
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
  ctx.fillStyle = inner;
  ctx.fill();
}
