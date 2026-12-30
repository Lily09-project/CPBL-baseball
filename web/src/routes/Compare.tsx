import { useState } from "react";
import { useDataset, useDocumentTitle, useRoute } from "../app/hooks";
import { ChartFrame, PercentileBar } from "../components/charts";
import { TrendCompare } from "../components/TrendCompare";
import { PlayerRadar } from "../components/PlayerRadar";
import { ScrollRegion } from "../components/ScrollRegion";
import { EmptyState, Gate } from "../components/States";
import { addToComparison, comparisonCsv, comparisonInterval, comparisonJson, MAX_COMPARE, removeFromComparison } from "../lib/compare";
import { downloadText } from "../lib/csv";
import { playerDetailsFile } from "../lib/data";
import { formatDate, formatMetric } from "../lib/format";
import { rankColour } from "../lib/palette";
import { leagueBaseline, PLUS_LABEL, plusScore } from "../lib/plus";
import { routeToHash } from "../lib/router";
import type { LeagueData, MetricDefinition, PlayerDetail, PlayerType, Provenance } from "../lib/types";
import "./Compare.css";
import { Answer, PageHead } from "../components/PageHead";

function CompareView({ details, league, provenance, type, ids }: { details: Record<string, PlayerDetail>; league: LeagueData; provenance: Provenance; type: PlayerType; ids: string[] }) {
  const [, navigate] = useRoute();
  const players = ids.map((id) => details[`${id}:${type}`]).filter((p): p is PlayerDetail => Boolean(p));
  const baseline = leagueBaseline(Object.values(details));
  const unknown = ids.length - players.length;
  const definitions = league.metric_definitions[type];
  // How many metrics each player leads outright, by league percentile.
  const leaders = players.map((player) => ({
    player,
    metrics: definitions.filter((d) => {
      const own = player.percentiles[d.key];
      return own != null && players.some(p => p !== player && p.percentiles[d.key] != null) && players.every((p) => p === player || (p.percentiles[d.key] ?? -1) < own);
    }),
  }));
  const wins = leaders.map(({ player, metrics }) => ({ player, wins: metrics.length }));
  const front = wins.filter((w) => w.wins === Math.max(...wins.map((x) => x.wins)));
  const [matching, setMatching] = useState(false);
  const anchor = players[0];
  const candidates = Object.values(details)
    .filter((p) => p.type === type && p.qualified && !ids.includes(p.player_id))
    .filter((p) => !matching || !anchor || p.position === anchor.position)
    .sort((a, b) => a.team.localeCompare(b.team, "zh-Hant") || b.trials - a.trials);
  const go = (next: string[], nextType: PlayerType = type) => navigate({ name: "compare", type: nextType, ids: next }, { replace: true });
  // File names carry the snapshot's Taipei calendar date, the date shown everywhere else.
  const stamp = formatDate(provenance.generated_at);

  return (
    <div className="stack">
      <PageHead title="球員並列比較">並排比較最多 {MAX_COMPARE} 名同類型球員。</PageHead>
      {players.length > 1 && (
        <Answer title={front.length === 1 && front[0]!.wins > 0 ? `${front[0]!.player.name}領先最多，${definitions.length} 項裡有 ${front[0]!.wins} 項最好` : "各有領先，沒有人全面勝出"}>
          以聯盟百分位比較，同分不計。{players.some((p) => !p.qualified) && "其中有小樣本球員，數字較不穩定。"}
        </Answer>
      )}

      <section className="controls-row" aria-label="選擇球員">
        <fieldset className="segmented">
          <legend className="label">球員類型</legend>
          {(["batter", "pitcher"] as const).map((t) => (
            <label key={t}>
              <input type="radio" name="ctype" checked={type === t} onChange={() => go([], t)} />
              <span>{t === "batter" ? "打者" : "投手"}</span>
            </label>
          ))}
        </fieldset>
        <div className="field">
          <label htmlFor="add-player">加入球員</label>
          {anchor?.position && <label className="small"><input type="checkbox" checked={matching} onChange={e => setMatching(e.target.checked)} /> 只看同守位或角色（{anchor.position}）</label>}
          <select id="add-player" className="input" value="" onChange={(e) => e.target.value && go(addToComparison(players.map((p) => p.player_id), e.target.value))} disabled={candidates.length === 0}>
            <option value="">{players.length >= MAX_COMPARE ? `已達 ${MAX_COMPARE} 人（加入會取代最早的）` : "選擇球員…"}</option>
            {candidates.map((p) => (
              <option key={p.player_id} value={p.player_id}>
                {p.team}・{p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="row export">
          <button type="button" className="btn" disabled={players.length === 0} onClick={() => downloadText(`cpbl-compare-${stamp}.csv`, comparisonCsv(players, definitions), "text/csv;charset=utf-8")}>
            匯出 CSV
          </button>
          <button type="button" className="btn" disabled={players.length === 0} onClick={() => downloadText(`cpbl-compare-${stamp}.json`, comparisonJson(players, provenance.snapshot_id), "application/json")}>
            匯出 JSON
          </button>
        </div>
      </section>

      {unknown > 0 && (
        <p className="notice notice-warn" role="status">
          網址裡有 {unknown} 個{type === "batter" ? "打者" : "投手"}代碼找不到對應的球員，已略過。
        </p>
      )}
      {players.length === 0 ? (
        <EmptyState kicker="尚未選擇" title="還沒有選擇球員">
          <p>從上方選單加入球員，或在球員檔案按「與相似球員比較」。</p>
        </EmptyState>
      ) : (
        <>
          {players.length > 1 && <PercentileDots players={players} definitions={definitions} />}
          {players.length > 1 && (
            <section className="card compare-summary" aria-labelledby="compare-summary-title">
              <h2 id="compare-summary-title">同指標並列比較</h2>
              <ul aria-label="各球員領先項目">
                {leaders.map(({ player, metrics }) => <li key={player.player_id}>
                  <strong>{player.name}</strong> {metrics.map((metric) => metric.label).join("、") || "沒有單獨領先的項目"}
                </li>)}
              </ul>
              <ScrollRegion label="球員指標比較表">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">指標</th>
                      {players.map((player) => (
                        <th key={player.player_id} scope="col" className="num">
                          {player.name}
                          <span className="muted small">{player.team}</span>
                          <span className="muted small">{player.trials.toLocaleString("zh-TW")} {type === "batter" ? "打席" : "對戰打者"}{player.qualified ? "" : "・小樣本"}</span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {definitions.map((metric) => (
                      <tr key={metric.key}>
                        <th scope="row">{metric.label}</th>
                        {players.map((player) => {
                          const interval = comparisonInterval(player, metric.key);
                          const show = (value: number | null | undefined) => formatMetric(value, metric.fmt);
                          return (
                            <td key={player.player_id} className="num compare-reading">
                              {interval ? (
                                <>
                                  <span><strong>{show(interval.mean)}</strong> 估計</span>
                                  <span className="muted small">原始 {show(interval.raw)}</span>
                                  <span className="muted small">80% 區間 {interval.low === null || interval.high === null ? "—" : `${show(interval.low)}–${show(interval.high)}`}</span>
                                </>
                              ) : show(player.metrics[metric.key])}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                    <tr data-testid="plus-row">
                      <th scope="row">{PLUS_LABEL[type]}</th>
                      {players.map((player) => {
                        const plus = plusScore(player, baseline);
                        return <td key={player.player_id} className="num">{plus === null ? "—" : Math.round(plus)}</td>;
                      })}
                    </tr>
                  </tbody>
                </table>
              </ScrollRegion>
              <p className="muted small">{PLUS_LABEL[type]}：100 為聯盟平均，越高越好，未做球場修正。</p>
            </section>
          )}
          <PlayerRadar players={players} definitions={definitions} />
          {players.length > 1 && <TrendCompare players={players} />}
          <section className="compare-grid" style={{ ["--cols" as string]: players.length }} data-testid="compare-grid" aria-label="各球員的完整百分位">
            {players.map((p) => (
              <article key={p.player_id} className="card compare-card">
                <header>
                  <h2>
                    <a href={routeToHash({ name: "player", type, id: p.player_id })}>{p.name}</a>
                  </h2>
                  <p className="muted">
                    {p.team}・{p.trials} {type === "batter" ? "打席" : "對戰打者"}
                    {!p.qualified && "・小樣本"}
                  </p>
                  <button type="button" className="btn" onClick={() => {
                      // The card (and this button) is about to disappear; keep keyboard focus on the page.
                      document.getElementById("add-player")?.focus();
                      go(removeFromComparison(ids, p.player_id));
                    }} aria-label={`從比較中移除 ${p.name}`}>
                    移除
                  </button>
                </header>
                <div className="pbars">
                  {definitions.map((d) => (
                    <PercentileBar key={d.key} label={`${d.label}：${formatMetric(p.metrics[d.key], d.fmt)}`} value={p.percentiles[d.key] ?? null} />
                  ))}
                </div>
              </article>
            ))}
          </section>
        </>
      )}
    </div>
  );
}

const SHAPES = ["circle", "square", "diamond"] as const;

/**
 * One 0–100 percentile track per metric with one marker per player, so who is
 * higher reads at a glance. Percentiles already point "better is right" (a low
 * strikeout rate ranks high). Markers that would overlap are nudged apart.
 */
function PercentileDots({ players, definitions }: { players: PlayerDetail[]; definitions: MetricDefinition[] }) {
  const mark = (i: number) => ({ shape: SHAPES[i % SHAPES.length]!, colour: rankColour(i) });
  return (
    <section className="card compare-dots" aria-labelledby="compare-dots-title">
      <h2 id="compare-dots-title">聯盟百分位一覽</h2>
      <p className="dots-legend" aria-hidden="true">
        {players.map((p, i) => (
          <span key={p.player_id}>
            <i className={`dot dot-${mark(i).shape}`} style={{ background: mark(i).colour }} />
            {p.name}
          </span>
        ))}
      </p>
      <ChartFrame
        title="越右越好（PR 50＝聯盟中位數）"
        summary={definitions.map((d) => `${d.label}：${players.map((p) => `${p.name} PR ${p.percentiles[d.key] === undefined ? "無" : Math.round(p.percentiles[d.key]!)}`).join("、")}`).join("；")}
        table={
          <table>
            <thead>
              <tr>
                <th scope="col">指標</th>
                {players.map((p) => <th key={p.player_id} scope="col" className="num">{p.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {definitions.map((d) => (
                <tr key={d.key}>
                  <th scope="row">{d.label}</th>
                  {players.map((p) => (
                    <td key={p.player_id} className="num">
                      {formatMetric(p.metrics[d.key], d.fmt)}（PR {p.percentiles[d.key] === undefined ? "—" : Math.round(p.percentiles[d.key]!)}）
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        }
      >
        <ul className="dots-rows">
          {definitions.map((d) => {
            const placed = players.map((p, i) => ({ i, v: p.percentiles[d.key] })).filter((m): m is { i: number; v: number } => typeof m.v === "number");
            const sorted = [...placed].sort((a, b) => a.v - b.v);
            const offset = new Map<number, number>();
            sorted.forEach((m, k) => {
              const close = sorted.some((o, j) => j !== k && Math.abs(o.v - m.v) < 4);
              offset.set(m.i, close ? [0, -9, 9][k % 3]! : 0);
            });
            return (
              <li key={d.key}>
                <span className="dots-label">{d.label}</span>
                <span className="dots-track">
                  <span className="dots-mid" />
                  {placed.map((m) => (
                    <i key={m.i} className={`dot dot-${mark(m.i).shape}`} style={{ left: `${m.v}%`, background: mark(m.i).colour, marginTop: offset.get(m.i) }} />
                  ))}
                </span>
                <span className="dots-values">
                  {players.map((p, i) => (
                    <span key={p.player_id} style={{ color: mark(i).colour }}>
                      <i className={`dot dot-${mark(i).shape} dot-small`} style={{ background: mark(i).colour }} />
                      {formatMetric(p.metrics[d.key], d.fmt)}
                    </span>
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="dots-axis"><span>PR 0</span><span>50</span><span>100</span></p>
      </ChartFrame>
    </section>
  );
}

export default function Compare({ type, ids }: { type: PlayerType; ids: string[] }) {
  useDocumentTitle("球員比較");
  const details = useDataset(playerDetailsFile(type));
  const league = useDataset("league.json");
  const provenance = useDataset("provenance.json");
  return (
    <div className="page">
      <Gate<[Record<string, PlayerDetail>, LeagueData, Provenance]> states={[details, league, provenance]} heading="球員並列比較">
        {(d, l, p) => <CompareView details={d} league={l} provenance={p} type={type} ids={ids} />}
      </Gate>
    </div>
  );
}
