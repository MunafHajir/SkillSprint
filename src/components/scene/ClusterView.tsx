"use client";

import { along, type Pt } from "./path";
import type { ClusterParams, ClusterState } from "./clusterSim";

export const CW = 800;
export const CH = 400;
const USERS: Pt = { x: 92, y: CH / 2 };
const LB: Pt = { x: 330, y: CH / 2 };
const SERVER_X = 640;
const BOX_W = 170;

export type ServerLook = { label: string; sub?: string; scale?: number };

function serverY(i: number, n: number) {
  if (n === 1) return CH / 2;
  const top = 58;
  const bottom = CH - 58;
  return top + ((bottom - top) * i) / (n - 1);
}

function boxH(n: number, workers: number) {
  const rows = Math.ceil(workers / 8);
  const base = n === 1 ? 120 : Math.min(84, (CH - 60) / n - 12);
  return Math.max(base, 40 + rows * 14);
}

function Users({ rate }: { rate: number }) {
  return (
    <g transform={`translate(${USERS.x} ${USERS.y})`}>
      {[-34, 0, 34].map((dy, i) => (
        <g key={i} transform={`translate(${i === 1 ? -14 : 0} ${dy})`}>
          <circle cx={0} cy={-8} r={8} fill="#e6eeff" stroke="#2f6fea" strokeWidth={2} />
          <path d="M-13 14 q13 -16 26 0" fill="#e6eeff" stroke="#2f6fea" strokeWidth={2} />
        </g>
      ))}
      <text x={0} y={70} textAnchor="middle" fontSize={13} fontWeight={700} fill="#1f2430">
        Users
      </text>
      <text x={0} y={86} textAnchor="middle" fontSize={12} fill="#5b6272" fontFamily="var(--font-geist-mono)">
        {rate} req/s
      </text>
    </g>
  );
}

function Balancer({ label }: { label: string }) {
  return (
    <g transform={`translate(${LB.x} ${LB.y})`}>
      <rect x={-62} y={-34} width={124} height={68} rx={16} fill="#fbe8f3" stroke="#c2389a" strokeWidth={2.5} />
      <path d="M-30 4 h18 M-12 4 l10 -12 M-12 4 l10 12 M-12 4 h12" stroke="#c2389a" strokeWidth={2.5} fill="none" strokeLinecap="round" />
      <text x={14} y={0} fontSize={12} fontWeight={800} fill="#1f2430">
        Load
      </text>
      <text x={14} y={14} fontSize={12} fontWeight={800} fill="#1f2430">
        balancer
      </text>
      <text x={0} y={52} textAnchor="middle" fontSize={11.5} fontWeight={700} fill="#a12a7f">
        {label}
      </text>
    </g>
  );
}

/**
 * Draws users, an optional load balancer and the servers, with each request in
 * flight (blue going in, green coming back, red when it failed), every server's
 * queue (dots in front of it) and its busy slots.
 */
export function ClusterView({
  params,
  state,
  balancer,
  looks,
}: {
  params: ClusterParams;
  state: ClusterState;
  /** label under the load balancer; omit to draw no balancer */
  balancer?: string;
  looks: ServerLook[];
}) {
  const n = params.servers.length;
  const entry = (i: number): Pt => ({ x: SERVER_X - BOX_W / 2 - 8, y: serverY(i, n) });
  const route = (i: number): Pt[] => (balancer ? [USERS, LB, entry(i)] : [USERS, entry(i)]);
  const outOf = (r: { phase: string }, i: number) => (r.phase === "fail" ? route(i) : route(i));

  return (
    <>
      {/* wires */}
      {params.servers.map((sv, i) => (
        <path
          key={i}
          d={`M ${route(i).map((p) => `${p.x} ${p.y}`).join(" L ")}`}
          fill="none"
          stroke={sv.up ? "#e3dccf" : "#efe9df"}
          strokeWidth={3}
          strokeDasharray={sv.up ? undefined : "4 6"}
        />
      ))}

      <Users rate={params.ratePerSec} />
      {balancer && <Balancer label={balancer} />}

      {params.servers.map((sv, i) => {
        const look = looks[i] ?? { label: `Server ${i + 1}` };
        const cy = serverY(i, n);
        const h = boxH(n, sv.workers) * (look.scale ?? 1);
        const w = BOX_W;
        const queue = state.reqs.filter((r) => r.server === i && r.phase === "queue").length;
        const working = state.reqs.filter((r) => r.server === i && r.phase === "work").length;
        const stressed = sv.up && queue >= sv.workers * 2;
        const stroke = !sv.up ? "#9a948a" : stressed ? "#c77700" : "#2f6fea";
        const fill = !sv.up ? "#ebe6dd" : stressed ? "#fff1d6" : "#dfe9ff";
        const slot = 12;
        const perRow = 8;
        return (
          <g key={i}>
            {/* queue in front of the server */}
            {Array.from({ length: Math.min(queue, 9) }).map((_, q) => (
              <rect key={q} x={SERVER_X - w / 2 - 22 - q * 13} y={cy - 5} width={10} height={10} rx={3} fill="#2f6fea" opacity={0.85} />
            ))}
            {queue > 9 && (
              <text x={SERVER_X - w / 2 - 22 - 9 * 13} y={cy + 22} fontSize={11} fontWeight={700} fill="#a86400">
                +{queue - 9} waiting
              </text>
            )}
            <rect x={SERVER_X - w / 2} y={cy - h / 2} width={w} height={h} rx={14} fill={fill} stroke={stroke} strokeWidth={2.5} />
            <text x={SERVER_X - w / 2 + 12} y={cy - h / 2 + 18} fontSize={12.5} fontWeight={800} fill="#1f2430">
              {look.label}
            </text>
            <text x={SERVER_X + w / 2 - 12} y={cy - h / 2 + 18} textAnchor="end" fontSize={11} fill="#5b6272" fontFamily="var(--font-geist-mono)">
              {sv.up ? (look.sub ?? `${state.servedBy[i] ?? 0} done`) : "down"}
            </text>
            {sv.up ? (
              Array.from({ length: sv.workers }).map((_, k) => (
                <rect
                  key={k}
                  x={SERVER_X - w / 2 + 12 + (k % perRow) * (slot + 6)}
                  y={cy - h / 2 + 28 + Math.floor(k / perRow) * (slot + 4)}
                  width={slot}
                  height={slot}
                  rx={3}
                  fill={k < working ? "#c2389a" : "#fff"}
                  stroke={k < working ? "#c2389a" : "#b9c6e3"}
                  strokeWidth={1.5}
                />
              ))
            ) : (
              <path
                d={`M ${SERVER_X - 10} ${cy - 2} l 20 20 M ${SERVER_X + 10} ${cy - 2} l -20 20`}
                stroke="#9a948a"
                strokeWidth={3}
                strokeLinecap="round"
              />
            )}
          </g>
        );
      })}

      {/* requests in flight */}
      {state.reqs.map((r) => {
        if (r.phase === "queue" || r.phase === "work") return null;
        const k = Math.min(1, (state.t - r.phaseStart) / params.travelMs);
        const pts = outOf(r, r.server);
        const pos = r.phase === "to" ? along(pts, k) : along([...pts].reverse(), k);
        const color = r.phase === "to" ? "#2f6fea" : r.phase === "back" ? "#1f9d63" : "#d64545";
        return <circle key={r.id} cx={pos.x} cy={pos.y} r={5.5} fill={color} stroke="#fff" strokeWidth={1.5} />;
      })}
    </>
  );
}
