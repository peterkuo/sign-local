# 專案交接（sign-local）

## 目標與使用情境
- **SignLocal（本機 PDF 簽名＋拍照秒變透明印章）**，現行版本 **`v002 · Beta`**，完全免費、零廣告、100% 本機離線零上傳。
- 適用自由工作者、中小企業與個人合約簽署；全裝置支援（桌面雙欄工作台＋行動端底部毛玻璃 Dock 列，6 項快捷鈕）。

## 使用者已確認的偏好、專案例外及原因
- 2026-12-25 使用者明確授權落實 `v002` 微調優化、自動化驗證、本機 Git 提交、推送 `origin/main`、Pages 驗證、同步公開目錄 `webApps` 與 Local 清單，並完成交接；明確跳過需實體手機決定之項目。
- **`v002` 保留 `Beta` 標記評估**：本版已完成全部 18 語系 UI 完整翻譯（113 個 UI 鍵零缺漏）、印章光線預設檔（日光／室內黃光／高對比）、非破壞裁切框與自由文字註解（姓名／統編／備註，雙擊或點 `✎` 可編輯）；但尚未經 iPhone / iPad Safari 與 Android Chrome **實體手機**實測印章拍照、主畫面圖示名稱與動態島安全區留白，依 `webapp-kit/publishing.md` 維持 `v002 · Beta` 至實機確認後再升版轉正。
- **PDF 策略**：匯入採用本機託管的 `pdfjs-dist@3.11.174`（Apache-2.0），由 `pdf-loader.js` 按需載入並由 `sw.js` 離線快取；排除於 `offline.html` 以維持單檔輕量與 CSP 相容（離線單檔支援圖片簽署＋純 JS PDF 1.4 匯出）。
- **R053 分享配置**：主頁維持極簡，分享鈕置於「？」說明頁頂端（`#shareBtn`）及匯出完成彈窗（`#exportShareBtn`），僅分享正式網址，絕不夾帶文件或簽章資料。
- **R042 署名與清單連結**：頁首純文字不可點擊顯示 `v002 · Beta by TaiOne`；「？」底部 `moreApps` 連結由 `app.js` 動態透過 `setAttribute('href', ...)` 設為 `https://peterkuo.github.io/webApps/`（另開分頁），避開離線單檔靜態屬性掃描限制。

## 檔案分工、資料保存、版本與快取機制
- 核心程式：`index.html`、`style.css`、`app.js`、`locales.js`（18 語系完整 148 鍵）、`pdf-loader.js`、`site.js`、`download.js`、`versions.js`、`sw.js`、`version.js`（`v002`）。
- 歷史封存：`history/index.json`、`history/v001.html`（封存自 `807294b2276a6a533ae74ca0707f19c29fa6e150`，`HTTP 200` 可開啟／下載且通過 CSP 與 `localStorage` 隔離檢查）。
- 第三方套件：`vendor/pdf.min.js`、`vendor/pdf.worker.min.js`、`vendor/PDFJS-LICENSE.txt`（`pdfjs-dist@3.11.174`，Apache-2.0）。
- 圖示與工具：`tools/icons.mjs`（自繪 PNG）、`tools/offline.mjs`、`tools/prepare-preview.mjs`、`tools/preview.mjs`、`tools/publish.mjs`、`tools/verify.mjs`、`tools/history.mjs`、`tools/directory-names.json`。
- 資料保存：僅於 `localStorage` 保存語系偏好（`sign-local:lang`）與最多 6 筆暫存簽章（`sign-local:saved-stamps`）；僅呼叫 `getItem/setItem/removeItem` 以相容 `tools/history.mjs` 自動隔離。
- 快取隔離：瀏覽器與清單入口（`from=webApps` / `__launch=browser`）自動查版；主畫面獨立安裝版採手動「檢查更新並安裝」；離線單檔固定版本不更新。

## 單檔離線版產生與驗收、授權和素材來源
- `node tools/prepare-preview.mjs` 產製 `offline.html`（固定 `v002`，含 MIT 授權全文、光線預設／裁切／文字註解功能，不含 `pdf-loader.js` / `pdfjs-dist`）。
- 授權與素材詳見 [docs/RIGHTS.md](RIGHTS.md)。

## 本次更新的通用偏好與範本同步狀態
- 2026-12-25：開工前已核對 `webapp-kit` `check.mjs sign-local`（Rules `b580bef6604c`）、`audit.mjs changes` / `dispatch.mjs inbox`（未登記）。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- **GitHub 公開目錄 `peterkuo/webApps`**：**待同步（`v001` → `v002`）**。`sign-local` 仍維持第 43 項（`app42` / `summary42`，`data-version-file data-beta`）；本輪釋放單鎖後排隊 `sign-local,webApps` 組合鎖 30 秒逾時（並行寫入中），未強搶鎖。待 `webApps` 鎖釋放後執行 `node tools/publish-app.mjs sign-local --sync`（註：本機 OS DNS 若仍對 `*.github.io` 逾時，請留意遠端連線檢查）。
- **本機 `catalog.local` / `webApps.html`**：已於 2026-12-25T01:43:46Z 完成 `node tools/catalog.mjs --refresh` 刷新（本機版號已更新為 `v002`，網址 `http://192.168.1.25:4417/sign-local/`）。

## 本機預覽、測試、建置及發布指令
```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
node tools/publish.mjs
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 儲存庫：`https://github.com/peterkuo/sign-local`（public）
- 最新功能／封存提交：`611bd24`（`feat: SignLocal v002 (Beta) — crop, lighting presets, text notes, 18-locale UI`）、`d53146c44398916a4d0da63e27b5caed51fbb4eb`（`release: v002 (archive v001)`）
- 分支 / Pages 來源：`main` 根目錄 `/`（Deployment `8834170700`，`state: "success"`，build `built`）
- 正式網址：`https://peterkuo.github.io/sign-local/`（經 `185.199.108.153` TLS SNI 實測 `HTTP 200`、`version.js` 回傳 `const RELEASE = 'v002';`、`history/v001.html` `HTTP 200`、`history/index.json` 含 `v001`）

## 如何查核線上版本與本機待發布內容
```sh
git rev-parse HEAD
git ls-remote origin refs/heads/main
```
並比對 `https://peterkuo.github.io/sign-local/version.js` 與頁首 `v002 · Beta by TaiOne`。

## 統計、搜尋驗證及索引狀態
- GoatCounter：`https://taione.goatcounter.com/count`，固定路徑 `/sign-local/`、標題 `sign-local`（僅正式站線上連線啟用，排除參數、本機與離線單檔）。

## 已測項目與結果、實機待測項目
- `node --test tools/verify.mjs`：18/18 PASS（含 18 語系 148 鍵完整翻譯、離線單檔、SW 雙軌快取、R009 `history/v001.html` 隔離封存、GoatCounter 隱私隔離、`directory-names.json`、安全區留白、預覽白名單）。
- `uiLocales` 鍵完整性稽核：18 語系 × 113 個 UI 鍵，0 缺漏、0 多餘鍵；所有 JS 檔 `node --check` 通過。
- 無頭 Edge CDP 煙霧測試（`1280×800` 與 `390×844`）：9/9 PASS — 98 個唯一 `id`、`v002 · Beta by TaiOne`；印章光線預設（日光 89.3% 透明、室內黃光濾除模擬黃紙達 90.8% 透明 / 9.1% 紅印）、裁切框套用／還原與 90° 旋轉；自由文字註解新增／編輯／`Delete` 焦點保護；簽名／日期／打勾／清空復原；`localStorage` 重整還原；PNG 與純 JS `%PDF-1.4`（250,398 B）匯出；11 語系（含 `ar` RTL、`de`、`fr`、`ru`、`hi`、`th`、`vi`、`ja`、`zh-TW`、`zh-CN`、`en`）手機版零溢位且 6 個 Dock 鈕與匯出鈕可見；`offline.html`（`file://`）可用；0 `console.error` / `pageerror` / HTTP≥400。
- 待實機驗證：iPhone / iPad Safari 與 Android Chrome 實機拍照印章（含真實室內黃光）、加入主畫面圖示名稱與頂端動態島安全區留白。

## 已知限制與下一步
- 離線單檔 `offline.html` 不內嵌 `pdfjs-dist`，僅支援 PNG/JPG/WebP 圖片直接上傳（仍支援輸出 `.pdf`）；多頁 PDF 直接匯入需使用瀏覽器或安裝版。
- 待補項目：
  1. 等 `webApps` 鎖空閒後，執行 `node tools/publish-app.mjs sign-local --sync` 將公開目錄版本欄位從 `v001` 同步為 `v002`（並於 DNS 可連線時一併跑完 `sitemap-sync`）。
  2. 使用者以實體手機驗收 `v002 · Beta` 拍照去背與安全區後，即可移除 `Beta` 標記（`index.html` + `webApps` `data-beta`）並編 `v003` 正式轉正。
