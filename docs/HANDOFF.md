# 專案交接（sign-local）

## 目標與使用情境
- **SignLocal（本機 PDF 簽名＋拍照秒變透明印章）**，目標為 `v001 · Beta` 試作首發，完全免費、零廣告、100% 本機離線零上傳。
- 適用自由工作者、中小企業與個人合約簽署；全裝置支援（桌面雙欄工作台＋行動端底部毛玻璃 Dock 列）。

## 使用者已確認的偏好、專案例外及原因
- 使用者當次明確授權一條龍執行：實作、自動化驗收、本機 Git 提交、建立／推送 GitHub 公開儲存庫 `peterkuo/sign-local`、啟用 GitHub Pages、同步 Local 清單與公開清單 `webApps`，並標記為 `v001 · Beta`。
- **Beta 試作範圍**：`en` 與 `zh-TW` 提供完整 UI 翻譯；其餘 16 語系保留完整系統說明、更新、安裝與署名翻譯，UI 標籤暫以英文備援。`tools/directory-names.json` 已填妥完整 18 語系當地顯示名稱。
- **PDF 策略**：匯入採用本機託管的 `pdfjs-dist@3.11.174`（Apache-2.0），由 `pdf-loader.js` 按需載入並由 `sw.js` 離線快取；排除於 `offline.html` 以維持單檔輕量與 CSP 相容（離線單檔支援圖片簽署＋純 JS PDF 1.4 匯出）。
- **R053 分享配置**：主頁維持極簡，分享鈕置於「？」說明頁頂端（`#shareBtn`）及匯出完成彈窗（`#exportShareBtn`），僅分享正式網址，絕不夾帶文件或簽章資料。
- **R042 署名與清單連結**：頁首純文字不可點擊顯示 `v001 · Beta by TaiOne`；「？」底部 `moreApps` 連結由 `app.js` 動態透過 `setAttribute('href', ...)` 設為 `https://peterkuo.github.io/webApps/`（另開分頁），避開離線單檔靜態屬性掃描限制。

## 檔案分工、資料保存、版本與快取機制
- 核心程式：`index.html`、`style.css`、`app.js`、`locales.js`、`pdf-loader.js`、`site.js`、`download.js`、`versions.js`、`sw.js`、`version.js`（`v001`）。
- 第三方套件：`vendor/pdf.min.js`、`vendor/pdf.worker.min.js`、`vendor/PDFJS-LICENSE.txt`（`pdfjs-dist@3.11.174`，Apache-2.0）。
- 圖示與工具：`tools/icons.mjs`（自繪 PNG）、`tools/offline.mjs`、`tools/prepare-preview.mjs`、`tools/preview.mjs`、`tools/publish.mjs`、`tools/verify.mjs`、`tools/history.mjs`、`tools/directory-names.json`。
- 資料保存：僅於 `localStorage` 保存語系偏好（`sign-local:lang`）與最多 6 筆暫存簽章（`sign-local:saved-stamps`）；僅呼叫 `getItem/setItem/removeItem` 以相容 `tools/history.mjs` 自動隔離。
- 快取隔離：瀏覽器與清單入口（`from=webApps` / `__launch=browser`）自動查版；主畫面獨立安裝版採手動「檢查更新並安裝」；離線單檔固定版本不更新。

## 單檔離線版產生與驗收、授權和素材來源
- `node tools/prepare-preview.mjs` 產製 `offline.html`（固定 `v001`，含 MIT 授權全文，不含 `pdf-loader.js` / `pdfjs-dist`）。
- 授權與素材詳見 [docs/RIGHTS.md](RIGHTS.md)。

## 本次更新的通用偏好與範本同步狀態
- 2026-12-25：以 `C:\projects\webApp\webapp-kit` 最新範本與五份共用規範建立（保留 `.webapp-kit` 基準與 `docs/WEBAPP-RULES.md` 快照）。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- GitHub 公開目錄 `peterkuo/webApps`：已收錄第 43 項（`app42` / `summary42`，`data-version-file data-beta`，`writingTools`，18 語系名稱與簡介、雙語 showcase 頁面與 SVG 卡片、`sitemap.xml`），`v108`（commit `3692b43b8c28453fda61d015672d555e56b242f7`）36/36 測試通過並已推送。
- 本機 `catalog.local` / `webApps.html`：已於收尾階段透過 `catalog.mjs --add sign-local` 登記（如因本機 DNS 對 `*.github.io` 逾時導致 `sitemap-sync` 或遠端版號刷新待補，依最終回報標明）。

## 本機預覽、測試、建置及發布指令
```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
node tools/publish.mjs
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 儲存庫：`https://github.com/peterkuo/sign-local`（public）
- 首發提交：`fe17e0a6fd5f87c91bacd42de31782898083ad0c`
- 分支 / Pages 來源：`main` 根目錄 `/`（Deployment `8833093277`，`state: "success"`）
- 正式網址：`https://peterkuo.github.io/sign-local/`（經 `185.199.108.153` TLS SNI 實測 `HTTP 200` 且 `version.js` 回傳 `const RELEASE = 'v001';`）

## 如何查核線上版本與本機待發布內容
```sh
git rev-parse HEAD
git ls-remote origin refs/heads/main
```
並比對 `https://peterkuo.github.io/sign-local/version.js` 與頁首 `v001 · Beta by TaiOne`。

## 統計、搜尋驗證及索引狀態
- GoatCounter：`https://taione.goatcounter.com/count`，固定路徑 `/sign-local/`、標題 `sign-local`（僅正式站線上連線啟用，排除參數、本機與離線單檔）。

## 已測項目與結果、實機待測項目
- `node --test tools/verify.mjs`：18/18 PASS（含 18 語系結構、離線單檔、SW 雙軌快取、R009 歷史隔離、GoatCounter 隱私隔離、`directory-names.json`、安全區留白、預覽白名單）。
- 無頭 Edge CDP 驗收：13/13 PASS（JS 語法、83 個唯一 `id`、無根路徑與外部 CDN、桌面 `1280×800` 與手機 `390×844` 無水平溢位且主按鍵可見、透明紅章去背 89.3% 透明 / 10.2% 紅印、簽名/日期/打勾/清空復原、PDF 1.4 匯出 → `pdfjs-dist` 本機回讀閉環、`localStorage` 重整還原、阿拉伯文 RTL、`offline.html` `file://` 可用、0 `console.error` / `pageerror` / 失敗請求）。
- 待實機驗證：iPhone / iPad Safari 與 Android Chrome 實機拍照印章、加入主畫面圖示名稱與頂端動態島安全區留白。

## 已知限制與下一步
- 離線單檔 `offline.html` 不內嵌 `pdfjs-dist`，僅支援 PNG/JPG/WebP 圖片直接上傳（仍支援輸出 `.pdf`）；多頁 PDF 直接匯入需使用瀏覽器或安裝版。
- 下一步待使用者回來看正式站成品後微調：如補齊其餘 16 語系 UI 標籤、調整預設紅章顯色／筆刷手感、增加文字註解或轉正移除 `Beta` 標記。
