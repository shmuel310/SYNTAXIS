/**
 * P4: Gold set evaluation, rule-policy enforcement, and promote-gold tests.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { indexOpenGntCsv, expandTuples } from '../src/greek/data-load.js';
import { setGreekTaxonomy, setGreekRulePolicy, suggestSyntaxForToken } from '../src/greek/engine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

test('P4.2: data/rule-policy.json and reports/gold-report.md exist and are well-formed', () => {
  const policyPath = path.join(root, 'data', 'rule-policy.json');
  const reportPath = path.join(root, 'reports', 'gold-report.md');
  assert.ok(fs.existsSync(policyPath), 'data/rule-policy.json must exist');
  assert.ok(fs.existsSync(reportPath), 'reports/gold-report.md must exist');

  const policy = JSON.parse(fs.readFileSync(policyPath, 'utf8'));
  assert.ok(Object.keys(policy).length >= 10, 'Expected at least 10 evaluated rules in rule-policy.json');
  for (const [ruleId, entry] of Object.entries(policy)) {
    assert.ok(['single', 'options', 'off', 'derived', 'guess'].includes(entry.mode), `Invalid mode for ${ruleId}: ${entry.mode}`);
    assert.equal(typeof entry.precision, 'number');
    assert.equal(typeof entry.n, 'number');
  }
});

test('P4.2: Greek engine enforces RULE_POLICY (options demotion, off disabling, and ruleStats)', () => {
  const grkTax = JSON.parse(fs.readFileSync(path.join(root, 'data', 'greek-taxonomy.json'), 'utf8'));
  setGreekTaxonomy(grkTax);
  const og = indexOpenGntCsv(fs.readFileSync(path.join(root, 'test', 'fixtures', 'opengnt-slice.csv'), 'utf8'));
  const toks = expandTuples(og.map.get('43:3:16'));

  // 1. Normal single mode with precision metadata
  setGreekRulePolicy({ subj_hina_clause: { mode: 'single', precision: 0.92, n: 14, lowEvidence: false } });
  const s1 = suggestSyntaxForToken(toks, 22, 43, 3, 16, { ignoreCurated: true });
  assert.equal(s1.mode, 'single');
  assert.equal(s1.primary.id, 'subj_purpose');
  assert.equal(s1.ruleStats.precision, 0.92);
  assert.equal(s1.ruleStats.n, 14);
  assert.equal(s1.ruleStats.lowEvidence, false);

  // 2. Demoted to options
  setGreekRulePolicy({ subj_hina_clause: { mode: 'options', precision: 0.65, n: 10, lowEvidence: false } });
  const s2 = suggestSyntaxForToken(toks, 22, 43, 3, 16, { ignoreCurated: true });
  assert.equal(s2.mode, 'options');
  assert.equal(s2.tier, 'options');
  assert.equal(s2.primary, null);
  assert.ok(s2.options.some(o => o.id === 'subj_purpose'));

  // 3. Turned off
  setGreekRulePolicy({ subj_hina_clause: { mode: 'off', precision: 0.30, n: 10, lowEvidence: false } });
  const s3 = suggestSyntaxForToken(toks, 22, 43, 3, 16, { ignoreCurated: true });
  assert.equal(s3, null);

  // Reset policy
  setGreekRulePolicy({});
});
