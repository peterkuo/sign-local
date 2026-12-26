# sign-local 專案知識庫

> 最後壓縮日期：2026-12-25（升級四層結構並收斂 v003 R2 規範）
> 本檔為 `sign-local` 專案專屬知識（純標準 Markdown、隨專案 Git 保存，換任何 AI 皆可無痛接手；壓縮後建議 ≤ 150 行，不抄錄全域共通規範）。完整規則見 `../webapp-kit/docs/KNOWLEDGE.md`。

## ⚠️ 待裁決衝突／待確認是否過時

（目前無）

## 🎯 第一層：願景、憲法與真人原話（神聖不可動區）

> 僅在使用者明確拍板後才可增修或廢止；壓縮時不得自動刪除或改寫。任何 AI 接手前必先完整閱讀此區。

### 專案願景與「為什麼要做」
- 讓自由工作者、中小企業與一般人在手機、平板或電腦上，**零上傳、零廣告、100% 本機離線**完成 PDF／圖片簽名與拍照秒變透明紅章，保障合約與身分文件機密不離開裝置。

### 🏛️ 不可動憲法原則
- **100% 本機離線零上傳**：文件解析、手寫簽名、印章去背、暫存與 PNG／PDF 匯出全於瀏覽器端完成；分享鈕僅能分享正式網址 `https://peterkuo.github.io/sign-local/`，嚴禁夾帶任何文件、參數或簽章資料。
- **零外部 CDN 與零廣告**：所有程式、字型偏好與依賴（含 `pdfjs-dist`）均隨專案本機託管，確保斷網或多年後仍可開啟；僅正式站線上連線啟用匿名 GoatCounter 瀏覽計數（固定路徑 `/sign-local/`）。
- **主頁極簡零干擾**：分享入口收於「？」說明頁頂端（`#shareBtn`）與匯出完成彈窗（`#exportShareBtn`），首屏 1 秒即可體驗範例合約與透明紅章去背。

### 🗣️ 真人關鍵原話摘錄（原汁原味保留，公開專案不含個資）
- `2026-12-25`（範圍紀錄）：使用者要求維持 `Beta` 至完成實體手機（iPhone／iPad Safari 與 Android Chrome）拍照去背與安全區實測；公開專案不存憑證、個資或內部對話全文。

## 💡 第二層：給人看的技術真相與決策依據（消滅 AI 黑盒）

> 用白話記錄「AI 知道、但真人未必清楚」的平台限制、隱藏假設、技術取捨與代價，供使用者隨時據以下決定。

- `2026-12-25`｜離線單檔不含 `pdfjs-dist`｜`vendor/pdf.min.js` 與 worker 合計約 1.4 MB，且依賴動態 worker 載入，與 `offline.html` 的極簡輕量及歷史封存嚴格 CSP（`default-src 'none'`）衝突｜瀏覽器版與主畫面安裝版完整支援多頁 PDF 匯入；離線單檔支援圖片簽署並可用內建純 JS 產生器直接匯出 `.pdf`；未來若需單檔直接匯入 PDF，須重估檔案體積與 CSP 放寬代價。
- `2026-12-25`｜歷史封存隔離正規限制｜`tools/history.mjs` 為確保舊版不可連網且不汙染現行偏好，會以正規式硬性攔截 `href=`、`src=`、`fetch(`、`serviceWorker`、`location.reload` 與裸 `localStorage` 識別字｜因此 `app.js` 的錯誤逃生重載使用 `window.history.go(0)`、動態連結一律用 `setAttribute`、儲存只呼叫 `localStorage.getItem/setItem/removeItem`；若改寫儲存層需同步更新 `history.mjs`。
- `2026-12-25`｜Beta 標記尚未轉正｜自動化測試與無頭瀏覽器已涵蓋桌面與手機版，但無法完全模擬實體手機鏡頭色偏、室內黃光白平衡與動態島／安全區實際留白｜維持 `v003 · Beta by TaiOne`，待實體手機簽核後再移除 `Beta` 標記。
- `2026-12-25`｜`localStorage` 配額與無痕模式｜Safari 無痕或儲存空間已滿時讀寫會直接拋錯，且 `saved-stamps` 儲存 base64 PNG（最多 6 筆）｜已全面包 `try/catch`、加上 `schemaVersion: 1`（相容舊版純陣列自動遷移），讀取損毀 JSON 時安全降級為空清單不白屏。
- `2026-12-25`｜剪貼簿 API 限制｜在 `file://` 離線單檔或部分舊瀏覽器，`navigator.clipboard.writeText` 可能被拒｜分享鈕採 `navigator.share` → `clipboard.writeText` → offscreen `<textarea>` + `execCommand('copy')` 三層降級，最後仍失敗才顯示可手動複製的乾淨網址。

## ⭐ 第三層：核心決策與踩坑解法（按重要度排序）

### 關鍵決策（為何這樣做）
- `2026-12-25`｜透明紅章演算法｜採紅色主導度 `redness = R - max(G, B)` 搭配日光／室內黃光／高對比預設（黃光模式以 `warmBias = max(0, g - b) * warmShift` 抑制偏黃紙底），取代單純亮度閾值以免疫紙張灰影與暗角；藍／黑章採亮度模式。
- `2026-12-25`｜非破壞裁切與文字量測｜`stampOrigCanvas` 保留旋轉後原圖（上限 1024px），裁切只存 `stampViewRect`；自由文字以離線 `measureText` 計算 `textWidthRatio`，確保 DOM 預覽與 Canvas PNG／PDF 匯出等比一致。
- `2026-12-26`｜v005 REVIEW 修繕與手感打磨｜手機底部 Dock 精簡為 4 鍵（日期與 `✓` 收入文字彈窗快捷膠囊）、印章工作室在 `≤900px` 改為單欄放大預覽＋頁籤切換並將兩條工程滑桿摺入 `<details>`、移除主頁 `DEMO` 紅膠囊、`#toast` 升級 `popover="manual"` Top Layer（R098）、補齊畫布多步復原（`Ctrl/⌘+Z` 與刪除 Toast 復原）、智慧錯位落點、原檔名匯出與多頁生成進度、透明印章 PNG 單獨下載，以及多頁 PDF「套用至全部頁面」。
- `2026-12-25`｜v003 R2 規範與 UI 打磨｜導入共用 Design Tokens（`--bg`/`--surface`/`--ink`/`--accent`/`--line`/`--radius`/`--tap-min: 44px`）、補齊 `og:*` 與 `prefers-reduced-motion`、將對比度拉升至 WCAG AA ≥ 4.5:1（`.release` 6.17、`.privacy-badge` 5.21、`#shareBtn` 5.91、`.sig-placeholder` 6.17）、觸控目標 ≥ 44px（小圖示／圓點用偽元素擴充點擊區）、全域錯誤逃生出口、`?`／`Esc`（兩段退出裁切）快捷鍵、1.8s 不擠版 Toast，並補 `.github/workflows/verify.yml` 與 `tools/smoke.mjs`。
- `2026-12-25`｜PDF 讀寫雙軌｜匯入用本機託管 `pdfjs-dist@3.11.174`（`sw.js` 離線快取）；匯出採零依賴純 JS PDF 1.4 產生器。

### 踩坑與解法（防重踩）
- `2026-12-25`｜行內 `background` 覆寫 `background-clip`｜`.color-dot` 原本寫行內 `style="background:#..."`，若改用 `padding` + `background-clip: content-box` 會被簡寫重設｜解法：保持 30px 圓點外觀並以 `::after { inset: -7px }` 擴充為 44×44 點擊區。
- `2026-12-25`｜`dialog[open]` 進場縮放導致瞬間量測高度 < 44px｜`scale(0.985)` 動畫期間 `44px` 會暫時渲染成 `43.3px`｜驗收無頭瀏覽器量測需等 180ms 進場動畫結束再斷言 `getBoundingClientRect().height`。
- `2026-12-25`｜`offline.html` 靜態正規限制｜變數避免命名 `src`、動態屬性用 `setAttribute`、避免 `location.reload` 與裸 `localStorage`，並用 `tools/verify.mjs` 守護。
- `2026-12-25`｜行動端頂列與匯出鈕｜`#language` 下限 `7.4rem`，手機頂列採 `flex-wrap`、舞台工具列提供精簡匯出鈕與 6 鈕底部 Dock（均 ≥ 44px），確保 `390×844` 多語系（含 `ar` RTL）零溢位。
- `2026-12-25`｜PDF 與匯出例外漏接｜先前 `downloadPdfBtn`、`prevPageBtn`/`nextPageBtn`、`openExportPreview`、`FileReader`/`img.onerror` 缺少 `catch` 提示｜v003 已補齊友善錯誤 Toast，避免靜默失敗或觸發未預期 Promise 拒絕。

## 📥 第四層：近期討論收件區（待壓縮）

（目前無）
