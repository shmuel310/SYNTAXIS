import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { initNodeXml } from '../src/shared/xml.js';
import { parseOshbXmlBook, parseMaculaXmlChapter, mergeOshbAndMacula } from '../src/hebrew/data-load.js';
import { decodeOshbMorph } from '../src/hebrew/morph.js';
import { coachSyntaxForToken, setHebrewCurated } from '../src/hebrew/coach.js';
import { indexOpenGntCsv, expandTuples } from '../src/greek/data-load.js';
import { suggestSyntaxForToken, setGreekCurated, setGreekTaxonomy } from '../src/greek/engine.js';

const hebCurated = JSON.parse(fs.readFileSync('data/hebrew-curated.json', 'utf8'));
const grkCurated = JSON.parse(fs.readFileSync('data/greek-curated.json', 'utf8'));
const grkTax = JSON.parse(fs.readFileSync('data/greek-taxonomy.json', 'utf8'));

setHebrewCurated(hebCurated);
setGreekCurated(grkCurated);
setGreekTaxonomy(grkTax);

const MACULA_CLAUSE_TRIAL = {
  '62:4:8': {
    '0': { word: 'ὁ', macula_id: '', clause_id: 'mcl_485', clause_rule: 'DetCL', role: 's' },
    '1': { word: 'μὴ', macula_id: '', clause_id: 'mcl_486', clause_rule: 'ADV-V', role: 'adv' },
    '2': { word: 'ἀγαπῶν', macula_id: '', clause_id: 'mcl_486', clause_rule: 'ADV-V', role: 'v' },
    '3': { word: 'οὐκ', macula_id: '', clause_id: 'mcl_484', clause_rule: '', role: 'adv' },
    '4': { word: 'ἔγνω', macula_id: '', clause_id: 'mcl_484', clause_rule: '', role: 'v' },
    '5': { word: 'τὸν', macula_id: '', clause_id: 'mcl_484', clause_rule: '', role: 'o' },
    '6': { word: 'Θεόν', macula_id: '', clause_id: 'mcl_484', clause_rule: '', role: 'o' },
    '7': { word: 'ὅτι', macula_id: '', clause_id: 'mcl_487', clause_rule: 'sub-CL', role: 'adv' },
    '8': { word: 'ὁ', macula_id: '', clause_id: 'mcl_488', clause_rule: 'S-P-VC', role: 's' },
    '9': { word: 'Θεὸς', macula_id: '', clause_id: 'mcl_488', clause_rule: 'S-P-VC', role: 's' },
    '10': { word: 'ἀγάπη', macula_id: '', clause_id: 'mcl_488', clause_rule: 'S-P-VC', role: 'p' },
    '11': { word: 'ἐστίν', macula_id: '', clause_id: 'mcl_488', clause_rule: 'S-P-VC', role: 'vc' }
  }
};

test('P1: pure engine files have zero document/window references', () => {
  const engineFiles = [
    'src/hebrew/morph.js',
    'src/hebrew/data-load.js',
    'src/hebrew/coach.js',
    'src/hebrew/grade.js',
    'src/greek/rmac.js',
    'src/greek/data-load.js',
    'src/greek/engine.js',
    'src/greek/grade.js'
  ];
  for (const file of engineFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const stripped = content.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, '""');
    assert.equal(/\b(document|window)\b/.test(stripped), false, `${file} must not reference document or window`);
  }
});

test('P1.6: Hebrew modular engine matches current verified snapshot identically', async () => {
  await initNodeXml();
  const baseline = JSON.parse(fs.readFileSync('test/snapshots/hebrew-current.json', 'utf8'));
  const fixtures = [
    [8, 'Ruth', 1, 'test/fixtures/oshb-Ruth-01.xml', 'test/fixtures/08-Rut-001-lowfat.xml'],
    [1, 'Gen', 1, 'test/fixtures/oshb-Gen-01.xml', 'test/fixtures/01-Gen-001-lowfat.xml'],
    [19, 'Ps', 23, 'test/fixtures/oshb-Ps-23.xml', 'test/fixtures/19-Psa-023-lowfat.xml']
  ];
  const actual = {};
  for (const [bookId, osis, ch, oshbPath, macPath] of fixtures) {
    const oshbV = parseOshbXmlBook(fs.readFileSync(oshbPath, 'utf8'), osis, ch);
    const macV = parseMaculaXmlChapter(fs.readFileSync(macPath, 'utf8'));
    const merged = mergeOshbAndMacula(bookId, ch, oshbV, macV);
    for (const [vk, vObj] of Object.entries(merged.verses)) {
      actual[vk] = vObj.t.map(tok => {
        const dec = decodeOshbMorph(tok.m);
        const coach = coachSyntaxForToken(vk, tok, dec);
        return { i: tok.i, w: tok.w, m: tok.m, rl: tok.rl, cl: tok.cl, coach };
      });
    }
  }
  assert.deepStrictEqual(actual, baseline);
});

test('P1.6: Greek modular engine matches current verified snapshot identically', () => {
  const baseline = JSON.parse(fs.readFileSync('test/snapshots/greek-current.json', 'utf8'));
  const csvText = fs.readFileSync('test/fixtures/opengnt-slice.csv', 'utf8');
  const { map } = indexOpenGntCsv(csvText);
  const actual = {};
  for (const [vk, tuples] of map.entries()) {
    const [b, c, v] = vk.split(':').map(Number);
    const tokens = expandTuples(tuples);
    const clauseMap = MACULA_CLAUSE_TRIAL[vk] || null;
    actual[vk] = tokens.map((tok, idx) => {
      const sug = suggestSyntaxForToken(tokens, idx, b, c, v, { clauseMap });
      return { idx, word: tok.word, rmac: tok.rmac, lemma: tok.lemma, sug };
    });
  }
  assert.deepStrictEqual(actual, baseline);
});
