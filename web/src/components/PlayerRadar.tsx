import { rankColour } from "../lib/palette";
import { radarPoint } from "../lib/plus";
import type { MetricDefinition, PlayerDetail } from "../lib/types";
import { ChartFrame } from "./chartFrame";

const DASH = [undefined, "7 4", "2 4"];
const R = 100;

/** Percentile radar; every axis already points "farther out is better". A player missing any axis is not drawn. */
export function PlayerRadar({ players, definitions }: { players: PlayerDetail[]; definitions: MetricDefinition[] }) {
  const n = definitions.length;
  const ring = (radius: number) => definitions.map((_, i) => radarPoint(i, n, radius).join(",")).join(" ");
  const percentile = (p: PlayerDetail, key: string) => p.percentiles[key];
  const complete = (p: PlayerDetail) => definitions.every((d) => typeof percentile(p, d.key) === "number");
  const missing = players.filter((p) => !complete(p));
  const read = (p: PlayerDetail, key: string) => { const v = percentile(p, key); return typeof v === "number" ? String(Math.round(v)) : "—"; };
  return (
    <section className="card" aria-labelledby="radar-title" data-testid="player-radar">
      <h2 id="radar-title">能力雷達圖</h2>
      <ChartFrame
        title="聯盟百分位，越外圈越好"
        summary={players.map((p) => `${p.name}：${definitions.map((d) => `${d.label} ${read(p, d.key)}`).join("、")}`).join("；")}
        table={
          <table>
            <thead><tr><th scope="col">指標</th>{players.map((p) => <th key={p.player_id} scope="col" className="num">{p.name}</th>)}</tr></thead>
            <tbody>{definitions.map((d) => <tr key={d.key}><th scope="row">{d.label}</th>{players.map((p) => <td key={p.player_id} className="num">{read(p, d.key)}</td>)}</tr>)}</tbody>
          </table>
        }
      >
        <svg className="chart radar" viewBox="-190 -130 380 260" aria-hidden="true">
          {[25, 50, 75, 100].map((level) => <polygon key={level} className={level === 50 ? "radar-median" : "grid-line"} fill="none" strokeDasharray={level === 50 ? "4 3" : undefined} points={ring((level / 100) * R)} />)}
          {definitions.map((d, i) => {
            const [x, y] = radarPoint(i, n, R), [lx, ly] = radarPoint(i, n, R + 14);
            return (
              <g key={d.key}>
                <line className="grid-line" x1={0} y1={0} x2={x} y2={y} />
                <text x={lx} y={ly + 4} textAnchor={Math.abs(lx) < 5 ? "middle" : lx > 0 ? "start" : "end"}>{d.short}</text>
              </g>
            );
          })}
          {players.map((p, k) => complete(p) && (
            <polygon key={p.player_id} data-player={p.player_id} strokeWidth={2.5} strokeDasharray={DASH[k % DASH.length]} fillOpacity={0.1}
              style={{ stroke: rankColour(k), fill: rankColour(k) }}
              points={definitions.map((d, i) => radarPoint(i, n, ((percentile(p, d.key) ?? 0) / 100) * R).join(",")).join(" ")} />
          ))}
        </svg>
        <p className="dots-legend" aria-hidden="true">
          {players.map((p, k) => <span key={p.player_id}><svg width="28" height="10"><line x1="1" x2="27" y1="5" y2="5" strokeWidth="2.5" strokeDasharray={DASH[k % DASH.length]} style={{ stroke: rankColour(k) }} /></svg>{p.name}</span>)}
        </p>
      </ChartFrame>
      {missing.length > 0 && <p className="notice">{missing.map((p) => p.name).join("、")}缺少部分指標，未畫在圖上。</p>}
      <p className="muted small">虛線圈是聯盟中位數。面積會隨指標排列順序改變，請看各軸位置，不要比面積。</p>
    </section>
  );
}
