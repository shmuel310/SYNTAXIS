/**
 * P3.1 Migration script: builds data/references.json from existing taxonomy & curated JSONs
 * and attaches canonical `refs: ["WORK:key", ...]` arrays to every entry.
 * Run once: node scripts/migrate-refs.mjs
 */
import fs from 'node:fs';

const works = {
  WALLACE: { title: 'Greek Grammar Beyond the Basics', author: 'Wallace', edition: '1996' },
  GD:      { title: 'Going Deeper with New Testament Greek', author: 'Köstenberger, Merkle, Plummer', edition: '2nd, 2020' },
  PORTER:  { title: 'Idioms of the Greek New Testament', author: 'Porter', edition: '2nd, 1994' },
  AC:      { title: 'A Guide to Biblical Hebrew Syntax', author: 'Arnold & Choi', edition: '2nd, 2018' },
  IBHS:    { title: 'An Introduction to Biblical Hebrew Syntax', author: "Waltke & O'Connor", edition: '1990' },
  JM:      { title: 'A Grammar of Biblical Hebrew', author: 'Joüon–Muraoka', edition: '2006' },
  MOUNCE:  { title: 'Basics of Biblical Greek Grammar', author: 'Mounce', edition: '4th, 2019' },
  PV:      { title: 'Basics of Biblical Hebrew Grammar', author: 'Pratico & Van Pelt', edition: '3rd, 2019' }
};

const refs = {};

function addRef(id, work, loc) {
  const cleanLoc = String(loc || '').trim();
  if (!cleanLoc) return null;
  if (!refs[id]) {
    refs[id] = { work, loc: cleanLoc, verified: false, verifiedBy: '', verifiedOn: '' };
  }
  return id;
}

// 1. Greek taxonomy
const grkTax = JSON.parse(fs.readFileSync('data/greek-taxonomy.json', 'utf8'));
for (const domObj of Object.values(grkTax)) {
  for (const item of domObj.items || []) {
    const ids = [];
    if (item.gg) {
      const id = addRef(`WALLACE:${item.id}`, 'WALLACE', item.gg);
      if (id) ids.push(id);
    }
    if (item.gd) {
      const id = addRef(`GD:${item.id}`, 'GD', item.gd);
      if (id) ids.push(id);
    }
    if (item.porter) {
      const id = addRef(`PORTER:${item.id}`, 'PORTER', item.porter);
      if (id) ids.push(id);
    }
    item.refs = ids;
  }
}
fs.writeFileSync('data/greek-taxonomy.json', JSON.stringify(grkTax, null, 2) + '\n');

// 2. Greek curated
const grkCur = JSON.parse(fs.readFileSync('data/greek-curated.json', 'utf8'));
for (const [key, entry] of Object.entries(grkCur)) {
  const safeKey = key.replace(/:/g, '_');
  const ids = [];
  const raw = String(entry.textbookRef || '');
  const parts = raw.split(';').map(s => s.trim()).filter(Boolean);
  for (const p of parts) {
    if (/wallace|ggbb/i.test(p)) {
      const loc = p.replace(/^.*?(?:wallace|ggbb)\s*/i, '').trim() || p;
      const id = addRef(`WALLACE:cur_${safeKey}`, 'WALLACE', loc);
      if (id) ids.push(id);
    } else if (/porter|idioms/i.test(p)) {
      const loc = p.replace(/^.*?(?:porter|idioms)[,\s]*/i, '').trim() || p;
      const id = addRef(`PORTER:cur_${safeKey}`, 'PORTER', loc);
      if (id) ids.push(id);
    } else if (/gdntg|going deeper/i.test(p)) {
      const loc = p.replace(/^.*?(?:gdntg|going deeper)[,\s]*/i, '').trim() || p;
      const id = addRef(`GD:cur_${safeKey}`, 'GD', loc);
      if (id) ids.push(id);
    }
  }
  if (ids.length === 0 && entry.primary) {
    if (refs[`WALLACE:${entry.primary}`]) ids.push(`WALLACE:${entry.primary}`);
  }
  entry.refs = [...new Set(ids)];
}
fs.writeFileSync('data/greek-curated.json', JSON.stringify(grkCur, null, 2) + '\n');

// 3. Hebrew taxonomy
const hebTax = JSON.parse(fs.readFileSync('data/hebrew-taxonomy.json', 'utf8'));
for (const item of hebTax) {
  const ids = [];
  const raw = typeof item.refs === 'string' ? item.refs : (item.refsText || '');
  if (raw) {
    item.refsText = raw;
    const parts = raw.split(';').map(s => s.trim()).filter(Boolean);
    for (const p of parts) {
      if (/^a&c|arnold/i.test(p)) {
        const loc = p.replace(/^(?:a&c|arnold\s*&\s*choi)\s*/i, '').trim() || p;
        const id = addRef(`AC:${item.id}`, 'AC', loc);
        if (id) ids.push(id);
      } else if (/^ibhs|waltke/i.test(p)) {
        const loc = p.replace(/^ibhs\s*/i, '').trim() || p;
        const id = addRef(`IBHS:${item.id}`, 'IBHS', loc);
        if (id) ids.push(id);
      } else if (/^jm|joüon/i.test(p)) {
        const loc = p.replace(/^jm\s*/i, '').trim() || p;
        const id = addRef(`JM:${item.id}`, 'JM', loc);
        if (id) ids.push(id);
      }
    }
  }
  item.refs = [...new Set(ids)];
}
fs.writeFileSync('data/hebrew-taxonomy.json', JSON.stringify(hebTax, null, 2) + '\n');

// 4. Hebrew curated
const hebCur = JSON.parse(fs.readFileSync('data/hebrew-curated.json', 'utf8'));
for (const [key, entry] of Object.entries(hebCur)) {
  const ids = [];
  if (entry.syntaxId) {
    for (const w of ['AC', 'IBHS', 'JM']) {
      if (refs[`${w}:${entry.syntaxId}`]) ids.push(`${w}:${entry.syntaxId}`);
    }
  }
  entry.refs = [...new Set(ids)];
}
fs.writeFileSync('data/hebrew-curated.json', JSON.stringify(hebCur, null, 2) + '\n');

// 5. Seed elementary grammar chapter refs used by P5.2 confusions.json
addRef('MOUNCE:ch16', 'MOUNCE', 'Ch. 16 (Present Active Indicative)');
addRef('MOUNCE:ch21', 'MOUNCE', 'Ch. 21 (Imperfect Indicative)');
addRef('MOUNCE:ch22', 'MOUNCE', 'Ch. 22 (Second Aorist)');
addRef('MOUNCE:ch23', 'MOUNCE', 'Ch. 23 (First Aorist & Future Passive)');
addRef('MOUNCE:ch24', 'MOUNCE', 'Ch. 24 (Aorist & Future Passive)');
addRef('MOUNCE:ch25', 'MOUNCE', 'Ch. 25 (Perfect Indicative)');
addRef('MOUNCE:ch31', 'MOUNCE', 'Ch. 31 (Subjunctive Mood)');
addRef('PV:ch10', 'PV', 'Ch. 10 (Construct Chain)');
addRef('PV:ch13', 'PV', 'Ch. 13 (Qal Perfect)');
addRef('PV:ch15', 'PV', 'Ch. 15 (Qal Imperfect)');
addRef('PV:ch17', 'PV', 'Ch. 17 (Wayyiqtol)');
addRef('PV:ch24', 'PV', 'Ch. 24 (Niphal Stem)');
addRef('PV:ch26', 'PV', 'Ch. 26 (Piel Stem)');
addRef('PV:ch28', 'PV', 'Ch. 28 (Hiphil Stem)');
addRef('PV:ch33', 'PV', 'Ch. 33 (Hollow / Weak Verbs)');

fs.writeFileSync('data/references.json', JSON.stringify({ works, refs }, null, 2) + '\n');
console.log(`Generated data/references.json with ${Object.keys(works).length} works and ${Object.keys(refs).length} ref entries.`);
