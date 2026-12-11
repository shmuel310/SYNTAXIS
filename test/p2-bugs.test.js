import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { initNodeXml } from '../src/shared/xml.js';
import { parseOshbXmlBook, parseMaculaXmlChapter, mergeOshbAndMacula } from '../src/hebrew/data-load.js';
import { decodeOshbMorph } from '../src/hebrew/morph.js';
import { coachSyntaxForToken, setHebrewCurated } from '../src/hebrew/coach.js';
import { indexOpenGntCsv, expandTuples } from '../src/greek/data-load.js';
import { decodeRMAC } from '../src/greek/rmac.js';
import { suggestSyntaxForToken, setGreekCurated, setGreekTaxonomy } from '../src/greek/engine.js';

const hebCurated = JSON.parse(fs.readFileSync('data/hebrew-curated.json', 'utf8'));
const grkCurated = JSON.parse(fs.readFileSync('data/greek-curated.json', 'utf8'));
const grkTax = JSON.parse(fs.readFileSync('data/greek-taxonomy.json', 'utf8'));
setHebrewCurated(hebCurated);
setGreekCurated(grkCurated);
setGreekTaxonomy(grkTax);

test('P2.1: Hebrew role inheritance gives role only to head and marks genitive dependents', async () => {
  await initNodeXml();
  const oshbV = parseOshbXmlBook(fs.readFileSync('test/fixtures/oshb-Ruth-01.xml', 'utf8'), 'Ruth', 1);
  const macV = parseMaculaXmlChapter(fs.readFileSync('test/fixtures/08-Rut-001-lowfat.xml', 'utf8'));
  const merged = mergeOshbAndMacula(8, 1, oshbV, macV);

  // Ruth 1:1 מוֹאָב (in שְׂדֵי מוֹאָב) should be dep:'gen' and NOT have rl:'adv'
  const v1 = merged.verses['8:1:1'].t;
  const moab = v1.find(t => t.hl === 'מוֹאָב');
  assert.ok(moab, 'Expected מוֹאָב in Ruth 1:1');
  assert.equal(moab.dep, 'gen', 'מוֹאָב in construct chain should have dep="gen"');
  assert.notEqual(moab.rl, 'adv', 'מוֹאָב must not inherit adv role');

  // Ruth 1:2 שֵׁם keeps s; הָאִישׁ and אִשְׁתּוֹ get dep:'gen' and no 's' role
  const v2 = merged.verses['8:1:2'].t;
  const shem = v2.find(t => t.i === 1);
  const haIsh = v2.find(t => t.i === 2);
  const ishto = v2.find(t => t.i === 5);
  assert.equal(shem.rl, 's', 'Head noun שֵׁם keeps subject role s');
  assert.equal(haIsh.dep, 'gen', 'הָאִישׁ in construct chain gets dep="gen"');
  assert.equal(haIsh.rl, '', 'הָאִישׁ must not inherit subject role s');
  assert.equal(ishto.dep, 'gen', 'אִשְׁתּוֹ in construct chain gets dep="gen"');
  assert.equal(ishto.rl, '', 'אִשְׁתּוֹ must not inherit subject role s');

  // Coach for genitive dependent returns construct-chain candidates
  const haIshCoach = coachSyntaxForToken('8:1:2', haIsh, decodeOshbMorph(haIsh.m), { ignoreCurated: true });
  assert.deepEqual(haIshCoach.candidates, ['nom_cs_poss', 'nom_cs_loc', 'nom_cs_attrib', 'nom_cs_subj_obj']);
});

test('P2.2: Hebrew predicate role (p) coaches nom_predicate primary', () => {
  const tok = { i: 3, w: 'רֹעִי', m: 'HNcmsc/Sp1cs', hl: 'רָעָה', rl: 'p', dep: '', mp: [] };
  const dec = decodeOshbMorph('HNcmsa');
  const coach = coachSyntaxForToken('19:23:1', tok, dec, { ignoreCurated: true });
  assert.equal(coach.candidates[0], 'nom_predicate');
  assert.ok(coach.candidates.includes('clause_verbless'));
});

test('P2.3: Hebrew preposition detection checks R-part lemma only and adds prefixed prep secondary card', async () => {
  await initNodeXml();
  // בֵּין must NOT trigger prep_b_loc_temp
  const bein = { i: 1, w: 'בֵּין', m: 'HR', hl: 'בֵּין', rl: 'pp', mp: [['בֵּין', 'R', 'בֵּין', '0996']] };
  const beinCoach = coachSyntaxForToken('1:1:4', bein, decodeOshbMorph(bein.m), { ignoreCurated: true });
  assert.ok(!beinCoach.candidates.includes('prep_b_loc_temp'), 'בֵּין must not match prep_b_loc_temp');

  // לִפְנֵי must NOT trigger prep_l_dat
  const lifnei = { i: 1, w: 'לִפְנֵי', m: 'HR', hl: 'לִפְנֵי', rl: 'pp', mp: [['לִפְנֵי', 'R', 'לִפְנֵי', '6440']] };
  const lifneiCoach = coachSyntaxForToken('1:1:1', lifnei, decodeOshbMorph(lifnei.m), { ignoreCurated: true });
  assert.ok(!lifneiCoach.candidates.includes('prep_l_dat'), 'לִפְנֵי must not match prep_l_dat');

  // Ruth 1:1 בִּימֵי carries prefixed בְּ -> secondary card prefixedPrep
  const oshbV = parseOshbXmlBook(fs.readFileSync('test/fixtures/oshb-Ruth-01.xml', 'utf8'), 'Ruth', 1);
  const macV = parseMaculaXmlChapter(fs.readFileSync('test/fixtures/08-Rut-001-lowfat.xml', 'utf8'));
  const merged = mergeOshbAndMacula(8, 1, oshbV, macV);
  const bimei = merged.verses['8:1:1'].t[1]; // בִּימֵי
  const bimeiCoach = coachSyntaxForToken('8:1:1', bimei, decodeOshbMorph(bimei.m), { ignoreCurated: true });
  assert.ok(bimeiCoach.prefixedPrep, 'בִּימֵי should expose secondary prefixedPrep card');
  assert.equal(bimeiCoach.prefixedPrep.prepId, 'prep_b_loc_temp');
});

test('P2.4: Greek ἵνα scan respects subordinators and runs Rule 3 before ἵνα fallback', () => {
  // John 3:16 ἔχῃ still gets subj_purpose (coordinated by ἀλλά)
  const csvText = fs.readFileSync('test/fixtures/opengnt-slice.csv', 'utf8');
  const { map } = indexOpenGntCsv(csvText);
  const jn316 = expandTuples(map.get('43:3:16'));
  const echeIdx = jn316.findIndex(t => t.word === 'ἔχῃ');
  const sugJn = suggestSyntaxForToken(jn316, echeIdx, 43, 3, 16, { ignoreCurated: true });
  assert.equal(sugJn.primary.id, 'subj_purpose');

  // Synthetic clause: ἵνα ... , ἐάν τις ἔλθῃ -> ἐάν is in current clause so must be subj_cond, NOT subj_purpose!
  const mk = (word, lemma, rmac, clause, pmPost = '') => ({
    word, lemma, rmac, clause, pmPost, morph: decodeRMAC(rmac)
  });
  const synth = [
    mk('ἵνα', 'ἵνα', 'CONJ', 'c1'),
    mk('πιστεύσητε', 'πιστεύω', 'V-AAS-2P', 'c1', ','),
    mk('ἐὰν', 'ἐάν', 'COND', 'c2'),
    mk('τις', 'τις', 'X-NSM', 'c2'),
    mk('ἔλθῃ', 'ἔρχομαι', 'V-2AAS-3S', 'c2', '.')
  ];
  const sugSynth = suggestSyntaxForToken(synth, 4, 99, 1, 1, { ignoreCurated: true });
  assert.equal(sugSynth.primary.id, 'subj_cond', 'ἐάν in current clause must take precedence over earlier ἵνα');
});

test('P2.5: Greek deliberative detection scopes to current sentence and allows 1st singular', () => {
  const mk = (word, lemma, rmac, clause, pmPost = '') => ({
    word, lemma, rmac, clause, pmPost, morph: decodeRMAC(rmac)
  });
  // Sentence 1 is a question; Sentence 2 has 1st plural hortatory with period -> must NOT be deliberative!
  const twoSents = [
    mk('Τί', 'τίς', 'I-ASN', 'c1'),
    mk('λέγεις', 'λέγω', 'V-PAI-2S', 'c1', ';'),
    mk('ἀγαπῶμεν', 'ἀγαπάω', 'V-PAS-1P', 'c2'),
    mk('ἀλλήλους', 'ἀλλήλων', 'C-APM', 'c2', '.')
  ];
  const sugHort = suggestSyntaxForToken(twoSents, 2, 99, 1, 2, { ignoreCurated: true });
  assert.equal(sugHort.primary.id, 'subj_hort', 'Hortatory in declarative sentence after a question must not become deliberative');

  // 1st singular deliberative: τί ποιήσω;
  const delib1s = [
    mk('τί', 'τίς', 'I-ASN', 'c1'),
    mk('ποιήσω', 'ποιέω', 'V-AAS-1S', 'c1', ';')
  ];
  const sugDelib1s = suggestSyntaxForToken(delib1s, 1, 99, 1, 3, { ignoreCurated: true });
  assert.equal(sugDelib1s.primary.id, 'subj_delib', '1st singular subjunctive in question must be deliberative');
});

test('P2.7: data/sources.json pins commit SHAs and parserVersion >= 2', () => {
  const sources = JSON.parse(fs.readFileSync('data/sources.json', 'utf8'));
  for (const key of ['oshb', 'maculaH', 'opengnt', 'morphgnt', 'maculaG']) {
    assert.match(sources[key].ref, /^[0-9a-f]{40}$/, `${key}.ref must be a 40-char pinned SHA`);
  }
  assert.ok(sources.parserVersion >= 2);
});
