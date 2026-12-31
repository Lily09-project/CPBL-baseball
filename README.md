# CPBL Scouting Lab — 中職數據實驗室

[一鍵驗證、復原操作與本機效能數據](docs/VERIFICATION_REPORT.md) · Windows 快速檢查 `verify.bat quick` · [參與開發](CONTRIBUTING.md) · [後續規劃](docs/ROADMAP.md)

[![Release quality](https://github.com/Lily09-project/CPBL-baseball/actions/workflows/release-quality.yml/badge.svg?branch=main)](https://github.com/Lily09-project/CPBL-baseball/actions/workflows/release-quality.yml)
[![Security](https://github.com/Lily09-project/CPBL-baseball/actions/workflows/security.yml/badge.svg?branch=main)](https://github.com/Lily09-project/CPBL-baseball/actions/workflows/security.yml)
[![Static Pages](https://github.com/Lily09-project/CPBL-baseball/actions/workflows/pages.yml/badge.svg?branch=main)](https://github.com/Lily09-project/CPBL-baseball/actions/workflows/pages.yml)
![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![資料快照](https://img.shields.io/badge/資料快照-2026--09--30-555555)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

以中華職棒（CPBL）官方公開資料建置的互動式棒球分析網站。它回答三個問題：**誰的好成績只是運氣？棒次怎麼排最會得分？從快照當時的戰績推演，誰最可能拿下半季第一？** 所有估計與模擬都自行實作、可重現，每一個數字都能追溯到官方快照並在瀏覽器裡重新驗證。

**[→ 開啟線上展示](https://lily09-project.github.io/CPBL-baseball/)**　·　[3 分鐘 Demo 路線](#3-分鐘-demo-路線)　·　[方法與模型卡](docs/MODEL_CARD.md)　·　[架構](docs/ARCHITECTURE.md)

| 桌面版 | 手機版 |
| --- | --- |
| ![CPBL Scouting Lab 桌面畫面](docs/screenshots/pages-desktop.png) | ![CPBL Scouting Lab 手機畫面](docs/screenshots/pages-mobile.png) |

> **資料狀態：凍結於 2026-09-30 04:48（台北時間）的官方快照。** CPBL 官方網站自 2026-10-03 起阻擋自動化擷取，本專案不繞過防護，因此停止更新。網站各處都會標示快照時間；2026 年例行賽已結束，最終名次請以 [CPBL 官方戰績](https://www.cpbl.com.tw/standings/season) 為準。詳見[資料與評估邊界](#資料與評估邊界)。

## 球員比較、球隊雷達與比賽模擬

球員卡標示代表指標與聯盟排名。球員比較表列出各自單獨領先的百分位指標，缺少對手有效值時不計。球隊雷達可疊加第二隊，並保留數值表。

每日猜球員可回看近七日成績，練習與每日挑戰分開。模擬對決補充一分差、六分以上差距與平均分差。臨場決策頁也調整球場與手機版面。

寬表格超出畫面時可用左右按鈕分段瀏覽。頁尾「我的捷徑與分享」可釘選、排序或移除六筆捷徑，複製本頁網址或查詢摘要。最近瀏覽預設關閉，開啟後只在本機保留最近六筆，關閉即清除。重設只影響這組工具。分享前請檢查網址中的查詢條件。

## 球風探索、打線比較與代打挑戰

- 在球員頁開啟「探索相似球風」，調整指標權重和最低樣本數。相似度為 100 減去加權平均百分位差距。徽章標記聯盟 PR 達 80 的能力。「真實實力」頁可自訂百分位加權排行，未出賽或缺少已選指標者不列入。
- 在夢幻隊對決保存雙方的打線與投手，最多十二組，同名取代。打線實驗室可將指定棒次移至第一棒，再以相同投手、場數和種子比較 A／B。這項操作會取代目前 A／B。
- 每日猜球員依瀏覽器保留的每日歷史顯示勝場與連勝成就，不計練習及補玩。打者對投手頁的臨場代打挑戰，依現有上壘機率估算揭曉結果，不代表實際打席紀錄。

在首頁開啟「首頁與個人設定」，可調整次要區塊的順序與顯示、選擇三種閱讀密度、略過教學或還原版面。更新提示使用本次功能版本與資料時間，標記已讀後會記住上次確認的版本。

設定中心只讀寫本站的本機紀錄。匯出檔含私人資料，請妥善保管。匯入前會列出新增、重複與衝突，可只新增、確認覆寫或取消。清除單項與匯入後會重新載入頁面。

圖表的「放大與對照」可切換橫向閱讀、鎖定資料表兩列，並依顯示精度計算可比較的數值差。按 Esc 或退出按鈕關閉。資料讀取失敗時先用「只重試資料」保留目前頁面，若載入的程式版本已過期，請重新載入整頁。

## 圖表快速對照

在圖表按「放大與對照」，再選「比較前兩列」。中職首頁可直接比較半季第一機率排序前兩隊的預估勝場與機率。其他圖表按表格順序比較前兩列。

數值卡並列甲乙兩列。差值為乙減甲，百分比以百分點顯示。可交換甲乙、還原首尾或只看讀數不同的欄位。缺值不補零，Esc 可關閉視窗。

## 想做什麼，從這裡開始

| 想做的事 | 打開 |
| --- | --- |
| 玩今天的題目：只看成績，猜是哪位球員 | [猜猜我是誰](https://lily09-project.github.io/CPBL-baseball/#/guess) |
| 兩位球員比一項成績，看能連對幾題 | [比大小](https://lily09-project.github.io/CPBL-baseball/#/higher) |
| 組一支夢幻隊，和別隊打 5,000 場，或向朋友下戰帖 | [夢幻隊對決](https://lily09-project.github.io/CPBL-baseball/#/duel) |
| 看某位打者遇到某位投手，上壘機率多少 | [打者對投手](https://lily09-project.github.io/CPBL-baseball/#/matchup) |
| 找球員，看好成績是實力還是運氣 | [真實實力](https://lily09-project.github.io/CPBL-baseball/#/talent) |
| 比較指定兩隊的打擊與投球 | [各隊攻守比較](https://lily09-project.github.io/CPBL-baseball/#/teams) |
| 調整棒次、比較兩組打線 | [打線實驗室](https://lily09-project.github.io/CPBL-baseball/#/lineup) |
| 當一次教練，決定要不要換代打、換投手 | [臨場用人決策](https://lily09-project.github.io/CPBL-baseball/decision-lab/) |

想看方法，走下方的 [3 分鐘 Demo 路線](#3-分鐘-demo-路線)。

## 目錄

- [獨立驗收](#獨立驗收)
- [收藏與比較](#收藏與比較)
- [想做什麼，從這裡開始](#想做什麼從這裡開始)
- [3 分鐘 Demo 路線](#3-分鐘-demo-路線)
- [功能](#功能)
- [畫面](#畫面)
- [方法摘要](#方法摘要)
- [技術架構](#技術架構)
- [專案結構](#專案結構)
- [快速開始](#快速開始)
- [常用指令](#常用指令)
- [測試與品質關卡](#測試與品質關卡)
- [部署](#部署)
- [資料與評估邊界](#資料與評估邊界)
- [工程重點](#工程重點)
- [文件索引](#文件索引)
- [參與貢獻](#參與貢獻)
- [安全性](#安全性)
- [授權與致謝](#授權與致謝)
- [公開儲存庫政策](#公開儲存庫政策)

## 3 分鐘 Demo 路線

照順序點開下列連結，就能走完網站的核心功能；每個連結都把畫面狀態寫在網址裡，打開就是同一個畫面。

1. **[小樣本陷阱](https://lily09-project.github.io/CPBL-baseball/#/talent?type=batter&metric=obp&sort=raw&all=1)**：打者上壘率依「原始數據」排序並納入未達門檻的球員，榜首是打席極少的小樣本；切到「收縮後估計」排名立刻改變。說明 Empirical Bayes 如何用聯盟先驗修正小樣本，並附 80% 可信區間。
2. **[單一球員檔案](https://lily09-project.github.io/CPBL-baseball/#/player/batter/0000007629)**：「小樣本陷阱」清單上的一位打者，10 個打席上壘率 .000，收縮後估計約 .302。展示球探重點與聯盟百分位、能力區間、快照軌跡，以及每一句都標註依據的規則式球探摘要。
3. **[打線 A／B 比較](https://lily09-project.github.io/CPBL-baseball/#/lineup?team=%E4%B8%AD%E4%BF%A1%E5%85%84%E5%BC%9F&seed=2026&games=5000&snapshot=20260929T204833Z-5e0600df3416&a=0000006730,0000004636,0000000929,0000002291,0000005571,0000002285,0000007085,0000006225,0000005298&b=0000007085,0000004636,0000000929,0000002291,0000005571,0000002285,0000006730,0000006225,0000005298)**：兩組方案只差第 1、7 棒，按「比較兩組打線」。以 log5 算對戰機率、在 Web Worker 中跑 Monte Carlo，兩組用相同種子與場數，得到 B − A 的得分差與 95% 配對模擬區間；網址可重現同一結果。
4. **[季末戰績模擬](https://lily09-project.github.io/CPBL-baseball/#/season)**：以畢氏期望勝率與 log5 從快照當時的戰績出發，模擬剩餘賽程 10,000 次（固定種子），得到各隊拿下半季第一的機率與最終勝場的 80% 區間。
5. **[打者對投手](https://lily09-project.github.io/CPBL-baseball/#/matchup)**：預設帶出上壘估計最好的打者與三振估計最好的投手，換任何一人，標題的上壘機率與「比平常高或低」立刻更新。
6. **[夢幻隊對決](https://lily09-project.github.io/CPBL-baseball/#/duel)**：打開就是「全聯盟最強隊」對上一支現役球隊，約一秒內在瀏覽器裡打完 5,000 場；換一位投手，勝率與分差分布會重算。
7. **[資料可信度](https://lily09-project.github.io/CPBL-baseball/#/data)**：瀏覽器以 Web Crypto 重新計算每個資料檔的 SHA-256 並與 manifest 比對；同頁說明資料為何凍結，以及官方來源與方法限制。

## 功能

**[臨場用人決策](https://lily09-project.github.io/CPBL-baseball/decision-lab/)** 整合原「一球兩面」棒球黑客松作品，提供代打、換投、守備安排及歷史打席回放。其模型、資料、測試、團隊與競賽資訊保存在 [decision-lab](decision-lab/README.md)。調度分析有自己的資料批次和方法限制，詳見該模組文件。

| 頁面 | 可以做什麼 | 背後的方法 |
| --- | --- | --- |
| **首頁** | 第一個畫面就能找球員、選球隊、玩今天的「猜猜我是誰」，或去比大小、夢幻隊對決、打者對投手、球隊比較。往下是「9 月 30 日當時，哪一隊離半季第一最近」、六隊機率、預估勝場與 80% 區間，以及把「實際−期望」的運氣長條畫在表格裡的戰績表 | 畢氏期望勝率、Monte Carlo |
| **猜猜我是誰** | 每天一題：只給成績，不給名字，六次機會猜出是哪位球員。每猜錯一次多一個提示，依序是出賽量、強項、球隊、最像誰、名字的一部分；猜過的人會和謎底的成績並排。單數題是打者、雙數題是投手，只出打席或面對打者滿 200 的球員，一輪內不重複。結果可以存成圖片，戰績記在瀏覽器裡；漏掉的題目可以補玩（不算進連續天數），另有不限次數的練習題 | 題目由台北時間的日期決定，每個人同一天看到同一題 |
| **比大小** | 兩位同類型球員比一項成績（打者：全壘打、安打、盜壘、打擊率、上壘率、OPS；投手：三振、防禦率、WHIP、局數），猜第二位比較高還是低。答對就繼續，越後面兩人的排名越接近；兩人顯示的數字一定不同。只出打席或面對打者滿 200 的球員。最高連勝記在瀏覽器裡，同一組題目可用網址分享 | 固定種子的亂數 |
| **真實實力** | 打者與投手的真實能力排行，可依球隊、名字篩選（「小樣本陷阱」清單會跟著篩選），切換原始數據與收縮後估計、是否只看達門檻球員（打者 50 打席、投手 15 局）；前 12 名的區間圖附圖例與「原始 → 估計」數值，名字可直接點進球員檔案，完整排行表頭會固定在畫面上方。手機先顯示圖表前 5 名與排行前 10 名，其餘點開再看 | Empirical Bayes（Beta-Binomial） |
| **打者對投手** | 各選一位打者和投手，先用一句話說這次打席的上壘機率比平常高或低多少，再看安打、全壘打、保送、三振、出局各佔多少，並和該打者平常表現、聯盟平均比較。可攻守互換、從收藏帶入，兩人都寫在網址裡。樣本少的球員會標示。這是模型估計，不是歷史對戰紀錄 | log5（與打線實驗室同一個函式） |
| **夢幻隊對決** | 從全聯盟挑 9 棒和一位投手，和另一隊打 5,000 場：勝率、平均比分、贏幾分輸幾分的分布，還能逐局重播其中一場。內建「全聯盟最強隊」與六隊預設陣容，換任何一人就重算；兩隊都寫在網址裡，也可以把自己的隊伍做成戰帖傳給朋友，對方打開就能組隊挑戰。這是模型推演，不是真實戰績 | 打線實驗室的同一個打席模型，9 局平手延長到最多 12 局（Web Worker） |
| **球員檔案** | 一張可存成圖片的球員卡（四項成績、最好的三項與全聯盟排名，樣本不夠就不排名）、主要成績（打者上壘率／長打率／OPS、投手 ERA／FIP／WHIP，以及未做球場修正的 OPS+／ERA+）、三項「球探重點」附聯盟百分位、能力估計與 80% 可信區間、17 份快照的趨勢、數據輪廓最接近的球員、規則產生的球探摘要，可列印成球探報告 | 收縮估計、餘弦相似度 |
| **球員比較** | 最多 3 位同類型球員並列比較：聯盟百分位點圖（每位球員不同形狀，越右越好）、賽季走勢疊圖，加上數值對照表，可下載 CSV／JSON（已防範試算表公式注入） | 聯盟百分位 |
| **收藏球員** | 打者與投手各最多 20 位，在排行或球員檔案按星號加入，再帶進比較、打者對投手或打線實驗室。名單只存在瀏覽器 | 本機儲存 |
| **打線實驗室** | 排 9 棒、指定對手投手，模擬上千場比賽；自動搜尋更好的棒次；A／B 兩組方案以相同種子比較並列出摘要，可複製比較網址；可保存具名打線並直接帶入 A 或 B，編輯區可繼續調整；模擬前先以灰色外框預告結果的位置；窄螢幕可直接跳到「執行模擬」或「方案 A／B」 | log5、壘包－出局數馬可夫鏈、Monte Carlo（Web Worker） |
| **球隊比較** | 六隊每場得失分與聯盟平均的差距；打擊 7 項、投球 6 項的數值與排名，可下載 CSV | 由球員累積數據加總後重算 |
| **球隊專頁** | 每隊一個網址：戰績、得失分、期望勝場差、半季第一機率、真實實力前 5 名的打者與投手、在六隊裡的位置、預設打線。可直接切換球隊、選兩隊並排比較，或帶著預設打線進打線實驗室 | 沿用上列各項估計 |
| **季末模擬** | 結論先講：領先隊拿下半季第一的機率是頁面最大的數字，接著是六隊機率與最終勝場的 80% 區間；可自行設定各隊還會贏幾場，看最終名次與「確定第一／無緣第一」的條件，情境寫在網址裡；假設、凍結說明與標準誤收在「方法與限制」裡 | 畢氏期望勝率、log5、Monte Carlo |
| **資料可信度** | 逐檔 SHA-256 驗證結果；17 份快照依台北日期排在時間軸上，標出停止更新的位置；品質檢查與凍結原因 | Web Crypto |

全站功能：

- **深色與淺色**：預設淺色，按頁首的月亮（或太陽）切換，選擇記在瀏覽器裡，下次打開直接套用、不會先閃白。列印一律用淺色。「臨場用人決策」也跟著同一個選擇，它的深色由建置時依原本的樣式逐條換算（`web/scripts/lab-dark.mjs`），原模組的檔案不改。
- **選單與狀態列**：電腦上所有頁面排成一列；手機放 5 個常用頁面（首頁、猜球員、真實實力、打者對投手、球隊比較），其餘在「更多」。「臨場用人決策」頁用同一份選單。下方狀態列標示快照日期與「資料已凍結」。
- **首頁先看到內容**：建置時就把首頁寫進 HTML，程式還在下載時已經能讀、能點連結；這時按下的搜尋或按鈕會保留，程式一到就執行。資料通過雜湊驗證後由程式接手，驗證失敗會換成錯誤訊息。
- **球員搜尋**：任何頁面按 `Ctrl K`（或點右上角「搜尋球員」）即可用球員或球隊名稱找人。
- **分享預覽**：球員檔案、球隊專頁與季末模擬頁可「複製分享連結」，貼到 LINE、Facebook 或 X 會顯示該頁自己的標題、重點數字與預覽圖；季末、真實實力與資料可信度的預覽圖直接印出結論數字（由資料檔產生，不手寫）。
- **存成圖片**：球員卡，以及夢幻隊對決、打者對投手、猜猜我是誰與比大小的結果可存成一張直式圖片，手機直接開分享選單。圖片在瀏覽器裡畫，不會上傳。
- **加到主畫面**：手機可以把網站加到主畫面，做法寫在頁尾。沒有離線功能，打開時仍需要網路。
- **統一配色**：所有排名類圖表同一規則，焦點或第一名為綠、其次黑、棕、藍，機率為零為灰。
- **狀態都在網址**：篩選、對戰的兩人、打線、種子、場數、A／B 方案都寫在網址裡，複製網址就能分享同一個畫面。
- **球季狀態提示**：依日曆標示快照所屬球季已結束或新球季已開始，避免把凍結資料誤認為即時戰績。

## 畫面

在頁尾展開「本頁章節」，可以直接跳到目前可見的二級標題。用鍵盤按 Enter 後，焦點會移到該標題。按「回到頁首」可返回主內容開頭。這兩種操作都會保留球隊比較頁選擇的球隊及目前網址。

首頁用深綠底和金色按鈕標示每日猜球員挑戰。球隊頁在窄螢幕會把排名圖移到數字下方，教練決策頁會分行顯示站名與功能名稱。

| 打線實驗室 | 真實實力估計 |
| --- | --- |
| ![打線實驗室](docs/screenshots/lineup-lab.png) | ![真實實力估計](docs/screenshots/talent.png) |
| **球員檔案** | **季末戰績模擬** |
| ![球員檔案](docs/screenshots/player-profile.png) | ![季末戰績模擬](docs/screenshots/season.png) |
| **球員比較** | **資料可信度** |
| ![球員比較](docs/screenshots/compare.png) | ![資料可信度](docs/screenshots/data-trust.png) |
| **球隊比較** | **能力雷達圖** |
| ![球隊比較](docs/screenshots/teams.png) | ![能力雷達圖](docs/screenshots/radar.png) |
| **打者對投手** | **球隊專頁** |
| ![打者對投手](docs/screenshots/matchup.png) | ![球隊專頁](docs/screenshots/team.png) |
| **夢幻隊對決** | **收藏球員** |
| ![夢幻隊對決](docs/screenshots/duel.png) | ![收藏球員](docs/screenshots/favourites.png) |
| **猜猜我是誰** | **深色首頁** |
| ![猜猜我是誰，打開兩個提示](docs/screenshots/guess.png) | ![深色首頁](docs/screenshots/dark.png) |
| **臨場用人決策（深色）** | |
| ![臨場用人決策的深色畫面](docs/screenshots/decision-lab-dark.png) | |

在 `web/` 執行 `npm run screenshots` 會從正式網站重拍；後面加網址可改拍本機的建置結果。截圖清單在 `docs/screenshots/shots.json`。

## 方法摘要

完整公式、假設與不適用情境見[模型卡](docs/MODEL_CARD.md)。

- **真實實力（Empirical Bayes）**：以達門檻球員擬合各指標的聯盟 Beta 先驗，再用每位球員的打席或對戰打者數更新，得到收縮後估計與 80% 可信區間。樣本越小，越靠近聯盟平均。
- **對戰機率（log5）**：打者與投手的事件機率（一壘安打、二壘安打、三壘安打、全壘打、保送／觸身、三振、其他出局）先各加上 120 個聯盟平均打席（投手 150 名聯盟平均打者）做收縮，再以 P(事件) ∝ 打者機率 × 投手機率 ÷ 聯盟機率 結合。
- **打線模擬（Monte Carlo）**：以壘包－出局數狀態逐打席模擬整場比賽；跑壘推進使用固定、公開的機率。適合比較打線之間的相對差異，不預測單場比分。
- **季末模擬**：以畢氏期望勝率（指數 1.83）作為各隊真實強度，log5 計算每場勝率，從快照戰績模擬剩餘賽程 10,000 次；每半季 60 場。
- **全季推演驗證**：用 2024–2026 年 1,080 場例行賽在每季五個比賽日結束後驗證全季第一名推演。預估賽程、賽後確認的實際對戰組合、當時戰績領先者及均等機率的平均 Brier 分數為 0.829、0.827、0.700、0.833（越低越好）。另外依官方場序切成六個半季，每半季取五個切點。依同樣順序，半季 Brier 分數為 0.491、0.493、0.517、0.833。各切點互有相依，實際賽程包含賽後才確定的安排。半季推演沿用現行方法。[重現程式](scripts/validate_season_simulation.py)
- **可重現**：所有模擬都用固定種子的亂數產生器；A／B 比較使用相同的逐場種子（common random numbers），差異來自打線本身而非抽樣雜訊。

## 如何核對結果

- 比較頁可限縮到第一位球員的相同守位或投手角色。球員頁可列印報告。快照軌跡以當季、球員 ID 與打投身分對齊，轉隊不以姓名合併。
- 評分的 K/BB、BB/K 若分母為零且分子為正，以合格群體中可定義的最高比率處理。無事件時採中性值。極小樣本另按打席或投球局數收縮。
- `simulate_segment(records, fixtures=[("A", "B"), ...])` 可傳入完整剩餘對戰。場數不符、未知隊名或同隊對戰會被拒絕。預設展示使用推估賽程，模擬標準誤只反映有限抽樣，未驗證跨球季校準。

## 技術架構

| 層 | 技術 |
| --- | --- |
| 資料管線與分析 | Python 3.12、pandas、NumPy、requests、lxml |
| 前端 | React 19、TypeScript（strict）、Vite、d3-scale／d3-shape、Web Worker |
| 測試 | pytest + coverage、Vitest + Testing Library、Playwright + axe-core |
| 品質與安全 | Ruff、Bandit、ESLint、pip-audit、npm audit、秘密掃描、Dependabot |
| 部署 | GitHub Actions、GitHub Pages（純靜態，無後端） |

```mermaid
flowchart LR
  A["CPBL 官方公開頁面<br/>球員・戰績・成績統計"] --> B["Python 資料管線<br/>src.verified_pipeline"]
  B --> C{"資料品質與一致性檢查<br/>分頁不完整、筆數異常即停止"}
  C -- 不通過 --> X["不發布，保留上一份快照"]
  C -- 通過 --> D["版本化快照<br/>以 PR 更新 data/processed、reports/metrics"]
  D -. 每個 PR .-> Q["CI 關卡<br/>Release quality・Security・Static Pages 建置"]
  D -- 合併到 main --> V["src.verify_public_release<br/>驗證發布清單"]
  V --> E["src.export_web<br/>輸出 JSON 與 SHA-256 manifest"]
  E --> F["GitHub Pages<br/>部署後比對來源 commit 與資產雜湊"]
  F --> G["瀏覽器以 Web Crypto<br/>逐檔比對 SHA-256 後才解析"]
```

介面採黑白「運動日報頭版」排版：報頭、頭條、多欄專題與 box score 風格表格，手機版為單欄。專題卡、數據重點與各頁標籤搭配自製的單色線條 icon（內嵌 SVG、跟隨文字顏色）；不載入任何外部字型或資源。設計規範見 [DESIGN.md](DESIGN.md)。

## 專案結構

```text
CPBL-baseball/
├── src/                      # Python 資料管線與分析
│   ├── analytics/            #   Empirical Bayes、log5、事件機率、聯盟與球員指標、球探摘要
│   ├── fetch_cpbl_data.py    #   官方頁面擷取（HTTPS、白名單網域、拒絕重新導向、8 MiB 上限）
│   ├── verified_pipeline.py  #   擷取 → 品質檢查 → 快照的完整流程與結束碼
│   ├── data_quality.py       #   結構、重複、範圍與筆數下限檢查
│   ├── export_web.py         #   輸出網站用 JSON 與 SHA-256 manifest
│   └── release_gate.py …     #   發布關卡、發布健康度、發布清單驗證
├── data/processed/           # 版本化的已驗證資料（CSV）
├── reports/metrics/          # 品質報告、分析驗證、發布清單
├── tests/                    # pytest
├── web/                      # 靜態網站
│   ├── src/routes/           #   各頁面（首頁、猜猜我是誰、比大小、真實實力、打者對投手、夢幻隊對決、球員、收藏、比較、打線、球隊、季末、資料可信度）
│   ├── src/lib/              #   模擬、統計、路由、資料載入與驗證
│   ├── src/workers/          #   打線模擬 Web Worker
│   ├── src/components/       #   共用元件、圖表、icon
│   ├── e2e/                  #   Playwright 端到端與無障礙測試
│   ├── scripts/              #   首頁預先輸出、教練頁外觀與深色、大小預算、截圖、分享頁、預覽圖產生器
│   └── public/               #   favicon、預覽圖（og/）；data/ 由 export_web 產生
├── docs/                     # 模型卡、架構、部署、驗收、截圖
├── .github/workflows/        # CI、部署、安全掃描、資料更新（手動）
├── run_project.bat           # Windows 一鍵啟動與驗證
└── run_all.py                # 資料管線進入點
```

## 快速開始

需求：Python 3.12、Node.js 22。不需要網路擷取，倉庫內已有最後一份已驗證快照。

### Windows（一鍵）

```powershell
.\run_project.bat
```

建立虛擬環境、安裝鎖定版本的相依套件、驗證倉庫內的資料、建置網站並在本機開啟。其他選項：

| 指令 | 用途 |
| --- | --- |
| `.\run_project.bat` | 驗證資料、建置並開啟網站（不擷取網路資料） |
| `.\run_project.bat --check` | 只驗證倉庫內的資料與產物，不寫入發布資料 |
| `.\run_project.bat --offline-check` | 同上，明確不連網 |
| `.\run_project.bat --validate` | 跑完所有離線的 Python 與網站品質關卡（含安全掃描），不啟動網站 |
| `.\run_project.bat --runtime-check` | 只檢查 Python 執行環境 |
| `.\run_project.bat --help` | 顯示說明 |

### 手動（任何平台）

```bash
# Python：環境與資料
python -m venv .venv
.venv/bin/pip install -r requirements.lock.txt        # Windows：.venv\Scripts\pip
.venv/bin/python -m src.export_web                    # 產生 web/public/data/

# 網站
cd web
npm ci
npm run dev                                           # 開發伺服器
```

## 常用指令

| 位置 | 指令 | 用途 |
| --- | --- | --- |
| 根目錄 | `python -m pytest -q` | Python 測試 |
| 根目錄 | `python -m src.release_gate` | 發布關卡（資料品質、分析驗證、發布健康度與清單一致性） |
| 根目錄 | `python -m src.verify_public_release reports/metrics/public_release_manifest.json` | 驗證公開發布清單與檔案雜湊 |
| 根目錄 | `python -m src.export_web` | 輸出網站資料與 manifest |
| `web/` | `npm run build:verified` | 啟用 Python 環境後，一次匯出資料、建置分享頁並檢查容量 |
| `web/` | `npm run dev` | 開發伺服器 |
| `web/` | `npm run build` | 型別檢查、建置，並輸出首頁 HTML 與分享頁 |
| `web/` | `npm run preview` | 預覽建置結果（port 4173） |
| `web/` | `npm run typecheck`／`npm run lint` | 型別檢查／ESLint |
| `web/` | `npm test`／`npm run coverage` | 單元測試／含覆蓋率門檻 |
| `web/` | `npm run e2e` | Playwright 端到端測試（先 `npm run build`） |
| `web/` | `npm run size` | 效能預算檢查 |
| `web/` | `npm run screenshots` | 從正式網站重拍 README 截圖 |
| `web/` | `npm run og-images` | 重新產生分享預覽圖 |

## 測試與品質關卡

每個 PR 都要通過下列 CI 關卡才能合併（`main` 受保護規則保護）：

| 關卡 | 內容 |
| --- | --- |
| Python | pytest（`-W error`）、分析程式覆蓋率 ≥ 90%、發布關卡、發布清單驗證、匯出兩次 `diff` 證明可重現 |
| 前端 | 型別檢查、ESLint、Vitest 覆蓋率（lines／functions ≥ 85%、branches ≥ 75%） |
| 效能預算 | 首頁初始 JS ≤ 200 KB（gzip，目前約 86 KB）、首屏資料 ≤ 800 KB |
| 端到端 | Playwright 在桌面淺色、桌面深色、平板、手機四種視窗執行；含淺色與深色的 axe 無障礙檢查、主控台零錯誤、無第三方請求 |
| 安全 | 秘密掃描、Bandit、Ruff、pip-audit、npm audit |
| Windows | 在 Windows runner 上實際執行 `run_project.bat --validate` |

## 部署

推送到 `main` 後，`pages.yml` 會：匯出資料 → 建置網站與分享頁 → 檢查效能預算 → 寫入 `deployment.json`（來源 commit 與每個 JS／CSS 檔的 SHA-256）→ 部署到 GitHub Pages → 從公開網址重新下載並比對 commit 與雜湊。細節見[部署](docs/DEPLOYMENT.md)與 [GitHub Pages](docs/GITHUB_PAGES.md)。

## 資料與評估邊界

官方 CPBL 資料來源包含[球員](https://www.cpbl.com.tw/player)、[戰績](https://www.cpbl.com.tw/standings/season)及[成績統計](https://www.cpbl.com.tw/stats/recordall)等公開頁面。資料經過資料品質與可稽核性檢查後，以 PR 更新版本化快照；任何頁面抓取不完整或分頁不一致都會停止，不會發布部分資料。網站使用靜態資料，不是即時服務。

- **資料凍結**：最後一份快照擷取於 2026-09-30 04:48（台北時間）。自 2026-10-03 起，CPBL 官方網站的 CDN 拒絕自動化請求；本專案不偽裝瀏覽器、也不繞過防護，因此停用每日排程，不發布之後的資料。`data-refresh.yml` 與 `data-health.yml` 仍可手動執行，來源恢復可用時再重新啟用排程。
- **快照當時的推演**：季末模擬呈現的是「快照當時」對下半季的情境推演，不是實際結果。
- **球季狀態**：網站依日曆標示球季狀態：台北時間 11 月 1 日起說明 2026 年例行賽已結束，隔年 4 月 1 日起說明新球季已開始、本站是 2026 年的回顧；只用日曆事實，不推測快照沒有的結果。
- **已知近似**：投手的「面對打者」是由出局數、安打與保送推估；上壘率的成功次數以官方上壘率 × 打席還原。兩者的影響很小，詳見模型卡。
- **不適用的用途**：不預測比賽勝負、球員未來成績或受傷風險，也不提供投注、薪資、交易或先發決策建議。

這是非 CPBL 官方服務，估計與模擬僅供研究和情境比較，不代表官方預測。

## 工程重點

- **寧可凍結，也不繞過防護**：管線維持誠實的 User-Agent、不偽裝瀏覽器。CDN 的封鎖回應（`X-Cache: RULE` 的 404、只設 cookie 的自我重新導向、403）一律視為封鎖、不重試；球隊或球員數低於發布下限時品質檢查直接失敗。
- **不發布部分資料**：任何分頁不完整或資料筆數低於下限都會讓管線失敗；資料更新由 `data-refresh.yml` 開 PR 進入 `main`，跑與程式碼變更相同的 CI 關卡。
- **端到端可驗證**：`export_web` 為每個資料檔寫入 SHA-256 manifest；前端載入時逐檔比對雜湊，不符就顯示錯誤而不是錯的數字；部署後再比對線上 `deployment.json`。
- **分享預覽也能用在 hash 路由**：社群平台抓預覽時會忽略 `#` 之後的網址、也不執行 JavaScript，所以建置時為每個專題、球隊與球員另外產生靜態分享頁（`share/…`），帶有該頁的 Open Graph 標題、描述與 1200×630 預覽圖，打開後立即轉到對應畫面。
- **換頁幾乎不用等**：目前這頁的資料到齊、瀏覽器閒置時預先載入其他頁面的程式碼（省流量模式會跳過），第一次點選單也不會閃「頁面載入中」；已經載入過的資料換頁時直接顯示。
- **載入失敗也有出路**：頁面檔案沒載入成功時（網路中斷，或部署後舊分頁指向已換名的檔案），error boundary 會保留選單並提供「重新整理」，而不是整頁空白。
- **無障礙**：所有按鈕、連結與下拉選單的點擊區不小於 44px；鍵盤可操作全站；動態效果遵守 `prefers-reduced-motion`；每張圖表都附等價的資料表；200% 文字放大仍可正常排版。
- **安全**：嚴格的 Content-Security-Policy（無內嵌或第三方腳本），執行時不連線任何第三方主機；CSV 匯出會中和試算表公式。

## 文件索引

| 文件 | 內容 |
| --- | --- |
| [模型卡](docs/MODEL_CARD.md) | 每個估計與模擬的公式、假設與限制 |
| [架構](docs/ARCHITECTURE.md) | 資料流、失敗處理與資料凍結 |
| [部署](docs/DEPLOYMENT.md) | 部署流程與驗證 |
| [GitHub Pages](docs/GITHUB_PAGES.md) | Pages 設定 |
| [驗收](docs/ACCEPTANCE.md) | 功能與品質驗收標準 |
| [發布清單](docs/RELEASE_CHECKLIST.md) | 發布前檢查項目 |
| [審查指南](docs/REVIEW_GUIDE.md) | 程式碼審查重點 |
| [設計規範](DESIGN.md) | 版面、字體、顏色與元件契約 |
| [安全政策](SECURITY.md) | 弱點回報方式與安全設計 |

## 參與貢獻

歡迎提出 issue 或 PR。

1. 從 `main` 開新分支，修改後在本機跑過相關測試（Python：`python -m pytest -q`；網站：`npm run typecheck && npm run lint && npm test`，必要時 `npm run build && npm run e2e`）。
2. 開 PR 時依 [PR 範本](.github/pull_request_template.md) 勾選變更類型與驗證項目。
3. 所有 CI 關卡通過後才能合併。介面改動請遵守 [DESIGN.md](DESIGN.md)：顏色只用 `tokens.css` 的既有值、控制項至少 44px、圖表附資料表。
4. 不要提交 `data/raw/`、`.env`、金鑰或任何個人資料。

## 安全性

發現弱點請透過 GitHub 的私人弱點回報（private vulnerability reporting）通知，不要開公開 issue。詳見 [SECURITY.md](SECURITY.md)。

## 授權與致謝

- **授權**：程式碼以 [MIT License](LICENSE) 釋出，可自由使用、修改與散布，但須保留著作權與授權聲明。授權範圍僅限本倉庫的程式碼與文件，不包含 CPBL 的資料與商標。
- **資料**：球員、戰績與成績統計來自 [CPBL 官方網站](https://www.cpbl.com.tw/) 的公開頁面，資料權利屬於原權利人。本專案與 CPBL 無任何關係，非官方服務。
- **設計參考**：版面與字體規則參考 [awesome-design-md](https://github.com/VoltAgent/awesome-design-md)（MIT）中的設計分析，未使用其品牌、字型或素材；相關聲明見 [THIRD_PARTY_DESIGN_NOTICES.txt](THIRD_PARTY_DESIGN_NOTICES.txt)。

## 公開儲存庫政策

可公開追蹤：程式碼、測試、`data/processed/`、`reports/metrics/`、必要文件與介面截圖。
永不追蹤：`data/raw/`、`.env`、金鑰、憑證、`web/node_modules/`、本機建置產物與使用者資料。

<!-- acceptance-review -->
## 獨立驗收

啟用專案的 Python 虛擬環境並裝好測試依賴後，從專案根目錄執行以下指令。工具會在暫存目錄重建目前的 Git 提交，並把指令、結果與日誌保存到 `reports/verification/`。

```sh
python verify.py recovery
python verify.py stress
python verify.py full
```

驗證畫面操作時，先依快速開始準備資料，再到 `web/` 執行 `npm run build` 和 `npm run e2e -- team-comparison.spec.ts feature-workflow.spec.ts`。Playwright 會跑桌面亮色、桌面暗色、平板和手機四種設定。

窄螢幕的打線選單獨佔一列。以 Tab 移到棒次按鈕，再按 Enter 交換棒次。猜球員僅在搜尋有結果時顯示候選清單。

持續壓力測試可執行 `python verify.py stress --seconds 1800` 或 `python verify.py stress --seconds 7200`。完整結果與取樣進度都會保存在驗證報告目錄。

### 歷史壓力測試紀錄

隔離環境對 `18f691f` 的建置執行 30 分鐘連續切頁，共 22,727 次，瀏覽器錯誤 0。模擬資料回應 503 後，重新載入至可用約 156.2 毫秒。重現可在乾淨提交執行 `python verify.py stress --seconds 1800`。

[測試與驗收證據](docs/TESTING.md) · [效能與截圖](docs/PERFORMANCE.md) · [回滾演練](docs/RECOVERY.md) · [版本紀錄](CHANGELOG.md)

## 快照比較、夢幻陣容與戰力

球員檔案的「快照比較期間」可選全部、最後 7 天或最後 14 天。選定期間後，畫面會列出最早和最晚兩個日期的累積 OPS 或 ERA，並顯示後者減去前者的差值。期間截止日以該球員最新快照為準，同日只取最後一筆。資料少於兩個日期時會顯示原因。

在夢幻隊對決選擇 A 隊或 B 隊，展開「我的夢幻陣容」即可為九棒與先發投手命名並儲存。名單與打線實驗室共用，最多保存 12 組。載入時會檢查資料快照和球員資格。

球隊比較頁可選一隊查看六項攻守指標。雷達圖越靠外，代表該項名次越前。下表列出原始數值、聯盟整體數值與名次。弱項判讀會考慮指標方向，例如防禦率越低越好。勾選「只看弱項」可在下表集中查看落後聯盟的指標。切換球隊後會重新判讀，雷達圖仍保留六個軸。

## 收藏與比較

兩隊比較網址可帶入 A、B 的選擇。若在其中一欄選到另一欄的球隊，兩隊會互換。從「我的打線」可將兩組已命名的陣容分別帶入方案 A、B，畫面會列出棒次差異並保留編輯中的打線。

「收藏球員」頁可放打者與投手各 20 位，在排行或球員檔案按星號加入，並可直接帶入比較、打者對投手或打線實驗室。球員檔案也能管理同一份名單。可從相似球員加入，依順序開啟多人比較。由球員頁進入臨場決策時，可返回原球員檔案。兩站資料日期可能不同，進入後請依當天名單選擇球員。

清單只在本機瀏覽器儲存識別碼。跨分頁同步，移除後會更新。若瀏覽器封鎖儲存，清單僅在目前頁面有效。過期的項目會從畫面隱藏。

在球員頁加入同類型追蹤清單，從臨場決策返回原球員。棒次可拖曳號碼調整，亦保留移動按鈕與鍵盤操作。兩個資料批次的名單仍獨立，未自動指定同名球員。

兩隊比較用快照當時各隊名單的球員全季成績加總，選擇可由網址還原。打線的 A／B 比較也寫入網址，載入時會核對資料快照。
