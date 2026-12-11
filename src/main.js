/**
 * SYNTAXIS v2.0 Unified Shell Entry Point (P1–P7).
 * Loads all JSON data files via fetch(), initializes Hebrew (OT) & Greek (NT) modules,
 * manages testament switching, hash routing, language toggle, and P3-admin / P5 / P6 overlays.
 */
import { setReferencesData } from './shared/refs.js';
import { setConfusionsData } from './shared/confusions.js';
import {
  openProgressModal,
  openReviewQueueModal,
  openBackupModal,
  openCurriculumModal,
  openAdminRefsModal
} from './shared/learning-ui.js';
import { initHebrewApp } from './hebrew/ui.js';
import { initGreekApp } from './greek/ui.js';

async function fetchJson(url, fallback = null) {
  try {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return await resp.json();
  } catch (err) {
    console.warn(`[SYNTAXIS] Failed to load ${url}:`, err);
    return fallback;
  }
}

async function boot() {
  const isAdmin = new URLSearchParams(window.location.search).get('admin') === '1';

  // Show startup loading badge if present
  const loadingBanner = document.getElementById('syntaxis-boot-banner');
  if (loadingBanner) loadingBanner.classList.remove('hidden');

  const [
    hebTax,
    hebCur,
    grkTax,
    grkCur,
    refsData,
    sourcesData,
    rulePolicy,
    confusions,
    mounceCur,
    pvCur
  ] = await Promise.all([
    fetchJson('./data/hebrew-taxonomy.json', []),
    fetchJson('./data/hebrew-curated.json', {}),
    fetchJson('./data/greek-taxonomy.json', {}),
    fetchJson('./data/greek-curated.json', {}),
    fetchJson('./data/references.json', { works: {}, refs: {} }),
    fetchJson('./data/sources.json', { parserVersion: 2 }),
    fetchJson('./data/rule-policy.json', {}),
    fetchJson('./data/confusions.json', []),
    fetchJson('./data/curricula/mounce-bbg-4.json', null),
    fetchJson('./data/curricula/pratico-vanpelt-3.json', null)
  ]);

  setReferencesData(refsData);
  setConfusionsData(confusions);
  const curricula = [mounceCur, pvCur].filter(Boolean);

  if (loadingBanner) loadingBanner.classList.add('hidden');

  // Show ?admin=1 button if admin mode is active
  const adminBtn = document.getElementById('u-btnAdminRefs');
  if (adminBtn && isAdmin) adminBtn.classList.remove('hidden');

  // Unified Shell state & DOM elements
  const U_TESTAMENT_KEY = 'syntaxis_unified_testament_v1';
  const U_LANG_KEY = 'syntaxis_unified_lang_v1';
  let activeTestament = localStorage.getItem(U_TESTAMENT_KEY) === 'nt' ? 'nt' : 'ot';
  let activeLang = localStorage.getItem(U_LANG_KEY) === 'zh' ? 'zh' : 'en';

  const paneHeb = document.getElementById('pane-hebrew');
  const paneGrk = document.getElementById('pane-greek');
  const btnOT = document.getElementById('u-btnOT');
  const btnNT = document.getElementById('u-btnNT');
  const selBook = document.getElementById('u-selBook');
  const selCh = document.getElementById('u-selChapter');
  const selVs = document.getElementById('u-selVerse');
  const btnPrev = document.getElementById('u-btnPrev');
  const btnNext = document.getElementById('u-btnNext');
  const btnLang = document.getElementById('u-btnLang');
  const langLbl = document.getElementById('u-langLabel');
  const presetStrip = document.getElementById('u-presetStrip');
  const brandTitle = document.getElementById('u-brandTitle');
  const brandSub = document.getElementById('u-brandSub');

  let otApi = null;
  let ntApi = null;
  let syncing = false;

  const PRESETS = {
    ot: [
      { label: 'Gen 1:1', zh: '創 1:1', b: 1, c: 1, v: 1 },
      { label: 'Gen 22:1', zh: '創 22:1', b: 1, c: 22, v: 1 },
      { label: 'Deut 6:4', zh: '申 6:4', b: 5, c: 6, v: 4 },
      { label: 'Ruth 1:1', zh: '得 1:1', b: 8, c: 1, v: 1 },
      { label: 'Ps 23:1', zh: '詩 23:1', b: 19, c: 23, v: 1 },
      { label: 'Isa 6:1', zh: '賽 6:1', b: 23, c: 6, v: 1 }
    ],
    nt: [
      { label: 'Matt 5:3', zh: '太 5:3', b: 40, c: 5, v: 3 },
      { label: 'John 1:1', zh: '約 1:1', b: 43, c: 1, v: 1 },
      { label: 'John 3:16', zh: '約 3:16', b: 43, c: 3, v: 16 },
      { label: 'Rom 8:1', zh: '羅 8:1', b: 45, c: 8, v: 1 },
      { label: 'Eph 2:8', zh: '弗 2:8', b: 49, c: 2, v: 8 },
      { label: '1 Pet 1:1', zh: '彼前 1:1', b: 60, c: 1, v: 1 }
    ]
  };

  function getActiveApi() {
    return activeTestament === 'ot' ? otApi : ntApi;
  }

  function populateUnifiedBookDropdown() {
    if (!selBook || !otApi || !ntApi) return;
    const otBooks = otApi.getBooks();
    const ntBooks = ntApi.getBooks();
    selBook.innerHTML = '';
    const gOT = document.createElement('optgroup');
    gOT.label = activeLang === 'zh' ? '舊約 · 希伯來文 (39 卷)' : 'Old Testament · Hebrew (39)';
    otBooks.forEach(b => {
      const opt = document.createElement('option');
      opt.value = `ot:${b.n || b.id}`;
      opt.textContent = activeLang === 'zh' && b.zh ? `${b.zh} (${b.name})` : b.name;
      gOT.appendChild(opt);
    });
    const gNT = document.createElement('optgroup');
    gNT.label = activeLang === 'zh' ? '新約 · 希臘文 (27 卷)' : 'New Testament · Greek (27)';
    ntBooks.forEach(b => {
      const opt = document.createElement('option');
      opt.value = `nt:${b.id}`;
      opt.textContent = activeLang === 'zh' && b.zh ? `${b.zh} (${b.name})` : b.name;
      gNT.appendChild(opt);
    });
    selBook.appendChild(gOT);
    selBook.appendChild(gNT);
  }

  function renderPresetStrip() {
    if (!presetStrip) return;
    const list = PRESETS[activeTestament] || [];
    presetStrip.innerHTML = '';
    list.forEach(p => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'px-2.5 py-1 rounded-full text-[11px] font-mono border border-hairline bg-white hover:border-accent hover:text-accent transition shrink-0';
      btn.textContent = activeLang === 'zh' ? p.zh : p.label;
      btn.addEventListener('click', () => {
        const api = getActiveApi();
        if (api) api.navigate(p.b, p.c, p.v);
      });
      presetStrip.appendChild(btn);
    });
  }

  function syncUnifiedSelectors(sourceMode) {
    if (syncing || sourceMode !== activeTestament) return;
    const api = getActiveApi();
    if (!api || !selBook || !selCh || !selVs) return;
    syncing = true;
    try {
      const st = api.getState();
      const books = api.getBooks();
      const bookObj = books.find(b => b.id === st.book || b.n === st.book);
      const bookVal = activeTestament === 'ot' ? `ot:${bookObj ? (bookObj.n || bookObj.id) : st.book}` : `nt:${st.book}`;
      if (selBook.value !== bookVal) selBook.value = bookVal;

      const mirrorCh = document.getElementById(activeTestament === 'ot' ? 'heb-selChapter' : 'grk-selChapter');
      const mirrorVs = document.getElementById(activeTestament === 'ot' ? 'heb-selVerse' : 'grk-selVerse');
      if (mirrorCh) {
        selCh.innerHTML = mirrorCh.innerHTML;
        selCh.value = String(st.chapter);
      }
      if (mirrorVs) {
        selVs.innerHTML = mirrorVs.innerHTML;
        selVs.value = String(st.verse);
      }
    } finally {
      syncing = false;
    }
  }

  function switchTestament(mode, skipHash = false) {
    activeTestament = mode === 'nt' ? 'nt' : 'ot';
    localStorage.setItem(U_TESTAMENT_KEY, activeTestament);
    paneHeb?.classList.toggle('hidden', activeTestament !== 'ot');
    paneGrk?.classList.toggle('hidden', activeTestament !== 'nt');
    btnOT?.classList.toggle('bg-zinc-900', activeTestament === 'ot');
    btnOT?.classList.toggle('text-white', activeTestament === 'ot');
    btnNT?.classList.toggle('bg-zinc-900', activeTestament === 'nt');
    btnNT?.classList.toggle('text-white', activeTestament === 'nt');
    if (brandTitle) brandTitle.textContent = 'SYNTAXIS';
    if (brandSub) {
      brandSub.textContent = activeTestament === 'ot'
        ? (activeLang === 'zh' ? '舊約希伯來文 · 形態與句法工作台' : 'Old Testament Hebrew · Morphosyntax Workbench')
        : (activeLang === 'zh' ? '新約希臘文 · 形態與句法工作台' : 'New Testament Greek · Morphosyntax Workbench');
    }
    const api = getActiveApi();
    if (api) api.ensureLoaded();
    renderPresetStrip();
    syncUnifiedSelectors(activeTestament);
    if (!skipHash) {
      try { window.history.replaceState(null, '', `#${activeTestament}`); } catch {}
    }
  }

  // Boot both apps with shared data
  otApi = initHebrewApp({
    taxonomy: hebTax,
    curated: hebCur,
    sources: sourcesData,
    rulePolicy,
    curricula,
    isAdmin,
    onSyncSelectors: syncUnifiedSelectors
  });

  ntApi = initGreekApp({
    taxonomy: grkTax,
    curated: grkCur,
    sources: sourcesData,
    rulePolicy,
    curricula,
    isAdmin,
    onSyncSelectors: syncUnifiedSelectors
  });

  // Wire unified controls
  populateUnifiedBookDropdown();
  if (langLbl) langLbl.textContent = activeLang === 'zh' ? '繁中 / EN' : 'EN / 繁';
  otApi.setLang(activeLang);
  ntApi.setLang(activeLang);

  btnOT?.addEventListener('click', () => switchTestament('ot'));
  btnNT?.addEventListener('click', () => switchTestament('nt'));
  btnPrev?.addEventListener('click', () => getActiveApi()?.step(-1));
  btnNext?.addEventListener('click', () => getActiveApi()?.step(1));
  btnLang?.addEventListener('click', () => {
    activeLang = activeLang === 'en' ? 'zh' : 'en';
    localStorage.setItem(U_LANG_KEY, activeLang);
    if (langLbl) langLbl.textContent = activeLang === 'zh' ? '繁中 / EN' : 'EN / 繁';
    otApi.setLang(activeLang);
    ntApi.setLang(activeLang);
    populateUnifiedBookDropdown();
    renderPresetStrip();
    syncUnifiedSelectors(activeTestament);
  });

  selBook?.addEventListener('change', () => {
    if (syncing) return;
    const [targetMode, bookVal] = selBook.value.split(':');
    if (targetMode !== activeTestament) switchTestament(targetMode);
    const api = getActiveApi();
    if (api) api.navigate(Number(bookVal) || bookVal, 1, 1);
  });
  selCh?.addEventListener('change', () => {
    if (syncing) return;
    const api = getActiveApi();
    if (api) api.navigate(api.getState().book, Number(selCh.value), 1);
  });
  selVs?.addEventListener('change', () => {
    if (syncing) return;
    const api = getActiveApi();
    if (api) api.navigate(api.getState().book, api.getState().chapter, Number(selVs.value));
  });

  // Wire P5 / P6 / P3-Admin toolbar buttons
  document.getElementById('u-btnProgress')?.addEventListener('click', () => {
    const testCode = activeTestament === 'ot' ? 'hbo' : 'grc';
    openProgressModal({
      testament: testCode,
      onOpenReview: () => openReviewQueueModal({
        testament: testCode,
        onJumpToCard: (card) => {
          const targetMode = card.testament === 'hbo' ? 'ot' : 'nt';
          if (targetMode !== activeTestament) switchTestament(targetMode);
          getActiveApi()?.jumpToRef(card.ref, card.idx);
        }
      })
    });
  });

  document.getElementById('u-btnReview')?.addEventListener('click', () => {
    const testCode = activeTestament === 'ot' ? 'hbo' : 'grc';
    openReviewQueueModal({
      testament: testCode,
      onJumpToCard: (card) => {
        const targetMode = card.testament === 'hbo' ? 'ot' : 'nt';
        if (targetMode !== activeTestament) switchTestament(targetMode);
        getActiveApi()?.jumpToRef(card.ref, card.idx);
      }
    });
  });

  document.getElementById('u-btnParadigm')?.addEventListener('click', () => {
    getActiveApi()?.openParadigm();
  });

  document.getElementById('u-btnTypedParse')?.addEventListener('click', () => {
    const placeholder = activeTestament === 'ot' ? 'e.g. Vqw3ms or Ncmsa' : 'e.g. V-AAI-3S or N-NSM';
    const code = window.prompt(`Enter morph code to auto-fill dropdowns (${placeholder}):`);
    if (code) getActiveApi()?.applyTypedCode(code);
  });

  document.getElementById('u-btnCurriculum')?.addEventListener('click', async () => {
    const api = getActiveApi();
    if (!api) return;
    const lang = activeTestament === 'ot' ? 'hbo' : 'grc';
    const curState = api.getCurriculumState();
    const suggested = await api.getSuggestedVerses();
    openCurriculumModal({
      lang,
      curricula,
      activeId: curState.id,
      activeChapter: curState.chapter,
      suggestedVerses: suggested,
      onApply: (cid, chN) => api.setCurriculum(cid, chN),
      onJumpVerse: (ref) => api.jumpToRef(ref, 0)
    });
  });

  document.getElementById('u-btnBackup')?.addEventListener('click', () => {
    openBackupModal({
      onAfterImport: () => {
        otApi.refresh();
        ntApi.refresh();
      }
    });
  });

  adminBtn?.addEventListener('click', () => openAdminRefsModal());

  // Hash routing (#ot / #nt)
  if (window.location.hash === '#nt') activeTestament = 'nt';
  else if (window.location.hash === '#ot') activeTestament = 'ot';
  switchTestament(activeTestament, true);

  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

boot().catch(err => console.error('[SYNTAXIS] Boot error:', err));
