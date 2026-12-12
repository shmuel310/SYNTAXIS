/**
 * Single source of truth for grammar textbook citations (P3.1).
 * Loads data/references.json and formats verified vs unverified citations.
 */
import { escapeHtml } from './i18n.js';

let refsData = { works: {}, refs: {} };

export function setReferencesData(data) {
  if (data && typeof data === 'object') {
    refsData = {
      works: data.works || {},
      refs: data.refs || {}
    };
  }
}

export function getReferencesData() {
  return refsData;
}

export async function loadReferences(url = './data/references.json') {
  try {
    const res = await fetch(url);
    if (res.ok) {
      const json = await res.json();
      setReferencesData(json);
    }
  } catch (_) {
    // Fallback to empty refs table if offline/unavailable
  }
  return refsData;
}

/**
 * Format a reference ID into structured metadata.
 */
export function resolveRef(refId) {
  const entry = refsData.refs?.[refId];
  if (!entry) {
    return {
      id: refId,
      work: '',
      workTitle: refId,
      author: '',
      loc: '',
      verified: false,
      missing: true
    };
  }
  const work = refsData.works?.[entry.work] || {};
  return {
    id: refId,
    work: entry.work,
    workTitle: work.title || entry.work,
    author: work.author || entry.work,
    edition: work.edition || '',
    loc: entry.loc || '',
    verified: Boolean(entry.verified),
    verifiedBy: entry.verifiedBy || '',
    verifiedOn: entry.verifiedOn || '',
    missing: false
  };
}

/**
 * Plain-text citation label.
 */
export function formatRef(refId) {
  const r = resolveRef(refId);
  if (r.missing) return `${refId} (unverified)`;
  const base = `${r.author}${r.loc ? ' ' + r.loc : ''}`.trim();
  return r.verified ? `${base} ✓` : `${base} (unverified)`;
}

/**
 * HTML-safe badge for displaying a reference in the UI.
 */
export function formatRefHtml(refId) {
  const r = resolveRef(refId);
  if (r.missing) {
    return `<span class="text-stone-400 text-[11px]" title="Missing reference ID">${escapeHtml(refId)} (unverified)</span>`;
  }
  const label = `${r.author}${r.loc ? ' ' + r.loc : ''}`.trim();
  const title = `${r.workTitle}${r.edition ? ' (' + r.edition + ')' : ''}${r.verified ? ' — Verified' + (r.verifiedBy ? ' by ' + r.verifiedBy : '') : ' — Unverified'}`;
  if (r.verified) {
    return `<span class="inline-flex items-center gap-0.5 text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-1.5 py-0.5 text-[11px] font-medium" title="${escapeHtml(title)}">${escapeHtml(label)} <span aria-label="verified">✓</span></span>`;
  }
  return `<span class="inline-flex items-center gap-0.5 text-stone-500 bg-stone-100 border border-stone-200 rounded px-1.5 py-0.5 text-[11px]" title="${escapeHtml(title)}">${escapeHtml(label)} <span class="text-[10px] opacity-75">(unverified)</span></span>`;
}

export function formatRefsListHtml(refIds) {
  if (!Array.isArray(refIds) || refIds.length === 0) return '';
  return refIds.map(formatRefHtml).join(' ');
}

// ============================================================================
// Deep-Linking Passage Reference & URL Query Parser (Phase 1)
// ============================================================================
const BOOK_CATALOG = [
  // OT (1-39)
  { id: 1,  t: 'ot', name: 'Genesis', aliases: ['gen', 'ge', 'gn', 'genesis'] },
  { id: 2,  t: 'ot', name: 'Exodus', aliases: ['exod', 'exo', 'ex', 'exodus'] },
  { id: 3,  t: 'ot', name: 'Leviticus', aliases: ['lev', 'le', 'lv', 'leviticus'] },
  { id: 4,  t: 'ot', name: 'Numbers', aliases: ['num', 'nu', 'nm', 'nb', 'numbers'] },
  { id: 5,  t: 'ot', name: 'Deuteronomy', aliases: ['deut', 'deu', 'dt', 'deuteronomy'] },
  { id: 6,  t: 'ot', name: 'Joshua', aliases: ['josh', 'jos', 'jsh', 'joshua'] },
  { id: 7,  t: 'ot', name: 'Judges', aliases: ['judg', 'jdg', 'jg', 'jdgs', 'judges'] },
  { id: 8,  t: 'ot', name: 'Ruth', aliases: ['ruth', 'rut', 'rth', 'ru'] },
  { id: 9,  t: 'ot', name: '1 Samuel', aliases: ['1sam', '1sa', '1sm', '1samuel', 'isam', 'isamuel'] },
  { id: 10, t: 'ot', name: '2 Samuel', aliases: ['2sam', '2sa', '2sm', '2samuel', 'iisam', 'iisamuel'] },
  { id: 11, t: 'ot', name: '1 Kings', aliases: ['1kgs', '1ki', '1kg', '1kings', 'ikgs', 'ikings'] },
  { id: 12, t: 'ot', name: '2 Kings', aliases: ['2kgs', '2ki', '2kg', '2kings', 'iikgs', 'iikings'] },
  { id: 13, t: 'ot', name: '1 Chronicles', aliases: ['1chr', '1ch', '1chron', '1chronicles'] },
  { id: 14, t: 'ot', name: '2 Chronicles', aliases: ['2chr', '2ch', '2chron', '2chronicles'] },
  { id: 15, t: 'ot', name: 'Ezra', aliases: ['ezra', 'ezr'] },
  { id: 16, t: 'ot', name: 'Nehemiah', aliases: ['neh', 'ne', 'nehemiah'] },
  { id: 17, t: 'ot', name: 'Esther', aliases: ['esth', 'est', 'es', 'esther'] },
  { id: 18, t: 'ot', name: 'Job', aliases: ['job', 'jb'] },
  { id: 19, t: 'ot', name: 'Psalms', aliases: ['ps', 'psa', 'psm', 'pss', 'psalm', 'psalms'] },
  { id: 20, t: 'ot', name: 'Proverbs', aliases: ['prov', 'pro', 'prv', 'pr', 'proverbs'] },
  { id: 21, t: 'ot', name: 'Ecclesiastes', aliases: ['eccl', 'ecc', 'ec', 'qoh', 'ecclesiastes'] },
  { id: 22, t: 'ot', name: 'Song of Songs', aliases: ['song', 'sng', 'sos', 'cant', 'songofsongs', 'songofsolomon'] },
  { id: 23, t: 'ot', name: 'Isaiah', aliases: ['isa', 'is', 'isaiah'] },
  { id: 24, t: 'ot', name: 'Jeremiah', aliases: ['jer', 'je', 'jr', 'jeremiah'] },
  { id: 25, t: 'ot', name: 'Lamentations', aliases: ['lam', 'la', 'lamentations'] },
  { id: 26, t: 'ot', name: 'Ezekiel', aliases: ['ezek', 'ezk', 'eze', 'ezekiel'] },
  { id: 27, t: 'ot', name: 'Daniel', aliases: ['dan', 'da', 'dn', 'daniel'] },
  { id: 28, t: 'ot', name: 'Hosea', aliases: ['hos', 'ho', 'hosea'] },
  { id: 29, t: 'ot', name: 'Joel', aliases: ['joel', 'jol', 'jl'] },
  { id: 30, t: 'ot', name: 'Amos', aliases: ['amos', 'amo', 'am'] },
  { id: 31, t: 'ot', name: 'Obadiah', aliases: ['obad', 'oba', 'ob', 'obadiah'] },
  { id: 32, t: 'ot', name: 'Jonah', aliases: ['jonah', 'jon', 'jnh'] },
  { id: 33, t: 'ot', name: 'Micah', aliases: ['mic', 'mi', 'micah'] },
  { id: 34, t: 'ot', name: 'Nahum', aliases: ['nah', 'nam', 'na', 'nahum'] },
  { id: 35, t: 'ot', name: 'Habakkuk', aliases: ['hab', 'hb', 'habakkuk'] },
  { id: 36, t: 'ot', name: 'Zephaniah', aliases: ['zeph', 'zep', 'zp', 'zephaniah'] },
  { id: 37, t: 'ot', name: 'Haggai', aliases: ['hag', 'hg', 'haggai'] },
  { id: 38, t: 'ot', name: 'Zechariah', aliases: ['zech', 'zec', 'zc', 'zechariah'] },
  { id: 39, t: 'ot', name: 'Malachi', aliases: ['mal', 'ml', 'malachi'] },
  // NT (40-66)
  { id: 40, t: 'nt', name: 'Matthew', aliases: ['matt', 'mat', 'mt', 'matthew'] },
  { id: 41, t: 'nt', name: 'Mark', aliases: ['mark', 'mrk', 'mk', 'mr'] },
  { id: 42, t: 'nt', name: 'Luke', aliases: ['luke', 'luk', 'lk'] },
  { id: 43, t: 'nt', name: 'John', aliases: ['john', 'jhn', 'jn', 'joh'] },
  { id: 44, t: 'nt', name: 'Acts', aliases: ['acts', 'act', 'ac'] },
  { id: 45, t: 'nt', name: 'Romans', aliases: ['rom', 'ro', 'rm', 'romans'] },
  { id: 46, t: 'nt', name: '1 Corinthians', aliases: ['1cor', '1co', '1corinthians', 'icor'] },
  { id: 47, t: 'nt', name: '2 Corinthians', aliases: ['2cor', '2co', '2corinthians', 'iicor'] },
  { id: 48, t: 'nt', name: 'Galatians', aliases: ['gal', 'ga', 'galatians'] },
  { id: 49, t: 'nt', name: 'Ephesians', aliases: ['eph', 'ephes', 'ephesians'] },
  { id: 50, t: 'nt', name: 'Philippians', aliases: ['phil', 'php', 'pp', 'philippians'] },
  { id: 51, t: 'nt', name: 'Colossians', aliases: ['col', 'co', 'colossians'] },
  { id: 52, t: 'nt', name: '1 Thessalonians', aliases: ['1thess', '1th', '1ths', '1thessalonians'] },
  { id: 53, t: 'nt', name: '2 Thessalonians', aliases: ['2thess', '2th', '2ths', '2thessalonians'] },
  { id: 54, t: 'nt', name: '1 Timothy', aliases: ['1tim', '1ti', '1tm', '1timothy'] },
  { id: 55, t: 'nt', name: '2 Timothy', aliases: ['2tim', '2ti', '2tm', '2timothy'] },
  { id: 56, t: 'nt', name: 'Titus', aliases: ['titus', 'tit', 'ti'] },
  { id: 57, t: 'nt', name: 'Philemon', aliases: ['phlm', 'phm', 'philem', 'philemon'] },
  { id: 58, t: 'nt', name: 'Hebrews', aliases: ['heb', 'he', 'hebrews'] },
  { id: 59, t: 'nt', name: 'James', aliases: ['jas', 'jam', 'jm', 'james'] },
  { id: 60, t: 'nt', name: '1 Peter', aliases: ['1pet', '1pe', '1pt', '1p', '1peter'] },
  { id: 61, t: 'nt', name: '2 Peter', aliases: ['2pet', '2pe', '2pt', '2p', '2peter'] },
  { id: 62, t: 'nt', name: '1 John', aliases: ['1jn', '1john', '1jhn', '1jo', '1joh'] },
  { id: 63, t: 'nt', name: '2 John', aliases: ['2jn', '2john', '2jhn', '2jo', '2joh'] },
  { id: 64, t: 'nt', name: '3 John', aliases: ['3jn', '3john', '3jhn', '3jo', '3joh'] },
  { id: 65, t: 'nt', name: 'Jude', aliases: ['jude', 'jud', 'jd'] },
  { id: 66, t: 'nt', name: 'Revelation', aliases: ['rev', 're', 'rv', 'apoc', 'revelation'] }
];

const BOOK_ALIAS_MAP = new Map();
const BOOK_ID_MAP = new Map();
for (const b of BOOK_CATALOG) {
  BOOK_ID_MAP.set(b.id, b);
  for (const a of b.aliases) BOOK_ALIAS_MAP.set(a, b);
}

/**
 * Parse a passage reference string such as:
 *   "Eph.2.8-10", "1Jn.4.7-10", "1 John 4:7-10", "Gen.1.1", "Ruth 1:8", "49:2:8-10"
 * Returns { testament: 'ot'|'nt', bookId, bookName, chapter, verseStart, verseEnd, raw } or null.
 */
export function parsePassageRef(refStr) {
  const raw = String(refStr || '').trim();
  if (!raw) return null;

  // Numeric key format: "49:2:8" or "49:2:8-10"
  const numMatch = raw.match(/^(\d{1,2})[:.](\d{1,3})[:.](\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?$/);
  if (numMatch) {
    const bookId = Number(numMatch[1]);
    const entry = BOOK_ID_MAP.get(bookId);
    if (!entry) return null;
    const chapter = Number(numMatch[2]);
    const verseStart = Number(numMatch[3]);
    const verseEnd = numMatch[4] ? Math.max(verseStart, Number(numMatch[4])) : verseStart;
    return { testament: entry.t, bookId: entry.id, bookName: entry.name, chapter, verseStart, verseEnd, raw };
  }

  // Standard OSIS / human format: "Eph.2.8-10", "1Jn.4.7-10", "1 John 4:7-10", "Ps 23:1"
  const stdMatch = raw.match(/^([1-3]?\s*[A-Za-z][A-Za-z\s]*?)[\s.]+(\d{1,3})(?:[:.](\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?$/);
  if (!stdMatch) return null;
  const bookNorm = stdMatch[1].toLowerCase().replace(/[\s.]+/g, '');
  const entry = BOOK_ALIAS_MAP.get(bookNorm);
  if (!entry) return null;
  const chapter = Number(stdMatch[2]);
  const verseStart = stdMatch[3] ? Number(stdMatch[3]) : 1;
  const verseEnd = stdMatch[4] ? Math.max(verseStart, Number(stdMatch[4])) : verseStart;
  return { testament: entry.t, bookId: entry.id, bookName: entry.name, chapter, verseStart, verseEnd, raw };
}

const VALID_MODES = new Set(['structure', 'preacher', 'student']);

/**
 * Parse URL query parameters for deep-linking (?ref=Eph.2.8-10&mode=preacher).
 * When ?ref= is provided and ?mode= is omitted, defaults to 'preacher' without overwriting localStorage.
 */
export function parseDeepLinkParams(searchStr = '') {
  const params = new URLSearchParams(searchStr || '');
  const rawRef = params.get('ref');
  const rawMode = (params.get('mode') || '').trim().toLowerCase();
  const isAdmin = params.get('admin') === '1';

  const parsedRef = rawRef ? parsePassageRef(rawRef) : null;
  const explicitMode = VALID_MODES.has(rawMode) ? rawMode : null;
  const isDeepLink = Boolean(parsedRef || explicitMode);
  const effectiveMode = explicitMode || (parsedRef ? 'preacher' : null);

  return {
    ref: parsedRef,
    mode: effectiveMode,
    explicitMode,
    isDeepLink,
    isAdmin
  };
}
