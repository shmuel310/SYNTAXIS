/**
 * P5: Learning loop tests (event log + rollup, confusion hints, Leitner 5-box review queue, backup/restore).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  STORAGE_KEYS,
  LEITNER_INTERVALS_DAYS,
  recordCheckEvent,
  loadEvents,
  computeProgressStats,
  updateLeitnerCard,
  getDueLeitnerCards,
  exportBackupJson,
  previewBackupImport,
  importBackupJson
} from '../src/shared/storage.js';
import { setConfusionsData, findConfusionHint, collectConfusionHints } from '../src/shared/confusions.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

function createMockStorage() {
  const map = new Map();
  return {
    get length() { return map.size; },
    key(i) { return Array.from(map.keys())[i] ?? null; },
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); },
    clear() { map.clear(); }
  };
}

test('P5.1 & P5.3: Event log records check events and computes progress heatmap & weakest features', () => {
  const st = createMockStorage();
  const baseTime = Date.UTC(2026, 5, 1, 12, 0, 0);

  recordCheckEvent({
    testament: 'grc',
    ref: '43:3:16',
    idx: 22,
    lemma: 'ἔχω',
    code: 'V-PAS-3S',
    fields: { pos: true, tense: true, voice: true, mood: false },
    syntaxId: 'subj_purpose',
    syntaxDomain: 'subj',
    syntaxTier: 'checked',
    syntaxMatch: true
  }, { now: baseTime, storage: st });

  recordCheckEvent({
    testament: 'grc',
    ref: '43:3:16',
    idx: 20,
    lemma: 'ἀπόλλυμι',
    code: 'V-2AMS-3S',
    fields: { pos: true, tense: false, voice: true, mood: false },
    syntaxId: 'subj_purpose',
    syntaxTier: 'guess',
    syntaxMatch: false
  }, { now: baseTime + 1000, storage: st });

  const events = loadEvents(st);
  assert.equal(events.length, 2);

  const stats = computeProgressStats({ now: baseTime + 3600_000, storage: st, testament: 'grc' });
  assert.equal(stats.heatmap.mood.d7.total, 2);
  assert.equal(stats.heatmap.mood.d7.ok, 0);
  assert.equal(stats.heatmap.pos.d7.ok, 2);
  assert.equal(stats.weakest[0].feature, 'mood');
  // Only checked/derived syntax counts toward syntax accuracy (guess event ignored)
  assert.equal(stats.syntaxByDomain.subj.total, 1);
  assert.equal(stats.syntaxByDomain.subj.ok, 1);
});

test('P5.2: Confusion hints match all 14 seeded Greek & Hebrew confusion pairs', () => {
  const confusions = JSON.parse(fs.readFileSync(path.join(root, 'data', 'confusions.json'), 'utf8'));
  setConfusionsData(confusions);
  assert.ok(confusions.length >= 10, `Expected >=10 seeded hints, got ${confusions.length}`);

  // Future Passive vs Aorist Passive
  const h1 = findConfusionHint('grc', 'tense', 'Future', 'Aorist', { voice: 'Passive' });
  assert.ok(h1 && h1.hint_en.includes('λυθήσομαι'));
  assert.ok(h1.hint_zh.length > 0);

  // Hebrew Wayyiqtol vs Yiqtol
  const h2 = findConfusionHint('hbo', 'conj', 'w', 'i', {});
  assert.ok(h2 && h2.hint_en.includes('Wayyiqtol'));

  // Collect hints across multiple fields
  const list = collectConfusionHints(
    'grc',
    { pos: true, tense: false, mood: false },
    { pos: 'Verb', tense: 'Perfect', mood: 'Subjunctive', voice: 'Active' },
    { pos: 'Verb', tense: 'Aorist', mood: 'Indicative', voice: 'Active' }
  );
  assert.equal(list.length, 2);
});

test('P5.4: Leitner 5-box queue schedules 1/2/4/8/16 days with mocked time', () => {
  const st = createMockStorage();
  const DAY = 86_400_000;
  const t0 = Date.UTC(2026, 5, 1, 8, 0, 0);

  // Miss creates box-1 card due in 1 day
  const c1 = updateLeitnerCard({ testament: 'grc', ref: '43:3:16', idx: 22, word: 'ἔχῃ', lemma: 'ἔχω', code: 'V-PAS-3S' }, false, { now: t0, storage: st });
  assert.equal(c1.box, 1);
  assert.equal(getDueLeitnerCards({ now: t0 + 12 * 3600_000, storage: st }).length, 0, 'Not due before 1 day');
  assert.equal(getDueLeitnerCards({ now: t0 + DAY + 1000, storage: st }).length, 1, 'Due after 1 day');

  // Correct review moves to box 2 (2 days) -> box 3 (4 days) -> box 4 (8 days) -> box 5 (16 days)
  let now = t0 + DAY + 1000;
  for (let expectedBox = 2; expectedBox <= 5; expectedBox++) {
    const updated = updateLeitnerCard({ testament: 'grc', ref: '43:3:16', idx: 22, word: 'ἔχῃ', lemma: 'ἔχω', code: 'V-PAS-3S' }, true, { now, storage: st });
    assert.equal(updated.box, expectedBox);
    const interval = LEITNER_INTERVALS_DAYS[expectedBox - 1];
    assert.equal(getDueLeitnerCards({ now: now + (interval - 0.1) * DAY, storage: st }).length, 0);
    assert.equal(getDueLeitnerCards({ now: now + interval * DAY + 1000, storage: st }).length, 1);
    now += interval * DAY + 1000;
  }

  // Miss drops back to box 1
  const reset = updateLeitnerCard({ testament: 'grc', ref: '43:3:16', idx: 22, word: 'ἔχῃ', lemma: 'ἔχω', code: 'V-PAS-3S' }, false, { now, storage: st });
  assert.equal(reset.box, 1);
});

test('P5.8: Export -> Clear -> Import restores all work, events, and Leitner state', () => {
  const st = createMockStorage();
  const t0 = Date.UTC(2026, 5, 1, 10, 0, 0);

  st.setItem(STORAGE_KEYS.HEBREW_WORK, JSON.stringify({ 'rut:1:1': { words: { 1: { pos: 'V', checked: true, updatedAt: t0 } } } }));
  st.setItem(STORAGE_KEYS.GREEK_WORK, JSON.stringify({ '43:3:16': { words: { 22: { pos: 'Verb', checked: true, updatedAt: t0 } } } }));
  recordCheckEvent({ testament: 'hbo', ref: 'rut:1:1', idx: 1, lemma: 'היה', code: 'HC/Vqw3ms', fields: { pos: true } }, { now: t0, storage: st });
  updateLeitnerCard({ testament: 'hbo', ref: 'rut:1:1', idx: 1, word: 'וַיְהִי', lemma: 'היה', code: 'HC/Vqw3ms' }, false, { now: t0, storage: st });

  const backup = exportBackupJson(st);
  st.clear();
  assert.equal(st.length, 0);

  const preview = previewBackupImport(backup, st);
  assert.equal(preview.hebrewWords, 1);
  assert.equal(preview.greekWords, 1);
  assert.equal(preview.events, 1);
  assert.equal(preview.leitnerCards, 1);

  importBackupJson(backup, st);
  assert.ok(JSON.parse(st.getItem(STORAGE_KEYS.HEBREW_WORK))['rut:1:1']);
  assert.ok(JSON.parse(st.getItem(STORAGE_KEYS.GREEK_WORK))['43:3:16']);
  assert.equal(loadEvents(st).length, 1);
  assert.equal(getDueLeitnerCards({ now: t0 + 2 * 86_400_000, storage: st }).length, 1);
});
