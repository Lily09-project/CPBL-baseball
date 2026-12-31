import { Scout } from "../components/Scout";
import { dailySeries, dayNumber } from "../lib/trajectory";
import { Shortlist } from "../components/Shortlist";
import { useState } from "react";
import { useDataset, useDocumentTitle } from "../app/hooks";
import { ChartFrame, ContributionBars, IntervalPlot, PercentileBar, TrendLine } from "../components/charts";
import { FavouriteButton } from "../components/FavouriteButton";
import { PlayerCard } from "../components/PlayerCard";
import { ScrollRegion } from "../components/ScrollRegion";
import { EmptyState, Gate } from "../components/States";
import { playerDetailsFile } from "../lib/data";
import { formatDate, formatInnings, formatMetric, formatSigned } from "../lib/format";
import { FAVOURITE_LIMIT, favouriteKey } from "../lib/favourites";
import { leagueBaseline, PLUS_LABEL, plusScore } from "../lib/plus";
import { routeToHash } from "../lib/router";
import type { LeagueData, PlayerDetail, PlayerType } from "../lib/types";
import { QUALIFICATION_LABEL, TALENT_METRICS } from "./Talent";
import "./Player.css";
import { Icon } from "../components/Icon";
import { ShareLink } from "../components/ShareLink";

const TREND_LABEL = { improving: "上升", declining: "下滑", steady: "持平", insufficient: "資料不足" } as const;

const PROFILE_METRICS = {
  batter: ["obp_post", "iso", "bb_rate_post"],
  pitcher: ["k_rate_post", "bb_rate_post", "fip_post"],
} as const;

const BATTER_STATS: [string, string, "int" | "rate3"][] = [
  ["pa", "打席", "int"],
  ["hits", "安打", "int"],
  ["doubles", "二安", "int"],
  ["triples", "三安", "int"],
  ["home_runs", "全壘打", "int"],
  ["walks", "保送", "int"],
  ["strikeouts", "三振", "int"],
  ["stolen_bases", "盜壘", "int"],
  ["batting_average", "打擊率", "rate3"],
  ["obp", "上壘率", "rate3"],
  ["slg", "長打率", "rate3"],
  ["ops", "OPS", "rate3"],
];

const PITCHER_STATS: [string, string, "int" | "num2" | "ip"][] = [
  ["innings_pitched", "局數", "ip"],
  ["batters_faced", "面對打者（估計）", "int"],
  ["strikeouts", "三振", "int"],
  ["walks", "保送", "int"],
  ["home_runs_allowed", "被全壘打", "int"],
  ["era", "ERA", "num2"],
  ["fip", "FIP", "num2"],
  ["whip", "WHIP", "num2"],
];

const KEY_STATS = {
  batter: [
    { key: "obp", label: "上壘率", format: "rate3" },
    { key: "slg", label: "長打率", format: "rate3" },
    { key: "ops", label: "OPS", format: "rate3" },
  ],
  pitcher: [
    { key: "era", label: "ERA", format: "num2" },
    { key: "fip", label: "FIP", format: "num2" },
    { key: "whip", label: "WHIP", format: "num2" },
  ],
} as const;

function formatStat(value: number | null | undefined, kind: "int" | "rate3" | "num2" | "ip") {
  if (value === null || value === undefined) return "—";
  if (kind === "int") return String(Math.round(value));
  if (kind === "ip") return formatInnings(value);
  return kind === "rate3" ? formatMetric(value, "rate3") : value.toFixed(2);
}

function Profile({ player, league, details, capturedAt }: { player: PlayerDetail; league: LeagueData; details: Record<string, PlayerDetail>; capturedAt?: string }) {
  const snapshotDate = capturedAt && formatDate(capturedAt);
  const [focused, setFocused] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const definitions = league.metric_definitions[player.type];
  const featuredMetrics = PROFILE_METRICS[player.type].flatMap((key) => definitions.filter((metric) => metric.key === key));
  const labels = Object.fromEntries(definitions.map((d) => [d.key, d.label]));
  const unit = player.type === "batter" ? "打席" : "對戰打者";
  const plus = plusScore(player, leagueBaseline(Object.values(details)));
  const stats = player.type === "batter" ? BATTER_STATS : PITCHER_STATS;
  const trajectory = player.trajectory;
  const [range, setRange] = useState(0);
  const daily = dailySeries(trajectory.series);
  const last = daily.at(-1);
  const first = range && last
    ? daily.find((point) => dayNumber(point.t) >= dayNumber(last.t) - range)
    : daily[0];
  const change = first && last && first !== last ? last.v - first.v : null;
  const digits = trajectory.metric === "ops" ? 3 : 2;
  const trajectoryFmt = (v: number) => (trajectory.metric === "ops" ? formatMetric(v, "rate3") : v.toFixed(2));

  return (
    <div className="stack">
      <nav aria-label="麵包屑" className="crumbs">
        <a href={routeToHash({ name: "talent", type: player.type })}>真實實力</a> / <span aria-current="page">{player.name}</span>
      </nav>
      <header className="profile-head" data-role={player.type}>
        <div className="profile-identity">
          <span className="muted">
            <a href={routeToHash({ name: "team", team: player.team })}>{player.team}</a>
            {[player.position, player.type === "batter" ? "打者" : "投手"].filter((part, i, all) => part && all.indexOf(part) === i).map((part) => `・${part}`)}
          </span>
          <h1>{player.name}</h1>
          <div className="row profile-facts">
            <span className={player.qualified ? "badge badge-teal" : "badge"}>{player.qualified ? "達比較門檻" : "小樣本"}</span>
            <span className="badge">
              {player.trials} {unit}
            </span>
            <span className="muted small">比較門檻 {QUALIFICATION_LABEL[player.type]}</span>
          </div>
          <p className="profile-snapshot muted small">
            {snapshotDate && <>資料快照 <time dateTime={snapshotDate}>{snapshotDate}</time> · </>}
            快照軌跡 · {TREND_LABEL[trajectory.trend]}
          </p>
          <p className="muted small">{PLUS_LABEL[player.type]}：100 為聯盟平均，越高越好，未做球場修正。</p>
        </div>
        <dl className="profile-key-stats" aria-label="快照主要成績">
          {KEY_STATS[player.type].map(({ key, label, format }) => (
            <div key={key}>
              <dt>{label}</dt>
              <dd>{formatStat(player.stats[key], format)}</dd>
            </div>
          ))}
          <div>
            <dt>{PLUS_LABEL[player.type]}</dt>
            <dd data-testid="plus-score">{plus === null ? "—" : Math.round(plus)}</dd>
          </div>
        </dl>
        <div className="row player-actions">
          {player.type === "batter" ? (
            <a className="btn btn-primary" href={routeToHash({ name: "lineup", team: player.team, ids: [player.player_id] })}>
              <Icon name="diamond" size={18} />
              將球員帶入打線
            </a>
          ) : (
            <a className="btn btn-primary" href={routeToHash({ name: "lineup", pitcher: player.player_id })}>
              <Icon name="diamond" size={18} />
              在打線實驗室模擬
            </a>
          )}
          <FavouriteButton id={player.player_id} type={player.type} name={player.name} />
          <button className="btn player-more" type="button" aria-expanded={more} aria-controls="player-more" onClick={() => setMore(!more)}>{more ? "收合" : "更多"}</button>
          <div id="player-more" className="player-more-items" data-open={more || undefined}>
            {player.trials > 0 && (
              <a className="btn" href={routeToHash({ name: "matchup", [player.type]: player.player_id })}>
                <Icon name="bat" size={18} />
                打者對投手
              </a>
            )}
            <a className="btn" href={routeToHash({ name: "compare", type: player.type, ids: [player.player_id, ...player.similar.slice(0, 2).map((s) => s.player_id)] })}>
              <Icon name="compare" size={18} />
              與相似球員比較
            </a>
            <button className="btn" type="button" onClick={() => window.print()}>列印球探報告</button>
            <a className="btn" href={import.meta.env.BASE_URL + "decision-lab/?profile=" + player.type + "/" + encodeURIComponent(player.player_id)}>
              前往{player.type === "batter" ? "代打" : "換投"}評估
            </a>
            <ShareLink path={`player/${player.type}/${player.player_id}`} />
          </div>
        </div>
      </header>
      <Scout focus={player} metrics={definitions} players={Object.values(details).filter(p=>p.type===player.type)}/>
      <PlayerCard player={player} everyone={Object.values(details)} capturedAt={capturedAt} />
      <Shortlist key={player.type} storage={favouriteKey(player.type)}
        title={player.type === "batter" ? "收藏的打者" : "收藏的投手"}
        options={new Map(Object.values(details).filter(p => p.type === player.type).map(p => [p.player_id, p.name + " · " + p.team]))}
        current={[player.player_id, ...player.similar.slice(0, 2).map(p => p.player_id)].filter(id => details[id + ":" + player.type])}
        limit={FAVOURITE_LIMIT} action="比較前 3 位" destination={ids => routeToHash({ name: "compare", type: player.type, ids: ids.slice(0, 3) })} />

      {featuredMetrics.length > 0 && (
        <section className="profile-metrics" aria-labelledby="profile-metrics-title">
          <div className="profile-metrics-head">
            <h2 id="profile-metrics-title">球探重點</h2>
            <p className="muted small">PR 50 為合格球員中位數</p>
          </div>
          <div className="profile-metrics-grid">
            {featuredMetrics.map((metric) => (
              <div key={metric.key} className="profile-metric">
                <span className="profile-metric-label">{metric.label}</span>
                <strong className="profile-metric-value">{formatMetric(player.metrics[metric.key], metric.fmt)}</strong>
                <PercentileBar label="PR" value={player.percentiles[metric.key] ?? null} />
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="grid grid-2">
        <div className="card notes" data-testid="scouting-notes">
          <h2>球探摘要</h2>
          <p className="muted small">由規則自動產生，每一句都標示它依據的數據；沒有使用任何外部語言模型。</p>
          <ul>
            {player.notes.map((note, i) => (
              <li key={i}>
                <span>{note.text}</span>
                <span className="evidence">
                  {note.evidence.map((key) => (
                    <button
                      key={key}
                      type="button"
                      className="chip"
                      aria-pressed={focused === key}
                      onMouseEnter={() => setFocused(key)}
                      onMouseLeave={() => setFocused(null)}
                      onFocus={() => setFocused(key)}
                      onBlur={() => setFocused(null)}
                    >
                      依據：{labels[key] ?? (key === "similar" ? "相似球員" : key === "trials" ? "樣本數" : key.toUpperCase())}
                    </button>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="card">
          <h2>聯盟百分位</h2>
          {!player.qualified && <p className="muted small">小樣本的極端成績較不穩定，請優先參考收縮估計與區間。</p>}
          <p className="muted small">與達比較門檻的同類型球員相比（PR 50 = 聯盟中位數）。</p>
          <div className="pbars">
            {definitions.map((d) => (
              <div key={d.key} className={focused === d.key ? "pbar-focus" : undefined} data-metric={d.key}>
                <PercentileBar label={`${d.label}：${formatMetric(player.metrics[d.key], d.fmt)}`} value={player.percentiles[d.key] ?? null} />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid grid-2">
        <div className="card">
          <h2>真實實力區間</h2>
          <p className="muted small">◆ 原始值・● 收縮後估計・▬ 80% 可信區間・虛線為聯盟平均</p>
          <div className="talent-list">
            {TALENT_METRICS[player.type].map((m) => {
              const t = player.talent[m.key];
              if (!t || t.mean === null || t.low === null || t.high === null) return null;
              const fmt = (v: number) => formatMetric(v, m.fmt);
              return (
                <ChartFrame
                  key={m.key}
                  title={m.label}
                  summary={`原始 ${t.raw === null ? "無" : fmt(t.raw)}，收縮後 ${fmt(t.mean)}，區間 ${fmt(t.low)} 到 ${fmt(t.high)}`}
                  table={
                    <table>
                      <tbody>
                        <tr>
                          <th scope="row">原始</th>
                          <td className="num">{t.raw === null ? "—" : fmt(t.raw)}</td>
                        </tr>
                        <tr>
                          <th scope="row">收縮後</th>
                          <td className="num">{fmt(t.mean)}</td>
                        </tr>
                        <tr>
                          <th scope="row">80% 區間</th>
                          <td className="num">
                            {fmt(t.low)}–{fmt(t.high)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  }
                >
                  <IntervalPlot data={[{ key: m.key, label: fmt(t.mean), raw: t.raw, mean: t.mean, low: t.low, high: t.high }]} reference={league.priors[player.type][m.key]?.mean ?? t.mean} format={fmt} height={34} />
                </ChartFrame>
              );
            })}
          </div>
        </div>
        <div className="card">
          <h2>{trajectory.metric === "ops" ? "OPS" : "ERA"} 快照軌跡</h2>
          <div className="row">
            <label className="field">快照比較期間
              <select className="input" value={range} onChange={(event) => setRange(Number(event.target.value))}>
                <option value={0}>全部</option><option value={7}>最後 7 天</option><option value={14}>最後 14 天</option>
              </select>
            </label>
            <p aria-live="polite" data-testid="snapshot-change">
              {change === null ? "此期間沒有兩個不同日期的快照。"
                : <>{first!.t} 至 {last!.t}：{trajectoryFmt(first!.v)} → {trajectoryFmt(last!.v)}（{formatSigned(change, digits)}）。</>}
            </p>
          </div>
          <p className="muted small">比較的是同一賽季累積數值，ERA 下降代表失分率降低。最後 7 或 14 天以最後一筆快照日期為準。</p>
          {trajectory.series.length >= 2 ? (
            <ChartFrame
              title={`跨 ${trajectory.series.length} 份官方快照的 ${trajectory.metric === "ops" ? "OPS" : "ERA"}`}
              summary={`從 ${trajectoryFmt(trajectory.series[0]?.v ?? 0)} 到 ${trajectoryFmt(trajectory.series.at(-1)?.v ?? 0)}，判讀為${TREND_LABEL[trajectory.trend]}`}
              table={
                <table>
                  <thead>
                    <tr>
                      <th scope="col">日期</th>
                      <th scope="col" className="num">{trajectory.metric.toUpperCase()}</th>
                      <th scope="col" className="num">{player.type === "batter" ? "打席" : "局數"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trajectory.series.map((p, i) => (
                      <tr key={`${p.t}-${i}`}>
                        <th scope="row">{p.t}</th>
                        <td className="num">{trajectoryFmt(p.v)}</td>
                        <td className="num">{p.w === null || p.w === undefined ? "—" : player.type === "pitcher" ? formatInnings(p.w) : p.w}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              }
            >
              <TrendLine points={trajectory.series} format={trajectoryFmt} invert={trajectory.metric === "era"} />
            </ChartFrame>
          ) : (
            <EmptyState title="快照不足">這位球員出現在少於兩份快照中，無法判讀趨勢。</EmptyState>
          )}
          {trajectory.change !== null && (
            <p className="muted small">
              期間變化 {formatSigned(trajectory.change, trajectory.metric === "ops" ? 3 : 2)}；變化需超過 {trajectory.metric === "ops" ? "0.030" : "0.50"} 才判讀為上升或下滑。
            </p>
          )}
        </div>
      </section>

      <section className="card stat-line">
        <h2>成績與衍生指標</h2>
        <ScrollRegion label="成績與衍生指標">
          <table data-testid="raw-stats">
            <thead>
              <tr>
                {stats.map(([key, label]) => (
                  <th key={key} scope="col" className="num">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                {stats.map(([key, , kind]) => (
                  <td key={key} className="num">
                    {formatStat(player.stats[key], kind)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </ScrollRegion>
      </section>

      <section className="card" data-testid="similar-players">
        <h2>數據輪廓最接近的球員</h2>
        {player.similar.length === 0 ? (
          <EmptyState title="尚無相似球員">只有達比較門檻的球員會計算相似度。</EmptyState>
        ) : (
          <>
            <p className="muted small">以標準化指標的餘弦相似度計算；長條顯示每項指標對相似度的貢獻（加總即相似度）。</p>
            <ol className="similar">
              {player.similar.map((s) => {
                const other = details[`${s.player_id}:${player.type}`];
                return (
                  <li key={s.player_id}>
                    <div className="similar-head">
                      <a href={routeToHash({ name: "player", type: player.type, id: s.player_id })}>{other?.name ?? s.player_id}</a>
                      <span className="muted">{other?.team}</span>
                      <strong>相似度 {s.similarity.toFixed(2)}</strong>
                    </div>
                    <ContributionBars items={s.contributions} labels={labels} />
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </section>
    </div>
  );
}

export default function Player({ type, id }: { type: PlayerType; id: string }) {
  const details = useDataset(playerDetailsFile(type));
  const league = useDataset("league.json");
  const provenance = useDataset("provenance.json");
  const capturedAt = provenance.status === "ready" ? provenance.data.generated_at : undefined;
  const player = details.status === "ready" ? details.data[`${id}:${type}`] : undefined;
  useDocumentTitle(player ? player.name : "球員檔案");
  return (
    <div className="page">
      <Gate<[Record<string, PlayerDetail>, LeagueData]> states={[details, league]} heading="球員檔案">
        {(d, l) =>
          player ? (
            <Profile player={player} league={l} details={d} capturedAt={capturedAt} />
          ) : (
            <div className="stack">
              <header className="page-head"><h1>球員檔案</h1></header>
              <EmptyState title="找不到這位球員">
                <p>
                  網址中的球員編號不存在於目前的資料快照。<a href={routeToHash({ name: "talent", type })}>回到排行</a>
                </p>
              </EmptyState>
            </div>
          )
        }
      </Gate>
    </div>
  );
}
