import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parsePassageRef, parseDeepLinkParams } from '../src/shared/refs.js';
import { getDisplayDepth, setDisplayDepth, STORAGE_KEYS } from '../src/shared/storage.js';
import { classifyGreekSalience, getGreekTheologyMeta, setGreekTaxonomy } from '../src/greek/engine.js';
import { classifyHebrewSalience } from '../src/hebrew/morph.js';
import { setConfusionsData, findExegeticalGuardrails } from '../src/shared/confusions.js';
import { buildMarkdownOutline, buildOiaHandoff } from '../src/shared/clause-view.js';

const grkTax = JSON.parse(fs.readFileSync('data/greek-taxonomy.json', 'utf8'));
const hebTax = JSON.parse(fs.readFileSync('data/hebrew-taxonomy.json', 'utf8'));
const confData = JSON.parse(fs.readFileSync('data/confusions.json', 'utf8'));

setGreekTaxonomy(grkTax);
setConfusionsData(confData);

function makeMemoryStorage() {
  const m = new Map();
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: k => m.delete(k),
    get length() { return m.size; },
    key: i => Array.from(m.keys())[i] ?? null
  };
}

test('P8.1: parsePassageRef & parseDeepLinkParams resolve OT/NT deep-links and default to preacher mode', () => {
  const r1 = parsePassageRef('1Jn.4.7-10');
  assert.deepStrictEqual(
    { testament: r1.testament, bookId: r1.bookId, chapter: r1.chapter, verseStart: r1.verseStart, verseEnd: r1.verseEnd },
    { testament: 'nt', bookId: 62, chapter: 4, verseStart: 7, verseEnd: 10 }
  );

  const r2 = parsePassageRef('Eph.2.8-10');
  assert.equal(r2.testament, 'nt');
  assert.equal(r2.bookId, 49);
  assert.equal(r2.chapter, 2);
  assert.equal(r2.verseStart, 8);
  assert.equal(r2.verseEnd, 10);

  const r3 = parsePassageRef('Ruth.1.1');
  assert.equal(r3.testament, 'ot');
  assert.equal(r3.bookId, 8);

  const dlExplicit = parseDeepLinkParams('?ref=1Jn.4.7-10&mode=preacher');
  assert.equal(dlExplicit.mode, 'preacher');
  assert.equal(dlExplicit.ref.bookId, 62);
  assert.equal(dlExplicit.isDeepLink, true);

  const dlDefault = parseDeepLinkParams('?ref=Eph.2.8-10');
  assert.equal(dlDefault.mode, 'preacher');
  assert.equal(dlDefault.explicitMode, null);

  const store = makeMemoryStorage();
  assert.equal(getDisplayDepth(store), 'student');
  setDisplayDepth('structure', store);
  assert.equal(getDisplayDepth(store), 'structure');
  assert.equal(store.getItem(STORAGE_KEYS.DISPLAY_DEPTH), 'structure');
});

test('P8.2: Greek & Hebrew salience classifiers mark high-signal tokens, discourse badges, and unmarked tokens', () => {
  const grkTokens = [
    { word: 'ἀγαπᾶτε', lemma: 'ἀγαπάω', gloss: 'love', morph: { pos: 'Verb', mood: 'Imperative', tense: 'Present' } },
    { word: 'τὸν', lemma: 'ὁ', gloss: 'the', morph: { pos: 'Article' } },
    { word: 'Θεόν', lemma: 'θεός', gloss: 'God', morph: { pos: 'Noun', caseVal: 'Accusative' } },
    { word: 'ἵνα', lemma: 'ἵνα', gloss: 'so that', morph: { pos: 'Conjunction' } },
    { word: 'ζήσητε', lemma: 'ζάω', gloss: 'you may live', morph: { pos: 'Verb', mood: 'Subjunctive', tense: 'Aorist' } }
  ];
  const grkClauses = [
    { id: 'c1', rule: 'V-O', w: [1, 2, 3] },
    { id: 'c2', rule: 'sub-CL', w: [4, 5] }
  ];
  const gSal = classifyGreekSalience(grkTokens, grkClauses, null);
  assert.equal(gSal[0].level, 'high');
  assert.equal(gSal[0].badge, 'COMMAND');
  assert.equal(gSal[1].level, 'low'); // article unmarked
  assert.equal(gSal[3].level, 'high');
  assert.equal(gSal[3].badge, 'PURPOSE');
  assert.equal(gSal[4].level, 'high');

  const hebTokens = [
    { w: 'וַיֹּאמֶר', hl: 'אמר', m: 'HC/Vqw3ms', rl: 'v', g: 'and he said' },
    { w: 'אֱלֹהִים', hl: 'אלהים', m: 'HNcmpa', rl: 's', g: 'God' },
    { w: 'כִּי', hl: 'כי', m: 'HC', rl: 'c', g: 'because' },
    { w: 'טוֹב', hl: 'טוב', m: 'HAamsa', rl: 'p', g: 'good' }
  ];
  const hebClauses = [
    { id: 'cl1', rule: 'V-S', w: [1, 2] },
    { id: 'cl2', rule: 'sub-CL', w: [3, 4] }
  ];
  const hSal = classifyHebrewSalience(hebTokens, hebClauses);
  assert.equal(hSal[0].level, 'high');
  assert.equal(hSal[0].badge, 'FOREGROUND');
  assert.equal(hSal[1].level, 'low');
  assert.equal(hSal[2].level, 'high');
  assert.equal(hSal[2].badge, 'GROUND');
  assert.equal(hSal[3].level, 'high');
  assert.equal(hSal[3].badge, 'NOMINAL');
});

test('P8.3: Markdown Outline & OIA Handoff exporters produce nested valid Markdown', () => {
  const tokens = [
    { idx: 0, displayWord: 'ἀγαπῶμεν', gloss: 'let us love', role: 'v' },
    { idx: 1, displayWord: 'ὅτι', gloss: 'because', role: 'c' },
    { idx: 2, displayWord: 'ὁ', gloss: 'the', role: 's' },
    { idx: 3, displayWord: 'Θεὸς', gloss: 'God', role: 's' },
    { idx: 4, displayWord: 'ἀγάπη', gloss: 'love', role: 'p' },
    { idx: 5, displayWord: 'ἐστίν', gloss: 'is', role: 'vc' }
  ];
  const clauses = [
    { id: 'c1', rule: 'V', w: [1] },
    { id: 'c2', rule: 'sub-CL', w: [2, 3, 4, 5, 6] }
  ];
  const sal = {
    0: { level: 'high', badge: null },
    1: { level: 'high', badge: 'GROUND', badgeTone: 'amber' }
  };
  const outline = buildMarkdownOutline({ verseRef: '1 John 4:8', clauses, tokens, lang: 'grc', depth: 'structure', salienceMap: sal });
  assert.ok(outline.includes('## let us love'), 'Main clause should map to ## heading');
  assert.ok(outline.includes('- **Ground (ὅτι):** because the God love is'), 'Subordinate clause should map to indented bullet with relation');

  const oia = buildOiaHandoff({
    verseRef: '1 John 4:8',
    clause: clauses[1],
    tokens,
    lang: 'grc',
    token: tokens[4],
    salience: { badge: 'GROUND' },
    taxonomyEntry: {
      id: 'nom_predicate',
      name: 'Predicate Nominative',
      theological_stakes: 'Asserts essential quality.',
      interpretive_fork: 'Definite vs qualitative.',
      homiletical_prompt: 'How does this sharpen theology?'
    },
    guardrails: [{ title: 'Anarthrous Noun ≠ Indefinite', warning_en: 'Check qualitative force.' }]
  });
  assert.ok(oia.includes('### OIA Exegetical Note — 1 John 4:8'));
  assert.ok(oia.includes('**Theological Stakes:**'));
  assert.ok(oia.includes('**Interpretive Fork:**'));
  assert.ok(oia.includes('**Exegetical Guardrail (!):**'));
});

test('P8.4: Phase 3 theological taxonomy enrichment (>=30 Greek, 28 Hebrew) & fallacy guardrails', () => {
  let grkEnriched = 0;
  for (const dom of Object.values(grkTax)) {
    for (const item of (dom.items || [])) {
      if (item.theological_stakes && item.interpretive_fork && item.homiletical_prompt) {
        grkEnriched++;
      }
    }
  }
  assert.ok(grkEnriched >= 30, `Expected >= 30 enriched Greek categories, got ${grkEnriched}`);
  assert.ok(getGreekTheologyMeta('gen_subjective')?.theological_stakes?.length > 10);

  const hebEnriched = hebTax.filter(x => x.theological_stakes && x.interpretive_fork && x.homiletical_prompt).length;
  assert.equal(hebEnriched, hebTax.length, 'All 28 Hebrew taxonomy categories should have theological metadata');

  const aorGuard = findExegeticalGuardrails('grc', { pos: 'Verb', tense: 'Aorist' });
  assert.ok(aorGuard.some(g => g.id === 'grc_aorist_once_for_all'));

  const anarthGuard = findExegeticalGuardrails('grc', { pos: 'Noun', caseVal: 'Nominative' }, { anarthrous: true });
  assert.ok(anarthGuard.some(g => g.id === 'grc_anarthrous_noun'));

  const pielGuard = findExegeticalGuardrails('hbo', { pos: 'V', binyan: 'p', conj: 'p' });
  assert.ok(pielGuard.some(g => g.id === 'hbo_piel_intensive'));
  assert.ok(pielGuard.some(g => g.id === 'hbo_qatal_yiqtol_tense'));
});
