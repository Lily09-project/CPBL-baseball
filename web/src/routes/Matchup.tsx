import { Coach } from "../components/Scout";
import { useDataset, useDocumentTitle, useRoute } from "../app/hooks";
import { ChartFrame } from "../components/chartFrame";
import { Icon } from "../components/Icon";
import { Answer, PageHead } from "../components/PageHead";
import { SaveImage } from "../components/SaveImage";
import { ScrollRegion } from "../components/ScrollRegion";
import { ShareLink } from "../components/ShareLink";
import { EmptyState, Gate } from "../components/States";
import { favouriteKey, favouritePlayers } from "../lib/favourites";
import { formatPercent, formatSigned } from "../lib/format";
import { groupByTeam } from "../lib/lineup";
import { choosePair, leagueWeight, matchup, OUTCOMES, outOfHundred, printedGap, swapSides, type View } from "../lib/matchup";
import { routeToHash } from "../lib/router";
import { useStoredList } from "../lib/storedList";
import type { PlayerSummary, PlayerType, SimInputs } from "../lib/types";
import "./Matchup.css";

const pct = (v: number) => formatPercent(v, 1);
const UNIT: Record<PlayerType, string> = { batter: "打席", pitcher: "名對戰打者" };
const NOUN: Record<PlayerType, string> = { batter: "打者", pitcher: "投手" };
const OTHERS = 6;
const byNameOfTeam = (a: string, b: string) => a.localeCompare(b, "zh-Hant");

/** 比平常高 1.2 個百分點 — or 和平常一樣 when both print the same figure. */
function versusUsual(duel: number, usual: number): string {
  const gap = printedGap(duel, usual);
  return gap === 0 ? "和平常一樣" : `比平常${gap > 0 ? "高" : "低"} ${Math.abs(gap).toFixed(1)} 個百分點`;
}

function Picker({ player, options, onPick }: { player: PlayerSummary; options: PlayerSummary[]; onPick: (id: string) => void }) {
  const { type } = player;
  const saved = favouritePlayers(options, type, useStoredList(favouriteKey(type)).ids);
  const teams = [...new Set(options.map((p) => p.team))].sort(byNameOfTeam);
  return (
    <div className="picker" data-role={type}>
      <div className="field">
        <label htmlFor={`matchup-${type}`}>{NOUN[type]}</label>
        <select id={`matchup-${type}`} className="input" value={player.player_id} onChange={(e) => onPick(e.target.value)}>
          {groupByTeam(teams, options).map((g) => (
            <optgroup key={g.team} label={g.team}>
              {g.items.map((p) => (
                <option key={p.player_id} value={p.player_id}>{p.name}（{p.trials} {type === "batter" ? "打席" : "打者"}）</option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>
      <p className="picker-facts muted small">
        {player.team}・{player.trials} {UNIT[type]}
        {!player.qualified && <span className="badge picker-small">小樣本</span>}
        <a href={routeToHash({ name: "player", type, id: player.player_id })}>看{player.name}的檔案</a>
      </p>
      <div className="picker-saved">
        <span className="muted small">從收藏帶入</span>
        {saved.length > 0 ? (
          saved.map((p) => (
            <button key={p.player_id} type="button" className="chip-button" aria-pressed={p.player_id === player.player_id} onClick={() => onPick(p.player_id)}>{p.name}</button>
          ))
        ) : (
          <span className="muted small">還沒有收藏的{NOUN[type]}，在<a href={routeToHash({ name: "talent", type })}>排行</a>按星號就會出現。</span>
        )}
      </div>
    </div>
  );
}

/** A hundred squares, one per imagined plate appearance. */
function HundredGrid({ duel, title }: { duel: View; title: string }) {
  const counts = outOfHundred(duel.outcomes);
  const cells = OUTCOMES.flatMap(({ key }) => Array.from({ length: counts[key] }, () => key));
  return (
    <ChartFrame
      title={title}
      summary={OUTCOMES.map(({ key, label }) => `${label} ${counts[key]} 次`).join("，")}
      table={
        <table>
          <thead><tr><th scope="col">結果</th><th scope="col" className="num">100 次中的次數</th></tr></thead>
          <tbody>{OUTCOMES.map(({ key, label }) => <tr key={key}><th scope="row">{label}</th><td className="num">{counts[key]}</td></tr>)}</tbody>
        </table>
      }
    >
      <div className="hundred" data-testid="hundred-grid">
        {cells.map((key, i) => <i key={i} data-outcome={key} />)}
      </div>
      <ul className="hundred-key">
        {OUTCOMES.map(({ key, short }) => (
          <li key={key}><i data-outcome={key} />{short} <strong>{counts[key]}</strong></li>
        ))}
      </ul>
    </ChartFrame>
  );
}

/** The hundred squares as one drawing, for the saved picture. */
function HundredPicture({ duel }: { duel: View }) {
  const counts = outOfHundred(duel.outcomes);
  const cells = OUTCOMES.flatMap(({ key }) => Array.from({ length: counts[key] }, () => key));
  return (
    <>
      <svg data-share viewBox="0 0 440 110" width="440" height="110">
        {cells.map((key, i) => <rect key={i} data-outcome={key} x={(i % 20) * 22 + 1.5} y={Math.floor(i / 20) * 22 + 1.5} width="18" height="18" />)}
      </svg>
      <ul className="legend">{OUTCOMES.map(({ key, short }) => <li key={key}><i data-swatch data-outcome={key} />{short} {counts[key]}</li>)}</ul>
    </>
  );
}

/** Each outcome as a bar, with the batter's usual figure and the league average marked on the same scale. */
function OutcomeBars({ duel, usual, league, name }: { duel: View; usual: View; league: View; name: string }) {
  const top = Math.max(...[duel, usual, league].flatMap((v) => OUTCOMES.map(({ key }) => v.outcomes[key]))) * 1.04;
  const at = (v: number) => `${(100 * v) / top}%`;
  return (
    <ChartFrame
      title="這次打席，和平常比"
      summary={OUTCOMES.map(({ key, label }) => `${label} ${pct(duel.outcomes[key])}，平常 ${pct(usual.outcomes[key])}，聯盟平均 ${pct(league.outcomes[key])}`).join("；")}
      table={
        <table data-testid="matchup-table">
          <thead>
            <tr>
              <th scope="col">結果</th><th scope="col" className="num">這次打席</th><th scope="col" className="num">{name}平常</th>
              <th scope="col" className="num">聯盟平均</th><th scope="col" className="num">和平常差（百分點）</th>
            </tr>
          </thead>
          <tbody>
            {OUTCOMES.map(({ key, label }) => (
              <tr key={key}>
                <th scope="row">{label}</th><td className="num">{pct(duel.outcomes[key])}</td><td className="num">{pct(usual.outcomes[key])}</td>
                <td className="num">{pct(league.outcomes[key])}</td><td className="num">{formatSigned(printedGap(duel.outcomes[key], usual.outcomes[key]))}</td>
              </tr>
            ))}
            <tr>
              <th scope="row">上壘（安打＋全壘打＋保送／觸身）</th><td className="num">{pct(duel.onBase)}</td><td className="num">{pct(usual.onBase)}</td>
              <td className="num">{pct(league.onBase)}</td><td className="num">{formatSigned(printedGap(duel.onBase, usual.onBase))}</td>
            </tr>
          </tbody>
        </table>
      }
    >
      <p className="outcome-key">
        <span><i className="ok-duel" />這次打席</span><span><i className="ok-usual" />{name}平常</span><span><i className="ok-league" />聯盟平均</span>
      </p>
      <ul className="outcome-rows">
        {OUTCOMES.map(({ key, label }) => {
          const gap = printedGap(duel.outcomes[key], usual.outcomes[key]);
          return (
            <li key={key}>
              <span className="outcome-name">{label}</span>
              <span className="outcome-track">
                <span className="outcome-bar" data-outcome={key} style={{ width: at(duel.outcomes[key]) }} />
                <span className="outcome-league" style={{ left: at(league.outcomes[key]) }} />
                <span className="outcome-usual" style={{ left: at(usual.outcomes[key]) }} />
              </span>
              <span className="outcome-value"><strong>{pct(duel.outcomes[key])}</strong><small>{gap === 0 ? "同平常" : `${gap > 0 ? "多" : "少"} ${Math.abs(gap).toFixed(1)}`}</small></span>
            </li>
          );
        })}
      </ul>
    </ChartFrame>
  );
}

/** The same batter or pitcher against the other club's regulars, each row one press away. */
function Alternatives({ title, note, rows, current, onBase, usual, link }: {
  title: string; note: string; rows: PlayerSummary[]; current: string; onBase: (p: PlayerSummary) => number; usual: number; link: (p: PlayerSummary) => string;
}) {
  return (
    <section className="card">
      <h2>{title}</h2>
      <p className="muted small">{note}</p>
      <ScrollRegion label={title}>
        <table className="alternatives">
          <thead><tr><th scope="col">換成</th><th scope="col" className="num">樣本</th><th scope="col" className="num">上壘機率</th><th scope="col" className="num">和平常差</th></tr></thead>
          <tbody>
            {rows.map((p) => {
              const value = onBase(p);
              return (
                <tr key={p.player_id} data-current={p.player_id === current || undefined}>
                  <th scope="row">
                    <a href={link(p)} aria-current={p.player_id === current ? "true" : undefined}>{p.name}</a>
                    {!p.qualified && <span className="badge">小樣本</span>}
                  </th>
                  <td className="num">{p.trials}</td>
                  <td className="num">{pct(value)}</td>
                  <td className="num">{formatSigned(printedGap(value, usual))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </ScrollRegion>
    </section>
  );
}

function MatchupView({ players, sim, batterId, pitcherId }: { players: PlayerSummary[]; sim: SimInputs; batterId?: string; pitcherId?: string }) {
  const [, navigate] = useRoute();
  const pair = choosePair(players, sim, batterId, pitcherId);
  if (!pair) return <EmptyState title="沒有可以對戰的球員"><p>目前的資料裡沒有打者或投手的模擬數據。</p></EmptyState>;
  const { batter, pitcher, batters, pitchers } = pair;
  const { duel, batterUsual, pitcherUsual, league } = matchup(sim, batter.player_id, pitcher.player_id);
  const go = (next: { batter?: string; pitcher?: string }) =>
    navigate({ name: "matchup", batter: batter.player_id, pitcher: pitcher.player_id, ...next }, { replace: true });
  const swapped = swapSides(players, sim, batter, pitcher);
  const unknown = [batterId && batterId !== batter.player_id && "打者", pitcherId && pitcherId !== pitcher.player_id && "投手"].filter(Boolean);
  const small = [batter, pitcher].filter((p) => !p.qualified);
  const address = routeToHash({ name: "matchup", batter: batter.player_id, pitcher: pitcher.player_id });
  const others = (rows: PlayerSummary[], team: string, current: PlayerSummary) => {
    const regulars = rows.filter((p) => p.team === team).slice(0, OTHERS);
    return regulars.includes(current) ? regulars : [current, ...regulars.slice(0, OTHERS - 1)];
  };

  return (
    <div className="stack">
      <Answer title={`${batter.name}上壘機率 ${pct(duel.onBase)}，${versusUsual(duel.onBase, batterUsual.onBase)}`}>
        對手是{pitcher.team}的{pitcher.name}。「平常」是{batter.name}面對聯盟平均投手的 {pct(batterUsual.onBase)}；聯盟平均打者面對平均投手是 {pct(league.onBase)}。
        <strong>這是模型估計，不是兩人的歷史對戰紀錄</strong>：公開資料沒有逐場對戰。
      </Answer>

      <Coach key={address} choices={batters.filter(p=>p.team===batter.team&&p.player_id!==batter.player_id).slice(0,4).map(p=>({name:p.name,value:matchup(sim,p.player_id,pitcher.player_id).duel.onBase}))}/>
      <section className="matchup-pick" aria-label="選擇打者與投手">
        <Picker player={batter} options={batters} onPick={(id) => go({ batter: id })} />
        {swapped && (
          <button type="button" className="btn matchup-swap" onClick={() => go({ batter: swapped.batter.player_id, pitcher: swapped.pitcher.player_id })}
            title={`換成${pitcher.team}打擊、${batter.team}投球，各取出場最多的球員`}>
            <Icon name="compare" size={18} />攻守互換
          </button>
        )}
        <Picker player={pitcher} options={pitchers} onPick={(id) => go({ pitcher: id })} />
      </section>

      {unknown.length > 0 && <p className="notice notice-warn" role="status">網址裡的{unknown.join("與")}在這份資料中找不到，已換成其他球員。</p>}
      {small.length > 0 && (
        <p className="notice notice-warn" data-testid="matchup-small">
          <strong>小樣本：</strong>
          {small.map((p) => `${p.name}只有 ${p.trials} ${UNIT[p.type]}，估計約有 ${formatPercent(leagueWeight(p, sim))} 來自聯盟平均`).join("；")}。結果只能當參考。
        </p>
      )}

      <section className="grid grid-2">
        <div className="card"><HundredGrid duel={duel} title={`${batter.name}對${pitcher.name}，如果重來 100 次`} /></div>
        <div className="card"><OutcomeBars duel={duel} usual={batterUsual} league={league} name={batter.name} /></div>
      </section>

      <div className="row">
        <a className="btn btn-primary" href={routeToHash({ name: "lineup", team: batter.team, ids: [batter.player_id], pitcher: pitcher.player_id })}>
          <Icon name="diamond" size={18} />排整套打線對{pitcher.name}
        </a>
        <ShareLink hash={address} label="複製這組對戰的網址" />
        <SaveImage chart={<HundredPicture duel={duel} />} card={{
          file: "cpbl-matchup",
          kicker: `${batter.team} ${batter.name} 對 ${pitcher.team} ${pitcher.name}`,
          title: `${batter.name}上壘機率 ${pct(duel.onBase)}，${versusUsual(duel.onBase, batterUsual.onBase)}`,
          figures: [
            { label: `${batter.name}平常上壘`, value: pct(batterUsual.onBase) },
            { label: "聯盟平均上壘", value: pct(league.onBase) },
            ...small.map((p) => ({ label: `${p.name}樣本少，只能參考`, value: `${p.trials} ${UNIT[p.type]}` })),
          ],
          chartTitle: "如果重來 100 次",
          note: "用兩人成績推估，不是歷史對戰紀錄。",
        }} />
      </div>

      <section className="grid grid-2">
        <Alternatives
          title={`${batter.name}對${pitcher.team}其他投手`} note={`${pitcher.team}對戰打者最多的投手，點名字就換人。`}
          rows={others(pitchers, pitcher.team, pitcher)} current={pitcher.player_id} usual={batterUsual.onBase}
          onBase={(p) => matchup(sim, batter.player_id, p.player_id).duel.onBase}
          link={(p) => routeToHash({ name: "matchup", batter: batter.player_id, pitcher: p.player_id })}
        />
        <Alternatives
          title={`${pitcher.name}對${batter.team}其他打者`} note={`${pitcher.name}平常讓打者上壘 ${pct(pitcherUsual.onBase)}；差距是和這個數字比。`}
          rows={others(batters, batter.team, batter)} current={batter.player_id} usual={pitcherUsual.onBase}
          onBase={(p) => matchup(sim, p.player_id, pitcher.player_id).duel.onBase}
          link={(p) => routeToHash({ name: "matchup", batter: p.player_id, pitcher: pitcher.player_id })}
        />
      </section>

      <section className="card method">
        <h2>怎麼算的</h2>
        <ul>
          <li>和打線實驗室用同一個公式（log5）：把打者與投手各自的成績合併，再除以聯盟平均。</li>
          <li>樣本越少，越往聯盟平均拉近：打者以 {sim.stabilizers.batter_pa} 打席、投手以 {sim.stabilizers.pitcher_bf} 名對戰打者為權重。</li>
          <li>五種結果加起來是 100%。保送包含觸身球，失誤上壘不計入。</li>
          <li>沒有考慮左右投打、球場、局勢與當天狀況；公開資料也沒有這兩人的實際對戰結果。</li>
        </ul>
      </section>
    </div>
  );
}

export default function Matchup({ batter, pitcher }: { batter?: string; pitcher?: string }) {
  useDocumentTitle("打者對投手");
  const players = useDataset("players.json");
  const sim = useDataset("sim.json");
  return (
    <div className="page stack">
      <PageHead title="打者對投手">選一位打者和一位投手，看這一個打席最可能發生什麼。</PageHead>
      <Gate<[PlayerSummary[], SimInputs]> states={[players, sim]}>
        {(p, s) => <MatchupView players={p} sim={s} batterId={batter} pitcherId={pitcher} />}
      </Gate>
    </div>
  );
}
