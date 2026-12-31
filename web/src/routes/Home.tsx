import { HomeDesk } from "../components/Desk";
import type { ReactNode } from "react";
import { useDataset, useDocumentTitle } from "../app/hooks";
import { ChartFrame } from "../components/chartFrame";
import { ScrollRegion } from "../components/ScrollRegion";
import { Icon, type IconName } from "../components/Icon";
import { ErrorState, Loading } from "../components/States";
import { TriesChart } from "../components/TriesChart";
import { formatDate, formatDateTime, formatMonthDay, formatPercent, formatSigned } from "../lib/format";
import { MAX_TRIES } from "../lib/guess";
import { leagueHeadline, type LeagueHeadline } from "../lib/insights";
import { seasonSentence, seasonStatus } from "../lib/season";
import { routeToHash } from "../lib/router";
import { openSearch } from "../lib/search";
import type { LeagueData, Provenance } from "../lib/types";
import "./Home.css";


/** The three experiments, each told as the question it answers plus a preview of the answer. */
function questions(headline: LeagueHeadline | null, simulations: number, day: string): {
  href: string; title: string; body: string; answer: ReactNode; cta: string; icon: IconName;
}[] {
  return [
    {
      href: routeToHash({ name: "talent", type: "batter" }),
      title: "誰的好成績只是運氣？",
      body: "打席少的時候，成績很容易被運氣拉高或拉低。這裡把運氣扣掉再排名，看誰是真的強。",
      answer: <>每位都附上<strong>實力的合理範圍</strong>，打者和投手分開排</>,
      cta: "看真實實力排行",
      icon: "scout",
    },
    {
      href: routeToHash({ name: "lineup" }),
      title: "棒次怎麼排最會得分？",
      body: "挑 9 名打者對上任一投手，馬上模擬上千場比賽，也能請它自動找更好的棒次。",
      answer: <>可一鍵載入<strong>球隊預設打線</strong>，再自己調整棒次比較</>,
      cta: "開始排打線",
      icon: "diamond",
    },
    {
      href: routeToHash({ name: "season" }),
      title: `${day}當時，誰最可能拿下半季第一？`,
      body: `從那天的戰績出發，把剩餘賽程模擬 ${simulations.toLocaleString("zh-TW")} 次，量化每隊的最終勝場區間。`,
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

/** What a fan can do straight away: look somebody up, play today's puzzle, or put two sides together. */
function Start({ league, day }: { league: LeagueData; day: string }) {
  const play: { href: string; icon: IconName; title: string; body: string }[] = [
    { href: routeToHash({ name: "higher" }), icon: "chart", title: "比大小", body: "兩位球員比一項成績，猜誰高，看你能連對幾題。" },
    { href: routeToHash({ name: "duel" }), icon: "trophy", title: "組夢幻隊打一場", body: "全聯盟任你挑 9 棒和一位投手，馬上打 5,000 場。" },
    { href: routeToHash({ name: "matchup" }), icon: "bat", title: "打者對投手", body: "選兩個人對決，看安打、全壘打和三振的機會。" },
    { href: routeToHash({ name: "teams" }), icon: "compare", title: "六隊比一比", body: "哪一隊最會打、哪一隊最會投，排在一起看。" },
  ];
  return (
    <section className="start" aria-labelledby="home-title">
      <div className="start-find">
        <h1 id="home-title" className="hero-title"><span className="phrase">想先看</span><span className="phrase">哪位中職球員？</span></h1>
        <p className="lede">打者和投手的成績、強項、和誰最像，輸入名字就查得到。成績截至 {day}。</p>
        <button type="button" className="start-search" onClick={openSearch}>
          <Icon name="search" size={22} /><span>輸入球員或球隊名稱</span><strong>找球員</strong>
        </button>
        <div className="start-teams">
          <p id="start-teams-title">或從球隊開始</p>
          <ul aria-labelledby="start-teams-title">
            {league.teams.map((t) => <li key={t.team}><a href={routeToHash({ name: "team", team: t.team })}>{t.team}</a></li>)}
          </ul>
        </div>
      </div>
      <a className="start-daily" href={routeToHash({ name: "guess" })}>
        <span className="start-daily-kicker"><span>每日一題</span><span>{MAX_TRIES} 次機會</span></span>
        <span className="start-daily-name" aria-hidden="true">？？？</span>
        <strong>猜猜我是誰</strong>
        <span className="start-daily-body">只給成績，不給名字。猜錯一次，多一個提示。</span>
        <TriesChart results={[]} total={MAX_TRIES} />
        <span className="start-daily-cta">玩今天這一題</span>
      </a>
      <ul className="start-play">
        {play.map((item) => (
          <li key={item.href}><a href={item.href}><Icon name={item.icon} size={24} /><strong>{item.title}</strong><span>{item.body}</span></a></li>
        ))}
      </ul>
    </section>
  );
}

/** The standings story: who was closest to first place, and the whole field beside it. */
function Hero({ league, provenance }: { league: LeagueData; provenance: Provenance }) {
  const headline = leagueHeadline(league);
  const passed = provenance.snapshots.filter((s) => s.quality_status === "pass").length;
  const season = seasonSentence(seasonStatus(provenance.generated_at));
  const ranked = [...league.teams].sort((a, b) => b.simulation.first_place_probability - a.simulation.first_place_probability);
  return (
    <section className="hero" aria-labelledby="odds-title" data-testid="headline-insight">
        <div className="hero-story">
          <p className="hero-kicker">
            以 {formatDate(provenance.generated_at)} 的戰績，模擬剩餘賽程 {league.simulations.toLocaleString("zh-TW")} 次
          </p>
          {headline ? (
            <>
              <h2 id="odds-title" className="hero-title">
                {/* The data is frozen, so the headline itself carries the date and never reads as today. */}
                <span className="phrase">{formatMonthDay(provenance.generated_at)}當時，</span>
                <span className="phrase">{headline.leader.team}</span>
                <span className="phrase">離半季第一最近</span>
              </h2>
              <p className="hero-figure">{(100 * headline.leader.simulation.first_place_probability).toFixed(1)}<small>%</small></p>
              <p className="lede">
                {headline.leader.team}拿下半季第一的機率。{formatMonthDay(provenance.generated_at)}當時 {headline.leader.simulation.current_wins} 勝、剩 {headline.leader.simulation.games_remaining} 場
                {headline.runnerUp && `；${headline.runnerUp.team}緊追在後，${formatPercent(headline.runnerUp.simulation.first_place_probability, 1)}`}。
              </p>
            </>
          ) : (
            <h2 id="odds-title" className="hero-title">半季第一機率</h2>
          )}
          <div className="row hero-actions">
            <a className="btn btn-primary" href={routeToHash({ name: "season" })}>
              看完整季末模擬
            </a>
          </div>
        </div>

        <div className="hero-odds">
            <ChartFrame
              title={`${formatMonthDay(provenance.generated_at)}當時的半季第一機率・六隊合計 100%`}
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
                      <span className="score-track" aria-hidden="true"><span style={{ width: `${p * 100}%` }} /></span>
                      <span className="score-value">{formatPercent(p, 1)}</span>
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
          <span className="section-note">「實際−期望」為正，代表贏得比得失分應有的多 · 截至 {formatDate(provenance.generated_at)}</span>
        </div>
        <ScrollRegion label="戰績與運氣">
          <table data-testid="standings" className="board-table">
            <caption className="visually-hidden">各隊戰績、期望勝率與實際減期望勝場</caption>
            <thead>
              <tr>
                <th scope="col">球隊</th>
                <th scope="col" className="num">勝-敗</th>
                <th scope="col" className="num board-wide">勝率</th>
                <th scope="col" className="num board-wide">得失分差</th>
                <th scope="col" className="num">期望勝率</th>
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
                      <a href={routeToHash({ name: "team", team: t.team })}>{t.team}</a>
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
      </div>
      <aside aria-label="戰績與運氣重點">
        <dl className="board-facts">
          <div>
            <dt>聯盟平均每場得分</dt>
            <dd>{league.runs_per_game.toFixed(2)}</dd>
          </div>
          {luckiest && (
            <div>
              <dt>運氣最好・{luckiest.team}</dt>
              <dd className={luckiest.luck_wins > 0 ? "fact-pos" : undefined}>{formatSigned(luckiest.luck_wins)}</dd>
            </div>
          )}
          {unluckiest && (
            <div>
              <dt>運氣最差・{unluckiest.team}</dt>
              <dd>{formatSigned(unluckiest.luck_wins)}</dd>
            </div>
          )}
        </dl>
        <p className="board-note">「期望勝率」只看得分和失分（畢氏公式），比勝敗更能看出球隊真正的強弱。實際和期望差很多，通常是運氣，打久了會慢慢拉近。</p>
      </aside>
    </section>
  );
}

function FrontPage({ league, provenance }: { league: LeagueData; provenance: Provenance }) {
  const headline = leagueHeadline(league);
  const passed = provenance.snapshots.filter((s) => s.quality_status === "pass").length;
  return (
    <>
      <div className="front-body">
      <Start league={league} day={formatMonthDay(provenance.generated_at)} />
      <HomeDesk stamp={provenance.generated_at}>
      <Hero league={league} provenance={provenance} />
      <StandingsBoard league={league} provenance={provenance} featuredTeam={headline?.leader.team} />

      <section aria-labelledby="questions-title" className="questions">
        <div className="section-head">
          <h2 id="questions-title">想看得更深？從這三個問題開始</h2>
        </div>
        <ol className="question-list">
          {questions(headline, league.simulations, formatMonthDay(provenance.generated_at)).map((q) => (
            <li key={q.href}>
              <a className="question" href={q.href}>
                <Icon name={q.icon} size={24} className="question-icon" />
                <h3>{q.title}</h3>
                <p>{q.body}</p>
                <span className="question-answer">{q.answer}</span>
                <span className="question-cta">{q.cta}</span>
              </a>
            </li>
          ))}
        </ol>
      </section>

      </HomeDesk>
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
          <h1 className="hero-title">中職數據實驗室</h1>
          <ErrorState error={failed.error} />
        </div>
      ) : league.status === "ready" && provenance.status === "ready" ? (
        <FrontPage league={league.data} provenance={provenance.data} />
      ) : (
        // Hold the hero's space so nothing in the first screen moves when the data lands.
        <div className="front-pending front-body">
          <h1 className="hero-title">中職數據實驗室</h1>
          <Loading />
        </div>
      )}
    </div>
  );
}
