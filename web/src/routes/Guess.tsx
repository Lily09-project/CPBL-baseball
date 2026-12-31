import { useEffect, useId, useMemo, useState } from "react";
import { useDataset, useDocumentTitle, useRoute } from "../app/hooks";
import { Icon } from "../components/Icon";
import { Answer, PageHead } from "../components/PageHead";
import { SaveImage } from "../components/SaveImage";
import { ScrollRegion } from "../components/ScrollRegion";
import { EmptyState, Gate } from "../components/States";
import { TriesChart, type TryResult } from "../components/TriesChart";
import { formatMonthDay } from "../lib/format";
import {
  candidates, CLUES, clueFigures, dailyPlayer, gameOf, HISTORY_KEY, hintsFor, isPast, isSkip, MAKEUP_KEY, makeupAttempts, MAX_TRIES, practicePlayers, puzzleDate,
  puzzleNumber, recordResult, resultOf, skipAttempt, storeAttempts, storedAttempts, storeMakeup, tally, TODAY_KEY, type Game, type Tally,
} from "../lib/guess";
import { routeToHash } from "../lib/router";
import { searchPlayers } from "../lib/search";
import { useStoredList } from "../lib/storedList";
import type { PlayerDetail, PlayerSummary, Provenance } from "../lib/types";
import "./Guess.css";

const ROLE = { batter: "打者", pitcher: "投手" } as const;
const SHOWN = 6;
/** Earlier days listed at first, and added each time more are asked for. */
const PAST_DAYS = 7;
type Mode = "today" | "practice" | "makeup";

const dayText = (puzzle: number) => {
  const [year, month, day] = puzzleDate(puzzle).split("-").map(Number) as [number, number, number];
  return `${month}/${day}（${"日一二三四五六"[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]}）`;
};
const outcome = (result: number) => (result ? `第 ${result} 次猜中` : "沒有猜中");

const resultsOf = (game: Game): TryResult[] => game.attempts.map((_, i) => (game.won && i === game.attempts.length - 1 ? "hit" : "miss"));

/** Type a name, pick it from the list, then guess: two steps, so a slip of the finger does not cost an attempt. */
function GuessForm({ people, used, onGuess, onSkip }: { people: PlayerSummary[]; used: readonly string[]; onGuess: (id: string) => void; onSkip: () => void }) {
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<PlayerSummary | null>(null);
  const [active, setActive] = useState(0);
  const id = useId();
  const open = useMemo(() => people.filter((p) => !used.includes(p.player_id)), [people, used]);
  const found = useMemo(() => (chosen ? [] : searchPlayers(open, query, Number.POSITIVE_INFINITY)), [open, query, chosen]);
  const shown = found.slice(0, SHOWN);
  const choose = (player: PlayerSummary | undefined) => {
    if (!player) return;
    setChosen(player);
    setQuery(player.name);
  };
  const submit = () => {
    if (!chosen) return;
    onGuess(chosen.player_id);
    setChosen(null);
    setQuery("");
    setActive(0);
  };
  return (
    <form className="guess-form" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <label htmlFor={id}>你猜是哪位{ROLE[people[0]?.type ?? "batter"]}？</label>
      <div className="guess-entry">
        <input id={id} className="input" role="combobox" autoComplete="off" aria-expanded={shown.length > 0} aria-controls={shown.length > 0 ? `${id}-list` : undefined} aria-autocomplete="list"
          aria-activedescendant={shown[active] ? `${id}-${active}` : undefined} placeholder="輸入姓名或球隊" value={query}
          onChange={(e) => { setQuery(e.target.value); setChosen(null); setActive(0); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.min(Math.max(a + (e.key === "ArrowDown" ? 1 : -1), 0), Math.max(shown.length - 1, 0)));
            } else if (e.key === "Enter" && !chosen) {
              // The button is off until somebody is chosen, and a form with its button off ignores Enter.
              e.preventDefault();
              choose(shown[active]);
            } else if (e.key === "Escape") { setQuery(""); setChosen(null); }
          }} />
        <button type="submit" className="btn btn-primary" disabled={!chosen}>就猜這位</button>
      </div>
      <ul hidden={shown.length === 0} id={`${id}-list`} role="listbox" aria-label="可以猜的球員" className="guess-options">
        {shown.map((p, i) => (
          <li key={p.player_id} id={`${id}-${i}`} role="option" aria-selected={i === active} onMouseEnter={() => setActive(i)} onClick={() => choose(p)}>
            <strong>{p.name}</strong><span>{p.team}</span>
          </li>
        ))}
      </ul>
      {query && !chosen && found.length === 0 && <p className="small muted" role="status">找不到「{query}」。只有打席或面對打者數夠多的球員會出題。</p>}
      {found.length > SHOWN && <p className="small muted">還有 {found.length - SHOWN} 位，再多打幾個字。</p>}
      <button type="button" className="guess-skip" onClick={onSkip}>想不出來，直接看下一個提示（算一次）</button>
    </form>
  );
}

function Attempts({ game, answer, details }: { game: Game; answer: PlayerDetail; details: Record<string, PlayerDetail> }) {
  const clues = CLUES[answer.type];
  return (
    <ScrollRegion label="你猜過的球員">
      <table className="guess-table" data-testid="guess-attempts">
        <caption>和謎底比一比</caption>
        <thead>
          <tr><th scope="col">球員</th>{clues.map((clue) => <th key={clue.key} scope="col" className="num">{clue.label}</th>)}</tr>
        </thead>
        <tbody>
          <tr className="guess-target">
            <th scope="row">{game.over ? answer.name : "謎底"}</th>
            {clueFigures(answer).map((figure) => <td key={figure.label} className="num">{figure.value}</td>)}
          </tr>
          {game.attempts.map((attempt) => {
            const player = details[`${attempt}:${answer.type}`];
            if (!player || player.player_id === answer.player_id) return null;
            const same = player.team === answer.team;
            return (
              <tr key={attempt}>
                <th scope="row">{player.name}<small data-same={same || undefined}>{same ? "同隊" : "不同隊"}</small></th>
                {clueFigures(player).map((figure) => <td key={figure.label} className="num">{figure.value}</td>)}
              </tr>
            );
          })}
        </tbody>
      </table>
    </ScrollRegion>
  );
}

/** The days before today: what became of each, and a way to play the ones that were missed. */
function PastDays({ today, current, players, history, makeups }: { today: number; current?: number; players: PlayerSummary[]; history: readonly string[]; makeups: readonly string[] }) {
  const [count, setCount] = useState(PAST_DAYS);
  const days = Array.from({ length: Math.min(count, today - 1) }, (_, i) => today - 1 - i);
  if (days.length === 0) return null;
  return (
    <section className="guess-past" aria-labelledby="guess-past-title" data-testid="guess-past">
      <h2 id="guess-past-title">前幾天的題目</h2>
      <p className="muted">漏掉的可以補玩。結果會記下來，但不算進連續天數。</p>
      <ol>
        {days.map((puzzle) => {
          const onTime = resultOf(history, puzzle), later = resultOf(makeups, puzzle);
          const result = onTime ?? later;
          const player = dailyPlayer(players, puzzle);
          return (
            <li key={puzzle}>
              <span><strong>第 {puzzle} 題</strong> <span className="muted">{dayText(puzzle)}{player && `・${ROLE[player.type]}`}</span></span>
              {puzzle === current ? <span className="muted">正在玩這題</span>
                : result !== undefined && player ? <span>{onTime === undefined && "補玩"}{outcome(result)}，是<a href={routeToHash({ name: "player", type: player.type, id: player.player_id })}>{player.name}</a></span>
                  : <a className="btn" href={routeToHash({ name: "guess", day: puzzle })}>{makeupAttempts(makeups, puzzle).length ? "繼續玩" : "補玩"}<span className="visually-hidden">第 {puzzle} 題</span></a>}
            </li>
          );
        })}
      </ol>
      {today - 1 > days.length && <button type="button" className="btn" onClick={() => setCount(count + PAST_DAYS)}>再往前看 {Math.min(PAST_DAYS, today - 1 - days.length)} 題</button>}
    </section>
  );
}

function Record({ record, makeups }: { record: Tally; makeups: Tally }) {
  const most = Math.max(...record.byAttempt, 1);
  return (
    <section className="card guess-record" aria-labelledby="guess-record-title" data-testid="guess-record">
      <h2 id="guess-record-title">你的戰績</h2>
      <dl>
        <div><dt>玩過</dt><dd>{record.played} 題</dd></div>
        <div><dt>猜中</dt><dd>{record.won} 題</dd></div>
        <div><dt>連續猜中</dt><dd>{record.streak} 天</dd></div>
        <div><dt>最長連續</dt><dd>{record.best} 天</dd></div>
      </dl>
      <ol>
        {record.byAttempt.map((n, i) => (
          <li key={i}><span>第 {i + 1} 次猜中</span><i aria-hidden="true"><b style={{ width: `${(100 * n) / most}%` }} /></i><strong>{n}</strong></li>
        ))}
      </ol>
      {makeups.played > 0 && <p>另外補玩 {makeups.played} 題，猜中 {makeups.won} 題。補玩不算進上面的數字。</p>}
      <p className="small muted">只記在這個瀏覽器裡，不會上傳。</p>
    </section>
  );
}

function GuessBoard({ puzzle, mode, again, missed, players, answer, details, provenance, attempts, onAttempt, record, makeups }: {
  /** `again`: this day was finished before, so another go changes nothing. `missed`: the latest day still to be made up. */
  puzzle: number; mode: Mode; again?: number; missed?: number; players: PlayerSummary[]; answer: PlayerDetail; details: Record<string, PlayerDetail>; provenance: Provenance;
  attempts: string[]; onAttempt: (attempts: string[]) => void; record: Tally; makeups: Tally;
}) {
  const [, navigate] = useRoute();
  const practice = mode === "practice";
  const game = gameOf(attempts, answer.player_id);
  const people = useMemo(() => candidates(players, answer.type), [players, answer.type]);
  const hints = useMemo(() => {
    const names = new Map(players.filter((p) => p.type === answer.type).map((p) => [p.player_id, p]));
    return hintsFor(answer, (id) => names.get(id));
  }, [answer, players]);
  const name = practice ? `練習題 ${puzzle}` : `第 ${puzzle} 題${mode === "makeup" ? `・${dayText(puzzle)}補玩` : ""}`;
  const left = MAX_TRIES - game.attempts.length;
  const headline = game.won ? `第 ${game.attempts.length} 次猜中，是${answer.name}` : game.over ? `六次用完，謎底是${answer.name}` : `看成績，猜猜這位${ROLE[answer.type]}是誰`;
  const last = game.attempts.at(-1);
  const guessed = last === undefined || isSkip(last) ? undefined : details[`${last}:${answer.type}`];
  const said = !last ? "" : game.over ? headline : `${guessed ? `不是${guessed.name}，${guessed.team === answer.team ? "但在同一隊" : "也不在同一隊"}` : "跳過一次"}。提示 ${game.hints}：${hints[game.hints - 1]?.text ?? ""}`;
  const wrong = game.attempts.some((attempt) => !isSkip(attempt) && attempt !== answer.player_id);
  const another = () => {
    const total = practicePlayers(players).length;
    const next = 1 + Math.floor(Math.random() * total);
    navigate({ name: "guess", practice: practice && next === puzzle ? (next % total) + 1 : next });
  };

  return (
    <>
      <Answer title={headline}>
        {game.over
          ? practice ? "練習題不算進戰績，想玩幾題都可以。" : mode === "makeup" ? (again === undefined ? "這題記在補玩紀錄裡，不算進連續天數。" : "這題之前玩過，這次不會改變紀錄。") : "下一題在台北時間午夜 12 點換上。"
          : `共 ${MAX_TRIES} 次機會，每猜錯一次就多一個提示。成績截至 ${formatMonthDay(provenance.generated_at)}。`}
      </Answer>
      {again !== undefined && !game.over && <p className="notice">這題你玩過了，{outcome(again)}。可以再玩一次，不會改變紀錄。</p>}
      <div className="guess-layout">
        <section className="guess-board" aria-label="謎底的成績" data-testid="guess-board">
          <p className="guess-kicker"><span>{name}</span><span>{ROLE[answer.type]}</span></p>
          <p className="guess-name">{game.over ? answer.name : "？？？"}</p>
          <dl>
            {clueFigures(answer).map((figure) => <div key={figure.label}><dt>{figure.label}</dt><dd>{figure.value}</dd></div>)}
          </dl>
          <TriesChart results={resultsOf(game)} total={MAX_TRIES} />
          <p className="guess-left">{game.over ? (game.won ? `用了 ${game.attempts.length} 次` : "沒有猜中") : `還有 ${left} 次機會`}</p>
        </section>

        <div className="guess-play">
          <p role="status" className={game.over || !said ? "visually-hidden" : "guess-said"}>{said}</p>
          {game.over ? (
            <div className="guess-done">
              <a className="btn btn-primary" href={routeToHash({ name: "player", type: answer.type, id: answer.player_id })}>看{answer.name}的完整數據</a>
              {missed !== undefined && <a className="btn" href={routeToHash({ name: "guess", day: missed })}>補玩第 {missed} 題</a>}
              <button type="button" className="btn" onClick={another}><Icon name="ball" size={18} />{practice ? "再練習一題" : "再玩一題練習題"}</button>
              <a className="btn" href={routeToHash({ name: "higher" })}>換玩比大小</a>
              {mode !== "today" && <a className="btn" href={routeToHash({ name: "guess" })}>回到今天的題目</a>}
              <SaveImage chart={<TriesChart results={resultsOf(game)} total={MAX_TRIES} />} card={{
                file: "cpbl-guess",
                kicker: `猜猜我是誰 · ${name} · ${ROLE[answer.type]}`,
                title: game.won ? `我第 ${game.attempts.length} 次就猜中了` : "這題我沒猜中，換你試試",
                figures: clueFigures(answer),
                note: `看成績猜中職球員，每天一題。成績截至 ${formatMonthDay(provenance.generated_at)}。`,
              }} />
            </div>
          ) : (
            <GuessForm key={`${mode}-${puzzle}`} people={people} used={game.attempts} onGuess={(id) => onAttempt([...game.attempts, id])} onSkip={() => onAttempt([...game.attempts, skipAttempt(game.attempts)])} />
          )}
          <ol className="guess-hints" aria-label="提示" data-testid="guess-hints">
            {hints.map((hint, i) => {
              const open = game.over || i < game.hints;
              return (
                <li key={hint.title} data-open={open || undefined}>
                  <span>提示 {i + 1}・{hint.title}</span>
                  {open ? <p>{hint.text}</p> : <p className="muted">再猜錯 {i + 1 - game.hints} 次就打開</p>}
                </li>
              );
            })}
          </ol>
        </div>
      </div>
      {wrong && <Attempts game={game} answer={answer} details={details} />}
      {!practice && game.over && <Record record={record} makeups={makeups} />}
      {!game.over && mode === "today" && record.streak > 0 && <p className="muted">你已經連續猜中 {record.streak} 天，今天也加油。</p>}
    </>
  );
}

function GuessView({ players, provenance, practice, day }: { players: PlayerSummary[]; provenance: Provenance; practice?: number; day?: number }) {
  const [today, setToday] = useState(() => puzzleNumber(new Date()));
  // A page left open overnight moves on to the new day's player when it is looked at again.
  useEffect(() => {
    const check = () => setToday(puzzleNumber(new Date()));
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);
  const stored = useStoredList(TODAY_KEY), history = useStoredList(HISTORY_KEY), makeups = useStoredList(MAKEUP_KEY);
  /** What was tried on this visit, for the games whose attempts are not all kept. */
  const [tried, setTried] = useState<{ game: string; attempts: string[]; again?: number }>({ game: "", attempts: [] });
  const mode: Mode = practice !== undefined ? "practice" : day !== undefined && day !== today ? "makeup" : "today";
  const puzzle = practice ?? day ?? today;
  const answer = useMemo(
    () => (mode === "practice" ? practicePlayers(players)[puzzle - 1] : mode === "today" || isPast(puzzle, today) ? dailyPlayer(players, puzzle) : undefined),
    [players, today, mode, puzzle],
  );
  const details = useDataset(answer ? `player-details-${answer.type}.json` : null);
  if (!answer) {
    return (
      <>
        <PageHead title="猜猜我是誰" />
        <EmptyState title={mode === "makeup" && puzzle > today ? "這一題還沒開放" : "沒有這一題"}><p><a href={routeToHash({ name: "guess" })}>玩今天的題目</a></p></EmptyState>
      </>
    );
  }
  const id = `${mode}-${puzzle}`, playing = tried.game === id;
  const before = mode === "makeup" ? resultOf(history.ids, puzzle) ?? resultOf(makeups.ids, puzzle) : undefined;
  const again = playing ? tried.again : before;
  // A day left unfinished at midnight goes on with the attempts already spent.
  const carried = () => { const kept = makeupAttempts(makeups.ids, puzzle); return kept.length ? kept : storedAttempts(stored.ids, puzzle); };
  const attempts = mode === "today" ? storedAttempts(stored.ids, today) : playing ? tried.attempts : mode === "makeup" && again === undefined ? carried() : [];
  const missed = Array.from({ length: Math.min(PAST_DAYS, today - 1) }, (_, i) => today - 1 - i)
    .find((n) => !(mode === "makeup" && n === puzzle) && resultOf(history.ids, n) === undefined && resultOf(makeups.ids, n) === undefined);
  const onAttempt = (next: string[]) => {
    const game = gameOf(next, answer.player_id);
    if (mode !== "today") {
      setTried({ game: id, attempts: next, again });
      if (mode === "makeup" && again === undefined) makeups.change(storeMakeup(makeups.ids, puzzle, game));
      return;
    }
    stored.change(storeAttempts(today, next));
    if (game.over) history.change(recordResult(history.ids, today, game));
  };
  return (
    <>
      <PageHead title="猜猜我是誰" />
      <Gate states={[details]}>
        {(all) => {
          const detail = all[`${answer.player_id}:${answer.type}`];
          return detail
            ? <GuessBoard puzzle={puzzle} mode={mode} again={again} missed={missed} players={players} answer={detail} details={all} provenance={provenance} attempts={attempts} onAttempt={onAttempt} record={tally(history.ids, today)} makeups={tally(makeups.ids, today)} />
            : <EmptyState title="這一題的成績讀不到"><p>請重新整理，或明天再來。</p></EmptyState>;
        }}
      </Gate>
      {mode !== "practice" && <section className="card" aria-label="近期每日成績">
        <h2>最近七題</h2>
        <p>每日成就 · {[[1,"首勝"],[5,"五勝"],[20,"二十勝"]].map(([count,label])=>String(label)+(tally(history.ids,today).won>=Number(count)?" ✓":" 尚未達成")).join(" · ")} · 紀錄內猜中 {tally(history.ids,today).won} 題，最佳連勝 {tally(history.ids,today).best} 天</p>
        <p>連續猜中 {tally(history.ids, today).streak} 天，補玩與練習另計。</p>
        <div className="daily-strip">{Array.from({ length: Math.min(7, today) }, (_, i) => {
          const day = today - i;
          const score = resultOf(history.ids, day);
          return <div key={day} data-win={!!score}>
            <strong>{i ? "第 " + day + " 題" : "今天"}</strong>
            <span>{score === undefined ? "未完成" : outcome(score)}</span>
          </div>;
        })}</div>
      </section>}
      {mode !== "practice" && <PastDays today={today} current={mode === "makeup" && resultOf(makeups.ids, puzzle) === undefined && resultOf(history.ids, puzzle) === undefined ? puzzle : undefined} players={players} history={history.ids} makeups={makeups.ids} />}
    </>
  );
}

export default function Guess({ practice, day }: { practice?: number; day?: number }) {
  useDocumentTitle("猜猜我是誰");
  const players = useDataset("players.json"), provenance = useDataset("provenance.json");
  return (
    <div className="page stack guess">
      <Gate states={[players, provenance]} heading="猜猜我是誰">
        {(all, source) => <GuessView players={all} provenance={source} practice={practice} day={day} />}
      </Gate>
    </div>
  );
}
