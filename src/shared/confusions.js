/**
 * Pure confusion-hint matcher (P5.2).
 * Finds the first matching hint in data/confusions.json for a missed field.
 */

let CONFUSIONS = [];

export function setConfusionsData(list) {
  CONFUSIONS = Array.isArray(list) ? list : [];
}

export function getConfusionsData() {
  return CONFUSIONS;
}

/**
 * Match a confusion hint for a wrong morphology field.
 * @param {'grc'|'hbo'} lang
 * @param {string} field - e.g. 'tense', 'mood', 'caseVal', 'binyan', 'conj', 'state'
 * @param {string} expected
 * @param {string} got
 * @param {Record<string, string>} context - decoded actual morph fields
 * @param {Array} [customList] - optional override list for pure tests
 */
export function findConfusionHint(lang, field, expected, got, context = {}, customList = null) {
  const list = Array.isArray(customList) ? customList : CONFUSIONS;
  if (!expected || !got || expected === got) return null;
  for (const rule of list) {
    if (rule.kind === 'fallacy') continue;
    if (rule.lang !== lang) continue;
    if (rule.field !== field) continue;
    if (rule.expected !== '*' && rule.expected !== expected) continue;
    if (rule.got !== '*' && rule.got !== got) continue;
    const when = rule.when || {};
    let condOk = true;
    for (const [k, v] of Object.entries(when)) {
      if (v === '*') continue;
      if (String(context[k] || '') !== String(v)) {
        condOk = false;
        break;
      }
    }
    if (condOk) return rule;
  }
  return null;
}

/**
 * Collect confusion hints for all wrong fields on a checked token.
 */
export function collectConfusionHints(lang, fieldResults, expectedObj, userObj, customList = null) {
  const hints = [];
  for (const [field, ok] of Object.entries(fieldResults || {})) {
    if (ok) continue;
    const hint = findConfusionHint(lang, field, expectedObj?.[field], userObj?.[field], expectedObj, customList);
    if (hint) hints.push({ field, ...hint });
  }
  return hints;
}

/**
 * Find passive exegetical fallacy guardrails for Preacher Triage mode (Phase 2.3).
 * Matches high-risk morphological forms against kind==="fallacy" entries in confusions.json.
 * @param {'grc'|'hbo'} lang
 * @param {object} morph - decoded morphology (Greek: {pos,tense,voice,mood,caseVal}; Hebrew: {pos,binyan,conj,state})
 * @param {object} [opts] - { anarthrous?: boolean, customList?: Array }
 */
export function findExegeticalGuardrails(lang, morph = {}, { anarthrous = false, customList = null } = {}) {
  const list = Array.isArray(customList) ? customList : CONFUSIONS;
  if (!morph || typeof morph !== 'object') return [];
  const matches = [];
  for (const rule of list) {
    if (rule.kind !== 'fallacy' || rule.lang !== lang) continue;
    const m = rule.match || {};
    let ok = true;
    for (const [k, v] of Object.entries(m)) {
      if (k === 'anarthrous') {
        if (Boolean(v) !== Boolean(anarthrous)) { ok = false; break; }
      } else if (k === 'conjIn') {
        if (!Array.isArray(v) || !v.includes(morph.conj)) { ok = false; break; }
      } else if (String(morph[k] || '') !== String(v)) {
        ok = false; break;
      }
    }
    if (ok) matches.push(rule);
  }
  return matches;
}
