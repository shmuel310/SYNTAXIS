/**
 * P6: Graded reading curriculum engine tests.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { isTokenCoveredByChapter, getUncoveredFields, scoreVerseCoverage, rankSuggestedVerses } from '../src/shared/curriculum.js';
import { indexOpenGntCsv, expandTuples } from '../src/greek/data-load.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const mounce = JSON.parse(fs.readFileSync(path.join(root, 'data', 'curricula', 'mounce-bbg-4.json'), 'utf8'));
const pv = JSON.parse(fs.readFileSync(path.join(root, 'data', 'curricula', 'pratico-vanpelt-3.json'), 'utf8'));

test('P6: Choosing chapter N changes which fields are required vs auto-filled/greyed', () => {
  const subjVerb = { pos: 'Verb', tense: 'Present', voice: 'Active', mood: 'Subjunctive', person: '3rd', number: 'Singular', caseVal: '-', gender: '-' };
  // At Mounce ch. 16 (Present Active Indicative), Subjunctive is NOT covered -> mood is uncovered
  assert.equal(isTokenCoveredByChapter(subjVerb, mounce, 16), false);
  const unc16 = getUncoveredFields(subjVerb, mounce, 16);
  assert.ok(unc16.has('mood'), 'Subjunctive mood should be auto-filled/greyed at ch. 16');

  // At Mounce ch. 31 (Subjunctive), it IS covered -> 0 uncovered fields
  assert.equal(isTokenCoveredByChapter(subjVerb, mounce, 31), true);
  assert.equal(getUncoveredFields(subjVerb, mounce, 31).size, 0);

  // Hebrew: Hiphil verb is uncovered at Pratico & Van Pelt ch. 15, covered at ch. 31
  const hiphilVerb = { pos: 'V', binyan: 'h', conj: 'p', person: '3', gender: 'm', number: 's', state: '' };
  assert.equal(isTokenCoveredByChapter(hiphilVerb, pv, 15), false);
  assert.ok(getUncoveredFields(hiphilVerb, pv, 15).has('binyan'));
  assert.equal(isTokenCoveredByChapter(hiphilVerb, pv, 31), true);
});

test('P6: Suggested verses for a low chapter N rank high-coverage verses first', () => {
  const og = indexOpenGntCsv(fs.readFileSync(path.join(root, 'test', 'fixtures', 'opengnt-slice.csv'), 'utf8'));
  const entries = [];
  for (const [vk, tuples] of og.map.entries()) {
    const toks = expandTuples(tuples);
    entries.push({ ref: vk, decodedTokens: toks.map(t => t.morph) });
  }
  const rankedCh21 = rankSuggestedVerses(entries, mounce, 21, { limit: 10 });
  assert.ok(rankedCh21.length > 0);
  // Top ranked verse at ch. 21 should have higher or equal coverage than the last verse
  assert.ok(rankedCh21[0].ratio >= rankedCh21[rankedCh21.length - 1].ratio);
  // John 1:1 has only Nouns, Articles, Prepositions, Conjunctions, and Imperfect Indicative (all <= ch. 21) -> 100%
  const jn11 = scoreVerseCoverage(expandTuples(og.map.get('43:1:1')).map(t => t.morph), mounce, 21);
  assert.equal(jn11.ratio, 1, 'John 1:1 should be 100% covered by Mounce ch. 21');
});
