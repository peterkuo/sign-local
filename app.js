'use strict';

(() => {
  const OFFICIAL_URL = 'https://peterkuo.github.io/sign-local/';
  const MORE_APPS_URL = 'https://peterkuo.github.io/webApps/';
  const LANG_STORAGE_KEY = 'sign-local:lang';
  const TRAY_STORAGE_KEY = 'sign-local:saved-stamps';
  const TRAY_SCHEMA_VERSION = 1;
  const MAX_TRAY_ITEMS = 6;
  const DEFAULT_ASPECT = 210 / 297;

  // ==================== Global Error Escape Hatch ====================
  let errorEscapeEl = null;
  function getErrorCopy() {
    const lang = (document.documentElement.lang || navigator.language || 'en').toLowerCase();
    if (lang.startsWith('zh-tw') || lang.startsWith('zh-hant')) {
      return {
        msg: '發生未預期的畫面錯誤，你的文件不會上傳。可重新載入或重設暫存設定後再試。',
        reset: '重設設定',
        reload: '重新載入',
        close: '關閉'
      };
    }
    if (lang.startsWith('zh')) {
      return {
        msg: '发生未预期的页面错误，你的文档不会上传。可重新加载或重置本地设置后重试。',
        reset: '重置设置',
        reload: '重新加载',
        close: '关闭'
      };
    }
    return {
      msg: 'An unexpected error occurred. Your document stays on this device. Reload or reset saved settings to recover.',
      reset: 'Reset settings',
      reload: 'Reload',
      close: 'Dismiss'
    };
  }

  function showErrorEscape() {
    if (errorEscapeEl && document.body?.contains(errorEscapeEl)) return;
    if (!document.body) return;
    const copy = getErrorCopy();
    const box = document.createElement('div');
    box.id = 'errorEscapeBanner';
    box.className = 'error-escape';
    box.setAttribute('role', 'alert');

    const text = document.createElement('p');
    text.className = 'error-escape-text';
    text.textContent = copy.msg;
    box.appendChild(text);

    const actions = document.createElement('div');
    actions.className = 'error-escape-actions';

    const reloadBtn = document.createElement('button');
    reloadBtn.type = 'button';
    reloadBtn.className = 'btn btn-primary btn-sm';
    reloadBtn.textContent = copy.reload;
    reloadBtn.addEventListener('click', () => {
      try { window.history.go(0); } catch { box.remove(); errorEscapeEl = null; }
    });

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn btn-red-soft btn-sm';
    resetBtn.textContent = copy.reset;
    resetBtn.addEventListener('click', () => {
      try { localStorage.removeItem(TRAY_STORAGE_KEY); } catch { /* ignore */ }
      try { localStorage.removeItem(LANG_STORAGE_KEY); } catch { /* ignore */ }
      try { window.history.go(0); } catch { box.remove(); errorEscapeEl = null; }
    });

    const dismissBtn = document.createElement('button');
    dismissBtn.type = 'button';
    dismissBtn.className = 'btn btn-ghost btn-sm';
    dismissBtn.textContent = copy.close;
    dismissBtn.addEventListener('click', () => {
      box.remove();
      errorEscapeEl = null;
    });

    actions.appendChild(reloadBtn);
    actions.appendChild(resetBtn);
    actions.appendChild(dismissBtn);
    box.appendChild(actions);
    document.body.appendChild(box);
    errorEscapeEl = box;
  }

  window.addEventListener('error', () => {
    showErrorEscape();
  });
  window.addEventListener('unhandledrejection', () => {
    showErrorEscape();
  });

  // ==================== State ====================
  let currentLang = 'en';
  let docMode = 'demo'; // 'demo' | 'image' | 'pdf'
  let docFileNameCustom = '';
  let pdfHandle = null;
  let totalPages = 1;
  let currentPage = 1;
  let pageAspect = DEFAULT_ASPECT;
  let pageAspects = { 1: DEFAULT_ASPECT };
  let itemsByPage = { 1: [] }; // { [pageNum]: Array<OverlayItem> }
  let customDocImg = null;
  let selectedItemId = null;
  let nextItemId = 1;
  let savedTray = loadTray();
  let undoStack = [];
  const MAX_UNDO = 30;
  let lastExportPdfUrl = null;
  let lastExportPngUrl = null;
  let editingTextItemId = null;
  let textNoteColor = '#111827';
  const measureCanvas = document.createElement('canvas');
  const measureCtx = measureCanvas.getContext('2d');
  const TEXT_FONT_FAMILY = '"Noto Serif TC", "Songti TC", "PMingLiU", Georgia, serif';

  function textWidthRatio(text) {
    measureCtx.font = '700 64px ' + TEXT_FONT_FAMILY;
    return Math.max(0.7, measureCtx.measureText(text).width / 64);
  }

  function computeTextAspect(text) {
    if (text === '✓') return 1;
    return Math.max(1.2, Math.min(18, (textWidthRatio(text) + 0.35) / 1.25));
  }

  // Exposed for site.js update guard
  window.hasActiveWork = () => {
    if (docMode !== 'demo') return true;
    return Object.values(itemsByPage).some(list => list.length > 0);
  };

  // ==================== DOM References ====================
  const docCanvas = document.getElementById('docCanvas');
  const docCtx = docCanvas.getContext('2d');
  const overlayLayer = document.getElementById('overlayLayer');
  const paperShell = document.getElementById('paperShell');
  const placedCountEl = document.getElementById('placedCount');
  const docFileNameEl = document.getElementById('docFileName');
  const pageNavEl = document.getElementById('pageNav');
  const pageIndicatorEl = document.getElementById('pageIndicator');
  const prevPageBtn = document.getElementById('prevPageBtn');
  const nextPageBtn = document.getElementById('nextPageBtn');
  const applyAllPagesBtn = document.getElementById('applyAllPagesBtn');
  const stampCompareEl = document.getElementById('stampCompare');
  const trayListEl = document.getElementById('trayList');
  const mTrayListEl = document.getElementById('mTrayList');
  const trayCountEl = document.getElementById('trayCount');
  const languageSelect = document.getElementById('language');
  const helpDialog = document.getElementById('helpDialog');
  const versionEl = document.getElementById('version');
  const toastEl = document.getElementById('toast');
  const toastTextEl = document.getElementById('toastText');
  const toastUndoBtn = document.getElementById('toastUndoBtn');
  const moreAppsLink = document.getElementById('moreApps');
  const shareStatusEl = document.getElementById('shareStatus');

  const t = (key, vars) => {
    const dict = messages[currentLang] || messages.en;
    let str = dict[key] ?? messages.en[key] ?? key;
    if (vars) {
      for (const [k, v] of Object.entries(vars)) str = str.replaceAll('{' + k + '}', String(v));
    }
    return str;
  };

  // ==================== Toast with optional Undo (R098 Top Layer) ====================
  let toastTimer = null;
  function hideToastNow() {
    toastEl.classList.remove('show');
    toastUndoBtn.hidden = true;
    try {
      if (toastEl.hidePopover && toastEl.matches(':popover-open')) toastEl.hidePopover();
    } catch { /* ignore */ }
  }
  function showToast(msg, undoAction, durationMs) {
    toastTextEl.textContent = msg;
    if (undoAction) {
      toastUndoBtn.hidden = false;
      toastUndoBtn.textContent = t('undoClearBtn');
      toastUndoBtn.onclick = () => {
        undoAction();
        hideToastNow();
      };
    } else {
      toastUndoBtn.hidden = true;
      toastUndoBtn.onclick = null;
    }
    try {
      if (toastEl.showPopover && !toastEl.matches(':popover-open')) toastEl.showPopover();
    } catch { /* ignore */ }
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    const delay = typeof durationMs === 'number' ? durationMs : (undoAction ? 5000 : 1800);
    toastTimer = setTimeout(hideToastNow, delay);
  }

  // ==================== Storage Helpers (history.mjs compatible) ====================
  function readStored(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function writeStored(key, value) {
    try { localStorage.setItem(key, value); return true; } catch { return false; }
  }
  function removeStored(key) {
    try { localStorage.removeItem(key); } catch { /* ignore */ }
  }

  function sanitizeTrayItems(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(item =>
      item && typeof item.dataUrl === 'string' && item.dataUrl.startsWith('data:image/') &&
      typeof item.aspect === 'number' && Number.isFinite(item.aspect) && item.aspect > 0
    ).slice(0, MAX_TRAY_ITEMS);
  }

  function loadTray() {
    try {
      const raw = readStored(TRAY_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return sanitizeTrayItems(parsed);
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.items)) {
        return sanitizeTrayItems(parsed.items);
      }
      return [];
    } catch {
      return [];
    }
  }

  function persistTray() {
    writeStored(TRAY_STORAGE_KEY, JSON.stringify({
      schemaVersion: TRAY_SCHEMA_VERSION,
      items: savedTray
    }));
  }

  // ==================== Language & Metadata ====================
  function populateLanguageMenu() {
    languageSelect.replaceChildren();
    const autoOpt = document.createElement('option');
    autoOpt.value = 'auto';
    autoOpt.textContent = t('auto');
    languageSelect.appendChild(autoOpt);
    for (const [code, dict] of Object.entries(messages)) {
      const opt = document.createElement('option');
      opt.value = code;
      opt.textContent = dict.name;
      languageSelect.appendChild(opt);
    }
  }

  function resolveInitialLanguage() {
    const params = new URLSearchParams(location.search);
    const paramLang = matchLanguage(params.get('lang'));
    if (paramLang) return { lang: paramLang, mode: paramLang };
    const saved = readStored(LANG_STORAGE_KEY);
    if (saved && Object.hasOwn(messages, saved)) return { lang: saved, mode: saved };
    return { lang: detectLanguage(navigator.languages, navigator.language), mode: 'auto' };
  }

  function applyLanguage(lang, selectValue) {
    currentLang = Object.hasOwn(messages, lang) ? lang : 'en';
    document.documentElement.lang = currentLang;
    document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
    document.title = t('pageTitle');

    const appTitle = t('appName');
    const appleMeta = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    const appMeta = document.querySelector('meta[name="application-name"]');
    if (appleMeta) appleMeta.setAttribute('content', appTitle);
    if (appMeta) appMeta.setAttribute('content', appTitle);

    populateLanguageMenu();
    languageSelect.value = selectValue ?? (readStored(LANG_STORAGE_KEY) || 'auto');

    document.querySelectorAll('[data-text]').forEach(el => {
      const key = el.getAttribute('data-text');
      if (key) el.textContent = t(key);
    });
    document.querySelectorAll('[data-html]').forEach(el => {
      const key = el.getAttribute('data-html');
      if (key) el.innerHTML = t(key);
    });
    document.querySelectorAll('[data-placeholder]').forEach(el => {
      const key = el.getAttribute('data-placeholder');
      if (key) el.setAttribute('placeholder', t(key));
    });

    // Accessible labels
    languageSelect.setAttribute('aria-label', t('language'));
    document.getElementById('help').setAttribute('aria-label', t('help'));
    document.getElementById('close').setAttribute('aria-label', t('close'));
    document.getElementById('privacyBtn').setAttribute('aria-label', t('privacyAria'));
    document.getElementById('thresholdSlider').setAttribute('aria-label', t('thresholdLabel'));
    document.getElementById('puritySlider').setAttribute('aria-label', t('purityLabel'));
    document.querySelectorAll('.modal-close').forEach(btn => btn.setAttribute('aria-label', t('close')));
    moreAppsLink.setAttribute('aria-label', t('moreAppsAria'));
    const textHeading = document.getElementById('textModalHeading');
    const textInsertBtn = document.getElementById('textInsertBtn');
    if (textHeading && textInsertBtn) {
      textHeading.textContent = t(editingTextItemId ? 'textEditModalTitle' : 'textModalTitle');
      textInsertBtn.textContent = t(editingTextItemId ? 'textUpdateBtn' : 'textInsertBtn');
    }

    if (docMode === 'demo') {
      docFileNameEl.textContent = t('defaultFileName');
      renderDefaultContract();
    } else {
      docFileNameEl.textContent = docFileNameCustom;
    }
    updateExportNotes();
    renderTray();
    renderOverlayItems();
  }

  languageSelect.addEventListener('change', () => {
    const val = languageSelect.value;
    if (val === 'auto') {
      removeStored(LANG_STORAGE_KEY);
      applyLanguage(detectLanguage(navigator.languages, navigator.language), 'auto');
    } else if (Object.hasOwn(messages, val)) {
      writeStored(LANG_STORAGE_KEY, val);
      applyLanguage(val, val);
    }
  });

  // ==================== Realistic A4 Contract Renderer ====================
  function renderDefaultContract() {
    setPaperAspect(DEFAULT_ASPECT);
    docCanvas.width = 1240;
    docCanvas.height = 1754;
    const W = docCanvas.width;
    const H = docCanvas.height;
    const ctx = docCtx;
    const isZhTW = currentLang === 'zh-TW';
    const isZhCN = currentLang === 'zh-CN';
    const pickLang = (en, tw, cn) => (isZhTW ? tw : isZhCN ? cn : en);

    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#111827';
    ctx.fillRect(88, 76, W - 176, 5);

    ctx.fillStyle = '#111827';
    ctx.font = (isZhTW || isZhCN) ? '700 40px "Noto Serif TC", Georgia, serif' : '700 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      pickLang('INDEPENDENT SERVICE AGREEMENT & INVOICE', '勞務報酬單暨專案合作合約書', '劳务报酬单暨项目合作合同书'),
      W / 2,
      152
    );

    ctx.fillStyle = '#6B7280';
    ctx.font = '500 18px -apple-system, BlinkMacSystemFont, "Noto Sans TC", sans-serif';
    ctx.fillText(
      pickLang('Contract No.: SL-2026-0418  |  Page 1 of 1', '合約編號：SL-2026-0418　｜　第 1 頁（共 1 頁）', '合同编号：SL-2026-0418　｜　第 1 页（共 1 页）'),
      W / 2,
      192
    );

    const left = 88;
    const contentW = W - 176;
    let y = 236;

    ctx.strokeStyle = '#D1D5DB';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(left, y, contentW, 176);
    ctx.beginPath();
    ctx.moveTo(left + contentW / 2, y);
    ctx.lineTo(left + contentW / 2, y + 176);
    ctx.stroke();

    ctx.fillStyle = '#F9FAFB';
    ctx.fillRect(left + 1, y + 1, contentW - 2, 42);
    ctx.beginPath();
    ctx.moveTo(left, y + 43);
    ctx.lineTo(left + contentW, y + 43);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#111827';
    ctx.font = '700 20px -apple-system, "Noto Sans TC", sans-serif';
    ctx.fillText(pickLang('Party A (Client)', '甲方（委任單位）', '甲方（委托单位）'), left + 22, y + 29);
    ctx.fillText(pickLang('Party B (Contractor)', '乙方（受任人 / 領款人）', '乙方（受托人 / 收款人）'), left + contentW / 2 + 22, y + 29);

    ctx.font = '500 19px -apple-system, "Noto Sans TC", sans-serif';
    ctx.fillStyle = '#374151';
    const partyALines = isZhTW
      ? ['公司名稱：星辰數位創意有限公司', '統一編號：90482715', '聯絡地址：台北市信義區松仁路 89 號 12 樓']
      : isZhCN
        ? ['公司名称：星辰数字创意有限公司', '统一编号：90482715', '联系地址：上海市静安区南京西路 89 号 12 楼']
        : ['Company: Starlight Digital Studio Ltd.', 'Tax ID: 90482715', 'Address: 12F, No. 89, Songren Rd., Taipei'];
    const partyBLines = isZhTW
      ? ['姓　　名：林語晨（獨立設計顧問）', '身分字號：A2284****9', '專案期間：2026/04/01 — 2026/04/30']
      : isZhCN
        ? ['姓　　名：林语晨（独立设计顾问）', '证件号码：A2284****9', '项目期间：2026/04/01 — 2026/04/30']
        : ['Name: Yu-Chen Lin (Design Consultant)', 'ID No.: A2284****9', 'Period: Apr 01, 2026 — Apr 30, 2026'];
    partyALines.forEach((line, idx) => ctx.fillText(line, left + 22, y + 80 + idx * 34));
    partyBLines.forEach((line, idx) => ctx.fillText(line, left + contentW / 2 + 22, y + 80 + idx * 34));

    y = 454;
    ctx.fillStyle = '#111827';
    ctx.font = '700 22px -apple-system, "Noto Sans TC", sans-serif';
    ctx.fillText(pickLang('1. Deliverables & Compensation Breakdown', '一、專案交付項目與報酬明細', '一、项目交付内容与报酬明细'), left, y);

    y += 22;
    const rowH = 54;
    const colWidths = [90, 560, 170, contentW - 820];
    const headers = isZhTW
      ? ['項次', '工作內容說明', '規格 / 數量', '金額 (NTD)']
      : isZhCN
        ? ['项次', '工作内容说明', '规格 / 数量', '金额 (NTD)']
        : ['#', 'Description of Services', 'Qty / Unit', 'Amount (NTD)'];
    const rows = isZhTW
      ? [
          ['01', 'Web App 互動式原型設計 (桌面與手機版)', '1 式', 'NT$ 38,000'],
          ['02', 'UI/UX 設計系統規範與元件定義', '1 份', 'NT$ 22,000'],
          ['—', '依法代扣所得稅 (10%，給付總額達起扣點)', '10%', '- NT$ 6,000']
        ]
      : isZhCN
        ? [
            ['01', 'Web App 交互原型设计 (桌面与手机版)', '1 项', 'NT$ 38,000'],
            ['02', 'UI/UX 设计系统规范与组件定义', '1 份', 'NT$ 22,000'],
            ['—', '依法代扣所得税 (10%)', '10%', '- NT$ 6,000']
          ]
        : [
            ['01', 'Interactive Web App Prototype (Desktop & Mobile)', '1 Lot', 'NT$ 38,000'],
            ['02', 'UI/UX Design System Spec & Components', '1 Doc', 'NT$ 22,000'],
            ['—', 'Statutory Withholding Tax (10%)', '10%', '- NT$ 6,000']
          ];

    ctx.fillStyle = '#111827';
    ctx.fillRect(left, y, contentW, rowH);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 18px -apple-system, "Noto Sans TC", sans-serif';
    let cx = left;
    headers.forEach((h, i) => {
      ctx.textAlign = i === 3 ? 'right' : (i === 0 ? 'center' : 'left');
      const tx = i === 3 ? cx + colWidths[i] - 20 : (i === 0 ? cx + colWidths[i] / 2 : cx + 18);
      ctx.fillText(h, tx, y + 34);
      cx += colWidths[i];
    });

    y += rowH;
    rows.forEach((r, rIdx) => {
      ctx.fillStyle = rIdx % 2 === 1 ? '#F9FAFB' : '#FFFFFF';
      ctx.fillRect(left, y, contentW, rowH);
      ctx.strokeStyle = '#E5E7EB';
      ctx.strokeRect(left, y, contentW, rowH);
      cx = left;
      r.forEach((cell, i) => {
        ctx.fillStyle = rIdx === 2 && i === 3 ? '#DC2626' : '#1F2937';
        ctx.font = i === 3 ? '600 18px -apple-system, monospace' : '400 18px -apple-system, "Noto Sans TC", sans-serif';
        ctx.textAlign = i === 3 ? 'right' : (i === 0 ? 'center' : 'left');
        const tx = i === 3 ? cx + colWidths[i] - 20 : (i === 0 ? cx + colWidths[i] / 2 : cx + 18);
        ctx.fillText(cell, tx, y + 34);
        cx += colWidths[i];
      });
      y += rowH;
    });

    ctx.fillStyle = '#F3F4F6';
    ctx.fillRect(left, y, contentW, 60);
    ctx.strokeStyle = '#D1D5DB';
    ctx.strokeRect(left, y, contentW, 60);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#111827';
    ctx.font = '700 20px -apple-system, "Noto Sans TC", sans-serif';
    ctx.fillText(pickLang('Net Payable Total (NTD Fifty-Four Thousand Only)', '實付淨額合計（新臺幣伍萬肆仟元整）', '实付净额合计（新台币伍万肆仟元整）'), left + 22, y + 38);
    ctx.textAlign = 'right';
    ctx.font = '800 24px -apple-system, monospace';
    ctx.fillText('NT$ 54,000', left + contentW - 20, y + 39);

    y += 108;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#111827';
    ctx.font = '700 22px -apple-system, "Noto Sans TC", sans-serif';
    ctx.fillText(pickLang('2. Intellectual Property & Confidentiality', '二、智慧財產權與保密約定', '二、知识产权与保密约定'), left, y);

    ctx.fillStyle = '#4B5563';
    ctx.font = '400 18px -apple-system, "Noto Sans TC", sans-serif';
    const clauses = isZhTW
      ? [
          '1. 乙方依本合約完成之交付成果，於甲方依約付清全額報酬後，其著作財產權歸甲方所有。',
          '2. 雙方對於因履行本合約所知悉之他方商業機密與技術資料，均負有嚴格保密義務。',
          '3. 本文件經雙方簽章確認後即具同等法律效力，電子簽署影本與正本具相同效力。'
        ]
      : isZhCN
        ? [
            '1. 乙方依本合同完成之交付成果，于甲方依约付清全额报酬后，其著作财产权归甲方所有。',
            '2. 双方对于因履行本合同所知悉之他方商业机密与技术资料，均负有严格保密义务。',
            '3. 本文件经双方签章确认后即具同等法律效力，电子签署影本与正本具相同效力。'
          ]
        : [
            '1. Upon full payment by Party A, all intellectual property rights of the deliverables transfer to Party A.',
            '2. Both parties agree to keep all proprietary project materials strictly confidential.',
            '3. Electronic signatures and transparent digital stamps affixed hereto carry full binding effect.'
          ];
    clauses.forEach((c, idx) => ctx.fillText(c, left, y + 40 + idx * 36));

    y += 172;
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(left, y - 22, 26, 26);
    ctx.fillStyle = '#111827';
    ctx.font = '600 19px -apple-system, "Noto Sans TC", sans-serif';
    ctx.fillText(
      pickLang(
        'I have read and agree to the compensation breakdown and confidentiality terms. (Check box ✓)',
        '本人已詳閱並同意上述勞務報酬明細、扣繳規定及保密條款。（請於左側方框打勾 ✓）',
        '本人已详阅并同意上述劳务报酬明细、代扣规定及保密条款。（请于左侧方框打勾 ✓）'
      ),
      left + 40,
      y - 2
    );

    y += 58;
    const sigBoxH = 340;
    const halfW = contentW / 2;

    ctx.save();
    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 1;
    for (let gx = left + 28; gx < left + halfW - 10; gx += 28) {
      ctx.beginPath();
      ctx.moveTo(gx, y + 46);
      ctx.lineTo(gx, y + sigBoxH - 68);
      ctx.stroke();
    }
    for (let gy = y + 74; gy < y + sigBoxH - 68; gy += 28) {
      ctx.beginPath();
      ctx.moveTo(left + 1, gy);
      ctx.lineTo(left + halfW - 1, gy);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = '#9CA3AF';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(left, y, contentW, sigBoxH);
    ctx.beginPath();
    ctx.moveTo(left + halfW, y);
    ctx.lineTo(left + halfW, y + sigBoxH);
    ctx.stroke();

    ctx.fillStyle = '#F3F4F6';
    ctx.fillRect(left + 1, y + 1, contentW - 2, 44);
    ctx.beginPath();
    ctx.moveTo(left, y + 45);
    ctx.lineTo(left + contentW, y + 45);
    ctx.stroke();

    ctx.fillStyle = '#111827';
    ctx.font = '700 19px -apple-system, "Noto Sans TC", sans-serif';
    ctx.fillText(pickLang('Party A Company Seal (Grid Test)', '甲方公司章（可測試透明紅章壓格線）', '甲方公司章（可测试透明红章压格线）'), left + 18, y + 30);
    ctx.fillText(pickLang('Party B Signature', '乙方親筆簽名', '乙方亲笔签名'), left + halfW + 18, y + 30);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '600 18px -apple-system, "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(pickLang('(Affix Transparent Company Seal)', '（公司印鑑蓋章處）', '（公司印鉴盖章处）'), left + halfW / 2, y + 166);
    ctx.fillText(pickLang('(Affix Handwritten Signature)', '（乙方手寫簽名處）', '（乙方手写签名处）'), left + halfW + halfW / 2, y + 166);

    const dateRowY = y + sigBoxH - 66;
    ctx.strokeStyle = '#D1D5DB';
    ctx.beginPath();
    ctx.moveTo(left, dateRowY);
    ctx.lineTo(left + contentW, dateRowY);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#4B5563';
    ctx.font = '600 18px -apple-system, "Noto Sans TC", sans-serif';
    ctx.fillText(pickLang('Date Signed:', '簽署日期：', '签署日期：'), left + 18, dateRowY + 40);
    ctx.fillText(pickLang('Date Signed:', '簽署日期：', '签署日期：'), left + halfW + 18, dateRowY + 40);

    ctx.fillStyle = '#9CA3AF';
    ctx.font = '400 15px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      pickLang(
        'SignLocal Local-First Signing Demo · Zero Cloud Upload · Privacy Guaranteed',
        'SignLocal 本機離線簽署範例文件・零雲端上傳・保障合約機密',
        'SignLocal 本地离线签署示例文件・零云端上传・保障合同机密'
      ),
      W / 2,
      H - 52
    );

    ctx.restore();
  }

  function setPaperAspect(aspect) {
    pageAspect = Math.max(0.45, Math.min(2.2, aspect || DEFAULT_ASPECT));
    pageAspects[currentPage] = pageAspect;
    paperShell.style.aspectRatio = String(pageAspect);
  }

  function currentItems() {
    if (!itemsByPage[currentPage]) itemsByPage[currentPage] = [];
    return itemsByPage[currentPage];
  }

  // ==================== Overlay Item Management & Undo ====================
  function cloneAllPages() {
    const snap = {};
    for (const [pg, list] of Object.entries(itemsByPage)) {
      snap[pg] = list.map(it => ({ ...it }));
    }
    return snap;
  }

  function pushUndoSnapshot(preSnapshot) {
    undoStack.push(preSnapshot || cloneAllPages());
    if (undoStack.length > MAX_UNDO) undoStack.shift();
  }

  function undoCanvasAction() {
    if (!undoStack.length) return false;
    itemsByPage = undoStack.pop();
    if (selectedItemId && !currentItems().some(it => it.id === selectedItemId)) {
      selectedItemId = null;
    }
    renderOverlayItems();
    syncApplyAllBtn();
    showToast(t('toastUndone'));
    return true;
  }

  function syncApplyAllBtn() {
    if (!applyAllPagesBtn) return;
    applyAllPagesBtn.disabled = !selectedItemId || docMode !== 'pdf' || totalPages <= 1;
  }

  function resolveSmartPosition(xPct, yPct, wPct) {
    let x = docMode === 'demo' ? xPct : Math.max(8, Math.min(72, 50 - wPct / 2));
    let y = docMode === 'demo' ? yPct : 42;
    const list = currentItems();
    let tries = 0;
    while (tries < 12 && list.some(it => Math.abs(it.xPct - x) < 2.2 && Math.abs(it.yPct - y) < 2.2)) {
      x = Math.min(78, x + 2.5);
      y = Math.min(84, y + 2.5);
      tries++;
    }
    return { x, y };
  }

  function createItem({ type, src, text, color, xPct, yPct, wPct, aspect }) {
    pushUndoSnapshot();
    const pos = resolveSmartPosition(xPct, yPct, wPct);
    const id = 'item-' + (nextItemId++);
    const item = {
      id,
      type,
      src: src || null,
      text: text || '',
      color: color || '#111827',
      xPct: pos.x,
      yPct: pos.y,
      wPct,
      aspect: aspect || 1
    };
    currentItems().push(item);
    renderOverlayItems();
    selectItem(id);
    return item;
  }

  function selectItem(id) {
    selectedItemId = id;
    overlayLayer.querySelectorAll('.doc-item').forEach(el => {
      el.classList.toggle('selected', el.dataset.id === id);
    });
    syncApplyAllBtn();
  }

  function deleteItem(id) {
    if (!currentItems().some(it => it.id === id)) return;
    pushUndoSnapshot();
    itemsByPage[currentPage] = currentItems().filter(it => it.id !== id);
    if (selectedItemId === id) selectedItemId = null;
    renderOverlayItems();
    syncApplyAllBtn();
    showToast(t('toastItemDeleted'), () => undoCanvasAction());
  }

  function renderOverlayItems() {
    overlayLayer.replaceChildren();
    const list = currentItems();
    const shellRect = paperShell.getBoundingClientRect();

    list.forEach(item => {
      const el = document.createElement('div');
      el.className = 'doc-item' + (item.id === selectedItemId ? ' selected' : '');
      el.dataset.id = item.id;

      const hPct = (item.wPct * pageAspect) / item.aspect;
      el.style.left = item.xPct + '%';
      el.style.top = item.yPct + '%';
      el.style.width = item.wPct + '%';
      el.style.height = hPct + '%';

      if (item.type === 'image') {
        const img = document.createElement('img');
        img.setAttribute('src', item.src);
        img.setAttribute('alt', 'Stamp');
        el.appendChild(img);
      } else {
        const span = document.createElement('div');
        span.className = 'doc-item-text';
        span.textContent = item.text;
        span.style.color = item.color;
        const pxW = (item.wPct / 100) * (shellRect.width || 760);
        const fontSize = item.text === '✓'
          ? Math.max(12, pxW * 0.85)
          : Math.max(10, pxW / (textWidthRatio(item.text) + 0.35));
        span.style.fontSize = fontSize + 'px';
        el.appendChild(span);

        if (item.text !== '✓') {
          const editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.className = 'item-handle-edit';
          editBtn.textContent = '✎';
          editBtn.setAttribute('aria-label', t('editTextAria'));
          editBtn.addEventListener('pointerdown', e => e.stopPropagation());
          editBtn.addEventListener('click', e => {
            e.stopPropagation();
            openTextModal(item);
          });
          el.appendChild(editBtn);

          el.addEventListener('dblclick', e => {
            e.stopPropagation();
            openTextModal(item);
          });
        }
      }

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'item-handle-del';
      delBtn.textContent = '×';
      delBtn.setAttribute('aria-label', t('close'));
      delBtn.addEventListener('pointerdown', e => e.stopPropagation());
      delBtn.addEventListener('click', e => {
        e.stopPropagation();
        deleteItem(item.id);
      });
      el.appendChild(delBtn);

      const resizeHandle = document.createElement('div');
      resizeHandle.className = 'item-handle-resize';
      resizeHandle.addEventListener('pointerdown', e => startResize(e, item, el));
      el.appendChild(resizeHandle);

      el.addEventListener('pointerdown', e => startDrag(e, item, el));
      overlayLayer.appendChild(el);
    });

    placedCountEl.textContent = String(list.length);
  }

  function startDrag(e, item, el) {
    if (e.target.classList.contains('item-handle-del') || e.target.classList.contains('item-handle-edit') || e.target.classList.contains('item-handle-resize')) return;
    e.preventDefault();
    e.stopPropagation();
    selectItem(item.id);
    el.classList.add('dragging');
    try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }

    const rect = paperShell.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origXPct = item.xPct;
    const origYPct = item.yPct;
    const preSnap = cloneAllPages();

    function onMove(ev) {
      const dxPct = ((ev.clientX - startX) / rect.width) * 100;
      const dyPct = ((ev.clientY - startY) / rect.height) * 100;
      item.xPct = Math.max(-5, Math.min(95, origXPct + dxPct));
      item.yPct = Math.max(-5, Math.min(96, origYPct + dyPct));
      el.style.left = item.xPct + '%';
      el.style.top = item.yPct + '%';
    }

    function onUp() {
      el.classList.remove('dragging');
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      if (Math.abs(item.xPct - origXPct) > 0.2 || Math.abs(item.yPct - origYPct) > 0.2) {
        pushUndoSnapshot(preSnap);
      }
    }

    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
  }

  function startResize(e, item, el) {
    e.preventDefault();
    e.stopPropagation();
    selectItem(item.id);
    const handle = e.currentTarget;
    try { handle.setPointerCapture(e.pointerId); } catch { /* ignore */ }

    const rect = paperShell.getBoundingClientRect();
    const startX = e.clientX;
    const origWPct = item.wPct;
    const preSnap = cloneAllPages();

    function onMove(ev) {
      const dxPct = ((ev.clientX - startX) / rect.width) * 100;
      item.wPct = Math.max(4, Math.min(68, origWPct + dxPct));
      const hPct = (item.wPct * pageAspect) / item.aspect;
      el.style.width = item.wPct + '%';
      el.style.height = hPct + '%';
      if (item.type === 'text') {
        const span = el.querySelector('.doc-item-text');
        const pxW = (item.wPct / 100) * rect.width;
        const fontSize = item.text === '✓'
          ? Math.max(12, pxW * 0.85)
          : Math.max(10, pxW / (textWidthRatio(item.text) + 0.35));
        if (span) span.style.fontSize = fontSize + 'px';
      }
    }

    function onUp() {
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onUp);
      handle.removeEventListener('pointercancel', onUp);
      if (Math.abs(item.wPct - origWPct) > 0.2) {
        pushUndoSnapshot(preSnap);
      }
    }

    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onUp);
    handle.addEventListener('pointercancel', onUp);
  }

  paperShell.addEventListener('pointerdown', e => {
    if (e.target === paperShell || e.target === overlayLayer) selectItem(null);
  });

  window.addEventListener('keydown', e => {
    const active = document.activeElement;
    const isTyping = /^(INPUT|TEXTAREA|SELECT)$/.test(active?.tagName || '') || Boolean(active?.isContentEditable);

    if (e.key === 'Escape') {
      const openModals = document.querySelectorAll('.modal-backdrop.open');
      if (openModals.length > 0) {
        const topModal = openModals[openModals.length - 1];
        e.preventDefault();
        if (topModal.id === 'stampModal' && cropActive) {
          setCropMode(false);
          return;
        }
        closeModal(topModal.id);
      }
      return;
    }

    if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey && !isTyping) {
      if (!document.querySelector('.modal-backdrop.open') && !helpDialog.open) {
        e.preventDefault();
        shareStatusEl.textContent = '';
        helpDialog.showModal();
      }
      return;
    }

    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z' && !isTyping) {
      if (!document.querySelector('.modal-backdrop.open') && !helpDialog.open) {
        if (undoCanvasAction()) e.preventDefault();
      }
      return;
    }

    if (!selectedItemId) return;
    if (document.querySelector('.modal-backdrop.open') || helpDialog.open) return;
    if (isTyping) return;
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      deleteItem(selectedItemId);
      return;
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      const target = currentItems().find(it => it.id === selectedItemId);
      if (!target) return;
      e.preventDefault();
      pushUndoSnapshot();
      const step = e.shiftKey ? 2 : 0.5;
      if (e.key === 'ArrowUp') target.yPct = Math.max(-5, target.yPct - step);
      if (e.key === 'ArrowDown') target.yPct = Math.min(96, target.yPct + step);
      if (e.key === 'ArrowLeft') target.xPct = Math.max(-5, target.xPct - step);
      if (e.key === 'ArrowRight') target.xPct = Math.min(95, target.xPct + step);
      renderOverlayItems();
    }
  });

  window.addEventListener('resize', () => {
    if (currentItems().some(it => it.type === 'text')) renderOverlayItems();
  });

  // ==================== Saved Stamps Tray ====================
  function addToTray(dataUrl, aspect, kind) {
    const existingIdx = savedTray.findIndex(item => item.dataUrl === dataUrl);
    if (existingIdx !== -1) {
      const [existing] = savedTray.splice(existingIdx, 1);
      savedTray.unshift(existing);
    } else {
      savedTray.unshift({ id: Date.now() + '-' + Math.random().toString(36).slice(2, 6), dataUrl, aspect, kind });
      if (savedTray.length > MAX_TRAY_ITEMS) savedTray.pop();
    }
    persistTray();
    renderTray();
  }

  function fillTrayContainer(container, closeOnPick) {
    container.replaceChildren();
    if (savedTray.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'tray-empty';
      empty.textContent = t('trayEmpty');
      container.appendChild(empty);
      return;
    }
    savedTray.forEach(entry => {
      const box = document.createElement('div');
      box.className = 'tray-item';
      const img = document.createElement('img');
      img.setAttribute('src', entry.dataUrl);
      img.setAttribute('alt', entry.kind === 'stamp' ? 'Stamp' : 'Signature');
      box.appendChild(img);

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'tray-del';
      del.textContent = '×';
      del.setAttribute('aria-label', t('close'));
      del.addEventListener('click', e => {
        e.stopPropagation();
        savedTray = savedTray.filter(item => item.id !== entry.id);
        persistTray();
        renderTray();
      });
      box.appendChild(del);

      box.addEventListener('click', () => {
        const isStamp = entry.kind === 'stamp';
        createItem({
          type: 'image',
          src: entry.dataUrl,
          xPct: isStamp ? 20 : 59,
          yPct: isStamp ? 61.8 : 64.5,
          wPct: isStamp ? 17 : 24,
          aspect: entry.aspect
        });
        if (closeOnPick) closeModal('trayModal');
      });

      container.appendChild(box);
    });
  }

  function renderTray() {
    trayCountEl.textContent = String(savedTray.length);
    fillTrayContainer(trayListEl, false);
    fillTrayContainer(mTrayListEl, true);
  }

  // ==================== Modal Controls ====================
  let lastFocusedBeforeModal = null;
  function openModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    lastFocusedBeforeModal = document.activeElement;
    modal.classList.add('open');
  }
  function closeModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.remove('open');
    if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === 'function' &&
        document.contains(lastFocusedBeforeModal) && !document.querySelector('.modal-backdrop.open')) {
      try { lastFocusedBeforeModal.focus({ preventScroll: true }); } catch { /* ignore */ }
      lastFocusedBeforeModal = null;
    }
  }
  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.addEventListener('click', () => closeModal(btn.getAttribute('data-close')));
  });
  document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
    backdrop.addEventListener('click', e => {
      if (e.target === backdrop) closeModal(backdrop.id);
    });
  });

  // ==================== Handwritten Signature Pad ====================
  const sigCanvas = document.getElementById('sigCanvas');
  const sigCtx = sigCanvas.getContext('2d');
  const sigPlaceholder = document.getElementById('sigPlaceholder');

  let sigColor = '#111827';
  let sigWidth = 3.6;
  let sigStrokes = [];
  let currentStroke = null;
  let sigDrawing = false;

  function resizeSigCanvas() {
    const wrap = sigCanvas.parentElement;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = wrap.clientWidth || 560;
    const h = wrap.clientHeight || 240;
    sigCanvas.width = w * dpr;
    sigCanvas.height = h * dpr;
    sigCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    redrawSig();
  }

  function redrawSig() {
    const w = sigCanvas.clientWidth || 560;
    const h = sigCanvas.clientHeight || 240;
    sigCtx.clearRect(0, 0, w, h);
    sigPlaceholder.style.display = sigStrokes.length === 0 ? 'flex' : 'none';

    sigStrokes.forEach(stroke => {
      if (!stroke.points.length) return;
      sigCtx.save();
      sigCtx.strokeStyle = stroke.color;
      sigCtx.fillStyle = stroke.color;
      sigCtx.lineCap = 'round';
      sigCtx.lineJoin = 'round';
      sigCtx.lineWidth = stroke.width;

      if (stroke.points.length === 1) {
        sigCtx.beginPath();
        sigCtx.arc(stroke.points[0].x, stroke.points[0].y, stroke.width / 2, 0, Math.PI * 2);
        sigCtx.fill();
      } else {
        sigCtx.beginPath();
        sigCtx.moveTo(stroke.points[0].x, stroke.points[0].y);
        for (let i = 1; i < stroke.points.length - 1; i++) {
          const midX = (stroke.points[i].x + stroke.points[i + 1].x) / 2;
          const midY = (stroke.points[i].y + stroke.points[i + 1].y) / 2;
          sigCtx.quadraticCurveTo(stroke.points[i].x, stroke.points[i].y, midX, midY);
        }
        const last = stroke.points[stroke.points.length - 1];
        sigCtx.lineTo(last.x, last.y);
        sigCtx.stroke();
      }
      sigCtx.restore();
    });
  }

  function getSigPoint(e) {
    const rect = sigCanvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  sigCanvas.addEventListener('pointerdown', e => {
    e.preventDefault();
    try { sigCanvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    sigDrawing = true;
    currentStroke = { color: sigColor, width: sigWidth, points: [getSigPoint(e)] };
    sigStrokes.push(currentStroke);
    redrawSig();
  });

  sigCanvas.addEventListener('pointermove', e => {
    if (!sigDrawing || !currentStroke) return;
    e.preventDefault();
    const pt = getSigPoint(e);
    const prev = currentStroke.points[currentStroke.points.length - 1];
    if (Math.hypot(pt.x - prev.x, pt.y - prev.y) > 1.5) {
      currentStroke.points.push(pt);
      redrawSig();
    }
  });

  function stopSigDraw() {
    sigDrawing = false;
    currentStroke = null;
  }
  sigCanvas.addEventListener('pointerup', stopSigDraw);
  sigCanvas.addEventListener('pointercancel', stopSigDraw);

  document.querySelectorAll('#sigModal .color-dot').forEach(dot => {
    dot.addEventListener('click', () => {
      document.querySelectorAll('#sigModal .color-dot').forEach(d => {
        const active = d === dot;
        d.classList.toggle('active', active);
        d.setAttribute('aria-pressed', String(active));
      });
      sigColor = dot.dataset.color;
    });
  });

  document.querySelectorAll('#sigWidthGroup .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#sigWidthGroup .seg-btn').forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      sigWidth = parseFloat(btn.dataset.width);
    });
  });

  document.getElementById('sigUndoBtn').addEventListener('click', () => {
    sigStrokes.pop();
    redrawSig();
  });
  document.getElementById('sigClearBtn').addEventListener('click', () => {
    sigStrokes = [];
    redrawSig();
  });

  document.getElementById('sigDemoBtn').addEventListener('click', () => {
    const w = sigCanvas.clientWidth || 560;
    const h = sigCanvas.clientHeight || 240;
    const cx = w * 0.5;
    const cy = h * 0.52;
    const s = Math.min(w / 520, 1);
    const makeStroke = (pts, widthMul = 1) => ({
      color: sigColor,
      width: sigWidth * widthMul,
      points: pts.map(([x, y]) => ({ x: cx + x * s, y: cy + y * s }))
    });
    sigStrokes = [
      makeStroke([[-140, -18], [-115, -22], [-95, -25]], 0.95),
      makeStroke([[-116, -48], [-118, -10], [-119, 32]], 1.05),
      makeStroke([[-117, -14], [-136, 8], [-148, 22]], 0.9),
      makeStroke([[-115, -8], [-98, 6]], 0.85),
      makeStroke([[-84, -22], [-56, -26], [-40, -28]], 0.95),
      makeStroke([[-62, -52], [-64, -6], [-64, 34]], 1.05),
      makeStroke([[-64, -12], [-86, 12], [-94, 20]], 0.9),
      makeStroke([[-62, -10], [-42, 12], [-28, 24]], 0.95),
      makeStroke([[-12, -32], [18, -36], [36, -34], [24, -10], [4, 2], [38, -2], [68, -12], [96, -26], [84, 8], [62, 24], [98, 16], [136, 4], [156, -8]], 1.0),
      makeStroke([[-120, 48], [-20, 42], [78, 36], [148, 28]], 0.75)
    ];
    redrawSig();
  });

  function trimCanvas(sourceCanvas) {
    const w = sourceCanvas.width;
    const h = sourceCanvas.height;
    const ctx = sourceCanvas.getContext('2d');
    const data = ctx.getImageData(0, 0, w, h).data;
    let minX = w, minY = h, maxX = 0, maxY = 0;
    let found = false;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] > 12) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          found = true;
        }
      }
    }
    if (!found) return null;

    const pad = 12;
    minX = Math.max(0, minX - pad);
    minY = Math.max(0, minY - pad);
    maxX = Math.min(w - 1, maxX + pad);
    maxY = Math.min(h - 1, maxY + pad);

    const tw = maxX - minX + 1;
    const th = maxY - minY + 1;
    const out = document.createElement('canvas');
    out.width = tw;
    out.height = th;
    out.getContext('2d').drawImage(sourceCanvas, minX, minY, tw, th, 0, 0, tw, th);
    return { dataUrl: out.toDataURL('image/png'), aspect: tw / th };
  }

  document.getElementById('sigInsertBtn').addEventListener('click', () => {
    if (sigStrokes.length === 0) {
      showToast(t('toastSigEmpty'));
      return;
    }
    const trimmed = trimCanvas(sigCanvas);
    if (!trimmed) {
      showToast(t('toastSigEmpty'));
      return;
    }
    addToTray(trimmed.dataUrl, trimmed.aspect, 'sig');
    createItem({
      type: 'image',
      src: trimmed.dataUrl,
      xPct: 59,
      yPct: 64.5,
      wPct: 24,
      aspect: trimmed.aspect
    });
    closeModal('sigModal');
    showToast(t('toastSigInserted'));
  });

  function openSigStudio() {
    openModal('sigModal');
    requestAnimationFrame(resizeSigCanvas);
  }

  // ==================== Photo-to-Transparent Red Stamp Studio ====================
  const stampSrcCanvas = document.getElementById('stampSrcCanvas');
  const stampSrcCtx = stampSrcCanvas.getContext('2d', { willReadFrequently: true });
  const stampOutCanvas = document.getElementById('stampOutCanvas');
  const stampOutCtx = stampOutCanvas.getContext('2d');
  const stampSrcFrame = document.getElementById('stampSrcFrame');
  const cropBar = document.getElementById('cropBar');
  const cropRectEl = document.getElementById('cropRect');
  const resetCropBtn = document.getElementById('resetCropBtn');
  const thresholdSlider = document.getElementById('thresholdSlider');
  const puritySlider = document.getElementById('puritySlider');
  const thresholdVal = document.getElementById('thresholdVal');
  const purityVal = document.getElementById('purityVal');
  const stampOutFrame = document.getElementById('stampOutFrame');

  const STAMP_PRESETS = {
    daylight: { threshold: 58, purity: 72, contrast: 1.0, warmShift: 0 },
    warm: { threshold: 46, purity: 86, contrast: 1.25, warmShift: 0.5 },
    contrast: { threshold: 64, purity: 90, contrast: 1.38, warmShift: 0.15 }
  };

  let stampMode = 'red';
  let stampVerifyGrid = false;
  let activePreset = 'daylight';
  let activeContrast = 1.0;
  let activeWarmShift = 0;
  const stampOrigCanvas = document.createElement('canvas');
  stampOrigCanvas.width = 420;
  stampOrigCanvas.height = 420;
  const stampOrigCtx = stampOrigCanvas.getContext('2d', { willReadFrequently: true });
  let stampViewRect = null; // null or { sx, sy, sw, sh } in stampOrigCanvas pixels
  let stampDrawBounds = { dx: 0, dy: 0, dw: 420, dh: 420 };
  let cropActive = false;
  let cropSel = null; // normalized { x, y, w, h } within stampSrcCanvas

  function updatePresetButtons() {
    document.querySelectorAll('#stampPresetGroup .seg-btn').forEach(b => {
      const active = b.dataset.preset === activePreset;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
  }

  function applyStampPreset(name) {
    const preset = STAMP_PRESETS[name];
    if (!preset) return;
    activePreset = name;
    activeContrast = preset.contrast;
    activeWarmShift = preset.warmShift;
    thresholdSlider.value = String(preset.threshold);
    puritySlider.value = String(preset.purity);
    updatePresetButtons();
    processStampExtraction();
  }

  function updateCropRectOverlay() {
    if (!cropActive || !cropSel) {
      cropRectEl.hidden = true;
      return;
    }
    cropRectEl.hidden = false;
    cropRectEl.style.left = (cropSel.x * 100) + '%';
    cropRectEl.style.top = (cropSel.y * 100) + '%';
    cropRectEl.style.width = (cropSel.w * 100) + '%';
    cropRectEl.style.height = (cropSel.h * 100) + '%';
  }

  function setStampMobileView(view) {
    if (!stampCompareEl) return;
    stampCompareEl.dataset.mobileView = view;
    document.querySelectorAll('#stampViewTabs .seg-btn').forEach(b => {
      const active = b.dataset.view === view;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
  }

  document.querySelectorAll('#stampViewTabs .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => setStampMobileView(btn.dataset.view));
  });

  function setCropMode(enabled) {
    cropActive = enabled;
    cropBar.hidden = !enabled;
    stampSrcFrame.classList.toggle('cropping', enabled);
    if (enabled) {
      cropSel = { x: 0.14, y: 0.14, w: 0.72, h: 0.72 };
      setStampMobileView('source');
    } else {
      cropSel = null;
      setStampMobileView('result');
    }
    updateCropRectOverlay();
  }

  function renderStampSourceView() {
    const W = stampSrcCanvas.width;
    const H = stampSrcCanvas.height;
    const region = stampViewRect || { sx: 0, sy: 0, sw: stampOrigCanvas.width, sh: stampOrigCanvas.height };
    const scale = Math.min(W / region.sw, H / region.sh);
    const dw = region.sw * scale;
    const dh = region.sh * scale;
    const dx = (W - dw) / 2;
    const dy = (H - dh) / 2;
    stampDrawBounds = { dx, dy, dw, dh };
    stampSrcCtx.fillStyle = '#FFFFFF';
    stampSrcCtx.fillRect(0, 0, W, H);
    stampSrcCtx.drawImage(stampOrigCanvas, region.sx, region.sy, region.sw, region.sh, dx, dy, dw, dh);
    resetCropBtn.hidden = !stampViewRect;
    processStampExtraction();
  }

  function drawStar(ctx, cx, cy, spikes, outerRadius, innerRadius) {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerRadius);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerRadius, cy + Math.sin(rot) * outerRadius);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerRadius, cy + Math.sin(rot) * innerRadius);
      rot += step;
    }
    ctx.closePath();
  }

  function generateSampleStampPhoto() {
    const W = 420;
    const H = 420;
    stampOrigCanvas.width = W;
    stampOrigCanvas.height = H;
    const ctx = stampOrigCtx;

    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#E8E6E1');
    bgGrad.addColorStop(0.55, '#D9D7D2');
    bgGrad.addColorStop(1, '#BEBCB6');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const shadowGrad = ctx.createRadialGradient(W * 0.88, H * 0.88, 20, W * 0.82, H * 0.82, 260);
    shadowGrad.addColorStop(0, 'rgba(70, 72, 78, 0.34)');
    shadowGrad.addColorStop(1, 'rgba(70, 72, 78, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(120, 115, 108, 0.22)';
    ctx.fillRect(0, 0, W, 18);

    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-0.08);
    ctx.strokeStyle = '#C82222';
    ctx.fillStyle = '#C82222';

    ctx.lineWidth = 9.5;
    ctx.beginPath();
    ctx.arc(0, 0, 146, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 134, 0, Math.PI * 2);
    ctx.stroke();

    const chars = ['星', '辰', '數', '位', '創', '意', '有', '限', '公', '司'];
    const startAngle = -Math.PI * 0.84;
    const endAngle = -Math.PI * 0.16;
    ctx.font = '700 31px "Noto Serif TC", "PMingLiU", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    chars.forEach((ch, idx) => {
      const tPos = idx / (chars.length - 1);
      const angle = startAngle + tPos * (endAngle - startAngle);
      ctx.save();
      ctx.rotate(angle + Math.PI / 2);
      ctx.fillText(ch, 0, -104);
      ctx.restore();
    });

    drawStar(ctx, 0, -8, 5, 34, 14);
    ctx.fill();

    ctx.font = '700 28px "Noto Serif TC", "PMingLiU", serif';
    ctx.fillText('合約專用章', 0, 68);
    ctx.font = '600 15px monospace';
    ctx.fillText('NO. 90482715', 0, 106);
    ctx.restore();

    const imgData = ctx.getImageData(0, 0, W, H);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const grain = (Math.sin(i * 12.9898) * 43758.5453 % 1) * 10;
      d[i] = Math.min(255, Math.max(0, d[i] + grain));
      d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + grain));
      d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + grain));
    }
    ctx.putImageData(imgData, 0, 0);
    stampViewRect = null;
    setCropMode(false);
    renderStampSourceView();
  }

  function processStampExtraction() {
    const W = stampSrcCanvas.width;
    const H = stampSrcCanvas.height;
    const inputImg = stampSrcCtx.getImageData(0, 0, W, H);
    const out = stampOutCtx.createImageData(W, H);
    const s = inputImg.data;
    const o = out.data;

    const threshPct = parseInt(thresholdSlider.value, 10);
    const purityPct = parseInt(puritySlider.value, 10);
    const purity = purityPct / 100;

    thresholdVal.textContent = threshPct + '%';
    purityVal.textContent = purityPct + '%';

    if (stampMode === 'red') {
      const minRedDiff = 10 + (threshPct / 100) * 65;
      const feather = 26 / activeContrast;
      const alphaExp = 0.72 / activeContrast;
      for (let i = 0; i < s.length; i += 4) {
        const r = s[i];
        const g = s[i + 1];
        const b = s[i + 2];
        const warmBias = (g > b ? (g - b) : 0) * activeWarmShift;
        const redness = (r - (g > b ? g : b)) - warmBias;
        if (redness <= minRedDiff) {
          o[i + 3] = 0;
        } else {
          let alpha = Math.min(1, (redness - minRedDiff) / feather);
          alpha = Math.pow(alpha, alphaExp);
          o[i] = Math.round(r * (1 - purity) + 216 * purity);
          o[i + 1] = Math.round(g * (1 - purity) + 26 * purity);
          o[i + 2] = Math.round(b * (1 - purity) + 28 * purity);
          o[i + 3] = Math.round(alpha * 255);
        }
      }
    } else {
      const cutoffLum = 235 - (threshPct / 100) * 125;
      const feather = 32 / activeContrast;
      const alphaExp = 0.75 / activeContrast;
      for (let i = 0; i < s.length; i += 4) {
        const r = s[i];
        const g = s[i + 1];
        const b = s[i + 2];
        const warmLift = (r > b ? (r - b) : 0) * activeWarmShift * 0.25;
        const lum = Math.min(255, 0.299 * r + 0.587 * g + 0.114 * b + warmLift);
        if (lum >= cutoffLum) {
          o[i + 3] = 0;
        } else {
          let alpha = Math.min(1, (cutoffLum - lum) / feather);
          alpha = Math.pow(alpha, alphaExp);
          const factor = Math.max(0.45, 1 - purity * 0.35 - (activeContrast - 1) * 0.25);
          o[i] = Math.round(r * factor);
          o[i + 1] = Math.round(g * factor);
          o[i + 2] = Math.round(b * factor);
          o[i + 3] = Math.round(alpha * 255);
        }
      }
    }
    stampOutCtx.putImageData(out, 0, 0);
  }

  thresholdSlider.addEventListener('input', () => {
    activePreset = 'custom';
    updatePresetButtons();
    processStampExtraction();
  });
  puritySlider.addEventListener('input', () => {
    activePreset = 'custom';
    updatePresetButtons();
    processStampExtraction();
  });

  document.querySelectorAll('#stampPresetGroup .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => applyStampPreset(btn.dataset.preset));
  });

  document.querySelectorAll('#stampModeGroup .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#stampModeGroup .seg-btn').forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      stampMode = btn.dataset.mode;
      processStampExtraction();
    });
  });

  document.getElementById('toggleVerifyBgBtn').addEventListener('click', () => {
    stampVerifyGrid = !stampVerifyGrid;
    stampOutFrame.classList.toggle('checker', !stampVerifyGrid);
    stampOutFrame.classList.toggle('grid-verify', stampVerifyGrid);
  });

  // Crop interactions on original stamp photo frame
  let cropDragStart = null;
  stampSrcFrame.addEventListener('pointerdown', e => {
    if (!cropActive) return;
    e.preventDefault();
    const rect = stampSrcFrame.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    cropDragStart = { x: nx, y: ny };
    cropSel = { x: nx, y: ny, w: 0, h: 0 };
    updateCropRectOverlay();
    try { stampSrcFrame.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  });
  stampSrcFrame.addEventListener('pointermove', e => {
    if (!cropActive || !cropDragStart) return;
    const rect = stampSrcFrame.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    cropSel = {
      x: Math.min(cropDragStart.x, nx),
      y: Math.min(cropDragStart.y, ny),
      w: Math.abs(nx - cropDragStart.x),
      h: Math.abs(ny - cropDragStart.y)
    };
    updateCropRectOverlay();
  });
  const endCropDrag = () => { cropDragStart = null; };
  stampSrcFrame.addEventListener('pointerup', endCropDrag);
  stampSrcFrame.addEventListener('pointercancel', endCropDrag);

  document.getElementById('cropStampBtn').addEventListener('click', () => {
    setCropMode(!cropActive);
  });
  document.getElementById('cancelCropBtn').addEventListener('click', () => {
    setCropMode(false);
  });
  document.getElementById('applyCropBtn').addEventListener('click', () => {
    if (!cropSel || cropSel.w < 0.06 || cropSel.h < 0.06) {
      showToast(t('toastCropTooSmall'));
      return;
    }
    const W = stampSrcCanvas.width;
    const H = stampSrcCanvas.height;
    const region = stampViewRect || { sx: 0, sy: 0, sw: stampOrigCanvas.width, sh: stampOrigCanvas.height };
    const { dx, dy, dw, dh } = stampDrawBounds;
    const selL = Math.max(dx, cropSel.x * W);
    const selT = Math.max(dy, cropSel.y * H);
    const selR = Math.min(dx + dw, (cropSel.x + cropSel.w) * W);
    const selB = Math.min(dy + dh, (cropSel.y + cropSel.h) * H);
    if (selR - selL < 20 || selB - selT < 20) {
      showToast(t('toastCropTooSmall'));
      return;
    }
    const sx = region.sx + ((selL - dx) / dw) * region.sw;
    const sy = region.sy + ((selT - dy) / dh) * region.sh;
    const sw = ((selR - selL) / dw) * region.sw;
    const sh = ((selB - selT) / dh) * region.sh;
    stampViewRect = {
      sx: Math.max(0, Math.round(sx)),
      sy: Math.max(0, Math.round(sy)),
      sw: Math.max(24, Math.min(stampOrigCanvas.width, Math.round(sw))),
      sh: Math.max(24, Math.min(stampOrigCanvas.height, Math.round(sh)))
    };
    setCropMode(false);
    renderStampSourceView();
    showToast(t('toastCropped'));
  });
  resetCropBtn.addEventListener('click', () => {
    stampViewRect = null;
    setCropMode(false);
    renderStampSourceView();
  });

  document.getElementById('rotateStampBtn').addEventListener('click', () => {
    const W = stampOrigCanvas.width;
    const H = stampOrigCanvas.height;
    const copy = document.createElement('canvas');
    copy.width = W;
    copy.height = H;
    copy.getContext('2d').drawImage(stampOrigCanvas, 0, 0);
    stampOrigCanvas.width = H;
    stampOrigCanvas.height = W;
    stampOrigCtx.save();
    stampOrigCtx.fillStyle = '#FFFFFF';
    stampOrigCtx.fillRect(0, 0, H, W);
    stampOrigCtx.translate(H / 2, W / 2);
    stampOrigCtx.rotate(Math.PI / 2);
    stampOrigCtx.drawImage(copy, -W / 2, -H / 2);
    stampOrigCtx.restore();
    stampViewRect = null;
    setCropMode(false);
    renderStampSourceView();
    showToast(t('toastRotated'));
  });

  document.getElementById('resetSampleStampBtn').addEventListener('click', () => {
    stampMode = 'red';
    document.querySelectorAll('#stampModeGroup .seg-btn').forEach(b => {
      const active = b.dataset.mode === 'red';
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    applyStampPreset('daylight');
    generateSampleStampPhoto();
  });

  document.getElementById('stampFileInput').addEventListener('change', e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => showToast(t('toastStampEmpty'));
    reader.onload = ev => {
      const img = new Image();
      img.onerror = () => showToast(t('toastStampEmpty'));
      img.onload = () => {
        const maxSide = 1024;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        stampOrigCanvas.width = Math.max(1, Math.round(img.width * scale));
        stampOrigCanvas.height = Math.max(1, Math.round(img.height * scale));
        stampOrigCtx.fillStyle = '#FFFFFF';
        stampOrigCtx.fillRect(0, 0, stampOrigCanvas.width, stampOrigCanvas.height);
        stampOrigCtx.drawImage(img, 0, 0, stampOrigCanvas.width, stampOrigCanvas.height);
        stampViewRect = null;
        setCropMode(false);
        renderStampSourceView();
        showToast(t('toastCustomStamp'));
      };
      img.setAttribute('src', ev.target.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  });

  document.getElementById('stampDownloadPngBtn').addEventListener('click', () => {
    const trimmed = trimCanvas(stampOutCanvas);
    if (!trimmed) {
      showToast(t('toastStampEmpty'));
      return;
    }
    const a = document.createElement('a');
    a.setAttribute('href', trimmed.dataUrl);
    a.setAttribute('download', 'SignLocal-Transparent-Stamp.png');
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(t('toastStampPngDownloaded'));
  });

  document.getElementById('stampInsertBtn').addEventListener('click', () => {
    const trimmed = trimCanvas(stampOutCanvas);
    if (!trimmed) {
      showToast(t('toastStampEmpty'));
      return;
    }
    addToTray(trimmed.dataUrl, trimmed.aspect, 'stamp');
    createItem({
      type: 'image',
      src: trimmed.dataUrl,
      xPct: 20,
      yPct: 61.8,
      wPct: 17,
      aspect: trimmed.aspect
    });
    closeModal('stampModal');
    showToast(t('toastStampInserted'));
  });

  // ==================== Quick Date, Checkmark & Free Text Note ====================
  function insertTodayDate() {
    const now = new Date();
    const dateStr = `${now.getFullYear()} / ${String(now.getMonth() + 1).padStart(2, '0')} / ${String(now.getDate()).padStart(2, '0')}`;
    createItem({ type: 'text', text: dateStr, color: '#111827', xPct: 61, yPct: 74.9, wPct: 18, aspect: computeTextAspect(dateStr) });
    showToast(t('toastDateAdded'));
  }

  function insertCheckmark() {
    createItem({ type: 'text', text: '✓', color: '#DC2626', xPct: 6.65, yPct: 53.8, wPct: 3.0, aspect: 1 });
    showToast(t('toastCheckAdded'));
  }

  const textNoteInput = document.getElementById('textNoteInput');
  const textModalHeading = document.getElementById('textModalHeading');
  const textInsertBtn = document.getElementById('textInsertBtn');
  const textQuickChips = document.getElementById('textQuickChips');

  function syncTextColorDots() {
    document.querySelectorAll('#textColorDots .color-dot').forEach(dot => {
      const active = dot.dataset.tcolor === textNoteColor;
      dot.classList.toggle('active', active);
      dot.setAttribute('aria-pressed', String(active));
    });
  }

  function openTextModal(existingItem) {
    editingTextItemId = existingItem ? existingItem.id : null;
    textNoteInput.value = existingItem ? existingItem.text : '';
    textNoteColor = existingItem ? existingItem.color : '#111827';
    syncTextColorDots();
    if (textQuickChips) textQuickChips.hidden = Boolean(editingTextItemId);
    textModalHeading.textContent = t(editingTextItemId ? 'textEditModalTitle' : 'textModalTitle');
    textInsertBtn.textContent = t(editingTextItemId ? 'textUpdateBtn' : 'textInsertBtn');
    openModal('textModal');
    requestAnimationFrame(() => textNoteInput.focus());
  }

  function commitTextNote() {
    const text = textNoteInput.value.trim();
    if (!text) {
      showToast(t('textNoteEmpty'));
      textNoteInput.focus();
      return;
    }
    const aspect = computeTextAspect(text);
    if (editingTextItemId) {
      const target = currentItems().find(it => it.id === editingTextItemId);
      if (target) {
        pushUndoSnapshot();
        target.text = text;
        target.color = textNoteColor;
        target.aspect = aspect;
        renderOverlayItems();
        selectItem(target.id);
        showToast(t('toastTextUpdated'));
      }
    } else {
      const initialW = Math.min(44, Math.max(12, textWidthRatio(text) * 2.6 + 2));
      createItem({
        type: 'text',
        text,
        color: textNoteColor,
        xPct: 56,
        yPct: 56,
        wPct: initialW,
        aspect
      });
      showToast(t('toastTextAdded'));
    }
    editingTextItemId = null;
    closeModal('textModal');
  }

  document.querySelectorAll('#textColorDots .color-dot').forEach(dot => {
    dot.addEventListener('click', () => {
      textNoteColor = dot.dataset.tcolor;
      syncTextColorDots();
    });
  });
  textInsertBtn.addEventListener('click', commitTextNote);
  textNoteInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitTextNote();
    }
  });

  // ==================== Document Loader (PDF Multi-page & Images) ====================
  function updatePageNav() {
    const show = docMode === 'pdf' && totalPages > 1;
    pageNavEl.hidden = !show;
    pageIndicatorEl.textContent = `${currentPage} / ${totalPages}`;
    prevPageBtn.disabled = currentPage <= 1;
    nextPageBtn.disabled = currentPage >= totalPages;
    syncApplyAllBtn();
  }

  async function renderPdfPage(pageNum) {
    if (!pdfHandle) return;
    const { canvas, aspect } = await pdfHandle.renderPageToCanvas(pageNum, 1240);
    docCanvas.width = canvas.width;
    docCanvas.height = canvas.height;
    docCtx.drawImage(canvas, 0, 0);
    setPaperAspect(aspect);
    renderOverlayItems();
    updatePageNav();
  }

  async function handleDocumentFile(file) {
    if (!file) return;
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (isPdf) {
      if (typeof window.loadPdfDocument !== 'function') {
        showToast(t('toastPdfOffline'));
        return;
      }
      try {
        const buffer = await file.arrayBuffer();
        const nextHandle = await window.loadPdfDocument(buffer);
        if (pdfHandle) pdfHandle.destroy();
        pdfHandle = nextHandle;
        docMode = 'pdf';
        customDocImg = null;
        docFileNameCustom = file.name;
        docFileNameEl.textContent = file.name;
        totalPages = pdfHandle.numPages;
        currentPage = 1;
        itemsByPage = { 1: [] };
        pageAspects = {};
        selectedItemId = null;
        await renderPdfPage(1);
        showToast(t('toastPdfLoaded', { n: totalPages }));
      } catch {
        showToast(t('toastPdfError'));
      }
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => showToast(t('toastPdfError'));
    reader.onload = ev => {
      const img = new Image();
      img.onerror = () => showToast(t('toastPdfError'));
      img.onload = () => {
        if (pdfHandle) { pdfHandle.destroy(); pdfHandle = null; }
        customDocImg = img;
        docMode = 'image';
        docFileNameCustom = file.name;
        docFileNameEl.textContent = file.name;
        totalPages = 1;
        currentPage = 1;
        const aspect = img.width / img.height;
        const targetW = 1240;
        const targetH = Math.round(targetW / aspect);
        docCanvas.width = targetW;
        docCanvas.height = Math.min(2600, Math.max(400, targetH));
        docCtx.fillStyle = '#FFFFFF';
        docCtx.fillRect(0, 0, docCanvas.width, docCanvas.height);
        docCtx.drawImage(img, 0, 0, docCanvas.width, docCanvas.height);
        setPaperAspect(docCanvas.width / docCanvas.height);
        updatePageNav();
        renderOverlayItems();
        showToast(t('toastCustomDoc'));
      };
      img.setAttribute('src', ev.target.result);
    };
    reader.readAsDataURL(file);
  }

  document.getElementById('docFileInput').addEventListener('change', e => {
    handleDocumentFile(e.target.files?.[0]);
    e.target.value = '';
  });

  // Drag & drop PDF/image onto stage
  ['dragenter', 'dragover'].forEach(evName => {
    paperShell.addEventListener(evName, e => {
      if (e.dataTransfer?.types?.includes('Files')) {
        e.preventDefault();
        paperShell.classList.add('dragover');
      }
    });
  });
  ['dragleave', 'drop'].forEach(evName => {
    paperShell.addEventListener(evName, e => {
      e.preventDefault();
      paperShell.classList.remove('dragover');
    });
  });
  paperShell.addEventListener('drop', e => {
    const file = e.dataTransfer?.files?.[0];
    if (file) handleDocumentFile(file);
  });

  prevPageBtn.addEventListener('click', async () => {
    if (currentPage <= 1) return;
    const prev = currentPage;
    currentPage--;
    selectedItemId = null;
    try {
      await renderPdfPage(currentPage);
    } catch {
      currentPage = prev;
      updatePageNav();
      showToast(t('toastPdfError'));
    }
  });
  nextPageBtn.addEventListener('click', async () => {
    if (currentPage >= totalPages) return;
    const prev = currentPage;
    currentPage++;
    selectedItemId = null;
    try {
      await renderPdfPage(currentPage);
    } catch {
      currentPage = prev;
      updatePageNav();
      showToast(t('toastPdfError'));
    }
  });

  document.getElementById('resetDocBtn').addEventListener('click', () => {
    if (!currentItems().length) return;
    pushUndoSnapshot();
    itemsByPage[currentPage] = [];
    selectedItemId = null;
    renderOverlayItems();
    syncApplyAllBtn();
    showToast(t('toastCleared'), () => undoCanvasAction());
  });

  if (applyAllPagesBtn) {
    applyAllPagesBtn.addEventListener('click', () => {
      if (!selectedItemId || docMode !== 'pdf' || totalPages <= 1) return;
      const source = currentItems().find(it => it.id === selectedItemId);
      if (!source) return;
      pushUndoSnapshot();
      for (let p = 1; p <= totalPages; p++) {
        if (p === currentPage) continue;
        if (!itemsByPage[p]) itemsByPage[p] = [];
        itemsByPage[p].push({ ...source, id: 'item-' + (nextItemId++) });
      }
      showToast(t('toastAppliedAllPages', { n: totalPages }), () => undoCanvasAction());
    });
  }

  // ==================== Zero-Dependency Pure-JS PDF 1.4 Builder ====================
  function base64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function buildPdfBlob(pages) {
    // pages: Array<{ jpegBytes: Uint8Array, widthPx: number, heightPx: number, widthPt: number, heightPt: number }>
    const encoder = new TextEncoder();
    const chunks = [];
    const offsets = [0];
    let byteLen = 0;
    const pushBytes = bytes => { chunks.push(bytes); byteLen += bytes.length; };
    const pushStr = s => pushBytes(encoder.encode(s));

    pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

    // Object numbering: 1=Catalog, 2=Pages; each page uses 3 objects: Page, Content, Image
    const pageObjNums = [];
    let nextId = 3;
    const pagePlans = pages.map(p => {
      const pageNum = nextId++;
      const contentNum = nextId++;
      const imgNum = nextId++;
      pageObjNums.push(pageNum);
      return { ...p, pageNum, contentNum, imgNum };
    });

    const startObj = num => {
      offsets[num] = byteLen;
      pushStr(`${num} 0 obj\n`);
    };

    startObj(1);
    pushStr('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    startObj(2);
    pushStr(`<< /Type /Pages /Kids [${pageObjNums.map(n => `${n} 0 R`).join(' ')}] /Count ${pagePlans.length} >>\nendobj\n`);

    for (const p of pagePlans) {
      startObj(p.pageNum);
      pushStr(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${p.widthPt.toFixed(2)} ${p.heightPt.toFixed(2)}] ` +
        `/Resources << /XObject << /Im0 ${p.imgNum} 0 R >> >> /Contents ${p.contentNum} 0 R >>\nendobj\n`
      );

      const drawCmd = `q\n${p.widthPt.toFixed(2)} 0 0 ${p.heightPt.toFixed(2)} 0 0 cm\n/Im0 Do\nQ\n`;
      startObj(p.contentNum);
      pushStr(`<< /Length ${drawCmd.length} >>\nstream\n${drawCmd}endstream\nendobj\n`);

      startObj(p.imgNum);
      pushStr(
        `<< /Type /XObject /Subtype /Image /Width ${p.widthPx} /Height ${p.heightPx} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpegBytes.length} >>\nstream\n`
      );
      pushBytes(p.jpegBytes);
      pushStr('\nendstream\nendobj\n');
    }

    const xrefStart = byteLen;
    pushStr(`xref\n0 ${nextId}\n`);
    pushStr('0000000000 65535 f \n');
    for (let i = 1; i < nextId; i++) {
      pushStr(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
    }
    pushStr(`trailer\n<< /Size ${nextId} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`);
    return new Blob(chunks, { type: 'application/pdf' });
  }

  async function compositeCanvasForPage(baseCanvas, items, aspect) {
    const W = baseCanvas.width;
    const H = baseCanvas.height;
    const outCanvas = document.createElement('canvas');
    outCanvas.width = W;
    outCanvas.height = H;
    const ctx = outCanvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(baseCanvas, 0, 0, W, H);

    for (const item of items) {
      const x = (item.xPct / 100) * W;
      const y = (item.yPct / 100) * H;
      const w = (item.wPct / 100) * W;
      const h = ((item.wPct * aspect) / item.aspect / 100) * H;
      if (item.type === 'image') {
        await new Promise(resolve => {
          const img = new Image();
          img.onload = () => { ctx.drawImage(img, x, y, w, h); resolve(); };
          img.onerror = resolve;
          img.setAttribute('src', item.src);
        });
      } else {
        ctx.save();
        ctx.fillStyle = item.color;
        const fontSize = item.text === '✓'
          ? Math.max(20, w * 0.85)
          : Math.max(14, w / (textWidthRatio(item.text) + 0.35));
        ctx.font = `700 ${fontSize}px ${TEXT_FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.text, x + w / 2, y + h / 2);
        ctx.restore();
      }
    }
    return outCanvas;
  }

  function updateExportNotes() {
    const note = document.getElementById('exportPagesNote');
    if (note) {
      note.textContent = docMode === 'pdf' && totalPages > 1
        ? t('exportAllPagesNote', { n: totalPages })
        : '';
    }
  }

  function getExportBaseName() {
    if (docMode !== 'demo' && docFileNameCustom) {
      const stem = docFileNameCustom.replace(/\.[^/.]+$/, '').trim();
      if (stem) return stem + '-signed';
    }
    return 'SignLocal-Signed';
  }

  async function openExportPreview() {
    try {
      const outCanvas = await compositeCanvasForPage(docCanvas, currentItems(), pageAspect);
      const dataUrl = outCanvas.toDataURL('image/png');
      const approxKB = Math.round((dataUrl.length * 3) / 4 / 1024);

      if (lastExportPngUrl) { URL.revokeObjectURL(lastExportPngUrl); lastExportPngUrl = null; }
      document.getElementById('exportPreviewImg').setAttribute('src', dataUrl);
      const dlLink = document.getElementById('downloadPngLink');
      dlLink.setAttribute('href', dataUrl);
      dlLink.setAttribute('download', `${getExportBaseName()}-P${currentPage}.png`);
      document.getElementById('exportSizeText').textContent = `${outCanvas.width}×${outCanvas.height} · ~${approxKB} KB`;
      updateExportNotes();
      openModal('exportModal');
    } catch {
      showToast(t('toastPdfError'));
    }
  }

  document.getElementById('downloadPngLink').addEventListener('click', () => {
    showToast(t('toastPngExported'));
  });

  document.getElementById('downloadPdfBtn').addEventListener('click', async () => {
    const pdfBtn = document.getElementById('downloadPdfBtn');
    pdfBtn.disabled = true;
    try {
      const renderedPages = [];
      const count = docMode === 'pdf' && pdfHandle ? totalPages : 1;
      for (let p = 1; p <= count; p++) {
        if (count > 1) {
          pdfBtn.textContent = t('exportingPdfProgress', { current: p, total: count });
          await new Promise(resolve => setTimeout(resolve, 0));
        }
        let baseCanvas = docCanvas;
        let aspect = pageAspect;
        if (docMode === 'pdf' && pdfHandle) {
          const res = await pdfHandle.renderPageToCanvas(p, 1240);
          baseCanvas = res.canvas;
          aspect = res.aspect;
        }
        const composite = await compositeCanvasForPage(baseCanvas, itemsByPage[p] || [], aspect);
        const jpegUrl = composite.toDataURL('image/jpeg', 0.92);
        const jpegBytes = base64ToBytes(jpegUrl.split(',')[1]);
        const widthPt = 595.28;
        const heightPt = widthPt / (composite.width / composite.height);
        renderedPages.push({
          jpegBytes,
          widthPx: composite.width,
          heightPx: composite.height,
          widthPt,
          heightPt
        });
      }
      const blob = buildPdfBlob(renderedPages);
      if (lastExportPdfUrl) URL.revokeObjectURL(lastExportPdfUrl);
      lastExportPdfUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.setAttribute('href', lastExportPdfUrl);
      a.setAttribute('download', `${getExportBaseName()}.pdf`);
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast(t('toastPdfExported', { n: renderedPages.length }));
    } catch {
      showToast(t('toastPdfError'));
    } finally {
      pdfBtn.textContent = t('downloadPdf');
      pdfBtn.disabled = false;
    }
  });

  // ==================== Share (R053: official link only, zero doc data) ====================
  function fallbackCopyText(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return Boolean(ok);
    } catch {
      return false;
    }
  }

  async function shareOfficialLink(statusTarget) {
    const payload = { title: 'SignLocal', text: t('shareText'), url: OFFICIAL_URL };
    try {
      if (navigator.share) {
        await navigator.share(payload);
        return;
      }
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(OFFICIAL_URL);
        if (statusTarget) statusTarget.textContent = t('shareCopied');
        showToast(t('shareCopied'), null, 1800);
        return;
      }
    } catch { /* fall back below */ }
    if (fallbackCopyText(OFFICIAL_URL)) {
      if (statusTarget) statusTarget.textContent = t('shareCopied');
      showToast(t('shareCopied'), null, 1800);
      return;
    }
    if (statusTarget) statusTarget.textContent = t('shareFailed') + ' ' + OFFICIAL_URL;
    showToast(t('shareFailed') + ' ' + OFFICIAL_URL, null, 2800);
  }

  // ==================== Wire Up Events ====================
  document.getElementById('openSigBtn').addEventListener('click', openSigStudio);
  document.getElementById('mOpenSigBtn').addEventListener('click', openSigStudio);
  document.getElementById('openStampBtn').addEventListener('click', () => openModal('stampModal'));
  document.getElementById('mOpenStampBtn').addEventListener('click', () => openModal('stampModal'));
  document.getElementById('addTextBtn').addEventListener('click', () => openTextModal(null));
  document.getElementById('mAddTextBtn').addEventListener('click', () => openTextModal(null));
  document.getElementById('addDateBtn').addEventListener('click', insertTodayDate);
  document.getElementById('addCheckBtn').addEventListener('click', insertCheckmark);
  document.getElementById('quickDateChip').addEventListener('click', () => {
    insertTodayDate();
    closeModal('textModal');
  });
  document.getElementById('quickCheckChip').addEventListener('click', () => {
    insertCheckmark();
    closeModal('textModal');
  });
  document.getElementById('mOpenTrayBtn').addEventListener('click', () => openModal('trayModal'));
  document.getElementById('exportBtn').addEventListener('click', openExportPreview);
  document.getElementById('mExportBtn').addEventListener('click', openExportPreview);
  document.getElementById('privacyBtn').addEventListener('click', () => showToast(t('toastPrivacy')));
  document.getElementById('printPdfBtn').addEventListener('click', () => {
    closeModal('exportModal');
    selectItem(null);
    setTimeout(() => window.print(), 160);
  });
  document.getElementById('shareBtn').addEventListener('click', () => shareOfficialLink(shareStatusEl));
  document.getElementById('exportShareBtn').addEventListener('click', () => shareOfficialLink(null));
  document.getElementById('help').addEventListener('click', () => {
    shareStatusEl.textContent = '';
    helpDialog.showModal();
  });

  // Assign link target dynamically so offline HTML stays free of static external URL attributes
  moreAppsLink.setAttribute('href', MORE_APPS_URL);
  if (typeof RELEASE === 'string' && versionEl) versionEl.textContent = RELEASE;

  // ==================== Initialize ====================
  generateSampleStampPhoto();
  const initial = resolveInitialLanguage();
  applyLanguage(initial.lang, initial.mode);
})();
