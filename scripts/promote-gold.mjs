#!/usr/bin/env node
/**
 * P4.3: Promote validated gold/*.csv rows into data/hebrew-curated.json and data/greek-curated.json
 * as `checked` entries. Dry-run by default; pass `--write` to update the JSON files.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const doWrite = process.argv.includes('--write');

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
  return lines.slice(1).map(line => {
    const cols = parseCsvLine(line);
    const row = {};
    headers.forEach((h, i) => { row[h.trim()] = (cols[i] || '').trim(); });
    return row;
  });
}

const HEB_BOOKS = { ruth: 'rut', rut: 'rut', gen: 'gen', genesis: 'gen', ps: 'psa', psa: 'psa', psalm: 'psa', psalms: 'psa' };
const GRK_BOOKS = {
  matt: 40, matthew: 40, john: 43, rom: 45, romans: 45, eph: 49, ephesians: 49,
  phil: 50, philippians: 50, '1 pet': 60, '1pet': 60, '1 john': 62, '1john': 62
};

// Promote Hebrew
const hebCurPath = path.join(root, 'data', 'hebrew-curated.json');
const hebCur = JSON.parse(fs.readFileSync(hebCurPath, 'utf8'));
let hebAdded = 0;
for (const row of loadCsv(path.join(root, 'gold', 'hebrew.csv'))) {
  const m = row.ref.match(/^([A-Za-z]+)\s+(\d+):(\d+)$/);
  if (!m) continue;
  const bid = HEB_BOOKS[m[1].toLowerCase()];
  if (!bid) continue;
  const key = `${bid}:${Number(m[2])}:${Number(m[3])}:${Number(row.token_index)}`;
  if (!hebCur[key]) {
    hebCur[key] = {
      syntaxId: row.expected_id,
      alt: row.acceptable_ids ? row.acceptable_ids.split(/[|;]/).map(s => s.trim()).filter(Boolean) : [],
      note: row.note || `Promoted from gold/hebrew.csv (${row.ref})`,
      refs: row.source_ref ? [row.source_ref] : [],
      reviewer: row.entered_by || 'Editorial Review'
    };
    hebAdded++;
  }
}

// Promote Greek
const grkCurPath = path.join(root, 'data', 'greek-curated.json');
const grkCur = JSON.parse(fs.readFileSync(grkCurPath, 'utf8'));
let grkAdded = 0;
for (const row of loadCsv(path.join(root, 'gold', 'greek.csv'))) {
  const m = row.ref.match(/^([1-3]?\s*[A-Za-z]+)\s+(\d+):(\d+)$/);
  if (!m) continue;
  const bid = GRK_BOOKS[m[1].toLowerCase().replace(/\s+/g, ' ').trim()];
  if (!bid) continue;
  const key = `${bid}:${Number(m[2])}:${Number(m[3])}:${Number(row.token_index)}`;
  if (!grkCur[key]) {
    grkCur[key] = {
      primary: row.expected_id,
      alts: row.acceptable_ids ? row.acceptable_ids.split(/[|;]/).map(s => s.trim()).filter(Boolean) : [],
      note: row.note || `Promoted from gold/greek.csv (${row.ref})`,
      refs: row.source_ref ? [row.source_ref] : [],
      reviewer: row.entered_by || 'Editorial Review',
      disputed: false
    };
    grkAdded++;
  }
}

if (doWrite) {
  fs.writeFileSync(hebCurPath, JSON.stringify(hebCur, null, 2) + '\n', 'utf8');
  fs.writeFileSync(grkCurPath, JSON.stringify(grkCur, null, 2) + '\n', 'utf8');
  console.log(`Promoted ${hebAdded} Hebrew + ${grkAdded} Greek gold rows into curated JSON files.`);
} else {
  console.log(`[dry-run] Would promote ${hebAdded} Hebrew + ${grkAdded} Greek gold rows. Pass --write to apply.`);
}
