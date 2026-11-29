// Render the 1200x630 link-preview images used by the share pages (scripts/share-pages.mjs).
//
// Usage (from web/):  npm run og-images
// Writes web/public/og/<name>.png. The images are committed, so the Pages build needs no
// browser. Same look as the site: white paper, ink rules, square shapes, the fixed palette
// from src/styles/tokens.css, and the line icons from src/components/Icon.tsx.
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, "..", "public", "og");

const ICONS = {
  scout: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.5"/><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4"/>',
  diamond: '<path d="M12 3.5 20.5 12 12 20.5 3.5 12Z"/><path d="M10.6 3.5h2.8v2.8h-2.8zM18.2 10.6h2.8v2.8h-2.8zM3 10.6h2.8v2.8H3zM10.6 18h2.8v2.8h-2.8z"/>',
  trophy: '<path d="M7 3.5h10v5a5 5 0 0 1-10 0Z"/><path d="M7 5.5H3.5v1.5A3.5 3.5 0 0 0 7 10.5M17 5.5h3.5v1.5a3.5 3.5 0 0 1-3.5 3.5"/><path d="M12 13.5v4M8 20.5h8M9.5 17.5h5v3h-5z"/>',
  shield: '<path d="M12 2.5 20 5.5v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10v-6Z"/><path d="m8.2 12 2.6 2.6 5-5"/>',
  ball: '<circle cx="12" cy="12" r="8.5"/><path d="M7.3 4.9c1.8 2 2.7 4.4 2.7 7.1s-.9 5.1-2.7 7.1M16.7 4.9c-1.8 2-2.7 4.4-2.7 7.1s.9 5.1 2.7 7.1"/>',
};

const CARDS = [
  { name: "talent", kicker: "實驗 01・Empirical Bayes", title: "真實實力估計", deck: "小樣本的好成績是實力還是運氣？", icon: "scout" },
  { name: "lineup", kicker: "實驗 02・Monte Carlo", title: "打線實驗室", deck: "棒次怎麼排最會得分？", icon: "diamond" },
  { name: "season", kicker: "實驗 03・情境模擬", title: "季末戰績模擬", deck: "從快照當時的戰績，誰最可能拿下半季第一？", icon: "trophy" },
  { name: "data", kicker: "資料工程", title: "資料可信度", deck: "每個數字都能追溯到官方快照，並在瀏覽器重新驗證。", icon: "shield" },
  { name: "batter", kicker: "球員檔案・打者", title: "打者真實實力", deck: "收縮後估計、80% 可信區間、快照軌跡與相似球員。", icon: "scout" },
  { name: "pitcher", kicker: "球員檔案・投手", title: "投手真實實力", deck: "收縮後估計、80% 可信區間、快照軌跡與相似球員。", icon: "ball" },
];

const page = (card) => `<!doctype html><html lang="zh-Hant-TW"><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; background: #ffffff; color: #111111;
    font-family: "PingFang TC", "Microsoft JhengHei", "Noto Sans CJK TC", sans-serif; }
  .frame { position: absolute; inset: 48px 64px; border-top: 8px solid #111111; display: grid;
    grid-template-rows: auto 1fr auto; }
  .flag { display: flex; align-items: center; gap: 16px; padding: 20px 0 18px; border-bottom: 1px solid #e5e5e5; }
  .mark { background: #111111; color: #ffffff; font: 700 22px Georgia, serif; padding: 8px 12px; letter-spacing: .04em; }
  .name { font: 700 40px Georgia, serif; }
  .body { display: grid; grid-template-columns: 1fr 220px; align-items: center; gap: 40px; }
  .kicker { color: #006b40; font-weight: 700; font-size: 26px; letter-spacing: .06em; margin-bottom: 12px; }
  h1 { font-family: Georgia, "Songti TC", "Noto Serif CJK TC", "Microsoft JhengHei", serif; font-size: 92px; line-height: 1.05; }
  .deck { margin-top: 20px; font-size: 32px; color: #39393b; line-height: 1.45; }
  svg { width: 220px; height: 220px; }
  .foot { border-top: 1px solid #111111; padding-top: 14px; font-size: 22px; color: #59595b; letter-spacing: .04em;
    display: flex; justify-content: space-between; }
</style></head><body><div class="frame">
  <div class="flag"><span class="mark">CPBL</span><span class="name">Scouting Lab</span></div>
  <div class="body"><div><p class="kicker">${card.kicker}</p><h1>${card.title}</h1><p class="deck">${card.deck}</p></div>
    <svg viewBox="0 0 24 24" fill="none" stroke="#111111" stroke-width="1.5" stroke-linecap="square" stroke-linejoin="miter">${ICONS[card.icon]}</svg></div>
  <div class="foot"><span>中職公開數據・非官方分析實驗室</span><span>2026-09-30 快照</span></div>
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
