"use client";

import { motion } from "motion/react";

/**
 * Reusable illustrated pieces for Concept scenes (SVG, coordinates in the parent viewBox).
 * Keep them friendly: rounded shapes, faces, soft colours.
 */

export type Mood = "happy" | "busy" | "stressed" | "off";

export function ServerBot({
  x,
  y,
  mood,
  label = "Server",
  busySlots,
  totalSlots,
}: {
  x: number;
  y: number;
  mood: Mood;
  label?: string;
  busySlots: number;
  totalSlots: number;
}) {
  const off = mood === "off";
  const body = off ? "#c9c4bb" : mood === "stressed" ? "#ffd9a8" : "#dfe9ff";
  const stroke = off ? "#9a948a" : mood === "stressed" ? "#c77700" : "#2f6fea";
  return (
    <g transform={`translate(${x} ${y})`}>
      {/* shadow */}
      <ellipse cx={0} cy={92} rx={70} ry={10} fill="#000" opacity={0.06} />
      <motion.g
        animate={mood === "stressed" ? { x: [0, -2, 2, -1, 0] } : { x: 0 }}
        transition={mood === "stressed" ? { repeat: Infinity, duration: 0.4 } : {}}
      >
        <rect x={-65} y={-90} width={130} height={175} rx={22} fill={body} stroke={stroke} strokeWidth={3} />
        {/* face */}
        <rect x={-45} y={-70} width={90} height={60} rx={14} fill="#fff" stroke={stroke} strokeWidth={2} />
        {off ? (
          <>
            <path d="M-26 -42 h14 M12 -42 h14" stroke="#7d776d" strokeWidth={3} strokeLinecap="round" />
            <text x={30} y={-76} fontSize={16} fill="#7d776d" fontWeight={700}>z z</text>
          </>
        ) : (
          <>
            <circle cx={-18} cy={-44} r={5} fill="#1f2430" />
            <circle cx={18} cy={-44} r={5} fill="#1f2430" />
            {mood === "stressed" ? (
              <path d="M-14 -24 q14 -8 28 0" stroke="#1f2430" strokeWidth={3} fill="none" strokeLinecap="round" />
            ) : (
              <path d="M-14 -28 q14 12 28 0" stroke="#1f2430" strokeWidth={3} fill="none" strokeLinecap="round" />
            )}
            {mood === "stressed" && <circle cx={40} cy={-58} r={4} fill="#5aa7ff" />}
          </>
        )}
        {/* work slots: how many requests it handles at once */}
        {Array.from({ length: totalSlots }).map((_, i) => {
          const w = 100 / totalSlots - 6;
          const sx = -50 + i * (100 / totalSlots) + 3;
          const busy = i < busySlots;
          return (
            <g key={i}>
              <rect x={sx} y={10} width={w} height={22} rx={6} fill={busy ? stroke : "#fff"} opacity={busy ? 0.9 : 1} stroke={stroke} strokeWidth={1.5} />
              {busy && (
                <motion.circle
                  cx={sx + w / 2}
                  cy={21}
                  r={4}
                  fill="#fff"
                  animate={{ opacity: [1, 0.2, 1] }}
                  transition={{ repeat: Infinity, duration: 0.8 }}
                />
              )}
            </g>
          );
        })}
        <text x={0} y={54} textAnchor="middle" fontSize={11} fill="#5b6272">
          {off ? "powered off" : `working on ${busySlots}/${totalSlots}`}
        </text>
        {/* power light */}
        <circle cx={48} cy={72} r={5} fill={off ? "#d64545" : "#1f9d63"} />
      </motion.g>
      <text x={0} y={120} textAnchor="middle" fontSize={15} fontWeight={700} fill="#1f2430">
        {label}
      </text>
    </g>
  );
}

export function Laptop({
  x,
  y,
  label,
  status,
}: {
  x: number;
  y: number;
  label: string;
  /** small bubble above the laptop */
  status?: { text: string; tone: "ok" | "fail" | "wait" };
}) {
  const bubbleColor = status?.tone === "fail" ? "#d64545" : status?.tone === "ok" ? "#1f9d63" : "#c2389a";
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-32} y={-22} width={64} height={40} rx={6} fill="#fff" stroke="#1f2430" strokeWidth={2.5} />
      <rect x={-26} y={-16} width={52} height={28} rx={3} fill="#e6eeff" />
      <path d="M-42 20 h84 l-6 8 h-72 z" fill="#1f2430" />
      <text x={0} y={44} textAnchor="middle" fontSize={11} fill="#5b6272">
        {label}
      </text>
      {status && (
        <g>
          <rect x={-30} y={-46} width={60} height={18} rx={9} fill={bubbleColor} />
          <text x={0} y={-33} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#fff">
            {status.text}
          </text>
        </g>
      )}
    </g>
  );
}

export type PacketKind = "request" | "response" | "fail";

export function Packet({ x, y, kind, text }: { x: number; y: number; kind: PacketKind; text: string }) {
  const fill = kind === "request" ? "#2f6fea" : kind === "response" ? "#1f9d63" : "#d64545";
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-22} y={-11} width={44} height={22} rx={6} fill={fill} />
      <path d="M-22 -9 L0 3 L22 -9" stroke="#fff" strokeOpacity={0.5} strokeWidth={1.5} fill="none" />
      <text x={0} y={5} textAnchor="middle" fontSize={10} fontWeight={800} fill="#fff">
        {text}
      </text>
    </g>
  );
}
