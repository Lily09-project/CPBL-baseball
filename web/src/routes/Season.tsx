import { useState } from "react";
import { useDataset, useDocumentTitle } from "../app/hooks";
import { ChartFrame, Histogram, RangeBars } from "../components/charts";
import { ScrollRegion } from "../components/ScrollRegion";
import { SnapshotNotice } from "../components/SnapshotNotice";
import { Gate } from "../components/States";
import { DATA_FROZEN } from "../lib/dataPolicy";
import { formatMonthDay, formatPercent } from "../lib/format";
import { rankColour } from "../lib/palette";
import { leagueHeadline, rankByFirstPlace } from "../lib/insights";
import type { LeagueData, Provenance } from "../lib/types";
import "./Season.css";
import { Answer, PageHead } from "../components/PageHead";
import { SeasonScenario } from "../components/SeasonScenario";
import { ShareLink } from "../components/ShareLink";

function SeasonView({ league, provenance }: { league: LeagueData; provenance: Provenance }) {
  const teams = rankByFirstPlace(league.teams);
  const headline = leagueHeadline(league);
  const day = formatMonthDay(provenance.generated_at);
  /** A team counts as in the race from one simulated season in twenty. */
  const contenders = teams.filter((t) => t.simulation.first_place_probability >= 0.05);
  const [selected, setSelected] = useState(teams[0]?.team ?? "");
  const team = teams.find((t) => t.team === selected) ?? teams[0];
  const lo = Math.min(...teams.map((t) => t.simulation.current_wins)) - 1;
  const hi = Math.max(...teams.map((t) => t.simulation.projected_wins_p90)) + 1;

  return (
    <div className="stack">
      <PageHead title="季末戰績模擬" method="每隊的強弱用得分和失分推算（畢氏期望勝率），兩隊對戰誰會贏用 log5 公式計算，再一場一場抽籤打完剩下的賽程。">
        從 {day}的戰績出發，把剩下的比賽打 {league.simulations.toLocaleString()} 次，看誰最常拿第一。
      </PageHead>
      {headline && (
        <Answer title={`${day}當時，${contenders.length <= 1 ? `${headline.leader.team}幾乎確定拿下半季第一`
          : contenders.length === 2 ? "第一名幾乎是兩隊的事" : `還有 ${contenders.length} 隊有機會拿第一`}`}>
          <span data-testid="season-takeaway">
            <strong>{headline.leader.team}</strong>當時 {headline.leader.simulation.current_wins} 勝、剩 {headline.leader.simulation.games_remaining} 場，在 {headline.simulations.toLocaleString()} 次模擬中有{" "}
            <strong>{formatPercent(headline.leader.simulation.first_place_probability, 1)}</strong> 拿下半季第一
            {headline.runnerUp ? `；最大威脅是${headline.runnerUp.team}（${formatPercent(headline.runnerUp.simulation.first_place_probability, 1)}）` : ""}
            {headline.shutOut.length > 0 ? `。${headline.shutOut.length} 隊在所有模擬中都沒拿到第一。` : "。"}
          </span>
        </Answer>
      )}

      <section className="card odds" aria-labelledby="odds-title">
        <h2 id="odds-title">{day}當時，拿下半季第一的機率</h2>
        <ul className="prob-list" data-testid="title-odds">
          {teams.map((t, rank) => (
            <li key={t.team} className={t.simulation.first_place_probability === 0 ? "prob-out" : undefined}>
              <span className="prob-rank" aria-hidden="true">
                {rank + 1}
              </span>
              <span className="prob-team">{t.team}</span>
              <span className="prob-track" aria-hidden="true">
                <span style={{ width: `${t.simulation.first_place_probability * 100}%`, background: rankColour(rank, t.simulation.first_place_probability) }} />
              </span>
              <strong className="prob-value">{formatPercent(t.simulation.first_place_probability, 1)}</strong>
            </li>
          ))}
        </ul>
        <p className="muted small">依勝率排名（和局不計），同勝率並列第一時平分機率，因此全部加總恰好為 100%。種子 {league.seed}，可完全重現。</p>
        <ShareLink path="season" />
      </section>

      <details className="method-notes" data-testid="method-notes">
        <summary>
          <span className="method-title">方法與限制</span>
          <span className="method-chips">
            {DATA_FROZEN && <span className="method-chip method-chip-frozen">資料已凍結</span>}
            <span className="method-chip">情境分析</span>
            {headline?.leader.simulation.first_place_mc_se != null && (
              <span className="method-chip">標準誤 {(100 * headline.leader.simulation.first_place_mc_se).toFixed(2)} 個百分點</span>
            )}
          </span>
        </summary>
        <div className="method-body">
          <SnapshotNotice provenance={provenance} />
          <p className="notice">
            <strong>假設：</strong>每個半季每隊共 {league.segment_games} 場（中職半季制）；官方剩餘賽程不在公開快照中，因此依剩餘場數平均配對對手，配不到的場次以聯盟平均對手計算。結果是情境分析，不是官方預測。
          </p>
          {headline?.leader.simulation.first_place_mc_se != null && (
            <p className="notice">
              <strong>模擬誤差：</strong>領先隊第一名機率的模擬標準誤約 {(100 * headline.leader.simulation.first_place_mc_se).toFixed(2)} 個百分點，僅衡量隨機抽樣誤差，未含賽程與實力估計的不確定性。
            </p>
          )}
        </div>
      </details>

      <section className="grid grid-2">
        <div className="card">
          <ChartFrame
            title="最終勝場預估（｜快照時勝場 ● 中位數 ▬ 80% 區間）"
            summary={teams.map((t) => `${t.team} 預估 ${t.simulation.projected_wins_p50} 勝`).join("，")}
            table={<SeasonTable league={league} />}
          >
            <RangeBars
              domain={[lo, hi]}
              rows={teams.map((t, rank) => ({
                key: t.team,
                label: t.team,
                low: t.simulation.projected_wins_p10,
                high: t.simulation.projected_wins_p90,
                mid: t.simulation.projected_wins_p50,
                current: t.simulation.current_wins,
                colour: rankColour(rank, t.simulation.first_place_probability),
                muted: t.simulation.first_place_probability === 0,
              }))}
            />
          </ChartFrame>
          {headline && (
            <p className="range-lead" data-testid="range-lead">
              <strong>{headline.leader.team}</strong>：中位數 {headline.leader.simulation.projected_wins_p50} 勝，80% 的模擬落在 {headline.leader.simulation.projected_wins_p10}–{headline.leader.simulation.projected_wins_p90} 勝
            </p>
          )}
          <p className="muted small chart-guide">怎麼讀：直線是快照當時的勝場，圓點是模擬的中位數，長條涵蓋 80% 的模擬結果（顏色與上方機率相同，無緣第一的球隊為灰色）；長條越短，代表剩餘場次越少、結局越確定。</p>
        </div>
        <div className="card">
          <div className="field">
            <label htmlFor="season-team">檢視球隊</label>
            <select id="season-team" className="input" value={team?.team} onChange={(e) => setSelected(e.target.value)}>
              {teams.map((t) => (
                <option key={t.team} value={t.team}>
                  {t.team}
                </option>
              ))}
            </select>
          </div>
          {team && (
            <ChartFrame
              title={`${team.team}：快照時剩餘 ${team.simulation.games_remaining} 場的額外勝場分布`}
              summary={`平均再贏 ${(team.simulation.projected_wins_mean - team.simulation.current_wins).toFixed(1)} 場`}
              table={
                <table>
                  <thead>
                    <tr>
                      <th scope="col">再贏場數</th>
                      <th scope="col" className="num">模擬次數</th>
                    </tr>
                  </thead>
                  <tbody>
                    {team.simulation.additional_wins_histogram.map((c, i) => (
                      <tr key={i}>
                        <th scope="row">{i}</th>
                        <td className="num">{c}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              }
            >
              {team.simulation.games_remaining > 0 ? (
                <Histogram counts={team.simulation.additional_wins_histogram} labels={team.simulation.additional_wins_histogram.map((_, i) => String(i))} />
              ) : (
                <p className="muted">快照當時這支球隊已打完這個半季。</p>
              )}
            </ChartFrame>
          )}
        </div>
      </section>

      <SeasonScenario teams={league.teams} />

      <section className="card">
        <h2>完整數據</h2>
        <ScrollRegion label="季末模擬完整數據">
          <SeasonTable league={league} />
        </ScrollRegion>
      </section>
    </div>
  );
}

function SeasonTable({ league }: { league: LeagueData }) {
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">球隊</th>
          <th scope="col" className="num">快照時勝場</th>
          <th scope="col" className="num">剩餘</th>
          <th scope="col" className="num">真實強度</th>
          <th scope="col" className="num">預估勝場</th>
          <th scope="col" className="num">80% 區間</th>
          <th scope="col" className="num">半季第一機率</th>
        </tr>
      </thead>
      <tbody>
        {league.teams.map((t) => (
          <tr key={t.team}>
            <th scope="row">{t.team}</th>
            <td className="num">{t.simulation.current_wins}</td>
            <td className="num">{t.simulation.games_remaining}</td>
            {/* Strength is the Pythagorean win% (stored with an extra digit); show the same rounded figure as the home standings. */}
            <td className="num">{t.pythag_win_pct.toFixed(3)}</td>
            <td className="num">{t.simulation.projected_wins_mean.toFixed(1)}</td>
            <td className="num">
              {t.simulation.projected_wins_p10}–{t.simulation.projected_wins_p90}
            </td>
            <td className="num">{formatPercent(t.simulation.first_place_probability, 1)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function Season() {
  useDocumentTitle("季末戰績模擬");
  const league = useDataset("league.json");
  const provenance = useDataset("provenance.json");
  return (
    <div className="page">
      <Gate<[LeagueData, Provenance]> states={[league, provenance]} heading="季末戰績模擬">{(l, p) => <SeasonView league={l} provenance={p} />}</Gate>
    </div>
  );
}
