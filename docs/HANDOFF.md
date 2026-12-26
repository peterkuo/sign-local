# 專案交接（sign-local）

## 目標與使用情境
- **SignLocal（本機 PDF 簽名＋拍照秒變透明印章）**，現行版本 **`v005`**，完全免費、零廣告、100% 本機離線零上傳。
- 適用自由工作者、中小企業與個人合約簽署；全裝置支援（桌面雙欄工作台＋行動端底部毛玻璃 4 鍵 Dock 列）。

## 使用者已確認的偏好、專案例外及原因
- 2026-12-25（R2 升級全權委任）：依 `webapp-kit` `d6540e5` 最新規範全面升級、UI/微互動打磨、補齊 CI、封存 `v002`、編 `v003`、`git commit` 與 `git push origin main`（保留 `Beta` 標記，不改 `webApps` 公開清單由協調者統一批次同步）。
- **`v003` 維持 `Beta` 標記**：自動化測試與無頭瀏覽器已全數通過，但尚未經 iPhone / iPad Safari 與 Android Chrome **實體手機**實測印章拍照、主畫面圖示名稱與動態島安全區留白，依 `publishing.md` 維持 `v003 · Beta` 至實機簽核後再升版轉正。
- **PDF 策略**：匯入採用本機託管 `pdfjs-dist@3.11.174`（Apache-2.0），由 `pdf-loader.js` 按需載入並由 `sw.js` 離線快取；排除於 `offline.html` 以維持單檔輕量與 CSP 相容（離線單檔支援圖片簽署＋純 JS PDF 1.4 匯出）。
- **R053 分享配置**：主頁維持極簡，分享鈕置於「？」說明頁頂端（`#shareBtn`）及匯出完成彈窗（`#exportShareBtn`），皆附圖示並採 `navigator.share` → `clipboard.writeText` → `execCommand('copy')` 三層降級，僅分享官方網址 `https://peterkuo.github.io/sign-local/`，絕不夾帶文件或簽章資料。
- **R042 署名與清單連結**：頁首純文字不可點擊顯示 `v003 · Beta by TaiOne`；「？」底部 `moreApps` 連結由 `app.js` 動態透過 `setAttribute('href', ...)` 設為 `https://peterkuo.github.io/webApps/`（另開分頁），避開離線單檔靜態屬性掃描限制。

## 檔案分工、資料保存、版本與快取機制
- 核心程式：`index.html`、`style.css`、`app.js`、`locales.js`（18 語系完整 148 鍵）、`pdf-loader.js`、`site.js`、`download.js`、`versions.js`、`sw.js`、`version.js`（`v003`）。
- CI 與煙霧測試：`.github/workflows/verify.yml`（執行 `node --test tools/verify.mjs`、Playwright `node tools/smoke.mjs` 及 push 後 Pages 煙霧檢查）、`tools/smoke.mjs`。
- 歷史封存：`history/index.json`、`history/v002.html`（封存自 `5921b7b208cfefb91bfd982eb13cecc13e2f0a15`）、`history/v001.html`（封存自 `807294b2276a6a533ae74ca0707f19c29fa6e150`），皆含 CSP 與 `localStorage` 隔離。
- 第三方套件：`vendor/pdf.min.js`、`vendor/pdf.worker.min.js`、`vendor/PDFJS-LICENSE.txt`（`pdfjs-dist@3.11.174`，Apache-2.0）。
- 工具：`tools/icons.mjs`、`tools/offline.mjs`、`tools/prepare-preview.mjs`、`tools/preview.mjs`、`tools/publish.mjs`、`tools/verify.mjs`、`tools/smoke.mjs`、`tools/history.mjs`、`tools/directory-names.json`。
- 資料保存：僅於 `localStorage` 保存語系偏好（`sign-local:lang`）與最多 6 筆暫存簽章（`sign-local:saved-stamps`，`v003` 起含 `{ schemaVersion: 1, items: [...] }`，相容舊版純陣列自動遷移、損毀 JSON 安全降級）；僅呼叫 `getItem/setItem/removeItem` 相容 `tools/history.mjs` 自動隔離。
- 錯誤自救：全域監聽 `window.onerror` / `unhandledrejection`，異常時顯示低調浮動逃生列（重新載入 / 重設設定 / 關閉），零白屏。
- 快取隔離：瀏覽器與清單入口自動查版；主畫面安裝版採手動「檢查更新並安裝」；離線單檔固定版本不更新。

## 單檔離線版產生與驗收、授權和素材來源
- `node tools/prepare-preview.mjs` 產製 `offline.html`（固定 `v003`，含 MIT 授權全文、完整光線預設／裁切／文字註解／防禦性儲存與錯誤逃生出口，不含 `pdf-loader.js` / `pdfjs-dist`）。
- 授權與素材詳見 [docs/RIGHTS.md](RIGHTS.md)。

## 本次更新的通用偏好與範本同步狀態
- **2026-12-26（`v005`，依 `docs/REVIEW.md` 修繕 Top 3 與關鍵 Bug）**：
  - **行動端體驗升級**：手機 `.mobile-dock` 由 6 鍵精簡為 4 鍵（簽名／紅章／文字／暫存），字級放大至 `12px`、按鈕高度 `54px`，並將「今日日期」與「勾選符號 ✓」整合為 `#textModal` 頂部快捷膠囊；`#stampModal` 在 `≤900px` 改為單欄放大預覽＋頁籤切換（`透明結果`／`原圖／裁切`，進入裁切自動切至原圖、套用／取消自動切回結果），並將兩條進階滑桿收進 `<details>`「進階微調參數」。
  - **操作手感與復原（R098 / R099）**：移除主頁 `#openStampBtn` 誤導的 `DEMO` 紅膠囊；`#toast` 改採 `popover="manual"` Top Layer 顯示；補齊畫布多步復原堆疊（`Ctrl/⌘+Z`、刪除物件與清空本頁皆附 Toast 一鍵復原）、方向鍵微調位置（`Shift` 加速）、非 Demo 文件置中智慧錯位落點、暫存匣去重與刪除鈕偽元素擴大熱區；匯出檔名改沿用 `<原檔名>-signed.pdf / -P{n}.png` 且多頁 PDF 顯示逐頁生成進度。
  - **護城河與多頁工作流**：印章工作室新增「下載透明 PNG」（`#stampDownloadPngBtn`）供單獨保存去背印章；多頁 PDF 導覽列新增「套用至全部頁面」（`#applyAllPagesBtn`）一鍵複製選取簽章至所有頁面（支援復原）。
  - **驗收結果**：`node tools/prepare-preview.mjs` 升版 `v005` 並重建 `offline.html`；`node --test tools/verify.mjs` 18/18 PASS；`stability-lint.mjs sign-local` 0 error / 0 warn；`stability-smoke.mjs sign-local` 5/5 gates PASS。
- 2026-12-25：對齊 `webapp-kit` `d6540e5` — 升級四層 [docs/KNOWLEDGE.md](KNOWLEDGE.md)、對齊共用 Design Tokens（`--bg`/`--surface`/`--ink`/`--accent`/`--line`/`--radius`/`--tap-min: 44px`）、WCAG AA ≥ 4.5:1、`@media (prefers-reduced-motion: reduce)`、Open Graph `og:*`、統一微互動（1.8s Toast、`Esc` 關彈窗／取消裁切、`?` 開說明、`Ctrl/⌘+S` 存離線單檔）、防禦性前端（`schemaVersion: 1` + 全域錯誤逃生出口 + 零外部 CDN）、以及 `.github/workflows/verify.yml` + `tools/smoke.mjs`。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- **GitHub 公開目錄 `peterkuo/webApps`**：**待由協調者統一批次同步**（本輪明確不修改 `webApps`；同步時將 `sign-local` 版本更新至 `v003`，維持 `data-beta`）。
- **本機 `catalog.local` / `webApps.html`**：維持待協調者同步。

## 本機預覽、測試、建置及發布指令
```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
node tools/smoke.mjs   # 需安裝 playwright（CI 自動安裝）
node tools/publish.mjs
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 儲存庫：`https://github.com/peterkuo/sign-local`（public）
- 分支 / Pages 來源：`main` 根目錄 `/`
- 正式網址：`https://peterkuo.github.io/sign-local/`
- 本版：`v005`（已轉正，前版 `v004`、`v002`、`v001`）

## 如何查核線上版本與本機待發布內容
```sh
git rev-parse HEAD
git ls-remote origin refs/heads/main
```
並比對 `https://peterkuo.github.io/sign-local/version.js`（應為 `const RELEASE = 'v003';`）與頁首 `v003 · Beta by TaiOne`。

## 統計、搜尋驗證及索引狀態
- GoatCounter：`https://taione.goatcounter.com/count`，固定路徑 `/sign-local/`、標題 `sign-local`（僅正式站線上連線啟用，排除參數、本機與離線單檔）。

## 已測項目與結果、實機待測項目
- `node --check`：所有根目錄 `*.js` 與 `tools/smoke.mjs` 通過。
- `node --test tools/verify.mjs`：18/18 PASS（含 18 語系 148 鍵完整翻譯、離線單檔、SW 雙軌快取、R009 `history/v002.html` + `history/v001.html` 隔離封存、GoatCounter 隱私隔離、`directory-names.json`、安全區留白、預覽白名單）。
- 無頭 Edge CDP 煙霧測試（10/10 群組全 PASS）：桌面 `1280×800` 與手機 `390×844`（`en`/`zh-TW`/`ja`/`de`/`ar` RTL）零水平溢位且主按鍵／Dock／分享鈕 ≥ 44px；共用 CSS Tokens、`og:*`、`prefers-reduced-motion`；WCAG AA 對比度（`.release` 6.17、`.privacy-badge` 5.21、`#shareBtn` 5.91、`.sig-placeholder` 6.17）；`?` 開說明與 `Esc` 兩段式退出裁切／關彈窗；R053 分享複製乾淨網址與 1.8s 不擠版 Toast；簽名／印章／日期／打勾／文字註解／PNG／純 JS `%PDF-1.4` 匯出；`localStorage` `schemaVersion=1` 重整還原、舊版純陣列相容遷移與損毀 JSON 安全降級；全域錯誤逃生出口觸發與關閉；`offline.html`（`file://`）煙霧正常；0 `console.error` / `pageerror` / HTTP≥400。
- 待實機驗證：iPhone / iPad Safari 與 Android Chrome 實機拍照印章（含真實室內黃光）、加入主畫面圖示名稱與頂端動態島安全區留白。

## 已知限制與下一步
- 離線單檔 `offline.html` 不內嵌 `pdfjs-dist`，僅支援 PNG/JPG/WebP 圖片直接上傳（仍支援輸出 `.pdf`）；多頁 PDF 直接匯入需使用瀏覽器或安裝版。
- 下一步：
  1. 協調者統一同步 `peterkuo/webApps` 公開目錄版本欄位至 `v003`（保留 `data-beta`）。
  2. 使用者以實體手機驗收 `Beta` 拍照去背與安全區後，移除 `Beta` 標記（`index.html` + `webApps` `data-beta`）並升版轉正。
