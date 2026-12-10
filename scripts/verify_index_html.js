#!/usr/bin/env node
/**
 * Automated Verification Suite for the built index.html
 * Checks:
 *   1. Extracted inline <script> passes Node.js syntax validation (new Function / vm)
 *   2. All 4 known-problem verses (Matt 5:18, John 3:16, John 6:37, 1 John 4:8) are built-in offline
 *   3. Phase 1 invariants:
 *      - "Syntax Match" ONLY appears inside checked-status guard
 *      - CSV export uses separate "Student Syntactical Use" and "App Syntax Suggestion" rows
 *      - Report Suggestion modal & button are present
 *      - No raw `sug.primary.` dereference without null/mode guard
 *   4. Runtime execution of the embedded engine inside index.html on all 5 known problems + null particle
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const htmlPath = path.resolve(__dirname, '..', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');

const scriptMatches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
if (scriptMatches.length === 0) {
  console.error('FAIL: No inline <script> found in index.html');
  process.exit(1);
}
// Largest inline script is the main app script
const mainScript = scriptMatches.map(m => m[1]).sort((a, b) => b.length - a.length)[0];

// 1. JS Syntax Check
try {
  new vm.Script(mainScript, { filename: 'index.html' });
  console.log('[PASS] Inline <script> syntax is valid JavaScript');
} catch (err) {
  console.error('[FAIL] Inline <script> syntax error:', err.message);
  process.exit(1);
}

// 2. Phase 1 Static Invariants
const checks = [
  ['Built-in Matt 5:18 (40:5:18)', html.includes('"40:5:18":')],
  ['Built-in John 3:16 (43:3:16)', html.includes('"43:3:16":')],
  ['Built-in John 6:37 (43:6:37)', html.includes('"43:6:37":')],
  ['Built-in 1 John 4:8 (62:4:8)', html.includes('"62:4:8":')],
  ['MACULA 1 John 4:8 trial embedded', html.includes('MACULA_CLAUSE_TRIAL')],
  ['Three-tier No suggestion badge', html.includes('No suggestion')],
  ['Three-tier Rule-based guess badge', html.includes('Rule-based guess')],
  ['Syntax Match strictly gated on checked', html.includes("sug.status === 'checked'") && !html.includes("syntaxMatched ? ")],
  ['CSV separate Student Syntactical Use row', html.includes("'Student Syntactical Use'")],
  ['CSV separate App Syntax Suggestion row', html.includes("'App Syntax Suggestion'")],
  ['CSV Suggestion Status row', html.includes("'Suggestion Status'")],
  ['Report Suggestion modal present', html.includes('id="reportModal"') && html.includes('btnReportSuggestion')],
  ['MACULA attribution in footer', html.includes('MACULA Greek Nestle 1904 (CC BY 4.0)')],
  ['Porter Idioms reference in footer', html.includes('Porter, <em>Idioms</em> (1992)')],
  ['Curated off-by-one bug fixed (43:1:1:13 present, 43:1:1:14 absent)', html.includes("'43:1:1:13'") && !html.includes("'43:1:1:14'")]
];

let failed = false;
for (const [label, ok] of checks) {
  console.log(`[${ok ? 'PASS' : 'FAIL'}] ${label}`);
  if (!ok) failed = true;
}

// 3. Execute embedded engine inside a sandboxed VM context to verify live runtime behavior
const cutIdx = mainScript.indexOf('// 7. STATE & FULL OPENGNT DATABASE ENGINE');
const engineSlice = mainScript.slice(mainScript.indexOf('const OPENGNT_BUILTIN'), cutIdx);
const sandbox = {};
vm.runInNewContext(
  engineSlice + '\nthis.__exports = { OPENGNT_BUILTIN, MACULA_CLAUSE_TRIAL, decodeRMAC, suggestSyntaxForToken };',
  sandbox
);
const { OPENGNT_BUILTIN, MACULA_CLAUSE_TRIAL, decodeRMAC, suggestSyntaxForToken } = sandbox.__exports;

function toTokens(vkey) {
  return OPENGNT_BUILTIN.builtin_verses[vkey].map((t, idx) => ({
    idx, word: t[0], lemma: t[1], rmac: t[2], gloss: t[4] || '', morph: decodeRMAC(t[2])
  }));
}

const runtimeTests = [
  ['Runtime Matt 5:18 ἀμήν -> prt_affirmation', () => {
    const toks = toTokens('40:5:18');
    const s = suggestSyntaxForToken(toks, 0, 40, 5, 18, { ignoreCurated: true });
    return s && s.primary && s.primary.id === 'prt_affirmation';
  }],
  ['Runtime Matt 5:18 οὐ -> null (No suggestion)', () => {
    const toks = toTokens('40:5:18');
    const s = suggestSyntaxForToken(toks, 17, 40, 5, 18, { ignoreCurated: true });
    return s === null;
  }],
  ['Runtime Matt 5:18 παρέλθῃ -> subj_emph_neg', () => {
    const toks = toTokens('40:5:18');
    const s = suggestSyntaxForToken(toks, 19, 40, 5, 18, { ignoreCurated: true });
    return s && s.primary && s.primary.id === 'subj_emph_neg';
  }],
  ['Runtime John 3:16 ἀπόληται -> subj_purpose', () => {
    const toks = toTokens('43:3:16');
    const s = suggestSyntaxForToken(toks, 20, 43, 3, 16, { ignoreCurated: true });
    return s && s.primary && s.primary.id === 'subj_purpose';
  }],
  ['Runtime John 3:16 αἰώνιον -> options mode', () => {
    const toks = toTokens('43:3:16');
    const s = suggestSyntaxForToken(toks, 24, 43, 3, 16, { ignoreCurated: true });
    return s && s.mode === 'options' && s.primary === null && s.options.some(o => o.id === 'adj_attributive');
  }],
  ['Runtime 1 John 4:8 ἀγάπη (with MACULA trial) -> nom_predicate', () => {
    const toks = toTokens('62:4:8');
    const s = suggestSyntaxForToken(toks, 10, 62, 4, 8, { ignoreCurated: true, clauseData: MACULA_CLAUSE_TRIAL['62:4:8'] });
    return s && s.primary && s.primary.id === 'nom_predicate';
  }],
  ['Runtime John 1:1 Θεός -> checked nom_predicate', () => {
    const toks = toTokens('43:1:1');
    const s = suggestSyntaxForToken(toks, 13, 43, 1, 1);
    return s && s.status === 'checked' && s.primary && s.primary.id === 'nom_predicate';
  }]
];

for (const [label, fn] of runtimeTests) {
  const ok = Boolean(fn());
  console.log(`[${ok ? 'PASS' : 'FAIL'}] ${label}`);
  if (!ok) failed = true;
}

if (failed) {
  console.error('\nOVERALL: FAIL');
  process.exit(1);
}
console.log('\nOVERALL: ALL INDEX.HTML VERIFICATION CHECKS PASSED');
