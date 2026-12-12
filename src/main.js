/**
 * SYNTAXIS v2.0 Unified Shell Entry Point (P1–P7).
 * Loads all JSON data files via fetch(), initializes Hebrew (OT) & Greek (NT) modules,
 * manages testament switching, hash routing, language toggle, and P3-admin / P5 / P6 overlays.
 */
import { setReferencesData, parseDeepLinkParams } from './shared/refs.js';
import { getDisplayDepth, setDisplayDepth } from './shared/storage.js';
import { closeTheologicalDrawer } from './shared/clause-view.js';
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
  const deepLink = parseDeepLinkParams(window.location.search);
  const isAdmin = deepLink.isAdmin;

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

  const adminBtn = document.getElementById('u-btnAdminRefs');
  if (adminBtn && isAdmin) adminBtn.classList.remove('hidden');

  const U_TESTAMENT_KEY = 'syntaxis_unified_testament_v1';
  const U_LANG_KEY = 'syntaxis_unified_lang_v1';
  let activeTestament = localStorage.getItem(U_TESTAMENT_KEY) === 'nt' ? 'nt' : 'ot';
  let activeLang = localStorage.getItem(U_LANG_KEY) === 'zh' ? 'zh' : 'en';

  const paneHeb = document.getElementById('pane-hebrew');
  const paneGrk = document.getElementById('pane-greek');
  const hdrOT = document.getElementById('hdr-ot');
  const hdrNT = document.getElementById('hdr-nt');
  const hdrOTProg = document.getElementById('hdr-ot-progress');
  const hdrNTProg = document.getElementById('hdr-nt-progress');
  const barOT = document.getElementById('bar-ot');
  const barNT = document.getElementById('bar-nt');
  const presetsOT = document.getElementById('presets-ot');
  const presetsNT = document.getElementById('presets-nt');
  const modalsHeb = document.getElementById('modals-hebrew');
  const modalsGrk = document.getElementById('modals-greek');

  const btnOT = document.getElementById('btnTestamentOT');
  const btnNT = document.getElementById('btnTestamentNT');
  const selBook = document.getElementById('unifiedSelBook');
  const selCh = document.getElementById('unifiedSelChapter');
  const selVs = document.getElementById('unifiedSelVerse');
  const btnPrev = document.getElementById('unifiedBtnPrev');
  const btnNext = document.getElementById('unifiedBtnNext');
  const btnLang = document.getElementById('unifiedBtnToggleLang');
  const langLbl = document.getElementById('unifiedLangBadge');
  const scriptEmblem = document.getElementById('unifiedScriptEmblem');
  const corpusBadge = document.getElementById('unifiedCorpusBadge');
  const subtitleEl = document.getElementById('unifiedSubtitle');

  let otApi = null;
  let ntApi = null;
  let syncing = false;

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
      const enName = b.en || b.name || '';
      opt.textContent = activeLang === 'zh' && b.zh ? `${b.zh} (${enName})` : enName;
      gOT.appendChild(opt);
    });
    const gNT = document.createElement('optgroup');
    gNT.label = activeLang === 'zh' ? '新約 · 希臘文 (27 卷)' : 'New Testament · Greek (27)';
    ntBooks.forEach(b => {
      const opt = document.createElement('option');
      opt.value = `nt:${b.id}`;
      const enName = b.en || b.name || '';
      opt.textContent = activeLang === 'zh' && b.zh ? `${b.zh} (${enName})` : enName;
      gNT.appendChild(opt);
    });
    selBook.appendChild(gOT);
    selBook.appendChild(gNT);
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
      const bookVal = activeTestament === 'ot'
        ? `ot:${bookObj ? (bookObj.n || bookObj.id) : st.book}`
        : `nt:${st.book}`;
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

  function updateMasthead() {
    const isOT = activeTestament === 'ot';
    if (scriptEmblem) {
      scriptEmblem.textContent = isOT ? 'תַּחְבִּיר' : 'Σύνταξις';
      scriptEmblem.className = isOT
        ? 'heb text-xl sm:text-2xl font-bold text-accent leading-none'
        : 'font-greek text-xl sm:text-2xl font-semibold text-accent leading-none';
    }
    if (corpusBadge) {
      corpusBadge.textContent = isOT ? 'OT · OSHB + MACULA' : 'NT · OpenGNT + MACULA';
    }
    if (subtitleEl) {
      subtitleEl.textContent = activeLang === 'zh'
        ? (isOT ? '舊約希伯來文 · 形態與句法工作台' : '新約希臘文 · 形態與句法工作台')
        : (isOT ? 'Unified OT Hebrew & NT Greek Morphosyntax Workbench' : 'New Testament Greek · Morphosyntax Workbench');
    }
  }

  function switchTestament(mode, skipHash = false) {
    activeTestament = mode === 'nt' ? 'nt' : 'ot';
    const isOT = activeTestament === 'ot';
    localStorage.setItem(U_TESTAMENT_KEY, activeTestament);

    paneHeb?.classList.toggle('hidden', !isOT);
    paneGrk?.classList.toggle('hidden', isOT);
    hdrOT?.classList.toggle('hidden', !isOT);
    hdrNT?.classList.toggle('hidden', isOT);
    hdrOTProg?.classList.toggle('hidden', !isOT);
    hdrNTProg?.classList.toggle('hidden', isOT);
    barOT?.classList.toggle('hidden', !isOT);
    barNT?.classList.toggle('hidden', isOT);
    modalsHeb?.classList.toggle('hidden', !isOT);
    modalsGrk?.classList.toggle('hidden', isOT);

    if (presetsOT) {
      presetsOT.classList.toggle('hidden', !isOT);
      presetsOT.classList.toggle('2xl:flex', isOT);
    }
    if (presetsNT) {
      presetsNT.classList.toggle('hidden', isOT);
      presetsNT.classList.toggle('2xl:flex', !isOT);
    }

    btnOT?.classList.toggle('is-active', isOT);
    btnOT?.setAttribute('aria-selected', String(isOT));
    btnNT?.classList.toggle('is-active', !isOT);
    btnNT?.setAttribute('aria-selected', String(!isOT));

    updateMasthead();

    const api = getActiveApi();
    if (api) api.ensureLoaded();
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
    updateMasthead();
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

  // Wire cross-testament quick preset strip buttons
  document.querySelectorAll('.unified-preset-btn[data-unified-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [mode, b, c, v] = (btn.getAttribute('data-unified-preset') || '').split(':');
      if (!mode) return;
      if (mode !== activeTestament) switchTestament(mode);
      const api = getActiveApi();
      if (api) api.navigate(Number(b), Number(c), Number(v));
    });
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

  // 3-Tier Display Density ("Depth Slider")
  let activeDepth = deepLink.mode || getDisplayDepth();
  const depthBtns = Array.from(document.querySelectorAll('#depthSlider [data-depth-val]'));

  function applyDepthMode(mode, { persist = false } = {}) {
    if (!['structure', 'preacher', 'student'].includes(mode)) return;
    activeDepth = mode;
    document.body.dataset.depth = mode;
    if (persist) setDisplayDepth(mode);
    depthBtns.forEach(btn => {
      const isAct = btn.getAttribute('data-depth-val') === mode;
      btn.classList.toggle('is-active', isAct);
      btn.setAttribute('aria-selected', String(isAct));
    });
    if (mode === 'student') closeTheologicalDrawer();
    otApi.setDepth(mode);
    ntApi.setDepth(mode);
  }

  depthBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const val = btn.getAttribute('data-depth-val');
      applyDepthMode(val, { persist: true });
    });
  });

  // Pericope range slice bar for deep-links (e.g., ?ref=Eph.2.8-10&mode=preacher)
  const rangeBar = document.getElementById('unifiedRangeBar');
  const rangeLabel = document.getElementById('unifiedRangeLabel');
  const rangePills = document.getElementById('unifiedRangePills');
  const rangeClear = document.getElementById('unifiedRangeClear');

  function renderRangeBar(parsedRef, currentVerse) {
    if (!rangeBar || !rangeLabel || !rangePills) return;
    if (!parsedRef || parsedRef.verseEnd <= parsedRef.verseStart) {
      rangeBar.classList.add('hidden');
      return;
    }
    rangeBar.classList.remove('hidden');
    rangeLabel.textContent = `${parsedRef.bookName} ${parsedRef.chapter}:${parsedRef.verseStart}–${parsedRef.verseEnd}`;
    rangePills.innerHTML = '';
    for (let v = parsedRef.verseStart; v <= parsedRef.verseEnd; v++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isCur = v === currentVerse;
      btn.className = `px-2 py-0.5 rounded font-mono text-[11px] border transition-colors ${isCur ? 'bg-accent text-white border-accent font-semibold' : 'bg-white text-ink border-hairline hover:border-accent hover:text-accent'}`;
      btn.textContent = `v.${v}`;
      btn.addEventListener('click', async () => {
        const api = getActiveApi();
        if (api) await api.navigate(parsedRef.bookId, parsedRef.chapter, v);
        renderRangeBar(parsedRef, v);
      });
      rangePills.appendChild(btn);
    }
  }

  rangeClear?.addEventListener('click', () => {
    rangeBar?.classList.add('hidden');
  });

  // Apply initial depth mode (deep-link does NOT overwrite localStorage!)
  applyDepthMode(activeDepth, { persist: false });

  // Deep-link passage routing (?ref=1Jn.4.7-10&mode=preacher) takes precedence over hash
  if (deepLink.ref) {
    activeTestament = deepLink.ref.testament;
    switchTestament(activeTestament, true);
    const api = getActiveApi();
    if (api) {
      await api.navigate(deepLink.ref.bookId, deepLink.ref.chapter, deepLink.ref.verseStart);
    }
    renderRangeBar(deepLink.ref, deepLink.ref.verseStart);
  } else {
    // Hash routing (#ot / #nt)
    if (window.location.hash === '#nt') activeTestament = 'nt';
    else if (window.location.hash === '#ot') activeTestament = 'ot';
    switchTestament(activeTestament, true);
  }

  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

boot().catch(err => console.error('[SYNTAXIS] Boot error:', err));
