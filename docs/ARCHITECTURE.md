# 資料流程

主站以 CPBL 賽事快照和球員識別資料為輸入。得分模型估計球隊相對勝率，模擬結果受樣本與參數影響。決策實驗室另用獨立批次及賽前截止日。

```mermaid
flowchart LR
  source[來源與時間檢查] --> model[分析模組]
  model --> files[JSON 與 manifest]
  files --> verify[瀏覽器摘要與版本核對]
  verify --> pages[頁面與互動]
```

[驗證入口](TESTING.md) · [復原演練](RECOVERY.md)
