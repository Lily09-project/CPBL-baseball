import { MatchShelf } from "../components/Scout";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useDataset, useDocumentTitle, useRoute } from "../app/hooks";
import { ChartFrame, Histogram } from "../components/charts";
import { LineupPresets } from "../components/LineupPresets";
import { Icon } from "../components/Icon";
import { Answer, PageHead } from "../components/PageHead";
import { SaveImage } from "../components/SaveImage";
import { ScrollRegion } from "../components/ScrollRegion";
import { ShareLink } from "../components/ShareLink";
import { SnapshotNotice } from "../components/SnapshotNotice";
import { EmptyState, Gate } from "../components/States";
import {
  BEST_NAME, CHALLENGE_NAMES, DUEL_GAMES, DUEL_SEED, duelCdfs, duelHeadline, duelPresets, knownTeam, LAST_INNING, MARGIN_CAP, opsAgainst, presetOf, replayDuel, sideNames, summarizeDuel,
  type DuelScores, type DuelTeam, type Preset, type Side,
} from "../lib/duel";
import { formatPercent } from "../lib/format";
import { groupByTeam, hasBatter, hasPitcher } from "../lib/lineup";
import { routeToHash, type SavedLineup } from "../lib/router";
import type { LeagueData, PlayerSummary, Provenance, SimInputs } from "../lib/types";
import { useSimWorker } from "../workers/useSimWorker";
import "./Duel.css";

const GAMES = DUEL_GAMES.toLocaleString("zh-TW");
const MARGIN_LABELS = Array.from({ length: 2 * MARGIN_CAP + 1 }, (_, i) => {
  const margin = i - MARGIN_CAP;
  if (margin === 0) return "平";
  return `${margin > 0 ? "贏" : "輸"} ${Math.abs(margin)}${Math.abs(margin) === MARGIN_CAP ? "+" : ""}`;
});
/** Phones start with the batters folded away: two sides of nine would push everything else off the screen. */
const roomy = () => typeof window.matchMedia !== "function" || window.matchMedia("(min-width: 761px)").matches;

interface People { teams: string[]; batters: PlayerSummary[]; pitchers: PlayerSummary[]; nameOf: (id: string, type: "batter" | "pitcher") => string }

function PlayerOptions({ teams, players, unit, taken = [] }: { teams: string[]; players: PlayerSummary[]; unit: string; taken?: string[] }) {
  return groupByTeam(teams, players).map((group) => (
    <optgroup key={group.team} label={group.team}>
      {group.items.map((p) => (
        <option key={p.player_id} value={p.player_id} disabled={taken.includes(p.player_id)}>{p.name}（{p.trials} {unit}）</option>
      ))}
    </optgroup>
  ));
}

function TeamPanel({ side, title, team, opponent, presets, people, sim, onChange }: {
  side: Side; title: string; team: DuelTeam; opponent: DuelTeam; presets: Preset[]; people: People; sim: SimInputs; onChange: (team: DuelTeam) => void;
}) {
  const preset = presetOf(presets, team);
  const [open] = useState(roomy);
  const id = (part: string) => `duel-${side}-${part}`;
  return (
    <section className="duel-team" data-side={side} aria-labelledby={id("title")} data-testid={`duel-team-${side}`}>
      <h2 id={id("title")}><i aria-hidden="true" />{title}</h2>
      <div className="duel-fields">
        <div className="field">
          <label htmlFor={id("preset")}>陣容</label>
          <select id={id("preset")} className="input" value={preset?.name ?? ""} onChange={(e) => {
            const chosen = presets.find((p) => p.name === e.target.value);
            if (chosen) onChange({ ids: chosen.ids, pitcher: chosen.pitcher });
          }}>
            {!preset && <option value="">自己挑的陣容</option>}
            {presets.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor={id("pitcher")}>投手</label>
          <select id={id("pitcher")} className="input" value={team.pitcher} onChange={(e) => onChange({ ...team, pitcher: e.target.value })}>
            <PlayerOptions teams={people.teams} players={people.pitchers} unit="打者" />
          </select>
        </div>
      </div>
      <p className="muted small duel-note">{preset?.note ?? "從預設陣容換過人。再選一次上面的陣容就能還原。"}</p>
      <details className="duel-nine" open={open}>
        <summary>9 棒打者，點名字換人</summary>
        <div className="duel-nine-head" aria-hidden="true"><span>棒次</span><span>打者</span><span>對{people.nameOf(opponent.pitcher, "pitcher")}的 OPS</span></div>
        <ol>
          {team.ids.map((batter, slot) => (
            <li key={slot}>
              <span className="duel-slot" aria-hidden="true">{slot + 1}</span>
              <label htmlFor={id(`slot-${slot}`)} className="visually-hidden">{title}第 {slot + 1} 棒</label>
              <select id={id(`slot-${slot}`)} className="input" value={batter} onChange={(e) => onChange({ ...team, ids: team.ids.map((x, i) => (i === slot ? e.target.value : x)) })}>
                <PlayerOptions teams={people.teams} players={people.batters} unit="打席" taken={team.ids.filter((x) => x !== batter)} />
              </select>
              <span className="duel-ops">{opsAgainst(sim, batter, opponent.pitcher).toFixed(3)}</span>
            </li>
          ))}
        </ol>
      </details>
      <a className="duel-lab" href={routeToHash({ name: "lineup", ids: team.ids, pitcher: opponent.pitcher })}>到打線實驗室調整這隊的棒次</a>
    </section>
  );
}

/** One of the simulated games: the line score and every play that scored. */
function OneGame({ sim, a, b, names, people }: { sim: SimInputs; a: DuelTeam; b: DuelTeam; names: Record<Side, string>; people: People }) {
  const [index, setIndex] = useState(0);
  const game = useMemo(() => replayDuel(sim, a, b, index), [sim, a, b, index]);
  const innings = game.innings.a.length;
  const verdict = game.score.a === game.score.b ? "平手" : `${names[game.score.a > game.score.b ? "a" : "b"]}贏`;
  return (
    <section className="card duel-game" aria-labelledby="duel-game-title" data-testid="duel-game">
      <div className="duel-game-head">
        <h2 id="duel-game-title">看其中一場</h2>
        <button type="button" className="btn" onClick={() => setIndex((index + 1) % DUEL_GAMES)}>換下一場</button>
      </div>
      <p role="status">第 {index + 1} 場，{verdict} {Math.max(game.score.a, game.score.b)} 比 {Math.min(game.score.a, game.score.b)}{innings > 9 && `，打到第 ${innings} 局`}</p>
      <ScrollRegion label="逐局比分">
        <table className="linescore">
          <thead>
            <tr>
              <th scope="col">隊伍</th>
              {game.innings.a.map((_, i) => <th key={i} scope="col" className="num">{i + 1}</th>)}
              <th scope="col" className="num">得分</th><th scope="col" className="num">安打</th>
            </tr>
          </thead>
          <tbody>
            {(["a", "b"] as const).map((side) => (
              <tr key={side}>
                <th scope="row">{names[side]}</th>
                {game.innings[side].map((runs, i) => <td key={i} className="num" data-scored={runs > 0 || undefined}>{runs}</td>)}
                <td className="num"><strong>{game.score[side]}</strong></td><td className="num">{game.hits[side]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollRegion>
      {game.scoring.length > 0 ? (
        <ol className="duel-plays">
          {game.scoring.map((play, i) => (
            <li key={i} data-side={play.side}>
              <span className="muted">{play.inning} 局{play.side === "a" ? "上" : "下"}</span>
              <span><strong>{people.nameOf(play.batterId, "batter")}</strong> {play.play}，得 {play.runs} 分</span>
              <span className="num">{play.a}：{play.b}</span>
            </li>
          ))}
        </ol>
      ) : <p className="muted">這場兩隊都沒有得分。</p>}
    </section>
  );
}

function DuelView({ league, players, sim, provenance, route }: { league: LeagueData; players: PlayerSummary[]; sim: SimInputs; provenance: Provenance; route: { a?: SavedLineup; b?: SavedLineup; challenge?: boolean } }) {
  const [, navigate] = useRoute();
  const { run, cancel, progress, error } = useSimWorker();
  const [saveSide, setSaveSide] = useState<Side>("a");
  const [scores, setScores] = useState<(DuelScores & { key: string }) | null>(null);
  const [attempt, setAttempt] = useState(0);
  const people = useMemo<People>(() => {
    const names = new Map(players.map((p) => [`${p.type}:${p.player_id}`, p.name]));
    return {
      teams: league.teams.map((t) => t.team),
      batters: players.filter((p) => p.type === "batter" && hasBatter(sim, p.player_id)),
      pitchers: players.filter((p) => p.type === "pitcher" && hasPitcher(sim, p.player_id)),
      nameOf: (id, type) => names.get(`${type}:${id}`) ?? id,
    };
  }, [league, players, sim]);
  const presets = useMemo(() => duelPresets(players, sim, people.teams), [players, sim, people]);
  const given = { a: knownTeam(sim, route.a), b: knownTeam(sim, route.b) };
  // A challenge needs the other side's lineup. The answering side starts from a club and picks from the clubs:
  // one tap on the league's best nine would settle it before anybody chose a player.
  const challenge = Boolean(route.challenge && given.b);
  const clubs = useMemo(() => presets.filter((p) => p.name !== BEST_NAME), [presets]);
  const a = given.a ?? (challenge ? clubs[0] : presets[0]), b = given.b ?? presets[1];
  const unknown = (route.a && !given.a) || (route.b && !given.b);
  const key = a && b ? JSON.stringify([a.ids, a.pitcher, b.ids, b.pitcher]) : "";

  const play = useCallback(async (wanted: string, isCurrent: () => boolean) => {
    const [aIds, aPitcher, bIds, bPitcher] = JSON.parse(wanted) as [string[], string, string[], string];
    try {
      const result = await run<"duel">({ kind: "duel", ...duelCdfs(sim, { ids: aIds, pitcher: aPitcher }, { ids: bIds, pitcher: bPitcher }), games: DUEL_GAMES, seed: DUEL_SEED });
      if (isCurrent()) setScores({ ...result, key: wanted });
    } catch { /* The worker shows its own errors; cancelled work has no result. */ }
  }, [run, sim]);
  // Every change of players plays the games again; an older run is dropped.
  useEffect(() => {
    if (!key) return;
    let current = true;
    queueMicrotask(() => { if (current) void play(key, () => current); });
    return () => { current = false; cancel(); };
  }, [key, play, cancel, attempt]);

  if (!a || !b) return <EmptyState title="湊不出兩支隊伍"><p>目前的資料裡沒有足夠的打者或投手。</p></EmptyState>;

  const names = challenge ? CHALLENGE_NAMES : sideNames(presets, a, b);
  const result = scores?.key === key ? summarizeDuel(scores) : null;
  const go = (side: Side, team: DuelTeam) => navigate({ name: "duel", a: { ids: a.ids, pitcher: a.pitcher }, b: { ids: b.ids, pitcher: b.pitcher }, [side]: team, challenge }, { replace: true });
  const swap = () => navigate({ name: "duel", a: { ids: b.ids, pitcher: b.pitcher }, b: { ids: a.ids, pitcher: a.pitcher } }, { replace: true });
  const headline = result ? duelHeadline(result, names, challenge) : "兩隊對打中…";
  // Whoever opens it meets this side's nine as the opponent.
  const challengeHash = routeToHash({ name: "duel", b: { ids: a.ids, pitcher: a.pitcher }, challenge: true });
  const share = (value: number | undefined) => (value === undefined ? "—" : formatPercent(value, 1));

  return (
    <div className="stack">
      {challenge && (
        <section className="duel-invite" aria-labelledby="duel-invite-title" data-testid="duel-invite">
          <h2 id="duel-invite-title">有人向你下戰帖</h2>
          <p>對方派{people.nameOf(b.pitcher, "pitcher")}先發，第四棒是{people.nameOf(b.ids[3]!, "batter")}。在「{names.a}」換上你要的 9 棒和投手，每換一次就重打 {GAMES} 場。</p>
          <p><a href={routeToHash({ name: "duel" })}>不接戰帖，自己配兩隊</a></p>
        </section>
      )}
      <Answer title={headline}>
        {result
          ? `模擬 ${GAMES} 場：平均比分 ${result.runsA.toFixed(1)} 比 ${result.runsB.toFixed(1)}，勝率誤差約 ±${(100 * result.winMargin).toFixed(1)} 個百分點。`
          : `用模型讓兩隊打 ${GAMES} 場，幾秒內就有結果。`}
        <strong>這是用球員成績推演的比賽，不是真實戰績。</strong>
      </Answer>
      <p role="status" className="visually-hidden">{result ? headline : ""}</p>
      {unknown && <p className="notice notice-warn">{route.challenge && !given.b ? "這張戰帖的陣容有這份資料找不到的球員，沒辦法照原樣對打，已換成預設陣容。" : "網址裡的陣容有這份資料找不到的球員，已換成預設陣容。"}</p>}
      {error && (
        <div className="notice notice-warn" role="alert">
          <p>模擬失敗：{error}</p>
          <button type="button" className="btn" onClick={() => setAttempt(attempt + 1)}>再試一次</button>
        </div>
      )}

      <section className="duel-board" aria-label="勝率" data-testid="duel-board" aria-busy={!result && !error}>
        <dl>
          <div data-side="a"><dt>{names.a}</dt><dd>{share(result?.win)}</dd></div>
          <div data-side="tie"><dt>平手</dt><dd>{share(result?.tie)}</dd></div>
          <div data-side="b"><dt>{names.b}</dt><dd>{share(result?.loss)}</dd></div>
        </dl>
        {result ? (
          <div className="duel-bar" aria-hidden="true">
            <i data-side="a" style={{ flexGrow: result.win }} /><i data-side="tie" style={{ flexGrow: result.tie }} /><i data-side="b" style={{ flexGrow: result.loss }} />
          </div>
        ) : (
          <div className="duel-bar" role="progressbar" aria-label="模擬進度" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
            <i data-side="a" style={{ flexGrow: progress }} /><i style={{ flexGrow: 1 - progress }} />
          </div>
        )}
      </section>

      {result && <section className="card" aria-label="模擬關鍵表現">
        <h2>勝負關鍵</h2>
        <p>每場平均分差（{names.a} 減 {names.b}）為 {(result.runsA - result.runsB).toFixed(2)} 分。
          一分差共 {(result.counts[MARGIN_CAP - 1]! + result.counts[MARGIN_CAP + 1]!).toLocaleString("zh-TW")} 場，
          六分以上分差共 {(result.counts[0]! + result.counts.at(-1)!).toLocaleString("zh-TW")} 場。</p>
      </section>}
      <section className="duel-teams" aria-label="兩隊陣容">
        <TeamPanel side="a" title={names.a} team={a} opponent={b} presets={challenge ? clubs : presets} people={people} sim={sim} onChange={(team) => go("a", team)} />
        <TeamPanel side="b" title={names.b} team={b} opponent={a} presets={presets} people={people} sim={sim} onChange={(team) => go("b", team)} />
      </section>
      {!challenge && <div className="card stack">
        <label className="field">儲存或載入到哪一隊
          <select className="input" value={saveSide} onChange={(event) => setSaveSide(event.target.value === "b" ? "b" : "a")}>
            <option value="a">球隊 A</option><option value="b">球隊 B</option>
          </select>
        </label>
        <MatchShelf hash={routeToHash({name:"duel",a:{ids:a.ids,pitcher:a.pitcher},b:{ids:b.ids,pitcher:b.pitcher}})}/>
        <LineupPresets title="我的夢幻陣容" snapshot={provenance.snapshot_id} current={saveSide === "a" ? a : b}
          isValid={(lineup) => Boolean(knownTeam(sim, lineup))} onLoad={(lineup) => {
            const team = knownTeam(sim, lineup);
            if (team) go(saveSide, team);
          }} />
      </div>}
      <section className="duel-challenge" aria-labelledby="duel-challenge-title" data-testid="duel-challenge">
        <div>
          <h2 id="duel-challenge-title">{challenge ? "換你回敬對方" : "向朋友下戰帖"}</h2>
          <p>{challenge ? "把你現在的陣容做成戰帖傳回去，看對方能不能贏你。" : `把「${names.a}」的 9 棒和投手做成網址。朋友打開後組一隊來打，看誰的贏面大。`}</p>
        </div>
        <ShareLink key={challengeHash} hash={challengeHash} label={challenge ? "複製回敬的戰帖" : "複製戰帖網址"} copied="已複製。貼給朋友，對方打開就能組隊挑戰。" />
      </section>
      <div className="row">
        {!challenge && <button type="button" className="btn" onClick={swap}><Icon name="compare" size={18} />兩隊互換</button>}
        {!challenge && <ShareLink hash={routeToHash({ name: "duel", a: { ids: a.ids, pitcher: a.pitcher }, b: { ids: b.ids, pitcher: b.pitcher } })} label="複製這組對戰的網址" />}
        <SaveImage disabled={!result} chart={result && <Histogram counts={result.counts} labels={MARGIN_LABELS} highlightFrom={MARGIN_CAP + 1} labelEvery={2} height={260} />} card={{
          file: "cpbl-duel",
          kicker: `夢幻隊對決 · ${challenge ? "接戰帖" : `${names.a} 對 ${names.b}`}`,
          title: headline,
          figures: [
            { label: `${names.a}勝`, value: share(result?.win) },
            { label: `${names.b}勝`, value: share(result?.loss) },
            { label: "平手", value: share(result?.tie) },
            { label: "平均比分", value: result ? `${result.runsA.toFixed(1)} 比 ${result.runsB.toFixed(1)}` : "—" },
            { label: `${names.a}先發投手`, value: people.nameOf(a.pitcher, "pitcher") },
            { label: `${names.b}先發投手`, value: people.nameOf(b.pitcher, "pitcher") },
          ],
          chartTitle: `${names.a}贏幾分、輸幾分（場數，深色是贏）`,
          note: `用球員成績模擬 ${GAMES} 場的估計，不是真實戰績。`,
        }} />
      </div>

      <div className="grid grid-2">
        <OneGame key={key} sim={sim} a={a} b={b} names={names} people={people} />
        <section className="card">
          <ChartFrame
            title={`${names.a}贏幾分、輸幾分`}
            summary={result ? MARGIN_LABELS.map((label, i) => `${label} ${result.counts[i]} 場`).join("，") : "模擬還沒完成"}
            table={
              <table>
                <thead><tr><th scope="col">{names.a}</th><th scope="col" className="num">場數</th></tr></thead>
                <tbody>{MARGIN_LABELS.map((label, i) => <tr key={label}><th scope="row">{label === "平" ? "平手" : `${label.replace("+", "")} 分${label.endsWith("+") ? "以上" : ""}`}</th><td className="num">{result ? result.counts[i]!.toLocaleString("zh-TW") : "—"}</td></tr>)}</tbody>
              </table>
            }
          >
            <Histogram counts={result?.counts ?? MARGIN_LABELS.map(() => 0)} labels={MARGIN_LABELS} highlightFrom={MARGIN_CAP + 1} labelEvery={2} height={220} />
          </ChartFrame>
          <p className="muted small">每根長條是一種分差的場數，深色是{names.a}贏的場次。</p>
        </section>
      </div>

      <section className="card method">
        <h2>怎麼算的</h2>
        <ul>
          <li>每個打席用打線實驗室的同一套算法：打者與對方投手的成績合併，再除以聯盟平均，決定安打、保送、三振或出局。</li>
          <li>兩隊每局都打滿三個出局；9 局平手就延長，最多到第 {LAST_INNING} 局，還是平手就算平手。</li>
          <li>投手投完整場，不會累也不換人。沒有計入守備、左右投打、主場、代打和戰術。</li>
          <li>同一位球員可以同時在兩隊。打擊樣本少的球員，估計值會往聯盟平均拉近。</li>
          <li>「{BEST_NAME}」只看打擊估計，9 個人的守備位置可能排不出來。</li>
        </ul>
      </section>
      <SnapshotNotice provenance={provenance} />
    </div>
  );
}

export default function Duel({ a, b, challenge }: { a?: SavedLineup; b?: SavedLineup; challenge?: boolean }) {
  useDocumentTitle("夢幻隊對決");
  const league = useDataset("league.json");
  const players = useDataset("players.json");
  const sim = useDataset("sim.json");
  const provenance = useDataset("provenance.json");
  return (
    <div className="page stack">
      <PageHead title="夢幻隊對決">從全聯盟挑 9 棒和一位投手，和另一隊打打看，誰的贏面大？</PageHead>
      <Gate<[LeagueData, PlayerSummary[], SimInputs, Provenance]> states={[league, players, sim, provenance]}>
        {(l, p, s, v) => <DuelView league={l} players={p} sim={s} provenance={v} route={{ a, b, challenge }} />}
      </Gate>
    </div>
  );
}
