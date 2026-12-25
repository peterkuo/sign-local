# sign-local 專案規則

此為獨立的 GitHub Pages Web App。先讀全域指示指定的共用庫，或相鄰的 ../webapp-kit/AGENTS.md 及其共用章節。無法存取時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案的具體例外優先。用繁體中文溝通。

- 每次施工先依共用開工流程檢查規範更新。已登記時從共用庫執行 `node tools/audit.mjs changes sign-local`，核對收件匣和適用範圍。無可靠基準時重讀完整原文。再按固定順序查本專案的 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`（**必先完整讀完第一層「願景／憲法／真人原話」與第二層「給人看的技術真相」，絕不擅改真人原話與憲法**）、`docs/RIGHTS.md` 和 Git 工作區；預設嚴格隔離不讀其他專案。保留既有修改。討論定案、出現隱性技術取捨、解坑或換題時依共用庫 `docs/KNOWLEDGE.md` 自動記錄重點並定期壓縮；使用者說「`收尾`」時依共用庫標準收尾 SOP 一次完成交接、知識更新、未提交盤點、釋鎖與共通規範建議。
- 只有本產品負責窗口可依授權改本產品。直接討論、指定文件化、疑慮、取捨與回顧依共用庫的私人工作紀錄規範辦理。
- App 交付內容修改後先核對 origin/main，第一次預覽前執行 `node tools/prepare-preview.mjs` 編下一版並建置單檔，再跑 `node --test tools/verify.mjs` 及無頭瀏覽器驗收。用 `node tools/preview.mjs` 預覽。
- 版號用小寫 `v` 加至少三位十進位整數（首版 `v001`）。試作期經授權於畫面頁首顯示 `v001 · Beta by TaiOne`，`version.js` 仍維持純版號 `const RELEASE = 'v001';`。
- 公開工具每次存檔並發布都要同步 GitHub 公開 `webApps` 目錄與 Local 測試清單。

## 本專案特有架構與例外

- **產品定位**：SignLocal（本機 PDF 簽名＋拍照秒變透明印章），全裝置適用（桌面雙欄工作台＋行動端底部毛玻璃 Dock 列），100% 本機離線零上傳。
- **PDF 解析策略**：`vendor/pdf.min.js` 與 `vendor/pdf.worker.min.js`（`pdfjs-dist@3.11.174`，Apache-2.0）由 `pdf-loader.js` 按需動態載入並由 `sw.js` 離線快取；`tools/offline.mjs` 排除 `pdf-loader.js`，讓 `offline.html` 維持輕量純淨與 CSP 相容（離線單檔支援圖片簽署＋純 JS PDF 1.4 匯出，多頁 PDF 直接匯入由瀏覽器版／安裝版支援）。
- **Beta 語言範圍**：`en` 與 `zh-TW` 提供完整 UI 翻譯，其餘 16 語系保留完整系統說明、安裝、更新與署名翻譯，UI 標籤暫以英文作 Beta 備援（`tools/directory-names.json` 已填妥完整 18 語系當地顯示名稱）。
- **R053 分享配置**：主畫面保持極簡零干擾，將分享鈕置於「？」說明頁頂端顯眼處（`#shareBtn`），並於匯出完成高動機時點提供低調分享鈕（`#exportShareBtn`），皆僅分享官方網址 `https://peterkuo.github.io/sign-local/`，絕不夾帶文件或簽章資料。
- **R042 連結屬性處理**：`moreApps` 連結於 `app.js` 動態以 `setAttribute('href', ...)` 指定 `https://peterkuo.github.io/webApps/`，避免觸發 `offline.html` / `history.mjs` 靜態 `href=` 掃描限制；點擊皆另開新分頁（`target="_blank" rel="noopener noreferrer"`）。
- **儲存與歷史隔離**：`app.js` 僅透過 `localStorage.getItem(` / `setItem(` / `removeItem(` 讀寫 `sign-local:lang` 與 `sign-local:saved-stamps`，避免裸露 `localStorage` 識別字，確保 `tools/history.mjs` 可自動進行歷史版本儲存空間隔離。
