import { useRoute } from "../app/hooks";
import { fates, requiredWins, scenarioTable, type Fate } from "../lib/scenario";
import type { TeamRow } from "../lib/types";
import { ScrollRegion } from "./ScrollRegion";
import "./SeasonScenario.css";

const FATE: Record<Fate, string> = { clinched: "確定第一", possible: "看別隊", out: "無緣第一" };

/** Pick how many of its remaining games each team wins; the choice lives in the address. */
export function SeasonScenario({ teams }: { teams: TeamRow[] }) {
  const [route, navigate] = useRoute();
  const wins = route.name === "season" ? route.wins : undefined;
  const base = teams.map((t) => Math.round(t.simulation.projected_wins_p50 - t.simulation.current_wins));
  const picked = teams.map((t, i) => Math.min(Math.max(wins?.[i] ?? base[i]!, 0), t.simulation.games_remaining));
  const rows = scenarioTable(teams, Object.fromEntries(teams.map((t, i) => [t.team, picked[i]!])));
  const total = picked.reduce((a, b) => a + b, 0), needed = requiredWins(teams);
  const first = rows.filter((r) => r.rank === 1);
  const most = Math.max(...teams.map((t) => t.simulation.games_remaining));
  const set = (index: number, value: number) => navigate({ name: "season", wins: picked.map((w, i) => (i === index ? value : w)) }, { replace: true });
  return (
    <section className="card" aria-labelledby="scenario-title" data-testid="season-scenario">
      <h2 id="scenario-title">如果剩下的比賽這樣打</h2>
      <p>調整各隊還會贏幾場。這樣一來，<strong data-testid="scenario-first" aria-live="polite">{first.map((r) => r.team).join("、")}{first.length > 1 ? "並列第一" : "拿下半季第一"}</strong>。</p>
      <div className="scenario-grid">
        <div className="scenario-inputs">
          {teams.map((t, i) => (
            <label key={t.team} className="field">
              <span>{t.team}：再贏 <strong>{picked[i]}</strong> 場（剩 {t.simulation.games_remaining}）</span>
              <input type="range" min={0} max={t.simulation.games_remaining} value={picked[i]} aria-label={`${t.team}再贏幾場`} onChange={(e) => set(i, Number(e.target.value))} />
            </label>
          ))}
          <p className="small muted" data-testid="scenario-total">{total === needed ? `六隊合計 ${total} 勝，勝敗相符。` : `六隊合計 ${total} 勝；彼此對戰且沒有和局時，應該剛好是 ${needed} 勝，這組結果不可能同時發生。`}</p>
          <button type="button" className="btn" disabled={!wins} onClick={() => navigate({ name: "season" }, { replace: true })}>還原為模擬中位數</button>
        </div>
        <ScrollRegion label="情境最終戰績">
          <table data-testid="scenario-table"><thead><tr><th scope="col">名次</th><th scope="col">球隊</th><th scope="col" className="num">勝</th><th scope="col" className="num">敗</th><th scope="col" className="num">勝率</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.team}><td>{r.rank}</td><th scope="row">{r.team}</th><td className="num">{r.wins}</td><td className="num">{r.losses}</td><td className="num">{r.pct.toFixed(3)}</td></tr>)}</tbody></table>
        </ScrollRegion>
      </div>
      <h3>再贏幾場才夠？</h3>
      <ScrollRegion label="各隊再贏場數與第一名的關係">
        <table data-testid="scenario-fates"><thead><tr><th scope="col">球隊</th>{Array.from({ length: most + 1 }, (_, k) => <th scope="col" key={k}>{k} 勝</th>)}</tr></thead>
          <tbody>{teams.map((t) => { const row = fates(teams, t.team); return <tr key={t.team}><th scope="row">{t.team}</th>{Array.from({ length: most + 1 }, (_, k) => <td key={k} data-fate={row[k]}>{row[k] ? FATE[row[k]] : "—"}</td>)}</tr>; })}</tbody></table>
      </ScrollRegion>
      <p className="small muted">「確定第一」指其他隊全勝也追不上；「無緣第一」指其他隊全敗也追不上。快照沒有剩餘對戰表，未排除彼此對戰造成的不可能組合，也不處理同勝率時的官方排名規則。</p>
    </section>
  );
}
