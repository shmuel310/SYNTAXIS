#!/usr/bin/env node
import { initNodeXml } from '../src/shared/xml.js';
await initNodeXml();
/**
 * Summary script listing cross-source morphology disagreement rates per fixture book (P3.2).
 * - Hebrew: OSHB vs MACULA Hebrew
 * - Greek: OpenGNT vs MorphGNT SBLGNT
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseOshbXmlBook, parseMaculaXmlChapter, mergeOshbAndMacula } from '../src/hebrew/data-load.js';
import { indexOpenGntCsv, expandTuples, parseMorphGntBook, annotateMorphGntDisagreements } from '../src/greek/data-load.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const fixDir = path.join(root, 'test', 'fixtures');

console.log('=== Cross-Source Morphology Disagreement Summary (P3.2) ===\n');

const hebrewPairs = [
  { name: 'Ruth 1', osis: 'Ruth', id: 'rut', oshb: 'oshb-Ruth-01.xml', macula: '08-Rut-001-lowfat.xml', ch: 1 },
  { name: 'Genesis 1', osis: 'Gen', id: 'gen', oshb: 'oshb-Gen-01.xml', macula: '01-Gen-001-lowfat.xml', ch: 1 },
  { name: 'Psalm 23', osis: 'Ps', id: 'psa', oshb: 'oshb-Ps-23.xml', macula: '19-Psa-023-lowfat.xml', ch: 23 }
];

console.log('Hebrew (OSHB vs MACULA Hebrew):');
for (const pair of hebrewPairs) {
  const oshbXml = fs.readFileSync(path.join(fixDir, pair.oshb), 'utf8');
  const macXml = fs.readFileSync(path.join(fixDir, pair.macula), 'utf8');
  const oshbVerses = parseOshbXmlBook(oshbXml, pair.osis, pair.ch);
  const macCh = parseMaculaXmlChapter(macXml);
  const merged = mergeOshbAndMacula(pair.id, pair.ch, oshbVerses, macCh);
  let total = 0;
  let disagree = 0;
  const examples = [];
  for (const [vNum, vData] of Object.entries(merged.verses)) {
    for (const tok of vData.t) {
      total++;
      if (tok.sourcesDisagree) {
        disagree++;
        if (examples.length < 3) {
          examples.push(`${pair.name}:${vNum}#${tok.i} ${tok.w} (OSHB=${tok.m} vs MACULA=${tok.morphAlt})`);
        }
      }
    }
  }
  const pct = total ? ((disagree / total) * 100).toFixed(1) : '0.0';
  console.log(`  ${pair.name}: ${disagree}/${total} tokens (${pct}%)`);
  for (const ex of examples) console.log(`    e.g. ${ex}`);
}

console.log('\nGreek (OpenGNT vs MorphGNT SBLGNT):');
const ogCsv = fs.readFileSync(path.join(fixDir, 'opengnt-slice.csv'), 'utf8');
const ogIdx = indexOpenGntCsv(ogCsv);
const greekFixtures = [
  { name: 'John (slice)', bookId: 43, file: 'morphgnt-Jn-slice.txt' },
  { name: 'Ephesians (slice)', bookId: 49, file: 'morphgnt-Eph-slice.txt' },
  { name: 'Philippians (slice)', bookId: 50, file: 'morphgnt-Php-slice.txt' },
  { name: '1 Peter (slice)', bookId: 60, file: 'morphgnt-1Pe-slice.txt' },
  { name: '1 John (slice)', bookId: 62, file: 'morphgnt-1Jn-04.txt' }
];

for (const gf of greekFixtures) {
  const mgText = fs.readFileSync(path.join(fixDir, gf.file), 'utf8');
  const mgBook = parseMorphGntBook(mgText);
  let total = 0;
  let aligned = 0;
  let disagree = 0;
  const examples = [];
  for (const [vk, tuples] of ogIdx.map.entries()) {
    const [bStr] = vk.split(':');
    if (Number(bStr) !== gf.bookId) continue;
    const mgWords = mgBook[vk];
    if (!mgWords) continue;
    const tokens = expandTuples(tuples);
    const stats = annotateMorphGntDisagreements(tokens, mgWords);
    total += stats.total;
    aligned += stats.aligned;
    disagree += stats.disagreements;
    for (const tok of tokens) {
      if (tok.sourcesDisagree && examples.length < 3) {
        examples.push(`${vk}#${tok.word} (${tok.rmac} vs MorphGNT ${tok.morphAltCode})`);
      }
    }
  }
  const pct = aligned ? ((disagree / aligned) * 100).toFixed(1) : '0.0';
  console.log(`  ${gf.name}: ${disagree}/${aligned} aligned tokens (${pct}%), alignment ${aligned}/${total}`);
  for (const ex of examples) console.log(`    e.g. ${ex}`);
}
