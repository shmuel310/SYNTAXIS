/**
 * Shared localStorage, IndexedDB versioned cache, P5.1 event log,
 * P5.4 Leitner 5-box review queue, and P5.8 backup/restore helpers.
 * Preserves existing localStorage keys:
 *   - syntaxis_hebrew_work_v1
 *   - syntaxis_opengnt_work_v1
 *   - syntaxis_unified_*
 */

export const STORAGE_KEYS = {
  HEBREW_WORK: 'syntaxis_hebrew_work_v1',
  GREEK_WORK: 'syntaxis_opengnt_work_v1',
  EVENTS: 'syntaxis_events_v1',
  EVENT_ROLLUP: 'syntaxis_events_rollup_v1',
  LEITNER: 'syntaxis_leitner_v1',
  CURRICULUM: 'syntaxis_curriculum_v1',
  UNIFIED_TESTAMENT: 'syntaxis_unified_testament_v1',
  UNIFIED_LANG: 'syntaxis_unified_lang_v1',
  DISPLAY_DEPTH: 'syntaxis_display_depth_v1'
};

export const DISPLAY_DEPTHS = ['structure', 'preacher', 'student'];

export function getDisplayDepth(customStorage = null) {
  const store = getStore(customStorage);
  if (!store) return 'student';
  try {
    const val = store.getItem(STORAGE_KEYS.DISPLAY_DEPTH);
    return DISPLAY_DEPTHS.includes(val) ? val : 'student';
  } catch {
    return 'student';
  }
}

export function setDisplayDepth(mode, customStorage = null) {
  if (!DISPLAY_DEPTHS.includes(mode)) return false;
  const store = getStore(customStorage);
  if (!store) return false;
  try {
    store.setItem(STORAGE_KEYS.DISPLAY_DEPTH, mode);
    return true;
  } catch {
    return false;
  }
}

export const LEITNER_INTERVALS_DAYS = [1, 2, 4, 8, 16];
export const MAX_EVENTS = 20000;
const ROLLUP_BATCH = 5000;

function getStore(customStorage) {
  if (customStorage) return customStorage;
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

export function readJsonStorage(key, fallback = null, customStorage = null) {
  const store = getStore(customStorage);
  if (!store) return fallback;
  try {
    const raw = store.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJsonStorage(key, value, customStorage = null) {
  const store = getStore(customStorage);
  if (!store) return false;
  try {
    store.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

// ============================================================================
// P5.1 Event Log (capped at 20,000 events with rollup of older entries)
// ============================================================================
export function loadEvents(customStorage = null) {
  return readJsonStorage(STORAGE_KEYS.EVENTS, [], customStorage) || [];
}

export function loadEventRollup(customStorage = null) {
  return readJsonStorage(STORAGE_KEYS.EVENT_ROLLUP, { total: 0, fields: {}, syntaxDomains: {} }, customStorage);
}

export function recordCheckEvent(event, { now = Date.now(), storage = null } = {}) {
  const events = loadEvents(storage);
  const entry = {
    ts: event.ts ?? now,
    testament: event.testament, // 'ot' | 'nt'
    ref: event.ref,
    idx: event.idx,
    lemma: event.lemma || '',
    code: event.code || '',
    fields: event.fields || {},
    syntaxId: event.syntaxId || '',
    syntaxDomain: event.syntaxDomain || '',
    syntaxTier: event.syntaxTier || 'none',
    syntaxMatch: event.syntaxMatch ?? null
  };
  events.push(entry);

  if (events.length > MAX_EVENTS) {
    const excess = events.splice(0, ROLLUP_BATCH);
    const rollup = loadEventRollup(storage);
    rollup.total = (rollup.total || 0) + excess.length;
    rollup.fields = rollup.fields || {};
    rollup.syntaxDomains = rollup.syntaxDomains || {};
    for (const ev of excess) {
      for (const [f, ok] of Object.entries(ev.fields || {})) {
        if (!rollup.fields[f]) rollup.fields[f] = { ok: 0, total: 0 };
        rollup.fields[f].total += 1;
        if (ok) rollup.fields[f].ok += 1;
      }
      if ((ev.syntaxTier === 'checked' || ev.syntaxTier === 'derived') && ev.syntaxDomain && ev.syntaxMatch !== null) {
        if (!rollup.syntaxDomains[ev.syntaxDomain]) rollup.syntaxDomains[ev.syntaxDomain] = { ok: 0, total: 0 };
        rollup.syntaxDomains[ev.syntaxDomain].total += 1;
        if (ev.syntaxMatch) rollup.syntaxDomains[ev.syntaxDomain].ok += 1;
      }
    }
    writeJsonStorage(STORAGE_KEYS.EVENT_ROLLUP, rollup, storage);
  }
  writeJsonStorage(STORAGE_KEYS.EVENTS, events, storage);
  return entry;
}

/**
 * Compute feature accuracy heatmap across 7 / 30 / all days + weakest 5 features
 * + syntax accuracy on checked/derived tokens by domain (P5.3).
 */
export function computeProgressStats({ now = Date.now(), storage = null, testament = null } = {}) {
  const events = loadEvents(storage);
  const rollup = loadEventRollup(storage);
  const dayMs = 86400000;
  const cut7 = now - 7 * dayMs;
  const cut30 = now - 30 * dayMs;

  const features = ['pos', 'tense', 'voice', 'mood', 'case', 'binyan', 'conjugation', 'pgn', 'state', 'number', 'gender', 'person'];
  const heatmap = {};
  for (const f of features) {
    heatmap[f] = {
      d7: { ok: 0, total: 0 },
      d30: { ok: 0, total: 0 },
      all: { ok: 0, total: 0 }
    };
  }
  if (!testament && rollup?.fields) {
    for (const [f, counts] of Object.entries(rollup.fields)) {
      if (!heatmap[f]) heatmap[f] = { d7: { ok: 0, total: 0 }, d30: { ok: 0, total: 0 }, all: { ok: 0, total: 0 } };
      heatmap[f].all.ok += counts.ok || 0;
      heatmap[f].all.total += counts.total || 0;
    }
  }

  const syntaxByDomain = {};
  if (!testament && rollup?.syntaxDomains) {
    for (const [dom, counts] of Object.entries(rollup.syntaxDomains)) {
      syntaxByDomain[dom] = { ok: counts.ok || 0, total: counts.total || 0 };
    }
  }

  for (const ev of events) {
    if (testament && ev.testament !== testament) continue;
    for (const [f, ok] of Object.entries(ev.fields || {})) {
      if (!heatmap[f]) heatmap[f] = { d7: { ok: 0, total: 0 }, d30: { ok: 0, total: 0 }, all: { ok: 0, total: 0 } };
      heatmap[f].all.total += 1;
      if (ok) heatmap[f].all.ok += 1;
      if (ev.ts >= cut30) {
        heatmap[f].d30.total += 1;
        if (ok) heatmap[f].d30.ok += 1;
      }
      if (ev.ts >= cut7) {
        heatmap[f].d7.total += 1;
        if (ok) heatmap[f].d7.ok += 1;
      }
    }
    if ((ev.syntaxTier === 'checked' || ev.syntaxTier === 'derived') && ev.syntaxMatch !== null) {
      const dom = ev.syntaxDomain || 'other';
      if (!syntaxByDomain[dom]) syntaxByDomain[dom] = { ok: 0, total: 0 };
      syntaxByDomain[dom].total += 1;
      if (ev.syntaxMatch) syntaxByDomain[dom].ok += 1;
    }
  }

  const weakest = Object.entries(heatmap)
    .filter(([, b]) => b.all.total > 0)
    .map(([feature, b]) => ({
      feature,
      ok: b.all.ok,
      total: b.all.total,
      accuracy: b.all.ok / b.all.total
    }))
    .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total)
    .slice(0, 5);

  return {
    totalEvents: events.length + (rollup?.total || 0),
    heatmap,
    weakest,
    syntaxByDomain
  };
}

// ============================================================================
// P5.4 Leitner 5-box Review Queue (1 / 2 / 4 / 8 / 16 days)
// ============================================================================
export function loadLeitnerState(customStorage = null) {
  return readJsonStorage(STORAGE_KEYS.LEITNER, {}, customStorage) || {};
}

export function leitnerCardKey(testament, ref, idx) {
  return `${testament}:${ref}:${idx}`;
}

export function updateLeitnerCard(
  { testament, ref, idx, word = '', lemma = '', code = '' },
  passed,
  { now = Date.now(), storage = null } = {}
) {
  const deck = loadLeitnerState(storage);
  const key = leitnerCardKey(testament, ref, idx);
  const existing = deck[key];
  let box;
  if (!passed) {
    box = 1;
  } else if (!existing) {
    // Passed on first encounter — no need to enqueue unless already tracked
    return null;
  } else {
    box = Math.min(5, (existing.box || 1) + 1);
  }
  const intervalDays = LEITNER_INTERVALS_DAYS[box - 1];
  const nextDue = now + intervalDays * 86400000;
  deck[key] = {
    key,
    testament,
    ref,
    idx,
    word: word || existing?.word || '',
    lemma: lemma || existing?.lemma || '',
    code: code || existing?.code || '',
    box,
    lastReviewed: now,
    nextDue,
    misses: (existing?.misses || 0) + (passed ? 0 : 1),
    hits: (existing?.hits || 0) + (passed ? 1 : 0)
  };
  writeJsonStorage(STORAGE_KEYS.LEITNER, deck, storage);
  return deck[key];
}

export function getDueLeitnerCards({ now = Date.now(), testament = null, storage = null } = {}) {
  const deck = loadLeitnerState(storage);
  return Object.values(deck)
    .filter(card => (!testament || card.testament === testament) && card.nextDue <= now)
    .sort((a, b) => a.box - b.box || a.nextDue - b.nextDue);
}

// ============================================================================
// P5.8 Export / Import Backup & Restore (newer wins per verse/word)
// ============================================================================
export function exportBackupJson(customStorage = null) {
  const store = getStore(customStorage);
  const data = {};
  if (store) {
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i);
      if (k && k.startsWith('syntaxis_')) {
        try {
          data[k] = JSON.parse(store.getItem(k));
        } catch {
          data[k] = store.getItem(k);
        }
      }
    }
  }
  return {
    schema: 'syntaxis_backup_v2',
    exportedAt: new Date().toISOString(),
    keys: data
  };
}

function mergeWorkTree(localWork = {}, incomingWork = {}) {
  const merged = JSON.parse(JSON.stringify(localWork || {}));
  let updatedVerses = 0;
  let updatedWords = 0;
  for (const [vk, incVerse] of Object.entries(incomingWork || {})) {
    if (!merged[vk]) {
      merged[vk] = JSON.parse(JSON.stringify(incVerse));
      updatedVerses++;
      updatedWords += Object.keys(incVerse.words || {}).length;
      continue;
    }
    const locVerse = merged[vk];
    locVerse.words = locVerse.words || {};
    for (const [wIdx, incWord] of Object.entries(incVerse.words || {})) {
      const locWord = locVerse.words[wIdx];
      const incTs = incWord?.updatedAt || 0;
      const locTs = locWord?.updatedAt || 0;
      if (!locWord || incTs >= locTs) {
        locVerse.words[wIdx] = JSON.parse(JSON.stringify(incWord));
        updatedWords++;
      }
    }
    if (incVerse.notes) {
      const incNoteTs = incVerse.notes.updatedAt || 0;
      const locNoteTs = locVerse.notes?.updatedAt || 0;
      if (!locVerse.notes || incNoteTs >= locNoteTs) {
        locVerse.notes = { ...(locVerse.notes || {}), ...incVerse.notes };
      }
    }
  }
  return { merged, updatedVerses, updatedWords };
}

export function previewBackupImport(backupObj, customStorage = null) {
  if (!backupObj || typeof backupObj !== 'object' || !backupObj.keys) {
    throw new Error('Invalid SYNTAXIS backup file.');
  }
  const incKeys = backupObj.keys;
  const hebLocal = readJsonStorage(STORAGE_KEYS.HEBREW_WORK, {}, customStorage);
  const grkLocal = readJsonStorage(STORAGE_KEYS.GREEK_WORK, {}, customStorage);
  const hebRes = mergeWorkTree(hebLocal, incKeys[STORAGE_KEYS.HEBREW_WORK]);
  const grkRes = mergeWorkTree(grkLocal, incKeys[STORAGE_KEYS.GREEK_WORK]);
  const incEvents = Array.isArray(incKeys[STORAGE_KEYS.EVENTS]) ? incKeys[STORAGE_KEYS.EVENTS].length : 0;
  const incLeitner = incKeys[STORAGE_KEYS.LEITNER] ? Object.keys(incKeys[STORAGE_KEYS.LEITNER]).length : 0;
  return {
    hebrewWords: hebRes.updatedWords,
    greekWords: grkRes.updatedWords,
    events: incEvents,
    leitnerCards: incLeitner,
    keyCount: Object.keys(incKeys).length
  };
}

export function importBackupJson(backupObj, customStorage = null) {
  const preview = previewBackupImport(backupObj, customStorage);
  const incKeys = backupObj.keys;

  if (incKeys[STORAGE_KEYS.HEBREW_WORK]) {
    const { merged } = mergeWorkTree(readJsonStorage(STORAGE_KEYS.HEBREW_WORK, {}, customStorage), incKeys[STORAGE_KEYS.HEBREW_WORK]);
    writeJsonStorage(STORAGE_KEYS.HEBREW_WORK, merged, customStorage);
  }
  if (incKeys[STORAGE_KEYS.GREEK_WORK]) {
    const { merged } = mergeWorkTree(readJsonStorage(STORAGE_KEYS.GREEK_WORK, {}, customStorage), incKeys[STORAGE_KEYS.GREEK_WORK]);
    writeJsonStorage(STORAGE_KEYS.GREEK_WORK, merged, customStorage);
  }
  if (Array.isArray(incKeys[STORAGE_KEYS.EVENTS])) {
    const loc = loadEvents(customStorage);
    const seen = new Set(loc.map(e => `${e.ts}|${e.testament}|${e.ref}|${e.idx}`));
    for (const ev of incKeys[STORAGE_KEYS.EVENTS]) {
      const sig = `${ev.ts}|${ev.testament}|${ev.ref}|${ev.idx}`;
      if (!seen.has(sig)) {
        loc.push(ev);
        seen.add(sig);
      }
    }
    loc.sort((a, b) => a.ts - b.ts);
    writeJsonStorage(STORAGE_KEYS.EVENTS, loc.slice(-MAX_EVENTS), customStorage);
  }
  if (incKeys[STORAGE_KEYS.LEITNER]) {
    const loc = loadLeitnerState(customStorage);
    for (const [k, card] of Object.entries(incKeys[STORAGE_KEYS.LEITNER])) {
      if (!loc[k] || (card.lastReviewed || 0) >= (loc[k].lastReviewed || 0)) {
        loc[k] = card;
      }
    }
    writeJsonStorage(STORAGE_KEYS.LEITNER, loc, customStorage);
  }
  for (const [k, v] of Object.entries(incKeys)) {
    if ([STORAGE_KEYS.HEBREW_WORK, STORAGE_KEYS.GREEK_WORK, STORAGE_KEYS.EVENTS, STORAGE_KEYS.LEITNER].includes(k)) continue;
    if (k.startsWith('syntaxis_')) {
      const store = getStore(customStorage);
      if (store) store.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
    }
  }
  return preview;
}

// ============================================================================
// IndexedDB Versioned Cache Helpers (P2.7)
// ============================================================================
export function openIdb(dbName, storeName, version = 2) {
  return new Promise((resolve, reject) => {
    if (typeof globalThis.indexedDB === 'undefined') return resolve(null);
    try {
      const req = globalThis.indexedDB.open(dbName, version);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(storeName)) {
          db.createObjectStore(storeName);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function idbGetKey(dbName, storeName, key, version = 2) {
  const db = await openIdb(dbName, storeName, version);
  if (!db) return null;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function idbPutKey(dbName, storeName, key, value, version = 2) {
  const db = await openIdb(dbName, storeName, version);
  if (!db) return false;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function idbPruneStaleKeys(dbName, storeName, validSuffix, version = 2) {
  const db = await openIdb(dbName, storeName, version);
  if (!db) return 0;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.getAllKeys();
      let removed = 0;
      req.onsuccess = () => {
        const keys = req.result || [];
        for (const k of keys) {
          if (typeof k === 'string' && !k.endsWith(validSuffix)) {
            store.delete(k);
            removed++;
          }
        }
      };
      tx.oncomplete = () => resolve(removed);
      tx.onerror = () => resolve(0);
    } catch {
      resolve(0);
    }
  });
}

export async function idbGetAllValues(dbName, storeName, keyPrefix = '', version = 2) {
  const db = await openIdb(dbName, storeName, version);
  if (!db) return [];
  return new Promise(resolve => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const out = [];
      const req = store.openCursor();
      req.onsuccess = (e) => {
        const cur = e.target.result;
        if (!cur) return resolve(out);
        if (!keyPrefix || String(cur.key).startsWith(keyPrefix)) {
          out.push({ key: cur.key, value: cur.value });
        }
        cur.continue();
      };
      req.onerror = () => resolve(out);
    } catch {
      resolve([]);
    }
  });
}
