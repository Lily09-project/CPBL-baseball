// Render the 1200x630 link-preview images used by the share pages (scripts/share-pages.mjs).
//
// Usage (from web/):  npm run og-images
// Writes web/public/og/<name>.png. The images are committed, so the Pages build needs no
// browser. Same look as the site: white paper, ink rules, square shapes, the fixed palette
// from src/styles/tokens.css, and the line icons from src/components/Icon.tsx.
import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, "..", "public", "og");
const dataDir = path.resolve(here, "..", "public", "data");
const read = (name) => JSON.parse(readFileSync(path.join(dataDir, name), "utf8"));

// Headline figures come from the published data files, never typed in here.
const league = read("league.json");
const players = read("players.json");
const provenance = read("provenance.json");
const pct = (v) => `${(v * 100).toFixed(1)}%`;
const rate3 = (v) => v.toFixed(3).replace(/^0/, "");
const leader = [...league.teams].sort((a, b) => b.simulation.first_place_probability - a.simulation.first_place_probability)[0];
const trap = players
  // Same rule as the site's small-sample list: at least 10 plate appearances.
  .filter((p) => p.type === "batter" && p.trials >= 10 && p.talent?.obp && p.talent.obp.raw !== null)
  .sort((a, b) => Math.abs(b.talent.obp.raw - b.talent.obp.mean) - Math.abs(a.talent.obp.raw - a.talent.obp.mean))[0];
const passed = provenance.snapshots.filter((s) => s.quality_status === "pass").length;
const snapshotDate = new Date(Date.parse(provenance.generated_at) + 8 * 3600e3).toISOString().slice(0, 10);

const ICONS = {
  scout: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.5"/><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4"/>',
  diamond: '<path d="M12 3.5 20.5 12 12 20.5 3.5 12Z"/><path d="M10.6 3.5h2.8v2.8h-2.8zM18.2 10.6h2.8v2.8h-2.8zM3 10.6h2.8v2.8H3zM10.6 18h2.8v2.8h-2.8z"/>',
  trophy: '<path d="M7 3.5h10v5a5 5 0 0 1-10 0Z"/><path d="M7 5.5H3.5v1.5A3.5 3.5 0 0 0 7 10.5M17 5.5h3.5v1.5a3.5 3.5 0 0 1-3.5 3.5"/><path d="M12 13.5v4M8 20.5h8M9.5 17.5h5v3h-5z"/>',
  shield: '<path d="M12 2.5 20 5.5v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10v-6Z"/><path d="m8.2 12 2.6 2.6 5-5"/>',
  chart: '<path d="M3.5 20.5h17M6.5 17V11M11 17V5.5M15.5 17v-8M20 17v-4"/>',
  ball: '<circle cx="12" cy="12" r="8.5"/><path d="M7.3 4.9c1.8 2 2.7 4.4 2.7 7.1s-.9 5.1-2.7 7.1M16.7 4.9c-1.8 2-2.7 4.4-2.7 7.1s.9 5.1 2.7 7.1"/>',
};

const CARDS = [
  { name: "talent", kicker: "實驗 01・真實實力", title: "真實實力估計", deck: "小樣本的好成績是實力還是運氣？", icon: "scout",
    figure: `${rate3(trap.talent.obp.raw)}<span class="arrow">→</span>${rate3(trap.talent.obp.mean)}`, claim: `${trap.name}・${trap.trials} 打席的上壘率，收縮後的真實實力`,
    foot: "小樣本陷阱：原始數據 → 收縮後估計" },
  { name: "lineup", kicker: "實驗 02・Monte Carlo", title: "打線實驗室", deck: "棒次怎麼排最會得分？", icon: "diamond" },
  { name: "season", kicker: "實驗 03・季末模擬", title: "季末戰績模擬", deck: "從快照當時的戰績，誰最可能拿下半季第一？", icon: "trophy",
    figure: pct(leader.simulation.first_place_probability), claim: `${leader.team}拿下半季第一`,
    foot: `模擬 ${league.simulations.toLocaleString("en-US")} 次・非官方分析` },
  { name: "data", kicker: "資料可信度", title: "資料可信度", deck: "每個數字都能追溯到官方快照，並在瀏覽器重新驗證。", icon: "shield",
    figure: `${passed}/${provenance.snapshots.length}`, claim: "份官方快照通過品質檢查・SHA-256 驗證" },
  { name: "guess", kicker: "每日一題", title: "猜猜我是誰", deck: "只給成績，不給名字。六次機會，猜錯一次多一個提示。", icon: "ball" },
  { name: "higher", kicker: "看你能連對幾題", title: "比大小", deck: "兩位球員比一項成績，猜誰高誰低。答對就繼續，答錯就結束。", icon: "chart" },
  { name: "batter", kicker: "球員檔案・打者", title: "打者真實實力", deck: "收縮後估計、80% 可信區間、快照軌跡與相似球員。", icon: "scout" },
  { name: "pitcher", kicker: "球員檔案・投手", title: "投手真實實力", deck: "收縮後估計、80% 可信區間、快照軌跡與相似球員。", icon: "ball" },
];

const page = (card) => `<!doctype html><html lang="zh-Hant-TW"><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; background: #ffffff; color: #111111;
    font-family: "PingFang TC", "Microsoft JhengHei", "Noto Sans CJK TC", sans-serif; }
  .frame { position: absolute; inset: 48px 64px; border-top: 8px solid #111111; display: grid;
    grid-template-rows: auto auto 1fr auto; }
  .flag { display: flex; align-items: center; gap: 16px; padding: 20px 0 18px; border-bottom: 1px solid #e5e5e5; }
  .mark { background: #111111; color: #ffffff; font: 700 22px Georgia, serif; padding: 8px 12px; letter-spacing: .04em; }
  .name { font: 700 40px Georgia, serif; }
  .body.solo { grid-template-columns: minmax(0, 1fr); }
  .body { display: grid; grid-template-columns: minmax(0, 1fr) 220px; align-items: center; gap: 40px; }
  .kicker { color: #006b40; font-weight: 700; font-size: 26px; letter-spacing: .06em; margin-bottom: 12px; }
  h1 { font-family: Georgia, "Songti TC", "Noto Serif CJK TC", "Microsoft JhengHei", serif; font-size: 92px; line-height: 1.05; }
  .deck { margin-top: 20px; font-size: 32px; color: #39393b; line-height: 1.45; }
  svg { width: 220px; height: 220px; }
  .status { background: #111111; color: #ffffff; font-size: 20px; letter-spacing: .06em; padding: 6px 16px; margin-top: -1px; }
  .figure .arrow { font-size: .5em; vertical-align: .35em; margin: 0 .25em; }
  .figure { white-space: nowrap; font: 700 150px/0.95 Georgia, serif; color: #006b40; font-variant-numeric: lining-nums tabular-nums; }
  .claim { margin-top: 14px; white-space: nowrap; font-family: Georgia, "Songti TC", "Noto Serif CJK TC", "Microsoft JhengHei", serif; font-weight: 700; font-size: 48px; line-height: 1.15; }
  .foot { border-top: 4px solid #111111; padding-top: 14px; font-size: 22px; color: #59595b; letter-spacing: .04em;
    display: flex; justify-content: space-between; }
</style></head><body><div class="frame">
  <div class="flag"><span class="mark">CPBL</span><span class="name">Scouting Lab</span></div>
  <div class="status">■ ${snapshotDate} 快照版・資料已凍結</div>
  <div class="body${card.figure ? " solo" : ""}"><div><p class="kicker">${card.kicker}</p>${card.figure
    ? `<p class="figure">${card.figure}</p><p class="claim">${card.claim}</p>`
    : `<h1>${card.title}</h1><p class="deck">${card.deck}</p>`}</div>
    ${card.figure ? "" : `<svg viewBox="0 0 24 24" fill="none" stroke="#111111" stroke-width="1.5" stroke-linecap="square" stroke-linejoin="miter">${ICONS[card.icon]}</svg>`}</div>
  <div class="foot"><span>${card.foot ?? "中職公開數據・非官方分析實驗室"}</span><span>CPBL Scouting Lab</span></div>
</div></body></html>`;

mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  const tab = await context.newPage();
  for (const card of CARDS) {
    await tab.setContent(page(card));
    await tab.screenshot({ path: path.join(outDir, `${card.name}.png`) });
    console.log(`og/${card.name}.png`);
  }
} finally {
  await browser.close();
}
