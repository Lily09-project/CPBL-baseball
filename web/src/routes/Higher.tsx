import { useEffect, useMemo, useRef, useState } from "react";
import { useDataset, useDocumentTitle, useRoute } from "../app/hooks";
import { Icon } from "../components/Icon";
import { Answer, PageHead } from "../components/PageHead";
import { SaveImage } from "../components/SaveImage";
import { ShareLink } from "../components/ShareLink";
import { EmptyState, Gate } from "../components/States";
import { TriesChart } from "../components/TriesChart";
import { formatMonthDay } from "../lib/format";
import { BEST_KEY, bestOf, figureText, gapText, newSeed, questionAt, regulars, truth, type Call, type Figure, type Question } from "../lib/higher";
import { routeToHash } from "../lib/router";
import { useStoredList } from "../lib/storedList";
import type { PlayerDetail, Provenance } from "../lib/types";
import "./Higher.css";

/** Marks shown on the board: the latest ten answers. */
const MARKS = 10;
const words = (figure: Figure) => (figure.unit ? { higher: "比較多", lower: "比較少", ask: "多還是少" } : { higher: "比較高", lower: "比較低", ask: "高還是低" });
const withUnit = (player: PlayerDetail, figure: Figure) => `${figureText(player, figure)}${figure.unit && ` ${figure.unit}`}`;

function Side({ player, figure, open, side }: { player: PlayerDetail; figure: Figure; open: boolean; side: "known" | "hidden" }) {
  return (
    <div className="higher-side" data-testid={`higher-${side}`}>
      <p className="higher-team">{player.team}</p>
      <p className="higher-name">{player.name}</p>
      <p className="higher-value">{open ? <>{figureText(player, figure)}{figure.unit && <small>{figure.unit}</small>}</> : <><span aria-hidden="true">?</span><span className="visually-hidden">還不知道</span></>}</p>
    </div>
  );
}

/** Every question of a finished run, so a guess that went wrong can be looked up. */
function RunList({ questions, calls }: { questions: readonly Question[]; calls: readonly Call[] }) {
  return (
    <section className="higher-run" aria-labelledby="higher-run-title" data-testid="higher-run">
      <h2 id="higher-run-title">這一輪的題目</h2>
      <ol>
        {questions.map((question, i) => {
          const right = truth(question) === calls[i];
          return (
            <li key={i} data-right={right || undefined}>
              <span><strong>{question.figure.label}</strong> <span className="muted">{right ? "答對" : "答錯"}</span></span>
              {[question.known, question.hidden].map((player) => (
                <span key={player.player_id}><a href={routeToHash({ name: "player", type: player.type, id: player.player_id })}>{player.name}</a> {withUnit(player, question.figure)}</span>
              ))}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Run({ people, seed, provenance, onAgain }: { people: readonly PlayerDetail[]; seed: number; provenance: Provenance; onAgain: () => void }) {
  const stored = useStoredList(BEST_KEY);
  const best = bestOf(stored.ids);
  const [calls, setCalls] = useState<Call[]>([]);
  /** The latest answer stays on the board until the next question is asked for. */
  const [open, setOpen] = useState(false);
  /** The best run before this one, so the end can say whether it was beaten. */
  const [before] = useState(best);
  const action = useRef<HTMLButtonElement>(null);
  const moved = useRef(false);
  const questions = useMemo(() => Array.from({ length: calls.length + 1 }, (_, i) => questionAt(people, seed, i)), [people, seed, calls.length]);
  const question = questions[open ? calls.length - 1 : calls.length];

  // The button just pressed is gone, so the keyboard goes on from the one that took its place.
  useEffect(() => {
    if (moved.current) action.current?.focus({ preventScroll: true });
  }, [open]);

  if (!question) return <EmptyState title="這一組題目出不來"><p><a href={routeToHash({ name: "guess" })}>改玩猜猜我是誰</a></p></EmptyState>;

  const { figure, known, hidden } = question;
  const right = open && truth(question) === calls.at(-1);
  const over = open && !right;
  const score = over ? calls.length - 1 : calls.length;
  const word = words(figure);
  const ask = `${hidden.name}的${figure.label}，比${known.name}${word.ask}？`;
  const verdict = `${hidden.name}${gapText(question)}`;
  const title = !open ? ask : right ? `答對了，${verdict}` : `答錯了，${verdict}`;
  const until = `成績截至 ${formatMonthDay(provenance.generated_at)}。`;
  const call = (choice: Call) => {
    const next = [...calls, choice];
    moved.current = true;
    setCalls(next);
    setOpen(true);
    if (truth(question) === choice && next.length > best) stored.change([String(next.length)]);
  };
  const shown = calls.slice(-MARKS);
  const results = shown.map((_, i) => (over && i === shown.length - 1 ? "miss" as const : "hit" as const));

  return (
    <>
      <Answer title={title}>
        {over
          ? <>{score > 0 ? `這一輪連續答對 ${score} 題` : "這一輪第一題就結束了"}{score > before ? before > 0 ? `，打破你原本的 ${before} 題。` : "，這是你的第一個紀錄。" : best > 0 ? `，你的最高紀錄是 ${best} 題。` : "，再來一輪吧。"}</>
          : right ? "再來一題。越後面，兩個人越接近。" : <>答對就繼續，答錯就結束。{until}</>}
      </Answer>
      <section className="higher-board" aria-label="這一題" data-testid="higher-board">
        <p className="higher-kicker"><span>第 {open ? calls.length : calls.length + 1} 題・{figure.type === "batter" ? "打者" : "投手"}・{figure.label}</span><span>連續答對 <strong data-testid="higher-score">{score}</strong> 題・最高 <strong data-testid="higher-best">{best}</strong> 題</span></p>
        <div className="higher-pair" data-result={open ? (right ? "right" : "wrong") : undefined}>
          <Side player={known} figure={figure} open side="known" />
          <Side player={hidden} figure={figure} open={open} side="hidden" />
        </div>
        <TriesChart results={results} total={MARKS} />
      </section>
      <p role="status" className="visually-hidden">{open ? `${title}。${known.name} ${withUnit(known, figure)}，${hidden.name} ${withUnit(hidden, figure)}。` : ""}</p>
      {!open ? (
        <div className="higher-choices" role="group" aria-label={ask}>
          <button ref={action} type="button" className="btn btn-primary" onClick={() => call("higher")}><Icon name="up" size={20} />{word.higher}</button>
          <button type="button" className="btn btn-primary" onClick={() => call("lower")}><Icon name="down" size={20} />{word.lower}</button>
        </div>
      ) : right ? (
        <div className="higher-choices">
          <button ref={action} type="button" className="btn btn-primary" onClick={() => setOpen(false)}>下一題</button>
        </div>
      ) : (
        <div className="higher-done">
          <button ref={action} type="button" className="btn btn-primary" onClick={onAgain}><Icon name="ball" size={18} />再玩一輪</button>
          <SaveImage chart={<TriesChart results={results} total={MARKS} />} card={{
            file: "cpbl-higher",
            kicker: `比大小 · 第 ${seed} 組題目`,
            title: score > 0 ? `我連續答對 ${score} 題` : "我第一題就答錯，換你試試",
            figures: [{ label: "這一輪", value: `連續 ${score} 題` }, { label: "最高紀錄", value: `${best} 題` }],
            note: `比兩位中職球員的成績，猜誰比較高，答對就繼續。${until}`,
          }} />
          <ShareLink hash={routeToHash({ name: "higher", seed })} label="複製同一組題目給朋友" copied="已複製。打開網址就是同一組題目。" />
        </div>
      )}
      {!open && figure.lowerIsBetter && <p className="muted higher-hint">{figure.label}越低代表投得越好，這裡只比數字大小。</p>}
      {over && <RunList questions={questions.slice(0, calls.length) as Question[]} calls={calls} />}
      <p className="small muted">題目只從出賽夠多的 {people.length} 位球員裡出。最高紀錄只記在這個瀏覽器裡，不會上傳。</p>
    </>
  );
}

export default function Higher({ seed }: { seed?: number }) {
  useDocumentTitle("比大小");
  const [, navigate] = useRoute();
  const [own, setOwn] = useState(() => newSeed());
  const batters = useDataset("player-details-batter.json"), pitchers = useDataset("player-details-pitcher.json"), provenance = useDataset("provenance.json");
  const people = useMemo(
    () => (batters.status === "ready" && pitchers.status === "ready" ? [...regulars(batters.data), ...regulars(pitchers.data)] : []),
    [batters, pitchers],
  );
  const current = seed ?? own;
  const again = () => {
    setOwn(newSeed());
    // A run from a friend's address ends there; the next one is new.
    if (seed !== undefined) navigate({ name: "higher" });
  };
  return (
    <div className="page stack higher">
      <PageHead title="比大小" />
      <Gate states={[batters, pitchers, provenance]}>
        {(_batters, _pitchers, source) => <Run key={current} people={people} seed={current} provenance={source} onAgain={again} />}
      </Gate>
    </div>
  );
}
