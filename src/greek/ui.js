/**
 * Koine Greek (NT) Morphosyntax Workbench UI (P1–P7 modularized).
 * Imports all pure RMAC, OpenGNT/MorphGNT/MACULA Greek, syntax engine, grading,
 * learning-loop, curriculum, and clause-view engines from /src/greek/* and /src/shared/*.
 */
import { escapeHtml } from '../shared/i18n.js';
import { formatRefsListHtml } from '../shared/refs.js';
import {
  recordCheckEvent,
  updateLeitnerCard,
  idbGetKey,
  idbPutKey,
  idbPruneStaleKeys
} from '../shared/storage.js';
import { collectConfusionHints, findExegeticalGuardrails } from '../shared/confusions.js';
import { getUncoveredFields, rankSuggestedVerses } from '../shared/curriculum.js';
import { renderClauseView as renderSharedClauseView, openTheologicalDrawer } from '../shared/clause-view.js';
import { openParadigmModal } from '../shared/learning-ui.js';
import { decodeRMAC } from './rmac.js';
import {
  MORPHGNT_BOOK_FILES,
  MACULA_GREEK_BOOK_FILES,
  expandTuples,
  indexOpenGntCsv,
  parseMorphGntBook,
  annotateMorphGntDisagreements,
  parseMaculaGreekXmlBook,
  alignMaculaGreekToVerse
} from './data-load.js';
import {
  setGreekTaxonomy,
  setGreekCurated,
  setGreekRulePolicy,
  suggestSyntaxForToken,
  classifyGreekSalience,
  hasPrecedingArticle
} from './engine.js';
import { evaluateMorphMatch, evaluateGreekSyntaxMatch } from './grade.js';

function __byId(prefix, id) {
  return document.getElementById(prefix + id) || document.getElementById(id);
}
function __qsa(scope, sel) {
  const out = [];
  document.querySelectorAll('[data-scope="' + scope + '"]').forEach(root => {
    root.querySelectorAll(sel).forEach(el => out.push(el));
  });
  return out;
}

export function initGreekApp(ctx) {
  const {
    taxonomy: SYNTAX_TAXONOMY,
    curated: CURATED_SYNTAX,
    sources: SOURCES,
    rulePolicy: RULE_POLICY,
    curricula: ALL_CURRICULA,
    isAdmin = false,
    onSyncSelectors = () => {}
  } = ctx;

  setGreekTaxonomy(SYNTAX_TAXONOMY);
  setGreekCurated(CURATED_SYNTAX);
  setGreekRulePolicy(RULE_POLICY);

  const SYNTAX_BY_ID = {};
  for (const [domKey, domObj] of Object.entries(SYNTAX_TAXONOMY || {})) {
    for (const item of (domObj.items || [])) {
      SYNTAX_BY_ID[item.id] = {
        ...item,
        domainKey: domKey,
        domainLabel: domObj.label,
        domainZh: domObj.zh,
        gdntg: domObj.gdntg,
        ggbb: domObj.ggbb,
        porterDomain: domObj.porter
      };
    }
  }

  // P2.7 / P3.2 / P7 caches for MorphGNT SBLGNT and MACULA Greek SBLGNT
  const AUX_IDB_NAME = 'syntaxis_greek_aux_v2';
  const AUX_IDB_STORE = 'books';
  const AUX_VER = `_v${SOURCES.parserVersion || 2}`;
  const morphGntBookCache = {};
  const maculaGreekBookCache = {};
  const verseAlignmentCache = {}; // vk -> { clauseMap, clauses, alignmentRate }

  let activeCurriculumId = '';
  let activeCurriculumChapter = 0;

    const OPENGNT_BUILTIN = {"nt_structure":{"40":[25,23,17,25,48,34,29,34,38,42,30,50,58,36,39,28,27,35,30,34,46,46,39,51,46,75,66,20],"41":[45,28,35,41,43,56,37,38,50,52,33,44,37,72,47,20],"42":[80,52,38,44,39,49,50,56,62,42,54,59,35,35,32,31,37,43,48,47,38,71,56,53],"43":[51,25,36,54,47,71,53,59,41,42,57,50,38,31,27,33,26,40,42,31,25],"44":[26,47,26,37,42,15,60,40,43,48,30,25,52,28,41,40,34,28,40,38,40,30,35,27,27,32,44,31],"45":[32,29,31,25,21,23,25,39,33,21,36,21,14,23,33,27],"46":[31,16,23,21,13,20,40,13,27,33,34,31,13,40,58,24],"47":[24,17,18,18,21,18,16,24,15,18,33,21,13],"48":[24,21,29,31,26,18],"49":[23,22,21,32,33,24],"50":[30,30,21,23],"51":[29,23,25,18],"52":[10,20,13,18,28],"53":[12,17,18],"54":[20,15,16,16,25,21],"55":[18,26,17,22],"56":[16,15,15],"57":[25],"58":[14,18,19,16,14,20,28,13,28,39,40,29,25],"59":[27,26,18,17,20],"60":[25,25,22,19,14],"61":[21,22,18],"62":[10,29,24,21,21],"63":[13],"64":[15],"65":[25],"66":[20,29,22,11,14,17,17,13,21,11,19,18,18,20,8,21,18,24,21,15,27,21]},"builtin_verses":{}};
    const MACULA_CLAUSE_TRIAL = {"62:4:8":{"0":{"word":"ὁ","macula_id":"","clause_id":"mcl_485","clause_rule":"DetCL","role":"s"},"1":{"word":"μὴ","macula_id":"","clause_id":"mcl_486","clause_rule":"ADV-V","role":"adv"},"2":{"word":"ἀγαπῶν","macula_id":"","clause_id":"mcl_486","clause_rule":"ADV-V","role":"v"},"3":{"word":"οὐκ","macula_id":"","clause_id":"mcl_484","clause_rule":"","role":"adv"},"4":{"word":"ἔγνω","macula_id":"","clause_id":"mcl_484","clause_rule":"","role":"v"},"5":{"word":"τὸν","macula_id":"","clause_id":"mcl_484","clause_rule":"","role":"o"},"6":{"word":"Θεόν","macula_id":"","clause_id":"mcl_484","clause_rule":"","role":"o"},"7":{"word":"ὅτι","macula_id":"","clause_id":"mcl_487","clause_rule":"sub-CL","role":"adv"},"8":{"word":"ὁ","macula_id":"","clause_id":"mcl_488","clause_rule":"S-P-VC","role":"s"},"9":{"word":"Θεὸς","macula_id":"","clause_id":"mcl_488","clause_rule":"S-P-VC","role":"s"},"10":{"word":"ἀγάπη","macula_id":"","clause_id":"mcl_488","clause_rule":"S-P-VC","role":"p"},"11":{"word":"ἐστίν","macula_id":"","clause_id":"mcl_488","clause_rule":"S-P-VC","role":"vc"}}};

    const NT_BOOKS = [
      { id: 40, en: 'Matthew', zh: '馬太福音', abbr: 'Matt' },
      { id: 41, en: 'Mark', zh: '馬可福音', abbr: 'Mark' },
      { id: 42, en: 'Luke', zh: '路加福音', abbr: 'Luke' },
      { id: 43, en: 'John', zh: '約翰福音', abbr: 'John' },
      { id: 44, en: 'Acts', zh: '使徒行傳', abbr: 'Acts' },
      { id: 45, en: 'Romans', zh: '羅馬書', abbr: 'Rom' },
      { id: 46, en: '1 Corinthians', zh: '哥林多前書', abbr: '1 Cor' },
      { id: 47, en: '2 Corinthians', zh: '哥林多後書', abbr: '2 Cor' },
      { id: 48, en: 'Galatians', zh: '加拉太書', abbr: 'Gal' },
      { id: 49, en: 'Ephesians', zh: '以弗所書', abbr: 'Eph' },
      { id: 50, en: 'Philippians', zh: '腓立比書', abbr: 'Phil' },
      { id: 51, en: 'Colossians', zh: '歌羅西書', abbr: 'Col' },
      { id: 52, en: '1 Thessalonians', zh: '帖撒羅尼迦前書', abbr: '1 Thess' },
      { id: 53, en: '2 Thessalonians', zh: '帖撒羅尼迦後書', abbr: '2 Thess' },
      { id: 54, en: '1 Timothy', zh: '提摩太前書', abbr: '1 Tim' },
      { id: 55, en: '2 Timothy', zh: '提摩太後書', abbr: '2 Tim' },
      { id: 56, en: 'Titus', zh: '提多書', abbr: 'Titus' },
      { id: 57, en: 'Philemon', zh: '腓利門書', abbr: 'Phlm' },
      { id: 58, en: 'Hebrews', zh: '希伯來書', abbr: 'Heb' },
      { id: 59, en: 'James', zh: '雅各書', abbr: 'Jas' },
      { id: 60, en: '1 Peter', zh: '彼得前書', abbr: '1 Pet' },
      { id: 61, en: '2 Peter', zh: '彼得後書', abbr: '2 Pet' },
      { id: 62, en: '1 John', zh: '約翰一書', abbr: '1 John' },
      { id: 63, en: '2 John', zh: '約翰二書', abbr: '2 John' },
      { id: 64, en: '3 John', zh: '約翰三書', abbr: '3 John' },
      { id: 65, en: 'Jude', zh: '猶大書', abbr: 'Jude' },
      { id: 66, en: 'Revelation', zh: '啟示錄', abbr: 'Rev' }
    ];

    // =========================================================================
    // 2. BILINGUAL UI DICTIONARY (EN / 繁體中文)
    // =========================================================================
    const I18N = {
      en: {
        subtitle: 'Zero-AI-Credit Greek Morphosyntax Workbench',
        uploadBtn: 'Import OpenGNT',
        textbookIndex: 'Syntax Index',
        book: 'Book', ch: 'Ch', vs: 'Vs', presets: 'Presets:',
        revealAll: 'Show All Suggested Answers',
        hideAll: 'Hide Suggested Answers',
        reset: 'Reset',
        exportCsv: 'Export CSV',
        parsedProgress: 'Parsed:',
        accuracy: 'Accuracy:',
        ribbonHint: 'Click any Greek word above or any column in the morph chart below to parse it step-by-step and classify its syntax usage.',
        lemma: 'Lemma:',
        step1Title: 'Hierarchical Morphology Parsing',
        autoParseBtn: 'Fill Parsing (Focus on Syntax)',
        lblPos: 'Part of Speech',
        step2Title: 'Syntax Usage (Going Deeper & Wallace)',
        lblSyntaxDomain: 'Syntax Domain',
        lblSyntaxUse: 'Specific Syntactical Usage',
        checkBtn: 'Check My Parsing',
        showAnswerBtn: 'Show Suggested Answer',
        chartTitle: 'Verse Morphosyntax Chart',
        chartSub: '(1 Peter Morph Chart Format)',
        legendOk: 'Verified', legendActive: 'Active', legendDraft: 'Draft',
        notesTitle: 'Verse Translation, Paraphrase & Exegetical Notes',
        notesSaved: 'Auto-saved locally in browser · Included in CSV export',
        lblTranslation: 'Literal Translation',
        lblParaphrase: 'Exegetical Paraphrase',
        lblChinese: 'Chinese Rendering (中文譯文)',
        lblMessage: 'Theological / Exegetical Note',
        modalTitle: 'Intermediate Greek Syntax Index',
        modalSub: 'Cross-referenced to Going Deeper with New Testament Greek (Ch. 2-13) and Wallace GGBB (1996)',
        quizHidden: 'Practice Mode: Gloss Hidden',
        quizShown: 'Reference Mode: Gloss Visible',
        layoutHoriz: 'Horizontal Chart',
        layoutVert: 'Vertical Table',
        rowGreek: 'Greek Word', rowLemma: 'Lemma', rowGloss: 'English Gloss',
        rowPos: 'Part of Speech', rowTense: 'Tense', rowMood: 'Mood', rowVoice: 'Voice',
        rowCase: 'Case', rowGender: 'Gender', rowNumber: 'Number', rowPerson: 'Person',
        rowSyntax: 'Syntactical Use', rowLocator: 'Textbook Locator'
      },
      zh: {
        subtitle: '免 AI 點數新約希臘文形態與句法互動工作台',
        uploadBtn: '匯入 OpenGNT',
        textbookIndex: '句法索引',
        book: '書卷', ch: '章', vs: '節', presets: '精選經文:',
        revealAll: '顯示全部建議答案',
        hideAll: '隱藏建議答案',
        reset: '重設本節',
        exportCsv: '匯出 CSV',
        parsedProgress: '已完成:',
        accuracy: '形態準確率:',
        ribbonHint: '點擊上方任一希臘文字詞，或下方表格中的任一欄位，即可進行階層式形態拆解與句法判別。',
        lemma: '原型:',
        step1Title: '階層式形態分析 (Morphology)',
        autoParseBtn: '自動填入形態（專攻句法）',
        lblPos: '詞類 (Part of Speech)',
        step2Title: '句法功用 (Going Deeper & Wallace)',
        lblSyntaxDomain: '句法範疇 (Domain)',
        lblSyntaxUse: '具體句法分類 (Usage)',
        checkBtn: '核對我的分析',
        showAnswerBtn: '顯示建議答案與書目',
        chartTitle: '經文形態與句法對照表',
        chartSub: '（彼得前書 Morph Chart 格式）',
        legendOk: '已核對', legendActive: '選取中', legendDraft: '作答中',
        notesTitle: '經文直譯、意譯與釋經筆記',
        notesSaved: '自動儲存在本機瀏覽器 · 匯出 CSV 時一併包含',
        lblTranslation: '英文直譯 (Translation)',
        lblParaphrase: '釋經意譯 (Paraphrase)',
        lblChinese: '中文譯文 (Chinese)',
        lblMessage: '神學與釋經筆記 (Message)',
        modalTitle: '中級希臘文句法總覽索引',
        modalSub: '完整對照 Going Deeper with New Testament Greek (Ch. 2-13) 與 Wallace GGBB (1996)',
        quizHidden: '練習模式：隱藏字義',
        quizShown: '參考模式：顯示字義',
        layoutHoriz: '橫向對照表',
        layoutVert: '直向列表',
        rowGreek: '希臘文原文', rowLemma: '字根原型', rowGloss: '英文字義',
        rowPos: '詞類', rowTense: '時態', rowMood: '語氣', rowVoice: '語態',
        rowCase: '格位', rowGender: '詞性', rowNumber: '單複數', rowPerson: '人稱',
        rowSyntax: '句法功用', rowLocator: '教科書章節頁碼'
      }
    };


    const state = {
      lang: 'en',
      depth: 'student',
      book: 60,      // Default: 1 Peter 1:1 (matches attached 1 Peter Morph Chart!)
      chapter: 1,
      verse: 1,
      selectedWordIdx: 0,
      quizMode: true,          // Hide gloss until checked/revealed
      layout: 'horizontal',    // 'horizontal' (1 Peter Morph Chart) or 'vertical'
      revealAll: false,
      fullDbLoaded: false,
      fullVerseMap: null,      // Map<"b:c:v", Array<compactTuple>> when full OpenGNT loaded
      // Per-verse student answers: { "60:1:1": { words: { 0: { pos, tense, mood, voice, caseVal, gender, number, person, syntaxDomain, syntaxUse, checked, revealed } }, notes: { trans, para, zh, msg } } }
      work: {}
    };

    // Load saved local work safely
    try {
      const saved = localStorage.getItem('syntaxis_opengnt_work_v1');
      if (saved) state.work = JSON.parse(saved);
    } catch (e) { /* sandbox storage fallback */ }

    function saveWork() {
      try {
        localStorage.setItem('syntaxis_opengnt_work_v1', JSON.stringify(state.work));
      } catch (e) { /* ignore quota/sandbox errors */ }
    }

    function verseKey(b = state.book, c = state.chapter, v = state.verse) {
      return `${b}:${c}:${v}`;
    }

    function getVerseWork(vk = verseKey()) {
      if (!state.work[vk]) {
        state.work[vk] = { words: {}, notes: { trans: '', para: '', zh: '', msg: '' } };
      }
      return state.work[vk];
    }

    function getWordWork(idx, vk = verseKey()) {
      const vw = getVerseWork(vk);
      if (!vw.words[idx]) {
        vw.words[idx] = {
          pos: '', tense: '-', mood: '-', voice: '-', caseVal: '-', gender: '-', number: '-', person: '-',
          syntaxDomain: '', syntaxUse: '', checked: false, revealed: false
        };
      }
      return vw.words[idx];
    }

    function expandTuples(tuples) {
      return (tuples || []).map((t, i) => ({
        idx: i,
        word: t[0] || '',
        lemma: t[1] || '',
        rmac: t[2] || '',
        strongs: t[3] || '',
        gloss: t[4] || '',
        itGloss: t[5] || '',
        translit: t[6] || '',
        ln: t[7] || '',
        clause: t[8] || '',
        pmPre: t[9] || '',
        pmPost: t[10] || '',
        morph: decodeRMAC(t[2] || '')
      }));
    }

    function getCurrentTokens() {
      const vk = verseKey();
      if (state.fullDbLoaded && state.fullVerseMap && state.fullVerseMap.has(vk)) {
        return expandTuples(state.fullVerseMap.get(vk));
      }
      if (OPENGNT_BUILTIN.builtin_verses[vk]) {
        return expandTuples(OPENGNT_BUILTIN.builtin_verses[vk]);
      }
      return null; // Not in built-in; requires full OpenGNT load
    }

    // Parse raw OpenGNT_version3_3.csv text into fullVerseMap
    function indexOpenGntCsv(csvText) {
      const map = new Map();
      const lines = csvText.split(/\r?\n/);
      const stripB = s => s.trim().replace(/^〔/, '').replace(/〕$/, '');
      let tokenCount = 0;

      for (let i = 1; i < lines.length; i++) {
        const line = lines[i];
        if (!line) continue;
        const cols = line.split('\t');
        if (cols.length < 12) continue;
        const first = cols[0].trim();
        if (!/^\d+$/.test(first)) continue;

        const bcv = stripB(cols[6]).split(/[｜|]/);
        if (bcv.length < 3) continue;
        const key = `${parseInt(bcv[0], 10)}:${parseInt(bcv[1], 10)}:${parseInt(bcv[2], 10)}`;
        const gk = stripB(cols[7]).split(/[｜|]/);
        const lex = stripB(cols[8]).split(/[｜|]/);
        const tr = stripB(cols[9]).split(/[｜|]/);
        const gl = stripB(cols[10]).split(/[｜|]/);
        const pm = stripB(cols[11]).split(/[｜|]/);

        let arr = map.get(key);
        if (!arr) {
          arr = [];
          map.set(key, arr);
        }
        arr.push([
          (gk[2] || '').trim(),
          (gk[3] || '').trim(),
          (gk[4] || '').trim(),
          (gk[5] || '').trim(),
          (gl[0] || '').trim(),
          (gl[1] || '').trim(),
          (tr[1] || '').trim(),
          (lex[4] || '').trim(),
          (cols[3] || '').trim(),
          (pm[0] || '').trim(),
          (pm[1] || '').trim()
        ]);
        tokenCount++;
      }
      return { map, tokenCount };
    }

    // IndexedDB helpers (wrapped in try/catch for sandbox safety)
    function idbGetCsv() {
      return new Promise(resolve => {
        try {
          const req = indexedDB.open('SyntaxisOpenGNT_DB', 1);
          req.onupgradeneeded = e => { e.target.result.createObjectStore('files'); };
          req.onsuccess = e => {
            const db = e.target.result;
            const tx = db.transaction('files', 'readonly');
            const get = tx.objectStore('files').get('opengnt_v3_csv');
            get.onsuccess = () => resolve(get.result || null);
            get.onerror = () => resolve(null);
          };
          req.onerror = () => resolve(null);
        } catch (e) { resolve(null); }
      });
    }

    function idbPutCsv(csvText) {
      return new Promise(resolve => {
        try {
          const req = indexedDB.open('SyntaxisOpenGNT_DB', 1);
          req.onupgradeneeded = e => { e.target.result.createObjectStore('files'); };
          req.onsuccess = e => {
            const db = e.target.result;
            const tx = db.transaction('files', 'readwrite');
            tx.objectStore('files').put(csvText, 'opengnt_v3_csv');
            tx.oncomplete = () => resolve(true);
            tx.onerror = () => resolve(false);
          };
          req.onerror = () => resolve(false);
        } catch (e) { resolve(false); }
      });
    }

    let toastTimer = null;
    function showToast(msg, tone = 'dark') {
      const el = __byId('grk-', 'toast');
      if (!el) return;
      el.textContent = msg;
      el.className = 'fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg text-xs font-medium shadow-lg transition-all ' +
        (tone === 'error' || tone === 'err' ? 'bg-red-800 text-white' :
         tone === 'warn' ? 'bg-amber-800 text-white' :
         tone === 'ok' ? 'bg-emerald-800 text-white' : 'bg-zinc-900 text-white');
      el.classList.remove('hidden');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
    }

    function setDbProgress(visible, text = '', pct = 0) {
      const wrap = __byId('grk-', 'dbProgressWrap');
      wrap.classList.toggle('hidden', !visible);
      if (text) __byId('grk-', 'dbProgressText').textContent = text;
      __byId('grk-', 'dbProgressBar').style.width = `${pct}%`;
    }

    async function loadFullOpenGNT(autoTriggered = false) {
      if (state.fullDbLoaded) return true;
      setDbProgress(true, 'Checking browser cache for OpenGNT v3.3...', 10);

      // 1. Check IndexedDB cache
      const cachedCsv = await idbGetCsv();
      if (cachedCsv) {
        setDbProgress(true, 'Indexing cached OpenGNT (138,013 words)...', 75);
        await new Promise(r => setTimeout(r, 30));
        const { map, tokenCount } = indexOpenGntCsv(cachedCsv);
        state.fullVerseMap = map;
        state.fullDbLoaded = true;
        setDbProgress(false);
        updateDbStatusUI(tokenCount);
        showToast(`Loaded ${tokenCount.toLocaleString()} words across all 27 NT books from local cache.`);
        renderAll();
        return true;
      }

      // 2. Fetch OpenGNT_BASE_TEXT.zip via CORS from GitHub / jsDelivr
      const urls = [
        '${SOURCES.opengnt.url.replace("{ref}", SOURCES.opengnt.ref)}',
        'https://cdn.jsdelivr.net/gh/eliranwong/OpenGNT@master/OpenGNT_BASE_TEXT.zip'
      ];
      let arrayBuf = null;
      for (let i = 0; i < urls.length; i++) {
        try {
          setDbProgress(true, `Downloading OpenGNT_BASE_TEXT.zip (8 MB, source ${i + 1}/2)...`, 25 + i * 15);
          const resp = await fetch(urls[i]);
          if (resp.ok) {
            arrayBuf = await resp.arrayBuffer();
            break;
          }
        } catch (err) {
          // Try next mirror
        }
      }

      if (!arrayBuf) {
        setDbProgress(false);
        showToast('Could not fetch OpenGNT from the live API right now. You can retry or import OpenGNT_BASE_TEXT.zip locally.', 'warn');
        return false;
      }

      try {
        setDbProgress(true, 'Unzipping OpenGNT_version3_3.csv in browser...', 65);
        await new Promise(r => setTimeout(r, 30));
        const unzipped = fflate.unzipSync(new Uint8Array(arrayBuf));
        const csvKey = Object.keys(unzipped).find(k => k.endsWith('.csv') && !k.startsWith('__MACOSX'));
        if (!csvKey) throw new Error('CSV not found inside archive');
        const csvText = new TextDecoder('utf-8').decode(unzipped[csvKey]);

        setDbProgress(true, 'Indexing all 27 NT books (138,013 words)...', 85);
        await new Promise(r => setTimeout(r, 30));
        const { map, tokenCount } = indexOpenGntCsv(csvText);
        state.fullVerseMap = map;
        state.fullDbLoaded = true;
        idbPutCsv(csvText); // cache asynchronously
        setDbProgress(false);
        updateDbStatusUI(tokenCount);
        showToast(`OpenGNT v3.3 ready: ${tokenCount.toLocaleString()} Greek words across all 27 NT books!`);
        renderAll();
        return true;
      } catch (err) {
        setDbProgress(false);
        showToast('Error extracting OpenGNT archive. Please try again or import the CSV.', 'err');
        return false;
      }
    }

    function updateDbStatusUI(tokenCount = 138013) {
      const lbl = __byId('grk-', 'dbStatusLabel');
      const btn = __byId('grk-', 'btnLoadFullDb');
      if (state.fullDbLoaded) {
        lbl.textContent = `Full OpenGNT: ${tokenCount.toLocaleString()} Words · 27 Books`;
        btn.classList.add('border-emerald-300', 'bg-emerald-50', 'text-emerald-800');
      } else {
        lbl.textContent = 'Live API · 27-Book NT (OpenGNT)';
      }
    }


    // =========================================================================
    function initSelectors() {
      const selBook = __byId('grk-', 'selBook');
      if (selBook) {
        selBook.innerHTML = NT_BOOKS.map(b => {
          const label = state.lang === 'zh' ? `${b.zh} (${b.abbr})` : b.en;
          return `<option value="${b.id}">${label}</option>`;
        }).join('');
        selBook.value = String(state.book);
      }
      populateChapters();
    }

    function populateChapters() {
      const selCh = __byId('grk-', 'selChapter');
      const chCounts = OPENGNT_BUILTIN.nt_structure[String(state.book)] || [1];
      if (selCh) {
        selCh.innerHTML = chCounts.map((_, i) => `<option value="${i + 1}">${i + 1}</option>`).join('');
      }
      if (state.chapter > chCounts.length) state.chapter = 1;
      if (selCh) selCh.value = String(state.chapter);
      populateVerses();
    }

    function populateVerses() {
      const selVs = __byId('grk-', 'selVerse');
      const chCounts = OPENGNT_BUILTIN.nt_structure[String(state.book)] || [1];
      const maxV = chCounts[state.chapter - 1] || 1;
      if (selVs) {
        selVs.innerHTML = Array.from({ length: maxV }, (_, i) => {
          const v = i + 1;
          return `<option value="${v}">${v}</option>`;
        }).join('');
      }
      if (state.verse > maxV) state.verse = 1;
      if (selVs) selVs.value = String(state.verse);
    }

    async function navigateVerse(b, c, v) {
      state.book = b;
      state.chapter = c;
      state.verse = v;
      state.selectedWordIdx = 0;
      state.revealAll = false;
      const selBook = __byId('grk-', 'selBook');
      if (selBook) selBook.value = String(b);
      populateChapters();
      const selCh = __byId('grk-', 'selChapter');
      if (selCh) selCh.value = String(c);
      populateVerses();
      const selVs = __byId('grk-', 'selVerse');
      if (selVs) selVs.value = String(v);

      if (!getCurrentTokens()) {
        const ok = await loadFullOpenGNT(true);
        if (!ok) {
          renderMissingVerseNotice();
          return;
        }
      }
      renderAll();
    }

    function stepVerse(delta) {
      const chCounts = OPENGNT_BUILTIN.nt_structure[String(state.book)] || [1];
      let b = state.book, c = state.chapter, v = state.verse + delta;
      const maxV = chCounts[c - 1] || 1;
      if (v < 1) {
        if (c > 1) {
          c--;
          v = chCounts[c - 1];
        } else if (b > 40) {
          b--;
          const prevChs = OPENGNT_BUILTIN.nt_structure[String(b)];
          c = prevChs.length;
          v = prevChs[c - 1];
        } else {
          return;
        }
      } else if (v > maxV) {
        if (c < chCounts.length) {
          c++;
          v = 1;
        } else if (b < 66) {
          b++;
          c = 1;
          v = 1;
        } else {
          return;
        }
      }
      navigateVerse(b, c, v);
    }

    const POS_OPTIONS = [
      '', 'Verb', 'Noun', 'Article', 'Adjective', 'Pronoun',
      'Preposition', 'Conjunction', 'Adverb', 'Particle', 'Interjection',
      'Indeclinable (Hebrew)', 'Indeclinable (Aramaic)'
    ];

    function buildSelectHtml(id, label, options, currentVal) {
      const opts = options.map(o => {
        const val = typeof o === 'string' ? o : o.v;
        const txt = typeof o === 'string' ? (o || 'Select...') : o.t;
        return `<option value="${val}" ${val === currentVal ? 'selected' : ''}>${txt}</option>`;
      }).join('');
      return `
        <div>
          <label for="${id}" class="block text-[10px] font-mono uppercase text-muted mb-1">${label}</label>
          <select id="${id}" class="w-full text-xs bg-paper border border-hairline rounded-md px-2 py-1.5 text-ink">${opts}</select>
        </div>
      `;
    }

    function renderDynamicMorphFields(wState) {
      const container = __byId('grk-', 'dynamicMorphFields');
      const pos = wState.pos;
      let html = '';

      if (pos === 'Verb') {
        html += buildSelectHtml('dropMood', 'Mood', ['-', 'Indicative', 'Subjunctive', 'Imperative', 'Optative', 'Infinitive', 'Participle'], wState.mood);
        html += buildSelectHtml('dropTense', 'Tense', ['-', 'Present', 'Imperfect', 'Future', 'Aorist', 'Perfect', 'Pluperfect'], wState.tense);
        html += buildSelectHtml('dropVoice', 'Voice', ['-', 'Active', 'Middle', 'Passive', 'Middle/Passive', 'Middle Deponent', 'Passive Deponent', 'Mid/Pass Deponent'], wState.voice);
        if (wState.mood === 'Participle') {
          html += buildSelectHtml('dropCase', 'Case', ['-', 'Nominative', 'Genitive', 'Dative', 'Accusative', 'Vocative'], wState.caseVal);
          html += buildSelectHtml('dropNumber', 'Number', ['-', 'Singular', 'Plural'], wState.number);
          html += buildSelectHtml('dropGender', 'Gender', ['-', 'Masculine', 'Feminine', 'Neuter'], wState.gender);
        } else if (wState.mood && wState.mood !== 'Infinitive' && wState.mood !== '-') {
          html += buildSelectHtml('dropPerson', 'Person', ['-', '1st Person', '2nd Person', '3rd Person'], wState.person);
          html += buildSelectHtml('dropNumber', 'Number', ['-', 'Singular', 'Plural'], wState.number);
        }
      } else if (['Noun', 'Article', 'Adjective', 'Pronoun'].includes(pos)) {
        html += buildSelectHtml('dropCase', 'Case', ['-', 'Nominative', 'Genitive', 'Dative', 'Accusative', 'Vocative'], wState.caseVal);
        html += buildSelectHtml('dropNumber', 'Number', ['-', 'Singular', 'Plural'], wState.number);
        html += buildSelectHtml('dropGender', 'Gender', ['-', 'Masculine', 'Feminine', 'Neuter'], wState.gender);
        if (pos === 'Pronoun') {
          html += buildSelectHtml('dropPerson', 'Person', ['-', '1st Person', '2nd Person', '3rd Person'], wState.person);
        }
      } else if (pos) {
        html = `<div class="col-span-full text-xs text-muted bg-paper border border-hairline rounded-md px-3 py-2">Indeclinable form (${pos}). Proceed directly to Syntax Usage below.</div>`;
      } else {
        html = `<div class="col-span-full text-xs text-muted bg-paper border border-dashed border-hairline rounded-md px-3 py-2">Choose a Part of Speech above to unlock hierarchical parsing fields.</div>`;
      }

      container.innerHTML = html;

      // Wire listeners on newly rendered selects
      const bindField = (elId, key) => {
        const el = __byId('grk-', elId);
        if (!el) return;
        el.addEventListener('change', () => {
          const cur = getWordWork(state.selectedWordIdx);
          cur[key] = el.value;
          if (key === 'mood') {
            if (el.value === 'Participle') { cur.person = '-'; }
            else if (el.value === 'Infinitive') { cur.person = '-'; cur.caseVal = '-'; cur.gender = '-'; cur.number = '-'; }
            else { cur.caseVal = '-'; cur.gender = '-'; }
            renderDynamicMorphFields(cur);
          }
          autoSyncSyntaxDomain(cur);
          saveWork();
          renderMorphChart();
        });
      };
      bindField('dropMood', 'mood');
      bindField('dropTense', 'tense');
      bindField('dropVoice', 'voice');
      bindField('dropCase', 'caseVal');
      bindField('dropNumber', 'number');
      bindField('dropGender', 'gender');
      bindField('dropPerson', 'person');
    }

    function inferDomainFromMorph(m) {
      if (m.pos === 'Verb') {
        if (m.mood === 'Participle') return 'participle';
        if (m.mood === 'Infinitive') return 'infinitive';
        if (['Subjunctive', 'Imperative', 'Optative'].includes(m.mood)) return 'verb_non_ind';
        return 'verb_indicative';
      }
      if (m.pos === 'Article') return 'article';
      if (m.pos === 'Adjective') return 'adjective';
      if (m.pos === 'Pronoun') return 'pronoun';
      if (m.pos === 'Preposition') return 'preposition';
      if (['Conjunction', 'Adverb', 'Particle', 'Interjection'].includes(m.pos)) return 'conjunction';
      if (m.caseVal === 'Nominative') return 'nominative';
      if (m.caseVal === 'Vocative') return 'vocative';
      if (m.caseVal === 'Genitive') return 'genitive';
      if (m.caseVal === 'Dative') return 'dative';
      if (m.caseVal === 'Accusative') return 'accusative';
      return '';
    }

    function autoSyncSyntaxDomain(wState) {
      const inferred = inferDomainFromMorph(wState);
      if (inferred && !wState.syntaxDomain) {
        wState.syntaxDomain = inferred;
        renderSyntaxDropdowns(wState);
      }
    }

    function renderSyntaxDropdowns(wState) {
      const domSel = __byId('grk-', 'dropSyntaxDomain');
      const useSel = __byId('grk-', 'dropSyntaxUse');
      const preview = __byId('grk-', 'selectedSyntaxPreview');

      domSel.innerHTML = `<option value="">-- Select Syntax Domain --</option>` +
        Object.entries(SYNTAX_TAXONOMY).map(([k, obj]) => {
          const txt = state.lang === 'zh' ? `${obj.zh} · ${obj.gdntg}` : `${obj.label} (${obj.gdntg.replace('Going Deeper, ', '')})`;
          return `<option value="${k}" ${k === wState.syntaxDomain ? 'selected' : ''}>${txt}</option>`;
        }).join('');

      if (wState.syntaxDomain && SYNTAX_TAXONOMY[wState.syntaxDomain]) {
        const items = SYNTAX_TAXONOMY[wState.syntaxDomain].items;
        useSel.innerHTML = `<option value="">-- Select Specific Usage --</option>` +
          items.map(it => {
            const txt = state.lang === 'zh' ? `${it.zh} (${it.name})` : it.name;
            return `<option value="${it.id}" ${it.id === wState.syntaxUse ? 'selected' : ''}>${txt}</option>`;
          }).join('');
        useSel.disabled = false;
      } else {
        useSel.innerHTML = `<option value="">Choose a Syntax Domain first...</option>`;
        useSel.disabled = true;
      }

      if (wState.syntaxUse && SYNTAX_BY_ID[wState.syntaxUse]) {
        const item = SYNTAX_BY_ID[wState.syntaxUse];
        preview.classList.remove('hidden');
        preview.innerHTML = `<strong class="text-ink">${item.name}:</strong> ${item.key} <span class="block mt-1 font-mono text-[11px] text-accent">${item.gd} · Wallace ${item.gg}</span>`;
      } else {
        preview.classList.add('hidden');
      }
    }

    // =========================================================================
    // 11. GRADING & SUGGESTED ANSWER RENDERING
    // =========================================================================
    function evaluateMorphMatch(wState, actual) {
      const fields = ['pos'];
      if (actual.pos === 'Verb') {
        fields.push('mood', 'tense', 'voice');
        if (actual.mood === 'Participle') fields.push('caseVal', 'number', 'gender');
        else if (actual.mood !== 'Infinitive') fields.push('person', 'number');
      } else if (['Noun', 'Article', 'Adjective', 'Pronoun'].includes(actual.pos)) {
        if (actual.caseVal !== '-') fields.push('caseVal');
        if (actual.number !== '-') fields.push('number');
        if (actual.gender !== '-') fields.push('gender');
        if (actual.person !== '-') fields.push('person');
      }
      let correct = 0;
      const details = {};
      for (const f of fields) {
        const isDeponentEquiv = (f === 'voice' && wState[f] && actual[f] && (
          (actual[f].includes('Deponent') && (wState[f] === 'Middle' || wState[f] === 'Passive' || wState[f] === 'Middle/Passive' || wState[f] === actual[f]))
        ));
        const ok = (wState[f] === actual[f]) || isDeponentEquiv;
        details[f] = ok;
        if (ok) correct++;
      }
      return { correct, total: fields.length, allOk: correct === fields.length, details };
    }

    function getVerseClauseData(b = state.book, c = state.chapter, v = state.verse) {
      const k = `${b}:${c}:${v}`;
      return (typeof MACULA_CLAUSE_TRIAL !== 'undefined' && MACULA_CLAUSE_TRIAL[k]) ? MACULA_CLAUSE_TRIAL[k] : null;
    }

    function getSuggestionFor(tokens, idx) {
      return suggestSyntaxForToken(tokens, idx, state.book, state.chapter, state.verse, {
        clauseData: getVerseClauseData(state.book, state.chapter, state.verse)
      });
    }

    function formatSuggestionStatus(sug) {
      if (!sug) return state.lang === 'zh' ? '無建議' : 'No suggestion';
      if (sug.status === 'checked') return state.lang === 'zh' ? '已審核 (Checked)' : 'Checked';
      if (sug.mode === 'options') return state.lang === 'zh' ? '規則推測（僅列選項）' : 'Rule-based guess (options)';
      return state.lang === 'zh' ? '規則推測' : 'Rule-based guess';
    }

    function formatSuggestionShort(sug) {
      if (!sug) return state.lang === 'zh' ? '無建議' : 'No suggestion';
      if (sug.mode === 'single' && sug.primary) {
        return state.lang === 'zh' ? `${sug.primary.name} (${sug.primary.zh})` : sug.primary.name;
      }
      if (sug.mode === 'options' && sug.options && sug.options.length) {
        const prefix = state.lang === 'zh' ? '候選：' : 'Options: ';
        return prefix + sug.options.slice(0, 3).map(o => o.name).join(' / ') + (sug.options.length > 3 ? ' …' : '');
      }
      return state.lang === 'zh' ? '無建議' : 'No suggestion';
    }

    function openReportModal(tok, sug, wState) {
      const bookObj = NT_BOOKS.find(b => b.id === state.book);
      const refStr = `${bookObj ? bookObj.en : state.book} ${state.chapter}:${state.verse}`;
      const statusStr = !sug ? 'No suggestion' : (sug.status === 'checked' ? 'Checked' : (sug.mode === 'options' ? 'Rule-based guess (options)' : 'Rule-based guess'));
      const sugStr = !sug ? 'None' : (sug.primary ? `${sug.primary.id} (${sug.primary.name})` : (sug.options || []).map(o => o.id).join(', '));
      const studentStr = wState && wState.syntaxUse && SYNTAX_BY_ID[wState.syntaxUse] ? `${wState.syntaxUse} (${SYNTAX_BY_ID[wState.syntaxUse].name})` : '(blank)';
      const ruleId = sug ? (sug.ruleId || 'unknown') : 'none';
      const reportText = [
        `Passage: ${refStr} (token #${tok.idx + 1}, index ${tok.idx})`,
        `Word: ${tok.word} | Lemma: ${tok.lemma} | RMAC: ${tok.rmac}`,
        `Status: ${statusStr}`,
        `Rule ID: ${ruleId}`,
        `App Suggestion: ${sugStr}`,
        `Student Selection: ${studentStr}`,
        `Expected Usage & Reason: `
      ].join('\n');

      const box = __byId('grk-', 'reportPayloadBox');
      const ghLink = __byId('grk-', 'btnGithubIssue');
      if (box) box.value = reportText;
      if (ghLink) {
        const title = encodeURIComponent(`[Syntax Report] ${refStr} — ${tok.word} (${ruleId})`);
        const body = encodeURIComponent(reportText);
        ghLink.href = `https://github.com/shmuel310/syntaxis/issues/new?title=${title}&body=${body}`;
      }
      const modal = __byId('grk-', 'reportModal');
      if (modal) modal.classList.remove('hidden');
    }

    function renderAnswerFeedback(tok, wState, tokens) {
      const __vk = `${state.book}:${state.chapter}:${state.verse}`;
      const __aligned = verseAlignmentCache[__vk];
      const __sug = suggestSyntaxForToken(tokens, state.selectedWordIdx, state.book, state.chapter, state.verse, { clauseMap: __aligned?.clauseMap || null });
      const __mRes = evaluateMorphMatch(wState, tok.morph, tok.morphAlt || null);
      const __hints = collectConfusionHints('grc', __mRes.results || {}, tok.morph, wState);
      const __extra = [];
      if (tok.sourcesDisagree) {
        __extra.push(`<div class="mt-2 px-2.5 py-1.5 rounded bg-orange-50 border border-orange-300 text-xs text-orange-900 flex items-center justify-between gap-2"><span><strong>Sources disagree:</strong> OpenGNT <code>${escapeHtml(tok.rmac)}</code> vs MorphGNT <code>${escapeHtml(tok.morphAlt?.code || '')}</code> (either accepted)</span><button type="button" onclick="document.getElementById('grk-btnReportSug')?.click()" class="underline font-medium">Disputed parsing</button></div>`);
      }
      if (__sug && __sug.tier === 'derived') {
        const __synEval = evaluateGreekSyntaxMatch(wState, __sug);
        __extra.push(`<div class="mt-2 px-2.5 py-1.5 rounded bg-blue-50 border border-blue-200 text-xs text-blue-900"><strong>Derived from MACULA Greek</strong> (graded leniently): ${__synEval.graded ? (__synEval.ok ? '✓ Accepted' : '✗ Compare with MACULA role') : 'Select a syntax category to check.'}</div>`);
      }
      if (__sug && __sug.unaligned) {
        __extra.push(`<div class="mt-2 px-2.5 py-1.5 rounded bg-zinc-100 border border-zinc-300 text-xs text-zinc-700">No clause data (text difference between OpenGNT and SBLGNT/Nestle 1904).</div>`);
      }
      if (__sug && __sug.frameLinks && Object.keys(__sug.frameLinks).length > 0) {
        const flStr = Object.entries(__sug.frameLinks).map(([k, v]) => `${k === 'A0' ? 'Subject' : k === 'A1' ? 'Object' : k}: ${v}`).join(' · ');
        __extra.push(`<div class="mt-1.5 px-2.5 py-1 rounded bg-indigo-50 border border-indigo-200 text-xs text-indigo-900 font-greek"><strong>Verb Frame:</strong> ${escapeHtml(flStr)}</div>`);
      }
      if (__sug && __sug.ruleStats && (__sug.tier === 'guess' || __sug.tier === 'options')) {
        const rs = __sug.ruleStats;
        const txt = rs.lowEvidence ? 'Rule precision: low evidence (n < 5)' : `Measured rule precision: ${Math.round((rs.precision || 0) * 100)}% (n = ${rs.n})`;
        __extra.push(`<div class="mt-1 text-[11px] font-mono text-muted">${escapeHtml(txt)}</div>`);
      }
      if (__hints.length) {
        __extra.push(__hints.map(h => `<div class="mt-2 px-2.5 py-1.5 rounded bg-amber-50 border border-amber-200 text-xs text-amber-950"><strong>Confusion hint (${escapeHtml(h.field)}):</strong> ${escapeHtml(state.lang === 'zh' ? (h.hint_zh || h.hint_en) : h.hint_en)}</div>`).join(''));
      }
      if (isAdmin) {
        const bk = NT_BOOKS.find(b => b.id === state.book);
        const csvRow = `${bk ? bk.name : state.book} ${state.chapter}:${state.verse},${state.selectedWordIdx},${tok.word},${wState.syntaxUse || ''},,,`;
        __extra.push(`<div class="mt-2"><button type="button" data-copy-gold="${escapeHtml(csvRow)}" class="px-2 py-1 rounded border border-hairline bg-white text-[11px] font-mono hover:bg-zinc-100">Copy gold row (?admin=1)</button></div>`);
      }
      const box = __byId('grk-', 'answerFeedbackBox');
      if (!wState.checked && !wState.revealed && !state.revealAll) {
        box.classList.add('hidden');
        return;
      }
      if (__extra.length) {
        box.insertAdjacentHTML('beforeend', __extra.join(''));
        box.querySelector('[data-copy-gold]')?.addEventListener('click', (e) => {
          navigator.clipboard?.writeText(e.currentTarget.getAttribute('data-copy-gold') || '');
          showToast('Copied gold CSV row!');
        });
      }
      box.classList.remove('hidden');

      const evalRes = evaluateMorphMatch(wState, tok.morph, tok.morphAlt || null);
      const sug = getSuggestionFor(tokens, tok.idx);
      const studentObj = wState.syntaxUse && SYNTAX_BY_ID[wState.syntaxUse] ? SYNTAX_BY_ID[wState.syntaxUse] : null;

      const fieldLabels = { pos: 'POS', tense: 'Tense', mood: 'Mood', voice: 'Voice', caseVal: 'Case', gender: 'Gender', number: 'Number', person: 'Person' };
      const pills = Object.entries(evalRes.details).map(([f, ok]) => {
        const cls = ok ? 'match-ok' : 'match-err';
        return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-mono ${cls}">${fieldLabels[f]}: ${tok.morph[f]}</span>`;
      }).join('');

      // Three-tier trust badge (Phase 1)
      let trustBadgeHtml = '';
      if (!sug) {
        trustBadgeHtml = `<span class="px-2 py-0.5 rounded text-[11px] font-mono bg-zinc-100 text-zinc-700 border border-zinc-300">No suggestion</span>`;
      } else if (sug.status === 'checked') {
        trustBadgeHtml = `<span class="px-2 py-0.5 rounded text-[11px] font-mono match-ok border">Checked${sug.disputed ? ' · Disputed' : ''}</span>`;
      } else {
        trustBadgeHtml = `<span class="px-2 py-0.5 rounded text-[11px] font-mono match-warn border">${sug.mode === 'options' ? 'Rule-based guess (options)' : 'Rule-based guess'}</span>`;
      }

      // Phase 1 rule: Show "Syntax Match" ONLY for checked words!
      let comparisonHtml = '';
      if (sug && sug.status === 'checked' && studentObj) {
        const isMatch = sug.primary && (studentObj.id === sug.primary.id || (sug.alts || []).some(a => a.id === studentObj.id));
        comparisonHtml = isMatch
          ? `<span class="px-2 py-0.5 rounded text-[11px] font-mono match-ok border">Syntax Match</span>`
          : `<span class="px-2 py-0.5 rounded text-[11px] font-mono match-warn border">Compare with Checked</span>`;
      } else if (studentObj) {
        comparisonHtml = `<span class="px-2 py-0.5 rounded text-[11px] font-mono bg-zinc-100 text-zinc-700 border border-zinc-200">Unchecked comparison</span>`;
      }

      // Build syntax card body based on 3 tiers
      let syntaxCardHtml = '';
      let locatorCardHtml = '';

      if (!sug) {
        syntaxCardHtml = `
          <div class="bg-white border border-hairline rounded-md p-3 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="text-[11px] font-mono uppercase tracking-wider text-muted font-semibold">Syntactical Usage</span>
                ${trustBadgeHtml}
              </div>
              <button id="btnReportSuggestion" type="button" class="text-[11px] font-mono text-muted hover:text-accent underline">Report</button>
            </div>
            ${studentObj ? `<div class="text-xs text-ink"><strong>Your Selection:</strong> ${studentObj.name} <span class="text-muted">(${studentObj.zh})</span></div>` : ''}
            <p class="text-xs text-muted leading-relaxed">No rule applies cleanly to this token without risking a misleading guess. Consult clause context and your grammar reference.</p>
          </div>`;
      } else if (sug.mode === 'options') {
        const optPills = (sug.options || []).map(o => `<span class="inline-block bg-paper border border-hairline rounded px-2 py-0.5 text-xs text-ink mr-1 mt-1">${o.name} <span class="text-[10px] text-muted">(${o.zh})</span></span>`).join('');
        syntaxCardHtml = `
          <div class="bg-white border border-amber-300/70 rounded-md p-3 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="text-[11px] font-mono uppercase tracking-wider text-amber-800 font-semibold">Candidate Options (Form Ambiguous)</span>
                ${trustBadgeHtml}
              </div>
              <div class="flex items-center gap-2">
                ${comparisonHtml}
                <button id="btnReportSuggestion" type="button" class="text-[11px] font-mono text-muted hover:text-accent underline">Report</button>
              </div>
            </div>
            ${studentObj ? `<div class="text-xs text-ink bg-zinc-50 border border-hairline rounded px-2.5 py-1.5"><strong>Your Selection:</strong> ${studentObj.name} <span class="text-muted">(not graded — compare against candidates below)</span></div>` : ''}
            <div class="flex flex-wrap">${optPills}</div>
            <p class="text-xs text-muted leading-relaxed">${sug.rationale}</p>
            ${sug.diagnosticQuestion ? `<p class="text-xs text-ink bg-amber-50/70 border border-amber-200 rounded px-2.5 py-1.5"><strong class="font-medium">Diagnostic Question:</strong> ${sug.diagnosticQuestion}</p>` : ''}
            <div class="text-[10px] font-mono text-muted">Rule: ${sug.ruleId}</div>
          </div>`;
        locatorCardHtml = `
          <div class="bg-accentSoft/70 border border-accent/20 rounded-md p-3 space-y-1">
            <div class="text-[11px] font-mono uppercase tracking-wider text-accentDark font-semibold flex items-center gap-1.5">
              <i data-lucide="book-open" class="w-3.5 h-3.5"></i>
              Textbook Revision Locators
            </div>
            <div class="text-xs text-ink font-medium font-mono">${sug.textbookRef}</div>
          </div>`;
      } else {
        const prim = sug.primary;
        const altsHtml = (sug.alts && sug.alts.length)
          ? `<div class="mt-1 text-xs text-muted"><span class="font-medium text-ink">Acceptable / Alternative Options:</span> ${sug.alts.map(a => `<span class="inline-block bg-paper border border-hairline rounded px-1.5 py-0.5 mr-1 mt-0.5">${a.name}</span>`).join('')}</div>`
          : '';
        const counterHtml = (sug.counterexamples && sug.counterexamples.length)
          ? `<div class="text-[11px] text-muted"><strong class="font-medium text-ink">Watch for Counterexamples:</strong> ${sug.counterexamples.join(' ')}</div>`
          : '';
        syntaxCardHtml = `
          <div class="bg-white border ${sug.status === 'checked' ? 'border-emerald-300' : 'border-accent/25'} rounded-md p-3 space-y-1.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="text-[11px] font-mono uppercase tracking-wider ${sug.status === 'checked' ? 'text-emerald-800' : 'text-accent'} font-semibold">${sug.status === 'checked' ? 'Checked Syntactical Usage' : 'Rule-based Syntax Guess'}</span>
                ${trustBadgeHtml}
              </div>
              <div class="flex items-center gap-2">
                ${comparisonHtml}
                <button id="btnReportSuggestion" type="button" class="text-[11px] font-mono text-muted hover:text-accent underline">Report</button>
              </div>
            </div>
            ${studentObj && sug.status !== 'checked' ? `<div class="text-xs text-ink bg-zinc-50 border border-hairline rounded px-2.5 py-1.5"><strong>Your Selection:</strong> ${studentObj.name} <span class="text-muted">(rule-based guesses are not graded)</span></div>` : ''}
            <div class="text-sm font-semibold text-ink">${prim.name} <span class="text-xs font-normal text-muted">(${prim.zh})</span></div>
            <p class="text-xs text-muted leading-relaxed">${sug.rationale}</p>
            <p class="text-xs text-ink/90"><strong class="font-medium">Diagnostic Key:</strong> ${prim.key}</p>
            ${counterHtml}
            ${altsHtml}
            <div class="text-[10px] font-mono text-muted">Rule: ${sug.ruleId}${sug.reviewer ? ` · Reviewer: ${sug.reviewer}` : ''}</div>
          </div>`;
        locatorCardHtml = `
          <div class="bg-accentSoft/70 border border-accent/20 rounded-md p-3 space-y-1">
            <div class="text-[11px] font-mono uppercase tracking-wider text-accentDark font-semibold flex items-center gap-1.5">
              <i data-lucide="book-open" class="w-3.5 h-3.5"></i>
              Textbook Revision Locators
            </div>
            <div class="text-xs text-ink font-medium">${sug.textbookRef}</div>
          </div>`;
      }

      box.innerHTML = `
        <div class="flex items-center justify-between gap-2 pb-2 border-b border-hairline">
          <div class="flex items-center gap-2">
            <span class="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-zinc-900 text-white">${tok.rmac}</span>
            <span class="text-xs font-medium text-ink">Gloss: <em>${tok.gloss || tok.itGloss}</em></span>
          </div>
          <span class="text-xs font-mono ${evalRes.allOk ? 'text-emerald-700 font-semibold' : 'text-accent font-semibold'}">${evalRes.correct}/${evalRes.total} Morph</span>
        </div>

        <div class="flex flex-wrap gap-1.5">${pills}</div>
        ${syntaxCardHtml}
        ${locatorCardHtml}
      `;

      const repBtn = __byId('grk-', 'btnReportSuggestion');
      if (repBtn) repBtn.addEventListener('click', () => openReportModal(tok, sug, wState));
      window.lucide?.createIcons?.();
    }

    // =========================================================================
    // 12. RENDER WORKSPACE (Verse Ribbon, Inspector, Transposed Morph Chart)
    // =========================================================================
    function renderMissingVerseNotice() {
      const bookObj = NT_BOOKS.find(b => b.id === state.book);
      __byId('grk-', 'verseHeading').textContent = `${bookObj ? bookObj.en : state.book} ${state.chapter}:${state.verse}`;
      __byId('grk-', 'verseMeta').textContent = 'Loading live from OpenGNT v3.3 API';
      __byId('grk-', 'greekVerseRibbon').innerHTML = `
        <div class="w-full p-4 rounded-lg bg-accentSoft border border-accent/30 flex flex-wrap items-center justify-between gap-3">
          <div class="text-sm text-ink">All New Testament verses are loaded live from the OpenGNT API. Click to fetch the full OpenGNT v3.3 database (all 27 books, 138,013 words, zero AI credits).</div>
          <button id="btnInlineLoadDb" type="button" class="px-3.5 py-2 rounded-md bg-accent text-white text-xs font-medium hover:bg-accentDark">Download Full OpenGNT</button>
        </div>`;
      __byId('grk-', 'btnInlineLoadDb').addEventListener('click', () => loadFullOpenGNT(false));
      __byId('grk-', 'morphChartContainer').innerHTML = '';
    }

    function renderInspector(tokens) {
      if (!tokens || !tokens.length) return;
      if (state.selectedWordIdx >= tokens.length) state.selectedWordIdx = 0;
      const tok = tokens[state.selectedWordIdx];
      const wState = getWordWork(tok.idx);

      __byId('grk-', 'inspTokenIdx').textContent = `Word #${tok.idx + 1} / ${tokens.length}`;
      __byId('grk-', 'inspClauseId').textContent = tok.clause ? `Clause ${tok.clause}` : 'OpenGNT';
      __byId('grk-', 'inspGreekWord').textContent = `${tok.pmPre}${tok.word}${tok.pmPost}`;
      __byId('grk-', 'inspTranslit').textContent = tok.translit || '';
      __byId('grk-', 'inspLemma').textContent = tok.lemma;
      __byId('grk-', 'inspStrongs').textContent = tok.strongs || '-';
      __byId('grk-', 'inspLN').textContent = tok.ln || '-';

      const dropPos = __byId('grk-', 'dropPos');
      dropPos.innerHTML = POS_OPTIONS.map(p => `<option value="${p}" ${p === wState.pos ? 'selected' : ''}>${p || '-- Choose Part of Speech --'}</option>`).join('');

      renderDynamicMorphFields(wState);
      renderSyntaxDropdowns(wState);
      renderAnswerFeedback(tok, wState, tokens);
    }

    function renderMorphChart() {
      const tokens = getCurrentTokens();
      if (!tokens) return;
      const container = __byId('grk-', 'morphChartContainer');
      const t = I18N[state.lang];

      if (state.layout === 'vertical') {
        const rowsHtml = tokens.map(tok => {
          const ws = getWordWork(tok.idx);
          const showAns = ws.revealed || state.revealAll;
          const isSelected = tok.idx === state.selectedWordIdx;
          const sug = getSuggestionFor(tokens, tok.idx);
          const m = showAns ? tok.morph : ws;
          const syntaxTxt = showAns
            ? `${formatSuggestionShort(sug)} <span class="text-[10px] font-mono text-muted">[${formatSuggestionStatus(sug)}]</span>`
            : (ws.syntaxUse && SYNTAX_BY_ID[ws.syntaxUse] ? SYNTAX_BY_ID[ws.syntaxUse].name : '-');
          const locTxt = (showAns && sug && sug.textbookRef) ? sug.textbookRef : '-';
          const glossTxt = (!state.quizMode || showAns || ws.checked) ? (tok.gloss || tok.itGloss) : '•••';

          return `
            <tr data-word-idx="${tok.idx}" class="cursor-pointer border-b border-hairline hover:bg-orange-50/40 ${isSelected ? 'bg-accentSoft' : ''}">
              <td class="px-3 py-2.5 font-greek text-lg font-bold text-ink whitespace-nowrap">${tok.pmPre}${tok.word}${tok.pmPost}</td>
              <td class="px-3 py-2.5 font-greek text-sm text-muted">${tok.lemma}</td>
              <td class="px-3 py-2.5 text-xs text-muted">${glossTxt}</td>
              <td class="px-3 py-2.5 font-mono text-xs">${m.pos || '-'}</td>
              <td class="px-3 py-2.5 font-mono text-[11px] text-muted">${[m.tense, m.mood, m.voice, m.caseVal, m.gender, m.number, m.person].filter(x => x && x !== '-').join(' · ') || '-'}</td>
              <td class="px-3 py-2.5 text-xs font-medium text-accentDark">${syntaxTxt === '-' ? '-' : syntaxTxt}</td>
              <td class="px-3 py-2.5 font-mono text-[11px] text-muted">${locTxt}</td>
            </tr>`;
        }).join('');

        container.innerHTML = `
          <table class="w-full text-left border-collapse">
            <thead class="bg-zinc-100 text-[11px] font-mono uppercase text-muted border-b border-hairline">
              <tr>
                <th class="px-3 py-2">${t.rowGreek}</th>
                <th class="px-3 py-2">${t.rowLemma}</th>
                <th class="px-3 py-2">${t.rowGloss}</th>
                <th class="px-3 py-2">${t.rowPos}</th>
                <th class="px-3 py-2">Parsing</th>
                <th class="px-3 py-2">${t.rowSyntax}</th>
                <th class="px-3 py-2">${t.rowLocator}</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>`;
      } else {
        // DEFAULT: Horizontal Transposed Morph Chart (matches 1 Peter Morph Chart!)
        const headerCols = tokens.map(tok => {
          const ws = getWordWork(tok.idx);
          const isSelected = tok.idx === state.selectedWordIdx;
          const evalRes = evaluateMorphMatch(ws, tok.morph);
          const dotColor = (ws.checked && evalRes.allOk) ? 'bg-emerald-500' : (ws.pos ? 'bg-amber-400' : 'bg-zinc-300');
          return `
            <th data-word-idx="${tok.idx}" class="cursor-pointer min-w-[132px] max-w-[170px] px-3 py-3 text-left border-b border-r border-hairline align-top transition-colors ${isSelected ? 'word-col-header-active' : 'bg-white hover:bg-orange-50/50'}">
              <div class="flex items-center justify-between gap-1 mb-1">
                <span class="font-mono text-[10px] opacity-75">#${tok.idx + 1}</span>
                <span class="w-2 h-2 rounded-full ${dotColor}"></span>
              </div>
              <div class="font-greek text-xl font-bold leading-snug">${tok.pmPre}${tok.word}${tok.pmPost}</div>
              <div class="sub-translit font-mono text-[10px] text-muted mt-0.5">${tok.translit}</div>
            </th>`;
        }).join('');

        const rowDefs = [
          { key: 'lemma', label: t.rowLemma, render: (tok) => `<span class="font-greek text-sm font-medium text-ink">${tok.lemma}</span><span class="block font-mono text-[10px] text-muted">${tok.strongs}</span>` },
          { key: 'gloss', label: t.rowGloss, render: (tok, ws, showAns) => (!state.quizMode || showAns || ws.checked) ? `<span class="text-xs text-ink">${tok.gloss || tok.itGloss}</span>` : `<span class="text-xs text-zinc-300 font-mono">hidden</span>` },
          { key: 'pos', label: t.rowPos, render: (tok, ws, showAns) => renderMorphCell('pos', tok, ws, showAns) },
          { key: 'tense', label: t.rowTense, render: (tok, ws, showAns) => renderMorphCell('tense', tok, ws, showAns) },
          { key: 'mood', label: t.rowMood, render: (tok, ws, showAns) => renderMorphCell('mood', tok, ws, showAns) },
          { key: 'voice', label: t.rowVoice, render: (tok, ws, showAns) => renderMorphCell('voice', tok, ws, showAns) },
          { key: 'caseVal', label: t.rowCase, render: (tok, ws, showAns) => renderMorphCell('caseVal', tok, ws, showAns) },
          { key: 'gender', label: t.rowGender, render: (tok, ws, showAns) => renderMorphCell('gender', tok, ws, showAns) },
          { key: 'number', label: t.rowNumber, render: (tok, ws, showAns) => renderMorphCell('number', tok, ws, showAns) },
          { key: 'person', label: t.rowPerson, render: (tok, ws, showAns) => renderMorphCell('person', tok, ws, showAns) },
          {
            key: 'syntax', label: t.rowSyntax, render: (tok, ws, showAns, sug) => {
              if (showAns) {
                if (!sug) {
                  return `<span class="text-[11px] font-mono text-zinc-400">No suggestion</span>`;
                }
                const badgeCls = sug.status === 'checked' ? 'text-emerald-700' : 'text-amber-700';
                return `<div class="text-xs font-semibold text-accentDark leading-snug">${formatSuggestionShort(sug)}</div><div class="text-[10px] font-mono ${badgeCls} mt-0.5">${formatSuggestionStatus(sug)}</div>`;
              }
              if (ws.syntaxUse && SYNTAX_BY_ID[ws.syntaxUse]) {
                return `<div class="text-xs font-medium text-ink leading-snug">${SYNTAX_BY_ID[ws.syntaxUse].name}</div>`;
              }
              return `<span class="text-xs text-zinc-300">-</span>`;
            }
          },
          {
            key: 'locator', label: t.rowLocator, render: (tok, ws, showAns, sug) => {
              if (!showAns && !ws.checked) return `<span class="text-xs text-zinc-300">-</span>`;
              if (!sug || !sug.textbookRef) return `<span class="text-xs text-zinc-300">-</span>`;
              return `<div class="font-mono text-[10px] text-accentDark leading-snug">${sug.textbookRef}</div>`;
            }
          }
        ];

        const bodyRows = rowDefs.map(r => {
          const cells = tokens.map(tok => {
            const ws = getWordWork(tok.idx);
            const showAns = ws.revealed || state.revealAll;
            const isSelected = tok.idx === state.selectedWordIdx;
            const sug = (r.key === 'syntax' || r.key === 'locator') ? getSuggestionFor(tokens, tok.idx) : null;
            return `<td data-word-idx="${tok.idx}" class="cursor-pointer px-3 py-2 border-b border-r border-hairline align-top ${isSelected ? 'word-col-active' : 'bg-white'}">${r.render(tok, ws, showAns, sug)}</td>`;
          }).join('');
          return `<tr><th class="sticky-col px-3 py-2 text-[11px] font-mono uppercase tracking-wide text-muted text-left border-b border-hairline whitespace-nowrap">${r.label}</th>${cells}</tr>`;
        }).join('');

        container.innerHTML = `
          <table class="morph-table w-full">
            <thead>
              <tr>
                <th class="sticky-col px-3 py-3 text-[11px] font-mono uppercase tracking-wider text-ink text-left border-b border-hairline min-w-[130px]">${t.rowGreek}</th>
                ${headerCols}
              </tr>
            </thead>
            <tbody>${bodyRows}</tbody>
          </table>`;
      }

      // Delegate column/row click to select word
      container.querySelectorAll('[data-word-idx]').forEach(el => {
        el.addEventListener('click', () => {
          const idx = parseInt(el.getAttribute('data-word-idx'), 10);
          if (!Number.isNaN(idx)) {
            state.selectedWordIdx = idx;
            renderAll();
          }
        });
      });

      updateVerseStats(tokens);
    }

    function renderMorphCell(field, tok, ws, showAns) {
      const actualVal = tok.morph[field] || '-';
      const userVal = ws[field] || '-';
      if (showAns) {
        return `<span class="font-mono text-xs ${actualVal === '-' ? 'text-zinc-300' : 'text-ink font-medium'}">${actualVal}</span>`;
      }
      if (ws.checked && actualVal !== '-') {
        const ok = userVal === actualVal;
        return `<span class="font-mono text-xs px-1.5 py-0.5 rounded ${ok ? 'match-ok' : 'match-err'}">${userVal}</span>`;
      }
      return `<span class="font-mono text-xs ${userVal === '-' || !userVal ? 'text-zinc-300' : 'text-ink'}">${userVal || '-'}</span>`;
    }

    function updateVerseStats(tokens) {
      let parsedCount = 0;
      let totalFields = 0;
      let correctFields = 0;
      for (const tok of tokens) {
        const ws = getWordWork(tok.idx);
        if (ws.pos) parsedCount++;
        if (ws.checked || ws.revealed || state.revealAll) {
          const ev = evaluateMorphMatch(ws, tok.morph);
          totalFields += ev.total;
          correctFields += ev.correct;
        }
      }
      __byId('grk-', 'statParsed').textContent = `${parsedCount} / ${tokens.length}`;
      const pct = totalFields > 0 ? Math.round((correctFields / totalFields) * 100) : 0;
      __byId('grk-', 'statAccuracy').textContent = `${pct}%`;
    }

    function renderVerseRibbon(tokens) {
      const bookObj = NT_BOOKS.find(b => b.id === state.book);
      const bookTitle = bookObj ? (state.lang === 'zh' ? `${bookObj.zh} ${state.chapter}:${state.verse}` : `${bookObj.en} ${state.chapter}:${state.verse}`) : `${state.book}:${state.chapter}:${state.verse}`;
      __byId('grk-', 'verseHeading').textContent = bookTitle;
      __byId('grk-', 'verseMeta').textContent = `${tokens.length} words · OpenGNT v3.3 NA28-equivalent`;

      const ribbon = __byId('grk-', 'greekVerseRibbon');
      ribbon.innerHTML = tokens.map(tok => {
        const ws = getWordWork(tok.idx);
        const isSel = tok.idx === state.selectedWordIdx;
        const evalRes = evaluateMorphMatch(ws, tok.morph);
        let cls = 'bg-paper border-hairline text-ink hover:border-accent';
        if (isSel) cls = 'bg-accent text-white border-accent shadow-sm';
        else if (ws.checked && evalRes.allOk) cls = 'bg-emerald-50 border-emerald-300 text-emerald-900';
        else if (ws.pos) cls = 'bg-amber-50 border-amber-300 text-amber-900';

        const showGloss = !state.quizMode || ws.revealed || ws.checked || state.revealAll;
        return `
          <button type="button" data-ribbon-idx="${tok.idx}" class="group inline-flex flex-col items-center px-2.5 py-1.5 rounded-md border transition-all ${cls}">
            <span class="font-greek text-xl sm:text-2xl leading-tight">${tok.pmPre}${tok.word}${tok.pmPost}</span>
            ${showGloss ? `<span class="text-[10px] font-sans mt-0.5 ${isSel ? 'text-orange-100' : 'text-muted'}">${tok.gloss || tok.itGloss}</span>` : ''}
          </button>`;
      }).join('');

      ribbon.querySelectorAll('[data-ribbon-idx]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.selectedWordIdx = parseInt(btn.getAttribute('data-ribbon-idx'), 10);
          renderAll();
        });
      });
    }

    function renderNotes() {
      const vw = getVerseWork();
      __byId('grk-', 'noteTranslation').value = vw.notes.trans || '';
      __byId('grk-', 'noteParaphrase').value = vw.notes.para || '';
      __byId('grk-', 'noteChinese').value = vw.notes.zh || '';
      __byId('grk-', 'noteMessage').value = vw.notes.msg || '';
    }

    function applyI18n() {
      const t = I18N[state.lang];
      __qsa('grk', '[data-i18n]').forEach(el => {
        const k = el.getAttribute('data-i18n');
        if (t[k]) el.textContent = t[k];
      });
      __byId('grk-', 'quizModeLabel').textContent = state.quizMode ? t.quizHidden : t.quizShown;
      __byId('grk-', 'layoutLabel').textContent = state.layout === 'horizontal' ? t.layoutHoriz : t.layoutVert;
      __byId('grk-', 'revealAllLabel').textContent = state.revealAll ? t.hideAll : t.revealAll;
      __byId('grk-', 'langBadge').textContent = state.lang === 'en' ? 'EN / 繁' : '繁 / EN';
    }

    function renderAll() {
      const tokens = getCurrentTokens();
      applyI18n();
      if (!tokens) {
        renderMissingVerseNotice();
        return;
      }
      renderVerseRibbon(tokens);
      renderInspector(tokens);
      renderMorphChart();
      renderNotes();
      window.lucide?.createIcons?.();
    }

    // =========================================================================
    // 13. CSV EXPORT (Matches Attached 1 Peter Morph Chart Layout)
    // =========================================================================
    function exportMorphCsv() {
      const tokens = getCurrentTokens();
      if (!tokens) return;
      const bookObj = NT_BOOKS.find(b => b.id === state.book);
      const refStr = `${bookObj ? bookObj.en : state.book} ${state.chapter}:${state.verse}`;
      const vw = getVerseWork();
      const esc = s => `"${String(s || '').replace(/"/g, '""')}"`;

      const rows = [
        [refStr, ...tokens.map(t => `${t.pmPre}${t.word}${t.pmPost}`)],
        ['Lemma (Greek)', ...tokens.map(t => t.lemma)],
        ['Strong / LN', ...tokens.map(t => `${t.strongs} ${t.ln}`.trim())],
        ['English', ...tokens.map(t => t.gloss || t.itGloss)],
        ['Part of Speech', ...tokens.map(t => t.morph.pos)],
        ['Tense', ...tokens.map(t => t.morph.tense)],
        ['Mood', ...tokens.map(t => t.morph.mood)],
        ['Voice', ...tokens.map(t => t.morph.voice)],
        ['Case', ...tokens.map(t => t.morph.caseVal)],
        ['Gender', ...tokens.map(t => t.morph.gender)],
        ['Number', ...tokens.map(t => t.morph.number)],
        ['Person', ...tokens.map(t => t.morph.person)],
        ['Student Syntactical Use', ...tokens.map(t => {
          const ws = getWordWork(t.idx);
          return (ws.syntaxUse && SYNTAX_BY_ID[ws.syntaxUse]) ? SYNTAX_BY_ID[ws.syntaxUse].name : '';
        })],
        ['App Syntax Suggestion', ...tokens.map(t => {
          const sug = getSuggestionFor(tokens, t.idx);
          if (!sug) return '';
          if (sug.mode === 'single' && sug.primary) return sug.primary.name;
          if (sug.mode === 'options' && sug.options) return 'Options: ' + sug.options.map(o => o.name).join('; ');
          return '';
        })],
        ['Suggestion Status', ...tokens.map(t => {
          const sug = getSuggestionFor(tokens, t.idx);
          if (!sug) return 'No suggestion';
          if (sug.status === 'checked') return sug.disputed ? 'Checked (Disputed)' : 'Checked';
          return sug.mode === 'options' ? 'Rule-based guess (options)' : 'Rule-based guess';
        })],
        ['Textbook Locator', ...tokens.map(t => {
          const sug = getSuggestionFor(tokens, t.idx);
          return (sug && sug.textbookRef) ? sug.textbookRef : '';
        })],
        ['Translation', vw.notes.trans || ''],
        ['Paraphrase', vw.notes.para || ''],
        ['Chinese', vw.notes.zh || ''],
        ['Message', vw.notes.msg || '']
      ];

      const csv = '\uFEFF' + rows.map(r => r.map(esc).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${refStr.replace(/[:\s]+/g, '_')}_Morph_Chart.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast(`Exported ${refStr} Morph Chart CSV.`);
    }

    // =========================================================================
    // 14. TEXTBOOK SYNTAX INDEX MODAL
    // =========================================================================
    function renderRefModal(filterText = '') {
      const body = __byId('grk-', 'refModalBody');
      const q = filterText.trim().toLowerCase();
      let html = '';

      for (const [domKey, dom] of Object.entries(SYNTAX_TAXONOMY)) {
        const matched = dom.items.filter(it =>
          !q ||
          it.name.toLowerCase().includes(q) ||
          it.zh.toLowerCase().includes(q) ||
          it.key.toLowerCase().includes(q) ||
          it.gd.toLowerCase().includes(q) ||
          it.gg.toLowerCase().includes(q) ||
          dom.label.toLowerCase().includes(q)
        );
        if (!matched.length) continue;

        html += `
          <div class="border border-hairline rounded-lg overflow-hidden">
            <div class="px-4 py-2.5 bg-zinc-50 border-b border-hairline flex flex-wrap items-center justify-between gap-2">
              <div class="font-semibold text-sm text-ink">${dom.label} <span class="font-normal text-muted text-xs">(${dom.zh})</span></div>
              <div class="font-mono text-[11px] text-accentDark">${dom.gdntg} · ${dom.ggbb}</div>
            </div>
            <div class="divide-y divide-hairline">
              ${matched.map(it => `
                <div class="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-paper">
                  <div>
                    <div class="text-xs font-semibold text-ink">${it.name} <span class="font-normal text-muted">(${it.zh})</span></div>
                    <div class="text-xs text-muted mt-0.5">${it.key}</div>
                  </div>
                  <div class="font-mono text-[11px] text-accent shrink-0 sm:text-right">
                    <div>GDNTG ${it.gd}</div>
                    <div class="text-muted">Wallace ${it.gg}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>`;
      }
      body.innerHTML = html || `<div class="text-center text-sm text-muted py-8">No matching syntax categories found.</div>`;
    }

    // =========================================================================
    // 15. EVENT WIRING
    // =========================================================================
    function bindEvents() {
      __byId('grk-', 'selBook').addEventListener('change', e => {
        state.book = parseInt(e.target.value, 10);
        state.chapter = 1;
        state.verse = 1;
        populateChapters();
        navigateVerse(state.book, state.chapter, state.verse);
      });
      __byId('grk-', 'selChapter').addEventListener('change', e => {
        state.chapter = parseInt(e.target.value, 10);
        state.verse = 1;
        populateVerses();
        navigateVerse(state.book, state.chapter, state.verse);
      });
      __byId('grk-', 'selVerse').addEventListener('change', e => {
        state.verse = parseInt(e.target.value, 10);
        navigateVerse(state.book, state.chapter, state.verse);
      });

      __byId('grk-', 'btnPrevVerse').addEventListener('click', () => stepVerse(-1));
      __byId('grk-', 'btnNextVerse').addEventListener('click', () => stepVerse(1));

      __qsa('grk', '.preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const [b, c, v] = btn.getAttribute('data-preset').split(':').map(Number);
          navigateVerse(b, c, v);
        });
      });

      __byId('grk-', 'btnLoadFullDb').addEventListener('click', () => loadFullOpenGNT(false));

      __byId('grk-', 'fileUploadOpenGnt').addEventListener('change', async e => {
        const file = e.target.files[0];
        if (!file) return;
        try {
          let csvText = '';
          if (file.name.endsWith('.zip')) {
            const buf = await file.arrayBuffer();
            const unzipped = fflate.unzipSync(new Uint8Array(buf));
            const key = Object.keys(unzipped).find(k => (k.endsWith('.csv') || k.endsWith('.tsv')) && !k.startsWith('__MACOSX'));
            if (!key) throw new Error('No CSV in zip');
            csvText = new TextDecoder('utf-8').decode(unzipped[key]);
          } else {
            csvText = await file.text();
          }
          const { map, tokenCount } = indexOpenGntCsv(csvText);
          state.fullVerseMap = map;
          state.fullDbLoaded = true;
          idbPutCsv(csvText);
          updateDbStatusUI(tokenCount);
          showToast(`Imported ${tokenCount.toLocaleString()} OpenGNT words locally!`);
          renderAll();
        } catch (err) {
          showToast('Could not parse uploaded file. Please upload OpenGNT_BASE_TEXT.zip or OpenGNT_version3_3.csv.', 'err');
        }
      });

      __byId('grk-', 'btnToggleLang').addEventListener('click', () => {
        state.lang = state.lang === 'en' ? 'zh' : 'en';
        initSelectors();
        renderAll();
      });

      __byId('grk-', 'btnToggleQuizMode').addEventListener('click', () => {
        state.quizMode = !state.quizMode;
        renderAll();
      });

      __byId('grk-', 'btnToggleLayout').addEventListener('click', () => {
        state.layout = state.layout === 'horizontal' ? 'vertical' : 'horizontal';
        renderAll();
      });

      __byId('grk-', 'btnRevealAll').addEventListener('click', () => {
        state.revealAll = !state.revealAll;
        renderAll();
      });

      __byId('grk-', 'btnResetVerse').addEventListener('click', () => {
        const vk = verseKey();
        state.work[vk] = { words: {}, notes: getVerseWork(vk).notes };
        state.revealAll = false;
        saveWork();
        renderAll();
        showToast('Cleared parsing selections for this verse.');
      });

      __byId('grk-', 'btnExportCsv').addEventListener('click', exportMorphCsv);

      __byId('grk-', 'btnPrevWord').addEventListener('click', () => {
        const tokens = getCurrentTokens();
        if (!tokens) return;
        state.selectedWordIdx = (state.selectedWordIdx - 1 + tokens.length) % tokens.length;
        renderAll();
      });
      __byId('grk-', 'btnNextWord').addEventListener('click', () => {
        const tokens = getCurrentTokens();
        if (!tokens) return;
        state.selectedWordIdx = (state.selectedWordIdx + 1) % tokens.length;
        renderAll();
      });

      __byId('grk-', 'dropPos').addEventListener('change', e => {
        const ws = getWordWork(state.selectedWordIdx);
        ws.pos = e.target.value;
        ws.tense = '-'; ws.mood = '-'; ws.voice = '-';
        ws.caseVal = '-'; ws.gender = '-'; ws.number = '-'; ws.person = '-';
        ws.syntaxDomain = inferDomainFromMorph(ws);
        ws.syntaxUse = '';
        saveWork();
        renderDynamicMorphFields(ws);
        renderSyntaxDropdowns(ws);
        renderMorphChart();
      });

      __byId('grk-', 'dropSyntaxDomain').addEventListener('change', e => {
        const ws = getWordWork(state.selectedWordIdx);
        ws.syntaxDomain = e.target.value;
        ws.syntaxUse = '';
        saveWork();
        renderSyntaxDropdowns(ws);
        renderMorphChart();
      });

      __byId('grk-', 'dropSyntaxUse').addEventListener('change', e => {
        const ws = getWordWork(state.selectedWordIdx);
        ws.syntaxUse = e.target.value;
        saveWork();
        renderSyntaxDropdowns(ws);
        renderMorphChart();
      });

      __byId('grk-', 'btnAutoParse').addEventListener('click', () => {
        const tokens = getCurrentTokens();
        if (!tokens) return;
        const tok = tokens[state.selectedWordIdx];
        const ws = getWordWork(tok.idx);
        ws.pos = tok.morph.pos;
        ws.tense = tok.morph.tense;
        ws.mood = tok.morph.mood;
        ws.voice = tok.morph.voice;
        ws.caseVal = tok.morph.caseVal;
        ws.gender = tok.morph.gender;
        ws.number = tok.morph.number;
        ws.person = tok.morph.person;
        ws.syntaxDomain = inferDomainFromMorph(tok.morph);
        saveWork();
        renderAll();
        showToast('Filled morphology from OpenGNT. Now choose its Syntax Usage!');
      });

      __byId('grk-', 'btnCheckWord').addEventListener('click', () => {
        const tokens = getCurrentTokens();
        if (!tokens) return;
        const ws = getWordWork(state.selectedWordIdx);
        ws.checked = true;
        saveWork();
        renderAll();
      });

      __byId('grk-', 'btnShowAnswer').addEventListener('click', () => {
        const tokens = getCurrentTokens();
        if (!tokens) return;
        const ws = getWordWork(state.selectedWordIdx);
        ws.revealed = true;
        saveWork();
        renderAll();
      });

      // Notes auto-save
      const bindNote = (id, key) => {
        __byId('grk-', id).addEventListener('input', e => {
          const vw = getVerseWork();
          vw.notes[key] = e.target.value;
          saveWork();
        });
      };
      bindNote('noteTranslation', 'trans');
      bindNote('noteParaphrase', 'para');
      bindNote('noteChinese', 'zh');
      bindNote('noteMessage', 'msg');

      // Reference Modal
      __byId('grk-', 'btnOpenRefModal').addEventListener('click', () => {
        __byId('grk-', 'refModal').classList.remove('hidden');
        renderRefModal(__byId('grk-', 'refSearchInput').value);
      });
      __byId('grk-', 'btnCloseRefModal').addEventListener('click', () => {
        __byId('grk-', 'refModal').classList.add('hidden');
      });
      __byId('grk-', 'refModal').addEventListener('click', e => {
        if (e.target.id === 'refModal') __byId('grk-', 'refModal').classList.add('hidden');
      });
      __byId('grk-', 'refSearchInput').addEventListener('input', e => {
        renderRefModal(e.target.value);
      });
    }

    // Report Suggestion Modal wiring
    const btnCloseRep = __byId('grk-', 'btnCloseReportModal');
    const repModal = __byId('grk-', 'reportModal');
    const btnCopyRep = __byId('grk-', 'btnCopyReport');
    if (btnCloseRep && repModal) {
      btnCloseRep.addEventListener('click', () => repModal.classList.add('hidden'));
      repModal.addEventListener('click', (e) => { if (e.target === repModal) repModal.classList.add('hidden'); });
    }
    if (btnCopyRep) {
      btnCopyRep.addEventListener('click', async () => {
        const box = __byId('grk-', 'reportPayloadBox');
        if (!box) return;
        try {
          await navigator.clipboard.writeText(box.value);
          showToast('Copied syntax suggestion report to clipboard.');
        } catch (e) {
          box.select();
          document.execCommand('copy');
          showToast('Copied syntax suggestion report.');
        }
      });
    }

    // === P3.2 MORPHGNT & P7 MACULA GREEK ON-DEMAND BOOK LOADERS ===
    async function ensureMorphGntForBook(bookId) {
      if (morphGntBookCache[bookId]) return morphGntBookCache[bookId];
      const file = MORPHGNT_BOOK_FILES[bookId];
      if (!file || !SOURCES.morphgnt) return null;
      const cacheKey = `mg_${bookId}${AUX_VER}_${SOURCES.morphgnt.ref.slice(0, 7)}`;
      try {
        const cached = await idbGetKey(AUX_IDB_NAME, AUX_IDB_STORE, cacheKey, 2);
        if (cached) { morphGntBookCache[bookId] = cached; return cached; }
        const url = SOURCES.morphgnt.url.replace('{ref}', SOURCES.morphgnt.ref).replace('{file}', file);
        const resp = await fetch(url);
        if (!resp.ok) return null;
        const parsed = parseMorphGntBook(await resp.text());
        morphGntBookCache[bookId] = parsed;
        idbPutKey(AUX_IDB_NAME, AUX_IDB_STORE, cacheKey, parsed, 2).catch(() => {});
        return parsed;
      } catch {
        return null;
      }
    }

    async function ensureMaculaGreekForBook(bookId) {
      if (maculaGreekBookCache[bookId]) return maculaGreekBookCache[bookId];
      const file = MACULA_GREEK_BOOK_FILES[bookId];
      if (!file || !SOURCES.maculaG) return null;
      const cacheKey = `macg_${bookId}${AUX_VER}_${SOURCES.maculaG.ref.slice(0, 7)}`;
      try {
        const cached = await idbGetKey(AUX_IDB_NAME, AUX_IDB_STORE, cacheKey, 2);
        if (cached) { maculaGreekBookCache[bookId] = cached; return cached; }
        const url = SOURCES.maculaG.url.replace('{ref}', SOURCES.maculaG.ref).replace('{file}', file);
        const resp = await fetch(url);
        if (!resp.ok) return null;
        const parsed = parseMaculaGreekXmlBook(await resp.text());
        maculaGreekBookCache[bookId] = parsed;
        idbPutKey(AUX_IDB_NAME, AUX_IDB_STORE, cacheKey, parsed, 2).catch(() => {});
        return parsed;
      } catch {
        return null;
      }
    }

    async function hydrateAuxDataForCurrentVerse() {
      const vk = `${state.book}:${state.chapter}:${state.verse}`;
      const tokens = getCurrentTokens();
      if (!tokens) return;
      const [mgBook, macBook] = await Promise.all([
        ensureMorphGntForBook(state.book),
        ensureMaculaGreekForBook(state.book)
      ]);
      let changed = false;
      if (mgBook && mgBook[vk]) {
        annotateMorphGntDisagreements(tokens, mgBook[vk]);
        changed = true;
      }
      if (macBook && macBook[vk]) {
        verseAlignmentCache[vk] = alignMaculaGreekToVerse(tokens, macBook[vk]);
        changed = true;
      }
      if (changed) renderAll();
    }

    function getActiveCurriculum() {
      if (!activeCurriculumId || !activeCurriculumChapter) return null;
      return (ALL_CURRICULA || []).find(c => c.id === activeCurriculumId && c.lang === 'grc') || null;
    }

    function openCurrentParadigm() {
      const tokens = getCurrentTokens();
      if (!tokens || !tokens[state.selectedWordIdx]) return;
      const tok = tokens[state.selectedWordIdx];
      const targetLemma = tok.lemma;
      const isVerb = tok.morph.pos === 'Verb';
      const rows = isVerb ? ['1st Singular','2nd Singular','3rd Singular','1st Plural','2nd Plural','3rd Plural','Participle','Infinitive'] : ['Nominative','Genitive','Dative','Accusative','Vocative'];
      const cols = isVerb ? ['Present','Imperfect','Future','Aorist','Perfect'] : ['Singular','Plural'];
      const cells = {};
      const scanVerse = (vToks) => {
        for (const t of vToks) {
          if (t.lemma !== targetLemma) continue;
          const m = t.morph;
          const rKey = isVerb ? (m.mood === 'Participle' ? 'Participle' : m.mood === 'Infinitive' ? 'Infinitive' : `${m.person} ${m.number}`) : (m.caseVal || 'Nominative');
          const cKey = isVerb ? (m.tense || 'Present') : (m.number || 'Singular');
          if (!rows.includes(rKey) || !cols.includes(cKey)) continue;
          const key = `${rKey}|${cKey}`;
          if (!cells[key]) cells[key] = { forms: [] };
          const ex = cells[key].forms.find(f => f.word === t.word);
          if (ex) ex.count++;
          else cells[key].forms.push({ word: t.word, count: 1 });
        }
      };
      if (state.fullDb && state.fullDb.size > 0) {
        for (const tuples of state.fullDb.values()) scanVerse(expandTuples(tuples));
      } else {
        for (const tuples of Object.values(OPENGNT_BUILTIN.builtin_verses || {})) scanVerse(expandTuples(tuples));
      }
      openParadigmModal({
        lang: 'grc',
        lemma: targetLemma,
        currentForm: tok.word,
        rows,
        cols,
        cells,
        note: state.fullDb && state.fullDb.size > 0
          ? `Collected across all ${state.fullDb.size} loaded NT verses (OpenGNT 3.3).`
          : 'Collected from built-in verses. Load the full OpenGNT database for the complete NT paradigm.'
      });
    }

    async function computeSuggestedVerses() {
      const cur = getActiveCurriculum();
      if (!cur) return [];
      const sourceEntries = [];
      const addMap = (vk, tuples) => {
        const [b, c, v] = vk.split(':');
        const bk = NT_BOOKS.find(x => String(x.id) === b);
        sourceEntries.push({
          ref: vk,
          label: bk ? `${bk.name} ${c}:${v}` : vk,
          rmacs: tuples.map(t => t[2] || '')
        });
      };
      if (state.fullDb && state.fullDb.size > 0) {
        for (const [vk, tuples] of state.fullDb.entries()) addMap(vk, tuples);
      } else {
        for (const [vk, tuples] of Object.entries(OPENGNT_BUILTIN.builtin_verses || {})) addMap(vk, tuples);
      }
      // Use Web Worker when available in browser
      if (typeof Worker !== 'undefined') {
        try {
          return await new Promise((resolve) => {
            const w = new Worker(new URL('./curriculum-worker.js', import.meta.url), { type: 'module' });
            w.onmessage = (e) => { w.terminate(); resolve(e.data?.results || []); };
            w.onerror = () => { w.terminate(); resolve([]); };
            w.postMessage({ verses: sourceEntries, curriculum: cur, maxChapter: activeCurriculumChapter, limit: 30 });
          });
        } catch {
          // fallback to main thread
        }
      }
      return rankSuggestedVerses(
        sourceEntries.map(e => ({ ref: e.ref, label: e.label, decodedTokens: e.rmacs.map(decodeRMAC) })),
        cur,
        activeCurriculumChapter,
        { limit: 30 }
      );
    }

    function applyTypedRmacCode(codeStr) {
      const code = String(codeStr || '').trim().toUpperCase();
      if (!code) return;
      const dec = decodeRMAC(code);
      if (!dec || !dec.pos || dec.pos === 'Unknown') {
        showToast('Invalid RMAC code (example: V-AAI-3S or N-NSM)', 'error');
        return;
      }
      const wState = getWordWork(state.selectedWordIdx);
      wState.pos = dec.pos;
      wState.tense = dec.tense !== '-' ? dec.tense : '';
      wState.voice = dec.voice !== '-' ? dec.voice : '';
      wState.mood = dec.mood !== '-' ? dec.mood : '';
      wState.caseVal = dec.caseVal !== '-' ? dec.caseVal : '';
      wState.number = dec.number !== '-' ? dec.number : '';
      wState.gender = dec.gender !== '-' ? dec.gender : '';
      wState.person = dec.person !== '-' ? dec.person : '';
      saveWork();
      renderAll();
      showToast(`Filled fields from ${code}`, 'ok');
    }

    // Wrap populateVerses & renderAll for unified shell sync + P7 Greek clause view
    const __origPopulateVerses = populateVerses;
    populateVerses = function() {
      __origPopulateVerses();
      onSyncSelectors('nt');
    };
    function buildFallbackGreekClauses(tokens) {
      if (!Array.isArray(tokens) || tokens.length === 0) return [];
      const groups = [];
      let cur = null;
      tokens.forEach((t, idx) => {
        const cid = t.clause || 'c1';
        if (!cur || cur.id !== cid) {
          cur = { id: cid, rule: 'clause', w: [] };
          groups.push(cur);
        }
        cur.w.push(idx + 1);
      });
      return groups;
    }

    function computeGreekClauseBundle(tokens) {
      const vk = `${state.book}:${state.chapter}:${state.verse}`;
      const aligned = verseAlignmentCache[vk];
      const clauses = (aligned && aligned.clauses?.length) ? aligned.clauses : buildFallbackGreekClauses(tokens);
      const clauseMap = aligned?.clauseMap || MACULA_CLAUSE_TRIAL[vk] || null;
      const salienceMap = classifyGreekSalience(tokens, clauses, clauseMap);
      const guardrailMap = {};
      tokens.forEach((t, idx) => {
        const anarthrous = t.morph?.pos === 'Noun' && !hasPrecedingArticle(tokens, idx);
        const gs = findExegeticalGuardrails('grc', t.morph, { anarthrous });
        if (gs.length) guardrailMap[idx] = gs;
      });
      const normToks = tokens.map((t, idx) => {
        const mc = clauseMap?.[String(idx)] || {};
        const m = t.morph || {};
        const mSummary = [m.pos, m.tense, m.voice, m.mood, m.caseVal, m.number, m.gender].filter(x => x && x !== '-').join(' · ');
        return {
          idx,
          displayWord: t.word,
          lemma: t.lemma || '',
          gloss: t.gloss || t.itGloss || '',
          role: mc.role || '',
          dep: mc.dep || '',
          morphSummary: mSummary,
          unaligned: Boolean(mc.unaligned)
        };
      });
      return { clauses, clauseMap, salienceMap, guardrailMap, normToks };
    }

    function openGreekTokenDrawer(idx) {
      const tokens = getCurrentTokens();
      if (!tokens || !tokens[idx]) return;
      const { clauses, clauseMap, salienceMap, guardrailMap, normToks } = computeGreekClauseBundle(tokens);
      const bookObj = NT_BOOKS.find(b => b.id === state.book);
      const verseRef = `${bookObj ? bookObj.en : state.book} ${state.chapter}:${state.verse}`;
      const sug = suggestSyntaxForToken(tokens, idx, state.book, state.chapter, state.verse, { clauseMap });
      const primaryId = sug?.primary?.id || sug?.options?.[0]?.id || '';
      const taxEntry = primaryId ? SYNTAX_BY_ID[primaryId] : null;
      const cl = clauses.find(c => (c.w || []).includes(idx + 1)) || null;
      const refIds = taxEntry?.refs || [];
      openTheologicalDrawer({
        verseRef,
        lang: 'grc',
        uiLang: state.lang,
        token: normToks[idx],
        clause: cl,
        tokens: normToks,
        salience: salienceMap[idx] || null,
        taxonomyEntry: taxEntry,
        textbookRefsHtml: refIds.length ? formatRefsListHtml(refIds) : '',
        guardrails: guardrailMap[idx] || [],
        onToast: showToast
      });
    }

    const __origRenderAll = renderAll;
    renderAll = function() {
      __origRenderAll();
      onSyncSelectors('nt');
      const host = __byId('grk-', 'clauseViewHost');
      const tokens = getCurrentTokens();
      if (host && tokens && tokens.length) {
        const { clauses, salienceMap, guardrailMap, normToks } = computeGreekClauseBundle(tokens);
        const bookObj = NT_BOOKS.find(b => b.id === state.book);
        const verseRef = `${bookObj ? bookObj.en : state.book} ${state.chapter}:${state.verse}`;
        renderSharedClauseView(host, {
          lang: 'grc',
          clauses,
          tokens: normToks,
          selectedIdx: state.selectedWordIdx,
          depth: state.depth,
          salienceMap,
          guardrailMap,
          verseRef,
          uiLang: state.lang,
          onToast: showToast,
          onSelect: (idx) => { state.selectedWordIdx = idx; renderAll(); },
          onInspect: (idx) => openGreekTokenDrawer(idx)
        });
      }
    };

    // Boot
    initSelectors();
    bindEvents();
    renderAll();
    hydrateAuxDataForCurrentVerse();

    return {
      getState: () => ({ book: state.book, chapter: state.chapter, verse: state.verse, lang: state.lang }),
      getBooks: () => NT_BOOKS,
      getBuiltinSet: () => new Set(Object.keys(OPENGNT_BUILTIN.builtin_verses).map(k => parseInt(k.split(':')[0], 10))),
      navigate: async (b, c, v) => {
        await navigateVerse(b, c, v);
        hydrateAuxDataForCurrentVerse();
      },
      step: (d) => {
        stepVerse(d);
        hydrateAuxDataForCurrentVerse();
      },
      jumpToRef: async (refStr, tokIdx = 0) => {
        const parts = String(refStr || '').split(':');
        if (parts.length === 3) {
          await navigateVerse(Number(parts[0]), Number(parts[1]), Number(parts[2]));
          state.selectedWordIdx = Number(tokIdx) || 0;
          renderAll();
          hydrateAuxDataForCurrentVerse();
        }
      },
      setDepth: (d) => {
        if (state.depth !== d) {
          state.depth = d;
          renderAll();
        }
      },
      setLang: (l) => {
        if (state.lang !== l) {
          state.lang = l;
          initSelectors();
          applyI18n();
          renderAll();
        }
      },
      setCurriculum: (cid, chN) => {
        activeCurriculumId = cid || '';
        activeCurriculumChapter = Number(chN) || 0;
        renderAll();
      },
      getCurriculumState: () => ({ id: activeCurriculumId, chapter: activeCurriculumChapter }),
      getSuggestedVerses: () => computeSuggestedVerses(),
      openParadigm: () => openCurrentParadigm(),
      applyTypedCode: (code) => applyTypedRmacCode(code),
      ensureLoaded: () => {
        if (!getCurrentTokens()) {
          navigateVerse(state.book, state.chapter, state.verse);
        }
        hydrateAuxDataForCurrentVerse();
      },
      refresh: () => {
        populateChapters();
        renderAll();
      }
    };
}
