#!/usr/bin/env node
/**
 * Phase 2 Evaluation Harness for SYNTAXIS Syntax Engine
 *
 * Usage:
 *   node scripts/evaluate_syntax.js
 *   node scripts/evaluate_syntax.js --ignore-curated
 *   node scripts/evaluate_syntax.js --verbose
 *
 * Reports:
 *   1. All 5 Known Problems + Curated John 1:1 check (MUST be 100% pass)
 *   2. Overall metrics on dev and unseen splits (single-answer accuracy, options recall, coverage)
 *   3. Per-category accuracy & coverage on unseen words (flags any single-answer category < 90%)
 */

const fs = require('fs');
const path = require('path');

const BASE = path.resolve(__dirname, '..');
const engine = require(path.join(BASE, 'engine', 'syntax-engine.js'));
const extracted = JSON.parse(fs.readFileSync(path.join(BASE, 'data', 'extracted_verses.json'), 'utf8'));
const refSet = JSON.parse(fs.readFileSync(path.join(BASE, 'data', 'reference_set.json'), 'utf8'));

let macula1John = null;
const maculaPath = path.join(BASE, 'data', 'macula_1john_aligned.json');
if (fs.existsSync(maculaPath)) {
  macula1John = JSON.parse(fs.readFileSync(maculaPath, 'utf8'));
}

const args = process.argv.slice(2);
const ignoreCurated = args.includes('--ignore-curated');
const verbose = args.includes('--verbose');

// Convert OpenGNT tuple to token object matching index.html shape
function toTokenObj(t, idx) {
  return {
    idx,
    word: t[0],
    lemma: t[1],
    rmac: t[2],
    gloss: t[4] || '',
    morph: engine.decodeRMAC(t[2])
  };
}

function getMacroCategory(rmac, syntaxId) {
  if (syntaxId) {
    const prefix = syntaxId.split('_')[0];
    const map = {
      nom: 'Nominative', voc: 'Vocative', gen: 'Genitive', dat: 'Dative', acc: 'Accusative',
      art: 'Article', adj: 'Adjective', pro: 'Pronoun', prep: 'Preposition',
      conj: 'Conjunction', prt: 'Particle', adv: 'Adverb',
      ind: 'Indicative', subj: 'Subjunctive', imp: 'Imperative', opt: 'Optative',
      ptc: 'Participle', inf: 'Infinitive'
    };
    if (map[prefix]) return map[prefix];
  }
  if (rmac.startsWith('V-')) return 'Verb';
  if (rmac.startsWith('N-')) return 'Noun';
  if (rmac.startsWith('A-')) return 'Adjective';
  if (rmac.startsWith('T-')) return 'Article';
  if (rmac.startsWith('P-') || rmac.startsWith('R-') || rmac.startsWith('D-')) return 'Pronoun';
  if (rmac === 'PREP') return 'Preposition';
  if (rmac === 'CONJ') return 'Conjunction';
  if (rmac === 'ADV') return 'Adverb';
  if (rmac.startsWith('PRT') || rmac === 'HEB' || rmac === 'INJ') return 'Particle/Other';
  return 'Other';
}

function evaluateSplit(splitName, opts = {}) {
  const items = refSet.items.filter(it => !splitName || it.split === splitName);
  const stats = {
    total: 0,
    checkedCount: 0,
    singleCount: 0,
    singleCorrect: 0,
    optionsCount: 0,
    optionsHit: 0,
    noneCount: 0,
    noneExpected: 0,
    noneCorrect: 0,
    errors: [],
    byCat: {}
  };

  for (const item of items) {
    stats.total++;
    const verseTokens = extracted.verses[item.verseKey].map(toTokenObj);
    const clauseData = (opts.useMacula && macula1John && macula1John.verses && macula1John.verses[item.verseKey])
      ? macula1John.verses[item.verseKey]
      : null;

    const sug = engine.suggestSyntaxForToken(
      verseTokens,
      item.tokenIdx,
      item.book,
      item.chapter,
      item.verse,
      { ignoreCurated: opts.ignoreCurated, clauseData }
    );

    const cat = getMacroCategory(item.rmac, item.preferred);
    if (!stats.byCat[cat]) {
      stats.byCat[cat] = { total: 0, single: 0, singleCorrect: 0, options: 0, optionsHit: 0, none: 0 };
    }
    const c = stats.byCat[cat];
    c.total++;

    if (item.preferred === null) {
      stats.noneExpected++;
      if (sug === null) {
        stats.noneCount++;
        stats.noneCorrect++;
        c.none++;
      } else {
        const gotIds = sug.primary ? sug.primary.id : (sug.options || []).map(o => o.id).join(',');
        stats.errors.push({
          id: item.id, ref: item.ref, word: item.word, rmac: item.rmac,
          expected: 'null (No suggestion)',
          got: `${sug.status}/${sug.mode}: ${gotIds}`,
          ruleId: sug.ruleId
        });
      }
      continue;
    }

    if (sug === null) {
      stats.noneCount++;
      c.none++;
      continue;
    }

    if (sug.status === 'checked') stats.checkedCount++;

    if (sug.mode === 'single' && sug.primary) {
      stats.singleCount++;
      c.single++;
      const ok = item.acceptable.includes(sug.primary.id);
      if (ok) {
        stats.singleCorrect++;
        c.singleCorrect++;
      } else {
        stats.errors.push({
          id: item.id, ref: item.ref, word: item.word, rmac: item.rmac,
          expected: item.acceptable.join(' | '),
          got: `${sug.status}/single: ${sug.primary.id}`,
          ruleId: sug.ruleId
        });
      }
    } else if (sug.mode === 'options') {
      stats.optionsCount++;
      c.options++;
      const optsIds = (sug.options || []).map(o => o.id);
      const hit = optsIds.some(o => item.acceptable.includes(o));
      if (hit) {
        stats.optionsHit++;
        c.optionsHit++;
      } else {
        stats.errors.push({
          id: item.id, ref: item.ref, word: item.word, rmac: item.rmac,
          expected: item.acceptable.join(' | '),
          got: `${sug.status}/options: [${optsIds.join(', ')}]`,
          ruleId: sug.ruleId
        });
      }
    }
  }
  return stats;
}

function checkKnownProblems() {
  const checks = [
    {
      name: 'KP1a: Matt 5:18 παρέλθῃ (οὐ μή + subjunctive -> subj_emph_neg)',
      vkey: '40:5:18', idx: 19,
      validate: (sug) => sug && sug.mode === 'single' && sug.primary && sug.primary.id === 'subj_emph_neg'
    },
    {
      name: 'KP1b: John 6:37 ἐκβάλω (οὐ μή + subjunctive -> subj_emph_neg)',
      vkey: '43:6:37', idx: 16,
      validate: (sug) => sug && sug.mode === 'single' && sug.primary && sug.primary.id === 'subj_emph_neg'
    },
    {
      name: 'KP2: John 3:16 ἀπόληται (ἵνα ... μή -> subj_purpose, NOT subj_prohib)',
      vkey: '43:3:16', idx: 20,
      validate: (sug) => sug && sug.mode === 'single' && sug.primary && sug.primary.id === 'subj_purpose'
    },
    {
      name: 'KP3: 1 John 4:8 ἀγάπη (equative -> nom_predicate, NOT nom_apposition)',
      vkey: '62:4:8', idx: 10,
      validate: (sug) => sug && sug.mode === 'single' && sug.primary && sug.primary.id === 'nom_predicate'
    },
    {
      name: 'KP4: John 3:16 αἰώνιον (anarthrous N+A -> options mode, NOT forced adj_predicate)',
      vkey: '43:3:16', idx: 24,
      validate: (sug) => sug && sug.mode === 'options' && (sug.options || []).some(o => o.id === 'adj_attributive') && !!sug.diagnosticQuestion
    },
    {
      name: 'KP5: Matt 5:18 ἀμήν (HEB particle -> prt_affirmation, NOT nom_subject)',
      vkey: '40:5:18', idx: 0,
      validate: (sug) => sug && sug.mode === 'single' && sug.primary && sug.primary.id === 'prt_affirmation'
    },
    {
      name: 'Curated Fix: John 1:1 Θεός (43:1:1:13 -> checked nom_predicate, 43:1:1:14 -> ἦν NOT nom_predicate)',
      vkey: '43:1:1', idx: 13,
      validate: (sug, allToks) => {
        const sug14 = engine.suggestSyntaxForToken(allToks, 14, 43, 1, 1, { ignoreCurated: false });
        return sug && sug.status === 'checked' && sug.primary && sug.primary.id === 'nom_predicate' &&
               sug14 && (!sug14.primary || sug14.primary.id !== 'nom_predicate');
      }
    }
  ];

  console.log('\n=== KNOWN PROBLEMS REGRESSION SUITE (rules-only except Curated Fix) ===');
  let allPass = true;
  for (const ch of checks) {
    const [b, c, v] = ch.vkey.split(':').map(Number);
    const toks = extracted.verses[ch.vkey].map(toTokenObj);
    const isCuratedCheck = ch.name.startsWith('Curated');
    const sug = engine.suggestSyntaxForToken(toks, ch.idx, b, c, v, { ignoreCurated: !isCuratedCheck });
    const pass = Boolean(ch.validate(sug, toks));
    if (!pass) allPass = false;
    const summary = sug
      ? `${sug.status}/${sug.mode} -> ${sug.primary ? sug.primary.id : (sug.options || []).map(o => o.id).join(',')} [${sug.ruleId}]`
      : 'null';
    console.log(`  [${pass ? 'PASS' : 'FAIL'}] ${ch.name}\n         got: ${summary}`);
  }
  return allPass;
}

function printReport(title, stats) {
  const singleAcc = stats.singleCount ? ((stats.singleCorrect / stats.singleCount) * 100).toFixed(1) : 'N/A';
  const optRecall = stats.optionsCount ? ((stats.optionsHit / stats.optionsCount) * 100).toFixed(1) : 'N/A';
  const covSingle = ((stats.singleCount / stats.total) * 100).toFixed(1);
  const covOpt = ((stats.optionsCount / stats.total) * 100).toFixed(1);
  const covNone = ((stats.noneCount / stats.total) * 100).toFixed(1);

  console.log(`\n=== ${title} (n=${stats.total}) ===`);
  console.log(`  Single-Answer Accuracy : ${stats.singleCorrect}/${stats.singleCount} (${singleAcc}%) [target >= 90.0%]`);
  console.log(`  Options-Mode Recall    : ${stats.optionsHit}/${stats.optionsCount} (${optRecall}%)`);
  console.log(`  Coverage Breakdown     : single ${covSingle}% | options ${covOpt}% | none ${covNone}%`);
  console.log(`  Checked (Curated) Hits : ${stats.checkedCount}`);

  console.log('\n  Per-Category Breakdown:');
  console.log('  Category         | Total | Single Acc        | Options Recall    | None | Status');
  console.log('  -----------------+-------+-------------------+-------------------+------+----------------');
  const cats = Object.keys(stats.byCat).sort();
  let belowThreshold = [];
  for (const cat of cats) {
    const c = stats.byCat[cat];
    const sAcc = c.single ? `${c.singleCorrect}/${c.single} (${((c.singleCorrect / c.single) * 100).toFixed(0)}%)` : '-';
    const oRec = c.options ? `${c.optionsHit}/${c.options} (${((c.optionsHit / c.options) * 100).toFixed(0)}%)` : '-';
    let flag = 'OK';
    if (c.single > 0 && (c.singleCorrect / c.single) < 0.90) {
      flag = 'BELOW 90% (!)';
      belowThreshold.push({ cat, correct: c.singleCorrect, total: c.single });
    } else if (c.single > 0 && c.single < 5) {
      flag = 'LOW N (guess)';
    }
    console.log(
      `  ${cat.padEnd(16)} | ${String(c.total).padStart(5)} | ${sAcc.padEnd(17)} | ${oRec.padEnd(17)} | ${String(c.none).padStart(4)} | ${flag}`
    );
  }

  if (stats.errors.length > 0 && (verbose || stats.errors.length <= 25)) {
    console.log(`\n  Mismatches (${stats.errors.length}):`);
    for (const e of stats.errors) {
      console.log(`    - ${e.id} (${e.ref}) ${e.word} [${e.rmac}]: expected [${e.expected}] | got [${e.got}] (${e.ruleId})`);
    }
  }
  return { singleAcc: stats.singleCount ? stats.singleCorrect / stats.singleCount : 1, belowThreshold };
}

const kpPass = checkKnownProblems();
const devStats = evaluateSplit('dev', { ignoreCurated });
const unseenStats = evaluateSplit('unseen', { ignoreCurated });
const unseenRulesOnly = evaluateSplit('unseen', { ignoreCurated: true });

printReport(`DEV SPLIT (${ignoreCurated ? 'rules-only' : 'full'})`, devStats);
const uRes = printReport(`UNSEEN SPLIT (${ignoreCurated ? 'rules-only' : 'full'})`, unseenStats);
if (!ignoreCurated) {
  printReport('UNSEEN SPLIT (rules-only / ignoreCurated=true)', unseenRulesOnly);
}

console.log('\n=== RELEASE STANDARD GATE ===');
console.log(`  Known Problems Pass          : ${kpPass ? 'PASS' : 'FAIL'}`);
console.log(`  Unseen Single-Answer >= 90%  : ${uRes.singleAcc >= 0.90 ? 'PASS' : 'FAIL'} (${(uRes.singleAcc * 100).toFixed(1)}%)`);
console.log(`  Categories Below 90% (Unseen): ${uRes.belowThreshold.length === 0 ? 'NONE (PASS)' : uRes.belowThreshold.map(b => `${b.cat} ${b.correct}/${b.total}`).join(', ')}`);

if (!kpPass || uRes.singleAcc < 0.90) {
  process.exitCode = 1;
}
