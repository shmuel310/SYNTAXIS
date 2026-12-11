/**
 * Pure Hebrew syntax coaching engine (P1.1, P1.3, P2.1, P2.2, P2.3, P4).
 */
import { stripHebrewMarks } from './morph.js';

let CHECKED_COACHING = {};
let RULE_POLICY = {};

export function setHebrewCurated(data) {
  CHECKED_COACHING = data || {};
}

export function getHebrewCurated() {
  return CHECKED_COACHING;
}

export function setHebrewRulePolicy(policy) {
  RULE_POLICY = policy || {};
}

export function getHebrewRulePolicy() {
  return RULE_POLICY;
}

const PREP_LEMMA_TO_ID = {
  'בְּ': 'prep_b_loc_temp',
  'בְּ': 'prep_b_loc_temp',
  'ב': 'prep_b_loc_temp',
  'לְ': 'prep_l_dat',
  'ל': 'prep_l_dat',
  'מִן': 'prep_min_sep',
  'מן': 'prep_min_sep'
};

const PREP_STRONG_TO_ID = {
  '0871a': 'prep_b_loc_temp',
  'b': 'prep_b_loc_temp',
  'l': 'prep_l_dat',
  '4480': 'prep_min_sep',
  '4480a': 'prep_min_sep'
};

function matchPrepRule(lemma, strong) {
  const normLem = String(lemma || '').trim();
  if (PREP_LEMMA_TO_ID[normLem]) return PREP_LEMMA_TO_ID[normLem];
  const bare = stripHebrewMarks(normLem, false, false);
  // Only match exact 1-letter prefixed prepositions (ב / ל) or מן — NEVER בֵּין or לִפְנֵי!
  if (bare === 'ב') return 'prep_b_loc_temp';
  if (bare === 'ל') return 'prep_l_dat';
  if (bare === 'מן') return 'prep_min_sep';
  const normSt = String(strong || '').trim();
  if (PREP_STRONG_TO_ID[normSt]) return PREP_STRONG_TO_ID[normSt];
  return null;
}

function detectPrefixedPrep(tok, decoded) {
  const prepIdx = decoded.parts.findIndex((p, idx) => idx < decoded.coreIdx && (p === 'R' || p === 'Rd'));
  if (prepIdx === -1) return null;
  // Read lemma/strong from MACULA per-morpheme list (tok.mp) at prepIdx or first preposition morpheme
  const mp = Array.isArray(tok.mp) ? tok.mp : [];
  let prepMp = mp[prepIdx];
  if (!prepMp || (prepMp[6] && prepMp[6] !== 'preposition')) {
    prepMp = mp.find(m => m[6] === 'preposition' || m[1] === 'R' || m[1] === 'Rd');
  }
  const lemma = prepMp ? (prepMp[4] || prepMp[0] || '') : '';
  const strong = prepMp ? (prepMp[5] || '') : '';
  const prepId = matchPrepRule(lemma, strong);
  if (!prepId) return null;
  const displayPrep = lemma || (prepId === 'prep_b_loc_temp' ? 'בְּ' : prepId === 'prep_l_dat' ? 'לְ' : 'מִן');
  return {
    prepId,
    lemma: displayPrep,
    note: `This word carries prefixed ${displayPrep}: evaluate the prepositional relation alongside the core noun/verb.`
  };
}

function applyPolicy(ruleId, candidates, note, prefixedPrep = null) {
  if (!candidates || candidates.length === 0) {
    return {
      provenance: 'none',
      tier: 'none',
      ruleId: '',
      candidates: [],
      note: note || 'No deterministic syntax rule narrows this word to a single reading. Evaluate its function from the MACULA clause structure and immediate context.',
      prefixedPrep
    };
  }
  const policyEntry = RULE_POLICY[ruleId];
  const mode = typeof policyEntry === 'string' ? policyEntry : policyEntry?.mode;
  if (mode === 'off') {
    return {
      provenance: 'none',
      tier: 'none',
      ruleId,
      candidates: [],
      note: 'Rule disabled by precision policy; evaluate from context.',
      prefixedPrep
    };
  }
  const isSingle = mode === 'single' ? true : (mode === 'options' ? false : candidates.length === 1);
  return {
    provenance: 'possible',
    tier: isSingle ? 'guess' : 'options',
    ruleId,
    candidates,
    note,
    prefixedPrep,
    ruleStats: typeof policyEntry === 'object' ? policyEntry : null
  };
}

export function coachSyntaxForToken(verseKeyStr, tok, decoded, opts = {}) {
  const checkKey = `${verseKeyStr}:${tok.i}`;
  if (!opts.ignoreCurated && CHECKED_COACHING[checkKey]) {
    const c = CHECKED_COACHING[checkKey];
    return {
      provenance: 'checked',
      tier: 'checked',
      ruleId: 'curated_checked',
      candidates: [c.syntaxId, ...(c.alt || [])],
      note: c.note,
      refs: c.refs || [],
      disputedMorph: c.disputedMorph || null,
      prefixedPrep: detectPrefixedPrep(tok, decoded)
    };
  }

  if (decoded.lang === 'A') {
    return {
      provenance: 'none',
      tier: 'none',
      ruleId: '',
      candidates: [],
      note: 'Aramaic token — syntax coaching is not yet enabled for Aramaic.',
      prefixedPrep: null
    };
  }

  const core = decoded.core;
  const prefixedPrep = detectPrefixedPrep(tok, decoded);
  let ruleId = '';
  const cands = [];
  let customNote = '';

  // P2.1: Bound (absolute) noun in a construct chain
  if (tok.dep === 'gen' && (core.pos === 'N' || core.pos === 'A')) {
    ruleId = 'heb_dep_gen_construct';
    cands.push('nom_cs_poss', 'nom_cs_loc', 'nom_cs_attrib', 'nom_cs_subj_obj');
    customNote = 'Bound (absolute) noun in a construct chain';
  } else if (core.pos === 'V') {
    if (core.conj === 'w') {
      ruleId = 'heb_verb_wayyiqtol';
      if (tok.hl === 'הָיָה' && tok.i === 1) cands.push('verb_wayyiqtol_frame', 'verb_wayyiqtol_nar');
      else cands.push('verb_wayyiqtol_nar');
    } else if (core.conj === 'p') {
      ruleId = 'heb_verb_qatal';
      cands.push('verb_qatal_perf', 'verb_qatal_stative');
    } else if (core.conj === 'q') {
      ruleId = 'heb_verb_weqatal';
      cands.push('verb_weqatal');
    } else if (core.conj === 'i') {
      ruleId = 'heb_verb_yiqtol';
      cands.push('verb_yiqtol_impf');
    } else if (['v', 'j', 'h'].includes(core.conj)) {
      ruleId = 'heb_verb_volitional';
      cands.push('verb_volitional');
    } else if (core.conj === 'c') {
      ruleId = 'heb_verb_inf_cs';
      if (decoded.splits.includes('R')) cands.push('verb_inf_cs_purpose', 'verb_inf_cs_temp');
      else cands.push('verb_inf_cs_temp', 'verb_inf_cs_purpose');
    } else if (core.conj === 'a') {
      ruleId = 'heb_verb_inf_abs';
      cands.push('verb_inf_abs');
    } else if (core.conj === 'r' || core.conj === 's') {
      if (tok.rl === 'p') {
        ruleId = 'heb_pred_verbless';
        cands.push('nom_predicate', 'clause_verbless', 'verb_ptc_pred');
      } else if (decoded.splits.includes('Td') || core.state === 'c' || tok.rl === 's' || tok.rl === 'o') {
        ruleId = 'heb_verb_ptc_subst';
        cands.push('verb_ptc_subst', 'verb_ptc_pred');
      } else {
        ruleId = 'heb_verb_ptc_pred';
        cands.push('verb_ptc_pred', 'verb_ptc_subst');
      }
    }
  } else if (core.pos === 'N' || core.pos === 'A') {
    if (core.state === 'c' && core.pos === 'N') {
      ruleId = 'heb_nom_construct';
      cands.push('nom_cs_poss', 'nom_cs_loc', 'nom_cs_attrib', 'nom_cs_subj_obj');
    } else if (tok.rl === 'p') {
      // P2.2: Predicate of verbless clause
      ruleId = 'heb_pred_verbless';
      cands.push('nom_predicate', 'clause_verbless', 'nom_subject');
    } else if (core.pos === 'N' && tok.rl === 's') {
      ruleId = 'heb_nom_subject';
      cands.push('nom_subject');
    } else if (core.pos === 'N' && tok.rl === 'o') {
      ruleId = 'heb_nom_obj';
      cands.push('nom_obj_et');
    } else if (core.pos === 'N' && tok.rl === 'adv') {
      ruleId = 'heb_nom_adv';
      cands.push('nom_adv_acc');
    } else if (core.pos === 'N' && decoded.splits.includes('C') && tok.i === 1) {
      ruleId = 'heb_conj_disj_waw';
      cands.push('conj_disj_waw');
    }
  } else if (core.pos === 'R' || tok.rl === 'pp') {
    // P2.3: Match on R-part lemma/Strong's from tok.mp (not surface startsWith)
    const mp = Array.isArray(tok.mp) ? tok.mp : [];
    const rMp = mp.find(m => m[6] === 'preposition' || m[1] === 'R' || m[1] === 'Rd');
    const lemma = rMp ? (rMp[4] || rMp[0] || '') : (tok.hl || '');
    const strong = rMp ? (rMp[5] || '') : (tok.st || '');
    const prepId = matchPrepRule(lemma, strong);
    if (prepId) {
      ruleId = `heb_${prepId}`;
      cands.push(prepId);
    }
  } else if (core.pos === 'C' && (tok.hl === 'כִּי' || tok.hl === 'כִּי' || stripHebrewMarks(tok.w, false, false) === 'כי')) {
    ruleId = 'heb_part_ki';
    cands.push('part_ki');
  } else if (core.pos === 'T' && core.sub === 'r') {
    ruleId = 'heb_part_asher';
    cands.push('part_asher');
  }

  return applyPolicy(
    ruleId,
    cands,
    customNote || 'Rule-based candidate(s) from morphology and clause role. Use the diagnostic question(s) below to weigh which reading fits the context.',
    prefixedPrep
  );
}
