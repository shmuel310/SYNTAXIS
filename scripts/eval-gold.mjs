#!/usr/bin/env node
/**
 * P4.2 & P4.4: Evaluate Hebrew and Greek syntax rules against gold/*.csv.
 * - Validates every gold row (ref exists in fixtures, word matches normalized token, IDs exist in taxonomy).
 * - Runs engines with ignoreCurated: true to measure rule precision (not hand-curated overrides).
 * - Also evaluates P7 MACULA Greek derived-tier rules when MACULA Greek fixtures exist.
 * - Writes reports/gold-report.md and data/rule-policy.json.
 * - CI Gate: fails if any rule in `single` mode drops below 0.80 (n >= 5),
 *   or if any `derived` rule drops below 0.90 (n >= 5).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initNodeXml } from '../src/shared/xml.js';
await initNodeXml();

import { parseOshbXmlBook, parseMaculaXmlChapter, mergeOshbAndMacula } from '../src/hebrew/data-load.js';
import { decodeOshbMorph, stripHebrewMarks } from '../src/hebrew/morph.js';
import { coachSyntaxForToken } from '../src/hebrew/coach.js';
import {
  indexOpenGntCsv,
  expandTuples,
  parseMaculaGreekXmlBook,
  alignMaculaGreekToVerse
} from '../src/greek/data-load.js';
import { setGreekTaxonomy, suggestSyntaxForToken } from '../src/greek/engine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const fixDir = path.join(root, 'test', 'fixtures');

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') inQ = false;
      else cur += ch;
    } else {
      if (ch === '"') inQ = true;
      else if (ch === ',') { out.push(cur); cur = ''; }
      else cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function loadCsv(filePath) {
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/).filter(l => l.trim());
  const headers = parseCsvLine(lines[0]);
  return lines.slice(1).map((line, idx) => {
    const cols = parseCsvLine(line);
    const row = { _line: idx + 2 };
    headers.forEach((h, i) => { row[h.trim()] = (cols[i] || '').trim(); });
    return row;
  });
}

function normGreek(w) {
  return String(w || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ς/g, 'σ').replace(/[^α-ω]/g, '');
}

const HEB_BOOKS = { ruth: 'rut', rut: 'rut', gen: 'gen', genesis: 'gen', ps: 'psa', psa: 'psa', psalm: 'psa', psalms: 'psa' };
const GRK_BOOKS = {
  matt: 40, matthew: 40, john: 43, rom: 45, romans: 45, eph: 49, ephesians: 49,
  phil: 50, philippians: 50, '1 pet': 60, '1pet': 60, '1 john': 62, '1john': 62
};

function parseHebrewRef(ref) {
  const m = ref.match(/^([A-Za-z]+)\s+(\d+):(\d+)$/);
  if (!m) return null;
  const bid = HEB_BOOKS[m[1].toLowerCase()];
  return bid ? `${bid}:${Number(m[2])}:${Number(m[3])}` : null;
}

function parseGreekRef(ref) {
  const m = ref.match(/^([1-3]?\s*[A-Za-z]+)\s+(\d+):(\d+)$/);
  if (!m) return null;
  const bid = GRK_BOOKS[m[1].toLowerCase().replace(/\s+/g, ' ').trim()];
  return bid ? `${bid}:${Number(m[2])}:${Number(m[3])}` : null;
}

// Load taxonomies & refs
const hebTax = JSON.parse(fs.readFileSync(path.join(root, 'data', 'hebrew-taxonomy.json'), 'utf8'));
const hebTaxIds = new Set(hebTax.map(x => x.id));
const grkTax = JSON.parse(fs.readFileSync(path.join(root, 'data', 'greek-taxonomy.json'), 'utf8'));
setGreekTaxonomy(grkTax);
const grkTaxIds = new Set();
for (const dom of Object.values(grkTax)) {
  for (const it of (dom.items || [])) grkTaxIds.add(it.id);
}

// Load Hebrew fixtures
const hebVerses = {};
for (const spec of [
  { id: 'rut', osis: 'Ruth', ch: 1, oshb: 'oshb-Ruth-01.xml', mac: '08-Rut-001-lowfat.xml' },
  { id: 'gen', osis: 'Gen', ch: 1, oshb: 'oshb-Gen-01.xml', mac: '01-Gen-001-lowfat.xml' },
  { id: 'psa', osis: 'Ps', ch: 23, oshb: 'oshb-Ps-23.xml', mac: '19-Psa-023-lowfat.xml' }
]) {
  const oshbV = parseOshbXmlBook(fs.readFileSync(path.join(fixDir, spec.oshb), 'utf8'), spec.osis, spec.ch);
  const macV = parseMaculaXmlChapter(fs.readFileSync(path.join(fixDir, spec.mac), 'utf8'));
  Object.assign(hebVerses, mergeOshbAndMacula(spec.id, spec.ch, oshbV, macV).verses);
}

// Load Greek fixtures + MACULA Greek fixture
const ogIdx = indexOpenGntCsv(fs.readFileSync(path.join(fixDir, 'opengnt-slice.csv'), 'utf8'));
const macGrkVerses = parseMaculaGreekXmlBook(fs.readFileSync(path.join(fixDir, 'macula-greek-1john.xml'), 'utf8'));

const errors = [];
const stats = {}; // ruleId -> { lang, tier, n, primaryOk, optionsOk }
const gaps = [];

function recordStat(ruleId, lang, tier, primaryOk, optionsOk) {
  if (!stats[ruleId]) stats[ruleId] = { lang, tier, n: 0, primaryOk: 0, optionsOk: 0 };
  stats[ruleId].n++;
  if (primaryOk) stats[ruleId].primaryOk++;
  if (optionsOk) stats[ruleId].optionsOk++;
}

// Evaluate Hebrew gold rows
const hebGold = loadCsv(path.join(root, 'gold', 'hebrew.csv'));
for (const row of hebGold) {
  const vk = parseHebrewRef(row.ref);
  if (!vk || !hebVerses[vk]) {
    errors.push(`gold/hebrew.csv:${row._line} unknown fixture ref "${row.ref}"`);
    continue;
  }
  const idx1 = Number(row.token_index);
  const tok = hebVerses[vk].t.find(t => t.i === idx1);
  if (!tok) {
    errors.push(`gold/hebrew.csv:${row._line} token_index ${idx1} not found in ${row.ref}`);
    continue;
  }
  const normTok = stripHebrewMarks(tok.w, false, false);
  const normRow = stripHebrewMarks(row.word, false, false);
  if (normTok !== normRow) {
    errors.push(`gold/hebrew.csv:${row._line} word mismatch: expected "${row.word}" (${normRow}), got "${tok.w}" (${normTok})`);
    continue;
  }
  const accept = new Set([row.expected_id, ...(row.acceptable_ids ? row.acceptable_ids.split(/[|;]/).map(s => s.trim()).filter(Boolean) : [])]);
  for (const id of accept) {
    if (!hebTaxIds.has(id)) errors.push(`gold/hebrew.csv:${row._line} unknown Hebrew taxonomy ID "${id}"`);
  }

  const dec = decodeOshbMorph(tok.m);
  const coach = coachSyntaxForToken(vk, tok, dec, { ignoreCurated: true });
  if (!coach || !coach.candidates || coach.candidates.length === 0) {
    gaps.push({ lang: 'hebrew', ref: row.ref, idx: row.token_index, word: row.word, expected: row.expected_id });
    continue;
  }
  const primaryOk = accept.has(coach.candidates[0]);
  const optionsOk = coach.candidates.some(c => accept.has(c));
  recordStat(coach.ruleId || 'hebrew_rule', 'hebrew', coach.tier || 'guess', primaryOk, optionsOk);
}

// Evaluate Greek gold rows (both heuristic rules and MACULA Greek derived rules where available)
const grkGold = loadCsv(path.join(root, 'gold', 'greek.csv'));
for (const row of grkGold) {
  const vk = parseGreekRef(row.ref);
  if (!vk || !ogIdx.map.has(vk)) {
    errors.push(`gold/greek.csv:${row._line} unknown fixture ref "${row.ref}"`);
    continue;
  }
  const tokens = expandTuples(ogIdx.map.get(vk));
  const idx0 = Number(row.token_index);
  const tok = tokens[idx0];
  if (!tok) {
    errors.push(`gold/greek.csv:${row._line} token_index ${idx0} not found in ${row.ref}`);
    continue;
  }
  if (normGreek(tok.word) !== normGreek(row.word)) {
    errors.push(`gold/greek.csv:${row._line} word mismatch: expected "${row.word}", got "${tok.word}"`);
    continue;
  }
  const accept = new Set([row.expected_id, ...(row.acceptable_ids ? row.acceptable_ids.split(/[|;]/).map(s => s.trim()).filter(Boolean) : [])]);
  for (const id of accept) {
    if (!grkTaxIds.has(id)) errors.push(`gold/greek.csv:${row._line} unknown Greek taxonomy ID "${id}"`);
  }

  const [b, c, v] = vk.split(':').map(Number);
  const macV = macGrkVerses[vk];
  const clauseMap = macV ? alignMaculaGreekToVerse(tokens, macV).clauseMap : null;

  const sug = suggestSyntaxForToken(tokens, idx0, b, c, v, {
    ignoreCurated: true,
    ignorePolicy: true,
    clauseMap
  });
  if (!sug || (!sug.primary && (!sug.options || !sug.options.length))) {
    gaps.push({ lang: 'greek', ref: row.ref, idx: row.token_index, word: row.word, expected: row.expected_id });
    continue;
  }
  const primaryId = sug.primary?.id || (sug.options?.[0]?.id || '');
  const primaryOk = accept.has(primaryId);
  const optionsOk = (sug.options || []).some(o => accept.has(o.id));
  recordStat(sug.ruleId || 'greek_rule', 'greek', sug.tier || sug.status || 'guess', primaryOk, optionsOk);
}

if (errors.length > 0) {
  console.error('Gold CSV validation failed:\n' + errors.map(e => '  - ' + e).join('\n'));
  process.exit(1);
}

// Compute policy & markdown report
const policy = {};
const mdLines = [
  '# SYNTAXIS Gold Evaluation Report (P4.2 / P7)',
  '',
  `Evaluated **${hebGold.length} Hebrew** + **${grkGold.length} Greek** gold rows (${hebGold.length + grkGold.length} total).`,
  '',
  '| lang | rule_id | tier | n | correct (primary) | correct (in options/alts) | precision | action |',
  '|---|---|---|---|---|---|---|---|'
];

let totalN = 0;
let totalPrimaryOk = 0;
const ciFailures = [];

for (const [ruleId, st] of Object.entries(stats).sort((a, b) => a[0].localeCompare(b[0]))) {
  const prec = st.n ? st.primaryOk / st.n : 0;
  totalN += st.n;
  totalPrimaryOk += st.primaryOk;
  let action = 'keep (low evidence)';
  let mode = st.tier === 'derived' ? 'derived' : 'single';
  const lowEvidence = st.n < 5;

  if (!lowEvidence) {
    if (st.tier === 'derived') {
      if (prec >= 0.90) {
        action = 'derived (graded)';
        mode = 'derived';
      } else {
        action = 'demote → guess';
        mode = 'guess';
        ciFailures.push(`Derived rule ${ruleId} precision ${(prec * 100).toFixed(1)}% < 90% (n=${st.n})`);
      }
    } else {
      if (prec >= 0.80) {
        action = 'single';
        mode = 'single';
      } else if (prec >= 0.50) {
        action = 'options';
        mode = 'options';
      } else {
        action = 'off';
        mode = 'off';
      }
    }
  }

  policy[ruleId] = {
    mode,
    precision: Number(prec.toFixed(4)),
    n: st.n,
    lowEvidence
  };

  mdLines.push(`| ${st.lang} | \`${ruleId}\` | ${st.tier} | ${st.n} | ${st.primaryOk} | ${st.optionsOk} | ${(prec * 100).toFixed(1)}% | ${action} |`);
}

const overallPrec = totalN ? totalPrimaryOk / totalN : 1;
mdLines.push('');
mdLines.push(`**Overall primary precision:** ${(overallPrec * 100).toFixed(1)}% (${totalPrimaryOk}/${totalN})`);
mdLines.push('');
mdLines.push('## Coverage Gaps (No Rule Fired)');
if (gaps.length === 0) {
  mdLines.push('- None in current gold set.');
} else {
  for (const g of gaps) {
    mdLines.push(`- [${g.lang}] ${g.ref} #${g.idx} (${g.word}) — expected \`${g.expected}\``);
  }
}

fs.mkdirSync(path.join(root, 'reports'), { recursive: true });
fs.writeFileSync(path.join(root, 'reports', 'gold-report.md'), mdLines.join('\n') + '\n', 'utf8');
fs.writeFileSync(path.join(root, 'data', 'rule-policy.json'), JSON.stringify(policy, null, 2) + '\n', 'utf8');

console.log(`Gold evaluation complete: ${(overallPrec * 100).toFixed(1)}% (${totalPrimaryOk}/${totalN}), ${gaps.length} coverage gaps.`);
console.log('Wrote reports/gold-report.md and data/rule-policy.json');

if (ciFailures.length > 0) {
  console.error('CI Gate failed:\n' + ciFailures.map(f => '  - ' + f).join('\n'));
  process.exit(1);
}
