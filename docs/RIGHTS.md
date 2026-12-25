# sign-local 素材與授權

起始程式、通用翻譯與工具來自本機 webapp-kit，包含既有 MIT 授權的共用部分，保留原聲明。品牌圖示由 `tools/icons.mjs` 以程式自繪（零外部素材），使用系統字型。TaiOne 僅作個人筆名，商標已查核過，不再重複查核。

| 內容與來源 | 權利人與授權 | 修改與散布條件 | 聲明位置及查核日期 |
| --- | --- | --- | --- |
| SignLocal 介面、手寫簽名板、紅章去背演算法、PDF 1.4 產生器、圖示 (`tools/icons.mjs`)、範例合約與範例印章 | TaiOne · MIT License | 保留著作權與 MIT 聲明即可自由使用、修改與再散布 | `LICENSE`、`offline.html`（2026-12-25） |
| `vendor/pdf.min.js`、`vendor/pdf.worker.min.js`（`pdfjs-dist@3.11.174`） | Mozilla / PDF.js contributors · Apache-2.0 | 保留 Apache-2.0 授權全文與版權聲明即可隨靜態站散布；未打包進 `offline.html` | `vendor/PDFJS-LICENSE.txt`、`README.md`（2026-12-25） |

## 歷史版本

每次封存核對原版 LICENSE、第三方素材與再散布條件，保留原始署名及完整授權。封存自乾淨的單檔（不含 `pdfjs-dist`），為隔離偏好、限制連線與下載加入必要程式，未新增外部服務。歷史檔不載入統計。

## 瀏覽統計（2026-12-25）

正式站以 [GoatCounter 計數端點](https://www.goatcounter.com/help/pixel) 統計連線瀏覽。未散布第三方統計程式。固定路徑 `/sign-local/` 和標題 `sign-local`，排除網址參數、操作與輸入。服務會處理 IP 與瀏覽器資訊以辨識工作階段。見[隱私說明](https://www.goatcounter.com/help/privacy)和[使用條款](https://www.goatcounter.com/help/terms)。公開說明見 README，下載版不啟用。
