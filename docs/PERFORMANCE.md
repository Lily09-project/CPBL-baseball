

<!-- acceptance-review -->
# 隔離瀏覽器量測

比較 b5625af 和 703a7fc。Chromium 159.0.8154.6 攔截所有請求，以本機兩份 dist 提供內容。舊版與新版單頁首次可用時間分別為 536、687 ms。新版並行開啟 5、10 頁的最慢時間為 835、1516 ms。單輪含瀏覽器自動化開銷，不能據此推算正式站速度。

首頁與資料頁切換 10 次後再切換 20 次。垃圾回收後監聽器 185 → 185，節點 792 → 792，JS 堆積用量 5398516 → 5541216 bytes。短期變化不能排除長期記憶體洩漏。較早的兩小時匯出測試見[原報告](VERIFICATION_REPORT.md)。

[逐頁數據](verification/rollback.json) · [桌面截圖](verification/1440.png) · [手機截圖](verification/390.png) · [回滾方法](RECOVERY.md)
