// Write small static "share" pages next to the built site, so a link pasted into LINE,
// Facebook or X shows a preview for that page instead of the site's generic card.
//
// Why: the app uses hash routes (#/player/...). Link-preview crawlers ignore the part after
// "#" and never run JavaScript, so every hash URL previews as the home page. Each share page
// is plain HTML with its own Open Graph tags that immediately forwards people to the hash
// route; crawlers read the tags and stop there.
//
// Usage: node scripts/share-pages.mjs [distDir]   (run by `npm run build` after vite build)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(here, "..", process.argv[2] ?? "dist");
export const SITE = "https://lily09-project.github.io/CPBL-baseball/";

const escape = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Section pages: route, title, description and the section's preview image. */
export const SECTIONS = [
  { slug: "talent", hash: "/talent", title: "真實實力估計", image: "talent", description: "用 Empirical Bayes 把小樣本的運氣收縮回聯盟平均，附 80% 可信區間，揪出被數字騙到的「小樣本陷阱」。" },
  { slug: "lineup", hash: "/lineup", title: "打線實驗室", image: "lineup", description: "挑 9 名打者對上任一投手，在瀏覽器裡用 Monte Carlo 模擬上千場比賽，比較棒次怎麼排最會得分。" },
  { slug: "season", hash: "/season", title: "季末戰績模擬", image: "season", description: "以畢氏期望勝率與 log5 從快照當時的戰績模擬剩餘賽程 10,000 次，量化各隊拿下半季第一的機率。" },
  { slug: "matchup", hash: "/matchup", title: "打者對投手", image: "lineup", description: "各選一位打者和投手，看這一個打席安打、全壘打、保送、三振的機率。模型估計，不是歷史對戰紀錄。" },
  { slug: "duel", hash: "/duel", title: "夢幻隊對決", image: "lineup", description: "從全聯盟挑 9 棒和一位投手，和另一隊模擬對打 5,000 場，看誰的贏面大。用球員成績推演，不是真實戰績。" },
  { slug: "guess", hash: "/guess", title: "猜猜我是誰", image: "guess", description: "每天一題：看打擊率、全壘打、防禦率這些成績，猜是哪位中職球員。猜錯一次多一個提示，共六次機會。" },
  { slug: "higher", hash: "/higher", title: "比大小", image: "higher", description: "兩位中職球員比一項成績，猜誰高誰低，答對就繼續。看你能連續答對幾題。" },
  { slug: "teams", hash: "/teams", title: "各隊攻守比較", image: "season", description: "六隊的得失分、打擊與投球成績並排比較，附聯盟排名。" },
  { slug: "data", hash: "/data", title: "資料可信度", image: "data", description: "每個資料檔都在瀏覽器以 SHA-256 重新驗證；官方快照的時間軸與品質檢查全部公開。" },
];

const pct1 = (v) => `${(v * 100).toFixed(1)}%`;
const rate3 = (v) => v.toFixed(3).replace(/^0/, "");

/** One sentence with the player's headline estimate, taken straight from the exported data. */
export function playerDescription(player) {
  const unit = player.type === "batter" ? "打席" : "對戰打者";
  const role = player.type === "batter" ? "打者" : "投手";
  const key = player.type === "batter" ? "obp" : "k_rate";
  const label = player.type === "batter" ? "上壘率" : "三振率";
  const t = player.talent?.[key];
  const fmt = player.type === "batter" ? rate3 : pct1;
  const estimate =
    t && typeof t.mean === "number" && typeof t.low === "number" && typeof t.high === "number"
      ? `收縮後${label} ${fmt(t.mean)}（80% 區間 ${fmt(t.low)}–${fmt(t.high)}）。`
      : "";
  return `${player.team}・${role}・${player.trials} ${unit}。${estimate}看真實實力區間、快照軌跡與相似球員。`;
}

/** The club's record and odds on the snapshot's date, from the exported data. */
export function teamDescription(team, day) {
  const { first_place_probability: odds, projected_wins_mean: wins } = team.simulation;
  return `${day}當時 ${team.wins} 勝 ${team.losses} 敗${team.ties ? ` ${team.ties} 和` : ""}，半季第一機率 ${pct1(odds)}，預估 ${wins.toFixed(1)} 勝。看得失分、期望勝場差、主力打者與投手。`;
}

/** Taipei date in words, like formatMonthDay in src/lib/format.ts. */
function monthDay(iso) {
  const date = new Date(new Date(iso).getTime() + 8 * 3_600_000);
  return `${date.getUTCMonth() + 1} 月 ${date.getUTCDate()} 日`;
}

export function sharePage({ title, description, image, hash, depth }) {
  const up = "../".repeat(depth);
  const target = `${up}#${hash}`;
  const canonical = `${SITE}#${hash}`;
  const imageUrl = `${SITE}og/${image}.png`;
  const fullTitle = `${title}｜CPBL Scouting Lab`;
  return `<!doctype html>
<html lang="zh-Hant-TW">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self'" />
<meta name="robots" content="noindex" />
<title>${escape(fullTitle)}</title>
<meta name="description" content="${escape(description)}" />
<link rel="canonical" href="${escape(canonical)}" />
<meta property="og:type" content="website" />
<meta property="og:locale" content="zh_TW" />
<meta property="og:site_name" content="CPBL Scouting Lab" />
<meta property="og:title" content="${escape(fullTitle)}" />
<meta property="og:description" content="${escape(description)}" />
<meta property="og:url" content="${escape(canonical)}" />
<meta property="og:image" content="${escape(imageUrl)}" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="${escape(fullTitle)}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${escape(fullTitle)}" />
<meta name="twitter:description" content="${escape(description)}" />
<meta name="twitter:image" content="${escape(imageUrl)}" />
<meta http-equiv="refresh" content="0; url=${escape(target)}" />
</head>
<body>
<p><a href="${escape(target)}">前往「${escape(title)}」</a></p>
</body>
</html>
`;
}

function write(relative, html) {
  const file = path.join(dist, relative, "index.html");
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, html);
}

function main() {
  let count = 0;
  for (const s of SECTIONS) {
    write(path.join("share", s.slug), sharePage({ ...s, depth: 2 }));
    count += 1;
  }
  const read = (name) => JSON.parse(readFileSync(path.join(dist, "data", name), "utf8"));
  const day = monthDay(read("provenance.json").generated_at);
  for (const team of read("league.json").teams) {
    // The name becomes a folder, so anything that could leave the share folder is refused.
    if (!/^[\p{L}\p{N}-]+$/u.test(team.team)) throw new Error(`Unexpected team name ${team.team}`);
    write(path.join("share", "team", team.team), sharePage({
      title: team.team, description: teamDescription(team, day), image: "season", hash: `/team/${encodeURIComponent(team.team)}`, depth: 3,
    }));
    count += 1;
  }
  const players = read("players.json");
  for (const p of players) {
    if (!/^\d{10}$/.test(p.player_id) || (p.type !== "batter" && p.type !== "pitcher")) continue;
    write(
      path.join("share", "player", p.type, p.player_id),
      sharePage({
        title: p.name,
        description: playerDescription(p),
        image: p.type === "batter" ? "batter" : "pitcher",
        hash: `/player/${p.type}/${p.player_id}`,
        depth: 4,
      }),
    );
    count += 1;
  }
  console.log(`share pages: ${count}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
