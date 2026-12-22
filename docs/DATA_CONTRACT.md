# 發布資料契約

主站以 CPBL 賽事快照和球員識別資料為輸入。得分模型估計球隊相對勝率，模擬結果受樣本與參數影響。決策實驗室另用獨立批次及賽前截止日。

資料目錄的 manifest.json 必須同時包含 schema_version 和 files。讀取每份 JSON 前先核對原始位元組的 SHA-256。版本不符、摘要不同或無效 UTF-8 皆須拒絕。

[驗證入口](TESTING.md) · [復原演練](RECOVERY.md)
