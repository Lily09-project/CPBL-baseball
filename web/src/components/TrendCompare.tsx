import { scaleLinear } from "d3-scale";
import { line } from "d3-shape";
import { rankColour } from "../lib/palette";
import { dailySeries, dayNumber } from "../lib/trajectory";
import type { PlayerDetail } from "../lib/types";
import { ChartFrame, W } from "./chartFrame";

const DASH = [undefined, "7 4", "2 4"];
const HEIGHT = 230;

/** Season-to-date OPS or ERA of each compared player on one calendar axis. */
export function TrendCompare({ players }: { players: PlayerDetail[] }) {
  const metric = players[0]!.trajectory.metric;
  const digits = metric === "ops" ? 3 : 2;
  const series = players.map((p) => ({ id: p.player_id, name: p.name, points: dailySeries(p.trajectory.series) }));
  const points = series.flatMap((s) => s.points);
  if (points.length < 2) return null;
  const dates = [...new Set(points.map((p) => p.t))].sort();
  const values = points.map((p) => p.v);
  const lo = Math.min(...values), hi = Math.max(...values), pad = (hi - lo) * 0.12 || 0.05;
  const x = scaleLinear().domain([dayNumber(dates[0]!), dayNumber(dates.at(-1)!)]).range([48, W - 16]);
  // Up is better for both metrics, so the ERA axis is reversed.
  const y = scaleLinear().domain(metric === "era" ? [hi + pad, Math.max(0, lo - pad)] : [Math.max(0, lo - pad), hi + pad]).range([HEIGHT - 28, 12]);
  const label = metric === "ops" ? "OPS" : "防禦率";
  return (
    <section className="card" aria-labelledby="trend-compare-title" data-testid="trend-compare">
      <h2 id="trend-compare-title">賽季走勢疊圖</h2>
      <ChartFrame title={`累積${label}，越高越好${metric === "era" ? "（縱軸已反轉）" : ""}`} summary={series.map((s) => `${s.name} 由 ${s.points[0]?.v.toFixed(digits) ?? "—"} 到 ${s.points.at(-1)?.v.toFixed(digits) ?? "—"}`).join("；")}
        table={<table><thead><tr><th scope="col">日期</th>{series.map((s) => <th scope="col" className="num" key={s.id}>{s.name}</th>)}</tr></thead>
          <tbody>{dates.map((d) => <tr key={d}><th scope="row">{d}</th>{series.map((s) => <td className="num" key={s.id}>{s.points.find((p) => p.t === d)?.v.toFixed(digits) ?? "—"}</td>)}</tr>)}</tbody></table>}>
        <svg className="chart trend" viewBox={`0 0 ${W} ${HEIGHT}`} aria-hidden="true">
          {y.ticks(4).map((t) => <g key={t}><line className="grid-line" x1={48} x2={W - 16} y1={y(t)} y2={y(t)} /><text x={42} y={y(t) + 4} textAnchor="end">{t.toFixed(digits)}</text></g>)}
          {series.map((s, i) => (
            <g key={s.id}>
              <path fill="none" strokeWidth={2.5} strokeDasharray={DASH[i % DASH.length]} style={{ stroke: rankColour(i) }} d={line<{ t: string; v: number }>().x((p) => x(dayNumber(p.t))).y((p) => y(p.v))(s.points) ?? ""} />
              {s.points.map((p) => <circle key={p.t} cx={x(dayNumber(p.t))} cy={y(p.v)} r={3} style={{ fill: rankColour(i) }} />)}
            </g>
          ))}
          <text x={48} y={HEIGHT - 8}>{dates[0]}</text><text x={W - 16} y={HEIGHT - 8} textAnchor="end">{dates.at(-1)}</text>
        </svg>
        <p className="dots-legend" aria-hidden="true">{series.map((s, i) => <span key={s.id}><svg width="28" height="10"><line x1="1" x2="27" y1="5" y2="5" strokeWidth="2.5" strokeDasharray={DASH[i % DASH.length]} style={{ stroke: rankColour(i) }} /></svg>{s.name}</span>)}</p>
      </ChartFrame>
      <p className="muted small">這是開季至當天的累積成績，不是單日表現，越到季末越不容易變動。每天取最後一份快照，間隔不固定。</p>
    </section>
  );
}
