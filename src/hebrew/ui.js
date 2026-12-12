/**
 * Biblical Hebrew (OT) Morphosyntax Workbench UI (P1–P7 modularized).
 * Imports all pure morphology, XML parsing, coaching, grading, learning-loop,
 * curriculum, and clause-view engines from /src/hebrew/* and /src/shared/*.
 */
import { escapeHtml } from '../shared/i18n.js';
import { formatRefsListHtml } from '../shared/refs.js';
import {
  STORAGE_KEYS,
  recordCheckEvent,
  updateLeitnerCard,
  idbGetKey,
  idbPutKey,
  idbPruneStaleKeys,
  idbGetAllValues
} from '../shared/storage.js';
import { collectConfusionHints, findExegeticalGuardrails } from '../shared/confusions.js';
import { getUncoveredFields, rankSuggestedVerses } from '../shared/curriculum.js';
import { renderClauseView as renderSharedClauseView, openTheologicalDrawer } from '../shared/clause-view.js';
import { openParadigmModal } from '../shared/learning-ui.js';
import {
  BINYAN_MAP, CONJ_MAP, NOUN_TYPE_MAP, ADJ_TYPE_MAP, PRON_TYPE_MAP, PART_TYPE_MAP,
  PERSON_MAP, GENDER_MAP, NUMBER_MAP, STATE_MAP, SPLIT_OPTIONS, POS_OPTIONS, ROLE_META,
  stripHebrewMarks, decodeOshbMorph, decodeSingleOshbPart, cleanTranslit, cleanZh, classifyHebrewSalience
} from './morph.js';
import { parseOshbXmlBook, parseMaculaXmlChapter, mergeOshbAndMacula } from './data-load.js';
import { coachSyntaxForToken, setHebrewCurated, setHebrewRulePolicy } from './coach.js';
import { evaluateWordWork } from './grade.js';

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

export function initHebrewApp(ctx) {
  const {
    taxonomy: SYNTAX_TAXONOMY,
    curated: CHECKED_COACHING,
    sources: SOURCES,
    rulePolicy: RULE_POLICY,
    curricula: ALL_CURRICULA,
    isAdmin = false,
    onSyncSelectors = () => {}
  } = ctx;

  setHebrewCurated(CHECKED_COACHING);
  setHebrewRulePolicy(RULE_POLICY);

  const SYNTAX_BY_ID = Object.fromEntries((SYNTAX_TAXONOMY || []).map(s => [s.id, s]));
  const SYNTAX_DOMAINS = [
    { id: 'verb',   en: 'Verbal Conjugation & Discourse', zh: '動詞態式與篇章功能' },
    { id: 'nom',    en: 'Nominal, Construct & Object',    zh: '名詞、附屬態與受詞' },
    { id: 'prep',   en: 'Prepositions (בְּ / לְ / מִן)',     zh: '介系詞用法' },
    { id: 'part',   en: 'Particles & Conjunctions',       zh: '助詞與連接詞' },
    { id: 'clause', en: 'Clause-Level Syntax',            zh: '子句層級句法' }
  ];

  // P2.7 versioned IndexedDB helpers
  const IDB_NAME = 'syntaxis_hebrew_cache_v2';
  const IDB_STORE = 'chapters';
  const CACHE_VER_SUFFIX = `_v${SOURCES.parserVersion || 2}_${(SOURCES.oshb?.ref || 'pinned').slice(0, 7)}`;
  const idbGet = (key) => idbGetKey(IDB_NAME, IDB_STORE, key, 2);
  const idbPut = (key, val) => idbPutKey(IDB_NAME, IDB_STORE, key, val, 2);
  idbPruneStaleKeys(IDB_NAME, IDB_STORE, CACHE_VER_SUFFIX, 2).catch(() => {});

  // P6 curriculum & P5.7 decide-then-reveal runtime state
  let activeCurriculumId = '';
  let activeCurriculumChapter = 0;
  let decideRevealMode = false;
  let diagnosticAnswered = false;

    /* MODULE 1: DATA — BUILT-IN PRE-ALIGNED CORPUS & 39-BOOK OT CATALOG
       ========================================================================= */
    const HEBREW_BUILTIN = {};

    // All 39 OT Books with verified OSHB filenames and MACULA lowfat prefixes
    const OT_BOOKS = [
      { id: 1,  name: 'Genesis',        zh: '創世記',     heb: 'בְּרֵאשִׁית',   oshb: 'Gen',   mac: '01-Gen', ch: 50 },
      { id: 2,  name: 'Exodus',         zh: '出埃及記',   heb: 'שְׁמוֹת',       oshb: 'Exod',  mac: '02-Exo', ch: 40 },
      { id: 3,  name: 'Leviticus',      zh: '利未記',     heb: 'וַיִּקְרָא',    oshb: 'Lev',   mac: '03-Lev', ch: 27 },
      { id: 4,  name: 'Numbers',        zh: '民數記',     heb: 'בְּמִדְבַּר',   oshb: 'Num',   mac: '04-Num', ch: 36 },
      { id: 5,  name: 'Deuteronomy',    zh: '申命記',     heb: 'דְּבָרִים',     oshb: 'Deut',  mac: '05-Deu', ch: 34 },
      { id: 6,  name: 'Joshua',         zh: '約書亞記',   heb: 'יְהוֹשֻׁעַ',    oshb: 'Josh',  mac: '06-Jos', ch: 24 },
      { id: 7,  name: 'Judges',         zh: '士師記',     heb: 'שׁוֹפְטִים',    oshb: 'Judg',  mac: '07-Jdg', ch: 21 },
      { id: 8,  name: 'Ruth',           zh: '路得記',     heb: 'רוּת',          oshb: 'Ruth',  mac: '08-Rut', ch: 4  },
      { id: 9,  name: '1 Samuel',       zh: '撒母耳記上', heb: 'שְׁמוּאֵל א',   oshb: '1Sam',  mac: '09-1Sa', ch: 31 },
      { id: 10, name: '2 Samuel',       zh: '撒母耳記下', heb: 'שְׁמוּאֵל ב',   oshb: '2Sam',  mac: '10-2Sa', ch: 24 },
      { id: 11, name: '1 Kings',        zh: '列王紀上',   heb: 'מְלָכִים א',    oshb: '1Kgs',  mac: '11-1Ki', ch: 22 },
      { id: 12, name: '2 Kings',        zh: '列王紀下',   heb: 'מְלָכִים ב',    oshb: '2Kgs',  mac: '12-2Ki', ch: 25 },
      { id: 13, name: '1 Chronicles',   zh: '歷代志上',   heb: 'דִּבְרֵי הַיָּמִים א', oshb: '1Chr', mac: '13-1Ch', ch: 29 },
      { id: 14, name: '2 Chronicles',   zh: '歷代志下',   heb: 'דִּבְרֵי הַיָּמִים ב', oshb: '2Chr', mac: '14-2Ch', ch: 36 },
      { id: 15, name: 'Ezra',           zh: '以斯拉記',   heb: 'עֶזְרָא',       oshb: 'Ezra',  mac: '15-Ezr', ch: 10 },
      { id: 16, name: 'Nehemiah',       zh: '尼希米記',   heb: 'נְחֶמְיָה',     oshb: 'Neh',   mac: '16-Neh', ch: 13 },
      { id: 17, name: 'Esther',         zh: '以斯帖記',   heb: 'אֶסְתֵּר',      oshb: 'Esth',  mac: '17-Est', ch: 10 },
      { id: 18, name: 'Job',            zh: '約伯記',     heb: 'אִיּוֹב',       oshb: 'Job',   mac: '18-Job', ch: 42 },
      { id: 19, name: 'Psalms',         zh: '詩篇',       heb: 'תְּהִלִּים',    oshb: 'Ps',    mac: '19-Psa', ch: 150 },
      { id: 20, name: 'Proverbs',       zh: '箴言',       heb: 'מִשְׁלֵי',      oshb: 'Prov',  mac: '20-Pro', ch: 31 },
      { id: 21, name: 'Ecclesiastes',   zh: '傳道書',     heb: 'קֹהֶלֶת',       oshb: 'Eccl',  mac: '21-Ecc', ch: 12 },
      { id: 22, name: 'Song of Songs',  zh: '雅歌',       heb: 'שִׁיר הַשִּׁירִים', oshb: 'Song', mac: '22-Sng', ch: 8 },
      { id: 23, name: 'Isaiah',         zh: '以賽亞書',   heb: 'יְשַׁעְיָהוּ',  oshb: 'Isa',   mac: '23-Isa', ch: 66 },
      { id: 24, name: 'Jeremiah',       zh: '耶利米書',   heb: 'יִרְמְיָהוּ',   oshb: 'Jer',   mac: '24-Jer', ch: 52 },
      { id: 25, name: 'Lamentations',   zh: '耶利米哀歌', heb: 'אֵיכָה',        oshb: 'Lam',   mac: '25-Lam', ch: 5  },
      { id: 26, name: 'Ezekiel',        zh: '以西結書',   heb: 'יְחֶזְקֵאל',    oshb: 'Ezek',  mac: '26-Ezk', ch: 48 },
      { id: 27, name: 'Daniel',         zh: '但以理書',   heb: 'דָּנִיֵּאל',    oshb: 'Dan',   mac: '27-Dan', ch: 12 },
      { id: 28, name: 'Hosea',          zh: '何西阿書',   heb: 'הוֹשֵׁעַ',      oshb: 'Hos',   mac: '28-HOS', ch: 14 },
      { id: 29, name: 'Joel',           zh: '約珥書',     heb: 'יוֹאֵל',        oshb: 'Joel',  mac: '29-Jol', ch: 4  },
      { id: 30, name: 'Amos',           zh: '阿摩司書',   heb: 'עָמוֹס',        oshb: 'Amos',  mac: '30-Amo', ch: 9  },
      { id: 31, name: 'Obadiah',        zh: '俄巴底亞書', heb: 'עֹבַדְיָה',     oshb: 'Obad',  mac: '31-Oba', ch: 1  },
      { id: 32, name: 'Jonah',          zh: '約拿書',     heb: 'יוֹנָה',        oshb: 'Jonah', mac: '32-Jon', ch: 4  },
      { id: 33, name: 'Micah',          zh: '彌迦書',     heb: 'מִיכָה',        oshb: 'Mic',   mac: '33-Mic', ch: 7  },
      { id: 34, name: 'Nahum',          zh: '那鴻書',     heb: 'נַחוּם',        oshb: 'Nah',   mac: '34-Nam', ch: 3  },
      { id: 35, name: 'Habakkuk',       zh: '哈巴谷書',   heb: 'חֲבַקּוּק',     oshb: 'Hab',   mac: '35-Hab', ch: 3  },
      { id: 36, name: 'Zephaniah',      zh: '西番雅書',   heb: 'צְפַנְיָה',     oshb: 'Zeph',  mac: '36-Zep', ch: 3  },
      { id: 37, name: 'Haggai',         zh: '哈該書',     heb: 'חַגַּי',        oshb: 'Hag',   mac: '37-Hag', ch: 2  },
      { id: 38, name: 'Zechariah',      zh: '撒迦利亞書', heb: 'זְכַרְיָה',     oshb: 'Zech',  mac: '38-Zec', ch: 14 },
      { id: 39, name: 'Malachi',        zh: '瑪拉基書',   heb: 'מַלְאָכִי',     oshb: 'Mal',   mac: '39-Mal', ch: 3  }
    ];

    /* =========================================================================
       MODULE 2: BILINGUAL I18N (EN / 繁體中文)
       ========================================================================= */
    const I18N = {
      en: {
        subtitle: 'Zero-AI Biblical Hebrew Morphosyntax Workbench',
        uploadBtn: 'Import XML',
        textbookIndex: 'Syntax Index',
        reportBtn: 'Report',
        book: 'Book', ch: 'Ch', vs: 'Vs', presets: 'Presets:',
        revealAll: 'Reveal All', reset: 'Reset', exportCsv: 'Export CSV',
        parsedProgress: 'Parsed:', accuracy: 'Accuracy:',
        ribbonHint: 'Click any Hebrew word (right-to-left) to practice morpheme splitting, parsing, and syntax coaching.',
        lemma: 'Lemma:',
        step0Title: 'Word Splitting (Prefixes & Suffixes)',
        badgeDataset: 'From dataset',
        splitHint: 'Select any attached prefixes or pronominal suffix on this word (graded against OSHB morpheme boundaries):',
        step1Title: 'Core Word Morphology Parsing',
        autoParseBtn: 'Fill Parsing (Focus on Syntax)',
        lblPos: 'Part of Speech (Core Stem)',
        step2Title: 'Syntax Reasoning (Arnold & Choi · IBHS · JM)',
        lblSyntaxDomain: 'Syntax Domain',
        lblSyntaxUse: 'Specific Syntactical Reading',
        checkBtn: 'Check My Parsing',
        showAnswerBtn: 'Show Coach & Answer',
        tabChart: 'Morph Chart',
        tabClauses: 'Clause View (MACULA)',
        legendOk: 'Verified', legendActive: 'Active', legendDraft: 'Draft',
        notesTitle: 'Verse Translation, Paraphrase & Exegetical Notes',
        notesSaved: 'Auto-saved locally · Student & Dataset columns kept separate in CSV',
        lblTranslation: 'Literal Translation',
        lblParaphrase: 'Exegetical Paraphrase',
        lblChinese: 'Chinese Rendering (中文譯文)',
        lblMessage: 'Theological / Exegetical Note',
        modalTitle: 'Biblical Hebrew Syntax Index',
        modalSub: 'Original coaching summaries cross-referenced to Arnold & Choi (GBHS), Waltke & O\'Connor (IBHS), and Joüon–Muraoka (GBH)',
        reportModalTitle: 'Report a Parsing or Alignment Issue',
        reportModalSub: 'Captures the exact verse, word, OSHB code, and MACULA clause for review.',
        copyReportBtn: 'Copy Structured Report',
        quizHidden: 'Practice: Gloss Hidden',
        quizShown: 'Study: Gloss Shown',
        layoutHoriz: 'RTL Columns',
        layoutVert: 'Vertical Table'
      },
      zh: {
        subtitle: '零 AI 成本 · 聖經希伯來文形態句法工作台',
        uploadBtn: '匯入 XML',
        textbookIndex: '句法索引',
        reportBtn: '回報問題',
        book: '書卷', ch: '章', vs: '節', presets: '精選經文：',
        revealAll: '顯示全部建議', reset: '重置', exportCsv: '匯出 CSV',
        parsedProgress: '已拆字：', accuracy: '準確率：',
        ribbonHint: '點擊上方任一希伯來字詞（由右至左），逐步練習詞素切分、形態拆字與句法推理。',
        lemma: '原形：',
        step0Title: '詞素切分（前綴與人稱後綴）',
        badgeDataset: '來自語料庫',
        splitHint: '勾選附著於此字詞的前綴或人稱代詞後綴（依 OSHB 語料庫邊界評分）：',
        step1Title: '核心字詞形態拆字（Parsing）',
        autoParseBtn: '自動填寫拆字（專注句法）',
        lblPos: '核心詞性（Part of Speech）',
        step2Title: '句法推理教練（Arnold & Choi · IBHS · JM）',
        lblSyntaxDomain: '句法大類',
        lblSyntaxUse: '具體句法讀法',
        checkBtn: '核對我的拆字',
        showAnswerBtn: '顯示教練提示與答案',
        tabChart: '形態句法表',
        tabClauses: '子句結構（MACULA）',
        legendOk: '已核對', legendActive: '目前字詞', legendDraft: '草稿',
        notesTitle: '經文直譯、釋經意譯與研經筆記',
        notesSaved: '自動存於本機瀏覽器 · CSV 匯出嚴格區分學生作答與語料庫答案',
        lblTranslation: '英文直譯（Literal）',
        lblParaphrase: '釋經意譯（Paraphrase）',
        lblChinese: '中文譯文',
        lblMessage: '神學與釋經觀察',
        modalTitle: '聖經希伯來文句法分類索引',
        modalSub: '原創教學說明，對照 Arnold & Choi (GBHS)、Waltke & O\'Connor (IBHS) 與 Joüon–Muraoka (GBH)',
        reportModalTitle: '回報拆字或語料對齊問題',
        reportModalSub: '自動附帶章節、字序、OSHB 形態碼與 MACULA 子句編號。',
        copyReportBtn: '複製問題報告',
        quizHidden: '練習模式：隱藏字義',
        quizShown: '研讀模式：顯示字義',
        layoutHoriz: '由右至左直欄',
        layoutVert: '縱向詳表'
      }
    };

    /* =========================================================================

    /* MODULE 8: APPLICATION STATE & LOCAL PERSISTENCE
       ========================================================================= */
    const STORAGE_KEY = 'syntaxis_hebrew_work_v1';
    const state = {
      lang: 'en',
      depth: 'student',
      bookId: 8,
      chapter: 1,
      verse: 1,
      selectedIdx: 0,
      quizMode: true,
      showVowels: true,
      showAccents: false,
      layout: 'horizontal', // 'horizontal' | 'vertical'
      rightTab: 'chart',    // 'chart' | 'clauses'
      runtimeVerses: Object.assign({}, HEBREW_BUILTIN),
      oshbBookCache: {},    // osisBook -> raw XML string (in-memory)
      work: {}              // verseKey -> { words: { idx: {...} }, notes: {...} }
    };

    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) state.work = JSON.parse(saved);
    } catch (e) {}

    function saveWork() {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.work)); } catch (e) {}
    }

    function verseKey(b = state.bookId, c = state.chapter, v = state.verse) {
      return `${b}:${c}:${v}`;
    }

    function getVerseWork(vk = verseKey()) {
      if (!state.work[vk]) state.work[vk] = { words: {}, notes: { translation: '', paraphrase: '', chinese: '', message: '' } };
      return state.work[vk];
    }

    function getWordWork(idx, vk = verseKey()) {
      const vw = getVerseWork(vk);
      if (!vw.words[idx]) {
        vw.words[idx] = { splits: [], morph: {}, syntaxDomain: '', syntaxId: '', checked: false, revealed: false, isCorrect: false };
      }
      return vw.words[idx];
    }

    function getCurrentVerseObj() {
      return state.runtimeVerses[verseKey()] || null;
    }

    function showToast(msg, tone = 'dark') {
      const host = __byId('heb-', 'toastHost');
      const div = document.createElement('div');
      const bg = tone === 'error' ? 'bg-red-800 text-white' : tone === 'ok' ? 'bg-emerald-800 text-white' : 'bg-zinc-900 text-white';
      div.className = `${bg} text-xs font-medium px-3.5 py-2 rounded-md shadow-lg pointer-events-auto transition-opacity duration-200`;
      div.textContent = msg;
      host.appendChild(div);
      setTimeout(() => { div.style.opacity = '0'; setTimeout(() => div.remove(), 220); }, 2800);
    }

    function setProgress(show, text = '', pct = 20) {
      const wrap = __byId('heb-', 'dbProgressWrap');
      wrap.classList.toggle('hidden', !show);
      if (text) __byId('heb-', 'dbProgressText').textContent = text;
      __byId('heb-', 'dbProgressBar').style.width = `${pct}%`;
    }

    /* =========================================================================
       MODULE 9: ON-DEMAND FULL OLD TESTAMENT LOADER (OSHB + MACULA)
       ========================================================================= */
    async function loadChapterFromGitHub(bookId, chNum) {
      const book = OT_BOOKS.find(b => b.id === bookId);
      if (!book) return false;
      const cacheKey = `ch_${bookId}_${chNum}${CACHE_VER_SUFFIX}`;

      // 1. Check IndexedDB cache first
      const cached = await idbGet(cacheKey);
      if (cached && cached.verses && Object.keys(cached.verses).length > 0) {
        Object.assign(state.runtimeVerses, cached.verses);
        return true;
      }

      // 2. Fetch OSHB book XML (cached in memory per book) + MACULA chapter XML
      const chPad = String(chNum).padStart(3, '0');
      const oshbUrl = SOURCES.oshb.url.replace("{ref}", SOURCES.oshb.ref).replace("{book}", book.oshb);
      const macUrl  = SOURCES.maculaH.url.replace("{ref}", SOURCES.maculaH.ref).replace("{mac}", book.mac).replace("{ch}", chPad);

      setProgress(true, `Loading ${book.name} ${chNum} from OSHB & MACULA Hebrew...`, 35);
      try {
        let oshbXml = state.oshbBookCache[book.oshb];
        if (!oshbXml) {
          const r1 = await fetch(oshbUrl);
          if (!r1.ok) throw new Error(`OSHB HTTP ${r1.status}`);
          oshbXml = await r1.text();
          state.oshbBookCache[book.oshb] = oshbXml;
        }
        setProgress(true, `Aligning MACULA clauses for ${book.name} ${chNum}...`, 70);
        let macVerses = null;
        try {
          const r2 = await fetch(macUrl);
          if (r2.ok) {
            const macXml = await r2.text();
            macVerses = parseMaculaXmlChapter(macXml);
          }
        } catch (e) {
          // MACULA optional fallback: OSHB still works standalone!
        }

        const oshbVerses = parseOshbXmlBook(oshbXml, book.oshb, chNum);
        const merged = mergeOshbAndMacula(bookId, chNum, oshbVerses, macVerses);
        if (Object.keys(merged.verses).length === 0) throw new Error('No verses found in chapter');

        Object.assign(state.runtimeVerses, merged.verses);
        await idbPut(cacheKey, merged);
        setProgress(true, `Loaded ${book.name} ${chNum} (${Object.keys(merged.verses).length} verses)`, 100);
        setTimeout(() => setProgress(false), 600);
        updateDbStatusUI();
        showToast(`${book.name} ${chNum} loaded & cached (${Object.keys(merged.verses).length} verses)`, 'ok');
        return true;
      } catch (err) {
        setProgress(false);
        showToast(`Could not fetch ${book.name} ${chNum} (${err.message}). Built-in verses remain available offline.`, 'error');
        return false;
      }
    }

    function updateDbStatusUI() {
      const count = Object.keys(state.runtimeVerses).length;
      const el = __byId('heb-', 'dbStatusLabel');
      el.textContent = state.lang === 'zh'
        ? count ? `API 已快取 ${count} 節 · 全舊約 39 卷` : '即時 API · 全舊約 39 卷 (OSHB + MACULA)'
        : count ? `${count} Verses Cached · Live 39-Book OT` : 'Live API · 39-Book OT (OSHB + MACULA)';
    }

    /* =========================================================================

    /* MODULE 11: UI RENDERERS
       ========================================================================= */
    function initBookSelector() {
      const sel = __byId('heb-', 'selBook');
      sel.innerHTML = OT_BOOKS.map(b =>
        `<option value="${b.id}">${state.lang === 'zh' ? `${b.zh} (${b.name})` : `${b.name} · ${b.heb}`}</option>`
      ).join('');
      sel.value = String(state.bookId);
    }

    function populateChapters() {
      const book = OT_BOOKS.find(b => b.id === state.bookId);
      const sel = __byId('heb-', 'selChapter');
      let html = '';
      for (let c = 1; c <= book.ch; c++) {
        html += `<option value="${c}">${c}</option>`;
      }
      sel.innerHTML = html;
      sel.value = String(state.chapter);
    }

    function populateVerses() {
      const sel = __byId('heb-', 'selVerse');
      const prefix = `${state.bookId}:${state.chapter}:`;
      const avail = Object.keys(state.runtimeVerses)
        .filter(k => k.startsWith(prefix))
        .map(k => parseInt(k.split(':')[2], 10))
        .sort((a, b) => a - b);
      const maxV = avail.length ? Math.max(...avail) : 25;
      const list = avail.length ? avail : Array.from({ length: maxV }, (_, i) => i + 1);
      sel.innerHTML = list.map(v => `<option value="${v}">${v}</option>`).join('');
      if (!list.includes(state.verse)) state.verse = list[0];
      sel.value = String(state.verse);
    }

    async function navigateVerse(bookId, ch, v) {
      state.bookId = bookId;
      state.chapter = ch;
      state.verse = v;
      state.selectedIdx = 0;

      __byId('heb-', 'selBook').value = String(bookId);
      populateChapters();

      if (!state.runtimeVerses[`${bookId}:${ch}:${v}`]) {
        await loadChapterFromGitHub(bookId, ch);
      }
      populateVerses();
      renderAll();
    }

    function stepVerse(delta) {
      const prefix = `${state.bookId}:${state.chapter}:`;
      const avail = Object.keys(state.runtimeVerses)
        .filter(k => k.startsWith(prefix))
        .map(k => parseInt(k.split(':')[2], 10))
        .sort((a, b) => a - b);
      const idx = avail.indexOf(state.verse);
      if (idx !== -1 && idx + delta >= 0 && idx + delta < avail.length) {
        navigateVerse(state.bookId, state.chapter, avail[idx + delta]);
      } else {
        const book = OT_BOOKS.find(b => b.id === state.bookId);
        const nextCh = state.chapter + delta;
        if (nextCh >= 1 && nextCh <= book.ch) {
          navigateVerse(state.bookId, nextCh, 1);
        }
      }
    }

    function renderVerseRibbon() {
      const vObj = getCurrentVerseObj();
      const book = OT_BOOKS.find(b => b.id === state.bookId);
      __byId('heb-', 'verseHeading').textContent =
        state.lang === 'zh' ? `${book.zh} ${state.chapter}:${state.verse}` : `${book.name} ${state.chapter}:${state.verse}`;

      const ribbon = __byId('heb-', 'hebrewVerseRibbon');
      if (!vObj) {
        __byId('heb-', 'verseMeta').textContent = 'Not loaded yet';
        ribbon.innerHTML = `<div class="w-full text-center py-6 text-sm text-muted">
          <p class="mb-2">Chapter not loaded yet.</p>
          <button id="btnInlineFetch" type="button" class="px-3.5 py-1.5 rounded-md bg-accent text-white text-xs font-medium hover:bg-accentDark">Fetch ${book.name} ${state.chapter} from OSHB + MACULA</button>
        </div>`;
        const b = __byId('heb-', 'btnInlineFetch');
        if (b) b.addEventListener('click', () => navigateVerse(state.bookId, state.chapter, state.verse));
        return;
      }

      const tokens = vObj.t;
      const clauses = vObj.c || [];
      __byId('heb-', 'verseMeta').textContent = `${tokens.length} words · ${clauses.length} clauses · OSHB WLC 4.20 + MACULA`;

      const alignWrap = __byId('heb-', 'statAlignmentWrap');
      if (vObj.unmatched && vObj.unmatched > 0) {
        alignWrap.classList.remove('hidden');
        alignWrap.classList.add('flex');
        __byId('heb-', 'statAlignmentText').textContent = `${vObj.unmatched} unmatched`;
      } else {
        alignWrap.classList.add('hidden');
        alignWrap.classList.remove('flex');
      }

      const activeTok = tokens[state.selectedIdx] || tokens[0];
      const activeClause = activeTok ? activeTok.cl : '';

      ribbon.innerHTML = tokens.map((tok, idx) => {
        const ww = getWordWork(idx);
        const isActive = idx === state.selectedIdx;
        const isPeer = !isActive && activeClause && tok.cl === activeClause;
        const dotColor = ww.checked ? (ww.isCorrect ? 'bg-emerald-600' : 'bg-red-500') : (ww.morph && ww.morph.pos ? 'bg-amber-500' : 'bg-zinc-300');
        const roleCls = tok.rl ? `role-${tok.rl}` : '';
        const disp = stripHebrewMarks(tok.w, state.showVowels, state.showAccents) + (tok.mq ? '־' : '');
        const kqTag = tok.kv ? `<span class="text-[9px] font-mono px-1 rounded bg-amber-100 text-amber-900 ml-1" title="Ketiv/Qere">K/Q</span>` : '';
        const glossLine = !state.quizMode ? `<span class="block text-[10px] font-sans text-muted leading-tight mt-0.5 text-center" dir="ltr">${escapeHtml(tok.g || '')}</span>` : '';

        return `<button type="button" data-word-idx="${idx}" class="word-chip ${isActive ? 'active' : ''} ${isPeer ? 'clause-peer' : ''} inline-flex flex-col items-center px-2.5 py-1.5 rounded-md border border-hairline bg-paper">
          <span class="flex items-center gap-1">
            <span class="heb text-2xl sm:text-[28px] leading-snug text-ink ${roleCls}">${escapeHtml(disp)}</span>
            ${kqTag}
          </span>
          ${glossLine}
          <span class="w-1.5 h-1.5 rounded-full ${dotColor} mt-1"></span>
        </button>`;
      }).join('');

      ribbon.querySelectorAll('[data-word-idx]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.selectedIdx = parseInt(btn.getAttribute('data-word-idx'), 10);
          renderAll();
        });
      });
    }

    function updateVerseStats() {
      const vObj = getCurrentVerseObj();
      if (!vObj) return;
      const total = vObj.t.length;
      let parsed = 0, correct = 0;
      vObj.t.forEach((_, i) => {
        const ww = getWordWork(i);
        if (ww.checked || (ww.morph && ww.morph.pos)) parsed++;
        if (ww.checked && ww.isCorrect) correct++;
      });
      __byId('heb-', 'statParsed').textContent = `${parsed} / ${total}`;
      const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
      __byId('heb-', 'statAccuracy').textContent = `${pct}%`;
    }

    function buildSelectOptions(mapObj, selectedVal, placeholder = '— Select —') {
      let html = `<option value="">${placeholder}</option>`;
      Object.entries(mapObj).forEach(([k, v]) => {
        html += `<option value="${k}" ${k === selectedVal ? 'selected' : ''}>${v} (${k})</option>`;
      });
      return html;
    }

    function renderDynamicMorphFields(pos, morphState) {
      const container = __byId('heb-', 'dynamicMorphFields');
      const fields = [];
      if (pos === 'V') {
        fields.push({ id: 'binyan', label: 'Binyan (Stem)', map: BINYAN_MAP });
        fields.push({ id: 'conj',   label: 'Conjugation',   map: CONJ_MAP });
        if (!['a', 'c'].includes(morphState.conj)) {
          if (!['r', 's', 'v'].includes(morphState.conj)) {
            fields.push({ id: 'person', label: 'Person', map: PERSON_MAP });
          }
          fields.push({ id: 'gender', label: 'Gender', map: GENDER_MAP });
          fields.push({ id: 'number', label: 'Number', map: NUMBER_MAP });
          if (['r', 's'].includes(morphState.conj)) {
            fields.push({ id: 'state', label: 'State', map: STATE_MAP });
          }
        }
      } else if (pos === 'N') {
        fields.push({ id: 'sub',    label: 'Noun Type', map: NOUN_TYPE_MAP });
        fields.push({ id: 'gender', label: 'Gender',    map: GENDER_MAP });
        fields.push({ id: 'number', label: 'Number',    map: NUMBER_MAP });
        fields.push({ id: 'state',  label: 'State',     map: STATE_MAP });
      } else if (pos === 'A') {
        fields.push({ id: 'sub',    label: 'Type',   map: ADJ_TYPE_MAP });
        fields.push({ id: 'gender', label: 'Gender', map: GENDER_MAP });
        fields.push({ id: 'number', label: 'Number', map: NUMBER_MAP });
        fields.push({ id: 'state',  label: 'State',  map: STATE_MAP });
      } else if (pos === 'P') {
        fields.push({ id: 'sub',    label: 'Pronoun Type', map: PRON_TYPE_MAP });
        fields.push({ id: 'person', label: 'Person',       map: PERSON_MAP });
        fields.push({ id: 'gender', label: 'Gender',       map: GENDER_MAP });
        fields.push({ id: 'number', label: 'Number',       map: NUMBER_MAP });
      } else if (pos === 'T') {
        fields.push({ id: 'sub', label: 'Particle Type', map: PART_TYPE_MAP });
      }

      if (fields.length === 0) {
        container.innerHTML = `<div class="col-span-full text-xs text-muted italic">No further inflectional fields for this part of speech.</div>`;
        return;
      }

      container.innerHTML = fields.map(f => `
        <div>
          <label class="block text-[10px] font-mono uppercase text-muted mb-1">${f.label}</label>
          <select data-morph-field="${f.id}" class="w-full text-xs bg-paper border border-hairline rounded-md px-2 py-1.5 text-ink">
            ${buildSelectOptions(f.map, morphState[f.id] || '')}
          </select>
        </div>
      `).join('');

      container.querySelectorAll('[data-morph-field]').forEach(sel => {
        sel.addEventListener('change', () => {
          const ww = getWordWork(state.selectedIdx);
          const fName = sel.getAttribute('data-morph-field');
          ww.morph[fName] = sel.value;
          ww.checked = false;
          saveWork();
          if (fName === 'conj') renderDynamicMorphFields(ww.morph.pos, ww.morph);
          renderMorphChart();
          updateVerseStats();
        });
      });
    }

    function renderSyntaxDropdowns(ww) {
      const domSel = __byId('heb-', 'dropSyntaxDomain');
      const useSel = __byId('heb-', 'dropSyntaxUse');
      const domains = [...new Set(SYNTAX_TAXONOMY.map(s => s.domain))];

      domSel.innerHTML = `<option value="">— Select Syntax Domain —</option>` +
        domains.map(d => `<option value="${d}" ${ww.syntaxDomain === d ? 'selected' : ''}>${d}</option>`).join('');

      const filtered = ww.syntaxDomain ? SYNTAX_TAXONOMY.filter(s => s.domain === ww.syntaxDomain) : SYNTAX_TAXONOMY;
      useSel.innerHTML = `<option value="">— Select Specific Reading —</option>` +
        filtered.map(s => `<option value="${s.id}" ${ww.syntaxId === s.id ? 'selected' : ''}>${state.lang === 'zh' ? s.zh : s.en}</option>`).join('');

      const prev = __byId('heb-', 'selectedSyntaxPreview');
      if (ww.syntaxId && SYNTAX_BY_ID[ww.syntaxId]) {
        const s = SYNTAX_BY_ID[ww.syntaxId];
        prev.classList.remove('hidden');
        prev.innerHTML = `<div class="font-medium text-ink">${escapeHtml(state.lang === 'zh' ? s.zh : s.en)}</div>
          <div class="mt-0.5">${escapeHtml(s.desc)}</div>
          <div class="mt-1 font-mono text-[10px] text-accent">${formatRefsListHtml(s.refs)}</div>`;
      } else {
        prev.classList.add('hidden');
      }
    }

    function renderInspector() {
      const vObj = getCurrentVerseObj();
      if (!vObj || !vObj.t.length) return;
      if (state.selectedIdx >= vObj.t.length) state.selectedIdx = 0;
      const tok = vObj.t[state.selectedIdx];
      const decoded = decodeOshbMorph(tok.m);
      const ww = getWordWork(state.selectedIdx);

      // Header info
      __byId('heb-', 'inspTokenIdx').textContent = `Word #${tok.i}`;
      __byId('heb-', 'inspClauseId').textContent = tok.cl ? `Clause ${tok.cl}` : 'No clause';
      const roleEl = __byId('heb-', 'inspRoleBadge');
      if (tok.rl && ROLE_META[tok.rl]) {
        roleEl.classList.remove('hidden');
        roleEl.textContent = state.lang === 'zh' ? `${tok.rl.toUpperCase()} · ${ROLE_META[tok.rl].zh}` : `${tok.rl.toUpperCase()} · ${ROLE_META[tok.rl].en}`;
      } else {
        roleEl.classList.add('hidden');
      }

      __byId('heb-', 'inspHebrewWord').textContent = stripHebrewMarks(tok.w, state.showVowels, state.showAccents);
      __byId('heb-', 'inspTranslit').textContent = cleanTranslit(tok.tr);
      __byId('heb-', 'inspLemma').textContent = state.quizMode && !ww.revealed ? '•••' : (tok.hl || tok.l);
      __byId('heb-', 'inspStrongs').textContent = tok.st ? `H${tok.st}` : tok.l;

      const lxxEl = __byId('heb-', 'inspLxx');
      if (tok.gr && (!state.quizMode || ww.revealed)) {
        lxxEl.classList.remove('hidden');
        lxxEl.textContent = `LXX: ${tok.gr}`;
      } else {
        lxxEl.classList.add('hidden');
      }

      // Ketiv / Qere display
      const kqRow = __byId('heb-', 'inspKetivQereRow');
      if (tok.kv) {
        kqRow.classList.remove('hidden');
        __byId('heb-', 'inspKetivVal').textContent = tok.kv;
        __byId('heb-', 'inspQereVal').textContent = tok.qr || tok.w;
      } else {
        kqRow.classList.add('hidden');
      }

      // Aramaic notice
      __byId('heb-', 'aramaicNotice').classList.toggle('hidden', decoded.lang !== 'A');

      // Stage 0: Word Splitting Checkboxes
      const splitBox = __byId('heb-', 'splitCheckboxes');
      splitBox.innerHTML = SPLIT_OPTIONS.map(opt => {
        const checked = (ww.splits || []).includes(opt.id);
        return `<label class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs cursor-pointer transition-colors ${checked ? 'bg-accentSoft border-accent text-accentDark font-medium' : 'bg-paper border-hairline text-muted hover:text-ink'}">
          <input type="checkbox" data-split-id="${opt.id}" ${checked ? 'checked' : ''} class="accent-[#9A3412]">
          <span>${state.lang === 'zh' ? opt.zh : opt.label}</span>
        </label>`;
      }).join('');

      splitBox.querySelectorAll('[data-split-id]').forEach(cb => {
        cb.addEventListener('change', () => {
          const id = cb.getAttribute('data-split-id');
          const set = new Set(ww.splits || []);
          if (cb.checked) set.add(id); else set.delete(id);
          ww.splits = Array.from(set);
          ww.checked = false;
          saveWork();
          renderInspector();
          renderMorphChart();
        });
      });

      // Stage 1: Core POS & Dynamic Morph Fields
      const posSel = __byId('heb-', 'dropPos');
      posSel.innerHTML = `<option value="">— Select Core POS —</option>` +
        POS_OPTIONS.map(o => `<option value="${o.v}" ${ww.morph.pos === o.v ? 'selected' : ''}>${state.lang === 'zh' ? o.zh : o.label}</option>`).join('');
      renderDynamicMorphFields(ww.morph.pos || '', ww.morph || {});

      // Stage 2: Syntax Dropdowns
      renderSyntaxDropdowns(ww);

      // Feedback & Coaching Box
      renderAnswerFeedback(tok, decoded, ww);
    }

    function renderAnswerFeedback(tok, decoded, ww) {
      const __coach = coachSyntaxForToken(verseKey(), tok, decoded);
      const __res = evaluateWordWork(tok, decoded, ww, __coach);
      const __hints = collectConfusionHints('hbo', __res.fields || {}, decoded, ww.morph || {});
      const __extraBadges = [];
      if (tok.sourcesDisagree) {
        __extraBadges.push(`<div class="mt-2 px-2.5 py-1.5 rounded bg-orange-50 border border-orange-300 text-xs text-orange-900 flex items-center justify-between gap-2"><span><strong>Sources disagree:</strong> OSHB <code>${escapeHtml(tok.m)}</code> vs MACULA <code>${escapeHtml(tok.morphAlt || '')}</code> (either accepted)</span><button type="button" onclick="document.getElementById('heb-btnOpenReport')?.click()" class="underline font-medium">Disputed parsing</button></div>`);
      }
      if (__coach && __coach.prefixedPrep) {
        __extraBadges.push(`<div class="mt-2 px-2.5 py-1.5 rounded bg-blue-50 border border-blue-200 text-xs text-blue-900"><strong>Prefixed preposition:</strong> ${escapeHtml(__coach.prefixedPrep.note)}</div>`);
      }
      if (__coach && __coach.ruleStats && __coach.tier !== 'checked') {
        const rs = __coach.ruleStats;
        const txt = rs.lowEvidence ? 'Rule precision: low evidence (n < 5)' : `Measured rule precision: ${Math.round((rs.precision || 0) * 100)}% (n = ${rs.n})`;
        __extraBadges.push(`<div class="mt-1 text-[11px] font-mono text-muted">${escapeHtml(txt)}</div>`);
      }
      if (__hints.length) {
        __extraBadges.push(__hints.map(h => `<div class="mt-2 px-2.5 py-1.5 rounded bg-amber-50 border border-amber-200 text-xs text-amber-950"><strong>Confusion hint (${escapeHtml(h.field)}):</strong> ${escapeHtml(state.lang === 'zh' ? (h.hint_zh || h.hint_en) : h.hint_en)}</div>`).join(''));
      }
      if (isAdmin) {
        const bk = OT_BOOKS.find(b => b.id === state.bookId);
        const csvRow = `${bk ? bk.name : state.bookId} ${state.chapter}:${state.verse},${tok.i},${tok.w},${ww.syntaxId || ''},,,`;
        __extraBadges.push(`<div class="mt-2"><button type="button" data-copy-gold="${escapeHtml(csvRow)}" class="px-2 py-1 rounded border border-hairline bg-white text-[11px] font-mono hover:bg-zinc-100">Copy gold row (?admin=1)</button></div>`);
      }
      const box = __byId('heb-', 'answerFeedbackBox');
      if (!ww.checked && !ww.revealed) {
        box.classList.add('hidden');
        return;
      }
      box.classList.remove('hidden');

      const evalRes = evaluateWordWork(tok, decoded, ww, coachSyntaxForToken(verseKey(), tok, decoded));
      const coach = coachSyntaxForToken(verseKey(), tok, decoded);

      let html = '';

      // 1. Grading Verdict (only grades parsing & splitting from dataset)
      if (ww.checked) {
        const bannerCls = evalRes.allOk ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900';
        const verdictText = evalRes.allOk
          ? (state.lang === 'zh' ? '詞素切分與形態拆字完全正確！' : 'Word splitting and morphology parsing match the dataset!')
          : (state.lang === 'zh' ? '部分拆字與語料庫不符，請檢視下方細節：' : 'Some fields differ from OSHB — review the details below:');
        html += `<div class="p-3 rounded-md border ${bannerCls} text-xs space-y-1.5">
          <div class="font-semibold flex items-center justify-between gap-2">
            <span>${verdictText}</span>
            <span class="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/70 border border-current/20">From dataset</span>
          </div>
          <div class="flex flex-wrap gap-1.5 pt-1">
            <span class="px-1.5 py-0.5 rounded font-mono text-[11px] ${evalRes.splitOk ? 'bg-emerald-100 text-emerald-900' : 'bg-red-100 text-red-900'}">
              Splits: ${evalRes.splitOk ? 'OK' : `Expected [${decoded.splits.join(', ') || 'None'}]`}
            </span>
            ${evalRes.fieldChecks.map(fc => `<span class="px-1.5 py-0.5 rounded font-mono text-[11px] ${fc.ok ? 'bg-emerald-100 text-emerald-900' : 'bg-red-100 text-red-900'}">
              ${fc.field}: ${fc.ok ? fc.got : `${fc.got} → ${fc.expected}`}
            </span>`).join('')}
          </div>
        </div>`;
      }

      // 2. Dataset Breakdown (Morphemes, OSHB Code, Glosses)
      if (ww.revealed) {
        const morphemePills = (tok.mp && tok.mp.length)
          ? tok.mp.map(m => `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-hairline text-xs">
              <span class="heb text-base text-ink">${escapeHtml(stripHebrewMarks(m[0], state.showVowels, state.showAccents))}</span>
              <code class="text-[10px] text-accent">${escapeHtml(m[1])}</code>
              <span class="text-muted">${escapeHtml(m[2] || '')}</span>
            </span>`).join('')
          : `<span class="heb text-base">${escapeHtml(tok.s)}</span> <code class="text-xs text-accent">${escapeHtml(tok.m)}</code>`;

        html += `<div class="space-y-2 text-xs">
          <div class="flex items-center justify-between">
            <span class="font-mono uppercase text-[10px] tracking-wider text-muted font-semibold">OSHB &amp; MACULA Breakdown</span>
            <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">From dataset</span>
          </div>
          <div class="flex flex-wrap gap-1.5">${morphemePills}</div>
          <div class="text-ink">
            <strong>Full Parse:</strong> ${escapeHtml(decoded.fullSummary)} (<code class="text-accent">${escapeHtml(tok.m)}</code>)
          </div>
          <div class="text-muted">
            <strong>Gloss:</strong> ${escapeHtml(tok.g || '—')} ${tok.zh ? `· <strong>中文:</strong> ${escapeHtml(cleanZh(tok.zh))}` : ''}
          </div>
        </div>`;
      }

      // 3. Syntax Coaching Card (Checked / Possible reading / No suggestion)
      const provBadge = coach.provenance === 'checked'
        ? `<span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-accentSoft text-accent border border-accent/30 font-semibold">Checked</span>`
        : coach.provenance === 'possible'
        ? `<span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 font-semibold">Possible reading</span>`
        : `<span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-700 border border-zinc-200">No rule match</span>`;

      html += `<div class="border-t border-hairline pt-3 space-y-2 text-xs">
        <div class="flex items-center justify-between gap-2">
          <span class="font-mono uppercase text-[10px] tracking-wider text-muted font-semibold">Syntax Coaching (Unscored Reasoning)</span>
          ${provBadge}
        </div>
        <p class="text-ink leading-relaxed">${escapeHtml(coach.note)}</p>
        ${coach.candidates.length > 0 ? `<div class="space-y-2 pt-1">
          ${coach.candidates.map((cid, ci) => {
            const s = SYNTAX_BY_ID[cid];
            if (!s) return '';
            return `<div class="p-2.5 rounded bg-white border border-hairline space-y-1">
              <div class="flex items-center justify-between gap-2">
                <strong class="text-ink">${ci === 0 && coach.provenance === 'checked' ? '★ ' : ''}${escapeHtml(state.lang === 'zh' ? s.zh : s.en)}</strong>
                <button type="button" data-apply-syntax="${s.id}" class="text-[10px] font-mono text-accent hover:underline shrink-0">Use reading</button>
              </div>
              <p class="text-muted">${escapeHtml(s.desc)}</p>
              <p class="text-accentDark bg-accentSoft/70 px-2 py-1 rounded text-[11px]"><strong>Diagnostic Question:</strong> ${escapeHtml(s.question)}</p>
              <div class="text-[10px] font-mono text-muted">${formatRefsListHtml(s.refs)}</div>
            </div>`;
          }).join('')}
        </div>` : ''}
      </div>`;

      box.innerHTML = html + (__extraBadges.length ? __extraBadges.join('') : '');
      box.querySelector('[data-copy-gold]')?.addEventListener('click', (e) => {
        navigator.clipboard?.writeText(e.currentTarget.getAttribute('data-copy-gold') || '');
        showToast('Copied gold CSV row!', 'ok');
      });
      box.querySelectorAll('[data-apply-syntax]').forEach(btn => {
        btn.addEventListener('click', () => {
          const sid = btn.getAttribute('data-apply-syntax');
          const s = SYNTAX_BY_ID[sid];
          if (!s) return;
          ww.syntaxDomain = s.domain;
          ww.syntaxId = s.id;
          saveWork();
          renderSyntaxDropdowns(ww);
          renderMorphChart();
          showToast(`Selected syntax reading: ${s.en}`, 'ok');
        });
      });
    }

    function renderMorphChart() {
      const container = __byId('heb-', 'morphChartContainer');
      const vObj = getCurrentVerseObj();
      if (!vObj) { container.innerHTML = ''; return; }
      const tokens = vObj.t;

      if (state.layout === 'horizontal') {
        container.setAttribute('dir', 'rtl');
        // RTL Horizontal Transposed Columns (Right-to-left Hebrew word order!)
        const rows = [
          { key: 'word',   label: 'Hebrew' },
          { key: 'split',  label: 'Morphemes' },
          { key: 'lemma',  label: 'Lemma / H#' },
          { key: 'gloss',  label: 'Gloss' },
          { key: 'role',   label: 'MACULA Role' },
          { key: 'parse',  label: 'Your Parse' },
          { key: 'syntax', label: 'Your Syntax' }
        ];
        // Display columns right-to-left using dir="rtl" table!
        let html = `<table class="w-full text-xs border-collapse" dir="rtl"><tbody>`;
        rows.forEach(r => {
          html += `<tr class="border-b border-hairline">`;
          html += `<th class="sticky right-0 z-10 bg-zinc-50 text-left px-3 py-2 font-mono text-[10px] uppercase text-muted border-l border-hairline whitespace-nowrap" dir="ltr">${r.label}</th>`;
          tokens.forEach((tok, idx) => {
            const ww = getWordWork(idx);
            const active = idx === state.selectedIdx;
            const bg = active ? 'bg-accentSoft/70' : 'bg-white hover:bg-zinc-50';
            let cell = '';
            if (r.key === 'word') {
              cell = `<div class="heb text-xl font-bold text-ink">${escapeHtml(stripHebrewMarks(tok.w, state.showVowels, state.showAccents))}</div>
                      <div class="text-[10px] font-mono text-muted" dir="ltr">#${tok.i} ${tok.kv ? '· K/Q' : ''}</div>`;
            } else if (r.key === 'split') {
              cell = `<span class="heb text-sm text-muted">${(!state.quizMode || ww.revealed) ? escapeHtml(stripHebrewMarks(tok.s, state.showVowels, state.showAccents)) : (ww.splits.length ? ww.splits.join('+') : '—')}</span>`;
            } else if (r.key === 'lemma') {
              cell = (!state.quizMode || ww.revealed)
                ? `<div class="heb text-sm text-ink">${escapeHtml(tok.hl || '—')}</div><div class="font-mono text-[10px] text-muted" dir="ltr">${tok.st ? 'H' + tok.st : ''}</div>`
                : `<span class="text-zinc-300">•••</span>`;
            } else if (r.key === 'gloss') {
              cell = (!state.quizMode || ww.revealed)
                ? `<span dir="ltr" class="inline-block text-ink">${escapeHtml(tok.g || '—')}</span>`
                : `<span class="text-zinc-300">•••</span>`;
            } else if (r.key === 'role') {
              const rm = ROLE_META[tok.rl];
              cell = rm ? `<span dir="ltr" class="inline-block px-1.5 py-0.5 rounded border text-[10px] font-mono ${rm.cls}">${tok.rl.toUpperCase()} · ${tok.cl}</span>` : `<span class="text-zinc-400 font-mono text-[10px]" dir="ltr">${tok.cl || '—'}</span>`;
            } else if (r.key === 'parse') {
              const pStr = formatUserParse(ww);
              const cls = ww.checked ? (ww.isCorrect ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold') : 'text-ink';
              cell = `<span dir="ltr" class="inline-block ${cls}">${escapeHtml(pStr)}</span>`;
            } else if (r.key === 'syntax') {
              const sObj = ww.syntaxId ? SYNTAX_BY_ID[ww.syntaxId] : null;
              cell = sObj ? `<span dir="ltr" class="inline-block text-accentDark font-medium">${escapeHtml(state.lang === 'zh' ? sObj.zh : sObj.en)}</span>` : `<span class="text-zinc-300">—</span>`;
            }
            html += `<td data-col-idx="${idx}" class="px-3 py-2 text-center border-l border-hairline cursor-pointer min-w-[104px] align-top ${bg}">${cell}</td>`;
          });
          html += `</tr>`;
        });
        html += `</tbody></table>`;
        container.innerHTML = html;
        container.querySelectorAll('[data-col-idx]').forEach(td => {
          td.addEventListener('click', () => {
            state.selectedIdx = parseInt(td.getAttribute('data-col-idx'), 10);
            renderAll();
          });
        });
      } else {
        container.setAttribute('dir', 'ltr');
        // Vertical Detailed Table
        let html = `<table class="w-full text-xs border-collapse">
          <thead class="bg-zinc-50 border-b border-hairline text-[10px] font-mono uppercase text-muted">
            <tr>
              <th class="px-3 py-2 text-left">#</th>
              <th class="px-3 py-2 text-right">Hebrew</th>
              <th class="px-3 py-2 text-left">Lemma / Gloss</th>
              <th class="px-3 py-2 text-left">Clause / Role</th>
              <th class="px-3 py-2 text-left">Your Parse</th>
              <th class="px-3 py-2 text-left">Your Syntax</th>
            </tr>
          </thead><tbody>`;
        tokens.forEach((tok, idx) => {
          const ww = getWordWork(idx);
          const active = idx === state.selectedIdx;
          const rm = ROLE_META[tok.rl];
          const sObj = ww.syntaxId ? SYNTAX_BY_ID[ww.syntaxId] : null;
          html += `<tr data-row-idx="${idx}" class="border-b border-hairline cursor-pointer ${active ? 'bg-accentSoft/70' : 'hover:bg-zinc-50'}">
            <td class="px-3 py-2 font-mono text-muted">${tok.i}</td>
            <td class="px-3 py-2 text-right"><span class="heb text-xl font-bold text-ink">${escapeHtml(stripHebrewMarks(tok.w, state.showVowels, state.showAccents))}</span></td>
            <td class="px-3 py-2">${(!state.quizMode || ww.revealed) ? `<span class="heb text-sm">${escapeHtml(tok.hl)}</span> <span class="text-muted">${escapeHtml(tok.g)}</span>` : '<span class="text-zinc-300">Hidden</span>'}</td>
            <td class="px-3 py-2 font-mono text-[10px]">${rm ? `<span class="px-1.5 py-0.5 rounded border ${rm.cls}">${tok.rl.toUpperCase()}</span>` : ''} <span class="text-muted">${tok.cl}</span></td>
            <td class="px-3 py-2 ${ww.checked ? (ww.isCorrect ? 'text-emerald-700 font-semibold' : 'text-red-700') : ''}">${escapeHtml(formatUserParse(ww))}</td>
            <td class="px-3 py-2 text-accentDark">${sObj ? escapeHtml(state.lang === 'zh' ? sObj.zh : sObj.en) : '—'}</td>
          </tr>`;
        });
        html += `</tbody></table>`;
        container.innerHTML = html;
        container.querySelectorAll('[data-row-idx]').forEach(tr => {
          tr.addEventListener('click', () => {
            state.selectedIdx = parseInt(tr.getAttribute('data-row-idx'), 10);
            renderAll();
          });
        });
      }
    }

    function computeHebrewClauseBundle(vo) {
      const toks = vo.t || [];
      const clauses = (vo.c && vo.c.length) ? vo.c : [{ id: 'cl1', rule: 'clause', w: toks.map((_, i) => i + 1) }];
      const salienceMap = classifyHebrewSalience(toks, clauses);
      const guardrailMap = {};
      const normToks = toks.map((t, idx) => {
        const dec = decodeOshbMorph(t.m || '');
        const gs = findExegeticalGuardrails('hbo', dec.core || {});
        if (gs.length) guardrailMap[idx] = gs;
        return {
          idx,
          displayWord: stripHebrewMarks(t.w, state.showVowels, state.showAccents),
          lemma: t.hl || t.l || '',
          gloss: t.g || '',
          role: t.rl || '',
          dep: t.dep || '',
          morphSummary: dec.fullSummary || t.m || '',
          unaligned: false
        };
      });
      return { clauses, salienceMap, guardrailMap, normToks };
    }

    function openHebrewTokenDrawer(idx) {
      const vo = getCurrentVerseObj();
      if (!vo || !vo.t || !vo.t[idx]) return;
      const { clauses, salienceMap, guardrailMap, normToks } = computeHebrewClauseBundle(vo);
      const bookObj = OT_BOOKS.find(b => b.id === state.bookId);
      const verseRef = `${bookObj ? bookObj.name : state.bookId} ${state.chapter}:${state.verse}`;
      const vk = verseKey();
      const rawTok = vo.t[idx];
      const dec = decodeOshbMorph(rawTok.m || '');
      const coach = coachSyntaxForToken(vk, rawTok, dec);
      const primaryId = coach?.primary?.id || coach?.primary || coach?.options?.[0]?.id || '';
      const taxEntry = primaryId ? SYNTAX_BY_ID[primaryId] : null;
      const cl = clauses.find(c => (c.w || []).includes(idx + 1)) || null;
      const refIds = taxEntry?.refs || [];
      openTheologicalDrawer({
        verseRef,
        lang: 'hbo',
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

    function renderClauseView() {
      const host = __byId('heb-', 'clauseViewContainer');
      const vo = getCurrentVerseObj();
      if (!host || !vo) return;
      const { clauses, salienceMap, guardrailMap, normToks } = computeHebrewClauseBundle(vo);
      const bookObj = OT_BOOKS.find(b => b.id === state.bookId);
      const verseRef = `${bookObj ? bookObj.name : state.bookId} ${state.chapter}:${state.verse}`;
      renderSharedClauseView(host, {
        lang: 'hbo',
        clauses,
        tokens: normToks,
        selectedIdx: state.selectedIdx,
        depth: state.depth,
        salienceMap,
        guardrailMap,
        verseRef,
        uiLang: state.lang,
        onToast: showToast,
        onSelect: (idx) => { state.selectedIdx = idx; renderAll(); },
        onInspect: (idx) => openHebrewTokenDrawer(idx)
      });
    }

    function formatUserParse(ww) {
      if (!ww || !ww.morph || !ww.morph.pos) return '—';
      const m = ww.morph;
      const parts = [];
      if (ww.splits && ww.splits.length) parts.push(`[${ww.splits.join('+')}]`);
      if (m.pos === 'V') {
        parts.push(BINYAN_MAP[m.binyan] || 'V');
        if (m.conj) parts.push((CONJ_MAP[m.conj] || m.conj).split(' ')[0]);
        const pgn = (m.person || '') + (m.gender || '') + (m.number || '');
        if (pgn) parts.push(pgn);
      } else {
        parts.push(m.pos);
        const gn = (m.gender || '') + (m.number || '');
        if (gn) parts.push(gn);
        if (m.state) parts.push(m.state);
      }
      return parts.join(' ');
    }

    function renderNotes() {
      const vw = getVerseWork();
      __byId('heb-', 'noteTranslation').value = vw.notes.translation || '';
      __byId('heb-', 'noteParaphrase').value  = vw.notes.paraphrase || '';
      __byId('heb-', 'noteChinese').value     = vw.notes.chinese || '';
      __byId('heb-', 'noteMessage').value     = vw.notes.message || '';
    }

    function applyI18n() {
      const dict = I18N[state.lang];
      __qsa('heb', '[data-i18n]').forEach(el => {
        const k = el.getAttribute('data-i18n');
        if (dict[k]) el.textContent = dict[k];
      });
      __byId('heb-', 'quizModeLabel').textContent = state.quizMode ? dict.quizHidden : dict.quizShown;
      __byId('heb-', 'layoutLabel').textContent = state.layout === 'horizontal' ? dict.layoutHoriz : dict.layoutVert;
      __byId('heb-', 'vowelsStateLabel').textContent = state.showVowels ? 'ON' : 'OFF';
      __byId('heb-', 'accentsStateLabel').textContent = state.showAccents ? 'ON' : 'OFF';
      initBookSelector();
      updateDbStatusUI();
    }

    function renderAll() {
      renderVerseRibbon();
      updateVerseStats();
      renderInspector();
      const forceClause = state.depth !== 'student';
      if (!forceClause && state.rightTab === 'chart') {
        __byId('heb-', 'morphChartContainer').classList.remove('hidden');
        __byId('heb-', 'clauseViewContainer').classList.add('hidden');
        renderMorphChart();
      } else {
        __byId('heb-', 'morphChartContainer').classList.add('hidden');
        __byId('heb-', 'clauseViewContainer').classList.remove('hidden');
        renderClauseView();
      }
      renderNotes();
      if (window.lucide) window.lucide?.createIcons?.();
    }

    /* =========================================================================
       MODULE 12: CSV EXPORT (STUDENT ANSWERS STRICTLY SEPARATE FROM APP ANSWERS)
       ========================================================================= */
    function csvEscape(v) {
      const s = String(v == null ? '' : v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    }

    function exportCsv() {
      const vObj = getCurrentVerseObj();
      if (!vObj) return;
      const book = OT_BOOKS.find(b => b.id === state.bookId);
      const refStr = `${book.name} ${state.chapter}:${state.verse}`;
      const vw = getVerseWork();

      const headers = [
        'Reference', 'WordIndex', 'Hebrew', 'Ketiv', 'Qere',
        'Student_Splits', 'Student_Parse', 'Student_Syntax', 'Student_GradedCorrect',
        'Dataset_OSHB_Splits', 'Dataset_OSHB_Code', 'Dataset_OSHB_Parse', 'Dataset_Lemma', 'Dataset_Strongs',
        'Dataset_MACULA_Clause', 'Dataset_MACULA_Role', 'Dataset_Gloss_EN', 'Dataset_Gloss_ZH',
        'Coach_Provenance', 'Coach_Candidates'
      ];

      const lines = [headers.map(csvEscape).join(',')];
      vObj.t.forEach((tok, idx) => {
        const ww = getWordWork(idx);
        const dec = decodeOshbMorph(tok.m);
        const coach = coachSyntaxForToken(verseKey(), tok, dec);
        const row = [
          refStr, tok.i, tok.w, tok.kv || '', tok.qr || '',
          (ww.splits || []).join('+'),
          formatUserParse(ww),
          ww.syntaxId && SYNTAX_BY_ID[ww.syntaxId] ? SYNTAX_BY_ID[ww.syntaxId].en : '',
          ww.checked ? (ww.isCorrect ? 'YES' : 'NO') : 'UNCHECKED',
          dec.splits.join('+'), tok.m, dec.fullSummary, tok.hl || tok.l, tok.st ? 'H' + tok.st : '',
          tok.cl || '', tok.rl || '', tok.g || '', cleanZh(tok.zh),
          coach.provenance,
          coach.candidates.map(id => SYNTAX_BY_ID[id] ? SYNTAX_BY_ID[id].en : id).join(' | ')
        ];
        lines.push(row.map(csvEscape).join(','));
      });

      lines.push('');
      lines.push(['Student_Literal_Translation', vw.notes.translation || ''].map(csvEscape).join(','));
      lines.push(['Student_Exegetical_Paraphrase', vw.notes.paraphrase || ''].map(csvEscape).join(','));
      lines.push(['Student_Chinese_Rendering', vw.notes.chinese || ''].map(csvEscape).join(','));
      lines.push(['Student_Exegetical_Note', vw.notes.message || ''].map(csvEscape).join(','));

      const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `syntaxis-hebrew-${book.oshb}-${state.chapter}-${state.verse}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast(`Exported ${a.download} (Student & Dataset columns separated)`, 'ok');
    }

    /* =========================================================================
       MODULE 13: SYNTAX REFERENCE MODAL & REPORT MODAL
       ========================================================================= */
    function renderRefModal(filter = '') {
      const q = filter.trim().toLowerCase();
      const body = __byId('heb-', 'refModalBody');
      const items = SYNTAX_TAXONOMY.filter(s =>
        !q || String(s.en || '').toLowerCase().includes(q) || String(s.zh || '').toLowerCase().includes(q) || String(s.domain || '').toLowerCase().includes(q) || (Array.isArray(s.refs) ? s.refs.join(' ') : String(s.refs || '')).toLowerCase().includes(q) || String(s.desc || '').toLowerCase().includes(q)
      );
      if (items.length === 0) {
        body.innerHTML = `<p class="text-sm text-muted text-center py-8">No matching syntax entries.</p>`;
        return;
      }
      const grouped = {};
      items.forEach(s => { (grouped[s.domain] = grouped[s.domain] || []).push(s); });

      body.innerHTML = Object.entries(grouped).map(([dom, list]) => `
        <div class="space-y-2">
          <h4 class="text-xs font-mono uppercase tracking-wider text-accent font-semibold border-b border-hairline pb-1">${escapeHtml(dom)}</h4>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            ${list.map(s => `<div class="p-3 rounded-lg border border-hairline bg-paper space-y-1">
              <div class="font-semibold text-sm text-ink">${escapeHtml(s.en)}</div>
              <div class="text-xs text-accentDark">${escapeHtml(s.zh)}</div>
              <p class="text-xs text-muted leading-relaxed">${escapeHtml(s.desc)}</p>
              <p class="text-[11px] text-ink bg-white border border-hairline rounded px-2 py-1"><strong>Ask:</strong> ${escapeHtml(s.question)}</p>
              <div class="text-[10px] font-mono text-muted pt-0.5">${formatRefsListHtml(s.refs)}</div>
            </div>`).join('')}
          </div>
        </div>
      `).join('');
    }

    function escapeHtml(str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    /* =========================================================================
       MODULE 14: EVENT BINDING & INITIALIZATION
       ========================================================================= */
    function bindEvents() {
      __byId('heb-', 'selBook').addEventListener('change', e => {
        navigateVerse(parseInt(e.target.value, 10), 1, 1);
      });
      __byId('heb-', 'selChapter').addEventListener('change', e => {
        navigateVerse(state.bookId, parseInt(e.target.value, 10), 1);
      });
      __byId('heb-', 'selVerse').addEventListener('change', e => {
        navigateVerse(state.bookId, state.chapter, parseInt(e.target.value, 10));
      });
      __byId('heb-', 'btnPrevVerse').addEventListener('click', () => stepVerse(-1));
      __byId('heb-', 'btnNextVerse').addEventListener('click', () => stepVerse(1));

      __qsa('heb', '.preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const [b, c, v] = btn.getAttribute('data-preset').split(':').map(Number);
          navigateVerse(b, c, v);
        });
      });

      __byId('heb-', 'btnLoadBook').addEventListener('click', () => {
        loadChapterFromGitHub(state.bookId, state.chapter).then(ok => { if (ok) { populateVerses(); renderAll(); } });
      });

      // Manual XML upload (OSHB or MACULA)
      __byId('heb-', 'fileUploadXml').addEventListener('change', async e => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const text = await file.text();
        if (text.includes('<osis')) {
          const book = OT_BOOKS.find(b => b.id === state.bookId);
          state.oshbBookCache[book.oshb] = text;
          const oshbV = parseOshbXmlBook(text, book.oshb, state.chapter);
          const merged = mergeOshbAndMacula(state.bookId, state.chapter, oshbV, null);
          Object.assign(state.runtimeVerses, merged.verses);
          populateVerses();
          renderAll();
          showToast(`Imported OSHB XML for ${book.name} ${state.chapter}`, 'ok');
        } else {
          showToast('Please upload a valid OSHB OSIS .xml file.', 'error');
        }
        e.target.value = '';
      });

      // Display toggles
      __byId('heb-', 'btnToggleVowels').addEventListener('click', () => {
        state.showVowels = !state.showVowels;
        applyI18n();
        renderAll();
      });
      __byId('heb-', 'btnToggleAccents').addEventListener('click', () => {
        state.showAccents = !state.showAccents;
        applyI18n();
        renderAll();
      });
      __byId('heb-', 'btnToggleQuizMode').addEventListener('click', () => {
        state.quizMode = !state.quizMode;
        applyI18n();
        renderAll();
      });
      __byId('heb-', 'btnToggleLayout').addEventListener('click', () => {
        state.layout = state.layout === 'horizontal' ? 'vertical' : 'horizontal';
        applyI18n();
        renderAll();
      });
      __byId('heb-', 'btnToggleLang').addEventListener('click', () => {
        state.lang = state.lang === 'en' ? 'zh' : 'en';
        applyI18n();
        renderAll();
      });

      // Right-panel tabs
      const tabChart = __byId('heb-', 'tabMorphChart');
      const tabClauses = __byId('heb-', 'tabClauseView');
      tabChart.addEventListener('click', () => {
        state.rightTab = 'chart';
        tabChart.className = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-zinc-900 text-white transition-colors';
        tabClauses.className = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-white border border-hairline text-muted hover:text-ink transition-colors';
        renderAll();
      });
      tabClauses.addEventListener('click', () => {
        state.rightTab = 'clauses';
        tabClauses.className = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-zinc-900 text-white transition-colors';
        tabChart.className = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-white border border-hairline text-muted hover:text-ink transition-colors';
        renderAll();
      });

      // Inspector navigation
      __byId('heb-', 'btnPrevWord').addEventListener('click', () => {
        const vObj = getCurrentVerseObj();
        if (!vObj) return;
        state.selectedIdx = (state.selectedIdx - 1 + vObj.t.length) % vObj.t.length;
        renderAll();
      });
      __byId('heb-', 'btnNextWord').addEventListener('click', () => {
        const vObj = getCurrentVerseObj();
        if (!vObj) return;
        state.selectedIdx = (state.selectedIdx + 1) % vObj.t.length;
        renderAll();
      });

      // Inspector controls
      __byId('heb-', 'dropPos').addEventListener('change', e => {
        const ww = getWordWork(state.selectedIdx);
        ww.morph = { pos: e.target.value };
        ww.checked = false;
        saveWork();
        renderDynamicMorphFields(e.target.value, ww.morph);
        renderMorphChart();
        updateVerseStats();
      });

      __byId('heb-', 'dropSyntaxDomain').addEventListener('change', e => {
        const ww = getWordWork(state.selectedIdx);
        ww.syntaxDomain = e.target.value;
        ww.syntaxId = '';
        saveWork();
        renderSyntaxDropdowns(ww);
        renderMorphChart();
      });

      __byId('heb-', 'dropSyntaxUse').addEventListener('change', e => {
        const ww = getWordWork(state.selectedIdx);
        ww.syntaxId = e.target.value;
        if (SYNTAX_BY_ID[ww.syntaxId]) ww.syntaxDomain = SYNTAX_BY_ID[ww.syntaxId].domain;
        saveWork();
        renderSyntaxDropdowns(ww);
        renderMorphChart();
      });

      __byId('heb-', 'btnAutoParse').addEventListener('click', () => {
        const vObj = getCurrentVerseObj();
        if (!vObj) return;
        const tok = vObj.t[state.selectedIdx];
        const dec = decodeOshbMorph(tok.m);
        const ww = getWordWork(state.selectedIdx);
        ww.splits = [...dec.splits];
        ww.morph = {
          pos: dec.core.pos, binyan: dec.core.binyan || '', conj: dec.core.conj || '',
          sub: dec.core.sub || '', person: dec.core.person || '', gender: dec.core.gender || '',
          number: dec.core.number || '', state: dec.core.state || ''
        };
        ww.checked = true;
        ww.isCorrect = true;
        saveWork();
        renderAll();
      });

      __byId('heb-', 'btnCheckWord').addEventListener('click', () => {
        const vObj = getCurrentVerseObj();
        if (!vObj) return;
        const tok = vObj.t[state.selectedIdx];
        const dec = decodeOshbMorph(tok.m);
        const ww = getWordWork(state.selectedIdx);
        const res = evaluateWordWork(tok, dec, ww);
        ww.checked = true;
        ww.isCorrect = res.allOk;
        saveWork();
        renderAll();
      });

      __byId('heb-', 'btnShowAnswer').addEventListener('click', () => {
        const ww = getWordWork(state.selectedIdx);
        ww.revealed = true;
        saveWork();
        renderAll();
      });

      __byId('heb-', 'btnRevealAll').addEventListener('click', () => {
        const vObj = getCurrentVerseObj();
        if (!vObj) return;
        vObj.t.forEach((tok, idx) => {
          const dec = decodeOshbMorph(tok.m);
          const ww = getWordWork(idx);
          ww.revealed = true;
          if (!ww.morph.pos) {
            ww.splits = [...dec.splits];
            ww.morph = {
              pos: dec.core.pos, binyan: dec.core.binyan || '', conj: dec.core.conj || '',
              sub: dec.core.sub || '', person: dec.core.person || '', gender: dec.core.gender || '',
              number: dec.core.number || '', state: dec.core.state || ''
            };
          }
        });
        saveWork();
        renderAll();
        showToast('Revealed dataset parsing & syntax coaching for this verse', 'ok');
      });

      __byId('heb-', 'btnResetVerse').addEventListener('click', () => {
        const vk = verseKey();
        const oldNotes = getVerseWork(vk).notes;
        state.work[vk] = { words: {}, notes: oldNotes };
        saveWork();
        renderAll();
        showToast('Reset parsing selections for this verse');
      });

      __byId('heb-', 'btnExportCsv').addEventListener('click', exportCsv);

      // Notes auto-save
      ['noteTranslation', 'noteParaphrase', 'noteChinese', 'noteMessage'].forEach(id => {
        const keyMap = { noteTranslation: 'translation', noteParaphrase: 'paraphrase', noteChinese: 'chinese', noteMessage: 'message' };
        __byId('heb-', id).addEventListener('input', e => {
          const vw = getVerseWork();
          vw.notes[keyMap[id]] = e.target.value;
          saveWork();
        });
      });

      // Reference modal
      __byId('heb-', 'btnOpenRefModal').addEventListener('click', () => {
        __byId('heb-', 'refModal').classList.remove('hidden');
        renderRefModal(__byId('heb-', 'refSearchInput').value);
      });
      __byId('heb-', 'btnCloseRefModal').addEventListener('click', () => {
        __byId('heb-', 'refModal').classList.add('hidden');
      });
      __byId('heb-', 'refSearchInput').addEventListener('input', e => renderRefModal(e.target.value));

      // Report modal
      __byId('heb-', 'btnOpenReportModal').addEventListener('click', () => {
        const vObj = getCurrentVerseObj();
        const book = OT_BOOKS.find(b => b.id === state.bookId);
        const tok = vObj && vObj.t[state.selectedIdx];
        __byId('heb-', 'repContextRef').textContent = `${book.name} ${state.chapter}:${state.verse} · Word #${tok ? tok.i : '?'}`;
        __byId('heb-', 'repContextWord').textContent = tok ? tok.w : '';
        __byId('heb-', 'repContextMorph').textContent = tok ? `${tok.m} (${tok.cl || 'no-clause'})` : '';
        __byId('heb-', 'reportModal').classList.remove('hidden');
      });
      __byId('heb-', 'btnCloseReportModal').addEventListener('click', () => {
        __byId('heb-', 'reportModal').classList.add('hidden');
      });
      __byId('heb-', 'btnCopyReport').addEventListener('click', async () => {
        const ref = __byId('heb-', 'repContextRef').textContent;
        const word = __byId('heb-', 'repContextWord').textContent;
        const morph = __byId('heb-', 'repContextMorph').textContent;
        const cat = __byId('heb-', 'repCategory').value;
        const details = __byId('heb-', 'repDetails').value.trim();
        const payload = `[SYNTAXIS Hebrew Issue]\nRef: ${ref}\nWord: ${word}\nCode: ${morph}\nType: ${cat}\nNotes: ${details || '(none)'}`;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(payload);
          } else {
            const ta = document.createElement('textarea');
            ta.value = payload;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            ta.remove();
          }
          showToast('Issue report copied to clipboard', 'ok');
          __byId('heb-', 'reportModal').classList.add('hidden');
          __byId('heb-', 'repDetails').value = '';
        } catch (e) {
          showToast('Could not copy report', 'error');
        }
      });

      // Close modals on Escape
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
          __byId('heb-', 'refModal').classList.add('hidden');
          __byId('heb-', 'reportModal').classList.add('hidden');
        }
      });
    }

    
    // === UNIFIED BRIDGE (OT HEBREW) ===
    const __origPopulateVerses = populateVerses;
    populateVerses = function() {
      __origPopulateVerses();
      if (typeof onSyncSelectors === "function") onSyncSelectors('ot');
    };
    const __origRenderAll = renderAll;
    renderAll = function() {
      __origRenderAll();
      if (typeof onSyncSelectors === "function") onSyncSelectors('ot');

    }

    // === P2.7 / P3 / P4 / P5 / P6 / P7 ENHANCEMENTS ===
    function getActiveCurriculum() {
      if (!activeCurriculumId || !activeCurriculumChapter) return null;
      return (ALL_CURRICULA || []).find(c => c.id === activeCurriculumId && c.lang === 'hbo') || null;
    }

    function openCurrentParadigm() {
      const vo = getCurrentVerseObj();
      if (!vo) return;
      const tok = vo.t[state.selectedIdx];
      if (!tok) return;
      const targetLemma = tok.hl || tok.l || tok.w;
      const dec0 = decodeOshbMorph(tok.m);
      const isVerb = dec0.pos === 'V';
      const rows = isVerb ? ['3ms','3fs','2ms','2fs','1cs','3cp','2mp','2fp','1cp','ms','fs','mp','fp','other'] : ['s','p','d'];
      const cols = isVerb ? ['p','i','w','v','c','a','r','s'] : ['a','c'];
      const cells = {};
      for (const vObj of Object.values(state.runtimeVerses)) {
        for (const t of (vObj.t || [])) {
          if ((t.hl || t.l) !== targetLemma) continue;
          const d = decodeOshbMorph(t.m);
          const rKey = isVerb ? (`${d.person || ''}${d.gender || ''}${d.number || ''}` || 'other') : (d.number || 's');
          const cKey = isVerb ? (d.conj || 'p') : (d.state || 'a');
          const key = `${rows.includes(rKey) ? rKey : rows[rows.length - 1]}|${cols.includes(cKey) ? cKey : cols[0]}`;
          if (!cells[key]) cells[key] = { forms: [] };
          const existing = cells[key].forms.find(f => f.word === t.w);
          if (existing) existing.count++;
          else cells[key].forms.push({ word: t.w, count: 1 });
        }
      }
      openParadigmModal({
        lang: 'hbo',
        lemma: targetLemma,
        currentForm: tok.w,
        rows,
        cols,
        cells,
        note: 'Collected from currently loaded/cached Hebrew chapters. Load more chapters for a fuller paradigm.'
      });
    }

    async function computeSuggestedVerses() {
      const cur = getActiveCurriculum();
      if (!cur) return [];
      const entries = [];
      for (const [vk, vObj] of Object.entries(state.runtimeVerses)) {
        entries.push({
          ref: vk,
          label: vk.toUpperCase(),
          decodedTokens: (vObj.t || []).map(t => decodeOshbMorph(t.m))
        });
      }
      return rankSuggestedVerses(entries, cur, activeCurriculumChapter, { limit: 25 });
    }

    function applyTypedOshbCode(codeStr) {
      const code = String(codeStr || '').trim();
      if (!code) return;
      const norm = code.startsWith('H') || code.startsWith('A') ? code : 'H' + code;
      const dec = decodeOshbMorph(norm);
      const core = dec && dec.core;
      if (!core || !core.pos) {
        showToast('Invalid OSHB code (example: Vqw3ms or Ncmsa)', 'error');
        return;
      }
      const ww = getWordWork(state.selectedIdx);
      ww.morph = {
        pos: core.pos || '',
        binyan: core.binyan || '',
        conj: core.conj || '',
        person: core.person || '',
        gender: core.gender || '',
        number: core.number || '',
        state: core.state || '',
        splits: dec.splits || []
      };
      saveWork();
      renderInspector();
      showToast(`Filled fields from ${norm}`, 'ok');
    }

    // Unified shell sync wired via onSyncSelectors

    // Boot
    applyI18n();
    populateChapters();
    populateVerses();
    bindEvents();
    renderAll();

    return {
      getState: () => ({ book: state.bookId, chapter: state.chapter, verse: state.verse, lang: state.lang }),
      getBooks: () => OT_BOOKS,
      getBuiltinSet: () => new Set(Object.keys(HEBREW_BUILTIN).map(k => parseInt(k.split(':')[0], 10))),
      navigate: (b, c, v) => navigateVerse(b, c, v),
      step: (d) => stepVerse(d),
      jumpToRef: async (refStr, tokIdx = 0) => {
        const parts = String(refStr || '').split(':');
        if (parts.length === 3) {
          const book = OT_BOOKS.find(x => x.id === parts[0] || String(x.n) === parts[0]);
          if (book) {
            await navigateVerse(book.n, Number(parts[1]), Number(parts[2]));
            if (tokIdx > 0) {
              state.selectedIdx = tokIdx - 1;
              renderAll();
            }
          }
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
      applyTypedCode: (code) => applyTypedOshbCode(code),
      ensureLoaded: () => {
        if (!state.runtimeVerses[`${state.bookId}:${state.chapter}:${state.verse}`]) {
          navigateVerse(state.bookId, state.chapter, state.verse);
        }
      },
      refresh: () => {
        populateChapters();
        populateVerses();
        renderAll();
      }
    };
}
