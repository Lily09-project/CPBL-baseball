import { Scout } from "../components/Scout";
import { useRef, useState, type ReactNode } from "react";
import { useDataset, useDocumentTitle, useIsPhone, useRoute } from "../app/hooks";
import { ChartFrame } from "../components/charts";
import { FavouriteButton } from "../components/FavouriteButton";
import { ScrollRegion } from "../components/ScrollRegion";
import { Gate } from "../components/States";
import { formatMetric } from "../lib/format";
import { routeToHash } from "../lib/router";
import type { LeagueData, PlayerSummary, PlayerType } from "../lib/types";
import "./Talent.css";
import { Answer, PageHead } from "../components/PageHead";

export const QUALIFICATION_LABEL: Record<PlayerType, string> = { batter: "50 打席", pitcher: "15 局" };

export interface TalentMetric {
  key: string;
  label: string;
  higherIsBetter: boolean;
  fmt: "rate3" | "pct1";
}

export const TALENT_METRICS: Record<PlayerType, TalentMetric[]> = {
  batter: [
    { key: "obp", label: "上壘率", higherIsBetter: true, fmt: "rate3" },
    { key: "k_rate", label: "三振率", higherIsBetter: false, fmt: "pct1" },
    { key: "bb_rate", label: "保送率", higherIsBetter: true, fmt: "pct1" },
    { key: "hr_rate", label: "全壘打率", higherIsBetter: true, fmt: "pct1" },
  ],
  pitcher: [
    { key: "k_rate", label: "三振率", higherIsBetter: true, fmt: "pct1" },
    { key: "bb_rate", label: "保送率", higherIsBetter: false, fmt: "pct1" },
    { key: "hr_rate", label: "被全壘打率", higherIsBetter: false, fmt: "pct1" },
  ],
};

const PAGE = 20;
/** Phones start with fewer rows; one press shows the rest. */
const PHONE_ROWS = 10;
const PLOT_ROWS = 12;
const PHONE_PLOT_ROWS = 5;

function TalentBoard({ players, league }: { players: PlayerSummary[]; league: LeagueData }) {
  const [route, navigate] = useRoute();
  const params = route.name === "talent" ? route : { name: "talent" as const, type: "batter" as const };
  const type = params.type;
  const metrics = TALENT_METRICS[type];
  const metric = metrics.find((m) => m.key === params.metric) ?? (metrics[0] as TalentMetric);
  const sort = params.sort ?? "posterior";
  const query = params.q ?? "";
  const phone = useIsPhone();
  // null is the starting length, so turning the phone does not undo 顯示更多.
  const [extra, setExtra] = useState<number | null>(null);
  const shown = extra ?? (phone ? PHONE_ROWS : PAGE);
  const [wholePlot, setWholePlot] = useState(false);
  const rankingHeading = useRef<HTMLHeadingElement>(null);
  const nameFilter = useRef<HTMLInputElement>(null);
  // The qualifier toggle lives in the URL like every other filter, so it survives back/forward and sharing.
  const onlyQualified = !params.all;
  const update = (patch: Partial<typeof params>) => {
    setExtra(null);
    setWholePlot(false);
    navigate({ ...params, ...patch, name: "talent" }, { replace: true });
  };

  const teams = [...new Set(players.map((p) => p.team))].sort((a, b) => a.localeCompare(b, "zh-Hant"));
  // An unknown team in a hand-edited URL falls back to the whole league instead of an empty board.
  const team = params.team && teams.includes(params.team) ? params.team : "";
  const prior = league.priors[type][metric.key];
  const fmt = (v: number) => formatMetric(v, metric.fmt);

  // ~350 players: recomputing on every render is cheap and keeps the code simple.
  const pool = players.filter(
    (p) =>
      p.type === type &&
      // Without observations the posterior is just the league prior.
      p.trials > 0 &&
      p.talent[metric.key]?.mean !== null &&
      (!team || p.team === team) &&
      (!query || p.name.includes(query.trim())) &&
      (!onlyQualified || p.qualified),
  );
  const value = (p: PlayerSummary) => {
    const t = p.talent[metric.key];
    return (sort === "raw" ? t?.raw : t?.mean) ?? Number.NaN;
  };
  const ranked = pool
    .filter((p) => !Number.isNaN(value(p)))
    .sort((a, b) => (metric.higherIsBetter ? value(b) - value(a) : value(a) - value(b)) || b.trials - a.trials);
  // Traps follow the team and name filters (they are about small samples, so
  // they ignore the qualifier checkbox) and say which pool they come from.
  const name = query.trim();
  const traps = players
    .filter((p) => p.type === type && (!team || p.team === team) && (!name || p.name.includes(name)) && p.trials >= 10 && p.talent[metric.key]?.raw !== null)
    .map((p) => ({ p, gap: (p.talent[metric.key]?.raw ?? 0) - (p.talent[metric.key]?.mean ?? 0) }))
    .sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap))
    .slice(0, 5);

  const visible = ranked.slice(0, shown);
  const plotted = ranked.slice(0, PLOT_ROWS);
  const plotCount = phone && !wholePlot ? Math.min(plotted.length, PHONE_PLOT_ROWS) : plotted.length;

  // Phones start with the two main choices; a link that already carries a filter opens the rest.
  const [moreOpen] = useState(() => Boolean(team || query || sort === "raw" || !onlyQualified));
  const lead = ranked[0];
  const leadTalent = lead?.talent[metric.key];
  return (
    <div className="stack">
      {lead && leadTalent && (
        <Answer title={leadTalent.raw === null ? `${lead.name}的${metric.label}，實力大約 ${fmt(leadTalent.mean!)}` : `${lead.name}${metric.label} ${fmt(leadTalent.raw)}，實力大約 ${fmt(leadTalent.mean!)}`}>
          {sort === "raw" ? "目前依原始數據排序，這是第一名。" : "這是目前篩選條件下估計最好的球員。"}{type === "batter" ? "打席" : "對戰打者"}越少，運氣成分越大，所以每個人的成績都往聯盟平均拉近。
        </Answer>
      )}
      <section className="talent-controls" aria-label="篩選條件">
        <fieldset className="segmented">
          <legend className="label">球員類型</legend>
          {(["batter", "pitcher"] as const).map((t) => (
            <label key={t}>
              <input type="radio" name="ptype" value={t} checked={type === t} onChange={() => update({ type: t, metric: undefined })} />
              <span>{t === "batter" ? "打者" : "投手"}</span>
            </label>
          ))}
        </fieldset>
        <div className="field">
          <label htmlFor="metric">指標</label>
          <select id="metric" className="input" value={metric.key} onChange={(e) => update({ metric: e.target.value })}>
            {metrics.map((m) => (
              <option key={m.key} value={m.key}>
                {m.label}（{m.higherIsBetter ? "越高越好" : "越低越好"}）
              </option>
            ))}
          </select>
        </div>
        <Fold when={phone} summary="更多篩選：排序、球隊、姓名" open={moreOpen}>
        <fieldset className="segmented">
          <legend className="label">排序依據</legend>
          {(["posterior", "raw"] as const).map((s) => (
            <label key={s}>
              <input type="radio" name="sort" value={s} checked={sort === s} onChange={() => update({ sort: s })} />
              <span>{s === "posterior" ? "收縮後估計" : "原始數據"}</span>
            </label>
          ))}
        </fieldset>
        <div className="field">
          <label htmlFor="team">球隊</label>
          <select id="team" className="input" value={team} onChange={(e) => update({ team: e.target.value || undefined })}>
            <option value="">全部球隊</option>
            {teams.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div className="field talent-query">
          <label htmlFor="q">球員名稱</label>
          <input ref={nameFilter} id="q" className="input" type="search" value={query} placeholder="輸入名字篩選" onChange={(e) => update({ q: e.target.value || undefined })} />
        </div>
        <label className="check">
          <input type="checkbox" checked={onlyQualified} onChange={(e) => update({ all: e.target.checked ? undefined : true })} />
          只看達比較門檻的球員（{QUALIFICATION_LABEL[type]}）
        </label>
        {!onlyQualified && (
          <p className="muted small">
            排行至少需要{type === "batter" ? " 1 個打席" : "對戰 1 名打者"}。沒有樣本時，估計值只反映聯盟平均。
          </p>
        )}
        </Fold>
        <div className="talent-filter-results">
          <p className="muted small" role="status">符合篩選條件的球員共 {ranked.length.toLocaleString("zh-TW")} 人</p>
          {ranked.length > 0 ? (
            <button type="button" className="btn" onClick={() => {
              rankingHeading.current?.scrollIntoView({ block: "start" });
              rankingHeading.current?.focus({ preventScroll: true });
            }}>跳到完整排行</button>
          ) : (name || team) && (
            <button type="button" className="btn" onClick={() => {
              nameFilter.current?.focus();
              update({ q: undefined, team: undefined });
            }}>清除姓名與球隊篩選</button>
          )}
        </div>
      </section>

      {league.metric_definitions?.[type]?.length > 0 && <Scout key={type} players={players.filter(p => p.type === type && p.trials > 0)} metrics={league.metric_definitions[type]} />}
      <section className="grid grid-2">
        <div className="card">
          {plotCount > 0 ? (
            <IntervalList
              title={`前 ${plotCount} 名的${metric.label}`}
              rows={plotted.slice(0, plotCount)}
              metric={metric}
              reference={prior?.mean ?? 0}
              format={fmt}
              unit={type === "batter" ? "打席" : "對戰打者"}
              table={<TalentTable rows={plotted} metric={metric} />}
              more={plotCount < plotted.length && (
                <button type="button" className="btn show-more" onClick={() => setWholePlot(true)}>顯示全部 {plotted.length} 名</button>
              )}
            />
          ) : (
            <ChartFrame title={`${metric.label}：沒有符合條件的球員`} summary="沒有符合條件的球員" table={<TalentTable rows={[]} metric={metric} />}>
              <p className="muted">沒有符合條件的球員。</p>
            </ChartFrame>
          )}
          <Fold when={phone} summary="怎麼讀這張圖">
          <p className="muted small chart-guide">
            {!phone && "怎麼讀："}◆ 離 ● 越遠，代表原始數據裡的運氣成分越大；樣本越多，長條越短。點名字可看球員檔案。
          </p>
          <p className="muted small">
            先驗：Beta(α={prior?.alpha.toFixed(1)}, β={prior?.beta.toFixed(1)})，相當於先看過約 {prior ? Math.round(prior.alpha + prior.beta) : "—"} 次聯盟平均的{type === "batter" ? "打席" : "對戰打者"}。
          </p>
          </Fold>
        </div>
        <div className="card" data-testid="traps">
          <h2>小樣本陷阱</h2>
          <p className="muted">
            {team || "全聯盟"}{name && `名字含「${name}」的球員`}中，原始數據與收縮後估計差距最大的球員：他們的數字最容易誤導人。
          </p>
          {traps.length === 0 && <p className="muted">沒有符合條件、且至少 10 {type === "batter" ? "打席" : "對戰打者"}的球員。</p>}
          {traps.length > 0 && <Fold when={phone} summary={`看這 ${traps.length} 位球員`}><ol className="traps">
            {traps.map(({ p, gap }) => (
              <li key={p.player_id}>
                <a href={routeToHash({ name: "player", type, id: p.player_id })}>{p.name}</a>
                <span className="muted">
                  {p.team}・{p.trials} {type === "batter" ? "打席" : "對戰打者"}
                </span>
                <span className={gap > 0 ? "trap-up" : "trap-down"}>
                  原始 {formatMetric(p.talent[metric.key]?.raw, metric.fmt)} → 估計 {formatMetric(p.talent[metric.key]?.mean, metric.fmt)}
                  <span className="visually-hidden">{gap > 0 ? "（原始值偏高）" : "（原始值偏低）"}</span>
                </span>
              </li>
            ))}
          </ol></Fold>}
        </div>
      </section>

      <section className="card">
        <div className="row spread">
          <h2 className="talent-ranking-title" ref={rankingHeading} tabIndex={-1}>完整排行（{ranked.length} 人）</h2>
          {ranked.length > 1 && (
            <a className="btn" href={routeToHash({ name: "compare", type, ids: visible.slice(0, 3).map((p) => p.player_id) })}>
              比較前 {Math.min(3, ranked.length)} 名
            </a>
          )}
        </div>
        {ranked.length > 0 ? (
          <ScrollRegion label="完整排行" stickyHead>
            <TalentTable rows={visible} metric={metric} withRank />
          </ScrollRegion>
        ) : (
          <p className="muted">沒有符合條件的球員，請放寬球隊、名稱或門檻篩選。</p>
        )}
        {shown < ranked.length && (
          <button type="button" className="btn show-more" onClick={() => setExtra(shown + PAGE)}>
            顯示更多（剩 {ranked.length - shown} 人）
          </button>
        )}
      </section>
    </div>
  );
}

/** On phones a secondary block waits behind its title; elsewhere it is simply there. */
function Fold({ when, summary, open, children }: { when: boolean; summary: string; open?: boolean; children: ReactNode }) {
  return when ? <details className="fold" open={open}><summary>{summary}</summary>{children}</details> : children;
}

/**
 * The top of the ranking as an interval chart built from HTML rows, so each
 * name is a real link. Every row also states its numbers in text; the shapes are
 * decoration (aria-hidden). Hover or keyboard focus shows the row's details.
 */
function IntervalList({
  title,
  rows,
  metric,
  reference,
  format,
  unit,
  table,
  more,
}: {
  title: string;
  rows: PlayerSummary[];
  metric: TalentMetric;
  reference: number;
  format: (v: number) => string;
  unit: string;
  table: ReactNode;
  more?: ReactNode;
}) {
  // Rows without an estimate (no interval) are left out of the chart; the table keeps them.
  const plotted = rows.flatMap((p) => {
    const t = p.talent[metric.key];
    return t && t.mean !== null && t.low !== null && t.high !== null ? [{ p, raw: t.raw, mean: t.mean, low: t.low, high: t.high }] : [];
  });
  const values = plotted.flatMap((d) => [d.low, d.high, d.raw ?? d.mean]);
  values.push(reference);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = (max - min) * 0.06 || 0.01;
  const pos = (v: number) => `${((v - (min - pad)) / (max - min + 2 * pad)) * 100}%`;
  return (
    <figure className="chart-frame interval-list" aria-labelledby="interval-title">
      <figcaption id="interval-title" className="chart-title">{title}</figcaption>
      <p className="interval-legend" aria-hidden="true">
        <span><i className="lg-band" />80% 可信區間</span>
        <span><i className="lg-mean" />收縮後估計</span>
        <span><i className="lg-raw" />原始數據</span>
        <span><i className="lg-ref" />聯盟平均 {format(reference)}</span>
      </p>
      <ol className="interval-rows">
        {plotted.map(({ p, ...t }) => {
          const tipId = `interval-tip-${p.player_id}`;
          return (
            <li key={p.player_id}>
              <a className="interval-name" href={routeToHash({ name: "player", type: p.type, id: p.player_id })} aria-describedby={tipId}>
                <span className="interval-player">{p.name}</span>
                <span className="interval-meta">{p.team}・{p.trials} {unit}</span>
              </a>
              <span className="interval-track" aria-hidden="true">
                <span className="interval-ref" style={{ left: pos(reference) }} />
                <span className="interval-band" style={{ left: pos(t.low), width: `calc(${pos(t.high)} - ${pos(t.low)})` }} />
                {t.raw !== null && <span className="interval-raw" style={{ left: pos(t.raw) }} />}
                <span className="interval-mean" style={{ left: pos(t.mean) }} />
              </span>
              <span className="interval-value">
                {t.raw !== null ? formatMetric(t.raw, metric.fmt) : "—"} → <strong>{formatMetric(t.mean, metric.fmt)}</strong>
              </span>
              <span className="interval-tip" id={tipId} role="tooltip">
                原始 {formatMetric(t.raw, metric.fmt)}，收縮後 {formatMetric(t.mean, metric.fmt)}，80% 區間 {formatMetric(t.low, metric.fmt)}–{formatMetric(t.high, metric.fmt)}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="interval-axis" aria-hidden="true">
        <span>{format(min - pad)}</span>
        <span>{format(max + pad)}</span>
      </p>
      {more}
      <details className="data-table">
        <summary>以表格檢視資料</summary>
        <ScrollRegion label={`${title}（資料表）`}>{table}</ScrollRegion>
      </details>
    </figure>
  );
}

function TalentTable({ rows, metric, withRank = false }: { rows: PlayerSummary[]; metric: TalentMetric; withRank?: boolean }) {
  return (
    <table className={withRank ? "talent-ranked" : undefined} data-testid={withRank ? "talent-table" : undefined}>
      <thead>
        <tr>
          {withRank && <th scope="col" className="num">#</th>}
          {withRank && <th scope="col" className="star-cell"><span className="visually-hidden">收藏</span></th>}
          <th scope="col">球員</th>
          <th scope="col" className="team">球隊</th>
          <th scope="col" className="num">樣本</th>
          <th scope="col" className="num">原始</th>
          <th scope="col" className="num">收縮後</th>
          <th scope="col" className="num">80% 區間</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((p, i) => {
          const t = p.talent[metric.key];
          return (
            <tr key={p.player_id}>
              {withRank && <td className="num">{i + 1}</td>}
              {withRank && <td className="star-cell"><FavouriteButton compact id={p.player_id} type={p.type} name={p.name} /></td>}
              <th scope="row">
                <a href={routeToHash({ name: "player", type: p.type, id: p.player_id })}>{p.name}</a>
                {!p.qualified && <span className="badge">小樣本</span>}
                {/* Phones hide the team column so the estimate fits; the team moves under the name. */}
                <span className="team-inline muted">{p.team}</span>
              </th>
              <td className="team">{p.team}</td>
              <td className="num">{p.trials}</td>
              <td className="num">{formatMetric(t?.raw, metric.fmt)}</td>
              <td className="num strong">{formatMetric(t?.mean, metric.fmt)}</td>
              <td className="num muted">
                {formatMetric(t?.low, metric.fmt)}–{formatMetric(t?.high, metric.fmt)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export default function Talent() {
  useDocumentTitle("真實實力估計");
  const [route] = useRoute();
  const pitcher = route.name === "talent" && route.type === "pitcher";
  const players = useDataset("players.json");
  const league = useDataset("league.json");
  return (
    <div className="page stack">
      <PageHead title="真實實力估計" method="先看全聯盟球員的成績怎麼分布（統計上叫先驗），再把每位球員的原始數據往聯盟平均拉近，叫做「收縮」。80% 可信區間的意思是：真正的實力有八成機會落在這個範圍。">
        {pitcher ? "投 30 個打者就有 35% 三振率，是實力還是運氣？" : "40 個打席打出 .450 的上壘率，是實力還是運氣？"}樣本越少，運氣成分越大。這裡先把運氣扣掉，再排名。
      </PageHead>

      <Gate<[PlayerSummary[], LeagueData]> states={[players, league]}>{(p, l) => <TalentBoard players={p} league={l} />}</Gate>
    </div>
  );
}
