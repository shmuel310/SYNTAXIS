/**
 * Pure Graded Reading Curriculum engine (P6).
 * Matches decoded morphology objects against chapter feature patterns,
 * determines which fields are not yet covered (auto-filled & greyed in UI),
 * and ranks verses by % of tokens covered.
 */

export function collectFeaturesUpToChapter(curriculum, maxChapter) {
  if (!curriculum || !Array.isArray(curriculum.chapters)) return [];
  const cap = Number(maxChapter) || 0;
  const out = [];
  for (const ch of curriculum.chapters) {
    if (Number(ch.n) <= cap) {
      for (const f of (ch.features || [])) out.push(f);
    }
  }
  return out;
}

export function matchesFeaturePattern(decoded, pattern) {
  if (!decoded || !pattern) return false;
  for (const [k, v] of Object.entries(pattern)) {
    if (v === '*') continue;
    if (String(decoded[k] || '') !== String(v)) return false;
  }
  return true;
}

export function isTokenCoveredByChapter(decoded, curriculum, maxChapter) {
  if (!curriculum || !maxChapter) return true;
  const patterns = collectFeaturesUpToChapter(curriculum, maxChapter);
  if (patterns.length === 0) return false;
  return patterns.some(pat => matchesFeaturePattern(decoded, pat));
}

/**
 * Determine which morphology fields on a token are NOT yet covered by chapter N.
 * If the token is fully covered, returns an empty Set.
 * If uncovered, returns the fields that should be auto-filled and greyed out so the
 * student is not tested on grammar they haven't learned yet.
 */
export function getUncoveredFields(decoded, curriculum, maxChapter) {
  if (!curriculum || !maxChapter) return new Set();
  if (isTokenCoveredByChapter(decoded, curriculum, maxChapter)) return new Set();

  const patterns = collectFeaturesUpToChapter(curriculum, maxChapter);
  const posCovered = patterns.some(p => p.pos === '*' || p.pos === decoded.pos);

  if (curriculum.lang === 'grc') {
    const allFields = ['pos', 'tense', 'voice', 'mood', 'person', 'caseVal', 'number', 'gender'];
    if (!posCovered) return new Set(allFields);
    // POS is covered (e.g. Verb or Noun), so grey out the specific uncovered sub-features
    const uncovered = new Set();
    for (const f of ['tense', 'voice', 'mood', 'caseVal', 'person']) {
      if (!decoded[f] || decoded[f] === '-') continue;
      const fieldCov = patterns.some(p =>
        (p.pos === '*' || p.pos === decoded.pos) &&
        (!p[f] || p[f] === '*' || p[f] === decoded[f])
      );
      if (!fieldCov) uncovered.add(f);
    }
    return uncovered.size > 0 ? uncovered : new Set(['tense', 'voice', 'mood', 'caseVal']);
  }

  // Hebrew
  const allHeb = ['pos', 'binyan', 'conj', 'person', 'gender', 'number', 'state'];
  if (!posCovered) return new Set(allHeb);
  const uncovered = new Set();
  for (const f of ['binyan', 'conj', 'state']) {
    if (!decoded[f]) continue;
    const fieldCov = patterns.some(p =>
      (p.pos === '*' || p.pos === decoded.pos) &&
      (!p[f] || p[f] === '*' || p[f] === decoded[f])
    );
    if (!fieldCov) uncovered.add(f);
  }
  return uncovered.size > 0 ? uncovered : new Set(['binyan', 'conj', 'state']);
}

/**
 * Compute coverage ratio [0..1] for an array of decoded tokens in a verse.
 */
export function scoreVerseCoverage(decodedTokens, curriculum, maxChapter) {
  if (!Array.isArray(decodedTokens) || decodedTokens.length === 0) {
    return { covered: 0, total: 0, ratio: 0 };
  }
  let covered = 0;
  for (const dec of decodedTokens) {
    if (isTokenCoveredByChapter(dec, curriculum, maxChapter)) covered++;
  }
  return { covered, total: decodedTokens.length, ratio: covered / decodedTokens.length };
}

/**
 * Rank verses by coverage descending (verses >= 90% first, then by ratio desc, then shorter verses).
 * @param {Array<{ ref: string, label?: string, decodedTokens: Array<object> }>} verseEntries
 */
export function rankSuggestedVerses(verseEntries, curriculum, maxChapter, { limit = 30, minTokens = 3 } = {}) {
  const scored = [];
  for (const entry of verseEntries) {
    if (!entry.decodedTokens || entry.decodedTokens.length < minTokens) continue;
    const sc = scoreVerseCoverage(entry.decodedTokens, curriculum, maxChapter);
    scored.push({
      ref: entry.ref,
      label: entry.label || entry.ref,
      covered: sc.covered,
      total: sc.total,
      ratio: sc.ratio,
      pct: Math.round(sc.ratio * 100)
    });
  }
  scored.sort((a, b) => {
    const a90 = a.ratio >= 0.9 ? 1 : 0;
    const b90 = b.ratio >= 0.9 ? 1 : 0;
    if (b90 !== a90) return b90 - a90;
    if (Math.abs(b.ratio - a.ratio) > 0.0001) return b.ratio - a.ratio;
    return a.total - b.total;
  });
  return scored.slice(0, limit);
}
