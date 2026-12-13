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

/** Segment colours for the title-odds bar, in rank order (data colours from tokens.css). */
const ODDS_COLOURS = ["var(--chart-2)", "var(--chart-1)", "var(--chart-3)", "var(--chart-4)"];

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

/** Hero: the computed conclusion is the headline; the odds bar beside it is the evidence. */
function Hero({ league, provenance }: { league: LeagueData; provenance: Provenance }) {
  const headline = leagueHeadline(league);
  const passed = provenance.snapshots.filter((s) => s.quality_status === "pass").length;
  const season = seasonSentence(seasonStatus(provenance.generated_at));
  const ranked = [...league.teams].sort((a, b) => b.simulation.first_place_probability - a.simulation.first_place_probability);
  const contenders = ranked.filter((t) => t.simulation.first_place_probability > 0);
  const shutOut = ranked.filter((t) => t.simulation.first_place_probability === 0);
  const colour = (i: number) => ODDS_COLOURS[i % ODDS_COLOURS.length];
  return (
    <section className="hero" aria-labelledby="home-title" data-testid="headline-insight">
      <div className="hero-story">
        <p className="hero-kicker">
          <span className="hero-kicker-tag">快照焦點</span>
          以 {formatDate(provenance.generated_at)} 戰績模擬 {league.simulations.toLocaleString("zh-TW")} 次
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
          <p className="hero-deck">
            快照當時 <strong>{headline.leader.simulation.current_wins} 勝</strong>，剩 {headline.leader.simulation.games_remaining} 場。以得失分估計各隊強度，模擬剩餘賽程{" "}
            {league.simulations.toLocaleString("zh-TW")} 次{headline.runnerUp ? `，最大威脅是${headline.runnerUp.team}。` : "。"}
          </p>
        )}
        <div className="row hero-actions">
          <a className="btn btn-primary" href={routeToHash({ name: "season" })}>
            <Icon name="trophy" size={18} />
            看完整季末模擬
          </a>
          <a className="btn" href={routeToHash({ name: "lineup" })}>
            <Icon name="diamond" size={18} />
            自己排一次打線
          </a>
        </div>
      </div>

      <div className="hero-odds">
        <ChartFrame
          title="半季第一機率・六隊合計 100%"
          summary={ranked.map((t) => `${t.team} ${formatPercent(t.simulation.first_place_probability, 1)}`).join("，")}
          table={
            <table>
              <thead>
                <tr>
                  <th scope="col">球隊</th>
                  <th scope="col" className="num">半季第一機率</th>
                </tr>
              </thead>
              <tbody>
                {ranked.map((t) => (
                  <tr key={t.team}>
                    <th scope="row">{t.team}</th>
                    <td className="num">{formatPercent(t.simulation.first_place_probability, 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        >
          <div className="odds-bar">
            {contenders.map((t, i) => {
              const p = t.simulation.first_place_probability;
              return (
                <span key={t.team} style={{ width: `${p * 100}%`, background: colour(i) }} className="odds-seg">
                  {p >= 0.15 && <span className="odds-seg-label">{t.team} {formatPercent(p, 1)}</span>}
                </span>
              );
            })}
          </div>
        </ChartFrame>
        <ol className="odds-list">
          {contenders.map((t, i) => (
            <li key={t.team}>
              <span className="odds-swatch" style={{ background: colour(i) }} aria-hidden="true" />
              <span>{t.team}</span>
              <span className="odds-value">{formatPercent(t.simulation.first_place_probability, 1)}</span>
            </li>
          ))}
          {shutOut.length > 0 && (
            <li className="odds-zero">
              <span className="odds-swatch odds-swatch-empty" aria-hidden="true" />
              <span>{shutOut.map((t) => t.team).join("・")}</span>
              <span className="odds-value">{formatPercent(0, 1)}</span>
            </li>
          )}
        </ol>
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
    </section>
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
          <h2 id="standings-title">戰績與運氣</h2>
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

      <section aria-labelledby="questions-title" className="questions">
        <div className="section-head">
          <h2 id="questions-title">這個實驗室回答三個問題</h2>
          <a className="section-note" href={routeToHash({ name: "data" })}>資料怎麼驗證 →</a>
        </div>
        <ol className="question-list">
          {questions(headline, league.simulations).map((q) => (
            <li key={q.step}>
              <a className="question" href={q.href}>
                <span className="question-top">
                  <span className="question-step" aria-hidden="true">{q.step}</span>
                  <Icon name={q.icon} size={28} className="question-icon" />
                </span>
                <span className="question-tag">{q.tag}</span>
                <h3>{q.title}</h3>
                <p>{q.body}</p>
                <span className="question-answer">{q.answer}</span>
                <span className="question-cta">{q.cta} →</span>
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
        <>
          <h1 className="hero-title">聯盟脈動</h1>
          <ErrorState error={failed.error} />
        </>
      ) : league.status === "ready" && provenance.status === "ready" ? (
        <FrontPage league={league.data} provenance={provenance.data} />
      ) : (
        // Hold the hero's space so nothing in the first screen moves when the data lands.
        <div className="front-pending">
          <h1 className="hero-title">聯盟脈動</h1>
          <Loading />
        </div>
      )}
    </div>
  );
}
