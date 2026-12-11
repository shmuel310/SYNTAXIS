/**
 * Pure OpenGNT CSV indexer, MorphGNT SBLGNT cross-source checker (P3.2),
 * and MACULA Greek SBLGNT lowfat XML parser & LCS aligner (P7).
 */
import { decodeRMAC } from './rmac.js';
import { normalizeGreekForm, alignSequencesLCS } from '../shared/i18n.js';
import { parseXml } from '../shared/xml.js';

export const MORPHGNT_BOOK_FILES = {
  40: '61-Mt-morphgnt.txt',  41: '62-Mk-morphgnt.txt',  42: '63-Lk-morphgnt.txt',
  43: '64-Jn-morphgnt.txt',  44: '65-Ac-morphgnt.txt',  45: '66-Ro-morphgnt.txt',
  46: '67-1Co-morphgnt.txt', 47: '68-2Co-morphgnt.txt', 48: '69-Ga-morphgnt.txt',
  49: '70-Eph-morphgnt.txt', 50: '71-Php-morphgnt.txt', 51: '72-Col-morphgnt.txt',
  52: '73-1Th-morphgnt.txt', 53: '74-2Th-morphgnt.txt', 54: '75-1Ti-morphgnt.txt',
  55: '76-2Ti-morphgnt.txt', 56: '77-Tit-morphgnt.txt', 57: '78-Phm-morphgnt.txt',
  58: '79-Heb-morphgnt.txt', 59: '80-Jas-morphgnt.txt', 60: '81-1Pe-morphgnt.txt',
  61: '82-2Pe-morphgnt.txt', 62: '83-1Jn-morphgnt.txt', 63: '84-2Jn-morphgnt.txt',
  64: '85-3Jn-morphgnt.txt', 65: '86-Jud-morphgnt.txt', 66: '87-Re-morphgnt.txt'
};

export const MACULA_GREEK_BOOK_FILES = {
  40: '01-matthew.xml',      41: '02-mark.xml',         42: '03-luke.xml',
  43: '04-john.xml',         44: '05-acts.xml',         45: '06-romans.xml',
  46: '07-1corinthians.xml', 47: '08-2corinthians.xml', 48: '09-galatians.xml',
  49: '10-ephesians.xml',    50: '11-philippians.xml',  51: '12-colossians.xml',
  52: '13-1thessalonians.xml', 53: '14-2thessalonians.xml', 54: '15-1timothy.xml',
  55: '16-2timothy.xml',     56: '17-titus.xml',        57: '18-philemon.xml',
  58: '19-hebrews.xml',      59: '20-james.xml',        60: '21-1peter.xml',
  61: '22-2peter.xml',       62: '23-1john.xml',        63: '24-2john.xml',
  64: '25-3john.xml',        65: '26-jude.xml',         66: '27-revelation.xml'
};

export function expandTuples(tuples) {
  return tuples.map((t, idx) => ({
    idx,
    word: t[0] || '',
    lemma: t[1] || '',
    rmac: t[2] || '',
    strong: t[3] || '',
    gloss: t[4] || '',
    glossZh: t[5] || '',
    translit: t[6] || '',
    kjv: t[7] || '',
    clause: t[8] || '',
    pmPre: t[9] || '',
    pmPost: t[10] || '',
    morph: decodeRMAC(t[2] || '')
  }));
}

export function indexOpenGntCsv(csvText) {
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

// ============================================================================
// P3.2: MorphGNT SBLGNT Parser & Cross-Source Comparison
// ============================================================================
const MG_POS_MAP = {
  'N-': 'Noun', 'V-': 'Verb', 'A-': 'Adjective', 'RA': 'Article',
  'RP': 'Personal Pronoun', 'RD': 'Demonstrative Pronoun', 'RR': 'Relative Pronoun',
  'RI': 'Interrogative / Indefinite', 'P-': 'Preposition', 'C-': 'Conjunction',
  'D-': 'Adverb', 'X-': 'Particle', 'I-': 'Interjection'
};
const MG_PERSON = { '1': '1st Person', '2': '2nd Person', '3': '3rd Person' };
const MG_TENSE  = { P: 'Present', I: 'Imperfect', F: 'Future', A: 'Aorist', X: 'Perfect', Y: 'Pluperfect' };
const MG_VOICE  = { A: 'Active', M: 'Middle', P: 'Passive' };
const MG_MOOD   = { I: 'Indicative', S: 'Subjunctive', O: 'Optative', D: 'Imperative', N: 'Infinitive', P: 'Participle' };
const MG_CASE   = { N: 'Nominative', G: 'Genitive', D: 'Dative', A: 'Accusative', V: 'Vocative' };
const MG_NUM    = { S: 'Singular', P: 'Plural' };
const MG_GEN    = { M: 'Masculine', F: 'Feminine', N: 'Neuter' };

export function mapMorphGntToFields(posCode, parseCode) {
  const p = String(parseCode || '--------');
  return {
    pos: MG_POS_MAP[posCode] || posCode,
    person: MG_PERSON[p[0]] || '-',
    tense: MG_TENSE[p[1]] || '-',
    voice: MG_VOICE[p[2]] || '-',
    mood: MG_MOOD[p[3]] || '-',
    caseVal: MG_CASE[p[4]] || '-',
    number: MG_NUM[p[5]] || '-',
    gender: MG_GEN[p[6]] || '-',
    code: `${posCode} ${p}`
  };
}

/**
 * Parse a MorphGNT book text file into a map of "b:c:v" -> Array<{ word, norm, lemma, morph, rawPos, rawParse }>.
 * MorphGNT book codes 01-27 map to OpenGNT 40-66 (+39).
 */
export function parseMorphGntBook(txt) {
  const verses = {};
  const lines = String(txt || '').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const cols = trimmed.split(/\s+/);
    if (cols.length < 7) continue;
    const bcv = cols[0];
    if (!/^\d{6}$/.test(bcv)) continue;
    const book = parseInt(bcv.slice(0, 2), 10) + 39;
    const ch = parseInt(bcv.slice(2, 4), 10);
    const vs = parseInt(bcv.slice(4, 6), 10);
    const vk = `${book}:${ch}:${vs}`;
    if (!verses[vk]) verses[vk] = [];
    verses[vk].push({
      word: cols[3],
      norm: normalizeGreekForm(cols[4] || cols[3]),
      lemma: cols[6],
      rawPos: cols[1],
      rawParse: cols[2],
      morph: mapMorphGntToFields(cols[1], cols[2])
    });
  }
  return verses;
}

const COMPARE_FIELDS = ['pos', 'tense', 'voice', 'mood', 'caseVal', 'number', 'gender', 'person'];

/**
 * Compare OpenGNT tokens for a verse against MorphGNT SBLGNT tokens using LCS alignment.
 * Mutates/returns annotated tokens with `morphAlt`, `sourcesDisagree`, `disagreeFields`, and `morphGntAligned`.
 */
export function annotateMorphGntDisagreements(tokens, mgTokens) {
  if (!Array.isArray(mgTokens) || mgTokens.length === 0) {
    return { tokens, aligned: 0, total: tokens.length, disagreements: 0 };
  }
  const mapping = alignSequencesLCS(
    tokens,
    mgTokens,
    t => normalizeGreekForm(t.word),
    m => m.norm
  );
  let aligned = 0;
  let disagreements = 0;
  for (let i = 0; i < tokens.length; i++) {
    const mj = mapping[i];
    if (mj === -1) {
      tokens[i].morphGntAligned = false;
      continue;
    }
    aligned++;
    tokens[i].morphGntAligned = true;
    const mg = mgTokens[mj];
    const diffs = [];
    for (const f of COMPARE_FIELDS) {
      const a = tokens[i].morph?.[f] || '-';
      const b = mg.morph?.[f] || '-';
      if (a === '-' && b === '-') continue;
      if (a !== b) {
        diffs.push({ field: f, opengnt: a, morphgnt: b });
      }
    }
    if (diffs.length > 0) {
      tokens[i].sourcesDisagree = true;
      tokens[i].morphAlt = mg.morph;
      tokens[i].disagreeFields = diffs;
      disagreements++;
    } else {
      tokens[i].sourcesDisagree = false;
      tokens[i].morphAlt = null;
      tokens[i].disagreeFields = [];
    }
  }
  return { tokens, aligned, total: tokens.length, disagreements };
}

// ============================================================================
// P7: MACULA Greek SBLGNT Lowfat XML Parser & LCS Aligner
// ============================================================================
const GRK_HEAD_FIRST = new Set(['NPofNP', 'NpPp', 'NpAdjp', 'NpRelp', 'NpG', 'NpAppos']);
const GRK_HEAD_LAST  = new Set(['DetNP', 'ArtNP', 'PrepNp', 'AdjpNp']);
const GRK_ALL_HEADS  = new Set(['NpaNp', 'CLaCL', 'PpaPp', 'Conj2CL', 'cjp']);

const BOOK_CODE_TO_NUM = {
  MAT: 40, MRK: 41, LUK: 42, JHN: 43, ACT: 44, ROM: 45,
  '1CO': 46, '2CO': 47, GAL: 48, EPH: 49, PHP: 50, COL: 51,
  '1TH': 52, '2TH': 53, '1TI': 54, '2TI': 55, TIT: 56, PHM: 57,
  HEB: 58, JAS: 59, '1PE': 60, '2PE': 61, '1JN': 62, '2JN': 63,
  '3JN': 64, JUD: 65, REV: 66
};

function parseMaculaGreekRef(refStr) {
  const m = String(refStr || '').match(/^([1-3]?[A-Z]{2,3})\s+(\d+):(\d+)!(\d+)$/);
  if (!m) return null;
  const book = BOOK_CODE_TO_NUM[m[1]];
  if (!book) return null;
  return { book, chapter: parseInt(m[2], 10), verse: parseInt(m[3], 10), pos: parseInt(m[4], 10) };
}

/**
 * Parse a Clear-Bible/macula-greek SBLGNT lowfat XML book into:
 * { verses: { "b:c:v": { words: [...], clauses: [...] } } }
 */
export function parseMaculaGreekXmlBook(xmlText) {
  const doc = parseXml(xmlText);
  const verses = {};
  const sents = doc.getElementsByTagName('sentence');
  let clauseCounter = 0;

  function elementChildren(el) {
    const out = [];
    const kids = el.childNodes || [];
    for (let i = 0; i < kids.length; i++) {
      if (kids[i].nodeType === 1) out.push(kids[i]);
    }
    return out;
  }

  for (let si = 0; si < sents.length; si++) {
    const sent = sents[si];
    const sentWords = [];

    function walk(node, curClId, curClRule, curRole, curDep, curPrl) {
      const tag = node.localName;
      if (tag === 'wg') {
        const cls = node.getAttribute('class') || '';
        const ownRole = node.getAttribute('role') || '';
        const role = ownRole || curRole;
        const rule = node.getAttribute('rule') || '';
        const kids = elementChildren(node);
        if (cls === 'cl') {
          clauseCounter++;
          const cid = `mcl_${clauseCounter}`;
          kids.forEach(ch => walk(ch, cid, rule || curClRule, '', '', ''));
          return;
        }
        const effDep = ownRole ? '' : curDep;
        const effPrl = ownRole ? '' : curPrl;
        kids.forEach((ch, idx) => {
          let nextRole = role;
          let nextDep = effDep;
          let nextPrl = effPrl;
          if (GRK_ALL_HEADS.has(rule)) {
            nextRole = role;
          } else if (GRK_HEAD_FIRST.has(rule) && idx > 0) {
            nextRole = '';
            nextDep = rule === 'NPofNP' || rule === 'NpG' ? 'gen' : 'mod';
            nextPrl = role || effPrl;
          } else if (GRK_HEAD_LAST.has(rule) && idx < kids.length - 1) {
            nextRole = '';
            nextDep = 'det';
            nextPrl = role || effPrl;
          }
          walk(ch, curClId, curClRule, nextRole, nextDep, nextPrl);
        });
        return;
      }
      if (tag === 'w') {
        const ref = node.getAttribute('ref') || '';
        const parsedRef = parseMaculaGreekRef(ref);
        if (!parsedRef) return;
        const ownRole = node.getAttribute('role') || '';
        const role = ownRole || curRole || '';
        const dep = ownRole ? '' : (curDep || '');
        const parentRole = ownRole ? '' : (curPrl || '');
        const wordText = (node.textContent || '').trim();
        sentWords.push({
          vk: `${parsedRef.book}:${parsedRef.chapter}:${parsedRef.verse}`,
          pos: parsedRef.pos,
          word: wordText,
          norm: normalizeGreekForm(wordText),
          macula_id: node.getAttribute('xml:id') || node.getAttribute('id') || '',
          nodeId: node.getAttribute('n') || '',
          lemma: node.getAttribute('lemma') || '',
          gloss: node.getAttribute('gloss') || '',
          role,
          dep,
          parentRole,
          clause_id: curClId || '',
          clause_rule: curClRule || '',
          subjref: node.getAttribute('subjref') || '',
          frame: node.getAttribute('frame') || ''
        });
        return;
      }
      elementChildren(node).forEach(ch => walk(ch, curClId, curClRule, curRole, curDep, curPrl));
    }

    elementChildren(sent).forEach(ch => {
      if (ch.localName !== 'p') walk(ch, '', '', '', '', '');
    });

    // Resolve frame node-id references within the sentence into readable word forms
    const byNodeId = new Map();
    for (const w of sentWords) {
      if (w.macula_id) byNodeId.set(w.macula_id, w);
      if (w.nodeId) byNodeId.set(w.nodeId, w);
    }
    for (const w of sentWords) {
      if (w.frame) {
        const links = {};
        const parts = w.frame.split(/\s+/).filter(Boolean);
        for (const part of parts) {
          const [slot, idsStr] = part.split(':');
          if (!slot || !idsStr) continue;
          const words = idsStr.split(';').map(id => byNodeId.get(id)?.word || '').filter(Boolean);
          if (words.length) links[slot] = words.join(' ');
        }
        w.frameLinks = links;
      } else {
        w.frameLinks = null;
      }
      if (!verses[w.vk]) verses[w.vk] = { words: [], clauses: [] };
      verses[w.vk].words.push(w);
    }
  }

  // Build verse clause lists
  for (const vData of Object.values(verses)) {
    const clMap = new Map();
    vData.words.forEach((w, idx) => {
      const cid = w.clause_id || 'mcl_0';
      if (!clMap.has(cid)) {
        clMap.set(cid, { id: cid, rule: w.clause_rule || 'clause', role: '', w: [] });
      }
      clMap.get(cid).w.push(idx + 1);
    });
    vData.clauses = Array.from(clMap.values());
  }

  return verses;
}

/**
 * Align parsed MACULA Greek words for a verse onto OpenGNT tokens using LCS.
 * Returns { clauseMap, clauses, aligned, total, alignmentRate }.
 */
export function alignMaculaGreekToVerse(openGntTokens, maculaVerseData) {
  if (!maculaVerseData || !Array.isArray(maculaVerseData.words)) {
    return { clauseMap: null, clauses: [], aligned: 0, total: openGntTokens.length, alignmentRate: 0 };
  }
  const macWords = maculaVerseData.words;
  const mapping = alignSequencesLCS(
    openGntTokens,
    macWords,
    t => normalizeGreekForm(t.word),
    m => m.norm
  );
  const clauseMap = {};
  const clBuckets = new Map();
  let aligned = 0;
  for (let i = 0; i < openGntTokens.length; i++) {
    const mj = mapping[i];
    if (mj === -1) {
      clauseMap[String(i)] = {
        word: openGntTokens[i].word,
        unaligned: true,
        role: '',
        dep: '',
        clause_id: '',
        clause_rule: '',
        frame: '',
        frameLinks: null
      };
      continue;
    }
    aligned++;
    const mw = macWords[mj];
    clauseMap[String(i)] = {
      word: mw.word,
      unaligned: false,
      macula_id: mw.macula_id,
      clause_id: mw.clause_id,
      clause_rule: mw.clause_rule,
      role: mw.role,
      dep: mw.dep,
      parentRole: mw.parentRole,
      subjref: mw.subjref,
      frame: mw.frame,
      frameLinks: mw.frameLinks
    };
    const cid = mw.clause_id || 'mcl_0';
    if (!clBuckets.has(cid)) {
      clBuckets.set(cid, { id: cid, rule: mw.clause_rule || 'clause', role: '', w: [] });
    }
    clBuckets.get(cid).w.push(i + 1);
  }
  return {
    clauseMap,
    clauses: Array.from(clBuckets.values()),
    aligned,
    total: openGntTokens.length,
    alignmentRate: openGntTokens.length ? aligned / openGntTokens.length : 1
  };
}
