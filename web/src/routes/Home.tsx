import type { ReactNode } from "react";
import { useDataset, useDocumentTitle } from "../app/hooks";
import { ChartFrame } from "../components/chartFrame";
import { ScrollRegion } from "../components/ScrollRegion";
import { Icon, type IconName } from "../components/Icon";
import { ErrorState, Loading } from "../components/States";
import { formatDate, formatDateTime, formatPercent, formatSigned } from "../lib/format";
import { leagueHeadline, type LeagueHeadline } from "../lib/insights";
import { seasonSentence, seasonStatus } from "../lib/season";
import { MODEL_CARD_URL } from "../lib/links";
import { routeToHash } from "../lib/router";
import type { LeagueData, Provenance } from "../lib/types";
import "./Home.css";


/** The three experiments, each told as the question it answers plus a preview of the answer. */
function questions(headline: LeagueHeadline | null, simulations: number): {
  href: string; step: string; tag: string; title: string; body: string; answer: ReactNode; cta: string; icon: IconName;
}[] {
  return [
    {
      href: routeToHash({ name: "talent", type: "batter" }),
      step: "01",
      tag: "真實實力・Empirical Bayes",
      title: "誰的好成績只是運氣？",
      body: "把小樣本的運氣成分收縮回聯盟平均，附 80% 可信區間，揪出被數字騙到的「小樣本陷阱」。",
      answer: <>每位球員都附 <strong>80% 可信區間</strong>，打擊與投手分開排行</>,
      cta: "看真實實力排行",
      icon: "scout",
    },
    {
      href: routeToHash({ name: "lineup" }),
      step: "02",
      tag: "打線實驗室・Monte Carlo",
      title: "棒次怎麼排最會得分？",
      body: "挑 9 名打者對上任一投手，在瀏覽器裡用壘包－出局數馬可夫鏈模擬上千場比賽，並自動搜尋更好的棒次。",
      answer: <>可一鍵載入<strong>球隊預設打線</strong>，再自己調整棒次比較</>,
      cta: "開始排打線",
      icon: "diamond",
    },
    {
      href: routeToHash({ name: "season" }),
      step: "03",
      tag: "季末模擬・log5",
      title: "誰最可能拿下半季第一？",
      body: `從快照當時的戰績出發，把剩餘賽程模擬 ${simulations.toLocaleString("zh-TW")} 次，量化每隊的最終勝場區間。`,
      answer: headline ? (
        <>
          {headline.leader.team} <strong>{formatPercent(headline.leader.simulation.first_place_probability, 1)}</strong>
          {headline.runnerUp && <>，{headline.runnerUp.team} {formatPercent(headline.runnerUp.simulation.first_place_probability, 1)}</>}
        </>
      ) : (
        <>各隊拿下半季第一的機率</>
      ),
      cta: "看季末模擬",
      icon: "trophy",
    },
  ];
}

/** One tile per character, like a hand-turned scoreboard; the text itself is read out once. */
function Digits({ text }: { text: string }) {
  return (
    <span className="digits">
      <span className="visually-hidden">{text}</span>
      {[...text].map((ch, i) => (
        <span key={i} aria-hidden="true" className={ch === "." ? "digit digit-dot" : ch === "%" ? "digit digit-pc" : "digit"}>{ch}</span>
      ))}
    </span>
  );
}

/** A stitched rule under each section headline. */
function Stitch() {
  return (
    <svg className="stitch" viewBox="0 0 120 14" aria-hidden="true">
      <path d="M0 7H120" />
      <path d="M4 2l5 5-5 5M20 2l5 5-5 5M36 2l5 5-5 5M52 2l5 5-5 5M68 2l5 5-5 5M84 2l5 5-5 5M100 2l5 5-5 5" />
    </svg>
  );
}

/** Hero: the outfield. The computed conclusion in white, the scoreboard beside it. */
function Hero({ league, provenance }: { league: LeagueData; provenance: Provenance }) {
  const headline = leagueHeadline(league);
  const passed = provenance.snapshots.filter((s) => s.quality_status === "pass").length;
  const season = seasonSentence(seasonStatus(provenance.generated_at));
  const ranked = [...league.teams].sort((a, b) => b.simulation.first_place_probability - a.simulation.first_place_probability);
  return (
    <section className="hero outfield" aria-labelledby="home-title" data-testid="headline-insight">
      <div className="hero-inner">
        <div className="hero-story">
          <p className="hero-kicker">
            快照焦點・以 {formatDate(provenance.generated_at)} 戰績模擬 {league.simulations.toLocaleString("zh-TW")} 次
          </p>
          {headline ? (
            <h1 id="home-title" className="hero-title">
              <span className="hero-figure">{formatPercent(headline.leader.simulation.first_place_probability, 1)}</span>
              <span className="phrase">{headline.leader.team}</span>
              <span className="phrase">拿下半季第一</span>
              <span className="phrase">的機率</span>
            </h1>
          ) : (
            <h1 id="home-title" className="hero-title">聯盟脈動</h1>
          )}
          {headline && (
            <>
              <p className="hero-deck">依各隊得失分估計強度，從快照當時的戰績推演剩餘賽程。</p>
              <dl className="hero-chips" aria-label={`${headline.leader.team}半季快照`}>
                <div><dt>已拿下</dt><dd>{headline.leader.simulation.current_wins} 勝</dd></div>
                <div><dt>剩餘賽程</dt><dd>{headline.leader.simulation.games_remaining} 場</dd></div>
                {headline.runnerUp && <div><dt>最接近的對手</dt><dd>{headline.runnerUp.team}</dd></div>}
              </dl>
            </>
          )}
          <div className="row hero-actions">
            <a className="btn btn-primary" href={routeToHash({ name: "season" })}>
              看完整季末模擬 →
            </a>
            <a className="btn" href={routeToHash({ name: "lineup" })}>
              自己排一次打線
            </a>
          </div>
        </div>

        <div className="hero-odds">
          <div className="scoreboard">
            <ChartFrame
              title="半季第一機率・六隊合計 100%"
              summary={ranked.map((t) => `${t.team} ${formatPercent(t.simulation.first_place_probability, 1)}`).join("，")}
              table={
                <table>
                  <thead>
                    <tr>
                      <th scope="col">球隊</th>
                      <th scope="col" className="num">預估勝場</th>
                      <th scope="col" className="num">半季第一機率</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ranked.map((t) => (
                      <tr key={t.team}>
                        <th scope="row">{t.team}</th>
                        <td className="num">{t.simulation.projected_wins_mean.toFixed(1)}</td>
                        <td className="num">{formatPercent(t.simulation.first_place_probability, 1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              }
            >
              <ol className="score-rows">
                {ranked.map((t, i) => {
                  const p = t.simulation.first_place_probability;
                  return (
                    <li key={t.team} className={p === 0 ? "score-out" : i === 0 ? "score-lead" : undefined}>
                      <span className="score-rank" aria-hidden="true">{i + 1}</span>
                      <span className="score-team">
                        {t.team}
                        {p > 0 && (
                          <small>
                            預估 {t.simulation.projected_wins_mean.toFixed(1)} 勝・{t.simulation.projected_wins_p10}–{t.simulation.projected_wins_p90}
                          </small>
                        )}
                      </span>
                      {p > 0 ? <Digits text={formatPercent(p, 1)} /> : <span className="score-zero">{formatPercent(0, 1)}</span>}
                    </li>
                  );
                })}
              </ol>
            </ChartFrame>
          </div>
          <p className="hero-source">
            資料：CPBL 官方公開頁面快照（擷取於 {formatDateTime(provenance.generated_at)} 台北時間，{passed}/{provenance.snapshots.length} 份快照通過品質檢查）。快照之後的比賽沒有納入。情境分析，不是官方預測；非 CPBL 官方服務。
            {season && (
              <>
                {" "}
                <strong data-testid="season-status">{season}</strong>
              </>
            )}
          </p>
          <p className="meta-row">
            <a href={routeToHash({ name: "data" })}>方法與資料驗證</a>
            <a href={MODEL_CARD_URL} target="_blank" rel="noopener noreferrer">
              模型卡<span className="visually-hidden">（在新分頁開啟 GitHub）</span>
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}

/** Small drawings for the three question cards (decoration; the text carries the meaning). */
function QuestionArt({ kind }: { kind: IconName }) {
  if (kind === "scout")
    return (
      <svg className="question-icon" viewBox="0 0 200 130" aria-hidden="true">
        <line x1="64" y1="10" x2="64" y2="120" className="qa-ref" />
        <rect x="40" y="34" width="96" height="10" className="qa-band" />
        <line x1="96" y1="39" x2="176" y2="39" className="qa-link" />
        <circle cx="96" cy="39" r="9" className="qa-white" />
        <rect x="170" y="32" width="14" height="14" className="qa-raw" transform="rotate(45 177 39)" />
        <rect x="24" y="84" width="120" height="10" className="qa-band" />
        <line x1="16" y1="89" x2="80" y2="89" className="qa-link" />
        <circle cx="80" cy="89" r="9" className="qa-white" />
        <rect x="9" y="82" width="14" height="14" className="qa-raw" transform="rotate(45 16 89)" />
      </svg>
    );
  if (kind === "diamond")
    return (
      <svg className="question-icon" viewBox="0 0 200 130" aria-hidden="true">
        <path d="M100 120 20 40A113 113 0 0 1 180 40Z" className="qa-grass" />
        <path d="M100 112 62 74 100 36 138 74Z" className="qa-dirt" />
        <rect x="94" y="106" width="12" height="12" className="qa-white" transform="rotate(45 100 112)" />
        <rect x="132" y="68" width="12" height="12" className="qa-white" transform="rotate(45 138 74)" />
        <rect x="94" y="30" width="12" height="12" className="qa-white" transform="rotate(45 100 36)" />
        <rect x="56" y="68" width="12" height="12" className="qa-white" transform="rotate(45 62 74)" />
      </svg>
    );
  return (
    <svg className="question-icon" viewBox="0 0 200 130" aria-hidden="true">
      <rect x="20" y="12" width="160" height="106" className="qa-board" />
      {[24, 56, 88].map((y, r) => (
        <g key={y}>
          <rect x="32" y={y + 9} width={[58, 46, 40][r]} height="6" className="qa-bar" />
          {[104, 127, 154].map((x, c) => (r === 2 && c === 0 ? null : <rect key={x} x={x} y={y} width="20" height="26" className={r === 0 ? "qa-tile-lead" : "qa-tile"} />))}
        </g>
      ))}
    </svg>
  );
}

/** Standings and luck in one box score: the luck bar is drawn in its own column. */
function StandingsBoard({ league, provenance, featuredTeam }: { league: LeagueData; provenance: Provenance; featuredTeam?: string }) {
  const scale = Math.max(...league.teams.map((t) => Math.abs(t.luck_wins)), 0.1);
  const byLuck = [...league.teams].sort((a, b) => b.luck_wins - a.luck_wins);
  const luckiest = byLuck[0];
  const unluckiest = byLuck.at(-1);
  return (
    <section className="board" aria-labelledby="standings-title">
      <div className="board-main">
        <div className="section-head">
          <div>
            <span className="section-eyebrow">Box Score</span>
            <h2 id="standings-title">戰績與運氣</h2>
            <Stitch />
          </div>
          <span className="section-note">截至 {formatDate(provenance.generated_at)}</span>
        </div>
        <ScrollRegion label="戰績與運氣">
          <table data-testid="standings" className="board-table">
            <caption className="visually-hidden">各隊戰績、畢氏期望勝率與實際減期望勝場</caption>
            <thead>
              <tr>
                <th scope="col">球隊</th>
                <th scope="col" className="num">勝-敗</th>
                <th scope="col" className="num board-wide">勝率</th>
                <th scope="col" className="num board-wide">得失分差</th>
                <th scope="col" className="num">畢氏勝率</th>
                <th scope="col" className="board-luck" aria-hidden="true">
                  <span>← 少贏</span>
                  <span>多贏 →</span>
                </th>
                <th scope="col" className="num">實際−期望</th>
              </tr>
            </thead>
            <tbody>
              {league.teams.map((t, i) => {
                const width = (Math.abs(t.luck_wins) / scale) * 50;
                return (
                  <tr key={t.team} className={t.team === featuredTeam ? "featured-team" : undefined}>
                    <th scope="row">
                      <span className="board-rank" aria-hidden="true">{i + 1}</span>
                      {t.team}
                      {t.team === featuredTeam && <span className="visually-hidden">（半季推演焦點）</span>}
                    </th>
                    <td className="num">
                      {t.wins}-{t.losses}
                      {t.ties ? `-${t.ties}` : ""}
                    </td>
                    <td className="num board-wide">{t.win_pct.toFixed(3)}</td>
                    <td className="num board-wide">{formatSigned(t.run_diff, 0)}</td>
                    <td className="num">{t.pythag_win_pct.toFixed(3)}</td>
                    <td className="board-luck" aria-hidden="true">
                      <span className="luck-track">
                        <span className={t.luck_wins >= 0 ? "luck-bar luck-pos" : "luck-bar luck-neg"} style={{ width: `${width}%` }} />
                      </span>
                    </td>
                    <td className={t.luck_wins > 0 ? "num luck-value luck-value-pos" : "num luck-value"}>{formatSigned(t.luck_wins)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ScrollRegion>
        <p className="board-note">「實際−期望」是實際勝場減去畢氏期望勝場；正值代表比得失分應有的戰績多贏（運氣好），長條向右、綠色。</p>
      </div>
      <aside className="board-side" aria-labelledby="board-side-title">
        <h3 id="board-side-title">怎麼讀這張表</h3>
        <p>畢氏期望勝率只看得失分，比勝敗紀錄更能反映球隊真實強度；兩者的差距通常會隨賽季進行回歸。</p>
        <dl className="board-facts">
          <div>
            <dt><Icon name="ball" size={15} />聯盟平均每場得分</dt>
            <dd>{league.runs_per_game.toFixed(2)}</dd>
          </div>
          {luckiest && (
            <div>
              <dt><Icon name="up" size={15} />運氣最好・{luckiest.team}</dt>
              <dd className={luckiest.luck_wins > 0 ? "fact-pos" : undefined}>{formatSigned(luckiest.luck_wins)}</dd>
            </div>
          )}
          {unluckiest && (
            <div>
              <dt><Icon name="down" size={15} />運氣最差・{unluckiest.team}</dt>
              <dd>{formatSigned(unluckiest.luck_wins)}</dd>
            </div>
          )}
        </dl>
      </aside>
    </section>
  );
}

function FrontPage({ league, provenance }: { league: LeagueData; provenance: Provenance }) {
  const headline = leagueHeadline(league);
  const passed = provenance.snapshots.filter((s) => s.quality_status === "pass").length;
  return (
    <>
      <Hero league={league} provenance={provenance} />
      <div className="front-body">

      <section aria-labelledby="questions-title" className="questions">
        <div className="section-head">
          <div>
            <span className="section-eyebrow">Three Questions</span>
            <h2 id="questions-title">這個實驗室回答三個問題</h2>
            <Stitch />
          </div>
          <a className="section-note" href={routeToHash({ name: "data" })}>資料怎麼驗證 →</a>
        </div>
        <ol className="question-list">
          {questions(headline, league.simulations).map((q) => (
            <li key={q.step}>
              <a className="question" href={q.href}>
                <span className={`question-top question-${q.icon}`}>
                  <span className="question-step" aria-hidden="true">{q.step}</span>
                  <QuestionArt kind={q.icon} />
                </span>
                <span className="question-body">
                <span className="question-tag">{q.tag}</span>
                <h3>{q.title}</h3>
                <p>{q.body}</p>
                <span className="question-answer">{q.answer}</span>
                <span className="question-cta">{q.cta} →</span>
                </span>
              </a>
            </li>
          ))}
        </ol>
      </section>

      <StandingsBoard league={league} provenance={provenance} featuredTeam={headline?.leader.team} />

      <section aria-label="資料可信度" className="trust">
        <ul className="trust-list">
          <li>
            <span className="trust-label"><Icon name="shield" size={15} />官方快照</span>
            <strong>{passed}/{provenance.snapshots.length}</strong>
            <span className="trust-note">通過品質檢查</span>
          </li>
          <li>
            <span className="trust-label"><Icon name="link" size={15} />資料檔驗證</span>
            <strong>SHA-256</strong>
            <span className="trust-note">在你的瀏覽器裡比對</span>
          </li>
          <li>
            <span className="trust-label"><Icon name="chart" size={15} />擷取時間</span>
            <strong>{formatDateTime(provenance.generated_at)}</strong>
            <span className="trust-note">台北時間</span>
          </li>
          <li>
            <span className="trust-label"><Icon name="compare" size={15} />來源</span>
            <strong>CPBL 公開頁面</strong>
            <span className="trust-note">非官方服務・<a href={routeToHash({ name: "data" })}>查看驗證</a></span>
          </li>
        </ul>
      </section>
      </div>
    </>
  );
}

export default function Home() {
  useDocumentTitle("");
  const league = useDataset("league.json");
  const provenance = useDataset("provenance.json");
  const failed = league.status === "error" ? league : provenance.status === "error" ? provenance : null;
  return (
    <div className="page front">
      {failed && failed.status === "error" ? (
        <div className="front-body">
          <h1 className="hero-title">聯盟脈動</h1>
          <ErrorState error={failed.error} />
        </div>
      ) : league.status === "ready" && provenance.status === "ready" ? (
        <FrontPage league={league.data} provenance={provenance.data} />
      ) : (
        // Hold the hero's space so nothing in the first screen moves when the data lands.
        <div className="front-pending front-body">
          <h1 className="hero-title">聯盟脈動</h1>
          <Loading />
        </div>
      )}
    </div>
  );
}
