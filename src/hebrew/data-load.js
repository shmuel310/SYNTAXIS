/**
 * Pure OSHB + MACULA Hebrew XML parsers & merger (P1.1, P1.3, P1.4, P2.1, P3.2).
 */
import { parseXml } from '../shared/xml.js';

// P2.1: Head-selection rules per MACULA phrase rule
export const HEAD_FIRST = new Set([
  'NPofNP', 'NpPp', 'NpAdjp', 'NpRelp', 'NpDetp',
  'NPofNP-1', 'NpAppos', 'Np-Appos', 'NpNum', 'NpSfx', 'CnpNp', 'NpInf'
]);
export const HEAD_LAST = new Set([
  'DetNP', 'NumpNP', 'AdjpNp', 'PrepNp', 'ArtNP', 'OmpNP', 'QuanNP', 'cjpNp'
]);
export const ALL_HEADS = new Set([
  'NpaNp', 'CLaCL', 'PpaPp', 'PPandPP', 'Conj3Np', 'AdjpaAdjp', 'VpaVp', 'AdvpaAdvp', 'cjp'
]);

function childContext(wg, childIdx, childCount, role, curDep, curPrl, unknownRules) {
  const rule = wg.getAttribute('rule') || '';
  if (!role && !curDep) return { role: '', dep: '', parentRole: '' };
  if (ALL_HEADS.has(rule)) {
    return { role, dep: curDep, parentRole: curPrl };
  }
  if (HEAD_FIRST.has(rule)) {
    if (childIdx === 0) return { role, dep: curDep, parentRole: curPrl };
    return {
      role: '',
      dep: rule === 'NPofNP' || rule === 'NPofNP-1' ? 'gen' : 'mod',
      parentRole: role || curPrl
    };
  }
  if (HEAD_LAST.has(rule)) {
    if (childIdx === childCount - 1) return { role, dep: curDep, parentRole: curPrl };
    return { role: '', dep: 'det', parentRole: role || curPrl };
  }
  if (rule && unknownRules) {
    unknownRules[rule] = (unknownRules[rule] || 0) + 1;
  }
  return { role, dep: curDep, parentRole: curPrl };
}

export function normalizeHebrewMorphCode(code) {
  return String(code || '')
    .trim()
    .replace(/^[HA]/, '')
    .replace(/\s+/g, '');
}

export function parseOshbXmlBook(xmlText, osisBook, targetChapter) {
  const doc = parseXml(xmlText);
  const verses = {};
  const chEls = doc.getElementsByTagName('chapter');
  const wantedId = `${osisBook}.${targetChapter}`;
  let targetChEl = null;
  for (let i = 0; i < chEls.length; i++) {
    if (chEls[i].getAttribute('osisID') === wantedId) {
      targetChEl = chEls[i];
      break;
    }
  }
  if (!targetChEl) return verses;

  const vEls = targetChEl.getElementsByTagName('verse');
  for (let vi = 0; vi < vEls.length; vi++) {
    const vEl = vEls[vi];
    const oid = vEl.getAttribute('osisID') || '';
    const parts = oid.split('.');
    const vnum = parseInt(parts[2], 10);
    if (!vnum) continue;
    const words = [];
    let posCounter = 0;
    const wEls = vEl.getElementsByTagName('w');
    for (let wi = 0; wi < wEls.length; wi++) {
      const wEl = wEls[wi];
      posCounter++;
      const text = (wEl.textContent || '').replace(/\s+/g, '');
      const morph = wEl.getAttribute('morph') || '';
      const lemma = wEl.getAttribute('lemma') || '';
      const idAttr = wEl.getAttribute('id') || '';
      words.push({ oshbPos: posCounter, text, morph, lemma, id: idAttr });
    }
    verses[vnum] = words;
  }
  return verses;
}

export function parseMaculaXmlChapter(xmlText, opts = {}) {
  const doc = parseXml(xmlText);
  const verses = {};
  const unknownRules = {};
  const sents = doc.getElementsByTagName('sentence');
  for (let si = 0; si < sents.length; si++) {
    const sent = sents[si];
    const sid = sent.getAttribute('id') || '';
    const m = sid.match(/:(\d+)$/);
    if (!m) continue;
    const vnum = parseInt(m[1], 10);
    const clauses = [];
    const wordMap = {};

    function elementChildren(el) {
      const out = [];
      const kids = el.childNodes || [];
      for (let i = 0; i < kids.length; i++) {
        if (kids[i].nodeType === 1) out.push(kids[i]);
      }
      return out;
    }

    function walk(node, curClId, curRole, curDep, curPrl) {
      const tag = node.localName;
      if (tag === 'wg') {
        const cls = node.getAttribute('class') || '';
        const ownRole = node.getAttribute('role') || '';
        const role = ownRole || curRole;
        const rule = node.getAttribute('rule') || '';
        const kids = elementChildren(node);
        if (cls === 'cl') {
          const cid = 'cl' + (clauses.length + 1);
          clauses.push({ id: cid, rule: rule || 'clause', role: role || '', wordIndices: [] });
          kids.forEach(ch => walk(ch, cid, '', '', ''));
          return;
        }
        const effectiveDep = ownRole ? '' : curDep;
        const effectivePrl = ownRole ? '' : curPrl;
        kids.forEach((ch, idx) => {
          const ctx = childContext(node, idx, kids.length, role, effectiveDep, effectivePrl, unknownRules);
          walk(ch, curClId, ctx.role, ctx.dep, ctx.parentRole);
        });
        return;
      }
      if (tag === 'w') {
        const ref = node.getAttribute('ref') || '';
        const rm = ref.match(/!(\d+)$/);
        const widx = rm ? parseInt(rm[1], 10) : 0;
        const ownRole = node.getAttribute('role') || '';
        const role = ownRole || curRole || '';
        const dep = ownRole ? '' : (curDep || '');
        const parentRole = ownRole ? '' : (curPrl || '');
        const mo = {
          unicode: node.getAttribute('unicode') || node.textContent || '',
          lemma: node.getAttribute('lemma') || '',
          strong: node.getAttribute('strongnumberx') || '',
          morph: node.getAttribute('morph') || '',
          pos: node.getAttribute('pos') || '',
          type: node.getAttribute('type') || '',
          translit: node.getAttribute('transliteration') || '',
          gloss: node.getAttribute('gloss') || node.getAttribute('english') || '',
          mandarin: node.getAttribute('mandarin') || '',
          greek: node.getAttribute('greek') || '',
          role,
          dep,
          parentRole,
          clauseId: curClId || 'cl0'
        };
        if (!wordMap[widx]) wordMap[widx] = [];
        wordMap[widx].push(mo);
        if (curClId) {
          const clObj = clauses.find(c => c.id === curClId);
          if (clObj && !clObj.wordIndices.includes(widx)) clObj.wordIndices.push(widx);
        }
        return;
      }
      elementChildren(node).forEach(ch => walk(ch, curClId, curRole, curDep, curPrl));
    }

    elementChildren(sent).forEach(ch => {
      if (ch.localName !== 'p') walk(ch, null, '', '', '');
    });
    verses[vnum] = { words: wordMap, clauses };
  }

  if (opts.logUnknownRules && Object.keys(unknownRules).length > 0) {
    console.info('[SYNTAXIS] Unknown MACULA Hebrew phrase rules:', unknownRules);
  }
  verses._unknownRules = unknownRules;
  return verses;
}

export function mergeOshbAndMacula(bookId, chNum, oshbVerses, macVerses) {
  const out = {};
  let unmatched = 0;
  let morphDisagreements = 0;
  const vNums = Object.keys(oshbVerses).map(Number).sort((a, b) => a - b);
  vNums.forEach(vnum => {
    const owords = oshbVerses[vnum] || [];
    const mdata = (macVerses && macVerses[vnum]) ? macVerses[vnum] : { words: {}, clauses: [] };
    const posToSeq = {};
    owords.forEach((ow, idx) => { posToSeq[ow.oshbPos] = idx + 1; });
    const tokens = owords.map((ow, idx) => {
      const seq = idx + 1;
      const mm = mdata.words[ow.oshbPos] || [];
      if (macVerses && mm.length === 0) unmatched++;
      const translit = mm.map(x => x.translit).filter(Boolean).join('-');
      const gloss = mm.map(x => x.gloss).filter(Boolean).join(' ');
      const zh = mm.map(x => x.mandarin).filter(Boolean).join('');
      let head = mm.find(x =>
        ['verb', 'noun', 'adjective', 'pronoun', 'adverb', 'interrogative', 'interjection', 'particle'].includes(x.pos) &&
        !(x.pos === 'pronoun' && x.type === 'pronominal') && !(x.pos === 'particle' && x.type === 'definite article')
      );
      if (!head && mm.length) head = mm[mm.length - 1];

      // P2.1: take role/dep/parentRole from head morpheme first, falling back to non-empty
      let role = head ? (head.role || '') : '';
      let dep = head ? (head.dep || '') : '';
      let prl = head ? (head.parentRole || '') : '';
      let clauseId = head && head.clauseId && head.clauseId !== 'cl0' ? head.clauseId : '';
      mm.forEach(x => {
        if (!role && !dep && x.role) role = x.role;
        if (!dep && x.dep) dep = x.dep;
        if (!prl && x.parentRole) prl = x.parentRole;
        if (!clauseId && x.clauseId && x.clauseId !== 'cl0') clauseId = x.clauseId;
      });
      // If head is marked as dependent (e.g., 'gen'), ensure it does not retain parent role
      if (dep === 'gen') role = '';

      // P3.2: Cross-source morphology check (OSHB vs MACULA)
      let morphAlt = '';
      let sourcesDisagree = false;
      if (mm.length > 0) {
        const macMorphJoined = mm.map(x => x.morph).filter(Boolean).join('/');
        const oshbNorm = normalizeHebrewMorphCode(ow.morph);
        const macNorm = normalizeHebrewMorphCode(macMorphJoined);
        if (oshbNorm && macNorm && oshbNorm !== macNorm) {
          const langPrefix = (ow.morph || '').startsWith('A') ? 'A' : 'H';
          morphAlt = langPrefix + macNorm;
          sourcesDisagree = true;
          morphDisagreements++;
        }
      }

      return {
        i: seq,
        w: ow.text.replace(/\//g, ''),
        s: ow.text,
        m: ow.morph,
        l: ow.lemma,
        hl: head ? head.lemma : '',
        st: head ? head.strong : '',
        tr: translit,
        g: gloss,
        zh,
        rl: role,
        dep,
        prl,
        cl: clauseId,
        morphAlt,
        sourcesDisagree,
        mp: mm.map(x => [x.unicode, x.morph, x.gloss, x.translit, x.lemma, x.strong, x.pos])
      };
    });
    const cleanClauses = (mdata.clauses || []).map(cl => ({
      id: cl.id,
      rule: cl.rule,
      role: cl.role,
      w: cl.wordIndices.map(p => posToSeq[p]).filter(Boolean)
    })).filter(cl => cl.w.length > 0);
    out[`${bookId}:${chNum}:${vnum}`] = { t: tokens, c: cleanClauses, unmatched };
  });
  return { verses: out, unmatched, morphDisagreements, unknownRules: macVerses?._unknownRules || {} };
}
