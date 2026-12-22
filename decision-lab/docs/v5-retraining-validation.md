# 2024–2025 臨場決策 v5 重訓與驗證

本機研究批次以 CPBL-baseball 的 decision-lab（6d3e423）為基礎。所有權重、輸入快照與逐筆預測只存放在 `output/retrain-v5/`。未切換正式模型。**可進行本機歷史分析，暫不發布**。舊封存批次未取得，不能認定與舊模型逐位元相同。

## 來源及完整性

- [野球革命 Rebas Sports](https://github.com/rebas-tw/rebas.tw-open-data) 的兩季 v0.1.0 例行賽（ODC-By 1.0）。2024 年 27,600 打席、103,620 球，2025 年 27,285 打席、102,488 球。各季場次編號完整涵蓋 1–360。打席 ID 及打席內球序無重複。
- [ldkrsi CPBL OpenData](https://github.com/ldkrsi/cpbl-opendata) 的 2022–2024 守位 CSV（MIT，見 data/ldkrsi/LICENSE）。連同逐場檔共 723 份輸入。下載器核對 ZIP 與 CSV 的 SHA-256，訓練器再對每份檔案建清單及獨立快照。
- 兩季共 415 個球員身分，6 個 ID 有多個名稱，17 個 ID 有多隊紀錄，28 個打席的逐球投打者與打席紀錄不同。沿用事件 ID 與截至當時的投打證據。訓練限已知慣用手，查詢未知時依原模型平均左右分支。
- 回放與全季守位比對實際讀取 2023、2024 兩份來源，563 筆連結成功、40 筆未匹配。缺少競賽限定的 `data/cpbl/positions_2025.csv`，全季名單只能依既有降級規則推定。未冒用其他年度資料補檔。九月回放不能使用季末守位表。
- `intake.json` 的嚴格結構檢查未通過。4 筆球速分別為 `12+`、`122f`、空白與 `14+`。保留原始資料，沿用 v5 數值解析、80–170 範圍及訓練期球速備援。全季訓練中共 8,577 球缺速，九月模型 7,886 球，包含其他缺測。發布前須確認上游修正或依原流程審核逐檔例外。未將例外自動放行。

## 訓練與時間界線

Python 3.11.4、NumPy 1.24.3、pandas 1.5.3、SciPy 1.10.1、scikit-learn 1.3.0。使用繼承本機相依套件的虛擬環境。v5／引擎合約 5、seed 0，HistGradientBoosting 最多 600 輪、學習率 0.05、31 葉、L2 為 1。五折依比賽建立傾向特徵。早停採訓練期內部 10% 隨機驗證，外層才按時間留出。截止日當天起完全排除於訓練與校正之外。逐批重算標籤、核對校正用最近 2,000 打席 ID 及順序。校正將模擬得分對齊階層模型，並未校準球隊勝率。

| 截止日 | 訓練與校正最晚日 | 訓練球數 | 工作秒數 |
|---|---|---:|---:|
|2025-03-01|2024-10-11|102,838|58.141|
|2025-04-01|2025-03-30|103,674|60.812|
|2025-05-01|2025-04-30|121,111|61.781|
|2025-06-01|2025-05-31|137,286|68.407|
|2025-07-01|2025-06-29|153,775|66.782|
|2025-08-01|2025-07-31|165,794|73.234|
|2025-09-01|2025-08-31|183,695|79.609|
|2025-10-01|2025-09-29|198,526|83.000|
|2026-01-01|2025-10-06|201,611|110.829|

三個工作程序，各兩執行緒。首次中斷後保留三個檢查點，確認控制程序停止後封存舊鎖及進度，再用 --resume 續跑。來源與完成清單時間相隔約 396 秒，含中斷。九項完成紀錄合計 662.595 工作秒。另以相同參數獨立重訓九月模型 94.906 秒，權重 SHA-256 相同，留出期最大類別機率差為 0。

## 樣本外驗證

以實際投打對戰預測每打席 RE24，零基準固定預測 0。混合模型各取一半階層模型及 GBT。每月只預測當月，固定九月組則不更新十月資料。各組樣本有重疊，不可相加。

| 資料窗 | 場／打席 | 零基準 MSE | 階層 MSE | GBT MSE | 混合 MSE | 混合 MAE |
|---|---:|---:|---:|---:|---:|---:|
|2025 逐月|360／27,285|0.241985|0.241055|0.241252|0.240962|0.372419|
|九、十月逐月|72／5,396|0.226726|0.225892|0.225618|0.225575|0.360554|
|固定九月到季末|72／5,396|0.226726|0.225993|0.225522|0.225573|0.360678|

八個月的混合 MSE 均低於零基準。按整場配對重抽 2,000 次（seed 0），全年零基準減混合 MSE 的 95% 百分位區間為 [0.000724, 0.001329]，固定九月為 [0.000452, 0.001871]。全年相對改善 0.42%，固定九月反而由純 GBT 略勝混合。未證明混合優於其他強基準，也未驗證改派球員的因果效益。重抽未校正跨場相關性。

固定九月模型的六類逐球診斷如下。ECE 用最高機率分十個等寬區間，Brier 為六類平方誤差和的平均。

| 資料 | 球數 | 準確率 | Log loss | Brier | ECE |
|---|---:|---:|---:|---:|---:|
|訓練資料重評|183,695|59.73%|1.0311|0.5177|2.25%|
|九月起留出|17,916|58.09%|1.0789|0.5325|1.75%|
|訓練類別比例預測留出|17,916|35.96%|1.6393|0.7776|0.03%|

逐球使用已知球速與位置，僅能解讀為條件分類表現。訓練重評採全訓練期傾向表，可能偏樂觀。精度下降約 1.64 個百分點，留出 ECE 高於固定比例基準。單季回測及同種子重訓不能排除跨季過擬合。全季模型已用完兩季資料，沒有另取 2026 獨立測試集。未獨立重建供應商 RE24、WPA 的底層估計表。
## 回放與驗收紀錄

- 2025-09-20 用 09-01 的 GBT 與 09-20 前的階層模型。兩次獨立匯出的 3 場、226 打席、19 次換投，其索引及逐檔 SHA-256 相符。檢查每筆代打與換投情境的兩種截止日。36 個打席沒有可直接確認的代打守位，6 個有條件式改位方案。未把條件式方案當成直接合格。
- 核對六隊賽前紀錄（含 159 筆投手紀錄），逐列檢查休息天數、近三日負荷、連續出賽及 14 天日誌。測試另涵蓋打席中投打更替、同名、轉隊、未來資料擾動、牛棚容量。這些結果驗證運算一致性，不代表疲勞係數已經由生理數據證實。未另產生全季換投時機標記。
- 全季靜態匯出與 Python 自訂情境 30 組通過，候選排序一致，最大絕對差 1.1991 × 10⁻¹⁴ 以下。
- 缺逐場檔時 191 項有 13 個錯誤、2 略過。補資料後重現 197 項、5 錯誤、2 略過。三項設定測試缺全季權重，兩項回放測試缺九月權重。指定隔離批次後五項通過。
- 補匯出 2025 名單與守位計畫，原本略過的名單測試類別展開為四項。首次完整跑出 1 失敗、1 錯誤。原守位測試未傳截止日，預設年份 9999 會誤選 2026 以後的證據權重。改用和伺服器、匯出器相同的截止日，另檢查球季與名單日期，未改最低場數。歷史負荷測試固定檢查 2026-10-04，故單獨建立測試資料夾，複製該日原有 context.json 到原日期，不參與 2025 訓練或回放。
- 完整 Python 201 項全通過（64.652 秒、零略過，final.log）。另跑無原始資料 CI，儲存庫及網站檢查通過、JavaScript 262 項全通過，該模式仍略過上述兩個依賴本機匯出的案例（ci-final.log）。兩種模式不合併計數。
- 重新下載的 723 個檔案逐份符合 input.json。正式 models/2026 下的權重與批次設定均與執行前 before.json 的 SHA-256 相同。未覆寫原始檔或發布網站。

## 批次識別與重現

| 項目 | SHA-256 |
|---|---|
|批次|444ab340302eefa64602fbd30f78a0e8f956862cabe2454dc348241187be4d61|
|輸入|c8c198f88c8f02589372e3997c9a79a3adc6ad628fa036b3a04b2ef27ff01ffe|
|訓練來源|e69fff7fc0d9d123be52e7c0df134dc33a9606094412b0c02a74e83a50c24bfb|
|gbt_full_v5.pkl|8999d6f550f78180266daf1f6d857960cde84831d5ea2a81b99f165a1a128dbe|
|gbt_2025-09_v5.pkl|04a5e8338167c31b81474dba1e863889fa4da690ffc328f815601a065947fce1|

從 decision-lab 開新 PowerShell，使用已安裝 requirements.txt 的 Python 與 Node。每次使用全新目錄，僅載入自行產生的可信權重。以下為本機研究程序，結構稽核結果須另檢視。正式發布仍須通過原有門檻並取得確認。

```powershell
$env:PYTHONUTF8='1'
$env:OMP_NUM_THREADS=$env:MKL_NUM_THREADS=$env:OPENBLAS_NUM_THREADS='2'
$out=Join-Path $PWD 'output/reproduce-v5'
python scripts/fetch_historical_v5.py $out
python scripts/audit_season_intake.py --root "$out/data/rebas" --seasons 2024 2025 --out "$out/intake.json"
$sourceArgs=@('--data-root',"$out/data",'--source-manifest',"$out/input.json")
python scripts/train_identity_batch.py @sourceArgs --prepare-source
$jobs=@('--models',"$out/models",'--reports',"$out/reports",'--workers','3','--threads','2')
python scripts/train_identity_batch.py @sourceArgs @jobs --dry-run
python scripts/train_identity_batch.py @sourceArgs @jobs
python scripts/train_identity_batch.py @sourceArgs --models "$out/repeat-models" --reports "$out/repeat-reports" --workers 3 --threads 2 --cutoff 2025-09-01
python scripts/validate_historical_v5.py $out --evaluate --fixed
$env:BASEBALL_DATA_ROOT="$out/data"
$env:BASEBALL_MODEL_DIR="$out/models"
$env:BASEBALL_BATCH_CONTEXT="$out/batch-context.json"
$env:BASEBALL_REPORT_OUT="$out/parity"
$env:BASEBALL_STATIC_OUT="$out/replay-repeat"
python scripts/export_history_day.py
$env:BASEBALL_STATIC_OUT="$out/static"
New-Item -ItemType Directory "$out/static"
python scripts/export_default_lineups.py
python src/export_static.py --model-only
python tests/verify_decisions.py --custom-only
python scripts/export_history_day.py
python scripts/export_history_context.py
python scripts/export_fielding_plans.py --out "$out/static/replay/day-2025-09-20/fielding-plans.json"
python scripts/check_v5_replay.py $out
$env:BASEBALL_STATIC_OUT="$out/test-fixtures"
Copy-Item -Recurse "$out/static" "$out/test-fixtures"
New-Item -ItemType Directory "$out/test-fixtures/replay/day-2026-10-04" | Out-Null
Copy-Item docs/data/replay/day-2026-10-04/context.json "$out/test-fixtures/replay/day-2026-10-04/"
python -m unittest discover -s tests -v
python scripts/run_ci.py --require-no-raw
```

續跑前依 [v5 訓練說明](training-v5.md) 核對來源與控制程序，原訓練指令附加 --resume。保留 reports/training-manifest.json、每個模型的收據、training-source.json、training-input.json 與 input-snapshot。批次設定為 batch-context.json，逐月與固定九月報告為 evaluation.json、fixed.json，回放為 replay-verification.json。不要將整個 output 提交至 GitHub。
