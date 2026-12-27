import { useDataset, useDocumentTitle } from "../app/hooks";
import { ChartFrame } from "../components/chartFrame";
import { FavouriteButton } from "../components/FavouriteButton";
import { Icon } from "../components/Icon";
import { Answer, PageHead } from "../components/PageHead";
import { ScrollRegion } from "../components/ScrollRegion";
import { ShareLink } from "../components/ShareLink";
import { SnapshotNotice } from "../components/SnapshotNotice";
import { EmptyState, Gate } from "../components/States";
import { formatMetric, formatMonthDay, formatPercent, formatSigned } from "../lib/format";
import { regularPitcher } from "../lib/duel";
import { defaultLineup, matchupProbabilities, onBaseProbability } from "../lib/lineup";
import { routeToHash } from "../lib/router";
import { expectedWins, placeTeam, standing, topPlayers } from "../lib/teamPage";
import type { LeagueData, PlayerSummary, PlayerType, Provenance, SimInputs, TeamRow } from "../lib/types";
import "./Team.css";

const TOP = 5;
/** The estimate each list is ordered by: getting on base for batters, strikeouts for pitchers. */
const BEST: Record<PlayerType, { key: string; title: string; label: string; unit: string; fmt: "rate3" | "pct1" }> = {
  batter: { key: "obp", title: "最會上壘的打者", label: "上壘率", unit: "打席", fmt: "rate3" },
  pitcher: { key: "k_rate", title: "三振能力最好的投手", label: "三振率", unit: "對戰打者", fmt: "pct1" },
};

function TopPlayers({ players, team, type }: { players: PlayerSummary[]; team: string; type: PlayerType }) {
  const { key, title, label, unit, fmt } = BEST[type];
  const rows = topPlayers(players, team, type, key, TOP);
  return (
    <section className="card" data-testid={`team-top-${type}`}>
      <div className="row spread">
        <h2>{title}</h2>
        <a className="team-more" href={routeToHash({ name: "talent", type, team })}>看全隊{type === "batter" ? "打者" : "投手"}</a>
      </div>
      <ScrollRegion label={title}>
        <table>
          <thead>
            <tr>
              <th scope="col" className="star-cell"><span className="visually-hidden">收藏</span></th>
              <th scope="col">球員</th><th scope="col" className="num">{unit}</th>
              <th scope="col" className="num">{label}</th><th scope="col" className="num">真實實力</th><th scope="col" className="num team-wide">80% 區間</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const t = p.talent[key]!;
              return (
                <tr key={p.player_id}>
                  <td className="star-cell"><FavouriteButton compact id={p.player_id} type={type} name={p.name} /></td>
                  <th scope="row"><a href={routeToHash({ name: "player", type, id: p.player_id })}>{p.name}</a>{!p.qualified && <span className="badge">小樣本</span>}</th>
                  <td className="num">{p.trials}</td>
                  <td className="num">{formatMetric(t.raw, fmt)}</td>
                  <td className="num strong">{formatMetric(t.mean, fmt)}</td>
                  <td className="num muted team-wide">{formatMetric(t.low, fmt)}–{formatMetric(t.high, fmt)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </ScrollRegion>
    </section>
  );
}

/** Where the club stands among the six on each measure: one line per measure, best on the right. */
function PlaceChart({ league, team }: { league: LeagueData; team: TeamRow }) {
  const rows = placeTeam(league, team);
  return (
    <ChartFrame
      title="在六隊裡的位置（越右邊越好）"
      summary={rows.map((r) => `${r.label} ${r.show(r.value(team))}，第 ${r.rank}`).join("；")}
      table={
        <table>
          <thead><tr><th scope="col">球隊</th>{rows.map((r) => <th scope="col" className="num" key={r.key}>{r.label}</th>)}</tr></thead>
          <tbody>{league.teams.map((t) => <tr key={t.team}><th scope="row">{t.team}</th>{rows.map((r) => <td className="num" key={r.key}>{r.show(r.value(t))}</td>)}</tr>)}</tbody>
        </table>
      }
    >
      <ul className="place-rows">
        {rows.map((r) => (
          <li key={r.key}>
            <span className="place-label">{r.label}</span>
            <span className="place-track">
              {r.marks.map((m) => <i key={m.team} data-own={m.team === team.team || undefined} style={{ left: `${m.at * 100}%` }} />)}
            </span>
            <span className="place-value"><strong>{r.show(r.value(team))}</strong><small>第 {r.rank}</small></span>
          </li>
        ))}
      </ul>
    </ChartFrame>
  );
}

function TeamView({ name, league, players, sim, provenance }: { name: string; league: LeagueData; players: PlayerSummary[]; sim: SimInputs; provenance: Provenance }) {
  const team = league.teams.find((t) => t.team === name);
  const day = formatMonthDay(provenance.generated_at);
  const switcher = (
    <nav aria-label="切換球隊" className="team-switch">
      <ul>
        {league.teams.map((t) => (
          <li key={t.team}><a href={routeToHash({ name: "team", team: t.team })} aria-current={t.team === name ? "page" : undefined}>{t.team}</a></li>
        ))}
      </ul>
    </nav>
  );
  if (!team) {
    return (
      <div className="stack">
        <PageHead title="球隊專頁" />
        {switcher}
        <EmptyState title="找不到這支球隊"><p>網址裡的「{name}」不在這份資料的六支球隊裡，請從上方選一隊。</p></EmptyState>
      </div>
    );
  }
  const place = standing(league, team);
  const sims = team.simulation;
  const luck = team.luck_wins;
  const lineup = defaultLineup(players, sim, team.team);
  const nameOf = new Map(players.filter((p) => p.type === "batter").map((p) => [p.player_id, p]));

  return (
    <div className="stack">
      <PageHead title={team.team} />
      {switcher}
      <Answer title={`${day}當時排第 ${place}，半季第一機率 ${formatPercent(sims.first_place_probability, 1)}`}>
        {team.wins} 勝 {team.losses} 敗{team.ties > 0 && ` ${team.ties} 和`}，還剩 {sims.games_remaining} 場。照得失分推算應該贏 {expectedWins(team).toFixed(1)} 場，
        {luck === 0 ? "和實際一樣" : <>實際{luck > 0 ? "多贏了" : "少贏了"} <strong>{Math.abs(luck).toFixed(1)}</strong> 場</>}。
      </Answer>

      <dl className="team-facts" data-testid="team-facts">
        <div><dt>戰績（勝－敗{team.ties > 0 && "－和"}）</dt><dd>{team.wins}-{team.losses}{team.ties > 0 && `-${team.ties}`}</dd><dd className="fact-note">{team.games_behind ? `落後第一 ${team.games_behind} 場` : "勝差 0"}・近 10 場 {team.recent}</dd></div>
        <div><dt>得分／失分</dt><dd>{team.runs_scored}／{team.runs_allowed}</dd><dd className="fact-note">得失分差 {formatSigned(team.run_diff, 0)}</dd></div>
        <div><dt>期望勝場差</dt><dd>{formatSigned(luck)}</dd><dd className="fact-note">實際 {team.wins} 勝，期望 {expectedWins(team).toFixed(1)} 勝</dd></div>
        <div><dt>半季第一機率</dt><dd>{formatPercent(sims.first_place_probability, 1)}</dd><dd className="fact-note">預估 {sims.projected_wins_mean.toFixed(1)} 勝（{sims.projected_wins_p10}–{sims.projected_wins_p90}）</dd></div>
      </dl>

      <section className="grid grid-2">
        <TopPlayers players={players} team={team.team} type="batter" />
        <TopPlayers players={players} team={team.team} type="pitcher" />
      </section>
      <p className="muted small team-note">依真實實力排序：原始成績往聯盟平均拉近後的估計。球員算在快照當時所屬的球隊，成績是全季累積；標「小樣本」的球員還沒達比較門檻。</p>

      <section className="grid grid-2">
        <div className="card"><PlaceChart league={league} team={team} /></div>
        <div className="card" data-testid="team-lineup">
          <h2>預設打線</h2>
          <p className="muted small">打席數最多的 9 位打者，依打席數排列，不是官方先發名單。數字是面對聯盟平均投手的上壘機率。</p>
          <ol className="team-order">
            {lineup.map((id) => (
              <li key={id}>
                <a href={routeToHash({ name: "player", type: "batter", id })}>{nameOf.get(id)?.name ?? id}</a>
                <span className="muted">{formatPercent(onBaseProbability(matchupProbabilities(sim, id)), 1)}</span>
              </li>
            ))}
          </ol>
          <div className="row">
            <a className="btn" href={routeToHash({ name: "teams", left: team.team })}>和其他球隊比較</a>
            <a className="btn btn-primary" href={routeToHash({ name: "lineup", team: team.team })}><Icon name="diamond" size={18} />到打線實驗室調整</a>
            <a className="btn" href={routeToHash({ name: "duel", b: { ids: lineup, pitcher: regularPitcher(players, sim, team.team) } })}>和全聯盟最強隊打一場</a>
            {lineup[0] && <a className="btn" href={routeToHash({ name: "matchup", batter: lineup[0] })}><Icon name="bat" size={18} />看打者對投手</a>}
          </div>
        </div>
      </section>

      <SnapshotNotice provenance={provenance} />

      <div className="row">
        <a className="btn" href={routeToHash({ name: "teams" })}>六隊攻守比較</a>
        <a className="btn" href={routeToHash({ name: "season" })}>季末模擬</a>
        <ShareLink path={`team/${team.team}`} />
      </div>
    </div>
  );
}

export default function Team({ team }: { team: string }) {
  useDocumentTitle(team);
  const league = useDataset("league.json");
  const players = useDataset("players.json");
  const sim = useDataset("sim.json");
  const provenance = useDataset("provenance.json");
  return (
    <div className="page">
      <Gate<[LeagueData, PlayerSummary[], SimInputs, Provenance]> states={[league, players, sim, provenance]} heading={team}>
        {(l, p, s, v) => <TeamView name={team} league={l} players={p} sim={s} provenance={v} />}
      </Gate>
    </div>
  );
}
