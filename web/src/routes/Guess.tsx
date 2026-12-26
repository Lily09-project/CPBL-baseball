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
  candidates, CLUES, clueFigures, dailyPlayer, gameOf, HISTORY_KEY, hintsFor, isSkip, MAX_TRIES, practicePlayers, puzzleNumber, recordResult, skipAttempt,
  storeAttempts, storedAttempts, tally, TODAY_KEY, type Game, type Tally,
} from "../lib/guess";
import { routeToHash } from "../lib/router";
import { searchPlayers } from "../lib/search";
import { useStoredList } from "../lib/storedList";
import type { PlayerDetail, PlayerSummary, Provenance } from "../lib/types";
import "./Guess.css";

const ROLE = { batter: "打者", pitcher: "投手" } as const;
const SHOWN = 6;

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
        <input id={id} className="input" role="combobox" autoComplete="off" aria-expanded={shown.length > 0} aria-controls={`${id}-list`} aria-autocomplete="list"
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
      <ul id={`${id}-list`} role="listbox" aria-label="可以猜的球員" className="guess-options">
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

function Record({ record }: { record: Tally }) {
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
      <p className="small muted">只記在這個瀏覽器裡，不會上傳。</p>
    </section>
  );
}

function GuessBoard({ puzzle, practice, players, answer, details, provenance, attempts, onAttempt, record }: {
  puzzle: number; practice: boolean; players: PlayerSummary[]; answer: PlayerDetail; details: Record<string, PlayerDetail>; provenance: Provenance;
  attempts: string[]; onAttempt: (attempts: string[]) => void; record: Tally;
}) {
  const [, navigate] = useRoute();
  const game = gameOf(attempts, answer.player_id);
  const people = useMemo(() => candidates(players, answer.type), [players, answer.type]);
  const hints = useMemo(() => {
    const names = new Map(players.filter((p) => p.type === answer.type).map((p) => [p.player_id, p]));
    return hintsFor(answer, (id) => names.get(id));
  }, [answer, players]);
  const name = practice ? `練習題 ${puzzle}` : `第 ${puzzle} 題`;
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
          ? practice ? "練習題不算進戰績，想玩幾題都可以。" : "下一題在台北時間午夜 12 點換上。"
          : `共 ${MAX_TRIES} 次機會，每猜錯一次就多一個提示。成績截至 ${formatMonthDay(provenance.generated_at)}。`}
      </Answer>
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
              <button type="button" className="btn" onClick={another}><Icon name="ball" size={18} />{practice ? "再練習一題" : "再玩一題練習題"}</button>
              {practice && <a className="btn" href={routeToHash({ name: "guess" })}>回到今天的題目</a>}
              <SaveImage chart={<TriesChart results={resultsOf(game)} total={MAX_TRIES} />} card={{
                file: "cpbl-guess",
                kicker: `猜猜我是誰 · ${name} · ${ROLE[answer.type]}`,
                title: game.won ? `我第 ${game.attempts.length} 次就猜中了` : "這題我沒猜中，換你試試",
                figures: clueFigures(answer),
                note: `看成績猜中職球員，每天一題。成績截至 ${formatMonthDay(provenance.generated_at)}。`,
              }} />
            </div>
          ) : (
            <GuessForm key={`${puzzle}-${practice}`} people={people} used={game.attempts} onGuess={(id) => onAttempt([...game.attempts, id])} onSkip={() => onAttempt([...game.attempts, skipAttempt(game.attempts)])} />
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
      {!practice && game.over && <Record record={record} />}
      {!game.over && !practice && record.streak > 0 && <p className="muted">你已經連續猜中 {record.streak} 天，今天也加油。</p>}
    </>
  );
}

function GuessView({ players, provenance, practice }: { players: PlayerSummary[]; provenance: Provenance; practice?: number }) {
  const [today, setToday] = useState(() => puzzleNumber(new Date()));
  // A page left open overnight moves on to the new day's player when it is looked at again.
  useEffect(() => {
    const check = () => setToday(puzzleNumber(new Date()));
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);
  const stored = useStoredList(TODAY_KEY), history = useStoredList(HISTORY_KEY);
  const [tried, setTried] = useState<{ puzzle: number; attempts: string[] }>({ puzzle: 0, attempts: [] });
  const answer = useMemo(() => (practice === undefined ? dailyPlayer(players, today) : practicePlayers(players)[practice - 1]), [players, today, practice]);
  const details = useDataset(answer ? `player-details-${answer.type}.json` : null);
  if (!answer) {
    return (
      <>
        <PageHead title="猜猜我是誰" />
        <EmptyState title="沒有這一題"><p><a href={routeToHash({ name: "guess" })}>玩今天的題目</a></p></EmptyState>
      </>
    );
  }
  const attempts = practice === undefined ? storedAttempts(stored.ids, today) : tried.puzzle === practice ? tried.attempts : [];
  const onAttempt = (next: string[]) => {
    if (practice !== undefined) return setTried({ puzzle: practice, attempts: next });
    stored.change(storeAttempts(today, next));
    const game = gameOf(next, answer.player_id);
    if (game.over) history.change(recordResult(history.ids, today, game));
  };
  return (
    <>
      <PageHead title="猜猜我是誰" />
      <Gate states={[details]}>
        {(all) => {
          const detail = all[`${answer.player_id}:${answer.type}`];
          return detail
            ? <GuessBoard puzzle={practice ?? today} practice={practice !== undefined} players={players} answer={detail} details={all} provenance={provenance} attempts={attempts} onAttempt={onAttempt} record={tally(history.ids, today)} />
            : <EmptyState title="這一題的成績讀不到"><p>請重新整理，或明天再來。</p></EmptyState>;
        }}
      </Gate>
    </>
  );
}

export default function Guess({ practice }: { practice?: number }) {
  useDocumentTitle("猜猜我是誰");
  const players = useDataset("players.json"), provenance = useDataset("provenance.json");
  return (
    <div className="page stack guess">
      <Gate states={[players, provenance]} heading="猜猜我是誰">
        {(all, source) => <GuessView players={all} provenance={source} practice={practice} />}
      </Gate>
    </div>
  );
}
