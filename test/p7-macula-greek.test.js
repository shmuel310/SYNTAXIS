/**
 * P7: MACULA Greek parser, LCS alignment, derived-tier rules, frame links, and unaligned handling tests.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initNodeXml } from '../src/shared/xml.js';
await initNodeXml();

import { indexOpenGntCsv, expandTuples, parseMaculaGreekXmlBook, alignMaculaGreekToVerse } from '../src/greek/data-load.js';
import { setGreekTaxonomy, suggestSyntaxForToken } from '../src/greek/engine.js';
import { evaluateGreekSyntaxMatch } from '../src/greek/grade.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const fixDir = path.join(root, 'test', 'fixtures');

const grkTax = JSON.parse(fs.readFileSync(path.join(root, 'data', 'greek-taxonomy.json'), 'utf8'));
setGreekTaxonomy(grkTax);

const ogIdx = indexOpenGntCsv(fs.readFileSync(path.join(fixDir, 'opengnt-slice.csv'), 'utf8'));
const macVerses = parseMaculaGreekXmlBook(fs.readFileSync(path.join(fixDir, 'macula-greek-1john.xml'), 'utf8'));

test('P7: MACULA Greek achieves >= 98% alignment on 1 John 4:8 fixture and extracts verb frame links', () => {
  const toks = expandTuples(ogIdx.map.get('62:4:8'));
  const macV = macVerses['62:4:8'];
  assert.ok(macV, 'Expected 62:4:8 in MACULA Greek fixture');

  const aligned = alignMaculaGreekToVerse(toks, macV);
  assert.ok(aligned.alignmentRate >= 0.98, `Expected >=98% alignment, got ${(aligned.alignmentRate * 100).toFixed(1)}%`);
  assert.ok(aligned.clauses.length >= 2, 'Expected multiple clauses in 1 John 4:8');

  // Check verb frame links on ἔγνω (idx 4) or ἐστίν (idx 11)
  const verb4 = aligned.clauseMap['4'];
  assert.ok(verb4 && !verb4.unaligned);
  assert.ok(verb4.frameLinks && Object.keys(verb4.frameLinks).length > 0, 'Expected resolved frameLinks on ἔγνω');
});

test('P7: Derived-tier rules fire on MACULA Greek roles and grade leniently', () => {
  const toks = expandTuples(ogIdx.map.get('62:4:8'));
  const aligned = alignMaculaGreekToVerse(toks, macVerses['62:4:8']);

  // idx 6: Θεόν (Accusative, role=o) -> derived acc_direct
  const sugObj = suggestSyntaxForToken(toks, 6, 62, 4, 8, { ignoreCurated: true, clauseMap: aligned.clauseMap });
  assert.equal(sugObj.tier, 'derived');
  assert.equal(sugObj.primary.id, 'acc_direct');

  // idx 9: Θεὸς (Nominative, role=s) -> derived nom_subject
  const sugSubj = suggestSyntaxForToken(toks, 9, 62, 4, 8, { ignoreCurated: true, clauseMap: aligned.clauseMap });
  assert.equal(sugSubj.tier, 'derived');
  assert.equal(sugSubj.primary.id, 'nom_subject');

  // idx 10: ἀγάπη (Nominative, role=p) -> derived nom_predicate
  const sugPred = suggestSyntaxForToken(toks, 10, 62, 4, 8, { ignoreCurated: true, clauseMap: aligned.clauseMap });
  assert.equal(sugPred.tier, 'derived');
  assert.equal(sugPred.primary.id, 'nom_predicate');

  // Lenient grading accepts both primary and listed alternatives
  assert.equal(evaluateGreekSyntaxMatch({ syntaxUse: 'acc_direct' }, sugObj).graded, true);
  assert.equal(evaluateGreekSyntaxMatch({ syntaxUse: 'acc_direct' }, sugObj).ok, true);
  assert.equal(evaluateGreekSyntaxMatch({ syntaxUse: 'acc_double' }, sugObj).ok, true);
  assert.equal(evaluateGreekSyntaxMatch({ syntaxUse: 'nom_subject' }, sugObj).ok, false);
});

test('P7: Unaligned token returns tier=none with no-clause-data note and never guesses', () => {
  const toks = expandTuples(ogIdx.map.get('62:4:8'));
  const syntheticClauseMap = {
    '6': { word: 'Θεόν', unaligned: true, role: '', dep: '', clause_id: '', clause_rule: '', frame: '', frameLinks: null }
  };
  const sug = suggestSyntaxForToken(toks, 6, 62, 4, 8, { ignoreCurated: true, clauseMap: syntheticClauseMap });
  assert.equal(sug.tier, 'none');
  assert.equal(sug.unaligned, true);
  assert.equal(sug.primary, null);
  assert.ok(sug.rationale.toLowerCase().includes('no clause data'));
  assert.equal(evaluateGreekSyntaxMatch({ syntaxUse: 'acc_direct' }, sug).graded, false);
});
