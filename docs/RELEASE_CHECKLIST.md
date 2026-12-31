# Release Candidate Checklist

把變更整理成可供審查的 release candidate 時使用。完整的驗收標準見 [ACCEPTANCE.md](ACCEPTANCE.md)。

## Local Gate

```powershell
run_project.bat --validate
```

或在 macOS／Linux：

```bash
.venv/bin/python -W error -m pytest -q --cov=src.analytics --cov=src.export_web --cov-fail-under=90
.venv/bin/python -m src.release_gate
.venv/bin/python -m src.verify_public_release reports/metrics/public_release_manifest.json
.venv/bin/python -m bandit -r src run_all.py -ll
.venv/bin/python -m pip_audit --local --strict
cd web && npm run typecheck && npm run lint && npm run coverage && npm run build && npm run size && npm run e2e
git diff --check
```

## User Acceptance

- 首頁顯示官方來源、資料快照時間、資料年齡（凍結時標示凍結狀態）與限制。
- 真實實力頁可切換打者／投手、指標、排序依據與球隊，網址保存狀態。
- 打線實驗室可模擬、取消、以鍵盤調整棒次，並搜尋建議棒次。
- 季末模擬的奪冠機率加總為 100%，假設清楚標示。
- 球員檔案的摘要每一句都有證據標籤，相似球員可點擊前往。
- 比較頁可匯出 CSV／JSON，重新整理後狀態仍在。
- 資料可信度頁的完整性驗證為 5/5。
- 桌機、平板與手機沒有內容重疊或水平捲動；系統深色偏好不會改變預設的淺色，文字仍通過無障礙檢查；手動切換深色後重新整理會保留，每頁同樣通過。

## Reviewer Acceptance

- `reports/metrics/data_quality_report.json` 的 `quality_status` 為 `pass` 或經人工確認的 `warning`。
- `reports/metrics/release_health.json` 不是 `failed`，且與品質報告的快照一致。
- `reports/metrics/public_release_manifest.json` 可獨立驗證，allowlist 產物都存在。
- `requirements.lock.txt` 可在乾淨的 Python 3.12 環境安裝並通過 `pip check`；`web/package-lock.json` 可 `npm ci`。
- Git diff 不包含 `.env`、secrets、raw HTML、本機路徑、`node_modules` 或建置產物。
- `data-refresh.yml` 只對驗證後的 `data/processed` 與 `reports/metrics` 建立 reviewable PR。
- 所有 workflow 的權限最小化、action 固定到 commit SHA。

## Stop Conditions

遇到以下任一情況，不應推送或合併：

- 品質閘門、release health 或公開清單驗證失敗。
- 任一測試、型別檢查、lint、覆蓋率門檻、效能預算或 E2E 失敗。
- axe 回報 serious/critical 無障礙問題。
- `export_web` 兩次輸出不一致。
- README、方法說明與實際程式公式不一致。
- 需要使用 secret 才能在本機啟動或驗證。


## 獨立複驗

主站以 CPBL 賽事快照和球員識別資料為輸入。得分模型估計球隊相對勝率，模擬結果受樣本與參數影響。決策實驗室另用獨立批次及賽前截止日。

1. 記錄基準提交與來源時點，確認沒有追蹤原始私有資料。
2. 跑完整驗證、跨瀏覽器及兩版回滾，檢視所有略過案例。
3. 核對最新 PR 提交與必要檢查，通過後合併。
4. 等待 Pages smoke，核對部署摘要、GitHub 和本機版本。

[驗證入口](TESTING.md) · [復原演練](RECOVERY.md)

## 本次功能複驗

- [ ] 在打者與投手檔案切換比較期間，核對首末快照、差值與資料不足提示。
- [ ] 保存夢幻陣容後重新整理，載入指定一側，檢查另一隊與原有打線仍可使用。
- [ ] 在球隊比較頁切換球隊，核對雷達圖、六項數值、名次與弱項判讀。

### 發布核對

- [ ] 切換兩支球隊，核對只看弱項的列數與原表弱項數，取消後恢復六列。
- [ ] 外部人工驗收待驗，於正式站重做此項操作，記錄版本和裝置。
- [ ] 在 web 目錄執行 `npm run build`，再執行 `npm run e2e -- small-upgrades.spec.ts`，核對桌機淺色、深色、平板和手機的結果。
- [ ] 合併後核對本機 main、GitHub main 和 Pages 部署來源的完整提交編號，記錄部署工作流程連結。
- [ ] 外部驗收待驗。另於正式站操作上述三項功能，記錄裝置、資料時間、版本與結果。

## 前端改版驗收

- [ ] 在 web 目錄執行 `npm run e2e -- page-guide.spec.ts`。確認鍵盤跳轉、空清單與回到頁首行為，並核對球隊比較頁選擇的球隊仍然相同。

- [ ] 在 320、360、390、430 px 下查看教練決策頁的兩段標題。將文字放大至 200%，核對球隊排名與數值可讀。
- [ ] 在 web 目錄執行 `npm run e2e -- design-layout.spec.ts` 與 `npm run e2e -- --config=playwright.engines.config.ts`，核對溢出、導覽與資料復原。
- [ ] 外部人工驗收待驗。部署版本核對一致後，再驗證正式資料畫面，執行 `npm run screenshots` 更新 README 圖片。


## 球員比較、球隊雷達與比賽模擬及共用操作驗收

- [ ] 核對球員卡與比較表的排名、同分及缺值，切換雷達對手後清除疊圖。對照每日紀錄、模擬分差與臨場決策球場。
- [ ] 在 web 目錄執行 `npm run build`、`npm run size`、`npm run lint`、`npm test` 與 `npm run e2e -- round-three.spec.ts page-tools.spec.ts table-pager.spec.ts design-layout.spec.ts`。
- [ ] 驗證寬表格按鈕與鍵盤、200% 文字、深淺色、捷徑排序與重載、關閉紀錄、重設及剪貼簿失效時的手動複製。
- [ ] 確認 PR 檢查與 Pages 部署成功，逐一比對本機 main、GitHub main 及 deployment.json 的 source_sha。
- [ ] 外部人工驗收待驗。另記裝置、瀏覽器版本、資料時間與正式站操作結果。

## 球風探索、打線比較與代打挑戰

- [ ] 核對球員徽章及排行的缺值、零樣本與零權重。重新載入兩隊配置，確認調整棒次後投手與種子不變。檢查每日成就及代打挑戰的揭曉與重試。
- [ ] 測試首頁排序、密度與隱藏、略過教學、標記更新、備份匯入預覽與取消、衝突覆寫及單項清除。確認沒有寫入其他站的儲存區。
- [ ] 在 web 目錄執行 `npm run build`、`npm run lint`、`npm run size`、`npm test`、`npm run e2e -- personal-labs.spec.ts design-layout.spec.ts transfer-recovery.spec.ts` 及 `npm run e2e -- --config=playwright.engines.config.ts`。
- [ ] 檢查手機與鍵盤、圖表對照、縮放、503 復原及 `npm audit`。僅在隔離本機執行 `node scripts/site-check.mjs stress`。
- [ ] 確認 PR 最新提交檢查通過，核對 Pages 工作流程、本機 main、GitHub main 和 deployment.json 的 source_sha。
- [ ] 外部人工驗收待驗。另記錄正式站裝置、瀏覽器、資料日期及實際操作結果。

## 圖表快速對照

- [ ] 在 web 執行 npm test 與 npm run e2e -- personal-labs.spec.ts，核對「比較前兩列」選取正確。
- [ ] 以鍵盤交換甲乙、還原首尾和切換只看差異，驗證同列、缺值、百分點及不足兩列。
- [ ] 確認窄螢幕卡片無溢出，核對 Pages 與 main 完整提交碼。外部人工驗收待驗。
