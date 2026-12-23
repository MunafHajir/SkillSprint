"use client";

import { motion } from "motion/react";
import { along, flightAt, type Flight } from "./path";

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
  const bubbleW = Math.max(60, (status?.text.length ?? 0) * 6.3 + 14);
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
          <rect x={-bubbleW / 2} y={-46} width={bubbleW} height={18} rx={9} fill={bubbleColor} />
          <text x={0} y={-33} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#fff">
            {status.text}
          </text>
        </g>
      )}
    </g>
  );
}

export type PacketKind = "request" | "response" | "fail";

export const PACKET_COLORS = { request: "#2f6fea", response: "#1f9d63", fail: "#d64545" } as const;

export function Packet({
  x,
  y,
  kind = "request",
  text,
  color,
}: {
  x: number;
  y: number;
  kind?: PacketKind;
  text: string;
  /** overrides the colour picked by `kind` */
  color?: string;
}) {
  const fill = color ?? PACKET_COLORS[kind];
  const w = Math.max(44, text.length * 6.4 + 14);
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-w / 2} y={-11} width={w} height={22} rx={6} fill={fill} />
      <path d={`M${-w / 2} -9 L0 3 L${w / 2} -9`} stroke="#fff" strokeOpacity={0.5} strokeWidth={1.5} fill="none" />
      <text x={0} y={5} textAnchor="middle" fontSize={10} fontWeight={800} fill="#fff">
        {text}
      </text>
    </g>
  );
}

/** Renders every flight that is in the air at time t, plus a little "poof" where lost ones vanished. */
export function Flights({ flights, t }: { flights: Flight[]; t: number }) {
  return (
    <>
      {flights.map((f) => {
        const at = flightAt(f, t);
        if (at) return <Packet key={f.id} x={at.pos.x} y={at.pos.y} text={f.label} color={f.color} />;
        // lost: show a fading ✕ for a moment where it vanished
        if (f.lostAt !== undefined && t >= f.start + f.dur && t < f.start + f.dur + 700) {
          const p = along(f.path, f.lostAt);
          const fade = 1 - (t - f.start - f.dur) / 700;
          return (
            <g key={f.id} transform={`translate(${p.x} ${p.y})`} opacity={fade}>
              <circle r={14} fill="#d64545" opacity={0.15} />
              <text y={6} textAnchor="middle" fontSize={18} fontWeight={800} fill="#d64545">
                ✕
              </text>
            </g>
          );
        }
        return null;
      })}
    </>
  );
}

/** A network router: a small box with antennas and blinking lights. */
export function Router({ x, y, label, sub, busy = false, down = false }: { x: number; y: number; label: string; sub?: string; busy?: boolean; down?: boolean }) {
  const stroke = down ? "#9a948a" : busy ? "#c2389a" : "#5b6272";
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-18 -16 l-6 -16 M18 -16 l6 -16" stroke={stroke} strokeWidth={3} strokeLinecap="round" />
      <rect x={-34} y={-18} width={68} height={34} rx={10} fill={down ? "#ece8e1" : busy ? "#fbe8f3" : "#fff"} stroke={stroke} strokeWidth={2.5} />
      {[-16, -4, 8].map((dx, i) => (
        <circle key={dx} cx={dx} cy={-1} r={3.5} fill={down ? "#c9c4bb" : busy && i !== 1 ? "#c2389a" : "#1f9d63"} />
      ))}
      <text x={0} y={34} textAnchor="middle" fontSize={11.5} fontWeight={700} fill="#1f2430">
        {label}
      </text>
      {sub && (
        <text x={0} y={48} textAnchor="middle" fontSize={10.5} fill="#5b6272" fontFamily="var(--font-geist-mono)">
          {sub}
        </text>
      )}
    </g>
  );
}

/** A small server with a role label, e.g. a DNS name server. */
export function NameServer({
  x,
  y,
  role,
  label,
  active = false,
  down = false,
}: {
  x: number;
  y: number;
  role: string;
  label: string;
  active?: boolean;
  down?: boolean;
}) {
  const stroke = down ? "#9a948a" : active ? "#c2389a" : "#2f6fea";
  const body = down ? "#e4e0d8" : active ? "#fbe8f3" : "#dfe9ff";
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={0} cy={38} rx={38} ry={6} fill="#000" opacity={0.06} />
      <rect x={-36} y={-34} width={72} height={68} rx={14} fill={body} stroke={stroke} strokeWidth={2.5} />
      <rect x={-24} y={-24} width={48} height={26} rx={8} fill="#fff" stroke={stroke} strokeWidth={1.5} />
      {down ? (
        <path d="M-12 -11 h8 M4 -11 h8" stroke="#7d776d" strokeWidth={2.5} strokeLinecap="round" />
      ) : (
        <>
          <circle cx={-8} cy={-13} r={3} fill="#1f2430" />
          <circle cx={8} cy={-13} r={3} fill="#1f2430" />
          <path d="M-6 -6 q6 5 12 0" stroke="#1f2430" strokeWidth={2} fill="none" strokeLinecap="round" />
        </>
      )}
      <text x={0} y={22} textAnchor="middle" fontSize={10.5} fontWeight={800} fill={stroke}>
        {role}
      </text>
      <text x={0} y={54} textAnchor="middle" fontSize={11.5} fontWeight={700} fill="#1f2430">
        {label}
      </text>
    </g>
  );
}

/** A padlock, drawn around (x, y). */
export function Lock({ x, y, open = false, color = "#1f9d63", size = 1 }: { x: number; y: number; open?: boolean; color?: string; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path d={open ? "M-6 -4 v-6 a6 6 0 0 1 12 0" : "M-6 -2 v-6 a6 6 0 0 1 12 0 v6"} stroke={color} strokeWidth={2.5} fill="none" />
      <rect x={-9} y={-3} width={18} height={14} rx={3} fill={color} />
      <circle cx={0} cy={4} r={2} fill="#fff" />
    </g>
  );
}

/** An eavesdropper sitting on the wire, with a thought bubble showing what they can read. */
export function Snooper({ x, y, sees, tone }: { x: number; y: number; sees?: string; tone: "reads" | "blind" | "idle" }) {
  const bubble = tone === "reads" ? "#d64545" : tone === "blind" ? "#1f9d63" : "#5b6272";
  return (
    <g transform={`translate(${x} ${y})`}>
      {/* hood + face */}
      <path d="M-26 30 q0 -50 26 -50 q26 0 26 50 z" fill="#3a3f4c" />
      <ellipse cx={0} cy={6} rx={15} ry={14} fill="#f1d9c0" />
      <rect x={-15} y={-2} width={30} height={9} rx={4} fill="#1f2430" />
      <circle cx={-7} cy={2.5} r={2} fill="#9fe0ff" />
      <circle cx={7} cy={2.5} r={2} fill="#9fe0ff" />
      <path d="M-5 14 q5 3 10 0" stroke="#7a5a44" strokeWidth={1.8} fill="none" strokeLinecap="round" />
      <text x={0} y={46} textAnchor="middle" fontSize={11.5} fontWeight={700} fill="#1f2430">
        Snooper on the network
      </text>
      {sees && (
        <g>
          <rect x={34} y={-44} width={Math.max(90, sees.length * 6.6 + 20)} height={26} rx={13} fill="#fff" stroke={bubble} strokeWidth={2} />
          <circle cx={30} cy={-14} r={4} fill="#fff" stroke={bubble} strokeWidth={2} />
          <text x={44} y={-27} fontSize={11.5} fontWeight={700} fill={bubble} fontFamily="var(--font-geist-mono)">
            {sees}
          </text>
        </g>
      )}
    </g>
  );
}
