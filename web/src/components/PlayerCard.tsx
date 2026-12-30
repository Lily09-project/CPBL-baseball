import { formatMonthDay } from "../lib/format";
import { clueFigures } from "../lib/guess";
import { cardHeadline, isStrong, strengths, type Ranked } from "../lib/playerCard";
import type { PlayerDetail } from "../lib/types";
import { SaveImage } from "./SaveImage";
import "./PlayerCard.css";

const ROW = 66, WIDTH = 420;

/** The ranks as a drawing, for the saved picture; the page itself shows them as a list. */
function RankPicture({ rows }: { rows: readonly Ranked[] }) {
  return (
    <svg className="chart rank-picture" viewBox={`0 0 ${WIDTH} ${rows.length * ROW}`} aria-hidden="true">
      {rows.map((row, i) => (
        <g key={row.key} transform={`translate(0 ${i * ROW})`}>
          <text x={0} y={24}>{row.label} {row.value}</text>
          <text x={WIDTH} y={24} textAnchor="end" className="rank-picture-place">第 {row.rank} 名</text>
          <rect x={0} y={36} width={WIDTH} height={10} className="rank-picture-track" />
          <rect x={0} y={36} width={Math.max(4, (WIDTH * row.standing) / 100)} height={10} className="rank-picture-bar" />
        </g>
      ))}
    </svg>
  );
}

/** One card per player: what they are best at and where that puts them in the league, ready to be kept as a picture. */
export function PlayerCard({ player, everyone, capturedAt }: { player: PlayerDetail; everyone: readonly PlayerDetail[]; capturedAt?: string }) {
  const best = strengths(player, everyone);
  const headline = cardHeadline(player, best);
  const role = player.type === "batter" ? "打者" : "投手";
  const until = capturedAt ? `成績截至 ${formatMonthDay(capturedAt)}` : "";
  const against = best[0] ? `和 ${best[0].of} 位出賽夠多的${role}比` : `出賽夠多的${role}才列排名`;
  const figures = clueFigures(player);
  return (
    <section className="player-card" aria-labelledby="player-card-title" data-testid="player-card">
      <div className="player-card-face">
        <p className="player-card-kicker"><span>球員卡</span><span>{player.team}・{role}</span></p>
        <h2 id="player-card-title">{headline.split(/(?<=，)/).map((part) => <span key={part}>{part}</span>)}</h2>
        {best[0] && <p className="card-highlight">代表指標 · {best[0].label} <strong>{best[0].value}</strong> 聯盟第 {best[0].rank} / {best[0].of} 名</p>}
        <dl>
          {figures.map((figure) => <div key={figure.label}><dt>{figure.label}</dt><dd>{figure.value}</dd></div>)}
        </dl>
      </div>
      <div className="player-card-ranks">
        {best.length > 0 && (
          <>
            <h3>{isStrong(best[0]) ? "最強的三項" : "相對最好的三項"}</h3>
            <ol>
              {best.map((row) => (
                <li key={row.key}>
                  <span>{row.label} <strong>{row.value}</strong></span>
                  <span className="player-card-place">全聯盟第 <strong>{row.rank}</strong> 名</span>
                  <i aria-hidden="true"><b style={{ width: `${Math.max(1, row.standing)}%` }} /></i>
                </li>
              ))}
            </ol>
          </>
        )}
        <p className="small muted">{against}{until && `，${until}`}。</p>
        <SaveImage chart={best.length > 0 ? <RankPicture rows={best} /> : undefined} card={{
          file: `cpbl-card-${player.player_id}`,
          kicker: `球員卡 · ${player.team} · ${role}`,
          title: headline,
          figures,
          chartTitle: best.length > 0 ? "全聯盟排名" : undefined,
          note: `${against}${until && `，${until}`}。`,
        }} />
      </div>
    </section>
  );
}
