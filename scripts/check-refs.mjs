/**
 * P3.1 Reference validator (npm run refs).
 * Fails if any ref ID used in taxonomy, curated, or confusions files is missing from data/references.json.
 * Warns (does not fail) on unverified refs and prints % verified.
 */
import fs from 'node:fs';

const refFile = JSON.parse(fs.readFileSync('data/references.json', 'utf8'));
const works = refFile.works || {};
const refs = refFile.refs || {};

const usedIds = new Set();
const missing = [];

function checkIds(sourceLabel, ids) {
  for (const id of ids || []) {
    usedIds.add(id);
    if (!refs[id]) {
      missing.push(`${sourceLabel} -> ${id}`);
    } else if (!works[refs[id].work]) {
      missing.push(`${sourceLabel} -> ${id} (unknown work: ${refs[id].work})`);
    }
  }
}

const grkTax = JSON.parse(fs.readFileSync('data/greek-taxonomy.json', 'utf8'));
for (const [dom, domObj] of Object.entries(grkTax)) {
  for (const item of domObj.items || []) {
    checkIds(`greek-taxonomy:${dom}.${item.id}`, item.refs);
  }
}

const grkCur = JSON.parse(fs.readFileSync('data/greek-curated.json', 'utf8'));
for (const [k, entry] of Object.entries(grkCur)) {
  checkIds(`greek-curated:${k}`, entry.refs);
}

const hebTax = JSON.parse(fs.readFileSync('data/hebrew-taxonomy.json', 'utf8'));
for (const item of hebTax) {
  checkIds(`hebrew-taxonomy:${item.id}`, item.refs);
}

const hebCur = JSON.parse(fs.readFileSync('data/hebrew-curated.json', 'utf8'));
for (const [k, entry] of Object.entries(hebCur)) {
  checkIds(`hebrew-curated:${k}`, entry.refs);
}

if (fs.existsSync('data/confusions.json')) {
  const conf = JSON.parse(fs.readFileSync('data/confusions.json', 'utf8'));
  for (let i = 0; i < conf.length; i++) {
    if (conf[i].ref) checkIds(`confusions[${i}]`, [conf[i].ref]);
  }
}

const allEntries = Object.entries(refs);
const verifiedCount = allEntries.filter(([, v]) => v.verified).length;
const pct = allEntries.length ? ((verifiedCount / allEntries.length) * 100).toFixed(1) : '0.0';

console.log(`SYNTAXIS Reference Check: ${allEntries.length} total refs, ${usedIds.size} referenced, ${verifiedCount} verified (${pct}%).`);

if (missing.length > 0) {
  console.error(`ERROR: ${missing.length} missing reference ID(s):`);
  for (const m of missing) console.error('  -', m);
  process.exit(1);
}

if (verifiedCount < allEntries.length) {
  console.warn(`WARN: ${allEntries.length - verifiedCount} reference(s) are still unverified (open ?admin=1 to verify against print grammars).`);
}
console.log('OK: 0 missing reference IDs.');
