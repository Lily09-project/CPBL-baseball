import { useMemo, useState } from "react";
import { useDataset, useDocumentTitle, useRoute } from "../app/hooks";
import { ChartFrame, DivergingBars } from "../components/charts";
import { Answer, PageHead } from "../components/PageHead";
import { ScrollRegion } from "../components/ScrollRegion";
import { SnapshotNotice } from "../components/SnapshotNotice";
import { Gate } from "../components/States";
import { downloadText, toCsv } from "../lib/csv";
import { formatDate, formatMonthDay, formatPercent, formatSigned } from "../lib/format";
import { routeToHash } from "../lib/router";
import { rankOf, teamTotals, type TeamTotals } from "../lib/teams";
import type { LeagueData, PlayerDetail, Provenance } from "../lib/types";
import "./Teams.css";

type Details = Record<string, PlayerDetail>;
interface Column { key: string; label: string; high: boolean; value: (t: TeamTotals) => number | null; show: (v: number) => string }

const rate = (v: number) => v.toFixed(3).replace(/^0/, "");
const two = (v: number) => v.toFixed(2);
const pct = (v: number) => formatPercent(v, 1);
const BATTING: Column[] = [
  { key: "avg", label: "打擊率", high: true, value: (t) => t.batting.avg, show: rate },
  { key: "on_base", label: "上壘率（每打席）", high: true, value: (t) => t.batting.onBase, show: rate },
  { key: "slg", label: "長打率", high: true, value: (t) => t.batting.slg, show: rate },
  { key: "hr_rate", label: "全壘打率", high: true, value: (t) => t.batting.hrRate, show: pct },
  { key: "bb_rate", label: "保送率", high: true, value: (t) => t.batting.bbRate, show: pct },
  { key: "k_rate", label: "三振率", high: false, value: (t) => t.batting.kRate, show: pct },
  { key: "steals", label: "盜壘", high: true, value: (t) => t.batting.steals, show: String },
];
const PITCHING: Column[] = [
  { key: "era", label: "防禦率", high: false, value: (t) => t.pitching.era, show: two },
  { key: "fip", label: "FIP", high: false, value: (t) => t.pitching.fip, show: two },
  { key: "whip", label: "WHIP", high: false, value: (t) => t.pitching.whip, show: two },
  { key: "k_rate_against", label: "奪三振率", high: true, value: (t) => t.pitching.kRate, show: pct },
  { key: "bb_rate_against", label: "被保送率", high: false, value: (t) => t.pitching.bbRate, show: pct },
  { key: "hr_rate_against", label: "被全壘打率", high: false, value: (t) => t.pitching.hrRate, show: pct },
];

function StatTable({ caption, columns, totals, league, testId }: { caption: string; columns: Column[]; totals: TeamTotals[]; league: TeamTotals; testId: string }) {
  return (
    <ScrollRegion label={caption}>
      <table data-testid={testId}>
        <thead><tr><th scope="col">球隊</th>{columns.map((c) => <th scope="col" className="num" key={c.key}>{c.label}</th>)}</tr></thead>
        <tbody>
          {totals.map((t) => (
            <tr key={t.team}>
              <th scope="row"><a href={routeToHash({ name: "team", team: t.team })}>{t.team}</a></th>
              {columns.map((c) => {
                const value = c.value(t);
                const rank = rankOf(value, totals.map(c.value), c.high);
                return <td className="num" key={c.key} data-best={rank === 1 || undefined}>{value === null ? "—" : c.show(value)}{rank !== null && <span className="team-rank">第 {rank}</span>}</td>;
              })}
            </tr>
          ))}
          {/* A season total of steals has no league average worth showing beside team totals. */}
          <tr className="league-row"><th scope="row">全聯盟</th>{columns.map((c) => { const v = c.key === "steals" ? null : c.value(league); return <td className="num" key={c.key}>{v === null ? "—" : c.show(v)}</td>; })}</tr>
        </tbody>
      </table>
    </ScrollRegion>
  );
}

function TeamComparison({ totals, stamp }: { totals: TeamTotals[]; stamp: string }) {
  const [route, navigate] = useRoute();
  if (route.name !== "teams" || totals.length < 2) return null;
  const left = totals.find((team) => team.team === route.left) ?? totals[0]!;
  const right = totals.find((team) => team.team === route.right && team !== left) ?? totals.find((team) => team !== left)!;
  const update = (a: TeamTotals, b: TeamTotals) =>
    navigate({ name: "teams", left: a.team, right: b.team }, { replace: true });
  const options = totals.map((t) => <option key={t.team}>{t.team}</option>);
  const sections = [{ label: "打擊", columns: BATTING }, { label: "投球", columns: PITCHING }];
  const rows = sections.flatMap(({ label, columns }) => columns.map(column => {
    const a = column.value(left), b = column.value(right);
    return { label, column, a, b, leader: a === null || b === null ? "—" : a === b ? "並列" : (column.high ? a > b : a < b) ? left.team : right.team };
  }));
  return (
    <details className="card team-comparison" open={Boolean(route.left && left.team === route.left) || undefined}>
      <summary>選兩隊並排比較</summary>
      <p className="small muted">快照 {stamp}。以目前名單加總球員全季成績。</p>
      <div className="row">
        <label className="field">球隊 A<select className="input" value={left.team} onChange={(event) => {
          const picked = totals.find((t) => t.team === event.target.value);
          if (picked) update(picked, picked === right ? left : right);
        }}>{options}</select></label>
        <label className="field">球隊 B<select className="input" value={right.team} onChange={(event) => {
          const picked = totals.find((t) => t.team === event.target.value);
          if (picked) update(picked === left ? right : left, picked);
        }}>{options}</select></label>
        <button className="btn" type="button" onClick={() => update(right, left)}>交換球隊</button>
      </div>
      <ScrollRegion label="兩隊攻守數據">
        <table data-testid="team-head-to-head">
          <thead><tr><th scope="col">指標</th><th scope="col">{left.team}</th><th scope="col">{right.team}</th><th scope="col">表現較佳</th></tr></thead>
          <tbody>{rows.map(({ label, column, a, b, leader }) => (
            <tr key={column.key}><th scope="row">{label} · {column.label}</th>
              <td className="num">{a === null ? "—" : column.show(a)}</td><td className="num">{b === null ? "—" : column.show(b)}</td><td>{leader}</td></tr>
          ))}</tbody>
        </table>
      </ScrollRegion>
    </details>
  );
}

const RADAR_COLUMNS = [...BATTING.slice(0, 3), ...PITCHING.slice(0, 3)];

function TeamRadar({ totals, league }: { totals: TeamTotals[]; league: TeamTotals }) {
  const [picked, setPicked] = useState("");
  const [opponent, setOpponent] = useState("");
  const [weakOnly, setWeakOnly] = useState(false);
  const columns = useMemo(() => RADAR_COLUMNS.map(column => ({ column, all: totals.map(column.value) })), [totals]);
  const team = totals.find((item) => item.team === picked) ?? totals[0];
  if (!team) return null;
  const rival = totals.find((item) => item.team === opponent && item !== team);
  const axes = columns.map(({column, all}) => {
    const value = column.value(team);
    const average = column.value(league);
    const rank = rankOf(value, all, column.high);
    const count = all.filter((number) => number !== null).length;
    const weak = value !== null && average !== null && (column.high ? value < average : value > average);
    const other = rival ? column.value(rival) : null;
    const normalize = (place: number | null) => place === null ? null : count === 1 ? 1 : (count - place) / (count - 1);
    return { column, value, average, rank, weak, other, score: normalize(rank), rivalScore: normalize(rankOf(other, all, column.high)) };
  });
  const weaknesses = axes.filter((axis) => axis.weak);
  function shape(scores: readonly number[]) {
    return scores.map((score, index) => {
      const angle = index * Math.PI / 3 - Math.PI / 2;
      return (50 + 48 * score * Math.cos(angle)) + "% " + (50 + 48 * score * Math.sin(angle)) + "%";
    }).join(", ");
  }
  return <section className="card stack" aria-label="球隊戰力雷達圖">
    <h2>球隊戰力雷達圖</h2>
    <label className="field">選擇雷達圖球隊<select className="input" value={team.team} onChange={(event) => setPicked(event.target.value)}>
      {totals.map((item) => <option key={item.team}>{item.team}</option>)}
    </select></label>
    <label className="field">疊加比較球隊
      <select className="input" value={rival?.team ?? ""} onChange={(event) => setOpponent(event.target.value)}>
        <option value="">單隊模式</option>
        {totals.filter((item) => item !== team).map((item) => <option key={item.team}>{item.team}</option>)}
      </select>
    </label>
    {rival && <p className="radar-key"><strong>◆ {team.team}</strong> <span>● {rival.team}</span> 名次與弱項以 {team.team} 為準。</p>}
    {axes.every(({ score }) => score !== null) && <div aria-hidden="true" className="team-radar">
      {[1, 0.75, 0.5, 0.25].map((level) => <span key={level} style={{ clipPath: "polygon(" + shape(axes.map(() => level)) + ")" }} />)}
      <span className="team-radar-values" style={{ clipPath: "polygon(" + shape(axes.map(({ score }) => score!)) + ")" }} />
      {rival && axes.every(({ rivalScore }) => rivalScore !== null) &&
        <span className="rival-values" style={{ clipPath: "polygon(" + shape(axes.map(({ rivalScore }) => rivalScore!)) + ")" }} />}
    </div>}
    {rival && axes.some((axis) => axis.rivalScore === null || axis.score === null) && <p>指標不足，請用下表比較。</p>}
    <p className="small muted">從正上方順時針依下表排序。越靠外代表聯盟名次越前。弱項依數值方向與聯盟整體比較。</p>
    <label><input type="checkbox" checked={weakOnly} onChange={(event) => setWeakOnly(event.target.checked)} /> 只看弱項（{weaknesses.length}）</label>
    {weakOnly && <p role="status">{weaknesses.length ? "下表只列弱項，雷達圖仍顯示全部六項。" : "可比較的指標中沒有弱項。"}</p>}
    <ScrollRegion label="聯盟對照">
      <table><thead><tr><th scope="col">指標</th><th scope="col">{team.team}</th>{rival && <th scope="col">{rival.team}</th>}<th scope="col">全聯盟</th><th scope="col">名次</th><th scope="col">判讀</th></tr></thead>
        <tbody>{(weakOnly ? weaknesses : axes).map(({ column, value, average, rank, weak, other }) => <tr key={column.key}>
          <th scope="row">{column.label}</th>
          <td>{value === null ? "—" : column.show(value)}</td>
          {rival && <td>{other === null ? "—" : column.show(other)}</td>}
          <td>{average === null ? "—" : column.show(average)}</td>
          <td>{rank ?? "—"}</td>
          <td>{value === null || average === null ? "資料不足" : value === average ? "與聯盟相同" : weak ? <strong>弱項</strong> : "優於聯盟"}</td>
        </tr>)}</tbody>
      </table>
    </ScrollRegion>
  </section>;
}

function TeamsView({ league, batters, pitchers, provenance }: { league: LeagueData; batters: Details; pitchers: Details; provenance: Provenance }) {
  const bats = Object.values(batters), arms = Object.values(pitchers);
  const total = (team: string, match: (p: PlayerDetail) => boolean) => teamTotals(team, bats.filter(match), arms.filter(match), league.pitching.fip_constant);
  const totals = league.teams.map((t) => total(t.team, (p) => p.team === t.team));
  const all = total("全聯盟", () => true);
  const perGame = league.teams.map((t) => ({ team: t.team, scored: t.runs_scored / t.games, allowed: t.runs_allowed / t.games }));
  const attack = [...perGame].sort((a, b) => b.scored - a.scored)[0]!;
  const defence = [...perGame].sort((a, b) => a.allowed - b.allowed)[0]!;
  const bars = (key: "scored" | "allowed") => perGame
    .map((t) => ({ key: t.team, label: t.team, value: key === "scored" ? t.scored - league.runs_per_game : league.runs_per_game - t.allowed }))
    .sort((a, b) => b.value - a.value);
  const table = <table><thead><tr><th scope="col">球隊</th><th scope="col" className="num">每場得分</th><th scope="col" className="num">每場失分</th></tr></thead>
    <tbody>{perGame.map((t) => <tr key={t.team}><th scope="row">{t.team}</th><td className="num">{t.scored.toFixed(2)}</td><td className="num">{t.allowed.toFixed(2)}</td></tr>)}</tbody></table>;

  return (
    <div className="stack">
      <PageHead title="各隊攻守比較" />
      <Answer title={attack.team === defence.team ? `${attack.team}，攻守都是第一` : `${attack.team}靠打，${defence.team}靠守`}>
        <span data-testid="teams-takeaway">{formatMonthDay(provenance.generated_at)}當時，半季每場得分最多的是<strong>{attack.team}</strong>（{attack.scored.toFixed(2)} 分），失分最少的是<strong>{defence.team}</strong>（{defence.allowed.toFixed(2)} 分）。</span>
      </Answer>
      <SnapshotNotice provenance={provenance} />
      <section className="grid grid-2">
        <div className="card"><ChartFrame title="得分：每場比聯盟平均多幾分（半季）" summary={bars("scored").map((r) => `${r.label} ${formatSigned(r.value, 2)}`).join("、")} table={table}>
          <DivergingBars rows={bars("scored")} format={(v) => formatSigned(v, 2)} /></ChartFrame></div>
        <div className="card"><ChartFrame title="失分：每場比聯盟平均少幾分（半季）" summary={bars("allowed").map((r) => `${r.label} ${formatSigned(r.value, 2)}`).join("、")} table={table}>
          <DivergingBars rows={bars("allowed")} format={(v) => formatSigned(v, 2)} /></ChartFrame></div>
      </section>
      <TeamComparison totals={totals} stamp={formatDate(provenance.generated_at)} />
      <TeamRadar totals={totals} league={all} />
      <section className="card"><h2>打擊</h2><StatTable caption="各隊打擊成績" columns={BATTING} totals={totals} league={all} testId="team-batting" /></section>
      <section className="card"><h2>投球</h2><StatTable caption="各隊投球成績" columns={PITCHING} totals={totals} league={all} testId="team-pitching" />
        <button type="button" className="btn" onClick={() => downloadText(`cpbl-teams-${formatDate(provenance.generated_at)}.csv`, toCsv(
          ["team", ...[...BATTING, ...PITCHING].map((c) => c.key)],
          totals.map((t) => ({ team: t.team, ...Object.fromEntries([...BATTING, ...PITCHING].map((c) => [c.key, c.value(t)])) })),
        ), "text/csv;charset=utf-8")}>匯出 CSV</button>
      </section>
      <section className="card"><h2>怎麼讀</h2>
        <ul>
          <li>得失分是半季戰績。打擊與投球表由球員的<strong>全季</strong>累積數據加總後重算，兩者期間不同，不要直接對照。</li>
          <li>球員算在快照當時所屬的球隊，季中轉隊者的全季成績都計入現在的球隊。</li>
          <li>公開快照沒有逐場紀錄，因此無法提供近 7、15、30 場、主客場或對戰成績。</li>
        </ul>
        <p>看單一球隊：{league.teams.map((t) => <a key={t.team} className="team-link" href={routeToHash({ name: "team", team: t.team })}>{t.team}</a>)}</p>
      </section>
    </div>
  );
}

export default function Teams() {
  useDocumentTitle("各隊攻守比較");
  const league = useDataset("league.json");
  const batters = useDataset("player-details-batter.json");
  const pitchers = useDataset("player-details-pitcher.json");
  const provenance = useDataset("provenance.json");
  return (
    <div className="page">
      <Gate<[LeagueData, Details, Details, Provenance]> states={[league, batters, pitchers, provenance]} heading="各隊攻守比較">
        {(l, b, p, v) => <TeamsView league={l} batters={b} pitchers={p} provenance={v} />}
      </Gate>
    </div>
  );
}
