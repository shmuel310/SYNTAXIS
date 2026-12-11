import { initNodeXml } from '../src/shared/xml.js';
await initNodeXml();
/**
 * P3: References table & cross-source morphology check tests.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { setReferencesData, resolveRef, formatRef, formatRefsListHtml } from '../src/shared/refs.js';
import { parseOshbXmlBook, parseMaculaXmlChapter, mergeOshbAndMacula } from '../src/hebrew/data-load.js';
import { decodeOshbMorph } from '../src/hebrew/morph.js';
import { evaluateWordWork } from '../src/hebrew/grade.js';
import { indexOpenGntCsv, expandTuples, parseMorphGntBook, annotateMorphGntDisagreements } from '../src/greek/data-load.js';
import { evaluateMorphMatch } from '../src/greek/grade.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const fixDir = path.join(root, 'test', 'fixtures');

test('P3.1: references.json loads cleanly and formats verified vs unverified refs', () => {
  const refsData = JSON.parse(fs.readFileSync(path.join(root, 'data', 'references.json'), 'utf8'));
  setReferencesData(refsData);
  const total = Object.keys(refsData.refs).length;
  assert.ok(total > 400, `Expected >400 ref entries, got ${total}`);
  const firstId = Object.keys(refsData.refs)[0];
  const resolved = resolveRef(firstId);
  assert.ok(resolved && !resolved.missing);
  const formatted = formatRef(firstId);
  assert.ok(formatted.length > 0);
  const missing = resolveRef('NONEXISTENT:foo');
  assert.equal(missing.missing, true);
  assert.ok(formatRefsListHtml([firstId]).includes('unverified'));
});

test('P3.2: Hebrew OSHB vs MACULA morphology disagreement in Ruth 1 is detected and graded leniently', () => {
  const oshbXml = fs.readFileSync(path.join(fixDir, 'oshb-Ruth-01.xml'), 'utf8');
  const macXml = fs.readFileSync(path.join(fixDir, '08-Rut-001-lowfat.xml'), 'utf8');
  const oshbVerses = parseOshbXmlBook(oshbXml, 'Ruth', 1);
  const macCh = parseMaculaXmlChapter(macXml);
  const merged = mergeOshbAndMacula('rut', 1, oshbVerses, macCh);

  const disagreed = [];
  for (const [vNum, vData] of Object.entries(merged.verses)) {
    for (const tok of vData.t) {
      if (tok.sourcesDisagree) disagreed.push({ vNum, tok });
    }
  }
  assert.ok(disagreed.length > 0, 'Expected at least one OSHB vs MACULA morphology disagreement in Ruth 1');

  // Verify lenient grading accepts MACULA alternative decoding
  const sample = disagreed[0].tok;
  assert.ok(sample.morphAlt, 'Disagreed token must carry morphAlt');
  const decPrimary = decodeOshbMorph(sample.m);
  const decAlt = decodeOshbMorph(sample.morphAlt);
  const wwAlt = {
    pos: decAlt.pos,
    binyan: decAlt.binyan,
    conj: decAlt.conj,
    person: decAlt.person,
    gender: decAlt.gender,
    number: decAlt.number,
    state: decAlt.state,
    hasWaw: decAlt.hasWaw,
    hasDef: decAlt.hasDef,
    hasPrep: decAlt.hasPrep,
    hasSuffix: decAlt.hasSuffix
  };
  const grade = evaluateWordWork(sample, decPrimary, wwAlt, null);
  assert.ok(grade.correct === grade.total, `Expected MACULA alt parsing to be accepted as correct (${grade.correct}/${grade.total})`);
});

test('P3.2: Greek OpenGNT vs MorphGNT alignment and deponent/middle lenient grading', () => {
  const ogCsv = fs.readFileSync(path.join(fixDir, 'opengnt-slice.csv'), 'utf8');
  const ogIdx = indexOpenGntCsv(ogCsv);
  const mgText = fs.readFileSync(path.join(fixDir, 'morphgnt-1Jn-04.txt'), 'utf8');
  const mgBook = parseMorphGntBook(mgText);

  const verseToks = expandTuples(ogIdx.map.get('62:4:8'));
  assert.ok(verseToks && verseToks.length > 0);
  const stats = annotateMorphGntDisagreements(verseToks, mgBook['62:4:8']);
  assert.equal(stats.aligned, verseToks.length, '1 John 4:8 should align 100% between OpenGNT and MorphGNT');

  // Synthetic deponent/middle cross-source test: OpenGNT says Middle Deponent, MorphGNT says Middle
  const actual = { pos: 'Verb', tense: 'Present', voice: 'Middle Deponent', mood: 'Indicative', person: '3rd', number: 'Singular', caseVal: '-', gender: '-' };
  const altActual = { pos: 'Verb', tense: 'Present', voice: 'Middle', mood: 'Indicative', person: '3rd', number: 'Singular', caseVal: '-', gender: '-' };

  const resPrimary = evaluateMorphMatch({ pos: 'Verb', tense: 'Present', voice: 'Middle Deponent', mood: 'Indicative', person: '3rd', number: 'Singular' }, actual, altActual);
  const resAlt = evaluateMorphMatch({ pos: 'Verb', tense: 'Present', voice: 'Middle', mood: 'Indicative', person: '3rd', number: 'Singular' }, actual, altActual);
  assert.equal(resPrimary.allCorrect, true, 'Primary source voice must be accepted');
  assert.equal(resAlt.allCorrect, true, 'Alternative source voice must be accepted');
  assert.equal(resAlt.usedAltSource, true, 'Should record usedAltSource when matching alt source');
});
