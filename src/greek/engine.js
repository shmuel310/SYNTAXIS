/**
 * Pure Greek syntax suggestion engine (P1.1, P1.3).
 */
let CURATED_SYNTAX = {};
let SYNTAX_BY_ID = {};
let GREEK_THEOLOGY_BY_ID = {};
let RULE_POLICY = {};

export function setGreekCurated(data) {
  CURATED_SYNTAX = data || {};
}

export function getGreekCurated() {
  return CURATED_SYNTAX;
}

export function setGreekTaxonomy(tax) {
  SYNTAX_BY_ID = {};
  GREEK_THEOLOGY_BY_ID = {};
  if (tax && typeof tax === 'object') {
    for (const [domKey, domObj] of Object.entries(tax)) {
      for (const item of (domObj.items || [])) {
        const { theological_stakes, interpretive_fork, homiletical_prompt, ...baseItem } = item;
        SYNTAX_BY_ID[item.id] = {
          ...baseItem,
          domainKey: domKey,
          domainLabel: domObj.label,
          domainZh: domObj.zh,
          gdntg: domObj.gdntg,
          ggbb: domObj.ggbb,
          porterDomain: domObj.porter
        };
        if (theological_stakes || interpretive_fork || homiletical_prompt) {
          GREEK_THEOLOGY_BY_ID[item.id] = {
            theological_stakes: theological_stakes || '',
            interpretive_fork: interpretive_fork || '',
            homiletical_prompt: homiletical_prompt || ''
          };
        }
      }
    }
  }
}

export function getGreekTheologyMeta(id) {
  return GREEK_THEOLOGY_BY_ID[id] || null;
}

export function setGreekRulePolicy(policy) {
  RULE_POLICY = policy || {};
}

export function getGreekRulePolicy() {
  return RULE_POLICY;
}

  // =========================================================================
  const EQUATIVE_LEMMAS = new Set(['εἰμί', 'γίνομαι', 'ὑπάρχω']);
  const POSTPOSITIVE_PARTICLES = new Set(['γάρ', 'δέ', 'οὖν', 'τε', 'μέν', 'ἄν', 'γε', 'δή']);
  const HELPER_INF_VERBS = new Set([
    'δύναμαι', 'θέλω', 'ἄρχομαι', 'ἄρχω', 'μέλλω', 'ὀφείλω',
    'ἐπιθυμέω', 'βούλομαι', 'τολμάω', 'παύω', 'ἐπιχειρέω', 'σπουδάζω', 'ζητέω'
  ]);
  const IMPERSONAL_INF_VERBS = new Set(['δεῖ', 'ἔξεστιν', 'ἔξειμι', 'συμφέρω', 'πρέπω', 'μέλω', 'δοκέω']);
  const AFFIRMATION_LEMMAS = new Set(['ἀμήν', 'ναί', 'νή']);

  function normLemma(tok) {
    return (tok && tok.lemma ? tok.lemma : '').toLowerCase().trim();
  }

  function hasHardPunctAfter(tok) {
    if (!tok || !tok.pmPost) return false;
    return /[\.;··?!]/.test(tok.pmPost);
  }

  function hasAnyPunctAfter(tok) {
    if (!tok || !tok.pmPost) return false;
    return /[,.;··?!—]/.test(tok.pmPost);
  }

  /**
   * Estimate the clause span [start, end] (inclusive) containing tokens[idx].
   * Uses OpenGNT clause IDs when available (excluding raw lemma copies),
   * and respects hard punctuation boundaries.
   */
  function getClauseBounds(tokens, idx) {
    const tok = tokens[idx];
    const hasOpenGntClause = tok && tok.clause && /^c\d+/.test(tok.clause);
    if (hasOpenGntClause) {
      let start = idx;
      let end = idx;
      while (start > 0 && tokens[start - 1].clause === tok.clause) start--;
      while (end + 1 < tokens.length && tokens[end + 1].clause === tok.clause) end++;
      return { start, end };
    }
    let start = idx;
    let end = idx;
    while (start > 0) {
      const prev = tokens[start - 1];
      if (hasHardPunctAfter(prev)) break;
      const pl = normLemma(prev);
      if (['ὅτι', 'ἵνα', 'ὅπως', 'ἐάν', 'εἰ', 'ὥστε', 'διότι', 'ἐπεί', 'ὅταν', 'ἕως'].includes(pl)) {
        // Include the subordinating conjunction in this clause if it precedes idx
        start--;
        break;
      }
      if (['καί', 'ἀλλά', 'δέ'].includes(pl) && hasAnyPunctAfter(tokens[start - 2])) {
        break;
      }
      start--;
    }
    while (end + 1 < tokens.length) {
      if (hasHardPunctAfter(tokens[end])) break;
      const nl = normLemma(tokens[end + 1]);
      if (['ὅτι', 'ἵνα', 'ὅπως', 'ἐάν', 'ὥστε', 'διότι', 'ὅταν', 'ἕως'].includes(nl)) break;
      end++;
    }
    return { start, end };
  }

  /**
   * Find governing preposition for a nominal at idx (allows intervening article,
   * postpositive particle, or attributive adjective/genitive within 3 tokens).
   */
  function findGoverningPrep(tokens, idx, targetCase) {
    const targetTok = tokens[idx];
    const targetNum = targetTok && targetTok.morph ? targetTok.morph.number : '';
    const targetGen = targetTok && targetTok.morph ? targetTok.morph.gender : '';
    const start = Math.max(0, idx - 3);
    for (let i = idx - 1; i >= start; i--) {
      const t = tokens[i];
      if (hasAnyPunctAfter(t)) break;
      const pos = t.morph.pos;
      if (pos === 'Preposition') return t;
      if (pos === 'Article' && t.morph.caseVal === targetCase && (!targetGen || !t.morph.gender || t.morph.gender === targetGen)) continue;
      if (pos === 'Adjective' && t.morph.caseVal === targetCase && (!targetNum || !t.morph.number || t.morph.number === targetNum) && (!targetGen || !t.morph.gender || t.morph.gender === targetGen)) continue;
      if (pos === 'Conjunction' && POSTPOSITIVE_PARTICLES.has(normLemma(t))) continue;
      if (pos === 'Adverb' && i === idx - 1) continue;
      // Allow intervening possessive genitive pronoun/noun inside articular phrase (e.g., ἐν τῇ αὐτοῦ δόξῃ)
      if (t.morph.caseVal === 'Genitive' && i > start && tokens[i - 1].morph.pos === 'Article' && tokens[i - 1].morph.caseVal === targetCase) continue;
      break;
    }
    return null;
  }

  function hasPrecedingArticle(tokens, idx, targetCase) {
    if (idx <= 0) return false;
    for (let i = idx - 1; i >= Math.max(0, idx - 3); i--) {
      const t = tokens[i];
      if (hasAnyPunctAfter(t)) break;
      if (t.morph.pos === 'Article' && t.morph.caseVal === targetCase) return true;
      if (POSTPOSITIVE_PARTICLES.has(normLemma(t))) continue;
      if (t.morph.pos === 'Adjective' && t.morph.caseVal === targetCase) continue;
      if (t.morph.pos === 'Particle' && ['μή', 'οὐ'].includes(normLemma(t))) continue;
      if (t.morph.pos === 'Adverb') continue;
      break;
    }
    return false;
  }

  /**
   * Identify whether the nominative noun/substantive at idx in an equative clause
   * is the Subject or Predicate Nominative using the McGaughy / Wallace / Porter
   * subject-identification hierarchy (Porter Idioms Ch. 5 §2.5; Wallace GGBB pp. 42-46):
   *   1. Demonstrative / Relative / Personal Pronoun
   *   2. Articular substantive
   *   3. Proper name
   */
  function classifyEquativeNominative(tokens, idx, bounds) {
    const clauseToks = [];
    for (let i = bounds.start; i <= bounds.end; i++) {
      clauseToks.push({ i, t: tokens[i] });
    }
    const eqVerb = clauseToks.find(x => x.t.morph.pos === 'Verb' && EQUATIVE_LEMMAS.has(normLemma(x.t)));
    if (!eqVerb) return null;

    // Collect nominative substantive heads in this clause (excluding standalone articles & prepositional objects)
    const nomHeads = [];
    for (const { i, t } of clauseToks) {
      if (t.morph.caseVal !== 'Nominative') continue;
      if (t.morph.pos === 'Article') continue;
      // Skip attributive adjectives modifying an adjacent nominative noun
      if (t.morph.pos === 'Adjective') {
        const adjNext = i + 1 <= bounds.end ? tokens[i + 1] : null;
        const adjPrev = i - 1 >= bounds.start ? tokens[i - 1] : null;
        if ((adjNext && adjNext.morph.pos === 'Noun' && adjNext.morph.caseVal === 'Nominative') ||
            (adjPrev && adjPrev.morph.pos === 'Noun' && adjPrev.morph.caseVal === 'Nominative')) {
          continue;
        }
      }
      if (['Noun', 'Pronoun', 'Adjective'].includes(t.morph.pos) || t.morph.mood === 'Participle') {
        const isPron = t.morph.pos === 'Pronoun' && ['Demonstrative', 'Relative', 'Personal'].includes(t.morph.subType);
        const isArt = hasPrecedingArticle(tokens, i, 'Nominative');
        const isProp = Boolean(t.morph.isProper);
        const priority = isPron ? 3 : (isArt ? 2 : (isProp ? 1 : 0));
        nomHeads.push({ i, t, isPron, isArt, isProp, priority });
      }
    }

    if (nomHeads.length === 1 && nomHeads[0].i === idx) {
      const eqPerson = eqVerb.t.morph.person;
      if ((eqPerson.startsWith('1st') || eqPerson.startsWith('2nd')) && !nomHeads[0].isPron && !nomHeads[0].isArt) {
        return {
          role: 'nom_predicate',
          rationale: `In this equative clause (${eqVerb.t.word}, ${eqPerson} person), the subject is encoded in the verb itself, making the anarthrous nominative ${nomHeads[0].t.word} the Predicate Nominative.`
        };
      }
      return null;
    }
    if (nomHeads.length < 2) return null;
    const me = nomHeads.find(h => h.i === idx);
    if (!me) return null;

    const maxPrio = Math.max(...nomHeads.map(h => h.priority));
    const topHeads = nomHeads.filter(h => h.priority === maxPrio);

    // Clear subject winner by hierarchy (e.g., ὁ Θεὸς ἀγάπη ἐστίν; Θεὸς ἦν ὁ Λόγος)
    if (maxPrio > 0 && topHeads.length === 1) {
      if (topHeads[0].i === idx) {
        return {
          role: 'nom_subject',
          rationale: `In this equative clause (${eqVerb.t.word}), ${me.t.word} ranks highest on the subject hierarchy (${me.isPron ? 'pronoun' : me.isArt ? 'articular substantive' : 'proper name'}), identifying it as the Subject Nominative.`
        };
      }
      return {
        role: 'nom_predicate',
        rationale: `In this equative clause (${eqVerb.t.word}), ${topHeads[0].t.word} is identified as the subject (${topHeads[0].isPron ? 'pronoun' : topHeads[0].isArt ? 'articular' : 'proper name'}), making ${me.t.word} the Predicate Nominative.`
      };
    }

    // Both equally marked (e.g., both articular or both anarthrous): word order / ambiguity
    if (nomHeads[0].i === idx) {
      return { role: 'ambiguous_eq', first: 'nom_subject', second: 'nom_predicate', eqWord: eqVerb.t.word };
    }
    return { role: 'ambiguous_eq', first: 'nom_predicate', second: 'nom_subject', eqWord: eqVerb.t.word };
  }

  // =========================================================================
  // MAIN SUGGESTION ENGINE
  // =========================================================================
  function suggestSyntaxForToken(tokens, idx, b, c, v, opts = {}) {
    if (!tokens || idx < 0 || idx >= tokens.length) return null;

    // 0. Check hand-reviewed (CURATED) entries first unless ignoreCurated is set
    const overrideKey = `${b}:${c}:${v}:${idx}`;
    if (!opts.ignoreCurated && CURATED_SYNTAX[overrideKey]) {
      const ov = CURATED_SYNTAX[overrideKey];
      const prim = SYNTAX_BY_ID[ov.primary];
      if (!prim) return null;
      const clauseDataObj0 = opts.clauseData || opts.clauseMap || null;
      const macEntry0 = clauseDataObj0 && clauseDataObj0[String(idx)] ? clauseDataObj0[String(idx)] : null;
      return {
        status: 'checked',
        tier: 'checked',
        frameLinks: macEntry0 && macEntry0.frameLinks ? macEntry0.frameLinks : null,
        mode: 'single',
        ruleId: 'curated_checked',
        primary: prim,
        alts: (ov.alts || []).map(id => SYNTAX_BY_ID[id]).filter(Boolean),
        options: [prim, ...(ov.alts || []).map(id => SYNTAX_BY_ID[id]).filter(Boolean)],
        disputed: Boolean(ov.disputed),
        reviewer: ov.reviewer || 'Editorial Review',
        textbookRef: ov.textbookRef || `${prim.gd}; Wallace ${prim.gg}`,
        rationale: ov.note,
        counterexamples: [],
        diagnosticQuestion: ''
      };
    }

    const tok = tokens[idx];
    const m = tok.morph;
    const prev = idx > 0 ? tokens[idx - 1] : null;
    const prev2 = idx > 1 ? tokens[idx - 2] : null;
    const next = idx + 1 < tokens.length ? tokens[idx + 1] : null;
    const lemma = normLemma(tok);
    const bounds = getClauseBounds(tokens, idx);

    // Optional P7 MACULA Greek clause role/frame data if supplied
    const clauseDataObj = opts.clauseData || opts.clauseMap || null;
    const macEntry = clauseDataObj && clauseDataObj[String(idx)] ? clauseDataObj[String(idx)] : null;
    const maculaRole = macEntry ? (macEntry.role || '') : '';
    const frameLinks = macEntry && macEntry.frameLinks ? macEntry.frameLinks : null;

    // P7: Unaligned token (text difference between OpenGNT and SBLGNT/Nestle 1904) -> do not guess
    if (macEntry && macEntry.unaligned && !opts.allowUnalignedGuess) {
      return {
        status: 'none',
        tier: 'none',
        mode: 'none',
        ruleId: 'macula_unaligned',
        unaligned: true,
        primary: null,
        alts: [],
        options: [],
        disputed: false,
        textbookRef: '',
        rationale: 'No clause data (text difference between OpenGNT and MACULA SBLGNT/Nestle 1904).',
        counterexamples: [],
        diagnosticQuestion: '',
        frameLinks: null
      };
    }

    const getPolicy = (ruleId) => {
      if (opts.ignorePolicy) return null;
      const raw = RULE_POLICY && RULE_POLICY[ruleId];
      if (!raw) return null;
      return typeof raw === 'string' ? { mode: raw } : raw;
    };

    const attachMeta = (obj, ruleId) => {
      if (!obj) return null;
      const pol = getPolicy(ruleId);
      if (pol) {
        obj.ruleStats = {
          precision: typeof pol.precision === 'number' ? pol.precision : null,
          n: typeof pol.n === 'number' ? pol.n : 0,
          lowEvidence: Boolean(pol.lowEvidence || (typeof pol.n === 'number' && pol.n < 5))
        };
      } else {
        obj.ruleStats = { precision: null, n: 0, lowEvidence: true };
      }
      if (frameLinks) obj.frameLinks = frameLinks;
      if (macEntry && !macEntry.unaligned) {
        obj.maculaRole = maculaRole;
        obj.maculaClauseId = macEntry.clause_id || '';
        obj.maculaClauseRule = macEntry.clause_rule || '';
      }
      return obj;
    };

    const derived = (ruleId, primaryId, altIds, rationale, textbookRef) => {
      const prim = SYNTAX_BY_ID[primaryId];
      if (!prim) return null;
      const alts = (altIds || []).map(id => SYNTAX_BY_ID[id]).filter(Boolean);
      const pol = getPolicy(ruleId);
      if (pol && pol.mode === 'off') return null;
      const demotedToGuess = pol && (pol.mode === 'guess' || pol.mode === 'options');
      return attachMeta({
        status: demotedToGuess ? 'guess' : 'derived',
        tier: demotedToGuess ? (pol.mode === 'options' ? 'options' : 'guess') : 'derived',
        mode: demotedToGuess && pol.mode === 'options' ? 'options' : 'single',
        ruleId,
        primary: demotedToGuess && pol.mode === 'options' ? null : prim,
        alts,
        options: [prim, ...alts],
        disputed: false,
        textbookRef: textbookRef || `${prim.gd}; Wallace ${prim.gg}; Porter Idioms ${prim.porter || ''}`.trim(),
        rationale,
        counterexamples: [],
        diagnosticQuestion: ''
      }, ruleId);
    };

    const single = (ruleId, primaryId, altIds, rationale, textbookRef, counterexamples = [], diagnosticQuestion = '') => {
      const prim = SYNTAX_BY_ID[primaryId];
      if (!prim) return null;
      const alts = (altIds || []).map(id => SYNTAX_BY_ID[id]).filter(Boolean);
      const pol = getPolicy(ruleId);
      if (pol && pol.mode === 'off') return null;
      if (pol && pol.mode === 'options') {
        return attachMeta({
          status: 'guess',
          tier: 'options',
          mode: 'options',
          ruleId,
          primary: null,
          alts: [prim, ...alts],
          options: [prim, ...alts],
          disputed: false,
          textbookRef: textbookRef || `${prim.gd}; Wallace ${prim.gg}; Porter Idioms ${prim.porter || ''}`.trim(),
          rationale,
          counterexamples,
          diagnosticQuestion
        }, ruleId);
      }
      return attachMeta({
        status: 'guess',
        tier: 'guess',
        mode: 'single',
        ruleId,
        primary: prim,
        alts,
        options: [prim, ...alts],
        disputed: false,
        textbookRef: textbookRef || `${prim.gd}; Wallace ${prim.gg}; Porter Idioms ${prim.porter || ''}`.trim(),
        rationale,
        counterexamples,
        diagnosticQuestion
      }, ruleId);
    };

    const optionsOnly = (ruleId, optionIds, rationale, textbookRef, diagnosticQuestion, counterexamples = []) => {
      const options = (optionIds || []).map(id => SYNTAX_BY_ID[id]).filter(Boolean);
      if (!options.length) return null;
      const pol = getPolicy(ruleId);
      if (pol && pol.mode === 'off') return null;
      return attachMeta({
        status: 'guess',
        tier: 'options',
        mode: 'options',
        ruleId,
        primary: null,
        alts: options,
        options,
        disputed: false,
        textbookRef,
        rationale,
        counterexamples,
        diagnosticQuestion
      }, ruleId);
    };

    // P7: MACULA Greek derived-tier rules (read directly from annotated clause roles, graded leniently)
    if (!opts.ignoreDerived && macEntry && !macEntry.unaligned && maculaRole && m.pos !== 'Article') {
      const isNominal = ['Noun', 'Pronoun', 'Adjective', 'Personal Pronoun', 'Relative Pronoun', 'Demonstrative Pronoun', 'Interrogative / Indefinite', 'Reflexive Pronoun', 'Reciprocal Pronoun'].includes(m.pos) || m.mood === 'Participle';
      if (isNominal) {
        if (m.caseVal === 'Nominative' && maculaRole === 's') {
          return derived('macula_nom_subject', 'nom_subject', ['nom_apposition'], 'MACULA Greek clause annotation assigns role=s (Subject) to this nominative.', 'Wallace GGBB pp. 38-40; GDNTG Ch. 2; MACULA Greek');
        }
        if (m.caseVal === 'Nominative' && maculaRole === 'p') {
          return derived('macula_nom_predicate', 'nom_predicate', ['nom_subject'], 'MACULA Greek clause annotation assigns role=p (Predicate) to this nominative.', 'Wallace GGBB pp. 40-48; GDNTG Ch. 2; MACULA Greek');
        }
        if (m.caseVal === 'Accusative' && maculaRole === 'o') {
          return derived('macula_acc_direct', 'acc_direct', ['acc_double', 'acc_subject_inf'], 'MACULA Greek clause annotation assigns role=o (Direct Object) to this accusative.', 'Wallace GGBB pp. 179-181; GDNTG Ch. 2; MACULA Greek');
        }
        if (m.caseVal === 'Accusative' && maculaRole === 'o2') {
          return derived('macula_acc_double', 'acc_double', ['acc_direct'], 'MACULA Greek clause annotation assigns role=o2 (Second Object / Double Accusative) to this accusative.', 'Wallace GGBB pp. 181-189; GDNTG Ch. 2; MACULA Greek');
        }
        if (m.caseVal === 'Dative' && maculaRole === 'io') {
          return derived('macula_dat_indirect', 'dat_indirect', ['dat_advantage'], 'MACULA Greek clause annotation assigns role=io (Indirect Object) to this dative.', 'Wallace GGBB pp. 140-144; GDNTG Ch. 4; MACULA Greek');
        }
      }
    }

    // -----------------------------------------------------------------------
    // 1. VERBS (Moods -> Participles -> Infinitives -> Indicative)
    // -----------------------------------------------------------------------
    if (m.pos === 'Verb') {
      // 1A. SUBJUNCTIVE (Mood Constructions — Phase 3 Priority 1)
      if (m.mood === 'Subjunctive') {
        // Scan backward in the current clause (and across a coordinating ἀλλά/καί inside a ἵνα clause)
        const clauseLeft = tokens.slice(bounds.start, idx);
        const verseLeft = tokens.slice(Math.max(0, idx - 12), idx);

        // Rule 1: οὐ μή Emphatic Negation MUST be tested BEFORE single μή!
        // Look for οὐ followed by μή (adjacent or separated by a postpositive) before this subjunctive
        let hasOuMe = false;
        for (let k = clauseLeft.length - 1; k >= 0; k--) {
          if (normLemma(clauseLeft[k]) === 'μή') {
            for (let j = k - 1; j >= Math.max(0, k - 2); j--) {
              const jl = normLemma(clauseLeft[j]);
              if (jl === 'οὐ' || jl === 'οὐδέ') { hasOuMe = true; break; }
              if (!POSTPOSITIVE_PARTICLES.has(jl)) break;
            }
          }
          if (hasOuMe) break;
        }
        if (hasOuMe) {
          return single(
            'subj_ou_me_emphatic',
            'subj_emph_neg',
            [],
            'Double negative οὐ μή with the subjunctive expresses emphatic negation ("by no means", "certainly not").',
            'Porter, Idioms Ch. 2 §2.2.4 & Ch. 19 §2.1; Wallace GGBB p. 468; GDNTG Ch. 6',
            ['Some grammarians note stylistic/LXX formulaic usage in sayings of Jesus (Porter Ch. 19 §2.1).']
          );
        }

        // P2.4: Check in-clause ἵνα/ὅπως first, then in-clause conditional/indefinite (Rule 3),
        // and only then scan past bounds.start for coordinated ἵνα/ὅπως without intervening subordinators.
        const hasHinaInClause = clauseLeft.some(t => ['ἵνα', 'ὅπως'].includes(normLemma(t)));
        if (hasHinaInClause) {
          return single(
            'subj_hina_clause',
            'subj_purpose',
            [],
            'Subjunctive governed by ἵνα/ὅπως in this clause, expressing purpose, result, or content (even when negated by μή).',
            'Porter, Idioms Ch. 14 §2.2; Wallace GGBB pp. 471-476; GDNTG Ch. 6 & Ch. 13',
            ['Distinguish purpose ("in order that"), result ("with the result that", e.g., John 9:2), and content ("that", e.g., Phil 2:2) from the main verb.']
          );
        }

        // Rule 3: 3rd-class condition / indefinite clause in current clause (runs BEFORE cross-clause ἵνα fallback!)
        const hasCondMarker = clauseLeft.some(t => ['ἐάν', 'ὅταν', 'ἄν', 'ἐπάν', 'ὁσάκις'].includes(normLemma(t))) ||
          (clauseLeft.some(t => normLemma(t) === 'εἰ') && m.mood === 'Subjunctive');
        if (hasCondMarker) {
          return single(
            'subj_cond_indef',
            'subj_cond',
            [],
            'Subjunctive governed by ἐάν, ἄν, or an indefinite/temporal marker (3rd-class condition or indefinite clause).',
            'Porter, Idioms Ch. 16 & Ch. 12 §2.3; Wallace GGBB pp. 476-479; GDNTG Ch. 6 & Ch. 13',
            ['Check whether the clause is a 3rd-class condition (ἐάν), indefinite temporal (ἕως ἄν / ὅταν), or indefinite relative (ὃς ἄν).']
          );
        }

        // Cross-clause ἵνα/ὅπως scan ONLY across coordinating καί/ἀλλά/μηδέ and NO intervening subordinator
        const SUBORDINATORS = new Set(['ἐάν', 'ὅταν', 'εἰ', 'ὅτι', 'ὅς', 'ἥ', 'ὅ', 'ὅς, ἥ', 'ὥστε', 'ἕως', 'ἐπεί', 'ἐπειδή', 'καθώς', 'μήποτε']);
        const COORDINATORS = new Set(['καί', 'ἀλλά', 'μηδέ', 'οὐδέ', 'τε']);
        let sawCoord = false;
        let hasCoordinatedHina = false;
        for (let i = idx - 1; i >= 0; i--) {
          if (hasHardPunctAfter(tokens[i])) break;
          const il = normLemma(tokens[i]);
          if (['ἵνα', 'ὅπως'].includes(il)) {
            if (sawCoord) hasCoordinatedHina = true;
            break;
          }
          if (SUBORDINATORS.has(il) || tokens[i].morph?.pos === 'Relative Pronoun') break;
          if (COORDINATORS.has(il)) sawCoord = true;
        }
        if (hasCoordinatedHina) {
          return single(
            'subj_hina_clause',
            'subj_purpose',
            [],
            'Subjunctive coordinated by καί/ἀλλά/μηδέ under a governing ἵνα/ὅπως clause.',
            'Porter, Idioms Ch. 14 §2.2; Wallace GGBB pp. 471-476; GDNTG Ch. 6 & Ch. 13',
            ['Distinguish purpose ("in order that"), result ("with the result that", e.g., John 9:2), and content ("that", e.g., Phil 2:2) from the main verb.']
          );
        }

        // Rule 4: Prohibitive Subjunctive (μή / μηδέ / μηκέτι + Aorist Subjunctive, 2nd or 3rd person, not governed by ἵνα/ἐάν/οὐ μή)
        const hasMe = clauseLeft.some(t => ['μή', 'μηδέ', 'μήτε', 'μηκέτι'].includes(normLemma(t)));
        if (hasMe && m.tense === 'Aorist' && (m.person === '2nd Person' || m.person === '3rd Person')) {
          return single(
            'subj_me_prohibition',
            'subj_prohib',
            ['subj_hort'],
            'Negated aorist subjunctive (with μή, not governed by ἵνα or οὐ μή) functioning as a prohibition ("do not...").',
            'Porter, Idioms Ch. 2 §2.2.2 & Ch. 13 §1.1.2; Wallace GGBB pp. 468-469; GDNTG Ch. 6',
            ['In questions (ending in ;), μή + subjunctive may be deliberative (e.g., Mark 12:14); in 3rd person some grammarians call it a negated hortatory/jussive.']
          );
        }

        // P2.5: Rule 5: 1st Person (Singular or Plural) Deliberative vs 1st Plural Hortatory
        // Scope question mark (;) strictly to the sentence containing idx (bounds.start .. first hard punct after idx)
        if (m.person === '1st Person' && (m.number === 'Plural' || m.number === 'Singular')) {
          let isQuestion = false;
          for (let k = bounds.start; k < tokens.length; k++) {
            const p = tokens[k].pmPost || '';
            if (p.includes(';')) {
              if (k >= idx) isQuestion = true;
              break;
            }
            if (k >= idx && hasHardPunctAfter(tokens[k])) break;
          }
          if (isQuestion) {
            return single(
              'subj_delib_question',
              'subj_delib',
              m.number === 'Plural' ? ['subj_hort'] : [],
              `1st-person ${m.number.toLowerCase()} subjunctive in an interrogative sentence (Deliberative Subjunctive: "should ${m.number === 'Plural' ? 'we' : 'I'}...?").`,
              'Porter, Idioms Ch. 2 §2.2.3; Wallace GGBB pp. 465-466; GDNTG Ch. 6',
              ['Moule notes the deliberative is essentially a hortatory turned into a question (Porter Ch. 2 §2.2.3).']
            );
          }
          if (m.number === 'Plural') {
            return single(
              'subj_hortatory_1p',
              'subj_hort',
              ['subj_delib'],
              'Independent 1st-person plural subjunctive expressing exhortation ("let us...").',
              'Porter, Idioms Ch. 2 §2.2.3 & Ch. 13 §1.2; Wallace GGBB pp. 464-465; GDNTG Ch. 6',
              ['Check for a question mark (;) that would signal a deliberative subjunctive instead.']
            );
          }
        }

        // Fallback for remaining subjunctives: options only
        return optionsOnly(
          'subj_ambiguous_options',
          ['subj_purpose', 'subj_cond', 'subj_delib', 'subj_prohib'],
          'Independent or dependent subjunctive whose governing conjunction is outside the immediate clause window.',
          'Porter, Idioms Ch. 2 §2.2; Wallace GGBB pp. 461-479; GDNTG Ch. 6',
          'Is this subjunctive governed by an earlier ἵνα/ἐάν in the sentence, asking a deliberative question, or issuing a prohibition?'
        );
      }

      // 1B. IMPERATIVE
      if (m.mood === 'Imperative') {
        const clauseLeft = tokens.slice(bounds.start, idx);
        const hasMe = clauseLeft.some(t => ['μή', 'μηδέ', 'μήτε', 'μηκέτι'].includes(normLemma(t)));
        if (hasMe) {
          return single(
            'imp_me_prohibition',
            'imp_prohib',
            ['imp_command'],
            'Imperative negated with μή (or μηδέ/μηκέτι): prohibition.',
            'Porter, Idioms Ch. 13 §1.1.2; Wallace GGBB pp. 487-489; GDNTG Ch. 6',
            ['Applies to present imperatives and 3rd-person aorist imperatives (e.g., Matt 6:3).']
          );
        }
        return single(
          'imp_direct_command',
          'imp_command',
          ['imp_entreaty', 'imp_permissive'],
          'Direct imperative expressing a command (or entreaty when addressed to a superior/God).',
          'Porter, Idioms Ch. 2 §2.1 & Ch. 13 §1.1; Wallace GGBB pp. 485-490; GDNTG Ch. 6',
          ['Check speaker-addressee status: commands directed to God in prayer are classified as Entreaty (e.g., Matt 6:11).']
        );
      }

      // 1C. OPTATIVE
      if (m.mood === 'Optative') {
        return single(
          'opt_voluntative_nt',
          'opt_voluntative',
          ['opt_potential'],
          'Optative mood in the NT predominantly expresses a wish, prayer, benediction, or formulaic denial (μὴ γένοιτο).',
          'Porter, Idioms Ch. 2 §2.3 & Ch. 13 §1.3; Wallace GGBB pp. 481-484; GDNTG Ch. 6',
          ['Check for ἄν or indirect questions (especially in Luke-Acts) that signal a Potential or Deliberative Optative.']
        );
      }

      // 1D. PARTICIPLE
      if (m.mood === 'Participle') {
        // Periphrastic: ONLY Present or Perfect participle + finite εἰμί in same clause (Campbell Ch. 10; Porter Glossary)
        const clauseToks = tokens.slice(bounds.start, bounds.end + 1);
        const hasFiniteEimi = clauseToks.some(t =>
          t.morph.pos === 'Verb' &&
          normLemma(t) === 'εἰμί' &&
          t.morph.mood !== 'Participle' &&
          t.morph.mood !== 'Infinitive'
        );
        if ((m.tense === 'Present' || m.tense === 'Perfect') && hasFiniteEimi && !hasPrecedingArticle(tokens, idx, m.caseVal)) {
          const eimiAdjacent = (prev && normLemma(prev) === 'εἰμί') || (next && normLemma(next) === 'εἰμί');
          if (eimiAdjacent) {
            return single(
              'ptc_periphrastic_adj',
              'ptc_periphrastic',
              ['ptc_attrib', 'ptc_temporal'],
              'Anarthrous present/perfect participle directly adjacent to a finite form of εἰμί, forming a periphrastic verbal construction.',
              'Campbell, Basics of Verbal Aspect Ch. 10; Porter, Idioms Glossary (Periphrastic); Wallace GGBB pp. 647-649',
              ['Periphrasis requires no intervening subject or modifier of the auxiliary (Porter Glossary).']
            );
          }
        }

        // Articular participle
        const isArticular = hasPrecedingArticle(tokens, idx, m.caseVal);
        if (isArticular) {
          const nearMatchingNoun =
            (prev && prev.morph.pos === 'Noun' && prev.morph.caseVal === m.caseVal && prev.morph.number === m.number) ||
            (prev2 && prev2.morph.pos === 'Noun' && prev2.morph.caseVal === m.caseVal && prev2.morph.number === m.number) ||
            (next && next.morph.pos === 'Noun' && next.morph.caseVal === m.caseVal && next.morph.number === m.number);
          if (nearMatchingNoun) {
            return optionsOnly(
              'ptc_articular_with_noun',
              ['ptc_attrib', 'ptc_subst'],
              'Articular participle near a case-matching noun: could be Attributive (modifying the noun) or Substantival (in apposition).',
              'Porter, Idioms Ch. 10 §1; Wallace GGBB pp. 617-621; GDNTG Ch. 10',
              'Does the participle directly restrict the adjacent noun ("the stone that is living") or stand independently in apposition ("the one who...")?'
            );
          }
          return single(
            'ptc_articular_subst',
            'ptc_subst',
            ['ptc_attrib'],
            'Articular participle with no adjacent matching head noun functions substantivally ("the one who...").',
            'Porter, Idioms Ch. 10 §1.2; Wallace GGBB pp. 619-621; GDNTG Ch. 10',
            ['Verify whether a matching head noun appears earlier in the clause (making it attributive, e.g., 1 Pet 1:7).']
          );
        }

        // Anarthrous Genitive Participle -> check for Genitive Absolute vs Adverbial
        if (m.caseVal === 'Genitive') {
          const hasGenSubject = clauseToks.some((t, localI) =>
            (bounds.start + localI) !== idx &&
            t.morph.caseVal === 'Genitive' &&
            ['Noun', 'Pronoun'].includes(t.morph.pos)
          );
          if (hasGenSubject && !findGoverningPrep(tokens, idx, 'Genitive')) {
            return optionsOnly(
              'ptc_gen_abs_options',
              ['ptc_gen_abs', 'ptc_temporal', 'ptc_attrib'],
              'Anarthrous genitive participle with another genitive substantive in the clause: candidate for Genitive Absolute.',
              'Porter, Idioms Ch. 10 §2; Runge Discourse Grammar Ch. 12; Wallace GGBB pp. 654-655',
              'Is the genitive substantive grammatically independent of the main clause (Genitive Absolute), or does the participle modify a genitive noun inside the main clause?'
            );
          }
        }

        // Anarthrous Adverbial / Adjectival Participle: form alone cannot decide specific adverbial nuance!
        const advOpts = m.tense === 'Aorist'
          ? ['ptc_temporal', 'ptc_attendant', 'ptc_means', 'ptc_cause', 'ptc_manner']
          : ['ptc_temporal', 'ptc_manner', 'ptc_means', 'ptc_cause', 'ptc_attrib'];
        return optionsOnly(
          'ptc_anarthrous_options',
          advOpts,
          'Anarthrous participle: morphology marks it as dependent/circumstantial, but the exact logical relation depends on context.',
          'Porter, Idioms Ch. 10 §5; Runge Discourse Grammar Ch. 12; Wallace GGBB pp. 622-645',
          'How does this participle relate to the main verb: time ("when/after"), means ("by"), cause ("because"), manner, attendant circumstance, or modifying an anarthrous noun?'
        );
      }

      // 1E. INFINITIVE
      if (m.mood === 'Infinitive') {
        const prevL = normLemma(prev);
        const prev2L = normLemma(prev2);
        const clauseLeft = tokens.slice(bounds.start, idx);

        if (clauseLeft.some(t => normLemma(t) === 'ὥστε')) {
          return optionsOnly(
            'inf_hoste_options',
            ['inf_result', 'inf_purpose'],
            'Infinitive governed by ὥστε typically expresses result, though purpose is also attested in Hellenistic Greek.',
            'Porter, Idioms Ch. 11 §2 & Ch. 14 §2; Wallace GGBB pp. 592-594; GDNTG Ch. 11',
            'Does the context emphasize an actual/natural outcome (Result) or an intended goal that may not have occurred (Purpose, cf. Luke 4:29)?'
          );
        }
        if (prevL === 'ὁ' && prev.morph.caseVal === 'Accusative' && (prev2L === 'εἰς' || prev2L === 'πρός')) {
          return optionsOnly(
            'inf_eis_pros_to',
            ['inf_purpose', 'inf_result'],
            'Articular infinitive with εἰς τό / πρὸς τό expresses purpose or result.',
            'Porter, Idioms Ch. 11 §2; Wallace GGBB pp. 590-594; GDNTG Ch. 11',
            'Does the main verb express intentionality (Purpose) or consequence (Result)?'
          );
        }
        if (prevL === 'ὁ' && prev.morph.caseVal === 'Accusative' && prev2L === 'διά') {
          return single(
            'inf_dia_to_cause',
            'inf_cause',
            [],
            'Articular infinitive with διὰ τό expresses cause ("because...").',
            'Porter, Idioms Ch. 11 §2; Wallace GGBB pp. 596-597; GDNTG Ch. 11',
            []
          );
        }
        if ((prevL === 'ὁ' && ((prev2L === 'ἐν' && prev.morph.caseVal === 'Dative') || (prev2L === 'μετά' && prev.morph.caseVal === 'Accusative') || (prev2L === 'πρό' && prev.morph.caseVal === 'Genitive'))) || prevL === 'πρίν') {
          return single(
            'inf_temporal_prep',
            'inf_temporal',
            [],
            'Temporal articular infinitive (ἐν τῷ, μετὰ τό, πρὸ τοῦ) or πρίν + infinitive.',
            'Porter, Idioms Ch. 11 §2; Wallace GGBB pp. 594-596; GDNTG Ch. 11',
            []
          );
        }
        if (prev && prev.morph.pos === 'Article' && prev.morph.caseVal === 'Genitive') {
          return optionsOnly(
            'inf_gen_articular',
            ['inf_purpose', 'inf_epexegetical', 'inf_subst_obj', 'inf_result'],
            'Genitive articular infinitive (τοῦ + infinitive) has several common functions in NT Greek (especially Luke-Acts and Paul).',
            'Porter, Idioms Ch. 11 §1-2 (cf. Luke 1:9); Wallace GGBB pp. 590-609; GDNTG Ch. 11',
            'Does τοῦ + infinitive express purpose ("in order to"), explain a preceding noun/verb (epexegetical), or serve as the object/complement of the main verb?'
          );
        }
        if (prev && prev.morph.pos === 'Article' && prev.morph.caseVal === 'Accusative') {
          return optionsOnly(
            'inf_acc_articular',
            ['inf_subst_obj', 'inf_subst_subj', 'inf_epexegetical'],
            'Articular accusative infinitive (τό + infinitive) functions substantivally.',
            'Porter, Idioms Ch. 11 §1; Wallace GGBB pp. 600-605; GDNTG Ch. 11',
            'Is this articular infinitive the direct object of a transitive verb (e.g., Phil 2:6), subject of an infinitive, or appositional?'
          );
        }
        const nearImpersonal = clauseLeft.some(t => t.morph.pos === 'Verb' && IMPERSONAL_INF_VERBS.has(normLemma(t)));
        if (nearImpersonal) {
          return optionsOnly(
            'inf_impersonal_subj',
            ['inf_subst_subj', 'inf_complementary'],
            'Infinitive paired with an impersonal verb (δεῖ, ἔξεστιν, συμφέρει, etc.): functions as subject or complement.',
            'Porter, Idioms Ch. 11 §1.1; Wallace GGBB pp. 600-602; GDNTG Ch. 11',
            'Does the infinitive supply the grammatical subject ("to X is necessary") or complete the auxiliary verb?'
          );
        }
        const nearHelper = clauseLeft.some(t => t.morph.pos === 'Verb' && HELPER_INF_VERBS.has(normLemma(t)));
        if (nearHelper) {
          return single(
            'inf_helper_complementary',
            'inf_complementary',
            ['inf_subst_obj'],
            'Infinitive completing the verbal idea of a helper/catenative verb (e.g., δύναμαι, θέλω, ἄρχομαι, μέλλω).',
            'Porter, Idioms Ch. 11 §1.2; Wallace GGBB pp. 598-599; GDNTG Ch. 11',
            ['Check whether the infinitive is a direct object rather than a complementary infinitive.']
          );
        }
        return optionsOnly(
          'inf_bare_options',
          ['inf_purpose', 'inf_complementary', 'inf_subst_obj', 'inf_epexegetical'],
          'Bare anarthrous infinitive: determine its role from the governing verb or noun.',
          'Porter, Idioms Ch. 11; Wallace GGBB pp. 587-611; GDNTG Ch. 11',
          'Does this infinitive express purpose ("to..."), complete a helper verb, act as direct object/indirect speech, or explain a noun/adjective (epexegetical)?'
        );
      }

      // 1F. INDICATIVE TENSES (Options-only for sub-categories with >1 common usage; single only for unique Perfect/Pluperfect)
      if (m.mood === 'Indicative') {
        if (m.tense === 'Perfect') {
          return single(
            'ind_perfect_stative',
            'ind_perf_int',
            [],
            'Perfect indicative (stative aspect): highlights an enduring state resulting from a completed action.',
            'Porter, Idioms Ch. 1 §2.4; Wallace GGBB pp. 573-578; GDNTG Ch. 9',
            ['Consider whether lexical meaning favors intensive/stative vs consummative emphasis.']
          );
        }
        if (m.tense === 'Pluperfect') {
          return single(
            'ind_pluperfect_stative',
            'ind_plup_int',
            [],
            'Pluperfect indicative: past state resulting from an earlier completed action.',
            'Porter, Idioms Ch. 1 §2.4; Wallace GGBB pp. 583-586; GDNTG Ch. 9',
            []
          );
        }
        if (m.tense === 'Present') {
          return optionsOnly(
            'ind_present_options',
            ['ind_pres_prog', 'ind_pres_iter', 'ind_pres_hist'],
            'Present indicative (imperfective aspect): morphology alone cannot distinguish Progressive, Customary/Gnomic, and Historical uses.',
            'Porter, Idioms Ch. 1 §2.2; Wallace GGBB pp. 518-532; GDNTG Ch. 8',
            'Is this action unfolding right now (Progressive), a general/habitual truth (Customary/Gnomic), or a vivid past narrative event (Historical)?'
          );
        }
        if (m.tense === 'Imperfect') {
          return optionsOnly(
            'ind_imperfect_options',
            ['ind_impf_prog', 'ind_impf_incept'],
            'Imperfect indicative (past imperfective aspect): check context for Progressive/Descriptive vs Inceptive/Iterative nuance.',
            'Porter, Idioms Ch. 1 §2.3; Wallace GGBB pp. 540-553; GDNTG Ch. 8',
            'Does the imperfect depict an ongoing background state (Progressive/Descriptive) or the start/repetition of a past action (Inceptive/Iterative)?'
          );
        }
        if (m.tense === 'Aorist') {
          return optionsOnly(
            'ind_aorist_options',
            ['ind_aor_const', 'ind_aor_ingr', 'ind_aor_cons', 'ind_aor_epist'],
            'Aorist indicative (perfective aspect): views the action as a complete whole; sub-categories depend on lexical aspect and context.',
            'Porter, Idioms Ch. 1 §2.1; Wallace GGBB pp. 557-563; GDNTG Ch. 9',
            'Does the context view the whole event simply (Constative), stress entering a state (Ingressive), or highlight completion (Consummative)?'
          );
        }
        if (m.tense === 'Future') {
          return optionsOnly(
            'ind_future_options',
            ['ind_fut_pred', 'ind_fut_imp'],
            'Future indicative: usually predictive, but imperatival in commands and OT legal citations.',
            'Porter, Idioms Ch. 1 §2.5 & Ch. 19 §2.3; Wallace GGBB pp. 568-571; GDNTG Ch. 8',
            'Is the speaker predicting a future event (Predictive) or issuing a command/prohibition (Imperatival, esp. with οὐ in OT quotes)?'
          );
        }
      }
      return null;
    }

    // -----------------------------------------------------------------------
    // 2. ARTICLE
    // -----------------------------------------------------------------------
    if (m.pos === 'Article') {
      // Check if article substantivizes a following participle, infinitive, adjective (without noun), prepositional phrase, or indeclinable (e.g., ὁ Ἀμήν in Rev 3:14)
      const next1 = next;
      const next2 = idx + 2 < tokens.length ? tokens[idx + 2] : null;
      const skipNeg = next1 && ['μή', 'οὐ', 'νῦν', 'γάρ', 'δέ'].includes(normLemma(next1)) ? next2 : next1;
      if (skipNeg && (
        skipNeg.morph.mood === 'Infinitive' ||
        skipNeg.morph.pos === 'Preposition' ||
        skipNeg.morph.pos === 'Adverb' ||
        AFFIRMATION_LEMMAS.has(normLemma(skipNeg)) ||
        (skipNeg.morph.mood === 'Participle' && !(next2 && next2.morph.pos === 'Noun' && next2.morph.caseVal === m.caseVal)) ||
        (skipNeg.morph.pos === 'Adjective' && !(next2 && next2.morph.pos === 'Noun' && next2.morph.caseVal === m.caseVal))
      )) {
        return optionsOnly(
          'art_substantiver_check',
          ['art_substantiver', 'art_individual'],
          'Article preceding a participle, infinitive, adjective, adverb, or prepositional phrase often nominalizes it.',
          'Porter, Idioms Ch. 5 §2.1-2.4; Wallace GGBB pp. 231-238; GDNTG Ch. 5',
          'Does this article turn the following word/phrase into a noun ("the one who...", "to be"), or is there an expressed head noun later in the phrase?'
        );
      }
      return optionsOnly(
        'art_discourse_options',
        ['art_individual', 'art_anaphoric', 'art_par_excellence', 'art_generic', 'art_possessive'],
        'The Greek article specifies/particularizes a substantive, but distinguishing Anaphoric, Individualizing, Par Excellence, and Generic uses requires discourse context.',
        'Porter, Idioms Ch. 5 §1.1; Wallace GGBB pp. 216-228; GDNTG Ch. 5',
        'Has this noun been mentioned earlier (Anaphoric), is it a unique/preeminent figure (Monadic/Par Excellence), a whole class (Generic), or a specific individual?'
      );
    }

    // -----------------------------------------------------------------------
    // 3. ADJECTIVES (Fixes Known Problem #4: John 3:16 ζωὴν αἰώνιον)
    // -----------------------------------------------------------------------
    if (m.pos === 'Adjective') {
      if (m.degree === 'Comparative' || m.degree === 'Superlative') {
        return single(
          'adj_degree_comp',
          'adj_comparative',
          ['adj_attributive', 'adj_predicate'],
          `Morphologically marked ${m.degree.toLowerCase()} adjective.`,
          'Porter, Idioms Ch. 6 §2; Wallace GGBB pp. 298-303; GDNTG Ch. 5',
          ['Check whether it functions attributively, predicatively, or substantivally in the clause.']
        );
      }

      const prevNoun = prev && prev.morph.pos === 'Noun' && prev.morph.caseVal === m.caseVal && prev.morph.number === m.number ? prev : null;
      const nextNoun = next && next.morph.pos === 'Noun' && next.morph.caseVal === m.caseVal && next.morph.number === m.number ? next : null;
      // Also check chained anarthrous adjectives after a noun (e.g., 1 Pet 2:6 λίθον ἀκρογωνιαῖον ἐκλεκτὸν ἔντιμον)
      const prevAdjChain = prev && prev.morph.pos === 'Adjective' && prev.morph.caseVal === m.caseVal && prev.morph.number === m.number;
      const hasAdjArt = prev && prev.morph.pos === 'Article' && prev.morph.caseVal === m.caseVal && prev.morph.number === m.number;

      // Case A: Adjective has its own immediately preceding article AND modifies an adjacent noun (Position 1 or 2 or 3)
      if (hasAdjArt && (nextNoun || (prev2 && prev2.morph.pos === 'Noun' && prev2.morph.caseVal === m.caseVal))) {
        return single(
          'adj_articular_attributive',
          'adj_attributive',
          [],
          'Adjective directly preceded by a matching article with an adjacent head noun (Attributive Position 1, 2, or 3).',
          'Porter, Idioms Ch. 6 §1.1; Wallace GGBB pp. 305-306; GDNTG Ch. 5',
          []
        );
      }

      // Case A2: Coordinated attributive adjective (e.g., ὁ μάρτυς ὁ πιστὸς καὶ ἀληθινός, Rev 3:14)
      if (!hasAdjArt && prev && ['καί', 'ἤ'].includes(normLemma(prev)) && prev2 && prev2.morph.pos === 'Adjective' &&
          prev2.morph.caseVal === m.caseVal && prev2.morph.number === m.number && (!m.gender || !prev2.morph.gender || prev2.morph.gender === m.gender) &&
          hasPrecedingArticle(tokens, idx - 2, m.caseVal)) {
        return single(
          'adj_coord_attributive',
          'adj_attributive',
          [],
          'Adjective coordinated by καί/ἤ with an immediately preceding articular attributive adjective.',
          'Porter, Idioms Ch. 6 §1.1; Wallace GGBB pp. 305-306; GDNTG Ch. 5',
          []
        );
      }

      // Case B: Adjacent noun has an article AND agrees in case/number/gender, adjective does NOT -> Predicate Position
      const nextArtMatches = next && next.morph.pos === 'Article' && next.morph.caseVal === m.caseVal &&
        (!m.number || !next.morph.number || next.morph.number === m.number) &&
        (!m.gender || !next.morph.gender || next.morph.gender === m.gender) &&
        idx + 2 < tokens.length && tokens[idx + 2].morph.pos === 'Noun' && tokens[idx + 2].morph.caseVal === m.caseVal &&
        (!m.gender || !tokens[idx + 2].morph.gender || tokens[idx + 2].morph.gender === m.gender);

      const nounHasArt =
        (prevNoun && (!m.gender || !prev.morph.gender || prev.morph.gender === m.gender) && hasPrecedingArticle(tokens, idx - 1, m.caseVal)) ||
        (nextNoun && (!m.gender || !next.morph.gender || next.morph.gender === m.gender) && hasPrecedingArticle(tokens, idx + 1, m.caseVal)) ||
        nextArtMatches;

      if (((prevNoun && (!m.gender || !prev.morph.gender || prev.morph.gender === m.gender)) ||
           (nextNoun && (!m.gender || !next.morph.gender || next.morph.gender === m.gender)) ||
           nextArtMatches) && nounHasArt && !hasAdjArt) {
        if (['πᾶς', 'ὅλος'].includes(lemma)) {
          return optionsOnly(
            'adj_pas_holos_options',
            ['adj_predicate', 'adj_attributive'],
            'πᾶς and ὅλος regularly stand in predicate position even with an attributive/collective sense ("all the...", "the whole...").',
            'Porter, Idioms Ch. 6 §1.2; Wallace GGBB pp. 307-308; GDNTG Ch. 5',
            'Does πᾶς/ὅλος mean "the whole/all" (predicate position) or "every"?'
          );
        }
        return single(
          'adj_predicate_pos',
          'adj_predicate',
          ['adj_attributive'],
          'Anarthrous adjective paired with an articular noun (Predicate Position).',
          'Porter, Idioms Ch. 6 §1.2; Wallace GGBB pp. 306-308; GDNTG Ch. 5',
          ['Watch for πᾶς/ὅλος and occasional anarthrous modifiers in non-nominative phrases.']
        );
      }

      // Case C: BOTH noun and adjective are anarthrous (Position 4, e.g., John 3:16 ζωὴν αἰώνιον) -> AMBIGUOUS without clause data!
      if (prevNoun || nextNoun || prevAdjChain) {
        return optionsOnly(
          'adj_anarthrous_pair',
          ['adj_attributive', 'adj_predicate'],
          'Both the noun and adjective are anarthrous (Position 4): Greek form alone cannot decide between Attributive and Predicate without clause structure.',
          'Porter, Idioms Ch. 6 §1.1-1.2; Wallace GGBB pp. 306-307; GDNTG Ch. 5',
          'Does the adjective directly qualify the noun inside a single phrase (Attributive, e.g., "eternal life"), or assert a quality about it via a stated/implied linking verb (Predicate)?'
        );
      }

      // Case D: No matching adjacent noun -> Substantival or Predicate (if equative verb in clause)
      const clauseToks = tokens.slice(bounds.start, bounds.end + 1);
      const hasEq = clauseToks.some(t => t.morph.pos === 'Verb' && EQUATIVE_LEMMAS.has(normLemma(t)));
      if (hasEq && m.caseVal === 'Nominative' && !hasAdjArt) {
        return optionsOnly(
          'adj_nom_equative',
          ['adj_predicate', 'adj_substantival'],
          'Anarthrous nominative adjective in a clause with an equative verb: likely Predicate Adjective, or Substantival if standing as subject.',
          'Porter, Idioms Ch. 6 §1.2; Wallace GGBB pp. 306-308; GDNTG Ch. 5',
          'Is this adjective predicated of an expressed/implied subject (Predicate, e.g., "became obedient"), or functioning as a noun itself (Substantival)?'
        );
      }
      if (hasAdjArt) {
        return single(
          'adj_articular_subst',
          'adj_substantival',
          ['adj_attributive'],
          'Articular adjective with no adjacent matching noun functions substantivally.',
          'Porter, Idioms Ch. 6 §1.3; Wallace GGBB pp. 294-296; GDNTG Ch. 5',
          ['Check if a head noun appears earlier or later in the clause.']
        );
      }
      return optionsOnly(
        'adj_standalone_options',
        ['adj_substantival', 'adj_predicate', 'adj_adverbial'],
        'Anarthrous adjective without an adjacent matching noun: check Substantival, Predicate, or Adverbial function.',
        'Porter, Idioms Ch. 6 §1.2-1.4; Wallace GGBB pp. 294-297; GDNTG Ch. 5',
        'Does it stand for a noun ("all things", "the dead"), predicate a quality in a verbless/equative clause, or modify the verb adverbially?'
      );
    }

    // -----------------------------------------------------------------------
    // 4. PRONOUNS
    // -----------------------------------------------------------------------
    if (m.pos === 'Pronoun') {
      if (m.subType === 'Relative') {
        return single('pro_rel_rule', 'pro_relative', [], 'Relative pronoun introducing a dependent relative clause.', 'Porter, Idioms Ch. 8 §2.4 & Ch. 15; Wallace GGBB pp. 335-343; GDNTG Ch. 12');
      }
      if (m.subType === 'Demonstrative') {
        return single('pro_dem_rule', 'pro_demonstrative', [], 'Demonstrative pronoun/adjective marking near (οὗτος) or far (ἐκεῖνος) discourse reference.', 'Porter, Idioms Ch. 8 §2.3; Wallace GGBB pp. 325-335; GDNTG Ch. 12');
      }
      if (m.subType === 'Reflexive' || m.subType === 'Reciprocal') {
        return single('pro_refl_rule', 'pro_reflexive', [], 'Reflexive or reciprocal pronoun referring back to the clause subject or mutual action.', 'Porter, Idioms Ch. 8 §2.5-2.6; Wallace GGBB pp. 350-352; GDNTG Ch. 12');
      }
      if (m.subType === 'Interrogative' || m.subType === 'Indefinite') {
        return single('pro_interr_indef_rule', 'pro_interrogative', [], 'Interrogative (τίς) or indefinite (τις) pronoun.', 'Porter, Idioms Ch. 8 §2.7-2.8; Wallace GGBB pp. 343-348; GDNTG Ch. 12');
      }
      if (lemma === 'αὐτός' && prev && prev.morph.pos === 'Article' && prev.morph.caseVal === m.caseVal) {
        return single('pro_autos_identical', 'pro_identical', ['pro_intensive'], 'Articular αὐτός in attributive position ("the same").', 'Porter, Idioms Ch. 8 §2.2; Wallace GGBB p. 350; GDNTG Ch. 12');
      }
      if (m.subType === 'Personal' || m.subType === 'Possessive') {
        return single(
          'pro_personal_rule',
          'pro_personal',
          ['pro_intensive'],
          'Personal pronoun (also evaluate its case function in the clause).',
          'Porter, Idioms Ch. 8 §2.1; Wallace GGBB pp. 320-324; GDNTG Ch. 12',
          ['Nominative αὐτός may be intensive ("he himself") rather than merely personal.']
        );
      }
      return null;
    }

    // -----------------------------------------------------------------------
    // 5. PREPOSITIONS
    // -----------------------------------------------------------------------
    if (m.pos === 'Preposition') {
      // Determine governed case from next nominal/article/pronoun
      let govCase = '';
      for (let i = idx + 1; i <= Math.min(tokens.length - 1, idx + 3); i++) {
        if (tokens[i].morph.caseVal && tokens[i].morph.caseVal !== '-') {
          govCase = tokens[i].morph.caseVal;
          break;
        }
      }
      if (lemma === 'κατά' && govCase === 'Accusative') {
        return single('prep_kata_acc', 'prep_standard', ['prep_spatial'], 'κατά + accusative standardly expresses accordance/standard ("according to").', 'Porter, Idioms Ch. 9 §4.10; Wallace GGBB p. 377; GDNTG Ch. 12', ['Occasionally spatial ("along/throughout") or distributive.']);
      }
      if (lemma === 'διά' && govCase === 'Accusative') {
        return single('prep_dia_acc', 'prep_causal', [], 'διά + accusative expresses cause/reason ("because of", "on account of").', 'Porter, Idioms Ch. 9 §4.5; Wallace GGBB pp. 368-369; GDNTG Ch. 12');
      }
      if (lemma === 'διά' && govCase === 'Genitive') {
        return single('prep_dia_gen', 'prep_means', ['prep_spatial'], 'διά + genitive expresses intermediate agency or means ("through").', 'Porter, Idioms Ch. 9 §4.5.3; Wallace GGBB pp. 368-369; GDNTG Ch. 12', ['Occasionally spatial ("through a region") or temporal.']);
      }
      if (lemma === 'ὑπό' && govCase === 'Genitive') {
        return single('prep_hypo_gen', 'prep_means', [], 'ὑπό + genitive expresses primary/personal agency ("by").', 'Porter, Idioms Ch. 9 §4.18.2; Wallace GGBB pp. 383-384; GDNTG Ch. 12');
      }
      if (lemma === 'ὑπέρ' && govCase === 'Genitive') {
        return single('prep_hyper_gen', 'prep_advantage', [], 'ὑπέρ + genitive expresses representation or benefit ("on behalf of", "for").', 'Porter, Idioms Ch. 9 §4.17; Wallace GGBB pp. 383-389; GDNTG Ch. 12');
      }
      if (lemma === 'ἐν') {
        return optionsOnly(
          'prep_en_options',
          ['prep_spatial', 'prep_means', 'prep_temporal'],
          'ἐν + dative is polysemous in NT Greek: location/sphere, instrumental means, and temporal frame all depend on context.',
          'Porter, Idioms Ch. 9 §4.8.5; Wallace GGBB pp. 372-375; GDNTG Ch. 12',
          'Does ἐν locate the action in a place/sphere ("in"), mark the instrument ("by/with"), or set a time frame ("during/in")?'
        );
      }
      if (lemma === 'εἰς') {
        return optionsOnly(
          'prep_eis_options',
          ['prep_purpose', 'prep_spatial', 'prep_temporal'],
          'εἰς + accusative marks spatial direction ("into") as well as metaphorical goal/purpose/result ("for", "unto").',
          'Porter, Idioms Ch. 9 §4.6; Wallace GGBB pp. 369-371; GDNTG Ch. 12',
          'Does εἰς denote physical movement into a space (Spatial) or an intended goal/result (Purpose)?'
        );
      }
      return optionsOnly(
        'prep_general_options',
        ['prep_spatial', 'prep_temporal', 'prep_means', 'prep_causal', 'prep_purpose'],
        'Prepositional nuance depends on both the governed case and lexical context.',
        'Porter, Idioms Ch. 9; Wallace GGBB pp. 355-389; GDNTG Ch. 12',
        'Does this preposition express location/direction, time, agency/means, cause, or goal in this clause?'
      );
    }

    // -----------------------------------------------------------------------
    // 6. CONJUNCTIONS, ADVERBS, PARTICLES & AFFIRMATIONS (Fixes Known Problem #5: ἀμήν)
    // -----------------------------------------------------------------------
    if (AFFIRMATION_LEMMAS.has(lemma)) {
      // Counterexample check: Rev 3:14 ὁ Ἀμήν (substantival title with article!)
      if (prev && prev.morph.pos === 'Article') {
        return optionsOnly(
          'prt_amen_substantival',
          ['nom_subject', 'nom_appellative'],
          'Articular ἀμήν functions substantivally (e.g., as a Christological title/subject in Rev 3:14, Porter Idioms Ch. 12 §2.2).',
          'Porter, Idioms Ch. 12 §2.2; Wallace GGBB pp. 49-50',
          'Is this articular Ἀμήν serving as the grammatical Subject of the clause or as a Title/Appellation?'
        );
      }
      return single(
        'prt_affirmation_rule',
        'prt_affirmation',
        [],
        'Emphatic particle of solemn affirmation or corroboration ("truly", "amen", "yes").',
        'Porter, Idioms Ch. 12 §2.2 & §2.22; Wallace GGBB Part III; GDNTG Ch. 12',
        ['When preceded by an article (Rev 3:14 ὁ Ἀμήν), it is used substantivally as a title.']
      );
    }

    if (['Conjunction', 'Adverb', 'Particle', 'Interjection'].includes(m.pos)) {
      if (lemma === 'καί' || lemma === 'τε') {
        return single(
          'conj_kai_connective',
          'conj_connective',
          ['conj_epexegetical'],
          'Coordinate conjunction joining words, phrases, or clauses (check context for ascensive "even/also" or epexegetical "namely").',
          'Porter, Idioms Ch. 12 §2.17; Runge Discourse Grammar p. 272; GDNTG Ch. 12',
          ['Adverbial/ascensive καί ("also/even") occurs frequently before pronouns or emphasized constituents.']
        );
      }
      if (lemma === 'ἀλλά' || lemma === 'δέ') {
        return single('conj_adversative_rule', 'conj_adversative', ['conj_connective'], 'Marks contrast (ἀλλά) or developmental progression (δέ).', 'Porter, Idioms Ch. 12 §2.1, §2.7; GDNTG Ch. 12');
      }
      if (lemma === 'γάρ' || lemma === 'διότι') {
        return single('conj_causal_rule', 'conj_causal', [], 'Explanatory or causal conjunction giving the ground/reason ("for", "because").', 'Porter, Idioms Ch. 12 §2.5; GDNTG Ch. 12');
      }
      if (lemma === 'οὖν' || lemma === 'διό' || lemma === 'ἄρα') {
        return single('conj_inferential_rule', 'conj_inferential', [], 'Inferential conjunction drawing a logical conclusion or resuming the argument ("therefore").', 'Porter, Idioms Ch. 12 §2.26; Runge p. 31; GDNTG Ch. 12');
      }
      if (lemma === 'ἵνα' || lemma === 'ὅπως') {
        return single('conj_hina_rule', 'conj_purpose', [], 'Subordinating conjunction introducing a purpose, result, or content clause.', 'Porter, Idioms Ch. 14 §2.2; GDNTG Ch. 12 & Ch. 13');
      }
      if (lemma === 'εἰ' || lemma === 'ἐάν') {
        return single('conj_cond_rule', 'conj_conditional', [], 'Conditional conjunction introducing the protasis of a conditional sentence.', 'Porter, Idioms Ch. 16; GDNTG Ch. 13');
      }
      if (lemma === 'ὅτι') {
        return optionsOnly(
          'conj_hoti_options',
          ['conj_content', 'conj_causal'],
          'ὅτι commonly introduces either content/indirect speech ("that") or cause ("because").',
          'Porter, Idioms Ch. 14 §3 & Ch. 17; GDNTG Ch. 12-13',
          'Does ὅτι follow a verb of speaking/knowing/perceiving (Content: "that") or give the reason for the preceding claim (Causal: "because")?'
        );
      }
      if (m.pos === 'Particle' || m.subType === 'Negative' || ['οὐ', 'μή', 'ἄν'].includes(lemma)) {
        // Pure negative/contingency particles have no dedicated bucket in the syntax taxonomy -> No suggestion
        return null;
      }
      if (m.pos === 'Adverb') {
        return single('adv_modifier_rule', 'adv_modifier', [], 'Adverbial modifier qualifying a verb, adjective, or clause.', 'Porter, Idioms Ch. 7 §1; Wallace GGBB p. 293; GDNTG Ch. 12');
      }
      if (m.pos === 'Conjunction' && ['ἤ', 'οὐδέ', 'μηδέ'].includes(lemma)) {
        return single('conj_coord_alt_rule', 'conj_connective', [], 'Coordinating disjunctive/negative conjunction linking parallel elements.', 'Porter, Idioms Ch. 12; GDNTG Ch. 12');
      }
      // Other unhandled particles/interjections -> No suggestion
      return null;
    }

    // -----------------------------------------------------------------------
    // 7. NOUNS (by Case)
    // -----------------------------------------------------------------------
    if (m.pos === 'Noun') {
      // 7A. NOMINATIVE (Fixes Known Problem #3: 1 John 4:8 ὁ Θεὸς ἀγάπη ἐστίν)
      if (m.caseVal === 'Nominative') {
        // Optional Phase 4 MACULA override if clause role is available
        if (maculaRole === 'p') {
          return single('nom_macula_pred', 'nom_predicate', ['nom_subject'], 'MACULA syntax tree marks this nominative as the clause Predicate.', 'Porter, Idioms Ch. 4 §2.1.2 & Ch. 5 §2.5; Wallace GGBB pp. 40-48');
        }
        if (maculaRole === 's') {
          return single('nom_macula_subj', 'nom_subject', [], 'MACULA syntax tree marks this nominative as the clause Subject.', 'Porter, Idioms Ch. 4 §2.1.1; Wallace GGBB pp. 38-40');
        }

        // First check equative verb in the current clause!
        const eqResult = classifyEquativeNominative(tokens, idx, bounds);
        if (eqResult) {
          if (eqResult.role === 'nom_subject' || eqResult.role === 'nom_predicate') {
            return single(
              eqResult.role === 'nom_predicate' ? 'nom_equative_predicate' : 'nom_equative_subject',
              eqResult.role,
              [eqResult.role === 'nom_predicate' ? 'nom_subject' : 'nom_predicate'],
              eqResult.rationale,
              'Porter, Idioms Ch. 4 §2.1.2 & Ch. 5 §2.5 (McGaughy); Wallace GGBB pp. 40-48; GDNTG Ch. 2',
              ['When both nominatives are equally definite/indefinite, context and word order must decide.']
            );
          }
          return optionsOnly(
            'nom_equative_ambiguous',
            [eqResult.first, eqResult.second],
            `Both nominatives in this equative clause (${eqResult.eqWord}) have equal grammatical marking.`,
            'Porter, Idioms Ch. 5 §2.5; Wallace GGBB pp. 42-46; GDNTG Ch. 2',
            'Which nominative is the known topic being talked about (Subject) and which asserts identity or quality about it (Predicate Nominative)?'
          );
        }

        // Check if there is NO finite verb in the entire clause (verbless nominal clause / epistolary prescript)
        const clauseToks = tokens.slice(bounds.start, bounds.end + 1);
        const hasFiniteVerb = clauseToks.some(t => t.morph.pos === 'Verb' && ['Indicative', 'Subjunctive', 'Imperative', 'Optative'].includes(t.morph.mood));

        // Adjacent nominative noun (without equative verb, agreeing in gender & number) -> Simple Apposition
        if (prev && prev.morph.pos === 'Noun' && prev.morph.caseVal === 'Nominative' &&
            prev.morph.gender === m.gender && prev.morph.number === m.number && !hasAnyPunctAfter(prev)) {
          return single(
            'nom_adjacent_apposition',
            'nom_apposition',
            ['nom_subject'],
            'Directly follows another nominative noun with no equative verb between them: Simple Apposition.',
            'Wallace GGBB pp. 48-49; GDNTG Ch. 2 (Apposition); Porter, Idioms Ch. 4 §2.1',
            ['Verify that there is no implied linking verb (verbless clause) turning the second noun into a predicate nominative.']
          );
        }

        if (!hasFiniteVerb) {
          return optionsOnly(
            'nom_verbless_clause',
            ['nom_subject', 'nom_predicate', 'nom_absolute'],
            'Nominative in a verbless clause (no finite verb in this clause window).',
            'Porter, Idioms Ch. 4 §2.1.4; Wallace GGBB pp. 50-51; GDNTG Ch. 2',
            'Is this a salutation/heading (Nominative Absolute), the subject of an implied "is", or its predicate nominative?'
          );
        }

        return single(
          'nom_clause_subject',
          'nom_subject',
          ['nom_predicate', 'nom_apposition'],
          'Nominative noun in a finite-verb clause functioning as grammatical Subject.',
          'Porter, Idioms Ch. 4 §2.1.1; Wallace GGBB pp. 38-40; GDNTG Ch. 2',
          ['Check if the verb is an equative/passive calling verb (e.g., καλέω, εὑρίσκω) taking a predicate nominative.']
        );
      }

      // 7B. VOCATIVE
      if (m.caseVal === 'Vocative') {
        if (prev && normLemma(prev) === 'ὦ') {
          return single('voc_emphatic_o', 'voc_emphatic', ['voc_simple'], 'Vocative preceded by ὦ: Emphatic Direct Address.', 'Wallace GGBB pp. 68-70; GDNTG Ch. 2; Porter, Idioms Ch. 4 §2.2');
        }
        return single('voc_simple_rule', 'voc_simple', ['voc_emphatic'], 'Vocative case marking direct address.', 'Wallace GGBB pp. 67-68; GDNTG Ch. 2; Porter, Idioms Ch. 4 §2.2');
      }

      // 7C. GENITIVE
      if (m.caseVal === 'Genitive') {
        const govPrep = findGoverningPrep(tokens, idx, 'Genitive');
        if (govPrep) {
          return single(
            'gen_obj_prep',
            'gen_prep',
            ['gen_source', 'gen_agency'],
            `Genitive object governed by the preposition ${govPrep.word}.`,
            'Wallace GGBB pp. 134-136, 355-389; Porter, Idioms Ch. 9; GDNTG Ch. 3 & Ch. 12',
            ['Check whether the noun is instead a nested adnominal genitive modifying the preposition\'s actual object.']
          );
        }
        if (prev && prev.morph.pos === 'Adjective' && prev.morph.degree === 'Comparative') {
          return single(
            'gen_comparison_comp',
            'gen_comparison',
            [],
            'Genitive immediately following a comparative adjective ("than...").',
            'Wallace GGBB pp. 111-112; Porter, Idioms Ch. 4 §2.4.8; GDNTG Ch. 3'
          );
        }
        // Check for a genitive participle in the same clause (potential Genitive Absolute subject)
        const clauseHasGenPtc = tokens.slice(bounds.start, bounds.end + 1).some(t => t.morph.mood === 'Participle' && t.morph.caseVal === 'Genitive');
        if (clauseHasGenPtc) {
          return optionsOnly(
            'gen_abs_or_adnominal_options',
            ['gen_absolute', 'gen_possessive', 'gen_descriptive', 'gen_subjective'],
            'Genitive noun in the same clause as a genitive participle: check whether it is the subject of a Genitive Absolute or an adnominal genitive.',
            'Porter, Idioms Ch. 10 §2.4; Runge Discourse Grammar p. 194; Wallace GGBB pp. 654-655',
            'Does this genitive noun supply the grammatical subject of the nearby genitive participle (Genitive Absolute), or modify another noun?'
          );
        }
        // Adnominal genitive: form alone CANNOT decide! Show options + diagnostic question (Plan Phase 3)
        return optionsOnly(
          'gen_adnominal_options',
          ['gen_descriptive', 'gen_possessive', 'gen_subjective', 'gen_objective', 'gen_apposition', 'gen_source'],
          'Adnominal genitive (no governing preposition): morphology marks restriction, but the specific semantic category depends on the head noun and context.',
          'Porter, Idioms Ch. 4 §2.4 (esp. §2.4.1-6); Wallace GGBB pp. 79-121; GDNTG Ch. 3',
          'If the head noun implies an action, is this genitive its actor (Subjective) or receiver (Objective)? Otherwise test Possession ("belonging to"), Description ("characterized by"), Source ("from"), or Apposition ("namely").'
        );
      }

      // 7D. DATIVE
      if (m.caseVal === 'Dative') {
        const govPrep = findGoverningPrep(tokens, idx, 'Dative');
        if (govPrep) {
          return single(
            'dat_obj_prep',
            'dat_prep',
            ['dat_sphere', 'dat_means'],
            `Dative object governed by the preposition ${govPrep.word}.`,
            'Wallace GGBB pp. 173-175, 355-389; Porter, Idioms Ch. 9 §4.8; GDNTG Ch. 4 & Ch. 12',
            ['With ἐν, also consider whether the prepositional phrase expresses sphere/location, instrumental means, or time.']
          );
        }
        // Bare dative: form alone cannot distinguish indirect object, advantage, means, sphere, reference, time
        return optionsOnly(
          'dat_bare_options',
          ['dat_indirect', 'dat_advantage', 'dat_means', 'dat_sphere', 'dat_reference', 'dat_direct_obj'],
          'Bare dative (no preposition): form marks grammatical relation, but semantic function requires examining the governing verb and noun.',
          'Porter, Idioms Ch. 4 §2.5; Wallace GGBB pp. 140-172; GDNTG Ch. 4',
          'Is this noun the recipient of a transitive verb (Indirect Object), the instrument ("by means of"), a beneficiary ("for"), a point of time/sphere, or required by a dative-taking verb?'
        );
      }

      // 7E. ACCUSATIVE
      if (m.caseVal === 'Accusative') {
        const govPrep = findGoverningPrep(tokens, idx, 'Accusative');
        if (govPrep) {
          return single(
            'acc_obj_prep',
            'acc_prep',
            [],
            `Accusative object governed by the preposition ${govPrep.word}.`,
            'Wallace GGBB pp. 204-205, 355-389; Porter, Idioms Ch. 9; GDNTG Ch. 2 & Ch. 12',
            []
          );
        }
        const clauseToks = tokens.slice(bounds.start, bounds.end + 1);
        const hasInf = clauseToks.some(t => t.morph.mood === 'Infinitive');
        if (hasInf) {
          return optionsOnly(
            'acc_with_inf_options',
            ['acc_direct', 'acc_subject_inf', 'acc_double'],
            'Bare accusative in a clause containing an infinitive: could be Direct Object of a verb or Subject of the Infinitive.',
            'Porter, Idioms Ch. 4 §2.3.1-3 & Ch. 11; Wallace GGBB pp. 179-193; GDNTG Ch. 2 & Ch. 11',
            'Does this accusative perform the action of the infinitive (Subject of Infinitive) or receive the action of a transitive verb (Direct Object)?'
          );
        }
        return single(
          'acc_direct_obj',
          'acc_direct',
          ['acc_double', 'acc_manner', 'acc_extent'],
          'Bare accusative noun functioning as Direct Object of a transitive verb.',
          'Porter, Idioms Ch. 4 §2.3.1; Wallace GGBB pp. 179-181; GDNTG Ch. 2',
          ['Check for double accusatives (person-thing / object-complement) or extent of time/space with temporal nouns.']
        );
      }

      // Indeclinable proper nouns (e.g., N-PRI, N-LI, N-OI) without clear case -> No suggestion!
      return null;
    }

    // -----------------------------------------------------------------------
    // 8. NO FALLBACK TO nom_subject! Return null ("No suggestion") when unsure.
    // -----------------------------------------------------------------------
    return null;
  }


const GREEK_DISCOURSE_BADGES = {
  'γάρ':   { badge: 'GROUND',    tone: 'amber' },
  'διότι': { badge: 'GROUND',    tone: 'amber' },
  'ὅτι':   { badge: 'GROUND',    tone: 'amber' },
  'ἐπεί':  { badge: 'GROUND',    tone: 'amber' },
  'οὖν':   { badge: 'INFERENCE', tone: 'indigo' },
  'ἄρα':   { badge: 'INFERENCE', tone: 'indigo' },
  'τοίνυν':{ badge: 'INFERENCE', tone: 'indigo' },
  'διό':   { badge: 'RESULT',    tone: 'emerald' },
  'ὥστε':  { badge: 'RESULT',    tone: 'emerald' },
  'ἵνα':   { badge: 'PURPOSE',   tone: 'blue' },
  'ὅπως':  { badge: 'PURPOSE',   tone: 'blue' },
  'ἀλλά':  { badge: 'CONTRAST',  tone: 'rose' },
  'πλήν':  { badge: 'CONTRAST',  tone: 'rose' },
  'μέντοι':{ badge: 'CONTRAST',  tone: 'rose' },
  'εἰ':    { badge: 'CONDITION', tone: 'purple' },
  'ἐάν':   { badge: 'CONDITION', tone: 'purple' },
  'καθώς': { badge: 'COMPARISON',tone: 'zinc' }
};

/**
 * Pure salience classification pass for Koine Greek tokens (Phase 2.2).
 * High-signal: main finite verbs, fronted constituents, adverbial participles modifying imperatives,
 * and discourse conjunctions (γάρ, οὖν, ἵνα, ἀλλά, διό, etc.).
 * Returns a map keyed by 0-based token index.
 */
export function classifyGreekSalience(tokens = [], clauses = [], clauseMap = null) {
  const result = {};
  if (!Array.isArray(tokens) || tokens.length === 0) return result;

  // Build clause groups (1-based token indices in cl.w, or fallback to single clause)
  const clauseGroups = Array.isArray(clauses) && clauses.length > 0
    ? clauses.map(cl => (cl.w || []).map(seq => seq - 1).filter(i => i >= 0 && i < tokens.length))
    : [tokens.map((_, i) => i)];

  const hasImperativeInVerse = tokens.some(t => t?.morph?.pos === 'Verb' && t?.morph?.mood === 'Imperative');

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const m = tok?.morph || {};
    const lemma = normLemma(tok);
    const reasons = [];
    let badge = null;
    let badgeTone = null;

    // 1. Discourse conjunctions
    if (GREEK_DISCOURSE_BADGES[lemma]) {
      reasons.push('discourse_conj');
      badge = GREEK_DISCOURSE_BADGES[lemma].badge;
      badgeTone = GREEK_DISCOURSE_BADGES[lemma].tone;
    }

    // 2. Main finite verbs (Indicative, Imperative, Subjunctive)
    if (m.pos === 'Verb' && (m.mood === 'Indicative' || m.mood === 'Imperative' || m.mood === 'Subjunctive')) {
      reasons.push('finite_verb');
      if (m.mood === 'Imperative' && !badge) {
        badge = 'COMMAND';
        badgeTone = 'accent';
      }
    }

    // 3. Adverbial participles modifying imperatives
    if (m.pos === 'Verb' && m.mood === 'Participle') {
      const prevArt = hasPrecedingArticle(tokens, i);
      if (!prevArt && hasImperativeInVerse) {
        reasons.push('adv_ptc_impv');
        if (!badge) {
          badge = 'MODIFIER';
          badgeTone = 'teal';
        }
      }
    }

    result[i] = {
      level: reasons.length > 0 ? 'high' : 'low',
      reasons,
      badge,
      badgeTone
    };
  }

  // 4. Fronted constituents (non-default word order: O/P/Adv/PP placed before the clause's first finite verb)
  for (const idxs of clauseGroups) {
    if (idxs.length < 2) continue;
    const firstVerbPos = idxs.findIndex(i => {
      const m = tokens[i]?.morph || {};
      const mc = clauseMap?.[String(i)];
      return (m.pos === 'Verb' && ['Indicative', 'Imperative', 'Subjunctive'].includes(m.mood)) || mc?.role === 'v' || mc?.role === 'vc';
    });
    if (firstVerbPos <= 0) continue;
    for (let k = 0; k < firstVerbPos; k++) {
      const i = idxs[k];
      const tok = tokens[i];
      const m = tok?.morph || {};
      const mc = clauseMap?.[String(i)];
      const role = mc?.role || '';
      const isFrontedRole = ['o', 'o2', 'io', 'p', 'pp'].includes(role);
      const isFrontedObjCase = !role && (m.pos === 'Noun' || m.pos === 'Pronoun' || m.pos === 'Adjective') && (m.caseVal === 'Accusative' || m.caseVal === 'Dative');
      if (isFrontedRole || isFrontedObjCase) {
        result[i].level = 'high';
        if (!result[i].reasons.includes('fronted')) result[i].reasons.push('fronted');
        if (!result[i].badge) {
          result[i].badge = 'FRONTED';
          result[i].badgeTone = 'orange';
        }
      }
    }
  }

  return result;
}

export {
  normLemma, hasHardPunctAfter, hasAnyPunctAfter, getClauseBounds,
  findGoverningPrep, hasPrecedingArticle, classifyEquativeNominative,
  suggestSyntaxForToken
};
