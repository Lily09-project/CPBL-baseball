import { useRef, useState } from "react";
import { useDataset, useDocumentTitle } from "../app/hooks";
import { Answer, PageHead } from "../components/PageHead";
import { ScrollRegion } from "../components/ScrollRegion";
import { Gate } from "../components/States";
import { byEstimate, estimateOf, FAVOURITE_LIMIT, favouriteKey, favouritePlayers } from "../lib/favourites";
import { formatMetric } from "../lib/format";
import { routeToHash } from "../lib/router";
import { useStoredList } from "../lib/storedList";
import type { PlayerSummary, PlayerType } from "../lib/types";
import { TALENT_METRICS } from "./Talent";
import "./Favourites.css";

const TREND = { improving: "上升", declining: "下滑", steady: "持平", insufficient: "資料不足" } as const;
const NOUN: Record<PlayerType, string> = { batter: "打者", pitcher: "投手" };
/** What the headline compares: getting on base for batters, strikeouts for pitchers. */
const HEADLINE: Record<PlayerType, { key: string; text: string }> = {
  batter: { key: "obp", text: "上壘實力" },
  pitcher: { key: "k_rate", text: "三振能力" },
};

const metricOf = (type: PlayerType, key: string) => TALENT_METRICS[type].find((m) => m.key === key)!;

/** One computed sentence per player type, or null without an estimate. */
function leader(type: PlayerType, rows: PlayerSummary[]): string | null {
  const { key, text } = HEADLINE[type];
  const metric = metricOf(type, key);
  const [best] = byEstimate(rows, metric);
  const value = best ? estimateOf(best, key) : null;
  if (!best || value === null) return null;
  const figure = formatMetric(value, metric.fmt);
  return rows.length === 1 ? `${best.name}的${text}，大約 ${figure}` : `${rows.length} 位${NOUN[type]}裡，${best.name}${text}最好，大約 ${figure}`;
}

function FavouriteTable({ type, rows }: { type: PlayerType; rows: PlayerSummary[] }) {
  const { ids, change } = useStoredList(favouriteKey(type));
  const [sort, setSort] = useState<string | null>(null);
  const [removed, setRemoved] = useState<{ id: string; name: string; at: number } | null>(null);
  const undo = useRef<HTMLButtonElement>(null);
  const metrics = TALENT_METRICS[type];
  const sorted = sort ? byEstimate(rows, metricOf(type, sort)) : rows;
  const best = new Map(metrics.map((m) => [m.key, rows.length > 1 ? estimateOf(byEstimate(rows, m)[0]!, m.key) : null]));
  const top = sorted.slice(0, 3).map((p) => p.player_id);
  const lineup = rows.filter((p) => p.trials > 0).slice(0, 9);

  const remove = (p: PlayerSummary) => {
    setRemoved({ id: p.player_id, name: p.name, at: ids.indexOf(p.player_id) });
    change(ids.filter((id) => id !== p.player_id));
    // The pressed button is gone; the undo button is the closest thing to it.
    requestAnimationFrame(() => undo.current?.focus());
  };
  const restore = () => {
    if (!removed) return;
    if (!ids.includes(removed.id)) change([...ids.slice(0, removed.at), removed.id, ...ids.slice(removed.at)].slice(0, FAVOURITE_LIMIT));
    setRemoved(null);
  };
  if (rows.length === 0 && !removed) return null;

  return (
    <section className="card favourites" aria-labelledby={`favourites-${type}`} data-testid={`favourites-${type}`}>
      <div className="row spread">
        <h2 id={`favourites-${type}`}>{NOUN[type]}（{rows.length} / {FAVOURITE_LIMIT}）</h2>
        <div className="row">
          {top.length > 1 && <a className="btn" href={routeToHash({ name: "compare", type, ids: top })}>比較表中前 {top.length} 位</a>}
          {type === "batter" && lineup.length > 0 && (
            <a className="btn" href={routeToHash({ name: "lineup", team: lineup[0]!.team, ids: lineup.map((p) => p.player_id) })}>帶入打線</a>
          )}
          {lineup.length > 0 && <a className="btn" href={routeToHash({ name: "matchup", [type]: lineup[0]!.player_id })}>打者對投手</a>}
        </div>
      </div>
      <p className="muted small" role="status">
        {removed && <>已取消收藏 {removed.name}。<button ref={undo} type="button" className="btn favourites-undo" onClick={restore}>復原</button></>}
      </p>
      {rows.length > 0 && (
        <ScrollRegion label={`收藏的${NOUN[type]}`}>
          <table>
            <thead>
              <tr>
                <th scope="col"><button type="button" className="sort-button" aria-pressed={sort === null} onClick={() => setSort(null)}>球員</button></th>
                <th scope="col" className="num">樣本</th>
                {metrics.map((m) => (
                  <th key={m.key} scope="col" className="num" aria-sort={sort === m.key ? (m.higherIsBetter ? "descending" : "ascending") : undefined}>
                    <button type="button" className="sort-button" onClick={() => setSort(m.key)}>{m.label}</button>
                  </th>
                ))}
                <th scope="col" className="favourites-trend">走勢</th>
                <th scope="col"><span className="visually-hidden">取消收藏</span></th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((p) => (
                <tr key={p.player_id}>
                  <th scope="row">
                    <a href={routeToHash({ name: "player", type, id: p.player_id })}>{p.name}</a>
                    {!p.qualified && <span className="badge">小樣本</span>}
                    <span className="favourites-team muted">{p.team}</span>
                  </th>
                  <td className="num">{p.trials}</td>
                  {metrics.map((m) => {
                    const value = estimateOf(p, m.key);
                    return <td key={m.key} className="num" data-best={(value !== null && value === best.get(m.key)) || undefined}>{value === null ? "—" : formatMetric(value, m.fmt)}</td>;
                  })}
                  <td className="favourites-trend">{TREND[p.trend]}</td>
                  <td><button type="button" className="sort-button" onClick={() => remove(p)}>移除<span className="visually-hidden"> {p.name}</span></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      )}
    </section>
  );
}

function FavouritesView({ players }: { players: PlayerSummary[] }) {
  const batterList = useStoredList(favouriteKey("batter"));
  const pitcherList = useStoredList(favouriteKey("pitcher"));
  const batters = favouritePlayers(players, "batter", batterList.ids);
  const pitchers = favouritePlayers(players, "pitcher", pitcherList.ids);
  const sentences = [leader("batter", batters), leader("pitcher", pitchers)].filter((s): s is string => s !== null);
  const empty = batters.length + pitchers.length === 0;
  return (
    <div className="stack">
      {empty ? (
        <Answer title="收藏想追蹤的球員，隨時回來比較">在排行或球員檔案按星號，就會出現在這裡。打者與投手各可收藏 {FAVOURITE_LIMIT} 位。</Answer>
      ) : (
        <Answer title={sentences[0] ?? `收藏了 ${batters.length + pitchers.length} 位球員`}>{sentences[1] && `${sentences[1]}。`}以收縮後估計比較，樣本越少，數值越往聯盟平均拉近。</Answer>
      )}
      {empty && (
        <p className="row">
          <a className="btn btn-primary" href={routeToHash({ name: "talent", type: "batter" })}>從打者排行挑選</a>
          <a className="btn" href={routeToHash({ name: "talent", type: "pitcher" })}>從投手排行挑選</a>
        </p>
      )}
      <FavouriteTable type="batter" rows={batters} />
      <FavouriteTable type="pitcher" rows={pitchers} />
      {!empty && (
        <p className="muted small">
          點欄名把最好的排在前面，點「球員」回到收藏順序；綠色粗體是該欄最好的一位。數值是收縮後估計，樣本為打席或對戰打者數。
          {batterList.temporary || pitcherList.temporary ? "瀏覽器無法儲存，關閉頁面後會清除。" : "名單只記在這個瀏覽器。"}
        </p>
      )}
    </div>
  );
}

export default function Favourites() {
  useDocumentTitle("收藏球員");
  const players = useDataset("players.json");
  return (
    <div className="page stack">
      <PageHead title="收藏球員">把想追蹤的打者和投手放在一起比較。</PageHead>
      <Gate<[PlayerSummary[]]> states={[players]}>{(p) => <FavouritesView players={p} />}</Gate>
    </div>
  );
}
