/**
 * Pure Greek morphology & syntax grading engine (P1.1, P1.3, P3.2, P7).
 * Accepts either OpenGNT or MorphGNT SBLGNT when sources disagree,
 * and grades checked / derived syntax tiers leniently (accepting listed alternatives).
 */

export function evaluateMorphMatch(wState, actual, altActual = null) {
  const fields = ['pos'];
  if (actual.pos === 'Verb') {
    fields.push('tense', 'voice', 'mood');
    if (actual.mood === 'Participle') {
      fields.push('caseVal', 'number', 'gender');
    } else if (actual.mood !== 'Infinitive') {
      fields.push('person', 'number');
    }
  } else if (['Noun', 'Adjective', 'Article', 'Personal Pronoun', 'Relative Pronoun', 'Demonstrative Pronoun', 'Interrogative / Indefinite', 'Reflexive Pronoun', 'Reciprocal Pronoun'].includes(actual.pos)) {
    if (actual.caseVal !== '-') fields.push('caseVal');
    if (actual.number !== '-') fields.push('number');
    if (actual.gender !== '-') fields.push('gender');
    if (actual.person !== '-') fields.push('person');
  }

  const results = {};
  let correct = 0;
  for (const f of fields) {
    const userVal = wState[f] || '';
    const primaryMatch = userVal === actual[f];
    const altMatch = Boolean(altActual && altActual[f] && altActual[f] !== '-' && userVal === altActual[f]);
    const ok = primaryMatch || altMatch;
    results[f] = ok;
    if (ok) correct++;
  }
  return {
    fields,
    results,
    correct,
    total: fields.length,
    allCorrect: correct === fields.length,
    usedAltSource: Boolean(altActual && fields.some(f => (wState[f] || '') !== actual[f] && results[f]))
  };
}

/**
 * Evaluate Greek syntax selection strictly according to trust tiers:
 * - checked: graded (accepts primary or any alt)
 * - derived: graded leniently (accepts primary or any alt)
 * - guess / options / none: NEVER graded (returns graded: false, ok: null)
 */
export function evaluateGreekSyntaxMatch(wState, sug) {
  if (!sug || !wState?.syntaxUse) {
    return { graded: false, ok: null, tier: sug?.tier || sug?.status || 'none' };
  }
  const tier = sug.tier || sug.status;
  if (tier !== 'checked' && tier !== 'derived') {
    return { graded: false, ok: null, tier };
  }
  const accepted = new Set();
  if (sug.primary?.id) accepted.add(sug.primary.id);
  for (const a of (sug.alts || [])) {
    if (a?.id) accepted.add(a.id);
  }
  return {
    graded: true,
    ok: accepted.has(wState.syntaxUse),
    tier
  };
}
